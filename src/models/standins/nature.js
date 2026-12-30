// Small scatter pieces. These are built as single geometries with vertex colours
// so the world can draw hundreds of them with one InstancedMesh each.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { PALETTE as P, jitter, G } from './kit.js'

function colored(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal'].includes(name)) g.deleteAttribute(name)
  const c = new THREE.Color(color)
  const arr = new Float32Array(g.attributes.position.count * 3)
  for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  return g
}
const merge = (parts) => { const g = mergeGeometries(parts); g.computeVertexNormals(); return g }

/** Three stacked cones, the classic low-poly pine (about 4.5 m tall at scale 1) */
export function pineGeometry(variant = 0) {
  const greens = [['#2f5f2b', '#3b7332', '#4a8a3a'], ['#2a5a3a', '#356d45', '#418052'], ['#3a5f24', '#4b7a2c', '#5b8f34']][variant % 3]
  const trunk = colored(G.cyl(0.18, 0.26, 1.2, 5).translate(0, 0.6, 0), '#4a2e1b')
  const t1 = colored(jitter(G.cone(1.5, 2.0, 7), 0.12, 1 + variant).translate(0, 1.9, 0), greens[0])
  const t2 = colored(jitter(G.cone(1.15, 1.7, 7), 0.1, 2 + variant).translate(0, 2.9, 0), greens[1])
  const t3 = colored(jitter(G.cone(0.75, 1.5, 6), 0.08, 3 + variant).translate(0, 3.8, 0), greens[2])
  return merge([trunk, t1, t2, t3])
}

/** Round leafy tree */
export function roundTreeGeometry(variant = 0) {
  const trunk = colored(jitter(G.cyl(0.2, 0.32, 2, 5), 0.06, 9).translate(0, 1, 0), '#583925')
  const greens = ['#3f7d2b', '#4f9135', '#62a336']
  const a = colored(jitter(G.ico(1.4, 1), 0.25, 10 + variant).scale(1, 0.85, 1).translate(0, 2.8, 0), greens[variant % 3])
  const b = colored(jitter(G.ico(0.9, 0), 0.15, 11 + variant).translate(0.7, 2.4, 0.4), greens[(variant + 1) % 3])
  return merge([trunk, a, b])
}

export function rockGeometry(variant = 0) {
  return colored(jitter(G.dodeca(0.8), 0.35, 20 + variant).scale(1.2, 0.7, 1), ['#6f7380', '#7d8290', '#5f6370'][variant % 3])
}

export function crystalGeometry() {
  const a = colored(G.octa(0.35).scale(1, 2.6, 1).translate(0, 0.8, 0), '#ffffff')
  const b = colored(G.octa(0.22).scale(1, 2.2, 1).rotateZ(0.5).translate(0.32, 0.45, 0.1), '#ffffff')
  const c = colored(G.octa(0.18).scale(1, 2, 1).rotateZ(-0.6).translate(-0.28, 0.35, -0.1), '#ffffff')
  return merge([a, b, c])
}

export function lanternPostGeometry() {
  const post = colored(G.box(0.14, 1.9, 0.14).translate(0, 0.95, 0), '#3d2617')
  const arm = colored(G.box(0.5, 0.08, 0.08).translate(0.2, 1.85, 0), '#3d2617')
  const cap = colored(G.cone(0.26, 0.22, 4).rotateY(Math.PI / 4).translate(0.42, 1.78, 0), '#2a2f3a')
  return merge([post, arm, cap])
}

export function mushroomGeometry() {
  const stem = colored(G.cyl(0.07, 0.09, 0.3, 5).translate(0, 0.15, 0), '#efe3cf')
  const cap = colored(G.cone(0.22, 0.18, 6).translate(0, 0.38, 0), '#ffffff')
  return merge([stem, cap])
}

export function flowerGeometry() {
  // tiny star of petals
  const parts = []
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    parts.push(colored(G.octa(0.07).scale(1.6, 0.4, 1).translate(Math.cos(a) * 0.08, 0.32, Math.sin(a) * 0.08), '#ffffff'))
  }
  parts.push(colored(G.cyl(0.012, 0.012, 0.32, 3).translate(0, 0.16, 0), '#3d7a2a'))
  return merge(parts)
}
