// Shared toolkit for the low-poly stand-in models.
// Everything is built from a handful of primitives, then "jittered" so edges look
// hand-made, then merged per material so each building costs only a few draw calls.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { mulberry32 } from '../../utils/noise.js'

export const PALETTE = {
  grass: '#5a8f31', grassDark: '#3d6b24', leaf: '#3f7d2b', leafLight: '#62a336', leafDark: '#2c5a20',
  dirt: '#8a6a44', stone: '#767b89', stoneLight: '#9a9eab', stoneDark: '#525664',
  wood: '#6b4428', woodLight: '#8e5d36', woodDark: '#4a2e1b', plaster: '#d9c7a3',
  roofPurple: '#4f3c94', roofPurpleLight: '#6a52bd', roofBlue: '#2f4f8a', roofRed: '#8c3b2e',
  gold: '#d9a441', iron: '#4a4f5c', cloth: '#5b2f9e', clothRed: '#9e3b2f', cherry: '#f2a7c7',
  glowWarm: '#ffb347', glowCyan: '#5ee7ff', glowPurple: '#b26bff', glowBlue: '#4fa8ff', glowGreen: '#6dffa1', glowOrange: '#ff7a2f',
}

const matCache = new Map()
/** Flat-shaded standard material, cached by colour + options */
export function mat(color, { rough = 0.88, metal = 0, emissive = null, emissiveIntensity = 1, side } = {}) {
  const key = [color, rough, metal, emissive, emissiveIntensity, side].join('|')
  if (!matCache.has(key)) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, flatShading: true, side: side ?? THREE.FrontSide })
    if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = emissiveIntensity }
    matCache.set(key, m)
  }
  return matCache.get(key)
}

/** Unlit glowing material. strength > 1 pushes it past the bloom threshold. */
export function glowMat(color, strength = 2.2, opts = {}) {
  const key = ['glow', color, strength, opts.transparent, opts.opacity].join('|')
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(strength), toneMapped: false,
      transparent: !!opts.transparent, opacity: opts.opacity ?? 1, depthWrite: !opts.transparent,
      blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    }))
  }
  return matCache.get(key)
}

/** Move every vertex a little, consistently for vertices that share a position. */
export function jitter(geometry, amount = 0.06, seed = 1) {
  const pos = geometry.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const key = Math.round(v.x * 1000) * 73856093 ^ Math.round(v.y * 1000) * 19349663 ^ Math.round(v.z * 1000) * 83492791 ^ seed
    const r = mulberry32(key)
    pos.setXYZ(i, v.x + (r() - 0.5) * amount, v.y + (r() - 0.5) * amount, v.z + (r() - 0.5) * amount)
  }
  pos.needsUpdate = true
  geometry.computeVertexNormals()
  return geometry
}

/** Create a mesh and place it. t = { x, y, z, rx, ry, rz, s, sx, sy, sz } */
export function part(geometry, material, t = {}, parent = null) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(t.x ?? 0, t.y ?? 0, t.z ?? 0)
  m.rotation.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0)
  const s = t.s ?? 1
  m.scale.set((t.sx ?? 1) * s, (t.sy ?? 1) * s, (t.sz ?? 1) * s)
  m.castShadow = t.cast ?? true
  m.receiveShadow = t.receive ?? true
  if (parent) parent.add(m)
  return m
}

// Geometry shortcuts ---------------------------------------------------------
export const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (rt, rb, h, seg = 7, hseg = 1) => new THREE.CylinderGeometry(rt, rb, h, seg, hseg),
  cone: (r, h, seg = 6) => new THREE.ConeGeometry(r, h, seg),
  ico: (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  dodeca: (r) => new THREE.DodecahedronGeometry(r, 0),
  octa: (r) => new THREE.OctahedronGeometry(r, 0),
  torus: (r, t, rs = 6, ts = 12, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, rs, ts, arc),
  sphere: (r, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h),
  /** Gable roof: triangle prism of width w (eaves), depth d, height h */
  gable: (w, d, h) => {
    const shape = new THREE.Shape()
    shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(0, h); shape.lineTo(-w / 2, 0)
    const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false })
    g.translate(0, 0, -d / 2)
    return g
  },
}

// Glow sprite --------------------------------------------------------------
let haloTexture = null
function getHaloTexture() {
  if (haloTexture) return haloTexture
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.45)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  haloTexture = new THREE.CanvasTexture(c)
  haloTexture.colorSpace = THREE.SRGBColorSpace
  return haloTexture
}
/** Soft additive glow that always faces the camera. Cheap fake light. */
export function halo(color, size = 2, opacity = 0.6) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getHaloTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }))
  s.scale.setScalar(size)
  s.userData.dynamic = true
  return s
}

/**
 * Merge all static meshes of a group by material, so a building with 60 parts
 * becomes ~5 draw calls. Meshes flagged userData.dynamic (animated) are kept.
 */
export function optimize(group) {
  group.updateMatrixWorld(true)
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert()
  const buckets = new Map()
  const remove = []
  group.traverse((o) => {
    if (!o.isMesh || o.userData.dynamic || o.isSprite) return
    let p = o.parent, skip = false
    while (p && p !== group) { if (p.userData.dynamic) skip = true; p = p.parent }
    if (skip) return
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld))
    const key = o.material.uuid + (o.castShadow ? 'c' : '')
    if (!buckets.has(key)) buckets.set(key, { material: o.material, cast: o.castShadow, geos: [] })
    buckets.get(key).geos.push(g)
    remove.push(o)
  })
  for (const o of remove) o.parent.remove(o)
  for (const { material, cast, geos } of buckets.values()) {
    const merged = mergeGeometries(geos, false)
    if (!merged) continue
    const m = new THREE.Mesh(merged, material)
    m.castShadow = cast
    m.receiveShadow = true
    group.add(m)
  }
  return group
}

export function rng(seed) { return mulberry32(seed) }
