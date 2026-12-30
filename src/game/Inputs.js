// Keyboard + touch joystick, exposed as a simple state object.
export class Inputs {
  constructor() {
    this.keys = new Set()
    this.joystick = { x: 0, y: 0, active: false }
    this.listeners = {}
    addEventListener('keydown', (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return
      if (e.code === 'Space') e.preventDefault()
      this.keys.add(e.code)
      this.emit('keydown', e)
    })
    addEventListener('keyup', (e) => this.keys.delete(e.code))
    addEventListener('blur', () => this.keys.clear())
    this.setupJoystick()
    const j = document.getElementById('jump-btn')
    j?.addEventListener('pointerdown', (e) => { e.preventDefault(); this.touchJump = true })
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) j?.addEventListener(n, () => { this.touchJump = false })
  }
  on(name, fn) { (this.listeners[name] ||= []).push(fn) }
  emit(name, e) { for (const fn of this.listeners[name] || []) fn(e) }

  /** Movement axes in -1..1 (x = right, y = forward) */
  get move() {
    let x = 0, y = 0
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1
    if (this.joystick.active) { x = this.joystick.x; y = this.joystick.y }
    return { x, y }
  }
  get running() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || Math.hypot(this.joystick.x, this.joystick.y) > 0.92 }
  get jump() { return this.keys.has('Space') || this.touchJump }

  setupJoystick() {
    const pad = document.getElementById('joystick')
    if (!pad) return
    const knob = pad.querySelector('.knob')
    let id = null, cx = 0, cy = 0
    const R = 48
    pad.addEventListener('pointerdown', (e) => {
      id = e.pointerId; pad.setPointerCapture(id)
      const r = pad.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2
      this.joystick.active = true; move(e)
    })
    const move = (e) => {
      if (e.pointerId !== id) return
      let dx = e.clientX - cx, dy = e.clientY - cy
      const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l }
      knob.style.transform = `translate(${dx}px, ${dy}px)`
      this.joystick.x = dx / R; this.joystick.y = -dy / R
    }
    pad.addEventListener('pointermove', move)
    const end = (e) => { if (e.pointerId !== id) return; id = null; this.joystick = { x: 0, y: 0, active: false }; knob.style.transform = '' }
    pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end)
  }
}
