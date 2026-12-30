// Puts the whole scene together: island, water, grass, forest, buildings,
// bridges, sky and particles. Exposes colliders and zone anchors to the player.
import * as THREE from 'three'
import { createIsland } from './Island.js'
import { createWater } from './Water.js'
import { createGrass } from './Grass.js'
import { createScatter } from './Scatter.js'
import { createSky, createFireflies } from './Sky.js'
import { ZONES, PROPS, BRIDGES } from './layout.js'
import { groundHeight, BRIDGE_SPAN } from './terrainData.js'
import { loadModel } from '../models/ModelLibrary.js'
import { config, QUALITY_PRESETS } from '../game/config.js'

export class World {
  constructor(game) {
    this.game = game
    this.scene = game.scene
    this.updatables = []
    this.colliders = []
    this.zones = [] // { def, object, anchor: Vector3, marker }
  }

  async load(progress = () => {}) {
    const step = (label, p) => progress(label, p)
    step('Raising the island', 0.05)
    const island = createIsland()
    this.scene.add(island.group)
    this.ground = island.top

    step('Filling the river', 0.15)
    this.water = createWater()
    this.scene.add(this.water.group)
    this.updatables.push((t) => this.water.update(t))

    step('Painting the sky', 0.2)
    this.sky = createSky()
    this.scene.add(this.sky.group)
    this.updatables.push((t) => this.sky.update(t))

    step('Growing the forest', 0.3)
    const scatter = createScatter()
    this.scene.add(scatter.group)
    this.colliders.push(...scatter.colliders)

    step('Growing the grass', 0.45)
    this.buildGrass()

    this.fireflies = createFireflies(config.particles.fireflies)
    this.scene.add(this.fireflies.points)
    this.updatables.push((t) => this.fireflies.update(t))

    step('Building the bridges', 0.55)
    const span = BRIDGE_SPAN.outer - BRIDGE_SPAN.inner
    for (const b of BRIDGES) {
      const { object } = await loadModel('bridge', { length: span, width: BRIDGE_SPAN.halfWidth * 2 })
      const mid = (BRIDGE_SPAN.inner + BRIDGE_SPAN.outer) / 2
      object.position.set(Math.cos(b.angle) * mid, 0, Math.sin(b.angle) * mid)
      object.rotation.y = -b.angle
      this.scene.add(object)
    }

    step('Raising the buildings', 0.65)
    let i = 0
    for (const def of ZONES) {
      const { object, source } = await loadModel(def.model)
      this.place(object, def)
      const anchor = new THREE.Vector3(def.x, groundHeight(def.x, def.z), def.z)
      const marker = this.createMarker(def)
      this.scene.add(marker)
      object.traverse((o) => { o.userData.zoneId = def.id })
      this.zones.push({ def, object, anchor, marker, source })
      this.colliders.push({ x: def.x, z: def.z, r: def.collider })
      step(`Raising the buildings`, 0.65 + (++i / ZONES.length) * 0.2)
    }
    for (const def of PROPS) {
      const { object } = await loadModel(def.model, { seed: Math.round(Math.abs(def.x * 13 + def.z * 7)) })
      this.place(object, def)
      if (def.collider) this.colliders.push({ x: def.x, z: def.z, r: def.collider })
    }
    step('Lighting the lanterns', 0.95)
  }

  place(object, def) {
    object.position.set(def.x, groundHeight(def.x, def.z) - 0.05, def.z)
    object.rotation.y = def.rotation ?? 0
    if (def.scale) object.scale.setScalar(def.scale)
    this.scene.add(object)
    object.traverse((o) => { if (o.userData.update) this.updatables.push(o.userData.update) })
    return object
  }

  /** Glowing rune ring on the ground, shown when the player is close */
  createMarker(def) {
    const r = Math.min(def.radius - 1, def.collider + 2.2)
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.12, r, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9b7bff').multiplyScalar(2), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }))
    ring.rotation.x = -Math.PI / 2
    ring.position.set(def.x, groundHeight(def.x, def.z) + 0.12, def.z)
    ring.userData.base = r
    return ring
  }

  buildGrass() {
    if (this.grass) { this.scene.remove(this.grass.mesh); this.grass.dispose() }
    const preset = QUALITY_PRESETS[this.game.quality]
    this.grass = createGrass(Math.round(preset.grassBlades * config.grass.density))
    this.scene.add(this.grass.mesh)
  }

  update(t, dt, playerPos) {
    for (const fn of this.updatables) fn(t, dt)
    this.grass?.update(t, playerPos)
  }
}
