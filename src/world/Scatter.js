// Forest, rocks, crystals, lanterns, flowers and mushrooms, placed by simple
// rules (keep off paths, the river, the plaza and the buildings) and drawn with
// one InstancedMesh per kind.
import * as THREE from 'three'
import { mulberry32 } from '../utils/noise.js'
import { groundHeight, pathDistance, riverFactor, plazaDistance, footprintDistance, islandEdgeRadius } from './terrainData.js'
import { ZONES, PATHS, RIVER, ISLAND, SPAWN } from './layout.js'
import { pineGeometry, roundTreeGeometry, rockGeometry, crystalGeometry, lanternPostGeometry, mushroomGeometry, flowerGeometry } from '../models/standins/nature.js'
import { halo } from '../models/standins/kit.js'

const dummy = new THREE.Object3D()

function freeSpot(x, z, { path = 1.5, foot = 1.5, edge = 2.5, plaza = 2, river = 1.2 } = {}) {
  const r = Math.hypot(x, z)
  if (r > islandEdgeRadius(x, z) - edge) return false
  if (Math.abs(r - RIVER.center) < RIVER.halfWidth + river) return false
  if (riverFactor(x, z) > 0.01) return false
  if (pathDistance(x, z) < path) return false
  if (plazaDistance(x, z) < plaza) return false
  if (footprintDistance(x, z) < foot) return false
  return true
}

function instanced(geometry, material, items, { cast = true, colorFn = null } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length)
  items.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z)
    dummy.rotation.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0)
    dummy.scale.setScalar(it.s ?? 1)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    if (colorFn) mesh.setColorAt(i, colorFn(it, i))
  })
  mesh.castShadow = cast
  mesh.receiveShadow = true
  return mesh
}

export function createScatter() {
  const group = new THREE.Group(); group.name = 'Scatter'
  const rnd = mulberry32(42)
  const colliders = []
  const placed = []
  const tooClose = (x, z, d) => placed.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < d * d)
  const flat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 })

  // --- trees: dense forest ring near the edge, a few groves inside
  const pines = [[], [], []], rounds = [[], []]
  let tries = 0
  while (tries++ < 16000) {
    const r = Math.sqrt(rnd()) * (ISLAND.radius + 4), a = rnd() * Math.PI * 2
    const x = Math.cos(a) * r, z = Math.sin(a) * r
    const edge = islandEdgeRadius(x, z)
    const outer = r > edge - 16
    const chance = outer ? 0.75 : r > 26 ? 0.06 : 0.03
    if (rnd() > chance) continue
    if (!freeSpot(x, z, { path: 2.2, foot: 3.2, edge: 3.0 })) continue
    if (ZONES.some((zn) => Math.hypot(zn.x - x, zn.z - z) < zn.radius + 2.5)) continue
    if (Math.abs(x) < 9 && z > 22) continue // keep the arrival view open
    if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 12) continue
    if (tooClose(x, z, outer ? 2.4 : 3.2)) continue
    const s = 0.75 + rnd() * 0.75 + (r > 50 ? 0.25 : 0)
    const item = { x, y: groundHeight(x, z) - 0.1, z, ry: rnd() * Math.PI * 2, s }
    placed.push(item)
    if (rnd() < 0.72) pines[Math.floor(rnd() * 3)].push(item)
    else rounds[Math.floor(rnd() * 2)].push(item)
    colliders.push({ x, z, r: 0.55 * s })
  }
  pines.forEach((items, v) => items.length && group.add(instanced(pineGeometry(v), flat, items)))
  rounds.forEach((items, v) => items.length && group.add(instanced(roundTreeGeometry(v), flat, items)))

  // --- rocks
  const rocks = [[], [], []]
  for (let i = 0; i < 500 && rocks.flat().length < 190; i++) {
    const r = 8 + Math.sqrt(rnd()) * (ISLAND.radius - 10), a = rnd() * Math.PI * 2
    const x = Math.cos(a) * r, z = Math.sin(a) * r
    if (!freeSpot(x, z, { path: 1.2, foot: 1.5, edge: 1.5, river: -0.6 })) continue
    if (tooClose(x, z, 1.6)) continue
    const s = 0.4 + rnd() * 1.1
    const item = { x, y: groundHeight(x, z) + 0.1 * s, z, ry: rnd() * 6, s }
    placed.push(item); rocks[i % 3].push(item)
    if (s > 0.9) colliders.push({ x, z, r: 0.8 * s })
  }
  rocks.forEach((items, v) => items.length && group.add(instanced(rockGeometry(v), flat, items)))

  // --- glowing crystals: clusters near the stones, portal, tree and along the river
  const crystals = []
  const zp = (id) => ZONES.find((z) => z.id === id)
  const crystalSpots = [[zp('projects').x, zp('projects').z, 10, 16], [zp('contact').x, zp('contact').z, 8, 10], [0, -3, 12, 10], [zp('history').x, zp('history').z, 7, 6], [-18, 62, 6, 4], [66, 14, 5, 4], [-64, -34, 6, 5], [20, -70, 6, 5]]
  for (const [cx, cz, rad, n] of crystalSpots) {
    for (let k = 0, made = 0; k < 60 && made < n; k++) {
      const a = rnd() * Math.PI * 2, d = rad * (0.5 + rnd() * 0.6)
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d
      if (!freeSpot(x, z, { path: 0.8, foot: 0.6, edge: 2, plaza: 1, river: 0.3 })) continue
      crystals.push({ x, y: groundHeight(x, z) - 0.15, z, ry: rnd() * 6, rz: (rnd() - 0.5) * 0.4, s: 0.6 + rnd() * 0.9, hue: rnd() })
      made++
    }
  }
  const crystalMat = new THREE.MeshBasicMaterial({ toneMapped: false })
  const purple = new THREE.Color('#b26bff').multiplyScalar(2.2), cyan = new THREE.Color('#5ee7ff').multiplyScalar(2.0), blue = new THREE.Color('#4f8bff').multiplyScalar(2.0)
  group.add(instanced(crystalGeometry(), crystalMat, crystals, { cast: false, colorFn: (it) => (it.hue < 0.6 ? purple : it.hue < 0.85 ? cyan : blue) }))
  for (const it of crystals.filter((_, i) => i % 4 === 0)) {
    const h = halo(it.hue < 0.6 ? '#b26bff' : '#5ee7ff', 3 * it.s, 0.35); h.position.set(it.x, it.y + 1, it.z); group.add(h)
  }

  // --- lanterns along every path
  const lanterns = []
  for (const path of PATHS) {
    for (let i = 0; i < path.points.length - 1; i++) {
      const [ax, az] = path.points[i], [bx, bz] = path.points[i + 1]
      const len = Math.hypot(bx - ax, bz - az)
      const steps = Math.floor(len / 9)
      for (let s = 1; s <= steps; s++) {
        const t = s / (steps + 1)
        const nx = -(bz - az) / len, nz = (bx - ax) / len
        const side = (lanterns.length % 2 ? 1 : -1) * (path.width / 2 + 0.7)
        const x = ax + (bx - ax) * t + nx * side, z = az + (bz - az) * t + nz * side
        if (riverFactor(x, z) > 0.01 || Math.abs(Math.hypot(x, z) - RIVER.center) < RIVER.halfWidth + 0.8) continue
        if (lanterns.some((l) => Math.hypot(l.x - x, l.z - z) < 5)) continue
        lanterns.push({ x, y: groundHeight(x, z), z, ry: Math.atan2(-nz * Math.sign(side), nx * Math.sign(side)) })
      }
    }
  }
  group.add(instanced(lanternPostGeometry(), flat, lanterns))
  const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb347').multiplyScalar(3), toneMapped: false })
  const lampGeo = new THREE.BoxGeometry(0.26, 0.3, 0.26)
  const lamps = lanterns.map((l) => {
    const off = new THREE.Vector3(0.42, 1.55, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), l.ry)
    return { x: l.x + off.x, y: l.y + off.y, z: l.z + off.z, ry: l.ry }
  })
  group.add(instanced(lampGeo, lampMat, lamps, { cast: false }))
  for (const l of lamps) { const h = halo('#ffb347', 2.6, 0.4); h.position.set(l.x, l.y, l.z); group.add(h) }
  for (const l of lanterns) colliders.push({ x: l.x, z: l.z, r: 0.25 })

  // --- flowers and glowing mushrooms in the grass
  const flowers = [], shrooms = []
  for (let i = 0; i < 8000 && flowers.length < 2600; i++) {
    const r = Math.sqrt(rnd()) * (ISLAND.radius - 4), a = rnd() * Math.PI * 2
    const x = Math.cos(a) * r, z = Math.sin(a) * r
    if (!freeSpot(x, z, { path: 0.5, foot: 0.3, edge: 2, plaza: 0.5, river: 0.4 })) continue
    flowers.push({ x, y: groundHeight(x, z), z, ry: rnd() * 6, s: 0.5 + rnd() * 0.5, c: rnd() })
  }
  const flowerColors = ['#ff9ecf', '#fff2a8', '#c9a6ff', '#ffffff', '#8fe9ff'].map((c) => new THREE.Color(c))
  const flowerMat = new THREE.MeshLambertMaterial({ vertexColors: true })
  group.add(instanced(flowerGeometry(), flowerMat, flowers, { cast: false, colorFn: (it) => flowerColors[Math.floor(it.c * flowerColors.length)] }))
  for (const t of placed.filter((p, i) => p.s > 1 && i % 3 === 0).slice(0, 90)) {
    const a = rnd() * 6, x = t.x + Math.cos(a) * 1.2, z = t.z + Math.sin(a) * 1.2
    if (!freeSpot(x, z, { path: 0.4, foot: 0.3, edge: 1.5, river: 0.3 })) continue
    shrooms.push({ x, y: groundHeight(x, z), z, ry: rnd() * 6, s: 0.8 + rnd() * 1.2 })
  }
  const shroomMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  const shroomGlow = new THREE.Color('#62e6ff').multiplyScalar(1.6)
  if (shrooms.length) group.add(instanced(mushroomGeometry(), shroomMat, shrooms, { cast: false, colorFn: () => shroomGlow }))

  return { group, colliders }
}
