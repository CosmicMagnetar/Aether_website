// ---------------------------------------------------------------------------
// AETHER island layout, taken from the "AETHER World Map" concept:
// world tree in the middle with the Sword of Legends on a plaza in front,
// a river ring with four bridges, the village (sponsors) to the west,
// the ancient stones (projects) to the north-west, the portal (contact) to the east.
// Positions are in metres on the XZ plane. -Z is "north" (away from the spawn).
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
export const SPAWN = S({ x: 0, z: 50, facing: Math.PI }) // facing north

// Bridges cross the river ring. angle: 0 = east (+x), PI/2 = south (+z)
export const BRIDGES = [
  { angle: Math.PI / 2 },   // south, from spawn
  { angle: -Math.PI / 2 },  // north
  { angle: Math.PI },       // west, to the village
  { angle: 0 },             // east, to the portal
]

// Interactive zones. "screen" picks the themed pop-up in src/ui/Screens.js.
// "model" picks the stand-in (or your GLB) from src/models/registry.js.
export const ZONES = [
  { id: 'members', title: 'Sword of Legends', subtitle: 'Pull the sword: every member of AETHER', screen: 'members', action: 'pullSword', model: 'sword', x: PLAZA.x, z: PLAZA.z, rotation: 0, radius: 4.6, collider: 1.6 },
  { id: 'about', title: 'World Tree', subtitle: 'The heart of AETHER', screen: 'about', model: 'worldTree', x: 0, z: -4.5, rotation: 0, radius: 10, collider: 5, scale: 1.5 },
  { id: 'sponsors', title: 'Fountain of Patrons', subtitle: 'Our sponsors & partners', screen: 'sponsors', model: 'fountain', x: -36, z: 6, rotation: 0, radius: 6, collider: 3.2, scale: 1.3 },
  { id: 'events', title: 'Potion House', subtitle: 'Events & activities', screen: 'events', model: 'potionHouse', x: -46, z: -5, rotation: 1.4, radius: 7.5, collider: 4.6, scale: 1.3 },
  { id: 'projects', title: 'Ancient Ruins', subtitle: 'Games & projects we built', screen: 'projects', model: 'runeCircle', x: -24, z: -34, rotation: 0.3, radius: 9, collider: 2, scale: 1.3 },
  { id: 'history', title: 'Magic Tower', subtitle: 'Our story so far', screen: 'history', model: 'magicTower', x: 18, z: -39, rotation: -0.4, radius: 7.5, collider: 4.2, scale: 1.35 },
  { id: 'contact', title: 'Portal', subtitle: 'Connect with us', screen: 'contact', model: 'portal', x: 39, z: -12, rotation: -1.25, radius: 7.5, collider: 2.8, scale: 1.35 },
  { id: 'achievements', title: 'Blacksmith', subtitle: 'Builds & achievements', screen: 'achievements', model: 'blacksmith', x: 31, z: 23, rotation: -2.3, radius: 8, collider: 5, scale: 1.25 },
  { id: 'lounge', title: 'Adventure Lounge', subtitle: 'Hang out, jams & meetups', screen: 'lounge', model: 'campfire', x: 6, z: 46, rotation: 0.4, radius: 6, collider: 1.4 },
  { id: 'training', title: 'Training Grounds', subtitle: 'Swing your sword, knock things over', screen: 'training', model: 'signpost', x: 37, z: 31, rotation: -2.4, radius: 4, collider: 0.5 },
].map((z) => (Math.hypot(z.x, z.z) > STRETCH.from ? S(z) : z))

// Decorative pieces that don't open a screen
export const PROPS = [
  { model: 'villageHall', x: -40, z: 18, rotation: 0.9, collider: 5.2, scale: 1.25 },
  { model: 'house', x: -27, z: 22, rotation: 2.6, collider: 2.6 },
  { model: 'house', x: -51, z: 8, rotation: 1.5, collider: 2.6, scale: 0.9 },
  { model: 'house', x: -30, z: -12, rotation: 0.2, collider: 2.6, scale: 0.85 },
  { model: 'house', x: -21, z: 12, rotation: 2.2, collider: 2.6, scale: 0.8 },
  { model: 'cherryTree', x: -28, z: 3, rotation: 0, collider: 1 },
  { model: 'cherryTree', x: -44, z: 10, rotation: 1, collider: 1, scale: 0.8 },
  { model: 'banner', x: 33, z: -5, rotation: -1.2, collider: 0.4 },
  { model: 'banner', x: 34, z: -19, rotation: -1.4, collider: 0.4 },
  { model: 'banner', x: -5, z: 13.5, rotation: 0.2, collider: 0.4 },
  { model: 'banner', x: 5, z: 13.5, rotation: -0.2, collider: 0.4 },
  { model: 'well', x: 20, z: 34, rotation: 0.3, collider: 1.6 },
  { model: 'house', x: 46, z: -30, rotation: -1.0, collider: 2.6, scale: 0.85 },
  { model: 'cherryTree', x: -10, z: 40, rotation: 0.4, collider: 1 },
  { model: 'bench', x: 3, z: 56, rotation: 0, collider: 1 },
  { model: 'bench', x: -50, z: -25, rotation: 2.0, collider: 1 },
  { model: 'bench', x: 54, z: 7, rotation: -1.6, collider: 1 },
].map((p) => (Math.hypot(p.x, p.z) > STRETCH.from ? S(p) : p))

// Where villagers stand. Villager i in content.json uses spot i.
export const NPC_SPOTS = [
  { x: -31, z: 10, facing: 0.6 },    // by the fountain
  { x: -26, z: 18, facing: 2.4 },    // village, east house
  { x: -47, z: 13, facing: 1.2 },    // village hall steps
  { x: -41, z: -2, facing: 1.6 },    // potion house
  { x: -29, z: -7, facing: 0.4 },    // north village house
  { x: 27, z: 18, facing: -2.2 },    // blacksmith
  { x: 14, z: -33, facing: -0.6 },   // magic tower
  { x: 34, z: -8, facing: -1.3 },    // portal guard
  { x: 9, z: 43, facing: 2.6 },      // adventure lounge
  { x: 34, z: 28, facing: -2.2 },    // training grounds
].map(S)

// Physics playground pieces (crates, barrels, dummies, balls). Knock them about!
export const PHYSICS_PROPS = [
  ...[[39, 33], [41, 32], [40, 34.5], [42, 35], [40.5, 33.5]].map(([x, z], i) => ({ type: i % 2 ? 'barrel' : 'crate', x, z })),
  ...[[35, 34], [37, 36.5], [33, 36]].map(([x, z]) => ({ type: 'dummy', x, z })),
  { type: 'ball', x: 39, z: 29 }, { type: 'ball', x: 4, z: 30 },
  ...[[-33, 2], [-38, 9], [-26, 15], [-49, 1]].map(([x, z], i) => ({ type: i % 2 ? 'barrel' : 'crate', x, z })),
  ...[[14, -28], [-12, -26], [27, 6], [-6, 38], [6, 52]].map(([x, z], i) => ({ type: ['pumpkin', 'crate', 'barrel'][i % 3], x, z })),
].map(S)

// Rune shards to collect around the island
export const SHARDS = [
  [0, 54], [-48, 24], [-50, -14], [-34, -44], [-6, -50], [30, -46], [48, -22], [50, 10], [30, 40], [-20, 34], [12, -14], [-14, 4],
].map(([x, z]) => S({ x, z }))

// Dirt paths as polylines of [x, z]. width in metres.
const PATHS_RAW = [
  { width: 3.2, points: [[0, 56], [0, 44], [1, 32], [0, 22], [0, 14]] },          // spawn -> south bridge -> plaza
  { width: 2.4, points: [[-10.5, 6], [-13.5, 0], [-23, 0], [-30, 4], [-35, 9]] },  // west bridge -> village
  { width: 2.2, points: [[-30, 4], [-38, 1], [-43, -3]] },                          // village -> potion house
  { width: 2.0, points: [[-35, 9], [-35, 15], [-29, 20]] },
  { width: 2.0, points: [[-30, 4], [-29, -8]] },
  { width: 2.4, points: [[0, -11], [0, -24], [-10, -29], [-20, -32]] },             // north bridge -> stones
  { width: 2.2, points: [[0, -24], [9, -31], [16, -36]] },                          // -> tower
  { width: 2.4, points: [[10.5, 5], [13.5, 0], [24, 0], [31, -6], [36, -11]] },     // east bridge -> portal
  { width: 2.2, points: [[24, 0], [27, 10], [29, 19]] },                            // -> blacksmith
  { width: 2.2, points: [[1, 32], [5, 41]] },                                       // -> adventure lounge
  { width: 2.2, points: [[29, 19], [33, 26], [36, 30]] },                           // -> training grounds
  { width: 1.8, points: [[-38, 1], [-46, -18], [-49, -23]] },                       // -> west lookout
  { width: 1.8, points: [[31, -6], [46, 2], [52, 6]] },                             // -> east lookout
]
export const PATHS = PATHS_RAW.map((p) => ({ ...p, points: p.points.map(([x, z]) => stretch(x, z)) }))
// A loop around the tree, inside the river ring
export const INNER_RING_PATH = { radius: 11.5, width: 2.2 }
