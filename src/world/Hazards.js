// Obstacles: log hurdles, spinning beams, swinging rune blades, geysers, bounce
// mushrooms, crystal thorns and floating rune steps. They shove the hero around;
// nothing here ever hurts. Positions live in layout.js.
import * as THREE from 'three'
import { HAZARDS } from './layout.js'
import { groundHeight } from './terrainData.js'
import { loadModel, Animator } from '../models/ModelLibrary.js'

const MODEL = { log: 'log-hurdle', spinner: 'spinner', pendulum: 'pendulum', geyser: 'geyser', bounce: 'bounce-mushroom', thorns: 'thorns', step: 'rune-step' }
const v = new THREE.Vector3(), dir = new THREE.Vector3(), q = new THREE.Quaternion()

export class Hazards {
  constructor(game, world) { this.game = game; this.world = world; this.list = [] }

  async load() {
    await Promise.all(HAZARDS.map(async (def) => {
      const { object, animations } = await loadModel(MODEL[def.type])
      const y = groundHeight(def.x, def.z)
      object.position.set(def.x, y + (def.type === 'step' ? def.y : 0), def.z)
      object.rotation.y = def.rotation || 0
      this.world.scene.add(object)
      const h = { ...def, y0: y, object, phase: def.phase || 0, wait: 0 }
      if (animations.length) { h.anim = new Animator(object, animations); h.anim.play('idle', 0) }
      object.traverse((o) => { if (/^(arm|swing|cap)$/.test(o.name)) h.node = o })
      const col = this.world.colliders, c = Math.cos(object.rotation.y), s = Math.sin(object.rotation.y)
      if (def.type === 'log') for (let i = -3; i <= 3; i++) col.push({ x: def.x + c * i * 0.55, z: def.z - s * i * 0.55, r: 0.36, top: y + 0.74, hop: true })
      if (def.type === 'pendulum') for (const e of [-2.6, 2.6]) col.push({ x: def.x + c * e, z: def.z - s * e, r: 0.55 })
      if (def.type === 'spinner') col.push({ x: def.x, z: def.z, r: 0.5 })
      if (def.type === 'geyser') col.push({ x: def.x, z: def.z, r: 0.62, top: y + 0.5 })
      if (def.type === 'bounce') col.push({ x: def.x, z: def.z, r: 0.85, top: y + 1.05, hop: true })
      if (def.type === 'step') { h.platform = { x: def.x, z: def.z, r: 1.15, y: object.position.y, dx: 0, dz: 0 }; this.world.platforms.push(h.platform) }
      if (def.type === 'bounce') this.world.platforms.push({ x: def.x, z: def.z, r: 1.1, y: y + 1.08, bounce: h })
      this.list.push(h)
    }))
  }

  update(t, dt) {
    const hero = this.game.player, p = hero.position, fx = this.world.effects
    for (const h of this.list) {
      const dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz), near = d < 45
      h.wait -= dt
      if (h.anim && near) {
        const a = h.anim.current
        if (a && h.type !== 'bounce') { const T = a.getClip().duration; let k = ((t * (h.dir || 1) + h.phase) % T + T) % T; h.k = k / T; a.time = k; h.anim.update(0) } else h.anim.update(dt)
      }
      if (h.type === 'step') {
        const o = h.object, sway = h.sway ? Math.sin(t * 0.7 + h.x) * 1.1 : 0, bob = Math.sin(t * 1.1 + h.z) * 0.1
        const nx = h.x + sway, y = h.y0 + h.y + bob
        h.platform.dx = nx - o.position.x; h.platform.dy = y - o.position.y
        o.position.set(nx, y, h.z); h.platform.x = nx; h.platform.y = y
        continue
      }
      if (h.type === 'geyser') {
        const k = (t + h.phase) % 6.5
        if (near && k > 3.4 && k < 4.6 && Math.random() < 0.35) fx.burst(v.set(h.x, h.y0 + 0.5, h.z), { count: 2, color: '#ff9a4a', speed: 0.5, up: 1.6, size: 0.16, life: 0.5 })
        if (k > 4.6 && k < 5.7) {
          if (near) {
            fx.burst(v.set(h.x, h.y0 + 0.5, h.z), { count: 5, color: '#ff8a3a', glow: 2.6, speed: 0.9, up: 13, spread: 0.3, size: 0.55, life: 0.9, gravity: 10 })
            fx.burst(v, { count: 2, color: '#d8cfe6', speed: 1.4, up: 9, size: 0.7, life: 1, grow: 1, solid: 0.45 })
          }
          if (!h.on) { h.on = true; if (d < 26) this.game.audio.sfx('geyser', 1 - d / 26) }
          if (d < 1.25 && p.y - h.y0 < 3 && h.wait <= 0) { hero.launch(16); h.wait = 1 }
        } else h.on = false
        continue
      }
      if (!near || h.wait > 0 || hero.locked) continue
      const up = p.y - h.y0
      if (h.type === 'spinner' && d < 3.1 && up < 0.95 && h.node) {
        dir.set(1, 0, 0).applyQuaternion(h.node.getWorldQuaternion(q))
        const along = dx * dir.x + dz * dir.z, across = dx * -dir.z + dz * dir.x
        if (Math.abs(across) < 0.62 && Math.abs(along) > 0.4) { const sg = -Math.sign(along) * (h.dir || 1); hero.knock(-dir.z * sg + (dx / d) * 0.6, dir.x * sg + (dz / d) * 0.6, 11, 5.5); h.wait = 0.7 }
      } else if (h.type === 'pendulum' && d < 5 && h.node) {
        h.node.getWorldPosition(v); dir.set(0, -3.25, 0).applyQuaternion(h.node.getWorldQuaternion(q)); v.add(dir)
        if (Math.hypot(p.x - v.x, p.z - v.z) < 1.15 && Math.abs(p.y + 0.9 - v.y) < 1.5) {
          const c = Math.cos(h.object.rotation.y), s = Math.sin(h.object.rotation.y), side = Math.sign((p.x - v.x) * c - (p.z - v.z) * s) || 1
          hero.knock(c * side, -s * side, 12, 5); h.wait = 0.9
        }
      } else if (h.type === 'thorns' && d < 1.75 && up < 1.1 && h.k > 0.46 && h.k < 0.86) { hero.knock(dx / (d || 1), dz / (d || 1), 9, 6); h.wait = 0.8 }
    }
  }

  /** Called by the hero when landing on a bounce mushroom */
  bounce(h) {
    this.game.player.launch(h.power || 13)
    this.game.audio.sfx('bounce')
    this.world.effects.burst(v.set(h.x, h.y0 + 1.2, h.z), { count: 18, color: '#7dffd4', speed: 3, up: 1.5, size: 0.2, life: 0.8 })
    h.anim?.once('bounce', { fade: 0.02 })
    setTimeout(() => h.anim?.play('idle', 0.2), 650)
  }
}
