// The floating island: a flat-shaded top surface painted with vertex colours
// (grass, dirt paths, stone plaza, river bed) and a jagged rocky underside.
import * as THREE from 'three'
import { groundHeight, islandEdgeRadius, pathDistance, plazaDistance, riverFactor } from './terrainData.js'
import { PLAZA, RIVER } from './layout.js'
import { fbm, valueNoise, smoothstep, mulberry32 } from '../utils/noise.js'

const C = (hex) => new THREE.Color(hex)
const COL = {
  grassA: C('#2e5a20'), grassB: C('#47802b'), grassC: C('#5c8f2f'),
  dirtA: C('#8a6236'), dirtB: C('#a87b48'), stoneA: C('#6f7282'), stoneB: C('#8a8d9b'), stoneLine: C('#4d505e'),
  bed: C('#1e3346'), bank: C('#4b4f5c'), moss: C('#3d5530'),
  cliffA: C('#6a5a4d'), cliffB: C('#5b6070'), cliffC: C('#4a4058'), cliffD: C('#2f2645'),
}

function topColor(x, z, out) {
  const n = fbm(x * 0.09, z * 0.09, 3)
  out.copy(COL.grassA).lerp(COL.grassB, n).lerp(COL.grassC, Math.max(0, valueNoise(x * 0.3, z * 0.3) - 0.6))
  const p = pathDistance(x, z)
  if (p < 0.6) {
    const t = smoothstep(0.6, -0.4, p)
    const dirt = COL.dirtA.clone().lerp(COL.dirtB, valueNoise(x * 0.8, z * 0.8))
    out.lerp(dirt, t)
  }
  const pl = plazaDistance(x, z)
  if (pl < 0.8) {
    // concentric stone tiles
    const r = Math.hypot(x - PLAZA.x, z - PLAZA.z), a = Math.atan2(z - PLAZA.z, x - PLAZA.x)
    const ring = Math.floor(r / 1.3), seg = Math.floor((a + Math.PI) / (Math.PI * 2) * (6 + ring * 5))
    const tile = COL.stoneA.clone().lerp(COL.stoneB, valueNoise(ring * 3.1, seg * 1.7))
    const edge = (r % 1.3) < 0.12 ? 0.6 : 0
    tile.lerp(COL.stoneLine, edge)
    out.lerp(tile, smoothstep(0.8, -0.2, pl))
  }
  const rf = riverFactor(x, z)
  if (rf > 0) out.lerp(COL.bank, smoothstep(0, 0.4, rf)).lerp(COL.bed, smoothstep(0.4, 0.9, rf))
  const r = Math.hypot(x, z), edge = islandEdgeRadius(x, z)
  out.lerp(COL.moss, smoothstep(edge - 2.5, edge, r) * 0.7)
  return out
}

export function createIsland() {
  const group = new THREE.Group()
  group.name = 'Island'

  // --- top surface (polar grid, triangles written flat for the low-poly look)
  const RINGS = 90, SEGS = 200
  const verts = [] // [ring][seg] -> {x,y,z}
  for (let i = 0; i <= RINGS; i++) {
    const row = []
    for (let j = 0; j < SEGS; j++) {
      const a = (j / SEGS) * Math.PI * 2 + (i % 2) * (Math.PI / SEGS)
      const dirX = Math.cos(a), dirZ = Math.sin(a)
      const edge = islandEdgeRadius(dirX * 50, dirZ * 50)
      const t = i / RINGS
      // denser rings near the river and in the middle
      const r = i === 0 ? 0 : edge * Math.pow(t, 0.92)
      const jitterR = i > 0 && i < RINGS ? (valueNoise(i * 3.3, j * 1.7) - 0.5) * 0.35 : 0
      const x = dirX * (r + jitterR), z = dirZ * (r + jitterR)
      row.push(new THREE.Vector3(x, groundHeight(x, z), z))
    }
    verts.push(row)
  }
  const pos = [], col = []
  const tmp = new THREE.Color()
  const pushTri = (a, b, c) => {
    const cx = (a.x + b.x + c.x) / 3, cz = (a.z + b.z + c.z) / 3
    topColor(cx, cz, tmp)
    for (const v of [a, b, c]) { pos.push(v.x, v.y, v.z); col.push(tmp.r, tmp.g, tmp.b) }
  }
  for (let i = 0; i < RINGS; i++) {
    for (let j = 0; j < SEGS; j++) {
      const j2 = (j + 1) % SEGS
      const a = verts[i][j], b = verts[i][j2], c = verts[i + 1][j], d = verts[i + 1][j2]
      if (i === 0) { pushTri(a, d, c); continue }
      pushTri(a, b, c); pushTri(b, d, c)
    }
  }
  const topGeo = new THREE.BufferGeometry()
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  topGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  topGeo.computeVertexNormals()
  const top = new THREE.Mesh(topGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }))
  top.receiveShadow = true
  top.name = 'IslandTop'
  group.add(top)

  // --- underside: cliff band then a jagged cone down to a point
  const rim = verts[RINGS]
  const LAYERS = [
    { inset: 0.0, y: -0.2, color: COL.moss },
    { inset: 0.6, y: -2.6, color: COL.cliffA },
    { inset: 2.5, y: -6.5, color: COL.cliffB },
    { inset: 8, y: -12, color: COL.cliffA },
    { inset: 17, y: -19, color: COL.cliffC },
    { inset: 30, y: -27, color: COL.cliffD },
    { inset: 50, y: -38, color: COL.cliffD },
    { inset: 64, y: -48, color: COL.cliffD },
  ]
  const rnd = mulberry32(5)
  const layers = LAYERS.map((L, li) => rim.map((v, j) => {
    const len = Math.hypot(v.x, v.z)
    const k = Math.max(0.05, (len - L.inset) / len)
    const n = li === 0 ? 0 : (rnd() - 0.5) * (1.2 + li * 0.7)
    return new THREE.Vector3(v.x * k + n * 0.5, li === 0 ? v.y - 0.15 : L.y + n, v.z * k + n * 0.5)
  }))
  const upos = [], ucol = []
  const pushU = (a, b, c, color) => {
    tmp.copy(color).multiplyScalar(0.85 + rnd() * 0.3)
    for (const v of [a, b, c]) { upos.push(v.x, v.y, v.z); ucol.push(tmp.r, tmp.g, tmp.b) }
  }
  // connect rim to first layer, and layers together
  const rings = [rim, ...layers]
  for (let l = 0; l < rings.length - 1; l++) {
    const A = rings[l], B = rings[l + 1], color = LAYERS[Math.max(0, l - 1)].color
    for (let j = 0; j < SEGS; j++) {
      const j2 = (j + 1) % SEGS
      pushU(A[j], B[j], A[j2], color); pushU(A[j2], B[j], B[j2], color)
    }
  }
  const tip = new THREE.Vector3(0, -58, 0)
  const last = rings[rings.length - 1]
  for (let j = 0; j < SEGS; j++) pushU(last[j], tip, last[(j + 1) % SEGS], COL.cliffD)
  const underGeo = new THREE.BufferGeometry()
  underGeo.setAttribute('position', new THREE.Float32BufferAttribute(upos, 3))
  underGeo.setAttribute('color', new THREE.Float32BufferAttribute(ucol, 3))
  underGeo.computeVertexNormals()
  const under = new THREE.Mesh(underGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }))
  under.name = 'IslandUnderside'
  group.add(under)

  return { group, top }
}
