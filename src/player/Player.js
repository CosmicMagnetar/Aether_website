// Third-person player: moves relative to the camera, slides along colliders,
// follows the ground and bridges, jumps, and drives the character animation.
import * as THREE from 'three'
import { loadModel } from '../models/ModelLibrary.js'
import { walkHeight, isWalkable } from '../world/terrainData.js'
import { SPAWN } from '../world/layout.js'
import { config } from '../game/config.js'

export class Player {
  constructor(game, world) {
    this.game = game
    this.world = world
    this.position = new THREE.Vector3(SPAWN.x, walkHeight(SPAWN.x, SPAWN.z), SPAWN.z)
    this.velocity = new THREE.Vector3()
    this.yaw = SPAWN.facing
    this.grounded = true
    this.speed = 0
    this.enabled = true
    this.root = new THREE.Group()
    this.mixer = null
  }

  async load() {
    const { object, animations, source } = await loadModel('hero')
    this.model = object
    this.hasSword = false
    this.swingCooldown = 0
    this.wasJump = false
    this.root.add(object)
    this.game.scene.add(this.root)
    if (source === 'glb' && animations.length) {
      this.mixer = new THREE.AnimationMixer(object)
      this.actions = Object.fromEntries(animations.map((clip) => [clip.name.toLowerCase(), this.mixer.clipAction(clip)]))
      this.current = this.actions.idle; this.current?.play()
    }
    this.sync()
  }

  play(name) {
    const next = this.actions?.[name]
    if (!next || next === this.current) return
    next.reset().fadeIn(0.2).play(); this.current?.fadeOut(0.2); this.current = next
  }

  update(dt, t) {
    const inputs = this.game.inputs
    const cfg = config.player
    let { x: mx, y: my } = this.enabled ? inputs.move : { x: 0, y: 0 }
    const len = Math.hypot(mx, my)
    if (len > 1) { mx /= len; my /= len }
    // camera-relative direction
    const camYaw = this.game.cameraRig.yaw
    const fwd = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw))
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x)
    const wish = new THREE.Vector3().addScaledVector(fwd, my).addScaledVector(right, mx)
    const target = (this.enabled && inputs.running ? cfg.runSpeed : cfg.walkSpeed) * Math.min(1, wish.length())
    if (wish.lengthSq() > 0.0001) wish.normalize()
    const accel = this.grounded ? cfg.acceleration : cfg.acceleration * 0.35
    this.velocity.x += (wish.x * target - this.velocity.x) * Math.min(1, accel * dt)
    this.velocity.z += (wish.z * target - this.velocity.z) * Math.min(1, accel * dt)

    // move with axis-separated walkability so we slide along river banks
    const nx = this.position.x + this.velocity.x * dt
    const nz = this.position.z + this.velocity.z * dt
    if (isWalkable(nx, this.position.z)) this.position.x = nx; else this.velocity.x = 0
    if (isWalkable(this.position.x, nz)) this.position.z = nz; else this.velocity.z = 0
    this.resolveColliders()

    // gravity / jump
    const ground = walkHeight(this.position.x, this.position.z)
    const jumpPressed = this.enabled && inputs.jump
    if (this.grounded && jumpPressed && !this.wasJump) { this.velocity.y = cfg.jump; this.grounded = false; this.game.audio?.sfx('jump') }
    this.wasJump = jumpPressed
    this.swingCooldown -= dt
    this.velocity.y -= cfg.gravity * dt
    this.position.y += this.velocity.y * dt
    if (this.position.y <= ground) { this.position.y = ground; this.velocity.y = 0; this.grounded = true }
    else if (this.grounded && this.position.y - ground < 0.4) { this.position.y = ground } // stick to slopes
    else this.grounded = false

    this.speed = Math.hypot(this.velocity.x, this.velocity.z)
    if (this.speed > 0.2) {
      const want = Math.atan2(this.velocity.x, this.velocity.z)
      let d = want - this.yaw
      d = Math.atan2(Math.sin(d), Math.cos(d))
      this.yaw += d * Math.min(1, dt * cfg.turnSpeed)
    }
    this.sync()
    if (this.mixer) {
      this.play(this.speed > cfg.walkSpeed + 1 ? 'run' : this.speed > 0.4 ? 'walk' : 'idle')
      this.mixer.update(dt)
    } else {
      this.model.userData.animate?.(dt, t, { speed: this.speed, grounded: this.grounded, vy: this.velocity.y })
    }
  }

  /** Called after the sword is pulled from the stone */
  equipSword(swordObject) {
    this.hasSword = true
    const slot = this.model.userData.handSlot
    if (slot) { swordObject.rotation.set(Math.PI / 2, 0, 0); swordObject.position.set(0, 0, 0.05); slot.add(swordObject) }
    else this.model.add(swordObject)
  }

  /** Sword swing: plays the animation and asks physics what it hit */
  attack() {
    if (!this.hasSword || this.swingCooldown > 0 || !this.enabled) return
    this.swingCooldown = 0.5
    this.model.userData.swing?.()
    this.current && this.play('attack')
    this.game.audio?.sfx('swing')
    setTimeout(() => {
      const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw))
      const hits = this.game.physics?.hit(this.position, fwd) || 0
      if (hits) this.game.audio?.sfx('hit')
    }, 180)
  }

  wave() { this.model.userData.wave?.(); this.game.villagers?.waveBack() }

  resolveColliders() {
    const p = this.position, R = 0.45
    for (const c of this.world.colliders) {
      const dx = p.x - c.x, dz = p.z - c.z
      const min = c.r + R
      const d2 = dx * dx + dz * dz
      if (d2 < min * min && d2 > 1e-6) {
        const d = Math.sqrt(d2), push = (min - d) / d
        p.x += dx * push; p.z += dz * push
      }
    }
  }

  sync() {
    this.root.position.copy(this.position)
    this.root.rotation.y = this.yaw
    // keep the blob shadow on the ground while jumping
    const blob = this.model?.userData.blob
    if (blob) blob.position.y = walkHeight(this.position.x, this.position.z) - this.position.y + 0.04
  }
}
