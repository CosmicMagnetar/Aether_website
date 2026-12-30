// Loads a model by registry name: your GLB from src/models/files/ if it exists,
// otherwise the code-built stand-in. Calls are cached per file.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { MODELS } from './registry.js'

const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)
const gltfCache = new Map()
// Every .glb in src/models/files/ is picked up at build time (no extra requests,
// and the file gets a cache-busting name when you deploy).
const files = import.meta.glob('./files/*.glb', { query: '?url', import: 'default', eager: true })
const fileUrl = (name) => files[`./files/${name}`] || null

async function loadGltf(url) {
  if (!gltfCache.has(url)) gltfCache.set(url, loader.loadAsync(url))
  return gltfCache.get(url)
}

/**
 * @returns {Promise<{ object: THREE.Object3D, animations: THREE.AnimationClip[], source: 'glb' | 'stand-in' }>}
 */
export async function loadModel(name, options = {}) {
  const entry = MODELS[name]
  if (!entry) throw new Error(`Unknown model "${name}". Add it to src/models/registry.js`)
  const url = fileUrl(entry.file)
  if (url) {
    try {
      const gltf = await loadGltf(url)
      const object = gltf.scene.clone(true)
      object.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } })
      const wrap = new THREE.Group()
      object.scale.multiplyScalar(entry.scale)
      object.position.y += entry.offsetY
      object.rotation.y += entry.rotationY
      wrap.add(object)
      return { object: wrap, animations: gltf.animations, source: 'glb' }
    } catch (err) {
      console.warn(`[models] ${entry.file} failed to load, using the stand-in`, err)
    }
  }
  const object = entry.standIn(options)
  return { object, animations: [], source: 'stand-in' }
}
