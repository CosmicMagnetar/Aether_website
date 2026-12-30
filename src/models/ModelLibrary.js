// Loads a model by registry name: your GLB from src/models/files/ if there is one,
// otherwise the default from src/models/standins/. Each file downloads once.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'
import { MODELS } from './registry.js'
import { gameMaterial } from './materials.js'

const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)
const cache = new Map()
// Every .glb is picked up at build time and gets a cache-busting name when you deploy.
const own = import.meta.glob('./files/*.glb', { query: '?url', import: 'default', eager: true })
const defaults = import.meta.glob('./standins/*.glb', { query: '?url', import: 'default', eager: true })

const NO_SHADOW = /^(glow_|water)/

async function fetchModel(url, isDefault) {
  const gltf = await loader.loadAsync(url)
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return
    const name = o.material.name
    if (isDefault) o.material = gameMaterial(name, { vertexColors: !!o.geometry.attributes.color })
    o.castShadow = !NO_SHADOW.test(name)
    o.receiveShadow = o.castShadow
    if (o.isSkinnedMesh) { o.castShadow = false; o.frustumCulled = false }
  })
  return { scene: gltf.scene, animations: gltf.animations }
}

function source(name) {
  const entry = MODELS[name]
  if (!entry) throw new Error(`Unknown model "${name}". Add it to src/models/registry.js`)
  const file = entry.file || `${name}.glb`
  if (!cache.has(name)) {
    const mine = own[`./files/${file}`], base = defaults[`./standins/${file}`]
    const fallback = () => fetchModel(base, true).then((g) => ({ ...g, source: 'default' }))
    cache.set(name, mine
      ? fetchModel(mine, false).then((g) => ({ ...g, source: 'yours' })).catch((err) => { console.warn(`[models] ${file} could not be read, using the default`, err); return fallback() })
      : fallback())
  }
  return cache.get(name)
}

export const preload = (names) => Promise.all(names.map(source))

/** @returns {Promise<{ object: THREE.Group, animations: THREE.AnimationClip[], source: 'yours' | 'default' }>} */
export async function loadModel(name) {
  const entry = MODELS[name]
  const { scene, animations, source: from } = await source(name)
  const inner = cloneSkinned(scene)
  inner.scale.multiplyScalar(entry.scale)
  inner.position.y += entry.offsetY
  inner.rotation.y += entry.rotationY
  const object = new THREE.Group()
  object.name = name
  object.add(inner)
  return { object, animations, source: from }
}

/** The pieces needed to draw many copies in one go: [{ geometry, material, matrix, castShadow }] */
export async function loadParts(name) {
  const { object } = await loadModel(name)
  object.updateMatrixWorld(true)
  const parts = []
  object.traverse((o) => { if (o.isMesh) parts.push({ geometry: o.geometry, material: o.material, matrix: o.matrixWorld.clone(), castShadow: o.castShadow }) })
  return parts
}

/** Plays a model's clips. Clip names are matched without caring about case. */
export class Animator {
  constructor(object, animations) {
    this.mixer = new THREE.AnimationMixer(object)
    this.actions = {}
    for (const clip of animations) this.actions[clip.name.toLowerCase()] = this.mixer.clipAction(clip)
    this.current = null
  }
  has(name) { return !!this.actions[name] }
  /** Loop a clip, cross-fading from the last one. */
  play(name, fade = 0.2) {
    const next = this.actions[name]
    if (!next || next === this.current) return next
    next.reset().setLoop(THREE.LoopRepeat, Infinity).setEffectiveWeight(1).fadeIn(fade).play()
    this.current?.fadeOut(fade)
    this.current = next
    return next
  }
  /** Play a clip once and hold its last frame until play() is called. */
  once(name, { fade = 0.08, speed = 1 } = {}) {
    const next = this.actions[name]
    if (!next) return 0
    next.reset().setLoop(THREE.LoopOnce, 1).setEffectiveWeight(1).fadeIn(fade).play()
    next.clampWhenFinished = true
    next.timeScale = speed
    if (this.current && this.current !== next) this.current.fadeOut(fade)
    this.current = next
    return next.getClip().duration / speed
  }
  update(dt) { this.mixer.update(dt) }
}
