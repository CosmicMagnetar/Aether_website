// Creatures that wander, graze, flutter and fly. Purely decorative, though the
// foxes are shy, slimes hop out of your way and the cats like to be waved at.
import * as THREE from 'three'
import { CREATURES } from './layout.js'
import { groundHeight, isWalkable, footprintDistance, pathDistance } from './terrainData.js'
import { biomeAt } from './biomes.js'
import { loadModel, Animator } from '../models/ModelLibrary.js'

const turn = (a, b, k) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * Math.min(1, k) }
const WINGS = ['#ffb3d9', '#ffd97a', '#8fd8ff', '#c9a6ff', '#ff9a7a']

export class Wildlife {
  constructor(game, world) { this.game = game; this.world = world; this.walkers = []; this.flyers = []; this.flies = [] }

  async load() {
    const scene = this.world.scene
    for (const def of CREATURES) for (let i = 0; i < def.count; i++) {
      const { object, animations } = await loadModel(def.model)
      let x = def.x, z = def.z
      for (let k = 0; k < 12; k++) { const a = Math.random() * 6.28, r = Math.random() * def.roam; x = def.x + Math.cos(a) * r; z = def.z + Math.sin(a) * r; if (this.ok(x, z)) break }
      const anim = new Animator(object, animations); anim.play('idle', 0); anim.update(Math.random() * 3)
      const scale = 0.85 + Math.random() * 0.35
      object.scale.setScalar(def.model === 'cat' ? 1.15 : scale)
      scene.add(object)
      const w = { def, object, anim, x, z, yaw: Math.random() * 6.28, wait: Math.random() * 5, speed: 0 }
      this.world.blobs.add(object, def.model === 'sheep' ? 0.6 : 0.42)
      this.walkers.push(w); this.placeWalker(w)
    }
    for (const [model, n, cx, cz, r, y, s, scale] of [['owl', 2, -30, -50, 14, 7, 0.32, 1.5], ['owl', 1, 0, 0, 13, 12, -0.3, 1.5], ['dragon', 1, 24, -54, 20, 19, 0.28, 1.5], ['dragon', 1, 52, 30, 17, 14, -0.33, 1.2]]) {
      for (let i = 0; i < n; i++) {
        const { object, animations } = await loadModel(model)
        const anim = new Animator(object, animations); anim.play('idle', 0); anim.update(i * 0.4)
        object.scale.setScalar(scale); scene.add(object)
        this.flyers.push({ object, anim, cx, cz, r: r + i * 3, y: y + i * 1.5, s, phase: i * 3 })
      }
    }
    for (let i = 0; i < 18; i++) {
      const { object } = await loadModel('butterfly')
      const wings = []
      object.traverse((o) => { if (/^w-?1$/.test(o.name)) wings.push(o); if (o.isMesh && o.material.name === 'leaf') o.material = this.wing(i % WINGS.length) })
      object.scale.setScalar(1.1); scene.add(object)
      const home = this.meadowSpot()
      this.flies.push({ object, wings, home, seed: Math.random() * 100 })
    }
  }

  wing(i) { this.wingMats ||= []; return (this.wingMats[i] ||= new THREE.MeshLambertMaterial({ color: WINGS[i], emissive: WINGS[i], emissiveIntensity: 0.35, side: THREE.DoubleSide })) }
  ok(x, z) { return isWalkable(x, z) && footprintDistance(x, z) > 0.5 && !this.world.colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.6) }
  meadowSpot() {
    for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, r = 24 + Math.random() * 48, x = Math.cos(a) * r, z = Math.sin(a) * r; if (/meadow|village|heart|grove/.test(biomeAt(x, z).id) && this.ok(x, z)) return { x, z } }
    return { x: 0, z: 40 }
  }
  placeWalker(w, hop = 0) { w.object.position.set(w.x, groundHeight(w.x, w.z) + hop, w.z); w.object.rotation.y = w.yaw }

  update(t, dt) {
    const p = this.game.player.position
    for (const w of this.walkers) {
      const dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz)
      if (d > 55) continue
      const { def } = w
      if (def.shy && d < 6 && !(w.fled > t)) { const a = Math.atan2(dx, dz) + (Math.random() - 0.5), r = 7; w.goal = { x: w.x + Math.sin(a) * r, z: w.z + Math.cos(a) * r }; w.fled = t + 2; w.rush = 2.3 }
      if (!w.goal && (w.wait -= dt) < 0) {
        const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * def.roam, g = { x: def.x + Math.cos(a) * r, z: def.z + Math.sin(a) * r }
        if (this.ok(g.x, g.z)) { w.goal = g; w.rush = 1; w.limit = 12 }
      }
      let moving = false
      if (w.goal) {
        const gx = w.goal.x - w.x, gz = w.goal.z - w.z, l = Math.hypot(gx, gz)
        w.limit -= dt
        w.yaw = turn(w.yaw, Math.atan2(gx, gz), dt * 5)
        const v = def.speed * w.rush, nx = w.x + Math.sin(w.yaw) * v * dt, nz = w.z + Math.cos(w.yaw) * v * dt
        if (l < 0.4 || w.limit < 0 || !this.ok(nx, nz)) { w.goal = null; w.wait = 2 + Math.random() * 6 } else { w.x = nx; w.z = nz; moving = true }
      } else if (d < 3.5) w.yaw = turn(w.yaw, Math.atan2(-dx, -dz), dt * 3)
      w.anim.play(moving ? 'walk' : 'idle')
      if (w.anim.current) w.anim.current.timeScale = moving ? w.rush : 1
      w.anim.update(dt)
      this.placeWalker(w)
    }
    for (const f of this.flyers) {
      const a = t * f.s + f.phase, sg = Math.sign(f.s)
      f.object.position.set(f.cx + Math.cos(a) * f.r, f.y + Math.sin(t * 0.5 + f.phase) * 1.8, f.cz + Math.sin(a) * f.r * 0.8)
      f.object.rotation.set(0, -a + (sg > 0 ? 0 : Math.PI), -0.3 * sg, 'YXZ')
      f.anim.update(dt)
    }
    for (const b of this.flies) {
      const s = t * 0.5 + b.seed, x = b.home.x + Math.sin(s) * 2.6 + Math.sin(s * 2.7) * 0.8, z = b.home.z + Math.cos(s * 0.8) * 2.6 + Math.cos(s * 2.1) * 0.8
      b.object.rotation.y = Math.atan2(x - b.object.position.x, z - b.object.position.z)
      b.object.position.set(x, groundHeight(x, z) + 1.1 + Math.sin(s * 3.1) * 0.45, z)
      const flap = Math.sin(t * 17 + b.seed) * 0.95
      b.wings.forEach((w) => { w.rotation.z = (w.name === 'w1' ? 1 : -1) * flap })
    }
  }

  /** Scare or shove small creatures, used by the Gale spell */
  push(x, z, r) { for (const w of this.walkers) { const dx = w.x - x, dz = w.z - z, d = Math.hypot(dx, dz); if (d < r) { w.goal = { x: w.x + (dx / d) * 6, z: w.z + (dz / d) * 6 }; w.rush = 3; w.limit = 1.5 } } }
}
