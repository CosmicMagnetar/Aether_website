// Village pieces: sponsor fountain, campfire lounge, signpost, bench.
import * as THREE from 'three'
import { PALETTE as P, mat, glowMat, part, G, jitter, optimize, halo } from './kit.js'

/** Fountain of Patrons (sponsors): two tiers of stone, glowing water, rising droplets. */
export function fountain() {
  const g = new THREE.Group()
  part(jitter(G.cyl(3.2, 3.4, 0.7, 12), 0.08, 201), mat(P.stone), { y: 0.35 }, g)
  part(G.cyl(2.85, 2.85, 0.1, 12), glowMat('#3aa6ff', 1.4), { y: 0.62, cast: false }, g)
  part(jitter(G.cyl(0.45, 0.6, 1.8, 8), 0.05, 202), mat(P.stoneLight), { y: 1.4 }, g)
  part(jitter(G.cyl(1.4, 1.1, 0.4, 10), 0.06, 203), mat(P.stone), { y: 2.3 }, g)
  part(G.cyl(1.25, 1.25, 0.08, 10), glowMat('#5ec8ff', 1.6), { y: 2.46, cast: false }, g)
  part(G.cyl(0.2, 0.28, 0.9, 6), mat(P.stoneLight), { y: 2.9 }, g)
  // gold sponsor plaques around the rim
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; part(G.box(0.7, 0.4, 0.08), mat(P.gold, { metal: 0.7, rough: 0.35 }), { x: Math.cos(a) * 3.38, y: 0.4, z: Math.sin(a) * 3.38, ry: -a + Math.PI / 2 }, g) }
  optimize(g)
  const top = part(G.octa(0.3), glowMat(P.glowCyan, 3), { y: 3.6, sy: 1.6, cast: false }, g); top.userData.dynamic = true
  const h = halo('#5ec8ff', 6, 0.45); h.position.y = 1.5; g.add(h)
  const drops = new THREE.Group(); drops.userData.dynamic = true
  const dropMat = glowMat('#bfe9ff', 2.2)
  for (let i = 0; i < 24; i++) { const d = part(G.octa(0.07), dropMat, { cast: false }, drops); d.userData.o = i / 24; d.userData.a = (i * 2.4) % (Math.PI * 2) }
  g.add(drops)
  g.userData.update = (t) => {
    top.rotation.y = t
    for (const d of drops.children) {
      const k = (t * 0.6 + d.userData.o) % 1
      const r = 0.2 + k * 1.3
      d.position.set(Math.cos(d.userData.a) * r, 3.3 + Math.sin(k * Math.PI) * 1.1 - k * 0.9, Math.sin(d.userData.a) * r)
    }
  }
  return g
}

/** Adventure lounge: campfire, logs, a tent and a banner. */
export function campfire() {
  const g = new THREE.Group()
  part(jitter(G.cyl(1.0, 1.1, 0.3, 8), 0.1, 211), mat(P.stoneDark), { y: 0.15 }, g)
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; part(G.cyl(0.1, 0.12, 1.2, 5), mat(P.woodDark), { x: Math.cos(a) * 0.3, y: 0.45, z: Math.sin(a) * 0.3, rz: Math.cos(a) * 0.6, rx: -Math.sin(a) * 0.6 }, g) }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; part(jitter(G.cyl(0.32, 0.32, 2.2, 6), 0.05, 212 + i), mat(P.wood), { x: Math.cos(a) * 3, y: 0.32, z: Math.sin(a) * 3, rx: Math.PI / 2, rz: a + Math.PI / 2 }, g) }
  // tent
  const tent = part(jitter(G.gable(3.4, 3, 2.2), 0.08, 220), mat(P.clothRed), { x: -3.8, z: -3, ry: 0.7 }, g)
  tent.material.side = THREE.DoubleSide
  part(G.cyl(0.06, 0.06, 2.6, 5), mat(P.woodDark), { x: -3.8, y: 1.2, z: -3 }, g)
  // notice board
  part(G.box(1.8, 1.2, 0.12), mat(P.woodLight), { x: 3.4, y: 1.6, z: -2.4, ry: -0.6 }, g)
  for (const sx of [-0.7, 0.7]) part(G.box(0.12, 2.2, 0.12), mat(P.woodDark), { x: 3.4 + sx * Math.cos(0.6), y: 1.1, z: -2.4 + sx * Math.sin(0.6), ry: -0.6 }, g)
  for (let i = 0; i < 3; i++) part(G.box(0.4, 0.5, 0.02), mat(i % 2 ? '#e8dcc0' : '#f2e6c9'), { x: 3.4 - 0.5 + i * 0.5, y: 1.6, z: -2.33 + (i - 1) * 0.0, ry: -0.6 }, g)
  optimize(g)
  const flames = new THREE.Group(); flames.userData.dynamic = true; flames.position.y = 0.5
  const fm = [glowMat('#ff7a2f', 3), glowMat('#ffb347', 3.2), glowMat('#ffe08a', 3.4)]
  for (let i = 0; i < 3; i++) part(G.cone(0.45 - i * 0.12, 1.2 - i * 0.25, 5), fm[i], { y: 0.5 - i * 0.05, cast: false }, flames)
  g.add(flames)
  const h = halo('#ff9a3d', 7, 0.55); h.position.y = 1; g.add(h)
  const sparks = []
  for (let i = 0; i < 10; i++) { const s = part(G.octa(0.05), glowMat('#ffd27a', 3), { cast: false }, g); s.userData.dynamic = true; s.userData.o = i / 10; sparks.push(s) }
  g.userData.update = (t) => {
    flames.children.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 9 + i) * 0.1, 1 + Math.sin(t * 13 + i * 2) * 0.2, 1 + Math.cos(t * 8 + i) * 0.1); f.rotation.y = t * (1 + i) })
    h.material.opacity = 0.5 + Math.sin(t * 11) * 0.05
    sparks.forEach((s) => { const k = (t * 0.5 + s.userData.o) % 1; s.position.set(Math.sin(s.userData.o * 40 + t) * 0.4 * k, 1 + k * 3, Math.cos(s.userData.o * 30) * 0.4 * k) })
  }
  return g
}

export function signpost() {
  const g = new THREE.Group()
  part(G.cyl(0.1, 0.12, 2.6, 6), mat(P.woodDark), { y: 1.3 }, g)
  part(G.box(1.6, 0.45, 0.1), mat(P.woodLight), { y: 2.1, x: 0.5, ry: 0.1 }, g)
  part(G.box(1.4, 0.4, 0.1), mat(P.wood), { y: 1.55, x: -0.4, ry: -0.3 }, g)
  part(G.box(0.3, 0.3, 0.12), glowMat(P.glowWarm, 2), { y: 2.1, x: 1.0, z: 0.06, cast: false }, g)
  // straw target
  part(G.cyl(0.6, 0.6, 0.2, 10), mat('#d9b56a'), { x: -2, y: 1.3, rx: Math.PI / 2 }, g)
  part(G.cyl(0.35, 0.35, 0.22, 10), mat('#b8332e'), { x: -2, y: 1.3, rx: Math.PI / 2 }, g)
  part(G.cyl(0.08, 0.08, 1.5, 5), mat(P.woodDark), { x: -2, y: 0.5, z: -0.2 }, g)
  return optimize(g)
}

export function bench() {
  const g = new THREE.Group()
  part(G.box(2.2, 0.14, 0.6), mat(P.woodLight), { y: 0.55 }, g)
  part(G.box(2.2, 0.5, 0.1), mat(P.wood), { y: 0.95, z: -0.28, rx: -0.15 }, g)
  for (const sx of [-0.9, 0.9]) part(G.box(0.12, 0.55, 0.5), mat(P.woodDark), { x: sx, y: 0.27 }, g)
  return optimize(g)
}
