// The people of the island. Who they are and what they say comes from content.json
// ("villagers"), so you can edit them in the admin panel. Some stroll about; all of
// them turn to face you, wave back and gesture while they talk.
import * as THREE from 'three'
import { loadModel, Animator } from '../models/ModelLibrary.js'
import { NPC_SPOTS } from '../world/layout.js'
import { walkHeight, isWalkable, footprintDistance } from '../world/terrainData.js'

// "look" in content.json picks one of these
export const LOOKS = ['farmer', 'witch', 'elder', 'smith', 'artist', 'guard', 'bard', 'scholar', 'ranger', 'trainer', 'magician']
const v = new THREE.Vector3()

export class Villagers {
  constructor(game) { this.game = game; this.list = [] }

  async load(villagers = []) {
    await Promise.all(villagers.slice(0, NPC_SPOTS.length).map(async (data, i) => {
      const spot = NPC_SPOTS[i], look = LOOKS[data.look] || LOOKS[i % LOOKS.length]
      const { object, animations } = await loadModel(look)
      const anim = new Animator(object, animations); anim.play('idle', 0); anim.update(i * 0.7)
      this.game.scene.add(object)
      this.game.world.blobs.add(object, 0.6)
      const tag = document.createElement('div')
      tag.className = 'name-tag'
      tag.textContent = data.name
      document.getElementById('tags').appendChild(tag)
      const collider = { x: spot.x, z: spot.z, r: 0.42, moves: true }
      this.game.world.colliders.push(collider)
      this.list.push({ i, data, look, spot, object, anim, tag, collider, x: spot.x, z: spot.z, yaw: spot.facing, near: false, busy: 0, wait: 2 + i, magician: look === 'magician' })
      this.list.sort((a, b) => a.i - b.i) // they arrive in any order
    }))
  }

  update(dt, t) {
    const p = this.game.player.position, cam = this.game.camera, clean = this.game.cutscene.playing || document.body.classList.contains('screen-open')
    for (const n of this.list) {
      const dx = p.x - n.x, dz = p.z - n.z, d = Math.hypot(dx, dz)
      if (d > 60 && !n.scripted) { n.object.visible = d < 85; n.tag.style.opacity = 0; continue }
      n.object.visible = true
      n.near = d < 5.5
      n.busy -= dt
      let moving = false, want = n.near ? Math.atan2(dx, dz) : n.goal ? n.yaw : n.spot.facing
      if (n.spot.roam && !n.near && !n.talking && !n.scripted) {
        if (!n.goal && (n.wait -= dt) < 0) {
          const a = Math.random() * 6.28, r = Math.random() * n.spot.roam, g = { x: n.spot.x + Math.cos(a) * r, z: n.spot.z + Math.sin(a) * r }
          if (isWalkable(g.x, g.z) && footprintDistance(g.x, g.z) > -0.4 && !this.game.world.colliders.some((c) => c !== n.collider && Math.hypot(c.x - g.x, c.z - g.z) < c.r + 0.7)) n.goal = g
          n.wait = 5 + Math.random() * 8
        }
        if (n.goal) {
          const gx = n.goal.x - n.x, gz = n.goal.z - n.z, l = Math.hypot(gx, gz)
          want = Math.atan2(gx, gz)
          if (l < 0.25 || this.game.world.colliders.some((c) => c !== n.collider && Math.hypot(c.x - n.x - (gx / l) * 0.3, c.z - n.z - (gz / l) * 0.3) < c.r + 0.45)) n.goal = null
          else { n.x += (gx / l) * 1.35 * dt; n.z += (gz / l) * 1.35 * dt; moving = true }
        }
      } else n.goal = null
      const turn = Math.atan2(Math.sin(want - n.yaw), Math.cos(want - n.yaw))
      n.yaw += turn * Math.min(1, dt * 5)
      n.collider.x = n.x; n.collider.z = n.z
      n.object.position.set(n.x, walkHeight(n.x, n.z), n.z)
      n.object.rotation.y = n.yaw
      if (n.busy <= 0) n.anim.play(n.talking ? 'talk' : moving ? 'walk' : 'idle', 0.25)
      n.anim.update(dt)
      if (n.near && !n.greeted && d < 4.5 && !clean) { n.greeted = true; this.waveOne(n) }
      if (d > 14) n.greeted = false
      // name tag
      v.set(n.x, n.object.position.y + 2.35, n.z).project(cam)
      n.tag.style.opacity = v.z < 1 && d < 20 && !clean ? (n.near ? 1 : 0.5) : 0
      n.tag.style.transform = `translate(-50%, -100%) translate(${((v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px)`
    }
  }

  waveOne(n) { if (n.busy <= 0) n.busy = n.anim.once('wave', { fade: 0.2 }) }
  waveBack() { for (const n of this.list) if (n.near) setTimeout(() => this.waveOne(n), 250 + Math.random() * 300) }
}
