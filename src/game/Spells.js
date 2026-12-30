// Magic. The magician in Glimmercap Grove teaches it; after that keys 1 to 4 (or
// the buttons) cast, using mana that refills by itself.
import * as THREE from 'three'
import { loadParts } from '../models/ModelLibrary.js'
import { groundHeight, isWalkable, pathDistance } from '../world/terrainData.js'
import { config } from './config.js'
import { progress } from './progress.js'

export const SPELLS = [
  { id: 'ember', name: 'Ember Bolt', cost: 18, color: '#ff8a3a', icon: 'M12 2c1 4 5 5.5 5 10.5A5 5 0 0 1 12 18a5 5 0 0 1-5-5.5c0-2 1-3 2-4.5 .5 1.5 1.200 2 2 2.200C10.5 7 11 4.5 12 2Zm0 18v2', hint: 'A bolt of fire. Smashes crates, hay and pumpkins.' },
  { id: 'gale', name: 'Gale Ring', cost: 26, color: '#7fe6ff', icon: 'M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7a2.5 2.5 0 1 1-2.5 2.5', hint: 'A ring of wind that throws everything back.' },
  { id: 'bloom', name: 'Bloom', cost: 22, color: '#ff9fd0', icon: 'M12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M12 9.5C9 6 10 3 12 3s3 3 0 6.5M14.5 12c3.5-3 6.5-2 6.5 0s-3 3-6.5 0M12 14.5c3 3.5 2 6.5 0 6.5s-3-3 0-6.5M9.5 12C6 15 3 14 3 12s3-3 6.5 0', hint: 'Flowers spring up wherever you stand.' },
  { id: 'feather', name: 'Feather Glide', cost: 28, color: '#fff0b0', icon: 'M20 4C12 4 6 9 6 17l-2 3M6 17c6 1 13-2 14-13M9 13h5M12 9h5', hint: 'Leap high and float down slowly.' },
]
const v = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion()

export class Spells {
  constructor(game) {
    this.game = game
    this.mana = 100
    this.known = !!progress.spells
    this.bolts = []; this.blooms = []
    this.cool = 0
    this.light = new THREE.PointLight('#ffffff', 0, 16, 1.6)
    game.scene.add(this.light)
    game.inputs.on('keydown', (e) => { const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (n >= 0) this.cast(n) })
    this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc27a').multiplyScalar(2.6) }))
    this.setupBloom()
    if (this.known) this.unlock(true)
  }

  async setupBloom() {
    const parts = await loadParts('flower'), N = 160, c = new THREE.Color()
    this.pool = parts.map((p) => {
      const m = new THREE.InstancedMesh(p.geometry, p.material, N)
      m.userData.matrix = p.matrix; m.frustumCulled = false; m.count = 0
      for (let i = 0; i < N; i++) m.setColorAt(i, c.set(['#ffd1e6', '#ffe58a', '#c9b3ff', '#ffffff', '#ff9fc4', '#9fd8ff'][i % 6]))
      this.game.scene.add(m)
      return m
    })
  }

  unlock(quiet = false) {
    this.known = true
    progress.spells = true; progress.save()
    this.game.hud.showSpells(SPELLS, (i) => this.cast(i))
    if (!quiet) this.game.hud.toast('You learned four spells. Press 1 to 4 to cast.', 5000)
  }

  cast(i) {
    const { player, hud, audio, world } = this.game, s = SPELLS[i]
    if (!this.known || !s || this.cool > 0 || !player.enabled || player.locked || player.stun > 0) return
    if (this.mana < s.cost) { hud.shakeMana(); return audio.sfx('fizzle') }
    this.mana -= s.cost
    this.cool = 0.45
    hud.pressSpell(i)
    player.act('cast', { speed: 1.7, fade: 0.06 })
    audio.sfx(`spell-${s.id}`)
    const p = player.position, fx = world.effects
    this.flash(p, s.color, 40)
    if (s.id === 'ember') {
      const dir = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)), aim = this.game.physics.target(p, dir, 16)
      if (aim) { dir.set(aim.x - p.x, 0, aim.z - p.z).normalize(); player.yaw = Math.atan2(dir.x, dir.z) }
      setTimeout(() => {
        const mesh = this.core.clone()
        mesh.position.set(p.x, p.y + 1.05, p.z).addScaledVector(dir, 0.8)
        this.game.scene.add(mesh)
        this.bolts.push({ mesh, dir, life: 1.3 })
      }, 170)
    } else if (s.id === 'gale') {
      fx.shockwave(p.x, p.z, 10)
      fx.burst(v.copy(p).setY(p.y + 0.4), { count: 60, color: s.color, speed: 11, up: 0.4, size: 0.3, life: 0.7 })
      this.game.physics.blast(p, 9, 9); world.wildlife.push(p.x, p.z, 9); this.game.cameraRig.shake(0.3)
    } else if (s.id === 'bloom') {
      fx.shockwave(p.x, p.z, 7)
      fx.burst(v.copy(p).setY(p.y + 0.5), { count: 36, color: s.color, glow: 1, speed: 3, up: 3, size: 0.24, life: 1.6, gravity: 2 })
      const now = this.time
      for (let n = 0; n < 40; n++) {
        const a = Math.random() * 6.283, r = 0.8 + Math.sqrt(Math.random()) * 5.5, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r
        if (isWalkable(x, z) && pathDistance(x, z) > -3) this.blooms.push({ x, y: groundHeight(x, z), z, born: now + r * 0.09, yaw: a * 3, s: 0.9 + Math.random() * 0.9 })
      }
      if (this.blooms.length > 160) this.blooms.splice(0, this.blooms.length - 160)
    } else if (s.id === 'feather') {
      player.launch(14); player.glide = 6
      fx.burst(p, { count: 34, color: s.color, speed: 2.4, up: 1, size: 0.3, life: 1 })
    }
  }

  flash(at, color, power = 40) { this.light.color.set(color); this.light.intensity = power; this.light.position.set(at.x, at.y + 1.6, at.z) }

  explode(at) {
    const { world, physics, audio, cameraRig } = this.game
    world.effects.burst(at, { count: 44, color: '#ff8a3a', glow: 2.6, speed: 6, up: 1.5, size: 0.42, life: 0.6 })
    world.effects.burst(at, { count: 10, color: '#6a5468', speed: 1.6, up: 1.4, size: 1, life: 1.1, grow: 1.6, solid: 1 })
    world.effects.shockwave(at.x, at.z, 4)
    physics.blast(at, 3, 7, { smash: true }); world.wildlife.push(at.x, at.z, 4)
    audio.sfx('boom'); cameraRig.shake(0.35); this.flash(at, '#ff8a3a', 70)
  }

  update(dt, t) {
    this.time = t
    this.cool -= dt
    this.light.intensity *= Math.exp(-dt * 5)
    if (this.known) { this.mana = Math.min(100, this.mana + config.spells.regen * dt); this.game.hud.setMana(this.mana, SPELLS) }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i], p = b.mesh.position
      b.life -= dt; p.addScaledVector(b.dir, 19 * dt)
      const g = groundHeight(p.x, p.z) + 0.8; if (p.y < g) p.y = g
      this.game.world.effects.burst(p, { count: 3, color: '#ff9a4a', glow: 2.2, speed: 0.8, up: 0.3, spread: 0.12, size: 0.34, life: 0.45 })
      this.light.position.copy(p); this.light.color.set('#ff8a3a'); this.light.intensity = 30
      const wall = this.game.world.colliders.some((c) => (c.x - p.x) ** 2 + (c.z - p.z) ** 2 < (c.r + 0.15) ** 2 && (c.top === undefined || p.y < c.top))
      const body = this.game.physics.bodies.some((e) => { const q = e.body.translation(); return (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 0.8 && Math.abs(q.y - p.y) < 1.3 })
      if (wall || body || b.life <= 0) { this.game.scene.remove(b.mesh); this.bolts.splice(i, 1); this.explode(p) }
    }
    if (this.blooms.length && this.pool) {
      this.blooms = this.blooms.filter((b) => t - b.born < 16)
      this.blooms.forEach((b, i) => {
        const l = t - b.born, k = l < 0 ? 0 : Math.min(1, l * 2.2), pop = k < 1 ? k * (1 + Math.sin(k * 3.1) * 0.5) : Math.min(1, (16 - l) * 0.8)
        M.compose(v.set(b.x, b.y - 0.03, b.z), Q.setFromAxisAngle(UP, b.yaw), new THREE.Vector3().setScalar(Math.max(0.001, pop * b.s)))
        for (const m of this.pool) m.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(M, m.userData.matrix))
      })
      for (const m of this.pool) { m.count = this.blooms.length; m.instanceMatrix.needsUpdate = true }
    } else this.pool?.forEach((m) => { m.count = 0 })
  }
}
const UP = new THREE.Vector3(0, 1, 0)
