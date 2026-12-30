// Fills each land with its own trees, plants, rocks and crystals. Every kind of
// model is drawn with instancing, split into wedges so off-screen ones are skipped.
import * as THREE from 'three'
import { pathDistance, footprintDistance, riverFactor, groundHeight, islandEdgeRadius } from './terrainData.js'
import { biomeAt } from './biomes.js'
import { ISLAND, RIVER, PLAZA, LANTERNS, HAZARDS } from './layout.js'
import { mulberry32, fbm } from '../utils/noise.js'
import { loadParts, preload } from '../models/ModelLibrary.js'

// [model, weight, min scale, max scale, room it needs, collider radius (0 = walk through)]
const BIG = {
  heart: [['tree-oak', 3, 0.8, 1.1, 3.6, 0.55], ['tree-birch', 2, 0.8, 1.1, 3, 0.35]],
  meadow: [['tree-sakura', 4, 0.85, 1.25, 4, 0.55], ['tree-birch', 1.6, 0.9, 1.3, 3, 0.35], ['tree-oak', 1, 0.9, 1.2, 4, 0.55]],
  village: [['tree-birch', 3, 0.9, 1.3, 3.2, 0.35], ['tree-oak', 3, 0.85, 1.25, 4, 0.55], ['tree-sakura', 1, 0.8, 1, 4, 0.55]],
  ruins: [['tree-willow', 3.4, 0.9, 1.3, 4.4, 0.6], ['tree-pine', 3, 0.9, 1.5, 3, 0.45], ['pillar', 1.2, 0.8, 1.2, 3, 0.6]],
  frost: [['tree-pine-snow', 6, 0.8, 1.6, 2.8, 0.45], ['ice-spire', 1.3, 0.7, 1.5, 3.4, 0.9], ['crystal-ice', 1, 1, 1.8, 2.4, 0.9]],
  amethyst: [['crystal-violet', 2.4, 1, 2.4, 3.2, 1.1], ['tree-willow', 1.8, 0.8, 1.1, 4.4, 0.6, '#d59bff'], ['rock-b', 1, 1.2, 2.2, 3, 1.1, '#b39ae0']],
  ember: [['tree-ember', 4, 0.9, 1.4, 3.6, 0.5], ['rock-b', 1.6, 1.2, 2.4, 3, 1.1, '#8a6a70'], ['rock-a', 1, 1.2, 2, 3, 0.9, '#8a6a70']],
  grove: [['mushroom-giant', 4, 0.8, 1.9, 3.8, 0.65], ['tree-willow', 1.6, 0.9, 1.2, 4.4, 0.6, '#8fe8d8'], ['tree-oak', 0.8, 1, 1.3, 4, 0.55]],
}
const SMALL = {
  heart: [['flower', 5, 0.8, 1.3], ['fern', 2, 0.7, 1.1], ['bush', 1, 0.6, 0.9]],
  meadow: [['flower', 9, 0.8, 1.5], ['bush', 1.4, 0.7, 1.1], ['stump', 0.25, 0.8, 1.1], ['rock-a', 0.4, 0.5, 0.9]],
  village: [['flower', 6, 0.8, 1.4], ['bush', 2, 0.7, 1.1], ['rock-a', 0.3, 0.5, 0.8]],
  ruins: [['fern', 5, 0.8, 1.5], ['rock-a', 1.4, 0.6, 1.4], ['mushroom-small', 1.4, 0.8, 1.6], ['flower', 1, 0.8, 1.2]],
  frost: [['rock-a', 1.6, 0.6, 1.5, '#dbe8fa'], ['crystal-ice', 0.8, 0.35, 0.7], ['bush', 1, 0.6, 0.9, '#dcecff']],
  amethyst: [['crystal-violet', 2, 0.3, 0.7], ['rock-a', 1.4, 0.6, 1.3, '#b39ae0'], ['fern', 2, 0.8, 1.3, '#d59bff']],
  ember: [['rock-a', 2.4, 0.6, 1.4, '#8a6a70'], ['stump', 0.5, 0.8, 1.2, '#8a6a70'], ['fern', 1.4, 0.7, 1.1, '#ffab6a']],
  grove: [['mushroom-small', 6, 0.9, 2.2], ['fern', 3.4, 0.9, 1.5], ['flower', 1.4, 0.8, 1.2]],
}
const FLOWERS = ['#ffd1e6', '#ffe58a', '#c9b3ff', '#ffffff', '#ffab8f', '#9fd8ff']

export async function createScatter({ density = 1 } = {}) {
  const group = new THREE.Group()
  group.name = 'Scatter'
  const rnd = mulberry32(42), colliders = [], list = new Map(), taken = []
  const add = (model, x, z, scale, { y = groundHeight(x, z) - 0.04, yaw = rnd() * Math.PI * 2, tilt = 0.05, tint = null, stretch = 1 } = {}) => {
    if (!list.has(model)) list.set(model, [])
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * tilt * 2, yaw, (rnd() - 0.5) * tilt * 2)), new THREE.Vector3(scale, scale * stretch, scale))
    list.get(model).push({ m, tint, sector: Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 7.999) })
  }
  const pick = (table) => { let r = rnd() * table.reduce((s, e) => s + e[1], 0); for (const e of table) if ((r -= e[1]) <= 0) return e; return table[0] }
  const free = (x, z, r) => taken.every((t) => (t.x - x) ** 2 + (t.z - z) ** 2 > (t.r + r) ** 2)
  for (const h of HAZARDS) taken.push({ x: h.x, z: h.z, r: h.type === 'spinner' ? 4 : 2.4 })

  // --- big things: more of them towards the rim, clearings around paths and landmarks
  for (let i = 0; i < 2600; i++) {
    const a = rnd() * Math.PI * 2, r = 12 + Math.sqrt(rnd()) * (ISLAND.radius - 12), x = Math.cos(a) * r, z = Math.sin(a) * r
    if (r > islandEdgeRadius(x, z) - 4.6 || Math.abs(r - RIVER.center) < RIVER.halfWidth + 1.6) continue
    if (r < 26 && rnd() > 0.25) continue
    if (rnd() > (0.18 + 0.55 * Math.max(0, (r - 34) / 50) + (fbm(x * 0.05 + 9, z * 0.05, 2) - 0.45) * 1.5) * density) continue
    const [model, , s0, s1, room, col, tint] = pick(BIG[biomeAt(x, z).id])
    if (pathDistance(x, z) < room * 0.45 + 0.4 || footprintDistance(x, z) < room * 0.5 || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 9 || !free(x, z, room * 0.5)) continue
    const s = s0 + rnd() * (s1 - s0)
    add(model, x, z, s, { tint, stretch: 0.92 + rnd() * 0.2 })
    taken.push({ x, z, r: room * 0.5 })
    if (col) colliders.push({ x, z, r: col * s })
  }
  // --- small things in clumps
  for (let i = 0; i < 1500 * density; i++) {
    const a = rnd() * Math.PI * 2, r = 9 + Math.sqrt(rnd()) * (ISLAND.radius - 9), cx = Math.cos(a) * r, cz = Math.sin(a) * r
    const [model, , s0, s1, tint] = pick(SMALL[biomeAt(cx, cz).id])
    const clump = model === 'flower' ? 3 + Math.floor(rnd() * 5) : model === 'fern' || model === 'mushroom-small' ? 1 + Math.floor(rnd() * 3) : 1
    const shade = model === 'flower' ? FLOWERS[Math.floor(rnd() * FLOWERS.length)] : tint
    for (let k = 0; k < clump; k++) {
      const x = cx + (rnd() - 0.5) * clump * 0.55, z = cz + (rnd() - 0.5) * clump * 0.55, d = Math.hypot(x, z)
      if (d > islandEdgeRadius(x, z) - 2 || Math.abs(d - RIVER.center) < RIVER.halfWidth + 0.5 || pathDistance(x, z) < 0.35 || footprintDistance(x, z) < 0.1 || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 6.4) continue
      add(model, x, z, s0 + rnd() * (s1 - s0), { tint: shade, tilt: 0.12 })
    }
  }
  // --- reeds and stones along the river
  for (let i = 0; i < 130; i++) {
    const a = rnd() * Math.PI * 2, side = rnd() < 0.5 ? -1 : 1, r = RIVER.center + side * (RIVER.halfWidth - 0.2 + rnd() * 0.6), x = Math.cos(a) * r, z = Math.sin(a) * r
    if ([0, 1, 2, 3].some((k) => Math.abs(Math.sin(a - (k * Math.PI) / 2)) < 0.17 && Math.cos(a - (k * Math.PI) / 2) > 0) || riverFactor(x, z) > 0.75) continue
    if (rnd() < 0.6) add('reeds', x, z, 0.7 + rnd() * 0.6, { tilt: 0.04 }); else add(rnd() < 0.5 ? 'rock-a' : 'rock-b', x, z, 0.4 + rnd() * 0.7)
  }
  // --- the rim: a broken wall of cliff rock that keeps you on the island
  for (let i = 0; i < 128; i++) {
    const a = ((i + (rnd() - 0.5) * 0.7) / 128) * Math.PI * 2, r = islandEdgeRadius(Math.cos(a), Math.sin(a)) - 0.9 + rnd() * 0.9, x = Math.cos(a) * r, z = Math.sin(a) * r
    const id = biomeAt(x, z).id
    const tint = { frost: '#e3eefc', ember: '#8f6a6c', amethyst: '#ab93dc', ruins: '#9fc0c0', grove: '#8fb8b4' }[id] || '#d8cfe0'
    if (rnd() < 0.72) add('cliff-rock', x, z, 0.55 + rnd() * 0.6, { yaw: -a + (rnd() - 0.5), y: groundHeight(x, z) - 0.5, tint })
    else add('rock-b', x, z, 1.1 + rnd() * 1.2, { y: groundHeight(x, z) - 0.3, tint })
  }
  for (const l of LANTERNS) { add('lantern', l.x, l.z, 1, { yaw: l.rotation, tilt: 0.02 }); colliders.push({ x: l.x, z: l.z, r: 0.22 }) }

  // --- build the instanced meshes
  await preload([...list.keys()])
  const color = new THREE.Color(), out = new THREE.Matrix4()
  let count = 0
  for (const [model, items] of list) {
    const parts = await loadParts(model)
    for (let s = 0; s < 8; s++) {
      const mine = items.filter((i) => i.sector === s)
      if (!mine.length) continue
      for (const part of parts) {
        const mesh = new THREE.InstancedMesh(part.geometry, part.material, mine.length)
        const tinted = mine.some((i) => i.tint) && !part.material.name.startsWith('glow')
        mine.forEach((it, i) => {
          mesh.setMatrixAt(i, out.multiplyMatrices(it.m, part.matrix))
          if (tinted) mesh.setColorAt(i, color.set(it.tint || '#ffffff'))
        })
        mesh.castShadow = part.castShadow && !/flower|fern|reeds|mushroom-small/.test(model)
        mesh.receiveShadow = part.castShadow
        mesh.name = model
        mesh.computeBoundingSphere()
        group.add(mesh)
      }
    }
    count += items.length
  }
  return { group, colliders, count, items: list }
}
