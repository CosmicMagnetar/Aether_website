// Everything you can interact with: places, villagers, the sword and the ground.
// The closest one in range shows a prompt (E, Enter or tap). Clicking a place, a pin
// on the map or a spot on the ground sends the hero running there.
import * as THREE from 'three'
import { openScreen, closeScreen, isScreenOpen, onScreenClosed } from '../ui/Screens.js'
import { openDialogue, advance, isDialogueOpen } from '../ui/Dialogue.js'
import { IslandMap } from '../ui/Map.js'
import { progress } from './progress.js'

export class Interactions {
  constructor(game) {
    this.game = game
    this.zones = game.world.zones
    this.active = null
    this.map = new IslandMap(game)
    this.prompt = document.getElementById('prompt')
    this.promptTitle = this.prompt.querySelector('.title')
    this.promptSub = this.prompt.querySelector('.sub')
    this.raycaster = new THREE.Raycaster()
    this.pointer = new THREE.Vector2()

    game.inputs.on('keydown', (e) => {
      if (game.cutscene.playing || this.map.open) return
      if (e.code === 'KeyE' || e.code === 'Enter') {
        if (isDialogueOpen()) return advance()
        if (this.active && !isScreenOpen()) this.interact(this.active)
      }
      if (isDialogueOpen() && e.code === 'Space') return advance()
      if (e.code === 'Escape' && isScreenOpen()) closeScreen()
      if (isScreenOpen() || isDialogueOpen()) return
      if (e.code === 'KeyF') game.player.attack()
      if (e.code === 'KeyQ') game.player.wave()
    })
    this.prompt.addEventListener('click', () => this.active && this.interact(this.active))
    document.getElementById('attack-btn').addEventListener('click', () => game.player.attack())
    document.getElementById('brand').addEventListener('click', () => this.goTo('about'))
    const dom = game.renderer.domElement
    dom.addEventListener('pointerup', (e) => this.onClick(e))
    dom.addEventListener('pointermove', (e) => { this.hoverEvent = e })
    onScreenClosed(() => { game.cameraRig.focus = null; game.player.enabled = true; game.audio.sfx('close') })

    // a ring that shows where a click on the ground sent you
    this.ping = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff0b8').multiplyScalar(1.6), transparent: true, depthWrite: false, fog: false }))
    this.ping.visible = false
    game.scene.add(this.ping)
  }

  /** Run to a place, then open it */
  goTo(id) {
    const z = this.zones.find((q) => q.def.id === id), g = this.game
    if (!z || g.cutscene.playing) return
    if (isScreenOpen()) closeScreen()
    const { x, z: zz, front = 4, rotation = 0 } = z.def, p = g.player.position
    if (Math.hypot(p.x - x, p.z - zz) < front + 1.2) return this.interact({ kind: 'zone', zone: z })
    g.audio.sfx('go')
    // round things are approached from wherever you are, buildings from their front door
    const round = /members|sponsors|lounge|training|projects/.test(id), a = round ? Math.atan2(p.x - x, p.z - zz) : rotation
    g.player.travel(x + Math.sin(a) * front, zz + Math.cos(a) * front, { stop: 0.9, face: { x, z: zz }, onArrive: () => this.interact({ kind: 'zone', zone: z }) })
  }

  candidates() {
    const list = this.zones.map((z) => ({ kind: 'zone', zone: z, x: z.def.x, z: z.def.z, radius: z.def.radius, title: z.def.title, subtitle: z.def.subtitle }))
    for (const n of this.game.villagers?.list || []) list.push({ kind: 'npc', npc: n, x: n.x, z: n.z, radius: 3.2, title: `Talk to ${n.data.name}`, subtitle: n.data.role || 'Villager', priority: 1 })
    return list
  }

  interact(c) {
    const g = this.game
    if (c.kind === 'npc') return this.talk(c.npc)
    const zone = c.zone
    if (zone.inStone) return g.cutscene.pullSword(zone).then(() => { g.hud.toast('The Sword of Legends is yours. Press F to swing it.', 4500); this.open(zone) })
    if (zone.def.id === 'contact') return g.cutscene.portal(zone).then(() => this.open(zone))
    this.open(zone)
  }

  open(zone) {
    const g = this.game, wide = innerWidth > 820
    g.audio.sfx('open')
    g.player.cancelTravel()
    g.player.enabled = false
    const dist = 12 + zone.def.collider * 2
    // frame the building in the space the panel leaves free
    g.cameraRig.focus = { position: zone.anchor.clone().add(new THREE.Vector3(0, zone.def.id === 'about' || zone.def.id === 'history' ? 5 : wide ? 1.2 : 0, 0)), distance: dist, height: dist * 0.32, yaw: g.cameraRig.yaw + 0.35, side: wide ? dist * 0.2 : 0 }
    openScreen(zone.def)
  }

  talk(n) {
    const g = this.game
    if (n.magician && !g.spells.known) return g.cutscene.magician(n)
    g.audio.sfx('talk')
    g.player.cancelTravel(); g.player.enabled = false; n.talking = true
    const p = g.player.position, mid = new THREE.Vector3((n.x + p.x) / 2, n.object.position.y + 0.2, (n.z + p.z) / 2)
    g.player.yaw = Math.atan2(n.x - p.x, n.z - p.z)
    g.cameraRig.focus = { position: mid, distance: 8.5, height: 3.2 }
    const lines = n.magician ? ['Ember, Gale, Bloom and Feather. Keys 1 to 4, and mind the crates.', 'Mana comes back on its own. Patience does not.'] : n.data.lines
    openDialogue(n.data.name, n.data.role, lines, () => { g.player.enabled = true; g.cameraRig.focus = null; n.talking = false }, `${import.meta.env.BASE_URL}images/people/${n.look}.webp`)
  }

  pick(e) {
    const rect = this.game.renderer.domElement.getBoundingClientRect()
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.game.camera)
    // people first (a generous sphere round each), then buildings, then the ground
    const ray = this.raycaster.ray, c = new THREE.Vector3()
    const npc = (this.game.villagers?.list || []).find((n) => n.object.visible && ray.distanceToPoint(c.set(n.x, n.object.position.y + 1, n.z)) < 0.9)
    if (npc) return { npc }
    const hit = this.raycaster.intersectObjects(this.zones.map((z) => z.object), true).find((h) => h.object.userData.zoneId)
    return hit ? { zone: this.zones.find((z) => z.def.id === hit.object.userData.zoneId), distance: hit.distance } : {}
  }

  onClick(e) {
    const g = this.game
    if (e.button !== 0 || isScreenOpen() || isDialogueOpen() || g.cutscene.playing || !g.player.enabled || g.cameraRig.wasDrag()) return
    const { npc, zone } = this.pick(e)
    if (zone) return this.goTo(zone.def.id)
    if (npc) {
      const p = g.player.position, d = Math.hypot(p.x - npc.x, p.z - npc.z)
      if (d < 3.2) return this.talk(npc)
      return g.player.travel(npc.x + ((p.x - npc.x) / d) * 1.8, npc.z + ((p.z - npc.z) / d) * 1.8, { stop: 0.7, onArrive: () => Math.hypot(p.x - npc.x, p.z - npc.z) < 5 && this.talk(npc) })
    }
    const ground = this.raycaster.intersectObject(g.world.ground)[0]
    if (!ground) return
    g.player.travel(ground.point.x, ground.point.z)
    this.ping.position.copy(ground.point).y += 0.12
    this.ping.visible = true; this.pingT = 0
  }

  update(dt, t) {
    const g = this.game, p = g.player.position
    const busy = isScreenOpen() || isDialogueOpen() || g.cutscene.playing || this.map.open
    if (this.hoverEvent?.pointerType === 'mouse' && !busy && (this.hoverT = (this.hoverT || 0) + dt) > 0.12) {
      this.hoverT = 0
      const { zone, npc } = this.pick(this.hoverEvent)
      this.hovered = zone; this.hoverEvent = null
      g.renderer.domElement.style.cursor = zone || npc ? 'pointer' : ''
    }
    let best = null, score = Infinity
    for (const c of this.candidates()) {
      const d = Math.hypot(p.x - c.x, p.z - c.z), s = d - (c.priority || 0) * 2
      if (d <= c.radius && s < score) { best = c; score = s }
    }
    for (const z of this.zones) {
      const u = z.marker.material.uniforms.uShow, near = (best?.zone === z || z === this.hovered) && !g.cutscene.playing
      u.value += ((near ? 1 : 0) - u.value) * Math.min(1, dt * 6)
      z.marker.visible = u.value > 0.01
    }
    if (best?.title !== this.activeKey) {
      this.activeKey = best?.title
      if (best) { this.promptTitle.textContent = best.title; this.promptSub.textContent = best.zone?.inStone ? 'Pull the sword from the stone' : best.subtitle }
      if (best?.zone && !progress.places.includes(best.zone.def.id)) { progress.places.push(best.zone.def.id); progress.save() }
    }
    this.active = best
    this.prompt.classList.toggle('visible', !!best && !busy && !g.player.route)
    if (this.ping.visible) { this.pingT += dt * 1.6; this.ping.scale.setScalar(1.6 - this.pingT * 0.7); this.ping.material.opacity = 1 - this.pingT; if (this.pingT >= 1) this.ping.visible = false }
  }
}
