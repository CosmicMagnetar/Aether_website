// ---------------------------------------------------------------------------
// MODEL REGISTRY: the one file to edit when you swap in your own models.
//
// Every entry has a stand-in built in code (src/models/standins/*). If you put a
// file with the same name in src/models/files/ (for example src/models/files/world-tree.glb)
// it is loaded instead, automatically. Use scale / offsetY / rotationY to fit it.
//
// Export from Blender: File > Export > glTF 2.0 (.glb), +Y up, apply transforms,
// origin at the base centre, 1 unit = 1 metre. The stand-ins show the target size.
// ---------------------------------------------------------------------------
import { worldTree, sword, runeCircle, portal, banner, cherryTree } from './standins/magic.js'
import { villageHall, potionHouse, blacksmith, magicTower, house, well } from './standins/buildings.js'
import { hero, villager } from './standins/character.js'
import { fountain, campfire, signpost, bench } from './standins/village.js'
import { bridge } from './standins/bridge.js'

export const MODELS = {
  worldTree:   { file: 'world-tree.glb',   standIn: worldTree,   scale: 1, offsetY: 0, rotationY: 0 },
  sword:       { file: 'sword.glb',        standIn: sword,       scale: 1, offsetY: 0, rotationY: 0 },
  runeCircle:  { file: 'rune-stones.glb',  standIn: runeCircle,  scale: 1, offsetY: 0, rotationY: 0 },
  portal:      { file: 'portal.glb',       standIn: portal,      scale: 1, offsetY: 0, rotationY: 0 },
  villageHall: { file: 'village-hall.glb', standIn: villageHall, scale: 1, offsetY: 0, rotationY: 0 },
  potionHouse: { file: 'potion-house.glb', standIn: potionHouse, scale: 1, offsetY: 0, rotationY: 0 },
  blacksmith:  { file: 'blacksmith.glb',   standIn: blacksmith,  scale: 1, offsetY: 0, rotationY: 0 },
  magicTower:  { file: 'magic-tower.glb',  standIn: magicTower,  scale: 1, offsetY: 0, rotationY: 0 },
  house:       { file: 'house.glb',        standIn: house,       scale: 1, offsetY: 0, rotationY: 0 },
  well:        { file: 'well.glb',         standIn: well,        scale: 1, offsetY: 0, rotationY: 0 },
  banner:      { file: 'banner.glb',       standIn: banner,      scale: 1, offsetY: 0, rotationY: 0 },
  cherryTree:  { file: 'cherry-tree.glb',  standIn: cherryTree,  scale: 1, offsetY: 0, rotationY: 0 },
  bridge:      { file: 'bridge.glb',       standIn: bridge,      scale: 1, offsetY: 0, rotationY: 0 },
  fountain:    { file: 'fountain.glb',     standIn: fountain,    scale: 1, offsetY: 0, rotationY: 0 },
  campfire:    { file: 'campfire.glb',     standIn: campfire,    scale: 1, offsetY: 0, rotationY: 0 },
  signpost:    { file: 'signpost.glb',     standIn: signpost,    scale: 1, offsetY: 0, rotationY: 0 },
  bench:       { file: 'bench.glb',        standIn: bench,       scale: 1, offsetY: 0, rotationY: 0 },
  // Characters. A GLB here should contain animation clips named Idle, Walk, Run (and Attack for the hero).
  hero:        { file: 'hero.glb',         standIn: hero,        scale: 1, offsetY: 0, rotationY: 0 },
  villager:    { file: 'villager.glb',     standIn: villager,    scale: 1, offsetY: 0, rotationY: 0 },
}
