// Pure functions that describe the island's shape. The island mesh, the grass,
// the scatter and the player all ask these, so they always agree.
import { ISLAND, RIVER, PLAZA, BRIDGES, ZONES, PROPS, PATHS, INNER_RING_PATH, NPC_SPOTS } from './layout.js'
import { fbm, valueNoise, smoothstep, lerp } from '../utils/noise.js'

const segments = []
for (const path of PATHS) {
  for (let i = 0; i < path.points.length - 1; i++) {
    const [ax, az] = path.points[i]
    const [bx, bz] = path.points[i + 1]
    segments.push({ ax, az, bx, bz, half: path.width / 2 })
  }
}

/** Signed distance to the nearest path edge (negative = on the path). */
export function pathDistance(x, z) {
  let best = Infinity
  for (const s of segments) {
    const dx = s.bx - s.ax, dz = s.bz - s.az
    const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz)))
    const px = s.ax + dx * t, pz = s.az + dz * t
    const d = Math.hypot(x - px, z - pz) - s.half
    if (d < best) best = d
  }
  const r = Math.hypot(x, z)
  const ring = Math.abs(r - INNER_RING_PATH.radius) - INNER_RING_PATH.width / 2
  if (ring < best) best = ring
  // wobble so edges look hand painted
  return best + (valueNoise(x * 0.6, z * 0.6) - 0.5) * 0.7
}

export function islandEdgeRadius(x, z) {
  const a = Math.atan2(z, x)
  return ISLAND.radius + (fbm(Math.cos(a) * 2 + 10, Math.sin(a) * 2 + 10, 3) - 0.5) * 2 * ISLAND.edgeNoise
}

export function plazaDistance(x, z) {
  return Math.hypot(x - PLAZA.x, z - PLAZA.z) - PLAZA.radius
}

/** 0 outside the river, 1 in the middle of the channel */
export function riverFactor(x, z) {
  const d = Math.abs(Math.hypot(x, z) - RIVER.center)
  return 1 - smoothstep(RIVER.halfWidth - 1.4, RIVER.halfWidth + 0.4, d)
}

const footprints = [
  ...ZONES.map((z) => ({ x: z.x, z: z.z, r: z.collider + 1.2 })),
  ...PROPS.map((p) => ({ x: p.x, z: p.z, r: (p.collider ?? 1) + 0.6 })),
  ...NPC_SPOTS.map((p) => ({ x: p.x, z: p.z, r: 0.8 })),
]
/** Distance to the nearest building footprint (negative = inside) */
export function footprintDistance(x, z) {
  let best = Infinity
  for (const f of footprints) best = Math.min(best, Math.hypot(x - f.x, z - f.z) - f.r)
  return best
}

export function groundHeight(x, z) {
  const r = Math.hypot(x, z)
  // rolling meadow
  let h = (fbm(x * 0.035 + 3, z * 0.035 - 7, 4) - 0.45) * 3.2
  // little rise towards the outer ring of forest
  h += smoothstep(52, 80, r) * 1.6
  // flatten paths, plaza and building spots so things sit nicely
  const flatPath = 1 - smoothstep(-0.5, 2.5, pathDistance(x, z))
  const flatPlaza = 1 - smoothstep(0, 3, plazaDistance(x, z))
  const flatFoot = 1 - smoothstep(0, 3, footprintDistance(x, z))
  const flat = Math.max(flatPath, flatPlaza, flatFoot)
  h = lerp(h, Math.min(h, 0.35) * 0.4 + 0.12, flat)
  if (flatPlaza > 0) h = lerp(h, 0.25, flatPlaza)
  // river channel
  h = lerp(h, -RIVER.depth, riverFactor(x, z))
  // rounded lip at the island edge
  const edge = islandEdgeRadius(x, z)
  h -= smoothstep(edge - 4, edge, r) * 0.9
  return h
}

// Bridges ------------------------------------------------------------------
const BRIDGE_HALF_WIDTH = 1.5
const BRIDGE_INNER = RIVER.center - RIVER.halfWidth - 1.2
const BRIDGE_OUTER = RIVER.center + RIVER.halfWidth + 1.2
export const BRIDGE_SPAN = { inner: BRIDGE_INNER, outer: BRIDGE_OUTER, halfWidth: BRIDGE_HALF_WIDTH }

/** Height of a bridge deck at (x, z), or null when not on a bridge */
export function bridgeHeight(x, z) {
  for (const b of BRIDGES) {
    const ux = Math.cos(b.angle), uz = Math.sin(b.angle)
    const along = x * ux + z * uz
    const across = -x * uz + z * ux
    if (Math.abs(across) <= BRIDGE_HALF_WIDTH && along >= BRIDGE_INNER && along <= BRIDGE_OUTER) {
      const t = (along - BRIDGE_INNER) / (BRIDGE_OUTER - BRIDGE_INNER)
      return 0.35 + Math.sin(t * Math.PI) * 0.9
    }
  }
  return null
}

/** Where the player's feet go. Bridges win over the river bed. */
export function walkHeight(x, z) {
  const b = bridgeHeight(x, z)
  const g = groundHeight(x, z)
  return b !== null ? Math.max(b, g) : g
}

/** Can the player stand here? (not in the river, not off the edge) */
export function isWalkable(x, z) {
  if (Math.hypot(x, z) > islandEdgeRadius(x, z) - 3) return false
  if (bridgeHeight(x, z) !== null) return true
  return riverFactor(x, z) < 0.35
}

/** Good spot for grass? 0..1 density */
export function grassDensity(x, z) {
  const r = Math.hypot(x, z)
  if (r > islandEdgeRadius(x, z) - 1.2) return 0
  if (riverFactor(x, z) > 0.05) return 0
  if (Math.abs(r - RIVER.center) < RIVER.halfWidth + 0.6) return 0
  const p = pathDistance(x, z)
  if (p < 0.1) return 0
  if (plazaDistance(x, z) < 0.6) return 0
  if (footprintDistance(x, z) < -0.4) return 0
  return Math.min(1, smoothstep(0.1, 1.4, p)) * (0.55 + fbm(x * 0.08, z * 0.08, 2) * 0.9)
}
