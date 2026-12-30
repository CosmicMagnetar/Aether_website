// Everything you can interact with: zones (buildings), villagers and the sword.
// The closest one in range shows a prompt; E / Enter / tap opens it.
// Clicking a building opens its screen directly from anywhere.
import * as THREE from 'three'
import { openScreen, closeScreen, isScreenOpen, onScreenClosed } from '../ui/Screens.js'
import { openDialogue, advance, isDialogueOpen } from '../ui/Dialogue.js'
import { heroSword } from '../models/standins/character.js'

export class Interactions {
  constructor(game) {
    this.game = game
    this.zones = game.world.zones
    this.active = null
    this.prompt = document.getElementById('prompt')
    this.promptKey = this.prompt.querySelector('.key')
    this.promptTitle = this.prompt.querySelector('.title')
    this.promptSub = this.prompt.querySelector('.sub')
    this.raycaster = new THREE.Raycaster()
    this.pointer = new THREE.Vector2()

    game.inputs.on('keydown', (e) => {
      if (game.cutscene.playing) return
      if (e.code === 'KeyE' || e.code === 'Enter') {
        if (isDialogueOpen()) return advance()
        if (this.active && !isScreenOpen()) this.interact(this.active)
      }
      if (e.code === 'Escape' && isScreenOpen()) closeScreen()
      if (e.code === 'KeyF' && !isScreenOpen()) game.player.attack()
      if (e.code === 'KeyQ' && !isScreenOpen()) game.player.wave()
    })
    this.prompt.addEventListener('click', () => this.active && this.interact(this.active))
    document.getElementById('attack-btn')?.addEventListener('click', () => game.player.attack())
    game.renderer.domElement.addEventListener('pointerup', (e) => this.onClick(e))
    game.renderer.domElement.addEventListener('pointermove', (e) => this.onHover(e))
    onScreenClosed(() => { game.cameraRig.focus = null; game.player.enabled = true })

    const menu = document.getElementById('zone-menu')
    if (menu) {
      for (const z of this.zones) {
        const b = document.createElement('button')
        b.textContent = z.def.title
        b.title = z.def.subtitle
        b.addEventListener('click', () => this.interact({ kind: 'zone', zone: z }))
        menu.appendChild(b)
      }
    }
  }

  candidates() {
    const list = this.zones.map((z) => ({ kind: 'zone', zone: z, x: z.def.x, z: z.def.z, radius: z.def.radius, title: z.def.title, subtitle: z.def.subtitle }))
    for (const n of this.game.villagers.list) list.push({ kind: 'npc', npc: n, x: n.object.position.x, z: n.object.position.z, radius: 3.2, title: `Talk to ${n.data.name}`, subtitle: n.data.role || 'Villager', priority: 1 })
    return list
  }

  interact(c) {
    const game = this.game
    if (c.kind === 'npc') {
      game.audio.sfx('talk')
      game.player.enabled = false
      game.cameraRig.focus = { position: c.npc.object.position.clone().add(new THREE.Vector3(0, 1.2, 0)), distance: 9 }
      openDialogue(c.npc.data.name, c.npc.data.role, c.npc.data.lines, () => { game.player.enabled = true; game.cameraRig.focus = null })
      return
    }
    const zone = c.zone
    if (zone.def.action === 'pullSword' && zone.object.userData.inStone && zone.object.userData.pull) return this.pullSword(zone)
    game.audio.sfx('open')
    game.cameraRig.focus = { position: zone.anchor.clone().add(new THREE.Vector3(0, 2, 0)), distance: 14 + zone.def.collider * 1.5 }
    game.player.enabled = false
    openScreen(zone.def)
  }

  /** Cutscene: the hero walks up, the sword rises in a flash, lands in the hero's hand. */
  pullSword(zone) {
    const game = this.game
    game.player.enabled = false
    game.audio.sfx('sword')
    game.cutscene.play({ position: zone.anchor.clone().add(new THREE.Vector3(0, 2.5, 0)), distance: 9, yawOffset: 0.6, caption: 'The Sword of Legends answers your call…' })
    zone.object.userData.pull(() => {
      game.player.equipSword(heroSword())
      game.hud.toast('You pulled the Sword of Legends! Press F (or ⚔) to swing it.')
      document.body.classList.add('has-sword')
      setTimeout(() => {
        game.cutscene.stop()
        game.cameraRig.focus = { position: zone.anchor.clone().add(new THREE.Vector3(0, 2, 0)), distance: 16 }
        openScreen(zone.def)
      }, 500)
    })
  }

  pick(e) {
    const rect = e.target.getBoundingClientRect()
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.game.camera)
    const hits = this.raycaster.intersectObjects(this.zones.map((z) => z.object), true)
    const id = hits.find((h) => h.object.userData.zoneId)?.object.userData.zoneId
    return this.zones.find((z) => z.def.id === id)
  }

  onClick(e) {
    if (isScreenOpen() || isDialogueOpen() || this.game.cutscene.playing || this.game.cameraRig.wasDrag()) return
    const zone = this.pick(e)
    if (zone) return this.interact({ kind: 'zone', zone })
    if (e.pointerType === 'mouse' && e.button === 0) this.game.player.attack()
  }

  onHover(e) {
    if (e.pointerType !== 'mouse' || isScreenOpen()) return
    this.hovered = this.pick(e)
    e.target.style.cursor = this.hovered ? 'pointer' : ''
  }

  update(dt, t) {
    const p = this.game.player.position
    let best = null, bestScore = Infinity
    for (const c of this.candidates()) {
      const d = Math.hypot(p.x - c.x, p.z - c.z)
      if (d > c.radius) continue
      const score = d - (c.priority || 0) * 2
      if (score < bestScore) { best = c; bestScore = score }
    }
    for (const z of this.zones) {
      const near = (best?.zone === z) || z === this.hovered
      const m = z.marker.material
      m.opacity += ((near ? 0.9 : 0) - m.opacity) * Math.min(1, dt * 6)
      z.marker.scale.setScalar(1 + Math.sin(t * 3) * 0.03)
    }
    const key = best ? best.title : null
    if (key !== this.activeKey) {
      this.activeKey = key
      if (best) {
        this.promptTitle.textContent = best.title
        const pulling = best.zone?.def.action === 'pullSword' && best.zone.object.userData.inStone
        this.promptSub.textContent = pulling ? 'Pull the sword from the stone' : best.subtitle
      }
    }
    this.active = best
    const show = best && !isScreenOpen() && !isDialogueOpen() && !this.game.cutscene.playing
    this.prompt.classList.toggle('visible', !!show)
  }
}
