// The hero. Movement has weight: you build up speed, drift on ice, lean into turns,
// jump on things, bounce off mushrooms and get shoved by obstacles. You can steer by
// hand or send the hero somewhere (travel), and they run there along the paths.
import * as THREE from 'three'
import { loadModel, Animator } from '../models/ModelLibrary.js'
import { walkHeight, isWalkable, walkLimit, riverFactor, bridgeHeight } from '../world/terrainData.js'
import { biomeWeights, BIOMES } from '../world/biomes.js'
import { SPAWN } from '../world/layout.js'
import { config } from '../game/config.js'
import { shared } from '../world/shared.js'
import { findRoute } from './Navigator.js'

const FROST = BIOMES.findIndex((b) => b.id === 'frost')
const angle = (d) => Math.atan2(Math.sin(d), Math.cos(d))
const tmp = new THREE.Vector3()

export class Player {
  constructor(game, world) {
    this.game = game
    this.world = world
    this.position = new THREE.Vector3(SPAWN.x, walkHeight(SPAWN.x, SPAWN.z), SPAWN.z)
    this.velocity = new THREE.Vector3()
    this.yaw = SPAWN.facing
    this.grounded = true
    this.speed = 0
    this.enabled = true   // false while a screen, chat or cutscene is open
    this.locked = false   // true while a cutscene moves the hero
    this.stun = 0
    this.immune = 0       // just after being hit
    this.busy = 0         // seconds left of a one-shot animation
    this.route = null
    this.hasSword = false
    this.swingCooldown = 0
    this.air = 0
    this.step = 0
    this.squash = 0; this.squashV = 0
    this.roll = 0
    this.glide = 0
    this.root = new THREE.Group()
  }

  async load() {
    const { object, animations } = await loadModel('hero')
    this.model = object
    this.root.add(object)
    this.game.scene.add(this.root)
    this.world.blobs.add(this.root, 0.62)
    this.anim = new Animator(object, animations)
    this.anim.play('idle', 0)
    object.traverse((o) => { if (o.name === 'hand_R') this.hand = o })
    this.makeSlash()
    this.sync(0)
  }

  // --- being sent somewhere ---------------------------------------------------
  /** Run to (x, z) along the paths. */
  travel(x, z, { onArrive = null, stop = 0.5, face = null } = {}) {
    const points = findRoute(this.position.x, this.position.z, x, z)
    const length = points.reduce((s, p, i) => s + Math.hypot(p.x - (i ? points[i - 1].x : this.position.x), p.z - (i ? points[i - 1].z : this.position.z)), 0)
    this.route = { points, i: 0, onArrive, stop, face, length, stuck: 0, best: Infinity }
    this.game.hud.travelling(length > 25)
    return length
  }
  cancelTravel() { if (this.route) { this.route = null; this.game.hud.travelling(false) } }

  followRoute(dt, wish) {
    const r = this.route, p = this.position
    let q = r.points[r.i]
    while (r.i < r.points.length - 1 && Math.hypot(q.x - p.x, q.z - p.z) < 1.9) { q = r.points[++r.i]; r.best = Infinity }
    const last = r.i === r.points.length - 1, d = Math.hypot(q.x - p.x, q.z - p.z)
    if (last && d < r.stop) {
      this.route = null
      this.game.hud.travelling(false)
      if (r.face) this.yaw = Math.atan2(r.face.x - p.x, r.face.z - p.z)
      r.onArrive?.()
      return 0
    }
    // stuck behind something: hop first, then skip ahead, then give up politely
    if (d < r.best - 0.25) { r.best = d; r.stuck = 0 } else r.stuck += dt
    if (r.stuck > 0.35 && this.grounded && !r.hopped) { this.jump(); r.hopped = true }
    if (r.stuck > 1.1) { r.hopped = false; r.stuck = 0; r.best = Infinity; r.tries = (r.tries || 0) + 1; if (!last) r.i++ }
    if ((r.tries || 0) > 5) { this.cancelTravel(); this.game.hud.toast('The way is blocked. Take over from here!'); return 0 }
    wish.set(q.x - p.x, 0, q.z - p.z).normalize()
    // steer round whatever is in the way
    for (const c of this.world.colliders) {
      const cx = c.x - p.x, cz = c.z - p.z, ahead = cx * wish.x + cz * wish.z
      if (ahead < 0 || ahead > 3.2 || (c.top !== undefined && p.y > c.top - 0.3)) continue
      const side = cx * -wish.z + cz * wish.x, room = c.r + 0.75
      if (Math.abs(side) >= room) continue
      if (c.hop) { if (ahead < 1.7 + this.speed * 0.09 && this.grounded) this.jump(); continue }
      if (last && Math.hypot(c.x - q.x, c.z - q.z) < c.r + 0.6) continue
      const k = (1 - Math.abs(side) / room) * (1 - ahead / 3.6) * 1.8, sg = side > 0 ? -1 : 1
      wish.x += -wish.z * sg * k; wish.z += wish.x * sg * k
    }
    wish.normalize()
    const left = last ? d : d + 4
    return Math.min(r.length > 25 ? config.player.travelSpeed : config.player.runSpeed, 2.6 + left * 2.2)
  }

  // --- each frame ---------------------------------------------------------------
  update(dt, t) {
    const { inputs, audio } = this.game, cfg = config.player, p = this.position, v = this.velocity
    const wish = tmp.set(0, 0, 0)
    let target = 0
    this.stun = Math.max(0, this.stun - dt)
    this.immune = Math.max(0, this.immune - dt)
    this.busy = Math.max(0, this.busy - dt)
    this.swingCooldown -= dt
    if (this.enabled && !this.locked) {
      let { x: mx, y: my } = inputs.move
      const len = Math.hypot(mx, my)
      if (len > 0.05) {
        this.cancelTravel()
        const yaw = this.game.cameraRig.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw)
        wish.set(fx * my - fz * mx, 0, fz * my + fx * mx).normalize()
        target = (inputs.running ? cfg.runSpeed : cfg.walkSpeed) * Math.min(1, len)
      } else if (this.route) target = this.followRoute(dt, wish)
    } else if (this.route) this.cancelTravel()

    const ice = this.grounded ? biomeWeights(p.x, p.z)[FROST] : 0
    const grip = (this.stun > 0 ? 0.6 : this.grounded ? (target > 0 ? cfg.acceleration : cfg.friction) : 1.8) * (1 - ice * 0.78)
    const k = 1 - Math.exp(-grip * dt)
    if (this.stun <= 0) { v.x += (wish.x * target - v.x) * k; v.z += (wish.z * target - v.z) * k } else { v.x *= 1 - k * 0.5; v.z *= 1 - k * 0.5 }

    if (!this.locked) this.move(dt)

    // up and down
    const jump = this.enabled && !this.locked && inputs.jump
    if (jump && !this.wasJump) this.jump()
    this.wasJump = jump
    const { h, on } = this.world.surfaceAt(p.x, p.z, p.y)
    if (!this.locked) {
      const floaty = this.glide > 0 && v.y < 0
      this.glide = Math.max(0, this.glide - dt)
      v.y -= cfg.gravity * (floaty ? 0.16 : jump && v.y > 0 ? 0.8 : 1) * dt
      if (floaty) v.y = Math.max(v.y, -2.2)
      p.y += v.y * dt
    }
    if (p.y <= h || (this.grounded && v.y <= 0 && p.y - h < 0.42)) {
      if (!this.grounded || this.air > 0.12) this.land(on)
      p.y = h; if (v.y < 0) v.y = 0
      this.grounded = true; this.air = 0
      if (on && !on.bounce) { p.x += on.dx || 0 }
    } else { this.grounded = false; this.air += dt }
    if (p.y < -1.2 && riverFactor(p.x, p.z) > 0.5 && bridgeHeight(p.x, p.z) === null) this.splash()

    // facing, leaning, squashing
    this.speed = Math.hypot(v.x, v.z)
    if (this.speed > 0.25 && this.stun <= 0 && !this.locked) {
      const d = angle(Math.atan2(v.x, v.z) - this.yaw), turn = d * (1 - Math.exp(-cfg.turnSpeed * dt))
      this.yaw += turn
      this.roll += (THREE.MathUtils.clamp((-turn / Math.max(dt, 0.001)) * this.speed * cfg.lean * 0.12, -0.32, 0.32) - this.roll) * Math.min(1, dt * 9)
    } else this.roll *= 1 - Math.min(1, dt * 9)
    this.squashV += (-this.squash * 210 - this.squashV * 15) * dt
    this.squash += this.squashV * dt

    this.step += this.speed * dt
    if (this.grounded && this.speed > 3 && this.step > 1.7) {
      this.step = 0
      audio.sfx(bridgeHeight(p.x, p.z) !== null ? 'stepWood' : ice > 0.4 ? 'stepSnow' : 'step', Math.min(1, this.speed / 10))
      if (this.speed > 6.5) this.world.effects.dust(p, this.speed > 11 ? 5 : 3)
    }
    if (this.speed > 11 && this.grounded && Math.random() < 0.5) this.world.effects.burst(p, { count: 1, color: '#bfe8ff', speed: 0.3, up: 0.4, spread: 0.5, size: 0.22, life: 0.6 })
    if (this.glide > 0 && !this.grounded && Math.random() < 0.6) this.world.effects.burst(p, { count: 1, color: '#fff3c4', speed: 0.4, up: -0.5, spread: 0.6, size: 0.24, life: 0.9 })
    this.animate(dt)
    this.sync(dt)
  }

  move(dt) {
    const p = this.position, v = this.velocity
    const nx = p.x + v.x * dt, nz = p.z + v.z * dt
    const lim = walkLimit(nx, nz), r = Math.hypot(nx, nz)
    if (r > lim) { // the edge ward: slide along it, never through it
      const ux = nx / r, uz = nz / r, out = v.x * ux + v.z * uz
      p.x = ux * lim; p.z = uz * lim
      if (out > 0) { v.x -= ux * out * 1.15; v.z -= uz * out * 1.15 }
      if (out > 2.5) this.world.touchBarrier()
    } else {
      const airborne = p.y > 0.6 && !this.grounded // you may leap over the river, if you can make it
      if (airborne || isWalkable(nx, p.z)) p.x = nx; else v.x *= 0.2
      if (airborne || isWalkable(p.x, nz)) p.z = nz; else v.z *= 0.2
    }
    for (const c of this.world.colliders) {
      const dx = p.x - c.x, dz = p.z - c.z, min = c.r + 0.42
      if (dx > min || dx < -min || dz > min || dz < -min || (c.top !== undefined && p.y > c.top - 0.32)) continue
      const d2 = dx * dx + dz * dz
      if (d2 >= min * min || d2 < 1e-6) continue
      const d = Math.sqrt(d2), nX = dx / d, nZ = dz / d
      p.x = c.x + nX * min; p.z = c.z + nZ * min
      const into = v.x * nX + v.z * nZ
      if (into < 0) { v.x -= nX * into; v.z -= nZ * into }
    }
  }

  jump() {
    if (!this.grounded || this.stun > 0) return
    this.velocity.y = config.player.jump
    this.grounded = false; this.air = 0.13
    this.squashV = 3.2
    this.game.audio.sfx('jump')
    this.world.effects.dust(this.position, 6)
  }
  land(on) {
    const hard = Math.min(1, -this.velocity.y / 12)
    if (on?.bounce) { this.world.hazards.bounce(on.bounce); return }
    if (hard > 0.15) { this.squashV = -4.5 * hard; this.world.effects.dust(this.position, 4 + Math.round(hard * 12)); this.game.audio.sfx('land', hard) }
  }
  /** Straight up: geysers and mushrooms */
  launch(speed) { this.velocity.y = speed; this.grounded = false; this.air = 0.2; this.squashV = 5; this.position.y += 0.1 }
  /** Shoved by an obstacle */
  knock(dx, dz, force = 9, up = 5) {
    if (this.immune > 0 || this.locked) return
    const l = Math.hypot(dx, dz) || 1
    this.velocity.set((dx / l) * force, up, (dz / l) * force)
    this.grounded = false; this.stun = 0.5; this.immune = 1.8 // long enough to get clear, and a run carries on afterwards
    this.act('hit')
    this.game.audio.sfx('bonk'); this.game.cameraRig.shake(0.35)
    this.world.effects.burst(tmp.copy(this.position).setY(this.position.y + 1), { count: 14, color: '#ffe58a', speed: 4, up: 1.5, size: 0.22, life: 0.5 })
  }
  /** Fell in the river: a splash, then back on the bank */
  splash() {
    const fx = this.world.effects, p = this.position
    fx.burst(tmp.copy(p).setY(-0.4), { count: 40, color: '#9fdcff', glow: 1.2, speed: 3, up: 5, size: 0.3, life: 0.9, gravity: 12 })
    this.game.audio.sfx('splash')
    const r = Math.hypot(p.x, p.z), to = r < 18.5 ? 13.6 : 23.8
    p.x *= to / r; p.z *= to / r; p.y = walkHeight(p.x, p.z) + 0.6
    this.velocity.set(0, 5, 0); this.grounded = false
  }

  // --- actions --------------------------------------------------------------------
  /** Play a one-off clip over the walk cycle */
  act(name, opts) { const d = this.anim.once(name, opts); this.busy = Math.max(0, d - 0.12); return d }

  animate(dt) {
    if (this.busy <= 0 && !this.pose) {
      if (!this.grounded && this.air > 0.12) this.anim.current !== this.anim.actions.jump && this.anim.once('jump', { fade: 0.12 })
      else if (this.speed > 6) this.anim.play('run', 0.15).timeScale = 0.55 + this.speed / 17
      else if (this.speed > 0.5) this.anim.play('walk', 0.18).timeScale = 0.5 + this.speed / 4.6
      else this.anim.play('idle', 0.25)
    }
    this.anim.update(dt)
    if (this.slash.visible) { const u = this.slash.material.uniforms.uK; u.value += dt * 4.2; if (u.value >= 1) this.slash.visible = false }
  }

  makeSlash() {
    const g = new THREE.RingGeometry(0.85, 2.5, 40, 1, -1.5, 3)
    this.slash = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 1 } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uK; varying vec2 vP; void main() { float a = (atan(vP.y, vP.x) + 1.5) / 3.0, r = (length(vP) - 0.85) / 1.65;
        float head = uK * 1.5; float tail = smoothstep(head - 0.65, head, a) * step(a, head);
        gl_FragColor = vec4(mix(vec3(0.3, 0.8, 1.6), vec3(1.6), r * r) * tail * smoothstep(0.0, 0.7, r) * smoothstep(1.0, 0.92, r) * (1.0 - uK), 1.0); }`,
    }))
    this.slash.rotation.set(-Math.PI / 2 + 0.25, 0.25, -Math.PI / 2)
    this.slash.position.y = 0.95
    this.slash.visible = false
    this.root.add(this.slash)
  }

  async equipSword() {
    if (this.hasSword) return
    this.hasSword = true
    const { object } = await loadModel('hero-sword')
    object.rotation.x = 2.18
    object.position.set(-0.015, -0.055, 0)
    ;(this.hand || this.model).add(object)
    this.sword = object
    document.body.classList.add('has-sword')
  }

  attack() {
    if (!this.hasSword || this.swingCooldown > 0 || !this.enabled || this.locked) return
    this.swingCooldown = 0.45
    this.act('attack', { fade: 0.05, speed: 1.15 })
    this.game.audio.sfx('swing')
    if (this.speed < 3) { this.velocity.x += Math.sin(this.yaw) * 3; this.velocity.z += Math.cos(this.yaw) * 3 }
    setTimeout(() => {
      this.slash.visible = true; this.slash.material.uniforms.uK.value = 0
      const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw))
      if (this.game.physics?.hit(this.position, fwd)) { this.game.audio.sfx('hit'); this.game.cameraRig.shake(0.18) }
    }, 130)
  }

  wave() { if (this.busy <= 0) { this.act('wave'); this.game.villagers?.waveBack() } }

  sync() {
    const p = this.position
    this.root.position.copy(p)
    this.root.rotation.set(0, this.yaw, 0)
    const s = THREE.MathUtils.clamp(this.squash, -0.35, 0.35)
    this.model.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5)
    this.model.rotation.z = this.roll
    shared.uHeroPos.value.copy(p)
  }
}
