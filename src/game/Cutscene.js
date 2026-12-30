// The film director. A cutscene is a list of shots; each one moves the camera from
// one framing to the next while a caption plays. Skip with Space, Enter, Esc or the button.
//   { dur, from: [position, look], to: [position, look], fov, caption, who, start(), cut }
import * as THREE from 'three'
import { groundHeight } from '../world/terrainData.js'
import { SPAWN, PLAZA, ZONES } from '../world/layout.js'
import { progress } from './progress.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const ease = (k) => k * k * (3 - 2 * k)
const zone = (id) => ZONES.find((z) => z.id === id)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

export class Cutscene {
  constructor(game) {
    this.game = game
    this.playing = false
    this.el = document.getElementById('cinema')
    this.caption = this.el.querySelector('.caption')
    this.who = this.el.querySelector('.who')
    this.fade = document.getElementById('fade')
    this.el.querySelector('.skip').addEventListener('click', () => this.skip())
    addEventListener('keydown', (e) => { if (this.playing && ['Space', 'Enter', 'Escape', 'KeyE'].includes(e.code) && performance.now() - this.began > 500) { e.preventDefault(); e.code === 'Escape' ? this.skip() : this.next() } }, true)
    this.view = { position: V(0, 0, 0), look: V(0, 0, 0), fov: 36 }
  }

  /** Plays the shots, resolves when finished or skipped. onEnd always runs, so put the outcome there. */
  play(shots, { onEnd } = {}) {
    if (this.playing) return Promise.resolve()
    const { player, cameraRig } = this.game
    this.playing = true; this.began = performance.now()
    player.enabled = false; player.locked = true; player.velocity.set(0, 0, 0); player.cancelTravel()
    document.body.classList.add('cinematic')
    this.shots = shots; this.i = -1
    return new Promise((resolve) => {
      this.finish = () => {
        this.playing = false
        cameraRig.shot = null
        document.body.classList.remove('cinematic')
        player.locked = false; player.enabled = true; player.pose = false
        onEnd?.()
        resolve()
      }
      this.next()
    })
  }
  next() {
    const last = this.shots[this.i]
    last?.end?.()
    this.i++
    const s = this.shots[this.i]
    if (!s) return this.finish()
    this.t = 0
    s.start?.()
    this.caption.textContent = s.caption || ''
    this.who.textContent = s.who || ''
    this.caption.style.animation = 'none'; void this.caption.offsetWidth; this.caption.style.animation = ''
    if (s.cut) { this.fade.classList.remove('cut'); void this.fade.offsetWidth; this.fade.classList.add('cut') }
  }
  skip() { if (!this.playing) return; for (let k = this.i; k < this.shots.length; k++) { if (k > this.i) this.shots[k].start?.(true); this.shots[k].end?.() } this.i = this.shots.length; this.finish() }

  update(dt) {
    if (!this.playing) return
    const s = this.shots[this.i]
    this.t += dt
    const k = Math.min(1, this.t / s.dur), e = s.linear ? k : ease(k)
    const get = (x) => (typeof x === 'function' ? x() : x), a = get(s.from), b = get(s.to) || a
    this.view.position.lerpVectors(a[0], b[0], e); this.view.look.lerpVectors(a[1], b[1], e)
    this.view.fov = s.fov ? (Array.isArray(s.fov) ? s.fov[0] + (s.fov[1] - s.fov[0]) * e : s.fov) : 36
    this.view.position.y = Math.max(this.view.position.y, Math.hypot(this.view.position.x, this.view.position.z) < 84 ? groundHeight(this.view.position.x, this.view.position.z) + 0.6 : -99)
    this.game.cameraRig.shot = this.view
    s.tick?.(k, dt)
    if (k >= 1) this.next()
  }

  // --- the films ----------------------------------------------------------------
  arrival() {
    const { player, world, hud, audio } = this.game, P = player.position
    const home = V(SPAWN.x, groundHeight(SPAWN.x, SPAWN.z), SPAWN.z)
    const place = (id, a, b, up, caption, dur = 2.5) => { const z = zone(id), y = groundHeight(z.x, z.z); return { dur, cut: true, linear: true, fov: 42, caption, from: [V(z.x + a[0], y + a[1], z.z + a[2]), V(z.x, y + up, z.z)], to: [V(z.x + b[0], y + b[1], z.z + b[2]), V(z.x, y + up + 0.6, z.z)] } }
    const drop = () => { player.locked = true; P.set(home.x, home.y + 15, home.z); player.yaw = Math.PI; player.glide = 0 }
    return this.play([
      { dur: 5.2, fov: [48, 40], caption: 'Far above the clouds, there is an island built by people who make games.', from: [V(120, 34, 168), V(0, 2, 0)], to: [V(44, 40, 112), V(0, 4, 0)], start: drop },
      { dur: 3.4, cut: true, fov: 44, caption: 'At its heart sleeps the World Tree.', from: [V(-13, 2.2, 21), V(0, 7, -4)], to: [V(8, 5, 22), V(0, 9, -4)] },
      place('history', [-12, 5, 14], [-8, 9, 16], 7, 'Its stories are kept in frost…', 2.3),
      place('achievements', [-10, 3, -9], [-13, 5, -4], 2.6, '…its treasures are forged in fire…', 2.3),
      place('contact', [-12, 3.4, 4], [-10, 3, 8], 3, '…and its door is always open.', 2.4),
      { dur: 3, cut: true, fov: 40, caption: 'You are just in time, adventurer.', from: () => [V(home.x + 1.4, home.y + 0.9, home.z - 6), V(home.x, P.y + 1, home.z)], to: () => [V(home.x + 0.6, home.y + 1.6, home.z - 7.4), V(home.x, P.y + 1, home.z)],
        start: (skipped) => { drop(); if (!skipped) player.anim.once('jump') },
        tick: (k) => { const u = Math.min(1, k * 1.5); P.y = home.y + 15 * (1 - u) * (1 - u * 0.4); player.yaw = Math.PI + (1 - u) * 5; if (u >= 1 && !this.landed) { this.landed = true; player.squashV = -4; world.effects.shockwave(P.x, P.z, 9); world.effects.dust(P, 26); audio.sfx('land', 1); this.game.cameraRig.shake(0.4); player.anim.play('idle') } } },
    ], { onEnd: () => { this.landed = false; P.copy(home); player.yaw = Math.PI; player.velocity.set(0, 0, 0); player.anim.play('idle'); this.game.cameraRig.snap(P); hud.titleCard() } })
  }

  pullSword(z) {
    const { player, world, audio, cameraRig } = this.game, a = z.anchor, P = player.position, fx = world.effects
    const spot = V(PLAZA.x, groundHeight(PLAZA.x, PLAZA.z + 2.1), PLAZA.z + 2.1)
    const chest = () => V(P.x, P.y + 1.3, P.z)
    return this.play([
      { dur: 1.7, fov: 34, caption: 'The Sword of Legends has waited a long time.', from: () => [V(a.x + 4.5, a.y + 1.1, a.z + 6), V(a.x, a.y + 1.2, a.z)], to: () => [V(a.x + 2.8, a.y + 1, a.z + 5.2), V(a.x, a.y + 1.4, a.z)], start: () => { P.copy(spot); player.yaw = Math.PI; player.anim.play('idle') } },
      { dur: 2.7, cut: true, fov: [40, 30], linear: true, from: [V(a.x - 4.2, a.y + 0.9, a.z + 3.6), V(a.x, a.y + 1.5, a.z + 0.6)], to: [V(a.x - 2.6, a.y + 1.4, a.z + 3.8), V(a.x, a.y + 2.2, a.z + 0.4)],
        start: (skipped) => { if (skipped) return; z.animator.once('pull'); audio.sfx('sword'); player.act('cast', { speed: 0.5 }) },
        tick: (k) => { cameraRig.shake(0.03 + k * 0.05); fx.beam.material.uniforms.uPower.value = 0.4 + k * 1.1; if (Math.random() < 0.5) fx.burst(a, { count: 2, color: '#9fe8ff', speed: 1.6, up: 4, spread: 1.4, size: 0.2, life: 1 }) } },
      { dur: 3.4, cut: true, fov: 38, caption: 'Every name of AETHER is carved along its blade.', from: () => [V(P.x + 5.6, P.y + 0.6, P.z + 0.8), chest().add(V(0, 0.4, 0))], to: () => [V(P.x + 4.2, P.y + 1, P.z + 2.8), chest().add(V(0, 0.7, 0))],
        start: () => { this.takeSword(z); fx.beam.material.uniforms.uPower.value = 0.35; player.yaw = 1.15; player.pose = true; player.anim.once('raise'); fx.shockwave(P.x, P.z, 14); fx.burst(V(P.x, P.y + 2.4, P.z), { count: 90, color: '#9fe8ff', glow: 2.4, speed: 8, up: 2, size: 0.35, life: 1.1 }); this.game.spells.flash(P, '#9fe8ff', 120); audio.sfx('shine'); cameraRig.shake(0.5) } },
    ], { onEnd: () => { fx.beam.material.uniforms.uPower.value = 0.35 } })
  }
  /** The outcome of pulling the sword, also used when a visitor comes back */
  takeSword(z) {
    z.inStone = false
    z.object.traverse((o) => { if (o.name === 'blade') o.visible = false })
    this.game.player.equipSword()
    progress.sword = true; progress.save()
  }

  magician(n) {
    const { player, world, audio } = this.game, P = player.position, fx = world.effects, y = n.object.position.y
    const side = Math.atan2(P.x - n.x, P.z - n.z), dir = V(Math.sin(side), 0, Math.cos(side)), left = V(dir.z, 0, -dir.x)
    const stand = V(n.x, 0, n.z).addScaledVector(dir, 2.6); stand.y = groundHeight(stand.x, stand.z)
    const at = (f, s, h) => V(n.x, y + h, n.z).addScaledVector(dir, f).addScaledVector(left, s)
    const lines = n.data.lines?.length ? n.data.lines : ['Magic is only a game whose rules you have not read yet.']
    const colors = ['#ff8a3a', '#7fe6ff', '#ff9fd0', '#fff0b0']
    const talk = lines.map((caption, i) => ({
      dur: Math.max(2.6, caption.length * 0.055), who: n.data.name, caption, cut: i === 0, fov: i % 2 ? 26 : 34,
      from: i % 2 ? [at(4, 1.2, 1.7), at(0, 0, 1.55)] : [at(5.4, 3.2, 2), at(1.2, 0, 1.2)], to: i % 2 ? [at(3.6, 0.7, 1.6), at(0, 0, 1.55)] : [at(5, 2.4, 1.8), at(1.2, 0, 1.2)],
      start: () => { if (!i) { P.copy(stand); player.yaw = side + Math.PI; player.anim.play('idle') } n.scripted = true; n.yaw = side; n.talking = true; audio.sfx('talk') },
    }))
    return this.play([...talk,
      { dur: 3.2, cut: true, fov: 40, who: n.data.name, caption: 'Hold out your hands.', from: [at(4.6, -3.6, 1.2), at(1.3, 0, 1.6)], to: [at(3.4, -4.6, 2.2), at(1.3, 0, 1.7)],
        start: (s) => { if (s) return; n.talking = false; n.busy = n.anim.once('cast', { speed: 0.55 }); audio.sfx('sword') },
        tick: (k) => { colors.forEach((c, j) => { const a = k * 9 + (j * Math.PI) / 2, r = 1.7 * (1 - k * 0.75), m = at(0.4 + k * 2, 0, 0); fx.burst(V(m.x + Math.cos(a) * r, y + 1.2 + Math.sin(k * 6 + j) * 0.4 + k * 0.4, m.z + Math.sin(a) * r), { count: 1, color: c, glow: 2.4, speed: 0.2, up: 0.1, spread: 0.05, size: 0.4, life: 0.7 }) }) } },
      { dur: 2.2, cut: true, fov: 36, caption: 'Four spells are yours.', from: () => [V(P.x + 3, P.y + 1, P.z + 3), V(P.x, P.y + 1.2, P.z)], to: () => [V(P.x + 1, P.y + 1.4, P.z + 4.6), V(P.x, P.y + 1.3, P.z)],
        start: (s) => { if (s) return; player.yaw = 0.3; player.pose = true; player.anim.once('raise'); colors.forEach((c) => fx.burst(V(P.x, P.y + 1.4, P.z), { count: 24, color: c, glow: 2.4, speed: 5, up: 2, size: 0.3, life: 1.1 })); fx.shockwave(P.x, P.z, 9); audio.sfx('shine') } },
    ], { onEnd: () => { n.scripted = false; n.talking = false; this.game.spells.unlock() } })
  }

  finale() {
    const { world, audio } = this.game, fx = world.effects, colors = ['#ffd75e', '#ff8fc0', '#7fe6ff', '#b57bff', '#7dffa8']
    const pop = () => { const a = Math.random() * 6.28, r = 6 + Math.random() * 16; fx.burst(V(Math.cos(a) * r, 15 + Math.random() * 12, Math.sin(a) * r - 4), { count: 70, color: colors[Math.floor(Math.random() * 5)], glow: 2.6, speed: 9, up: 1, size: 0.55, life: 1.6, gravity: 3 }); audio.sfx('firework') }
    let next = 0
    const tick = (k, dt) => { if ((next -= dt) < 0) { pop(); next = 0.28 } }
    return this.play([
      { dur: 4, cut: true, fov: 50, caption: 'Twelve shards, one island, whole again.', from: [V(-22, 6, 30), V(0, 9, -4)], to: [V(-6, 10, 36), V(0, 13, -4)], start: () => audio.sfx('shine'), tick },
      { dur: 4.6, fov: [50, 58], caption: 'The World Tree remembers your name now.', from: [V(-6, 10, 36), V(0, 13, -4)], to: [V(26, 18, 34), V(0, 12, -4)], tick },
    ])
  }

  portal(z) {
    const { world, audio } = this.game, a = z.anchor, r = z.def.rotation, f = V(Math.sin(r), 0, Math.cos(r)), u = world.effects.portalOpen
    return this.play([{ dur: 1.9, fov: [40, 30], from: () => [a.clone().addScaledVector(f, 9).setY(a.y + 3), V(a.x, a.y + 3, a.z)], to: () => [a.clone().addScaledVector(f, 5.4).setY(a.y + 3), V(a.x, a.y + 3.1, a.z)], start: () => audio.sfx('portal'), tick: (k) => { u.value = 0.35 + k * 0.9 } }], { onEnd: () => { wait(900).then(() => { u.value = 0.35 }) } })
  }
}
