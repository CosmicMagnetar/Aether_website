# Your models go here

Drop a `.glb` in this folder with a name from `src/models/registry.js` (for example
`world-tree.glb`) and the site uses it instead of the default. No code change needed.
Restart `npm run local` after adding a new file. Delete it to get the default back.

Exporting from Blender:
- File > Export > glTF 2.0, format "glTF Binary (.glb)", +Y up, "Apply Modifiers" on.
- Origin at the bottom centre, 1 unit = 1 metre, the front facing -Y. Things you can knock
  about (crate, barrel, ball...) have their origin in the middle.
- Match the default's size: open `blender/models/<name>.blend` next to yours. Or set `scale`,
  `offsetY` and `rotationY` in the registry.
- Keep a building under about 10k triangles.

Animation: a clip named `Idle` plays by itself. People use `Idle`, `Walk`, `Wave`, `Talk`; the hero
also `Run`, `Jump`, `Attack`, `Cast`, `Raise`, `Hit`. The sword goes in the bone called `hand_R`.

Effects: an Empty named `fx_glow`, `fx_smoke`, `fx_fire`, `fx_sparks`... makes that effect appear at its
spot. Copy the Empties from the default `.blend` if you want to keep its effects.
