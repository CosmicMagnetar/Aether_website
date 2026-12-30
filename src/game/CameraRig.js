// Isometric-ish follow camera. Drag to orbit, scroll / pinch to zoom.
// When a zone is open the camera glides in to frame the building.
import * as THREE from 'three'
import { config } from './config.js'

export class CameraRig {
  constructor(camera, dom) {
    this.camera = camera
    this.yaw = 0              // 0 = looking north (-Z)
    this.targetYaw = 0
    this.zoom = 1
    this.target = new THREE.Vector3()
    this.lookAt = new THREE.Vector3()
    this.focus = null         // { position, distance }
    this.setupControls(dom)
  }

  setupControls(dom) {
    let dragging = false, lastX = 0, moved = 0
    const pointers = new Map()
    let pinch = 0
    dom.addEventListener('pointerdown', (e) => { pointers.set(e.pointerId, e); dragging = true; lastX = e.clientX; moved = 0 })
    addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return
      pointers.set(e.pointerId, e)
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]
        const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
        if (pinch) this.zoom = THREE.MathUtils.clamp(this.zoom * (pinch / d), 0.5, 1.8)
        pinch = d; return
      }
      if (!dragging) return
      const dx = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(dx)
      this.targetYaw -= dx * 0.006
    })
    const up = (e) => { pointers.delete(e.pointerId); if (pointers.size < 2) pinch = 0; if (!pointers.size) dragging = false }
    addEventListener('pointerup', up); addEventListener('pointercancel', up)
    dom.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom = THREE.MathUtils.clamp(this.zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.5, 1.8) }, { passive: false })
    this.wasDrag = () => moved > 6
  }

  snap(target) {
    this.target.copy(target)
    this.update(1, target, true)
  }

  update(dt, playerPos, instant = false) {
    const c = config.camera
    this.yaw += (this.targetYaw - this.yaw) * Math.min(1, dt * 6)
    const goal = this.focus ? this.focus.position : playerPos
    const k = instant ? 1 : Math.min(1, dt * c.followSpeed)
    this.target.lerp(goal, k)
    const dist = this.focus ? this.focus.distance : THREE.MathUtils.clamp(c.distance * this.zoom, c.minDistance, c.maxDistance)
    const height = this.focus ? this.focus.distance * 0.6 : c.height * this.zoom
    const desired = new THREE.Vector3(
      this.target.x + Math.sin(this.yaw) * dist,
      this.target.y + height,
      this.target.z + Math.cos(this.yaw) * dist,
    )
    if (instant) this.camera.position.copy(desired)
    else this.camera.position.lerp(desired, Math.min(1, dt * 3.5))
    this.lookAt.lerp(new THREE.Vector3(this.target.x, this.target.y + 1.2, this.target.z), instant ? 1 : Math.min(1, dt * 6))
    this.camera.lookAt(this.lookAt)
    if (this.camera.fov !== c.fov) { this.camera.fov = c.fov; this.camera.updateProjectionMatrix() }
  }
}
