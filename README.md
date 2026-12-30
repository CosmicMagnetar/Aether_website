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

Add `#debug` to the URL (http://localhost:5173/#debug) for the live settings panel: time of day, fog for
each land, lights, glow, grass, camera, hero, plus shortcuts (jump to a place, play a cutscene, learn the
spells, show colliders). "Copy settings" gives you text to paste into `src/game/config.js`.

## Controls

WASD / arrows walk · Shift run · Space jump · click a spot or building to run there · E interact ·
F swing (after you pull the sword) · 1 to 4 spells (after you meet the magician in Glimmercap Grove) ·
Q wave · M map · L sound · H help · drag to look · scroll to zoom. On phones: joystick and buttons.

## Folder layout

```
src/
  main.js                 entry: loading screen, starts the game
  game/                   Game (renderer, lights, loop), config, Cutscene, Spells, CameraRig, Inputs,
                          Interactions, Audio, progress (what a visitor has done), Debug + debugPanel
  world/                  layout.js (THE map: places, paths, people, obstacles), biomes (the eight lands),
                          terrainData (heights), Ground, Grass, Water, Sky, fog, Mist, Scatter (forests),
                          Effects (sparks, weather, portal), Hazards (obstacles), Wildlife
  player/                 Player (movement), Navigator (finds the way along the paths)
  npc/Villagers.js        the people
  physics/Physics.js      Rapier: things you can knock about. Loads after the island is up
  models/
    registry.js           every model by name  <-- swap models here
    standins/             the default models, made in Blender by /blender
    files/                put your .glb files here
  ui/                     Screens (panels), Map, Dialogue, Hud, style.css
blender/                  Python that builds every default model; models/*.blend to open and edit
scripts/                  models.mjs (shrinks GLBs), music.mjs (writes the soundtrack)
public/content/content.json   the content "database" (members, projects, villagers...)
server/                   local admin panel (admin-server.js + admin/ UI)
legacy/                   the previous site, kept for reference (not built)
```

## Swapping in your own models

1. Export from Blender as `.glb` (+Y up, origin at the base centre, 1 unit = 1 m).
2. Name it as in `src/models/registry.js` (for example `world-tree.glb`) and drop it in `src/models/files/`.
3. Restart `npm run dev`. Adjust `scale`, `offsetY`, `rotationY` in the registry if needed.
Characters can include `Idle`, `Walk`, `Wave` and `Talk` clips; the hero also uses `Run`, `Jump`, `Attack`, `Cast`, `Raise`, `Hit`.
More tips in `src/models/files/README.md`.

To change the default models, edit `blender/*.py`, then:

```bash
npm run blender            # rebuild all in Blender (macOS path; or: blender -b -P blender/build.py -- hero crate)
npm run models             # shrink them into src/models/standins
```

## Editing content (admin panel)

`npm run admin`, open http://127.0.0.1:5174 and paste the admin token. Set it with `ADMIN_TOKEN=...` in
`.env.local`, or use the one created in `.admin-token` on first run (both are git-ignored).
"Places" sets the name, text and pictures of each panel; "Island mood" sets time of day, fog, music and the
arrival film; "Overview" lists earlier versions you can restore. The panel only listens on your own computer and writes `public/content/content.json`, keeping the
last 30 versions in `content-backups/`. Commit and push that JSON to publish. To move content to a
hosted backend later, set `VITE_CONTENT_URL` to any URL that returns the same JSON.

## Music

`public/audio/theme.mp3` is an original waltz in D minor written for AETHER as code (`node scripts/music.mjs`,
needs ffmpeg). Replace the file to use your own track. Sound effects are synthesised in the browser.

## Performance notes

- Grass and forests are instanced; grass is tiled, and far tiles draw fewer blades.
- The shadow map renders once (the world is static); grass reads the same map. Moving things use soft blob shadows.
- The far side of the island, people, animals and physics load after you can already play.
- Quality is picked automatically: phones get fewer blades, particles and pixels.
