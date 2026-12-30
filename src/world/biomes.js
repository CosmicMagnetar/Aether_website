// The island's lands. Each has its own ground, paths, plants, fog colour and weather.
// Weights blend softly, with noisy borders, so one land melts into the next.
import * as THREE from 'three'
import { fbm, clamp } from '../utils/noise.js'

// x, z: centre in metres. size: bigger = the land reaches further.
export const BIOMES = [
  { id: 'heart', name: 'The Heartlands', line: 'Where the World Tree dreams', x: 0, z: 0, size: 1.15,
    ground: '#4c8f3c', ground2: '#76b34a', path: '#b98d5f', tip: '#c6ec78', fog: '#6f7fd0', weather: 'motes', color: '#8dffb0' },
  { id: 'meadow', name: 'Sakura Meadow', line: 'Every journey starts under the blossoms', x: 4, z: 62, size: 1.1,
    ground: '#5c9a45', ground2: '#8cc257', path: '#c79a6a', tip: '#e2f28a', fog: '#d08fc0', weather: 'petals', color: '#ffb3d9' },
  { id: 'village', name: "Patron's Village", line: 'Warm bread, warmer hearths', x: -52, z: 6, size: 1.2,
    ground: '#6c9a3c', ground2: '#a8b84c', path: '#b3a08c', tip: '#f0e27a', fog: '#d9a07c', weather: 'motes', color: '#ffcf7a' },
  { id: 'ruins', name: 'Whispering Ruins', line: 'The stones remember every game ever made', x: -30, z: -50, size: 1.1,
    ground: '#2f6f62', ground2: '#4d9a7c', path: '#8c93a0', tip: '#8ff0c8', fog: '#4fa8b0', weather: 'wisps', color: '#6ff0ff' },
  { id: 'frost', name: 'Frostpeak', line: 'Mind your step, the ice is slick', x: 24, z: -56, size: 1.1,
    ground: '#a3bfe0', ground2: '#cfdff2', path: '#8ea6c8', tip: '#d6e8fa', fog: '#a9cdf2', weather: 'snow', color: '#bfe6ff' },
  { id: 'amethyst', name: 'Amethyst Wastes', line: 'The veil between worlds is thin here', x: 60, z: -14, size: 1.05,
    ground: '#5b3f8c', ground2: '#8a5cc0', path: '#a08cc4', tip: '#e59cff', fog: '#8a4fd0', weather: 'sparks', color: '#d08bff' },
  { id: 'ember', name: 'Emberforge', line: 'Everything here was hammered into shape', x: 48, z: 38, size: 1.05,
    ground: '#4a3038', ground2: '#7a4438', path: '#8f6a5c', tip: '#ff9a4a', fog: '#c0583f', weather: 'embers', color: '#ff8a4a' },
  { id: 'grove', name: 'Glimmercap Grove', line: 'Something small is laughing at you', x: -40, z: 52, size: 1.0,
    ground: '#27605c', ground2: '#3f8f78', path: '#8a7a9c', tip: '#7dffd4', fog: '#3f8f9c', weather: 'spores', color: '#7dffd4' },
]
const parsed = BIOMES.map((b) => Object.fromEntries(['ground', 'ground2', 'path', 'tip', 'fog', 'color'].map((k) => [k, new THREE.Color(b[k])])))
export const biomeColors = parsed

const w = new Float32Array(BIOMES.length)
/** Weights of every land at (x, z), in the order of BIOMES. The array is reused. */
export function biomeWeights(x, z) {
  const wx = x + (fbm(x * 0.06 + 20, z * 0.06, 3) - 0.5) * 22, wz = z + (fbm(x * 0.06, z * 0.06 + 40, 3) - 0.5) * 22
  let sum = 0
  for (let i = 0; i < BIOMES.length; i++) {
    const b = BIOMES[i], d = Math.max(0.5, Math.hypot(wx - b.x, wz - b.z) / b.size)
    w[i] = Math.pow(20 / d, 9)
    sum += w[i]
  }
  for (let i = 0; i < w.length; i++) w[i] /= sum
  return w
}
export function biomeAt(x, z) {
  const k = biomeWeights(x, z)
  let best = 0
  for (let i = 1; i < k.length; i++) if (k[i] > k[best]) best = i
  return BIOMES[best]
}

const byte = (v) => Math.round(clamp(v, 0, 1) * 255)
/** Paints the lands into small textures the ground and grass shaders read. */
export function biomeTextures(size, half) {
  const make = () => new Uint8Array(size * size * 4)
  const ground = make(), path = make(), tip = make()
  const ember = BIOMES.findIndex((b) => b.id === 'ember'), frost = BIOMES.findIndex((b) => b.id === 'frost'), cave = BIOMES.findIndex((b) => b.id === 'amethyst')
  const g = new THREE.Color(), p = new THREE.Color(), t = new THREE.Color(), c = new THREE.Color()
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = ((i + 0.5) / size) * half * 2 - half, z = ((j + 0.5) / size) * half * 2 - half
    const k = biomeWeights(x, z), n = clamp(fbm(x * 0.09, z * 0.09, 3) * 1.8 - 0.4, 0, 1)
    g.setRGB(0, 0, 0); p.setRGB(0, 0, 0); t.setRGB(0, 0, 0)
    for (let b = 0; b < k.length; b++) {
      if (k[b] < 0.004) continue
      const q = parsed[b]
      c.copy(q.ground).lerp(q.ground2, n)
      g.r += c.r * k[b]; g.g += c.g * k[b]; g.b += c.b * k[b]
      p.r += q.path.r * k[b]; p.g += q.path.g * k[b]; p.b += q.path.b * k[b]
      t.r += q.tip.r * k[b]; t.g += q.tip.g * k[b]; t.b += q.tip.b * k[b]
    }
    const o = (j * size + i) * 4
    // square root keeps the dark tones smooth in 8 bits; the shader squares it back
    for (const [arr, col, a] of [[ground, g, k[frost]], [path, p, k[ember]], [tip, t, k[cave]]]) {
      arr[o] = byte(Math.sqrt(col.r)); arr[o + 1] = byte(Math.sqrt(col.g)); arr[o + 2] = byte(Math.sqrt(col.b)); arr[o + 3] = byte(a)
    }
  }
  return [ground, path, tip].map((data) => {
    const tex = new THREE.DataTexture(data, size, size)
    tex.magFilter = tex.minFilter = THREE.LinearFilter
    tex.needsUpdate = true
    return tex
  })
}
