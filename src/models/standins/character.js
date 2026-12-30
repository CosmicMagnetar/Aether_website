// Chibi humanoids built from primitives: the hero (you) and the villagers.
// Parts are separate groups (legs, arms, head, cape) so they can be animated
// without a skeleton. Swap for your own rigged GLBs in src/models/registry.js.
import * as THREE from 'three'
import { mat, glowMat, part, G, jitter } from './kit.js'

let shadowTex = null
function blobShadow(size = 1.4) {
  if (!shadowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64
    const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 2, 32, 32, 32)
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
    shadowTex = new THREE.CanvasTexture(c)
  }
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }))
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.03; blob.renderOrder = 1
  return blob
}

function humanoid(o) {
  const root = new THREE.Group()
  const body = new THREE.Group(); root.add(body)
  const legs = []
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sx * 0.16, 0.5, 0); body.add(hip)
    part(G.cyl(0.1, 0.09, 0.34, 6), mat(o.pants), { y: -0.18 }, hip)
    part(G.box(0.2, 0.16, 0.3), mat(o.boots), { y: -0.4, z: 0.04 }, hip)
    legs.push(hip)
  }
  const torso = new THREE.Group(); torso.position.y = 0.45; body.add(torso)
  part(jitter(G.cyl(0.27, 0.36, 0.58, 8), 0.015, 3), mat(o.tunic), { y: 0.3 }, torso)
  part(G.cyl(0.37, 0.37, 0.1, 8), mat(o.belt), { y: 0.06 }, torso)
  part(G.box(0.12, 0.1, 0.06), mat('#e8b65a', { metal: 0.6, rough: 0.35 }), { y: 0.06, z: 0.36 }, torso)
  if (o.scarf) part(G.torus(0.22, 0.08, 5, 10), mat(o.scarf), { y: 0.62, rx: Math.PI / 2 }, torso)
  let cape = null
  if (o.cape) {
    cape = new THREE.Group(); cape.position.set(0, 0.62, -0.2); torso.add(cape)
    const capeGeo = new THREE.CylinderGeometry(0.28, 0.46, 0.72, 8, 1, true, Math.PI * 0.55, Math.PI * 0.9)
    part(capeGeo, mat(o.cape, { side: THREE.DoubleSide }), { y: -0.34, z: 0.16 }, cape)
  }
  const arms = []
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * 0.32, 0.54, 0); torso.add(sh)
    if (o.pauldron) part(G.sphere(0.13, 7, 5), mat(o.pauldron, { metal: 0.5, rough: 0.45 }), { y: 0.02, sy: 0.7 }, sh)
    part(G.cyl(0.08, 0.09, 0.36, 6), mat(o.sleeve || o.tunic), { y: -0.17, rz: sx * 0.12 }, sh)
    const hand = new THREE.Group(); hand.position.set(sx * 0.03, -0.38, 0); sh.add(hand)
    part(G.sphere(0.08, 6, 5), mat(o.skin), {}, hand)
    arms.push({ shoulder: sh, hand })
  }
  const head = new THREE.Group(); head.position.y = 1.12; torso.add(head)
  part(G.sphere(0.36, 12, 9), mat(o.skin, { rough: 0.7 }), { y: 0.06 }, head)
  for (const sx of [-1, 1]) part(G.sphere(0.05, 6, 5), mat('#1d1530', { rough: 0.3 }), { x: sx * 0.13, y: 0.07, z: 0.32, sy: 1.4, cast: false }, head)
  part(G.sphere(0.045, 6, 4), mat('#f0a07e'), { y: -0.03, z: 0.35, cast: false }, head)
  for (const sx of [-1, 1]) part(G.sphere(0.055, 6, 4), mat('#f59a8f'), { x: sx * 0.22, y: -0.04, z: 0.27, sz: 0.4, cast: false }, head)
  // hair
  if (o.hair) {
    part(jitter(G.sphere(0.38, 9, 6, ), 0.05, 7), mat(o.hair), { y: 0.2, z: -0.05, sy: 0.75 }, head)
    for (let i = 0; i < 5; i++) part(G.cone(0.1, 0.32, 5), mat(o.hair), { x: -0.24 + i * 0.12, y: 0.32, z: 0.22, rx: 1.1, rz: (i - 2) * 0.25 }, head)
    part(G.cone(0.12, 0.3, 5), mat(o.hair), { y: 0.5, z: -0.05, rz: 0.4 }, head)
  }
  if (o.hat === 'hood') part(G.cone(0.48, 0.75, 8), mat(o.hatColor), { y: 0.35, z: -0.05 }, head)
  if (o.hat === 'straw') { part(G.cyl(0.6, 0.62, 0.05, 10), mat(o.hatColor), { y: 0.3 }, head); part(G.cyl(0.26, 0.32, 0.22, 10), mat(o.hatColor), { y: 0.42 }, head) }
  if (o.hat === 'wizard') { part(G.cyl(0.52, 0.52, 0.05, 10), mat(o.hatColor), { y: 0.3 }, head); part(G.cone(0.32, 0.8, 8), mat(o.hatColor), { y: 0.7, rz: -0.15 }, head) }
  if (o.hat === 'bandana') part(G.cyl(0.38, 0.38, 0.12, 10), mat(o.hatColor), { y: 0.24 }, head)
  if (o.beard) part(G.cone(0.22, 0.35, 6), mat(o.beard), { y: -0.28, z: 0.18, rx: Math.PI }, head)
  if (o.apron) part(G.box(0.4, 0.5, 0.05), mat(o.apron), { y: 0.18, z: 0.33, rx: -0.1 }, torso)

  const blob = blobShadow(); root.add(blob)
  root.traverse((m) => { if (m.isMesh && m !== blob) m.castShadow = false })
  root.userData.blob = blob
  root.userData.parts = { body, torso, head, legs, arms, cape }

  let phase = 0, swingT = -1, waveT = -1
  root.userData.swing = () => { swingT = 0 }
  root.userData.wave = () => { waveT = 0 }
  root.userData.animate = (dt, t, { speed = 0, grounded = true, vy = 0 } = {}) => {
    const moving = Math.min(1, speed / 4)
    phase += dt * (4 + speed * 2.2)
    const swing = Math.sin(phase) * 0.9 * moving
    legs[0].rotation.x = swing; legs[1].rotation.x = -swing
    arms[0].shoulder.rotation.set(-swing * 0.8, 0, -0.12)
    arms[1].shoulder.rotation.set(swing * 0.8, 0, 0.12)
    body.position.y = Math.abs(Math.sin(phase)) * 0.08 * moving + Math.sin(t * 2) * 0.012 * (1 - moving)
    torso.rotation.set(0.1 * moving, 0, 0)
    head.rotation.set(0, 0, Math.sin(phase * 0.5) * 0.05 * moving)
    if (cape) cape.rotation.x = 0.15 + 0.6 * moving + Math.sin(phase * 2) * 0.08 * moving + Math.sin(t * 2) * 0.03
    if (swingT >= 0) { // sword slash: wind up, then a fast diagonal cut
      swingT += dt / 0.42
      const k = swingT
      const a = k < 0.3 ? THREE.MathUtils.lerp(0, -2.6, k / 0.3) : THREE.MathUtils.lerp(-2.6, 1.0, Math.min(1, (k - 0.3) / 0.35))
      arms[1].shoulder.rotation.set(a, 0, k < 0.3 ? 0.4 : 0.1)
      torso.rotation.y = k < 0.3 ? 0.35 * (k / 0.3) : 0.35 - Math.min(1, (k - 0.3) / 0.35) * 0.8
      if (swingT >= 1) swingT = -1
    }
    if (waveT >= 0) {
      waveT += dt / 1.4
      arms[0].shoulder.rotation.set(0, 0, -2.6 + Math.sin(waveT * 20) * 0.25)
      if (waveT >= 1) waveT = -1
    }
    const air = grounded ? 0 : THREE.MathUtils.clamp(vy / 8, -1, 1)
    body.scale.set(1 - air * 0.08, 1 + air * 0.12, 1 - air * 0.08)
    if (!grounded) { legs[0].rotation.x = -0.6; legs[1].rotation.x = 0.4 }
    blob.scale.setScalar(grounded ? 1 : 0.7)
  }
  return root
}

/** The hero: adventurer with a red cape and scarf, empty hands until the sword is pulled. */
export function hero() {
  const h = humanoid({
    skin: '#f2c9a0', hair: '#3b2416', tunic: '#2f5fb3', sleeve: '#28509a', pants: '#3a2c22', boots: '#5a3a22',
    belt: '#4a2e1b', cape: '#b8332e', scarf: '#d9a441', pauldron: '#aab3c5',
  })
  h.userData.handSlot = h.userData.parts.arms[1].hand
  return h
}

const VILLAGER_LOOKS = [
  { skin: '#f2c9a0', hair: '#c9772f', tunic: '#7a9a3a', pants: '#4a3a2a', boots: '#3a2a1a', belt: '#5a3a22', hat: 'straw', hatColor: '#e0c07a', apron: '#e8dcc0' },
  { skin: '#c68b5e', hair: '#1d1410', tunic: '#8c3b6e', pants: '#3a2c3a', boots: '#2a1f2a', belt: '#3a2030', hat: 'hood', hatColor: '#4f3c94', cape: '#4f3c94' },
  { skin: '#e9b48a', hair: '#e8e2d0', tunic: '#5b3fb0', pants: '#2f2650', boots: '#2a1f3a', belt: '#e8b65a', hat: 'wizard', hatColor: '#3a2a85', beard: '#efe9dc' },
  { skin: '#8d5a3b', hair: '#241812', tunic: '#b8642e', pants: '#3a2c22', boots: '#2a1f15', belt: '#2a1f15', hat: 'bandana', hatColor: '#c43d3d', apron: '#5a4a3a' },
  { skin: '#f5d2b0', hair: '#6b3a1e', tunic: '#2f8f7f', pants: '#2a3a3a', boots: '#2a2020', belt: '#5a3a22', scarf: '#f2a7c7' },
  { skin: '#d9a07a', hair: '#3a2a1a', tunic: '#6e6e7e', sleeve: '#555566', pants: '#333340', boots: '#222', belt: '#3a2a1a', pauldron: '#9aa3b5', cape: '#2f4f8a' },
]
/** A villager. variant picks one of the looks above (wraps around). */
export function villager({ variant = 0 } = {}) {
  return humanoid(VILLAGER_LOOKS[variant % VILLAGER_LOOKS.length])
}

/** Sword the hero carries (same look as the one in the stone). Points up the +Y axis from the grip. */
export function heroSword() {
  const s = new THREE.Group()
  const steel = mat('#d6dbe6', { metal: 0.8, rough: 0.25 })
  const bladeGeo = G.cyl(0.015, 0.2, 2.2, 4); bladeGeo.scale(1, 1, 0.3)
  part(bladeGeo, steel, { y: 1.35, ry: Math.PI / 4, cast: false }, s)
  part(G.box(0.05, 1.9, 0.04), glowMat('#5ee7ff', 3), { y: 1.4, z: 0.02, cast: false }, s)
  part(G.box(0.9, 0.12, 0.18), mat('#d9a441', { metal: 0.7, rough: 0.35 }), { y: 0.22, cast: false }, s)
  part(G.cyl(0.07, 0.08, 0.45, 6), mat('#3b2a5e'), { y: -0.02, cast: false }, s)
  part(G.octa(0.13), glowMat('#b26bff', 3), { y: -0.3, cast: false }, s)
  return s
}
