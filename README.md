# AETHER · walkable island website

The AETHER game dev club website as a small game world, in the spirit of Bruno Simon's portfolio:
walk a floating island with a hero, pull the Sword of Legends from the stone to see every member,
talk to villagers, and visit the ruins (projects), fountain (sponsors), portal (contact) and more.

## Run it locally

```bash
npm install
npm run local      # island on http://localhost:5173 + admin panel on http://127.0.0.1:5174
```

Or separately: `npm run dev` (island) and `npm run admin` (admin panel). `npm run build` makes the
production site in `dist/` (the admin panel is never part of it).

Add `#debug` to the URL (http://localhost:5173/#debug) for the live settings panel: fog, sky, lights,
grass, water, bloom, camera, player speed, plus "Copy settings" to paste into `src/game/config.js`.

## Controls

WASD / arrows walk · Shift run · Space jump · E interact / next line · F or click swing (after you
pull the sword) · Q wave · M sound · drag to look · scroll to zoom. On phones: joystick + ⚔ button.

## Folder layout

```
src/
  main.js                 entry: loading screen, starts the game
  game/                   engine: Game (renderer, lights, bloom, loop), config, Debug, Inputs,
                          CameraRig, Interactions, Cutscene, Audio
  world/                  layout.js (THE map: zones, paths, villagers, props), terrainData (heights),
                          Island, Water, Grass, Scatter (forest/rocks/crystals/lanterns), Sky, Leaves
  player/Player.js        hero movement, jump, sword swing
  npc/Villagers.js        villagers + name tags
  physics/Physics.js      Rapier: crates, barrels, dummies, balls, pumpkins (crates/pumpkins break)
  models/
    registry.js           which model each thing uses  <-- swap models here
    ModelLibrary.js       loads your GLB if present, else the stand-in
    standins/             code-built low-poly stand-ins (buildings, tree, sword, hero, villagers...)
    files/                put your .glb files here
  ui/                     Screens (pop-ups), Dialogue, Hud, style.css
  content/api.js          where content comes from
public/content/content.json   the content "database" (members, projects, villagers...)
server/                   local admin panel (admin-server.js + admin/ UI)
legacy/                   the previous site, kept for reference (not built)
```

## Swapping in your own models

1. Export from Blender as `.glb` (+Y up, origin at the base centre, 1 unit = 1 m).
2. Name it as in `src/models/registry.js` (for example `world-tree.glb`) and drop it in `src/models/files/`.
3. Restart `npm run dev`. Adjust `scale`, `offsetY`, `rotationY` in the registry if needed.
Characters (`hero.glb`, `villager.glb`) can include `Idle`, `Walk`, `Run` (and `Attack`) clips.

## Editing content (admin panel)

`npm run admin`, open http://127.0.0.1:5174 and paste the admin token. Set it with `ADMIN_TOKEN=...` in
`.env.local`, or use the one created in `.admin-token` on first run (both are git-ignored).
The panel only listens on your own computer and writes `public/content/content.json`, keeping the
last 30 versions in `content-backups/`. Commit and push that JSON to publish. To move content to a
hosted backend later, set `VITE_CONTENT_URL` to any URL that returns the same JSON.

## Performance notes

- Grass: one blade mesh drawn up to 260k times with instancing; wind, player push and colour are on the GPU.
- Buildings: each stand-in's parts are merged per material, so a building is a few draw calls.
- Forest, rocks, lanterns, flowers, crystals: one InstancedMesh per kind.
- Shadows render once (static world); the hero uses a blob shadow.
- Quality is picked automatically (phones get fewer grass blades and lower resolution).
- Music and sound effects are generated with Web Audio: no audio files to download.
