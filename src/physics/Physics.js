// Rapier physics: the island is a static trimesh, buildings and trees are static
// cylinders, the hero is a kinematic capsule that shoves things around, and props
// (crates, barrels, dummies, balls, pumpkins...) are dynamic bodies.
// Only props marked breakable shatter when hit with the sword or an ember bolt.
import * as THREE from 'three'
import { PHYSICS_PROPS, ISLAND } from '../world/layout.js'
import { groundHeight, walkLimit } from '../world/terrainData.js'
import { loadModel } from '../models/ModelLibrary.js'

// shape: how it collides. The size comes from the model itself, so your own GLBs fit too.
const KINDS = {
  crate: { shape: 'box', density: 0.5, breakable: true, color: '#a9743f' },
  barrel: { shape: 'cylinder', density: 0.6, color: '#8e5d36' },
  dummy: { shape: 'cylinder', density: 0.5, wobbly: true, color: '#d9b182' },
  ball: { shape: 'ball', density: 0.25, bouncy: 0.7, color: '#ff8fc0' },
  pumpkin: { shape: 'ball', density: 0.4, breakable: true, color: '#f08a35' },
  snowball: { shape: 'ball', density: 0.3, breakable: true, color: '#f2f8ff' },
  boulder: { shape: 'ball', density: 1.4, color: '#7a6a78' },
  hay: { shape: 'box', density: 0.3, breakable: true, color: '#e3c06b' },
}

export class Physics {
  constructor(game) {
    this.game = game
    this.bodies = [] // { body, object, spawn, def }
    this.debris = []
    this.accumulator = 0
  }

  async init(world) {
    const { default: RAPIER } = await import('@dimforge/rapier3d-compat') // its own download, after the island is up
    await RAPIER.init()
    this.R = RAPIER
    this.world = new RAPIER.World({ x: 0, y: -20, z: 0 })
    this.world.integrationParameters.numSolverIterations = 3

    // island ground as a trimesh
    const pos = world.ground.geometry.attributes.position.array
    const indices = new Uint32Array(world.ground.geometry.index.array)
    const ground = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
    this.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(pos), indices).setFriction(0.9), ground)

    // buildings, trees, rocks: static cylinders
    for (const c of world.colliders) {
      if (c.moves) continue // villagers walk about
      const y = groundHeight(c.x, c.z)
      const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(c.x, y + 3, c.z))
      this.world.createCollider(RAPIER.ColliderDesc.cylinder(3, c.r), b)
    }

    // walls round the rim, so nothing rolls off the island
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2, r = walkLimit(Math.cos(a), Math.sin(a)) + 1.4
      const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(Math.cos(a) * r, 5, Math.sin(a) * r).setRotation({ x: 0, y: Math.sin(-a / 2), z: 0, w: Math.cos(-a / 2) }))
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(0.4, 12, (ISLAND.radius * Math.PI) / 70), b)
    }

    // the hero
    this.playerBody = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased())
    this.world.createCollider(RAPIER.ColliderDesc.capsule(0.45, 0.42), this.playerBody)

    this.ready = true
    await Promise.all(PHYSICS_PROPS.map((def) => this.spawn(def)))
  }

  async spawn(def) {
    const info = KINDS[def.type]
    if (!info) return
    const { object } = await loadModel(def.type)
    const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3()).multiplyScalar(0.5)
    const y = groundHeight(def.x, def.z) + size.y + 0.15
    const body = this.world.createRigidBody(this.R.RigidBodyDesc.dynamic().setTranslation(def.x, y, def.z).setLinearDamping(info.shape === 'ball' ? 0.5 : 0.3).setAngularDamping(0.7))
    const C = this.R.ColliderDesc, radius = (size.x + size.z) / 2
    const col = info.shape === 'box' ? C.cuboid(size.x * 0.96, size.y * 0.96, size.z * 0.96) : info.shape === 'cylinder' ? C.cylinder(size.y, info.wobbly ? 0.35 : radius) : C.ball(Math.min(size.x, size.y, size.z))
    col.setDensity(info.density).setFriction(0.7).setRestitution(info.bouncy || 0.15)
    this.world.createCollider(col, body)
    this.game.scene.add(object)
    object.traverse((o) => { o.castShadow = false })
    this.game.world.blobs.add(object, Math.min(0.75, radius * 1.1))
    body.sleep()
    this.bodies.push({ body, object, def, info, spawn: { x: def.x, y, z: def.z } })
  }

  /** Sword hit: knock everything in a cone in front of the hero; break the breakable ones. */
  hit(origin, forward, { range = 2.6, force = 9 } = {}) {
    let hits = 0
    for (const entry of [...this.bodies]) {
      const p = entry.body.translation()
      const to = new THREE.Vector3(p.x - origin.x, 0, p.z - origin.z)
      const d = to.length()
      if (d > range || d < 0.01) continue
      to.normalize()
      if (to.dot(forward) < 0.25) continue
      hits++
      if (entry.info.breakable) { this.shatter(entry); continue }
      const m = entry.body.mass()
      entry.body.applyImpulse({ x: to.x * force * m, y: force * 0.45 * m, z: to.z * force * m }, true)
      entry.body.applyTorqueImpulse({ x: (Math.random() - 0.5) * m, y: (Math.random() - 0.5) * m, z: (Math.random() - 0.5) * m }, true)
    }
    return hits
  }

  /** Everything within r of a point flies away from it. smash also breaks what can break. */
  blast(at, r, force, { up = 0.6, smash = false } = {}) {
    let hits = 0
    for (const entry of [...this.bodies]) {
      const p = entry.body.translation(), dx = p.x - at.x, dz = p.z - at.z, d = Math.hypot(dx, dz)
      if (d > r) continue
      hits++
      if (smash && entry.info.breakable) { this.shatter(entry); continue }
      const k = force * entry.body.mass() * (1.15 - d / r), l = d || 1
      entry.body.applyImpulse({ x: (dx / l) * k, y: k * up, z: (dz / l) * k }, true)
      entry.body.applyTorqueImpulse({ x: (Math.random() - 0.5) * k * 0.2, y: 0, z: (Math.random() - 0.5) * k * 0.2 }, true)
    }
    return hits
  }
  /** Closest loose thing in front of the hero, for aiming spells */
  target(origin, forward, range) {
    let best = null, score = Infinity
    for (const e of this.bodies) {
      const p = e.body.translation(), dx = p.x - origin.x, dz = p.z - origin.z, d = Math.hypot(dx, dz)
      if (d > range || d < 0.5 || (dx * forward.x + dz * forward.z) / d < 0.75) continue
      if (d < score) { score = d; best = p }
    }
    return best
  }

  shatter(entry) {
    const p = entry.body.translation()
    this.world.removeRigidBody(entry.body)
    this.game.scene.remove(entry.object)
    this.bodies.splice(this.bodies.indexOf(entry), 1)
    const blobs = this.game.world.blobs.items
    blobs.splice(blobs.findIndex((b) => b.object === entry.object), 1)
    this.game.audio.sfx('break')
    this.game.world.effects.burst(p, { count: 16, color: entry.info.color, speed: 2.5, up: 1.6, size: 0.4, life: 0.8, grow: 1, solid: 1 })
    this.chunk ||= new THREE.BoxGeometry(1, 1, 1)
    const m = (entry.info.mat ||= new THREE.MeshLambertMaterial({ color: entry.info.color }))
    for (let i = 0; i < 9; i++) {
      const size = 0.12 + Math.random() * 0.2, mesh = new THREE.Mesh(this.chunk, m)
      mesh.userData.size = [size * 2.2, size * 0.7, size * 1.3]
      mesh.scale.set(...mesh.userData.size)
      const b = this.world.createRigidBody(this.R.RigidBodyDesc.dynamic().setTranslation(p.x + (Math.random() - 0.5) * 0.6, p.y + Math.random() * 0.6, p.z + (Math.random() - 0.5) * 0.6))
      this.world.createCollider(this.R.ColliderDesc.cuboid(size * 1.1, size * 0.35, size * 0.65).setDensity(0.5), b)
      const k = b.mass() * 4
      b.applyImpulse({ x: (Math.random() - 0.5) * k * 1.6, y: k * (0.6 + Math.random()), z: (Math.random() - 0.5) * k * 1.6 }, true)
      b.applyTorqueImpulse({ x: (Math.random() - 0.5) * k * 0.1, y: (Math.random() - 0.5) * k * 0.1, z: (Math.random() - 0.5) * k * 0.1 }, true)
      this.game.scene.add(mesh)
      this.debris.push({ body: b, mesh, life: 4 + Math.random() * 2 })
    }
    // it comes back after a while, so the playground never runs out
    setTimeout(() => this.spawn(entry.def), 14000)
  }

  update(dt, playerPos) {
    if (!this.ready) return
    this.playerBody.setNextKinematicTranslation({ x: playerPos.x, y: playerPos.y + 0.9, z: playerPos.z })
    this.accumulator += dt
    const step = 1 / 60
    let n = 0
    while (this.accumulator >= step && n++ < 3) { this.world.timestep = step; this.world.step(); this.accumulator -= step }
    if (n >= 3) this.accumulator = 0
    for (const e of this.bodies) {
      if (e.placed && e.body.isSleeping()) continue
      e.placed = true
      const t = e.body.translation(), r = e.body.rotation()
      if (t.y < -60) { e.body.setTranslation(e.spawn, true); e.body.setLinvel({ x: 0, y: 0, z: 0 }, true); e.body.setAngvel({ x: 0, y: 0, z: 0 }, true); continue }
      e.object.position.set(t.x, t.y, t.z)
      e.object.quaternion.set(r.x, r.y, r.z, r.w)
      if (e.info.wobbly) { // gently pull dummies upright
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(e.object.quaternion)
        const axis = new THREE.Vector3().crossVectors(up, new THREE.Vector3(0, 1, 0))
        e.body.applyTorqueImpulse({ x: axis.x * 0.6, y: 0, z: axis.z * 0.6 }, true)
      }
    }
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i]
      d.life -= dt
      const t = d.body.translation(), r = d.body.rotation()
      d.mesh.position.set(t.x, t.y, t.z); d.mesh.quaternion.set(r.x, r.y, r.z, r.w)
      if (d.life < 1) d.mesh.scale.set(...d.mesh.userData.size).multiplyScalar(Math.max(0.01, d.life))
      if (d.life <= 0) { this.world.removeRigidBody(d.body); this.game.scene.remove(d.mesh); this.debris.splice(i, 1) }
    }
  }
}
