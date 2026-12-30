// Finds the way along the island's paths. Used when you click a building, a pin on
// the map or a spot on the ground: the hero runs there instead of teleporting.
import { PATHS, INNER_RING_PATH } from '../world/layout.js'
import { isWalkable, riverFactor } from '../world/terrainData.js'

const nodes = [] // { x, z, links: [{ to, cost }] }
const link = (a, b) => { const c = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z); nodes[a].links.push({ to: b, cost: c }); nodes[b].links.push({ to: a, cost: c }) }
const addLine = (points, loop, id) => {
  const first = nodes.length
  points.forEach(([x, z], i) => { nodes.push({ x, z, id, links: [] }); if (i) link(nodes.length - 2, nodes.length - 1) })
  if (loop) link(first, nodes.length - 1)
}
PATHS.forEach((p, i) => addLine(p.points, false, i))
addLine(Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2; return [Math.cos(a) * INNER_RING_PATH.radius, Math.sin(a) * INNER_RING_PATH.radius] }), true, 'ring')
for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) if (nodes[i].id !== nodes[j].id && Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z) < 2.6) link(i, j)

/** Can you walk in a straight line? */
export function clearLine(ax, az, bx, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.7)
  for (let i = 1; i < n; i++) if (!isWalkable(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false
  return true
}
const nearest = (x, z) => {
  let best = -1, score = Infinity
  for (let i = 0; i < nodes.length; i++) { const d = Math.hypot(nodes[i].x - x, nodes[i].z - z); if (d < score && (d < 3 || clearLine(x, z, nodes[i].x, nodes[i].z))) { best = i; score = d } }
  return best
}

/** Waypoints from a to b as [{ x, z }], ending exactly at b */
export function findRoute(ax, az, bx, bz) {
  const straight = Math.hypot(bx - ax, bz - az)
  if (straight < 16 && clearLine(ax, az, bx, bz)) return [{ x: bx, z: bz }]
  const s = nearest(ax, az), e = nearest(bx, bz)
  if (s < 0 || e < 0) return [{ x: bx, z: bz }]
  const cost = new Float64Array(nodes.length).fill(Infinity), from = new Int32Array(nodes.length).fill(-1), done = new Uint8Array(nodes.length)
  cost[s] = 0
  for (;;) {
    let c = -1
    for (let i = 0; i < nodes.length; i++) if (!done[i] && cost[i] < Infinity && (c < 0 || cost[i] < cost[c])) c = i
    if (c < 0 || c === e) break
    done[c] = 1
    for (const l of nodes[c].links) if (cost[c] + l.cost < cost[l.to]) { cost[l.to] = cost[c] + l.cost; from[l.to] = c }
  }
  const out = [{ x: bx, z: bz }]
  for (let i = e; i >= 0; i = from[i]) out.unshift({ x: nodes[i].x, z: nodes[i].z })
  // cut the corner at both ends when the ground allows it
  while (out.length > 2 && riverFactor(out[1].x, out[1].z) < 0.05 && Math.hypot(out[1].x - ax, out[1].z - az) < 9 && clearLine(ax, az, out[1].x, out[1].z)) out.shift()
  while (out.length > 2 && Math.hypot(out[out.length - 3].x - bx, out[out.length - 3].z - bz) < 9 && clearLine(out[out.length - 3].x, out[out.length - 3].z, bx, bz)) out.splice(out.length - 2, 1)
  return out
}
