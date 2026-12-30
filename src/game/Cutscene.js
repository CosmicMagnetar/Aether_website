// Tiny cutscene director: letterbox bars, a caption and a slow camera orbit.
// Used for the arrival fly-in and for pulling the sword.
import * as THREE from 'three'

export class Cutscene {
  constructor(game) {
    this.game = game
    this.playing = false
    this.el = document.getElementById('cinema')
    this.caption = this.el?.querySelector('.caption')
  }

  play({ position, distance = 12, yawOffset = 0, caption = '', orbit = 0.25 }) {
    this.playing = true
    this.orbit = orbit
    this.baseYaw = this.game.cameraRig.targetYaw
    this.game.cameraRig.targetYaw += yawOffset
    this.game.cameraRig.focus = { position, distance }
    this.el?.classList.add('on')
    if (this.caption) this.caption.textContent = caption
  }

  update(dt) { if (this.playing) this.game.cameraRig.targetYaw += dt * this.orbit }

  stop() {
    this.playing = false
    this.el?.classList.remove('on')
    this.game.cameraRig.focus = null
  }

  /** Arrival: start high above the island, swoop down to the hero. */
  async arrival() {
    const rig = this.game.cameraRig
    this.play({ position: new THREE.Vector3(0, 6, -3), distance: 95, caption: 'Welcome to AETHER, the floating isle of game makers', orbit: 0.12 })
    await new Promise((r) => setTimeout(r, 3200))
    if (!this.playing) return
    this.caption.textContent = 'Find the Sword of Legends beneath the World Tree'
    rig.focus = { position: this.game.player.position.clone(), distance: 22 }
    await new Promise((r) => setTimeout(r, 1800))
    this.stop()
  }
}
