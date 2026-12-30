// Rapier physics: the island is a static trimesh, buildings and trees are static
// cylinders, the hero is a kinematic capsule that shoves things around, and props
// (crates, barrels, dummies, balls, pumpkins) are dynamic bodies.
// Only props marked breakable (crates, pumpkins) shatter when hit with the sword.
import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { crate, barrel, dummy, ball, pumpkin } from '../models/standins/props.js'
import { PHYSICS_PROPS } from '../world/layout.js'
import { groundHeight } from '../world/terrainData.js'

const MAKERS = { crate, barrel, dummy, ball, pumpkin }

export class Physics {
  constructor(game) {
    this.game = game
    this.bodies = [] // { body, object, spawn, def }
    this.debris = []
    this.accumulator = 0
  }

  async init(world) {
    await RAPIER.init()
    this.R = RAPIER
    this.world = new RAPIER.World({ x: 0, y: -20, z: 0 })

    // island ground as a trimesh
    const pos = world.ground.geometry.attributes.position.array
    const indices = new Uint32Array(pos.length / 3).map((_, i) => i)
    const ground = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
    this.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(pos), indices).setFriction(0.9), ground)

    // buildings, trees, rocks: static cylinders
    for (const c of world.colliders) {
      const y = groundHeight(c.x, c.z)
      const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(c.x, y + 3, c.z))
      this.world.createCollider(RAPIER.ColliderDesc.cylinder(3, c.r), b)
    }

    // the hero
    this.playerBody = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased())
    this.world.createCollider(RAPIER.ColliderDesc.capsule(0.45, 0.42), this.playerBody)

    for (const def of PHYSICS_PROPS) this.spawn(def)
  }

  spawn(def) {
    const make = MAKERS[def.type]
    if (!make) return
    const info = make()
    const y = groundHeight(def.x, def.z) + 1.2
    const desc = this.R.RigidBodyDesc.dynamic().setTranslation(def.x, y, def.z).setLinearDamping(0.3).setAngularDamping(0.6)
    if (info.wobbly) desc.setAdditionalMass(2)
    const body = this.world.createRigidBody(desc)
    const s = info.shape
    let col
    if (s.kind === 'box') col = this.R.ColliderDesc.cuboid(...s.size)
    else if (s.kind === 'cylinder') col = this.R.ColliderDesc.cylinder(s.half, s.radius)
    else col = this.R.ColliderDesc.ball(s.radius)
    col.setDensity(info.mass).setFriction(0.7).setRestitution(s.kind === 'ball' ? 0.6 : 0.15)
    this.world.createCollider(col, body)
    if (info.wobbly) { // training dummies: heavy bottom so they wobble back up
      body.setEnabledRotations(true, true, true, true)
    }
    this.game.scene.add(info.object)
    info.object.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } })
    this.bodies.push({ body, object: info.object, def, info, spawn: { x: def.x, y, z: def.z } })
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

  shatter(entry) {
    const p = entry.body.translation()
    this.world.removeRigidBody(entry.body)
    this.game.scene.remove(entry.object)
    this.bodies.splice(this.bodies.indexOf(entry), 1)
    const m = new THREE.MeshStandardMaterial({ color: entry.info.color || '#8e5d36', flatShading: true })
    for (let i = 0; i < 8; i++) {
      const size = 0.15 + Math.random() * 0.2
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size * 2, size, size * 1.5), m)
      const b = this.world.createRigidBody(this.R.RigidBodyDesc.dynamic().setTranslation(p.x + (Math.random() - 0.5) * 0.6, p.y + Math.random() * 0.6, p.z + (Math.random() - 0.5) * 0.6))
      this.world.createCollider(this.R.ColliderDesc.cuboid(size, size / 2, size * 0.75).setDensity(0.5), b)
      b.applyImpulse({ x: (Math.random() - 0.5) * 1.2, y: 1 + Math.random(), z: (Math.random() - 0.5) * 1.2 }, true)
      this.game.scene.add(mesh)
      this.debris.push({ body: b, mesh, life: 4 + Math.random() * 2 })
    }
    // respawn the prop after a while so the playground never runs out
    setTimeout(() => this.spawn(entry.def), 12000)
  }

  update(dt, playerPos) {
    this.playerBody.setNextKinematicTranslation({ x: playerPos.x, y: playerPos.y + 0.9, z: playerPos.z })
    this.accumulator += dt
    const step = 1 / 60
    let n = 0
    while (this.accumulator >= step && n++ < 3) { this.world.timestep = step; this.world.step(); this.accumulator -= step }
    if (n >= 3) this.accumulator = 0
    for (const e of this.bodies) {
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
      if (d.life < 1) d.mesh.scale.setScalar(Math.max(0.01, d.life))
      if (d.life <= 0) { this.world.removeRigidBody(d.body); this.game.scene.remove(d.mesh); d.mesh.geometry.dispose(); this.debris.splice(i, 1) }
    }
  }
}
