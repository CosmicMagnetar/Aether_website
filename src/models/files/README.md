# Your models go here

Drop a `.glb` in this folder with the file name from `src/models/registry.js`
(for example `world-tree.glb`) and the site uses it instead of the code-built stand-in.
No code change needed. Restart `npm run dev` after adding a new file.

Tips for Blender exports:
- File > Export > glTF 2.0, format "glTF Binary (.glb)", +Y up, "Apply Modifiers" on.
- Put the origin at the bottom centre of the model; 1 Blender unit = 1 metre.
- Match the stand-in's size (walk up to it in the site; the World Tree is about 17 m tall).
- Keep each building under ~10k triangles and reuse a small colour palette texture.
- Shrink files with `npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt`.
- For the character: include clips named `Idle`, `Walk` and `Run` (Mixamo works).
