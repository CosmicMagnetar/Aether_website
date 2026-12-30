// ---------------------------------------------------------------------------
// MODEL REGISTRY: the one file to look at when you swap in your own models.
//
// Every model on the island is a .glb made in Blender by the scripts in /blender
// and shipped from src/models/standins/. To use your own, drop a file with the
// SAME NAME in src/models/files/ (for example src/models/files/world-tree.glb).
// It wins automatically; delete it and the default comes back.
//
// scale / offsetY / rotationY fit your file to the island without re-exporting.
// "file" is optional and defaults to "<name>.glb".
//
// Export from Blender: File > Export > glTF 2.0 (.glb), +Y up, Apply Modifiers,
// origin at the base centre, 1 unit = 1 metre, front of the model facing -Y.
// ---------------------------------------------------------------------------
const fit = (scale = 1, offsetY = 0, rotationY = 0, file) => ({ scale, offsetY, rotationY, file })

export const MODELS = {
  // Landmarks (each opens a screen)
  'world-tree': fit(), sword: fit(), fountain: fit(), 'potion-house': fit(), 'rune-stones': fit(),
  'magic-tower': fit(), portal: fit(), blacksmith: fit(), campfire: fit(), training: fit(),
  // Buildings and big set pieces
  'village-hall': fit(), 'house-a': fit(), 'house-b': fit(), 'house-c': fit(), windmill: fit(), well: fit(),
  gate: fit(), bridge: fit(), tent: fit(), 'market-stall': fit(), 'sky-whale': fit(),
  // Characters. Clips: Idle, Walk, Wave, Talk (hero and magician also Run, Jump, Attack, Cast, Raise, Hit)
  hero: fit(), 'hero-sword': fit(), magician: fit(), farmer: fit(), witch: fit(), elder: fit(), smith: fit(),
  artist: fit(), guard: fit(), bard: fit(), scholar: fit(), ranger: fit(), trainer: fit(),
  // Creatures. Clips: Idle, Walk (flyers only need Idle)
  fox: fit(), sheep: fit(), cat: fit(), slime: fit(), owl: fit(), dragon: fit(), butterfly: fit(),
  // Trees and plants
  'tree-oak': fit(), 'tree-sakura': fit(), 'tree-birch': fit(), 'tree-pine': fit(), 'tree-pine-snow': fit(),
  'tree-ember': fit(), 'tree-willow': fit(), 'mushroom-giant': fit(), 'mushroom-small': fit(),
  bush: fit(), fern: fit(), flower: fit(), reeds: fit(), stump: fit(),
  // Rocks and crystals
  'rock-a': fit(), 'rock-b': fit(), 'cliff-rock': fit(), 'crystal-violet': fit(), 'crystal-ice': fit(), 'ice-spire': fit(), pillar: fit(),
  // Props
  lantern: fit(), fence: fit(), banner: fit(), bench: fit(), signpost: fit(), cart: fit(), cauldron: fit(), shard: fit(),
  // Things you can knock about (origin in the middle)
  crate: fit(), barrel: fit(), dummy: fit(), ball: fit(), pumpkin: fit(), snowball: fit(), boulder: fit(), hay: fit(),
  // Obstacles
  'log-hurdle': fit(), spinner: fit(), pendulum: fit(), geyser: fit(), 'bounce-mushroom': fit(), 'rune-step': fit(), thorns: fit(),
}
