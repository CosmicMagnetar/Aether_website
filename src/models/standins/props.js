// Physics props: crates, barrels, training dummies, balls, pumpkins and the rune shard.
// Each returns { object, shape } where shape tells the physics what collider to use.
import * as THREE from 'three'
import { PALETTE as P, mat, glowMat, part, G, jitter, optimize, halo } from './kit.js'

export function crate() {
  const g = new THREE.Group()
  part(jitter(G.box(1, 1, 1), 0.04, 301), mat(P.woodLight), {}, g)
  for (const [x, y, z, sx, sy, sz] of [[0, 0.46, 0.51, 1.02, 0.1, 0.04], [0, -0.46, 0.51, 1.02, 0.1, 0.04], [0, 0.46, -0.51, 1.02, 0.1, 0.04], [0, -0.46, -0.51, 1.02, 0.1, 0.04]]) part(G.box(sx, sy, sz), mat(P.woodDark), { x, y, z }, g)
  part(G.box(0.08, 1.3, 0.04), mat(P.woodDark), { z: 0.52, rz: 0.78 }, g)
  part(G.box(0.08, 1.3, 0.04), mat(P.woodDark), { z: -0.52, rz: -0.78 }, g)
  return { object: optimize(g), shape: { kind: 'box', size: [0.5, 0.5, 0.5] }, mass: 1, breakable: true, color: P.woodLight }
}

export function barrel() {
  const g = new THREE.Group()
  part(jitter(G.cyl(0.42, 0.42, 1.1, 10), 0.02, 311), mat(P.wood), {}, g)
  part(G.cyl(0.47, 0.47, 1.0, 10), mat(P.woodLight), { sy: 0.8 }, g)
  for (const y of [-0.4, 0.4]) part(G.torus(0.46, 0.04, 4, 12), mat(P.iron, { metal: 0.6, rough: 0.4 }), { y, rx: Math.PI / 2 }, g)
  return { object: optimize(g), shape: { kind: 'cylinder', half: 0.55, radius: 0.47 }, mass: 2, breakable: false }
}

export function dummy() {
  const g = new THREE.Group()
  part(G.cyl(0.08, 0.08, 1.4, 5), mat(P.woodDark), { y: -0.2 }, g)
  part(jitter(G.cyl(0.32, 0.36, 0.9, 7), 0.05, 321), mat('#d9b56a'), { y: 0.3 }, g)
  part(G.box(1.2, 0.15, 0.15), mat(P.woodDark), { y: 0.55 }, g)
  part(jitter(G.sphere(0.28, 7, 5), 0.04, 322), mat('#d9b56a'), { y: 1.0 }, g)
  part(G.cyl(0.33, 0.33, 0.12, 7), mat('#b8332e'), { y: 0.15 }, g)
  return { object: optimize(g), shape: { kind: 'cylinder', half: 0.8, radius: 0.38 }, mass: 3, breakable: false, wobbly: true }
}

export function ball() {
  const g = new THREE.Group()
  part(G.ico(0.55, 1), mat('#e8dcc0'), {}, g)
  for (let i = 0; i < 6; i++) part(G.octa(0.14), mat('#b8332e'), { x: Math.cos(i) * 0.5, y: Math.sin(i * 2) * 0.3, z: Math.sin(i) * 0.5 }, g)
  return { object: optimize(g), shape: { kind: 'ball', radius: 0.55 }, mass: 0.6, breakable: false }
}

export function pumpkin() {
  const g = new THREE.Group()
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; part(G.sphere(0.34, 7, 5), mat('#e0822f'), { x: Math.cos(a) * 0.14, z: Math.sin(a) * 0.14, sy: 0.8 }, g) }
  part(G.cyl(0.05, 0.07, 0.25, 5), mat('#4a6b2a'), { y: 0.33 }, g)
  return { object: optimize(g), shape: { kind: 'ball', radius: 0.42 }, mass: 0.8, breakable: true, color: '#e0822f' }
}

/** Collectible rune shard: floating, spinning crystal. */
export function shard() {
  const g = new THREE.Group()
  const c = part(G.octa(0.32), glowMat('#8fe9ff', 3), { sy: 1.8, cast: false }, g)
  part(G.torus(0.55, 0.03, 3, 24), glowMat('#b26bff', 2.4), { rx: Math.PI / 2, y: -0.4, cast: false }, g)
  g.add(halo('#8fe9ff', 2.6, 0.55))
  g.userData.update = (t) => { c.rotation.y = t * 2; g.position.y = g.userData.baseY + Math.sin(t * 2 + g.position.x) * 0.2 }
  return g
}
