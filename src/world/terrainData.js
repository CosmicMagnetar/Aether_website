// The island's shape. Everything is worked out once into small grids at start-up,
// then the ground mesh, grass, plants, physics and hero all read the same numbers.
// Looking a value up is a cheap bilinear read, which is what makes loading fast.
import { ISLAND, RIVER, PLAZA, BRIDGES, ZONES, PROPS, PATHS, INNER_RING_PATH, NPC_SPOTS, HAZARDS, LANTERNS } from './layout.js'
import { fbm, smoothstep, lerp, clamp } from '../utils/noise.js'

export const HALF = 100          // the grid covers -100..100 metres
export const GRID = 640
const CELL = (HALF * 2) / GRID
const FAR = 8                    // distances are only tracked this far out

const sample = (grid, x, z) => {
  const fx = clamp((x + HALF) / CELL - 0.5, 0, GRID - 1.001), fz = clamp((z + HALF) / CELL - 0.5, 0, GRID - 1.001)
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, o = j * GRID + i
  return (grid[o] + (grid[o + 1] - grid[o]) * u) * (1 - v) + (grid[o + GRID] + (grid[o + GRID + 1] - grid[o + GRID]) * u) * v
}
const each = (x0, z0, x1, z1, fn) => {
  const i0 = Math.max(0, Math.floor((x0 + HALF) / CELL)), i1 = Math.min(GRID - 1, Math.ceil((x1 + HALF) / CELL))
  const j0 = Math.max(0, Math.floor((z0 + HALF) / CELL)), j1 = Math.min(GRID - 1, Math.ceil((z1 + HALF) / CELL))
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * GRID + i, (i + 0.5) * CELL - HALF, (j + 0.5) * CELL - HALF)
}

// --- distance to the nearest path edge (negative = on the path)
const pathGrid = new Float32Array(GRID * GRID).fill(FAR)
for (const { points, width } of PATHS) {
  for (let k = 0; k < points.length - 1; k++) {
    const [ax, az] = points[k], [bx, bz] = points[k + 1], half = width / 2, reach = half + FAR
    const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz || 1
    each(Math.min(ax, bx) - reach, Math.min(az, bz) - reach, Math.max(ax, bx) + reach, Math.max(az, bz) + reach, (o, x, z) => {
      const t = clamp(((x - ax) * dx + (z - az) * dz) / len2, 0, 1)
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t) - half
      if (d < pathGrid[o]) pathGrid[o] = d
    })
  }
}
each(-22, -22, 22, 22, (o, x, z) => { pathGrid[o] = Math.min(pathGrid[o], Math.abs(Math.hypot(x, z) - INNER_RING_PATH.radius) - INNER_RING_PATH.width / 2) })
// paths swell a little where they meet and wander at the edges, like trodden earth
for (let j = 0, o = 0; j < GRID; j++) for (let i = 0; i < GRID; i++, o++) if (pathGrid[o] < 4) pathGrid[o] += (fbm(i * CELL * 0.45, j * CELL * 0.45, 2) - 0.5) * 0.9
export const pathDistance = (x, z) => sample(pathGrid, x, z)

// --- distance to the nearest building or prop (negative = inside)
const footGrid = new Float32Array(GRID * GRID).fill(FAR)
const stamp = (x, z, r) => each(x - r - FAR, z - r - FAR, x + r + FAR, z + r + FAR, (o, px, pz) => { footGrid[o] = Math.min(footGrid[o], Math.hypot(px - x, pz - z) - r) })
for (const z of ZONES) stamp(z.x, z.z, z.collider + 1.2)
for (const p of PROPS) if (p.collider) stamp(p.x, p.z, p.collider + 0.4)
for (const p of NPC_SPOTS) stamp(p.x, p.z, 0.7)
for (const h of HAZARDS) if (h.type !== 'step') stamp(h.x, h.z, h.type === 'log' ? 0.6 : h.type === 'spinner' ? 3.2 : 1.4)
export const footprintDistance = (x, z) => sample(footGrid, x, z)

// --- warm pools of light under the lanterns, fires and magic (read by the ground and grass shaders)
export const lightGrid = new Float32Array(GRID * GRID)
const light = (x, z, r, power) => each(x - r, z - r, x + r, z + r, (o, px, pz) => { const d = 1 - Math.hypot(px - x, pz - z) / r; if (d > 0) lightGrid[o] = Math.min(1, lightGrid[o] + d * d * power) })
for (const l of LANTERNS) light(l.x, l.z, 5.5, 0.75)
for (const z of ZONES) if (/lounge|achievements|events|sponsors/.test(z.id)) light(z.x, z.z, 10, 0.8)
for (const p of PROPS) if (/house|hall|lantern|windmill|stall/.test(p.model)) light(p.x, p.z, 7.5, 0.6)

const EDGE = new Float32Array(1025).map((_, i) => {
  const a = (i / 1024) * Math.PI * 2 - Math.PI
  return ISLAND.radius + (fbm(Math.cos(a) * 2 + 10, Math.sin(a) * 2 + 10, 3) - 0.5) * 2 * ISLAND.edgeNoise
})
export function islandEdgeRadius(x, z) {
  const f = ((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 1024, i = Math.min(1023, f | 0)
  return EDGE[i] + (EDGE[i + 1] - EDGE[i]) * (f - i)
}
/** How far out the hero may go in this direction */
export const walkLimit = (x, z) => islandEdgeRadius(x, z) - 3.4

export const plazaDistance = (x, z) => Math.hypot(x - PLAZA.x, z - PLAZA.z) - PLAZA.radius

/** 0 outside the river, 1 in the middle of the channel */
export function riverFactor(x, z) {
  const d = Math.abs(Math.hypot(x, z) - RIVER.center)
  return 1 - smoothstep(RIVER.halfWidth - 1.4, RIVER.halfWidth + 0.4, d)
}

const heightGrid = new Float32Array(GRID * GRID)
for (let j = 0, o = 0; j < GRID; j++) for (let i = 0; i < GRID; i++, o++) {
  const x = (i + 0.5) * CELL - HALF, z = (j + 0.5) * CELL - HALF, r = Math.hypot(x, z)
  if (r > ISLAND.radius + ISLAND.edgeNoise + 4) { heightGrid[o] = -1; continue }
  // rolling meadow, with bigger swells far from the river
  let h = (fbm(x * 0.035 + 3, z * 0.035 - 7, 3) - 0.45) * lerp(2.4, 4.6, smoothstep(26, 60, r))
  h += smoothstep(58, 84, r) * 1.8
  // paths and buildings sit on gently flattened ground
  const flatPath = 1 - smoothstep(-0.6, 4, pathGrid[o]), flatFoot = 1 - smoothstep(0, 3.4, footGrid[o])
  const flatPlaza = 1 - smoothstep(0, 3, plazaDistance(x, z))
  h = lerp(h, h * 0.42 + 0.1, Math.max(flatPath, flatPlaza, flatFoot))
  h -= (1 - smoothstep(-0.9, 0.3, pathGrid[o])) * 0.09 // trodden in
  if (flatPlaza > 0) h = lerp(h, 0.25, flatPlaza)
  h = lerp(h, clamp(h, -0.2, 0.35), 1 - smoothstep(RIVER.halfWidth + 0.5, RIVER.halfWidth + 5, Math.abs(r - RIVER.center)))
  h = lerp(h, -RIVER.depth, riverFactor(x, z))
  const edge = islandEdgeRadius(x, z)
  h -= smoothstep(edge - 3, edge, r) * 1.1
  heightGrid[o] = h
}
export const groundHeight = (x, z) => sample(heightGrid, x, z)

/** RGBA bytes for the ground shader: path distance, plaza + footprints, light pools, unused */
export function splatBytes() {
  const out = new Uint8Array(GRID * GRID * 4)
  for (let o = 0; o < GRID * GRID; o++) {
    out[o * 4] = clamp(0.5 - pathGrid[o] / 8, 0, 1) * 255
    out[o * 4 + 1] = clamp(0.5 - footGrid[o] / 8, 0, 1) * 255
    out[o * 4 + 2] = lightGrid[o] * 255
    out[o * 4 + 3] = 255
  }
  return out
}

// Bridges ------------------------------------------------------------------
const BRIDGE_HALF_WIDTH = 1.35
const BRIDGE_INNER = RIVER.center - RIVER.halfWidth - 1.2
const BRIDGE_OUTER = RIVER.center + RIVER.halfWidth + 1.2
export const BRIDGE_SPAN = { inner: BRIDGE_INNER, outer: BRIDGE_OUTER, halfWidth: BRIDGE_HALF_WIDTH }

/** Height of a bridge deck at (x, z), or null when not on a bridge */
export function bridgeHeight(x, z) {
  for (const b of BRIDGES) {
    const ux = Math.cos(b.angle), uz = Math.sin(b.angle)
    const along = x * ux + z * uz, across = -x * uz + z * ux
    if (Math.abs(across) <= BRIDGE_HALF_WIDTH && along >= BRIDGE_INNER && along <= BRIDGE_OUTER) {
      return 0.35 + Math.sin(((along - BRIDGE_INNER) / (BRIDGE_OUTER - BRIDGE_INNER)) * Math.PI) * 0.9
    }
  }
  return null
}

/** Where the hero's feet go. Bridges win over the river bed. */
export function walkHeight(x, z) {
  const b = bridgeHeight(x, z), g = groundHeight(x, z)
  return b !== null ? Math.max(b, g) : g
}

/** Can you stand here? (not in the river, not off the edge) */
export function isWalkable(x, z) {
  if (Math.hypot(x, z) > walkLimit(x, z)) return false
  return bridgeHeight(x, z) !== null || riverFactor(x, z) < 0.35
}

/** Good spot for grass? 0..1 density */
export function grassDensity(x, z) {
  const r = Math.hypot(x, z)
  if (r > islandEdgeRadius(x, z) - 1.2 || Math.abs(r - RIVER.center) < RIVER.halfWidth + 0.5) return 0
  const p = pathDistance(x, z)
  if (p < 0.05 || plazaDistance(x, z) < 0.6 || footprintDistance(x, z) < -0.6) return 0
  return Math.min(1, smoothstep(0, 1.5, p)) * (0.5 + fbm(x * 0.08, z * 0.08, 2) * 0.95)
}
