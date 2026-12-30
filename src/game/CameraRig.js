// Follow camera. Drag to orbit, scroll or pinch to zoom. It looks a little ahead of
// a running hero, shakes on impact, glides in to frame things, and hands over
// completely when a cutscene sets "shot".
import * as THREE from 'three'
import { config } from './config.js'

const clamp = THREE.MathUtils.clamp
const want = new THREE.Vector3(), look = new THREE.Vector3()

export class CameraRig {
  constructor(camera, dom) {
    this.camera = camera
    this.yaw = this.targetYaw = 0 // 0 = looking north (-Z)
    this.pitch = this.targetPitch = 0
    this.zoom = this.targetZoom = 1
    this.target = new THREE.Vector3()
    this.lookAt = new THREE.Vector3()
    this.ahead = new THREE.Vector3()
    this.focus = null  // { position, distance, height?, side? } glide in and frame this
    this.shot = null   // { position, look, fov } set every frame by a cutscene
    this.trauma = 0
    this.setupControls(dom)
  }

  setupControls(dom) {
    const pointers = new Map()
    let last = null, moved = 0, pinch = 0
    dom.addEventListener('pointerdown', (e) => { pointers.set(e.pointerId, e); last = e; moved = 0 })
    addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return
      pointers.set(e.pointerId, e)
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
        if (pinch) this.targetZoom = clamp(this.targetZoom * (pinch / d), 0.5, 1.7)
        pinch = d; moved = 99
        return
      }
      const dx = e.clientX - last.clientX, dy = e.clientY - last.clientY
      last = e; moved += Math.abs(dx) + Math.abs(dy)
      if (moved > 5) { this.targetYaw -= dx * 0.0055; this.targetPitch = clamp(this.targetPitch + dy * 0.0025, -0.42, 0.55) }
    })
    const up = (e) => { pointers.delete(e.pointerId); if (pointers.size < 2) pinch = 0; last = [...pointers.values()][0] || null }
    addEventListener('pointerup', up); addEventListener('pointercancel', up)
    dom.addEventListener('wheel', (e) => { e.preventDefault(); this.targetZoom = clamp(this.targetZoom * (1 + clamp(e.deltaY, -60, 60) * 0.0016), 0.5, 1.7) }, { passive: false })
    this.wasDrag = () => moved > 7
  }

  shake(amount) { this.trauma = Math.min(1, this.trauma + amount) }
  snap(target) { this.target.copy(target); this.update(1, target, null, true) }

  update(dt, heroPos, velocity, instant = false) {
    const c = config.camera, cam = this.camera, ease = (r) => (instant ? 1 : 1 - Math.exp(-r * dt))
    let fov = c.fov
    this.yaw += (this.targetYaw - this.yaw) * ease(7)
    this.pitch += (this.targetPitch - this.pitch) * ease(7)
    this.zoom += (this.targetZoom - this.zoom) * ease(7)
    if (this.shot) {
      cam.position.copy(this.shot.position); this.lookAt.copy(this.shot.look); fov = this.shot.fov || c.fov
      this.target.copy(heroPos)
    } else {
      if (velocity && !this.focus) this.ahead.lerp(want.set(velocity.x, 0, velocity.z).multiplyScalar(c.lookAhead), ease(1.6)); else this.ahead.multiplyScalar(1 - ease(3))
      this.target.lerp(look.copy(this.focus ? this.focus.position : heroPos).add(this.ahead), ease(this.focus ? 3 : c.followSpeed))
      const f = this.focus
      const dist = f ? f.distance : clamp(c.distance * this.zoom, c.minDistance, c.maxDistance)
      const height = f ? f.height ?? f.distance * 0.45 : c.height * this.zoom
      const a = Math.atan2(height, dist) + (f ? 0 : this.pitch), len = Math.hypot(dist, height), yaw = f?.yaw ?? this.yaw
      want.set(this.target.x + Math.sin(yaw) * Math.cos(a) * len, this.target.y + Math.sin(a) * len, this.target.z + Math.cos(yaw) * Math.cos(a) * len)
      cam.position.lerp(want, ease(f ? 2.6 : 6))
      // "side" slides the subject off-centre to leave room for a panel
      look.set(this.target.x, this.target.y + 1.3, this.target.z)
      if (f?.side) look.add(want.set(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(f.side))
      this.lookAt.lerp(look, ease(f ? 3 : 9))
    }
    cam.lookAt(this.lookAt)
    if (this.trauma > 0) {
      const s = this.trauma * this.trauma, t = performance.now() * 0.03
      cam.position.x += Math.sin(t * 1.7) * s * 0.5; cam.position.y += Math.sin(t * 2.3) * s * 0.4; cam.rotation.z += Math.sin(t * 1.3) * s * 0.03
      this.trauma = Math.max(0, this.trauma - dt * 1.8)
    }
    const f = cam.fov + (fov - cam.fov) * ease(this.shot ? 20 : 5)
    if (Math.abs(f - cam.fov) > 0.01) { cam.fov = f; cam.updateProjectionMatrix() }
  }
}
