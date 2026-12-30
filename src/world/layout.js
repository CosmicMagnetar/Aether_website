// ---------------------------------------------------------------------------
// AETHER island layout, taken from the "AETHER World Map" concept:
// world tree in the middle with the Sword of Legends on a plaza in front,
// a river ring with four bridges, the village (sponsors) to the west,
// the ancient stones (projects) to the north-west, the portal (contact) to the east.
// Positions are in metres on the XZ plane. -Z is "north" (away from the spawn).
// The eight lands around it are described in biomes.js.
// Change positions here and everything (paths, grass, colliders) follows.
// ---------------------------------------------------------------------------

// Everything outside the river ring is pushed outward by this factor, so the
// heart of the island stays compact while the outer lands have room to explore.
export const STRETCH = { from: 22, factor: 1.6 }
const stretch = (x, z) => {
  const r = Math.hypot(x, z)
  if (r <= STRETCH.from) return [x, z]
  const k = (STRETCH.from + (r - STRETCH.from) * STRETCH.factor) / r
  return [x * k, z * k]
}
const S = (o) => { const [x, z] = stretch(o.x, o.z); return { ...o, x, z } }

export const ISLAND = { radius: 86, edgeNoise: 7, seed: 7 }
export const RIVER = { center: 18.5, halfWidth: 3.4, depth: 1.7, waterLevel: -0.55 }
export const PLAZA = { x: 0, z: 8.5, radius: 5.2 }
export const SPAWN = S({ x: 0, z: 53, facing: Math.PI }) // facing north

// Bridges cross the river ring. angle: 0 = east (+x), PI/2 = south (+z)
export const BRIDGES = [
  { angle: Math.PI / 2 },   // south, from spawn
  { angle: -Math.PI / 2 },  // north
  { angle: Math.PI },       // west, to the village
  { angle: 0 },             // east, to the portal
]

const spread = (o) => (Math.hypot(o.x, o.z) > STRETCH.from ? S(o) : o)

// Interactive zones. "screen" picks the pop-up in src/ui/Screens.js, "model" is a name from
// src/models/registry.js, "front" is how far in front of it the hero stops when sent there.
export const ZONES = [
  { id: 'members', title: 'Sword of Legends', subtitle: 'Pull the sword: every member of AETHER', screen: 'members', action: 'pullSword', model: 'sword', x: PLAZA.x, z: PLAZA.z, rotation: 0, radius: 4.6, collider: 1.5, front: 2.6 },
  { id: 'about', title: 'World Tree', subtitle: 'The heart of AETHER', screen: 'about', model: 'world-tree', x: 0, z: -4.5, rotation: 0, radius: 8.5, collider: 3.6, front: 5.6 },
  { id: 'sponsors', title: 'Fountain of Patrons', subtitle: 'Our sponsors & partners', screen: 'sponsors', model: 'fountain', x: -36, z: 6, rotation: 0, radius: 6, collider: 3.1, scale: 1.3, front: 4.6 },
  { id: 'events', title: 'Potion House', subtitle: 'Events & activities', screen: 'events', model: 'potion-house', x: -46, z: -5, rotation: 1.4, radius: 7.5, collider: 3.6, scale: 1.2, front: 5.6 },
  { id: 'projects', title: 'Ancient Ruins', subtitle: 'Games & projects we built', screen: 'projects', model: 'rune-stones', x: -24, z: -34, rotation: 0.3, radius: 9, collider: 1.6, scale: 1.3, front: 4 },
  { id: 'history', title: 'Magic Tower', subtitle: 'Our story so far', screen: 'history', model: 'magic-tower', x: 18, z: -39, rotation: -0.4, radius: 7.5, collider: 3.6, scale: 1.1, front: 5.6 },
  { id: 'contact', title: 'Portal', subtitle: 'Connect with us', screen: 'contact', model: 'portal', x: 39, z: -12, rotation: -1.25, radius: 7.5, collider: 2.4, scale: 1.3, front: 5 },
  { id: 'achievements', title: 'Blacksmith', subtitle: 'Builds & achievements', screen: 'achievements', model: 'blacksmith', x: 31, z: 23, rotation: -2.3, radius: 8, collider: 3.9, scale: 1.15, front: 6 },
  { id: 'lounge', title: 'Adventure Lounge', subtitle: 'Hang out, jams & meetups', screen: 'lounge', model: 'campfire', x: 8, z: 44, rotation: 0.4, radius: 6, collider: 1.2, front: 3 },
  { id: 'training', title: 'Training Grounds', subtitle: 'Swing your sword, knock things over', screen: 'training', model: 'training', x: 37, z: 31, rotation: -2.4, radius: 5, collider: 0.8, front: 3 },
].map(spread)

// Decorative pieces that don't open a screen. collider = radius in metres you can't walk through.
export const PROPS = [
  // Patron's Village
  { model: 'village-hall', x: -40, z: 18, rotation: 2.3, collider: 4.8 },
  { model: 'house-a', x: -24.5, z: 23.5, rotation: 2.9, collider: 2.9 },
  { model: 'house-b', x: -52, z: 9, rotation: 1.5, collider: 2.9 },
  { model: 'house-c', x: -30, z: -12, rotation: 0.4, collider: 2.6 },
  { model: 'house-b', x: -23, z: 12, rotation: 0.6, collider: 2.6, scale: 0.85 },
  { model: 'windmill', x: -50, z: -15, rotation: 1.1, collider: 2.6 },
  { model: 'well', x: -41, z: 11, rotation: 0.3, collider: 1.3 },
  { model: 'market-stall', x: -34.5, z: -3, rotation: 0.3, collider: 1.5 },
  { model: 'market-stall', x: -40.5, z: 2.5, rotation: 1.2, collider: 1.5 },
  { model: 'cart', x: -29, z: 9, rotation: 0.8, collider: 1.3 },
  { model: 'tree-sakura', x: -31, z: 5.5, rotation: 0, collider: 0.7, scale: 1.05 },
  { model: 'tree-sakura', x: -45, z: 8, rotation: 1, collider: 0.7 },
  { model: 'bench', x: -36, z: 9.6, rotation: 3.14, collider: 0.8 },
  { model: 'bench', x: -39, z: 6, rotation: 1.57, collider: 0.8 },
  // Heartlands
  { model: 'banner', x: -5.6, z: 12.2, rotation: 0.4, collider: 0.4 },
  { model: 'banner', x: 5.6, z: 12.2, rotation: -0.4, collider: 0.4 },
  { model: 'bench', x: -6.6, z: 6.5, rotation: 1.4, collider: 0.8 },
  { model: 'bench', x: 6.6, z: 6.5, rotation: -1.4, collider: 0.8 },
  // Sakura Meadow
  { model: 'gate', x: 0, z: 47, rotation: 0, scale: 1 },
  { model: 'tree-sakura', x: -7, z: 50, rotation: 0.4, collider: 0.7, scale: 1.2 },
  { model: 'tree-sakura', x: 6.5, z: 52, rotation: 2.4, collider: 0.7, scale: 1.1 },
  { model: 'tree-sakura', x: -6, z: 40, rotation: 1.4, collider: 0.7 },
  { model: 'tent', x: 14.5, z: 46, rotation: -1.9, collider: 1.7 },
  { model: 'tent', x: 14.4, z: 41.4, rotation: -1.2, collider: 1.7 },
  { model: 'bench', x: 8.6, z: 47, rotation: 2.5, collider: 0.8 },
  { model: 'bench', x: 4.4, z: 46.6, rotation: 0.9, collider: 0.8 },
  { model: 'signpost', x: 2.6, z: 32.5, rotation: 0.3, collider: 0.35 },
  { model: 'cart', x: -4, z: 44.5, rotation: 2.2, collider: 1.2 },
  // Whispering Ruins
  { model: 'pillar', x: -17, z: -30, rotation: 0.2, collider: 0.7 }, { model: 'pillar', x: -20, z: -27.5, rotation: 1.2, collider: 0.7 },
  { model: 'pillar', x: -29, z: -29, rotation: 2.2, collider: 0.7 }, { model: 'pillar', x: -31, z: -36, rotation: 0.7, collider: 0.7, scale: 1.2 },
  { model: 'pillar', x: -18, z: -40, rotation: 1.7, collider: 0.7, scale: 1.1 },
  { model: 'bench', x: -44, z: -25, rotation: 2.0, collider: 0.8 },
  // Frostpeak
  { model: 'ice-spire', x: 11, z: -43, rotation: 0.4, collider: 1.1, scale: 1.4 }, { model: 'ice-spire', x: 25, z: -43, rotation: 2.4, collider: 1.1, scale: 1.7 },
  { model: 'ice-spire', x: 9, z: -34, rotation: 1.1, collider: 0.9 }, { model: 'cart', x: 12.5, z: -36, rotation: 0.9, collider: 1.2 },
  // Amethyst Wastes
  { model: 'banner', x: 33.5, z: -5, rotation: -1.2, collider: 0.4 }, { model: 'banner', x: 35, z: -17.5, rotation: -1.4, collider: 0.4 },
  { model: 'crystal-violet', x: 44, z: -18, rotation: 0.6, collider: 1.5, scale: 2 }, { model: 'crystal-violet', x: 46, z: -6, rotation: 2.6, collider: 1.3, scale: 1.7 },
  { model: 'bench', x: 51, z: 4, rotation: -1.6, collider: 0.8 },
  // Emberforge
  { model: 'cauldron', x: 25, z: 20.5, rotation: 0, collider: 0.9 }, { model: 'house-c', x: 19.6, z: 26, rotation: 2.4, collider: 2.6, scale: 0.9 },
  { model: 'cart', x: 31.5, z: 14.6, rotation: 2.4, collider: 1.2 },
  // Glimmercap Grove (the magician lives here)
  { model: 'tent', x: -30, z: 37, rotation: 2.0, collider: 1.7 }, { model: 'cauldron', x: -24.5, z: 40, rotation: 0, collider: 0.9 },
  { model: 'mushroom-giant', x: -22, z: 33, rotation: 0, collider: 0.9, scale: 1.4 }, { model: 'mushroom-giant', x: -31, z: 42.5, rotation: 2, collider: 1, scale: 1.7 },
  { model: 'lantern', x: -27, z: 35.5, rotation: 1, collider: 0.3 },
].map(spread)

// Where villagers stand. Villager i in content.json uses spot i. roam = how far they stroll.
export const NPC_SPOTS = [
  { x: -33.5, z: 8.6, facing: 0.6, roam: 3 },  // by the fountain
  { x: -29, z: 17, facing: 2.4, roam: 4 },     // village green
  { x: -38, z: 13.5, facing: 1.2, roam: 0 },   // village hall steps
  { x: -42.4, z: -2.4, facing: 1.6, roam: 0 }, // potion house
  { x: -28.6, z: -7, facing: 0.4, roam: 4 },   // north village house
  { x: 27.6, z: 20, facing: -2.2, roam: 0 },   // blacksmith
  { x: 15.6, z: -35, facing: -0.6, roam: 2 },  // magic tower
  { x: 35.4, z: -8.6, facing: -1.3, roam: 0 }, // portal guard
  { x: 10, z: 42.4, facing: -2.6, roam: 0 },   // adventure lounge
  { x: 34.4, z: 28.6, facing: -2.2, roam: 0 }, // training grounds
  { x: -26.4, z: 37.4, facing: 1.6, roam: 0 }, // the magician's camp
  { x: -20, z: -31, facing: 1, roam: 3 },      // ruins
  { x: 3, z: 36, facing: 3, roam: 4 },         // meadow path
  { x: 24, z: 4, facing: -1.6, roam: 3 },      // east bank
].map(S)

// Physics playground pieces. Knock them about!
const at = (type, ...spots) => spots.map(([x, z]) => ({ type, x, z }))
export const PHYSICS_PROPS = [
  ...at('crate', [40, 34], [41, 33], [40.5, 35], [-33, 2.6], [-27, 13], [14, -29], [12, 48]),
  ...at('barrel', [42, 32], [41.6, 34.6], [-43, 1], [-37, 0.6], [29.6, 26], [13, 43]),
  ...at('dummy', [34.6, 33.4], [36.4, 35.4], [39, 28.4]),
  ...at('ball', [4, 31], [-3.4, 36], [32, 33]),
  ...at('pumpkin', [-25, 17], [-24, 18.4], [-26, 19], [-30, 14], [-6, 36]),
  ...at('snowball', [12, -39.5], [20, -33], [22.5, -36], [15, -30.5]),
  ...at('boulder', [33, 15], [36, 20]),
  ...at('hay', [-23, 4.6], [-46.4, 12], [8, 35.5]),
].map(S)

// Rune shards to collect. "high" ones hover above the ground: find a way up.
export const SHARDS = [
  [0, 57], [-48, 22], [-49, -11], [-34, -41], [-5, -47], [30, -44], [47, -21], [50, 9], [29, 40],
  [-34, 35, 5.4],   // above the bounce mushrooms
  [-33, -30, 5.6],  // top of the floating rune steps
  [38.6, 11, 5],    // over a geyser
].map(([x, z, high]) => S({ x, z, high }))

// Obstacles. They shove you about but never hurt.
export const HAZARDS = [
  { type: 'log', x: 0.4, z: 40, rotation: 0.05 }, { type: 'log', x: 0.8, z: 36, rotation: -0.08 },
  { type: 'spinner', x: 42.5, z: 27.5 }, { type: 'spinner', x: 32, z: 37, dir: -1 },
  { type: 'pendulum', x: -6.6, z: -27.3, rotation: 1.05, phase: 0 }, { type: 'pendulum', x: -13.2, z: -30.2, rotation: 1.15, phase: 1.4 },
  { type: 'geyser', x: 38.6, z: 11, phase: 0 }, { type: 'geyser', x: 42.4, z: 17, phase: 2.4 }, { type: 'geyser', x: 27.6, z: 34, phase: 4 },
  { type: 'bounce', x: -33, z: 33.6, power: 13 }, { type: 'bounce', x: -35, z: 36.4, power: 15 }, { type: 'bounce', x: -21.6, z: 37, power: 12 }, { type: 'bounce', x: -25, z: 44, power: 13 },
  { type: 'thorns', x: 28.6, z: -3.4, phase: 0 }, { type: 'thorns', x: 41.6, z: 0.2, phase: 1.2 }, { type: 'thorns', x: 47.6, z: 3, phase: 2 },
  // floating rune steps: a staircase up to a shard
  { type: 'step', x: -26.6, z: -27, y: 1.1 }, { type: 'step', x: -28.4, z: -26, y: 2.1 }, { type: 'step', x: -30.4, z: -26.6, y: 3.1, sway: 1 }, { type: 'step', x: -32, z: -28.2, y: 4, sway: 1 },
].map(spread)

// Small creatures: count wander around (x, z) within "roam" metres
export const CREATURES = [
  { model: 'sheep', x: -12, z: 47, count: 4, roam: 7, speed: 0.7 }, { model: 'sheep', x: -22, z: 26, count: 2, roam: 5, speed: 0.7 },
  { model: 'fox', x: 12, z: 28, count: 2, roam: 10, speed: 2.4, shy: true }, { model: 'fox', x: -20, z: -22, count: 1, roam: 9, speed: 2.4, shy: true },
  { model: 'cat', x: -34, z: 13, count: 2, roam: 6, speed: 1.1 },
  { model: 'slime', x: -27, z: 31, count: 4, roam: 7, speed: 1.2 }, { model: 'slime', x: -34, z: 40, count: 2, roam: 5, speed: 1.2 },
].map(S)

// Paths as smooth curves through [x, z] points. width in metres.
const PATHS_RAW = [
  { width: 3.2, points: [[0, 57], [-0.6, 50], [0, 44], [1.6, 36], [-1, 28], [0, 23], [0, 18.5], [0, 13.6]] },            // spawn, south bridge, plaza
  { width: 2.4, points: [[-10.5, 4], [-13.5, 0], [-18.5, 0], [-23, 0], [-28, 2.6], [-32, 3], [-34.4, 9.6]] },              // west bridge, village
  { width: 2.2, points: [[-28, 2.6], [-34, 0.6], [-38, 0.4], [-41.5, -2.4], [-43.4, -4]] },                    // potion house
  { width: 2.0, points: [[-34.4, 9.6], [-35.6, 13.4], [-32, 17.6], [-28.6, 19]] },                             // village green
  { width: 1.9, points: [[-28, 2.6], [-27, -3], [-29.4, -9]] },
  { width: 2.4, points: [[0, -10.5], [0, -14], [0, -18.5], [0, -23.4], [-4, -26.6], [-10, -28.6], [-16, -31.6], [-21, -32.4]] },     // north bridge, ruins
  { width: 2.2, points: [[0, -23.4], [4.6, -27.6], [9, -30], [13.4, -34], [16, -35.6]] },                      // frost tower
  { width: 2.4, points: [[10.5, 4], [13.5, 0], [18.5, 0], [23.4, 0], [29, -3], [32.6, -7.6], [35.6, -10.8]] },            // east bridge, portal
  { width: 2.2, points: [[23.4, 0], [27.6, 5.6], [26, 12], [28, 19]] },                                        // forge
  { width: 2.2, points: [[1.6, 36], [3.4, 40], [5.4, 43.6]] },                                                 // campfire
  { width: 2.0, points: [[28, 19], [27.6, 24.6], [31, 28], [34.6, 29.4]] },                                    // training grounds
  { width: 1.8, points: [[-38, 0.4], [-42, -9], [-43.6, -17], [-41.4, -23.6]] },                               // windmill lookout
  { width: 1.8, points: [[-41.4, -23.6], [-37, -30], [-30, -32.4], [-26, -31.6]] },                            // on to the ruins
  { width: 1.8, points: [[29, -3], [37, -1.6], [44, 2.4], [50, 3.6]] },                                        // east lookout
  { width: 1.8, points: [[-0.6, 50], [-8, 45], [-15, 41], [-21, 38.6], [-25.4, 38.6]] },                       // the magician's grove
  { width: 1.8, points: [[-28.6, 19], [-26.4, 26], [-24, 31], [-25.4, 38.6]] },                                // grove, village
  { width: 1.8, points: [[5.4, 43.6], [13, 38], [19, 34.6], [24, 29], [27.6, 24.6]] },                         // campfire, forge
  { width: 1.8, points: [[16, -35.6], [24, -30], [31, -22], [35.6, -10.8]] },                                  // tower, portal
]

/** Catmull-Rom spline through the points, about one sample every metre */
function smooth(points) {
  const P = [points[0], ...points, points[points.length - 1]], out = []
  for (let i = 1; i < P.length - 2; i++) {
    const [a, b, c, d] = [P[i - 1], P[i], P[i + 1], P[i + 2]]
    const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1])))
    for (let k = 0; k < n; k++) {
      const t = k / n, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)
      out.push([f(0), f(1)])
    }
  }
  out.push(points[points.length - 1])
  return out
}
export const PATHS = PATHS_RAW.map((p) => ({ ...p, points: smooth(p.points.map(([x, z]) => stretch(x, z))) }))
// A loop around the tree, inside the river ring
export const INNER_RING_PATH = { radius: 11.2, width: 2.2 }

// Lanterns along the paths, alternating sides. They also light the ground around them.
export const LANTERNS = (() => {
  const out = []
  const blocked = [...ZONES, ...PROPS.filter((p) => p.collider), ...HAZARDS, ...NPC_SPOTS]
  for (const path of PATHS) {
    let since = 5, side = 1
    for (let i = 1; i < path.points.length - 1; i++) {
      const [ax, az] = path.points[i - 1], [bx, bz] = path.points[i]
      const l = Math.hypot(bx - ax, bz - az)
      since += l
      if (since < 11) continue
      const o = path.width / 2 + 0.75
      const x = bx + ((az - bz) / l) * o * side, z = bz + ((bx - ax) / l) * o * side
      const r = Math.hypot(x, z)
      if (Math.abs(r - RIVER.center) < RIVER.halfWidth + 1.6 || r < 14) continue
      if (blocked.some((b) => Math.hypot(b.x - x, b.z - z) < (b.collider ?? 1) + 1.4) || out.some((b) => Math.hypot(b.x - x, b.z - z) < 7)) continue
      if (PATHS.some((q) => q.points.some(([px, pz]) => Math.hypot(px - x, pz - z) < q.width / 2 + 0.35))) continue
      out.push({ x, z, rotation: Math.atan2(bx - x, bz - z) - Math.PI / 2 })
      since = 0; side = -side
    }
  }
  return out
})()
