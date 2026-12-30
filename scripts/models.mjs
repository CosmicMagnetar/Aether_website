// Shrinks the raw Blender exports (blender/out/*.glb) into the files the site ships
// (src/models/standins/*.glb).  Usage: npm run models [name name ...]
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, resample, simplify, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { mkdirSync, readdirSync, statSync } from 'node:fs'

const FROM = 'blender/out', TO = 'src/models/standins'
const HEAVY = 9000 // triangles; anything above is gently simplified
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
mkdirSync(TO, { recursive: true })

const only = process.argv.slice(2)
const names = readdirSync(FROM).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)).filter((n) => !only.length || only.includes(n))
let before = 0, after = 0
for (const name of names) {
  const doc = await io.read(`${FROM}/${name}.glb`)
  const root = doc.getRoot()
  const count = () => root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0)
  const tris = count()
  const steps = [dedup(), resample(), weld()]
  if (tris > HEAVY && !root.listSkins().length) steps.push(simplify({ simplifier: MeshoptSimplifier, ratio: Math.max(0.45, HEAVY / tris), error: 0.0012 }))
  await doc.transform(...steps, prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
  await io.write(`${TO}/${name}.glb`, doc)
  const a = statSync(`${FROM}/${name}.glb`).size, b = statSync(`${TO}/${name}.glb`).size
  before += a; after += b
  if (process.env.VERBOSE || only.length) console.log(name.padEnd(18), `${Math.round(tris)} -> ${Math.round(count())} tris`, `${(a / 1024) | 0} -> ${(b / 1024) | 0} KB`, root.listAnimations().map((x) => x.getName()).join(','), '|', root.listNodes().filter((n) => !n.getMesh() && !n.getSkin()).map((n) => n.getName()).slice(0, 14).join(' '))
}
console.log(`${names.length} models: ${(before / 1048576).toFixed(1)} MB -> ${(after / 1048576).toFixed(1)} MB`)
