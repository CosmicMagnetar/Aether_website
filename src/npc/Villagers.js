// Villagers standing around the island. Who they are and what they say comes
// from content.json ("villagers"), so you can edit them in the admin panel.
// They turn to face you when you come close and wave when you wave.
import * as THREE from 'three'
import { loadModel } from '../models/ModelLibrary.js'
import { NPC_SPOTS } from '../world/layout.js'
import { groundHeight } from '../world/terrainData.js'

export class Villagers {
  constructor(game) {
    this.game = game
    this.list = []
  }

  async load(villagers = []) {
    const count = Math.min(villagers.length, NPC_SPOTS.length)
    for (let i = 0; i < count; i++) {
      const data = villagers[i], spot = NPC_SPOTS[i]
      const { object } = await loadModel('villager', { variant: data.look ?? i })
      object.position.set(spot.x, groundHeight(spot.x, spot.z), spot.z)
      object.rotation.y = spot.facing
      this.game.scene.add(object)
      // name tag
      const tag = document.createElement('div')
      tag.className = 'name-tag'
      tag.textContent = data.name
      document.getElementById('tags').appendChild(tag)
      this.list.push({ data, spot, object, tag, baseYaw: spot.facing, yaw: spot.facing, near: false })
      this.game.world.colliders.push({ x: spot.x, z: spot.z, r: 0.5 })
    }
  }

  update(dt, t) {
    const p = this.game.player.position
    const cam = this.game.camera
    const v = new THREE.Vector3()
    for (const n of this.list) {
      const dx = p.x - n.object.position.x, dz = p.z - n.object.position.z
      const d = Math.hypot(dx, dz)
      n.near = d < 6
      const want = n.near ? Math.atan2(dx, dz) : n.baseYaw
      let delta = want - n.yaw; delta = Math.atan2(Math.sin(delta), Math.cos(delta))
      n.yaw += delta * Math.min(1, dt * 4)
      n.object.rotation.y = n.yaw
      n.object.userData.animate?.(dt, t + n.spot.x, { speed: 0 })
      // project the name tag
      v.set(n.object.position.x, n.object.position.y + 2.5, n.object.position.z).project(cam)
      const visible = v.z < 1 && d < 22
      n.tag.style.opacity = visible ? (n.near ? 1 : 0.55) : 0
      n.tag.style.transform = `translate(-50%, -100%) translate(${(v.x * 0.5 + 0.5) * innerWidth}px, ${(-v.y * 0.5 + 0.5) * innerHeight}px)`
    }
  }

  waveBack() {
    for (const n of this.list) if (n.near) n.object.userData.wave?.()
  }
}
