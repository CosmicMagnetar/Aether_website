// Stand-in buildings: cottage, village hall, potion house, blacksmith, magic tower, well.
// Swap any of these for your own GLB in src/models/registry.js.
import * as THREE from 'three'
import { PALETTE as P, mat, glowMat, jitter, part, G, halo, optimize, rng } from './kit.js'

/** Generic half-timbered cottage. Returns a THREE.Group sitting on y = 0, door facing +z. */
export function cottage({ w = 4.2, d = 3.6, h = 2.6, roof = P.roofPurple, wall = P.plaster, seed = 1, chimney = true, floors = 1 } = {}) {
  const g = new THREE.Group()
  const r = rng(seed)
  // stone foundation
  part(jitter(G.box(w + 0.5, 0.6, d + 0.5), 0.12, seed), mat(P.stone), { y: 0.3 }, g)
  // walls
  const wallH = h * floors
  part(jitter(G.box(w, wallH, d), 0.05, seed + 1), mat(wall), { y: 0.6 + wallH / 2 }, g)
  // timber frame: corner posts + horizontal beams
  const wood = mat(P.woodDark)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) part(G.box(0.22, wallH + 0.1, 0.22), wood, { x: sx * w / 2, y: 0.6 + wallH / 2, z: sz * d / 2 }, g)
  for (let f = 0; f <= floors; f++) {
    const y = 0.6 + f * h
    part(G.box(w + 0.1, 0.18, 0.18), wood, { y, z: d / 2 + 0.02 }, g)
    part(G.box(w + 0.1, 0.18, 0.18), wood, { y, z: -d / 2 - 0.02 }, g)
    part(G.box(0.18, 0.18, d + 0.1), wood, { y, x: w / 2 + 0.02 }, g)
    part(G.box(0.18, 0.18, d + 0.1), wood, { y, x: -w / 2 - 0.02 }, g)
  }
  // diagonal braces on the front
  part(G.box(0.14, h * 0.95, 0.12), wood, { x: -w / 4 - 0.3, y: 0.6 + h / 2, z: d / 2 + 0.05, rz: 0.55 }, g)
  part(G.box(0.14, h * 0.95, 0.12), wood, { x: w / 4 + 0.3, y: 0.6 + h / 2, z: d / 2 + 0.05, rz: -0.55 }, g)
  // door
  part(G.box(0.95, 1.6, 0.12), mat(P.wood), { y: 1.4, z: d / 2 + 0.08 }, g)
  part(G.box(1.2, 0.18, 0.2), wood, { y: 2.25, z: d / 2 + 0.1 }, g)
  part(G.box(1.6, 0.25, 0.9), mat(P.stoneLight), { y: 0.45, z: d / 2 + 0.6 }, g) // step
  // glowing windows (these make the village feel alive at night)
  const win = glowMat(P.glowWarm, 2.4)
  const frame = mat(P.woodDark)
  const windows = []
  for (let f = 0; f < floors; f++) {
    const y = 0.6 + f * h + h * 0.55
    for (const sx of [-1, 1]) windows.push([sx * w * 0.3, y, d / 2 + 0.06, 0])
    windows.push([w / 2 + 0.06, y, 0, Math.PI / 2])
    windows.push([-w / 2 - 0.06, y, (r() - 0.5) * d * 0.4, Math.PI / 2])
  }
  for (const [x, y, z, ry] of windows) {
    if (Math.abs(x) < 0.9 && Math.abs(z) > 0.1 && y < 2.5) continue // don't cover the door
    part(G.box(0.62, 0.72, 0.06), win, { x, y, z, ry, cast: false }, g)
    part(G.box(0.8, 0.12, 0.1), frame, { x, y: y - 0.42, z, ry }, g)
    part(G.box(0.08, 0.72, 0.09), frame, { x, y, z, ry }, g)
  }
  // roof: gable with overhang, slightly crooked
  const roofH = h * 0.95
  // gable end faces the front (+z), ridge runs front to back
  part(jitter(G.gable(w + 1.1, d + 1.0, roofH), 0.12, seed + 2), mat(roof), { y: 0.6 + wallH - 0.05, rz: (r() - 0.5) * 0.04 }, g)
  // ridge beam
  part(G.box(0.22, 0.22, d + 1.2), wood, { y: 0.6 + wallH + roofH - 0.1 }, g)
  if (chimney) {
    const cx = w * 0.28 * (r() > 0.5 ? 1 : -1)
    part(jitter(G.box(0.7, roofH + 1.1, 0.7), 0.06, seed + 3), mat(P.stoneDark), { x: cx, y: 0.6 + wallH + (roofH + 1.1) / 2 - 0.2, z: -d * 0.2 }, g)
    g.userData.chimneyTop = new THREE.Vector3(cx, 0.6 + wallH + roofH + 0.95, -d * 0.2)
  }
  // lantern by the door
  part(G.box(0.25, 0.32, 0.25), glowMat(P.glowWarm, 3), { x: 0.85, y: 2.0, z: d / 2 + 0.25, cast: false }, g)
  const lh = halo(P.glowWarm, 1.8, 0.45); lh.position.set(0.85, 2.0, d / 2 + 0.35); g.add(lh)
  g.userData.size = { w, d, h: 0.6 + wallH + roofH }
  return g
}

/** Puffing smoke made of a few low-poly balls. Animated in update(). */
export function smoke(at, color = '#9b95b5') {
  const s = new THREE.Group()
  s.userData.dynamic = true
  s.position.copy(at)
  const m = new THREE.MeshStandardMaterial({ color, flatShading: true, transparent: true, opacity: 0.55, roughness: 1 })
  const puffs = []
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(G.ico(0.35, 0), m)
    p.userData.offset = i / 5
    s.add(p); puffs.push(p)
  }
  s.userData.update = (t) => {
    for (const p of puffs) {
      const k = (t * 0.25 + p.userData.offset) % 1
      p.position.set(Math.sin(k * 6 + p.userData.offset * 10) * 0.3, k * 3.2, k * 0.6)
      p.scale.setScalar(0.4 + k * 1.3)
      p.rotation.set(k * 3, k * 2, 0)
    }
    m.opacity = 0.5
  }
  return s
}

export function house(opts = {}) {
  const seed = opts.seed ?? Math.floor(Math.random() * 1000)
  const roofs = [P.roofPurple, P.roofBlue, P.roofPurpleLight]
  const g = optimize(cottage({ seed, roof: roofs[seed % roofs.length], w: 3.8, d: 3.4, h: 2.4 }))
  if (g.userData.chimneyTop) g.add(smoke(g.userData.chimneyTop))
  return g
}

/** Village hall: two-storey cottage with a spire tower, like the map. Sponsors live here. */
export function villageHall() {
  const g = cottage({ w: 5.4, d: 4.4, h: 2.5, floors: 2, roof: P.roofPurple, seed: 11, chimney: false })
  // side tower with spire
  const t = new THREE.Group()
  t.position.set(-3.3, 0, -0.6)
  part(jitter(G.cyl(1.3, 1.5, 7.2, 8), 0.08, 12), mat(P.stone), { y: 3.6 }, t)
  part(G.cyl(1.55, 1.55, 0.3, 8), mat(P.woodDark), { y: 7.3 }, t)
  part(jitter(G.cone(1.8, 4.2, 8), 0.1, 13), mat(P.roofPurpleLight), { y: 9.5 }, t)
  part(G.octa(0.35), glowMat(P.glowPurple, 3), { y: 11.9, sy: 1.6, cast: false }, t)
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    part(G.box(0.5, 0.8, 0.1), glowMat(P.glowWarm, 2.4), { x: Math.sin(a) * 1.3, y: 5.6, z: Math.cos(a) * 1.3, ry: a, cast: false }, t)
  }
  g.add(t)
  // sponsor banners on the front
  for (const sx of [-1, 1]) {
    part(G.box(0.08, 2.6, 0.08), mat(P.woodDark), { x: sx * 3.2, y: 1.6, z: 2.9 }, g)
    part(G.box(0.8, 1.6, 0.05), mat(P.cloth), { x: sx * 3.2 + sx * 0.4, y: 2.2, z: 2.9 }, g)
    part(G.box(0.3, 0.3, 0.06), glowMat(P.gold, 1.6), { x: sx * 3.2 + sx * 0.4, y: 2.4, z: 2.94, rz: Math.PI / 4, cast: false }, g)
  }
  return optimize(g)
}

/** Potion house: purple roof, a big bubbling flask and green smoke. Events. */
export function potionHouse() {
  const g = cottage({ w: 4.4, d: 3.8, h: 2.7, roof: P.roofPurpleLight, wall: '#bfa88a', seed: 21 })
  optimize(g)
  if (g.userData.chimneyTop) g.add(smoke(g.userData.chimneyTop, '#9cffc9'))
  // flask
  const flask = new THREE.Group()
  flask.position.set(2.9, 0, 2.2)
  flask.userData.dynamic = true
  part(G.cyl(0.9, 1.1, 0.5, 8), mat(P.stoneDark), { y: 0.25 }, flask)
  const glass = new THREE.Mesh(G.sphere(1.05, 10, 8), new THREE.MeshStandardMaterial({ color: '#c9a6ff', transparent: true, opacity: 0.35, roughness: 0.1, flatShading: true }))
  glass.position.y = 1.5; flask.add(glass)
  const liquid = part(G.sphere(0.85, 10, 6), glowMat(P.glowPurple, 2.2), { y: 1.35, sy: 0.8, cast: false }, flask)
  part(G.cyl(0.32, 0.4, 0.7, 8), new THREE.MeshStandardMaterial({ color: '#c9a6ff', transparent: true, opacity: 0.4 }), { y: 2.7 }, flask)
  part(G.cyl(0.38, 0.38, 0.25, 8), mat(P.wood), { y: 3.1 }, flask)
  const fh = halo(P.glowPurple, 4, 0.5); fh.position.y = 1.5; flask.add(fh)
  const bubbles = []
  for (let i = 0; i < 6; i++) { const b = part(G.ico(0.09, 0), glowMat('#e9d5ff', 2), { cast: false }, flask); b.userData.o = i / 6; bubbles.push(b) }
  flask.userData.update = (t) => {
    liquid.scale.y = 0.8 + Math.sin(t * 2) * 0.04
    for (const b of bubbles) { const k = (t * 0.5 + b.userData.o) % 1; b.position.set(Math.sin(b.userData.o * 20) * 0.4, 1.0 + k * 1.1, Math.cos(b.userData.o * 20) * 0.4) }
  }
  g.add(flask)
  // small crates and bottles
  part(jitter(G.box(0.8, 0.8, 0.8), 0.05, 22), mat(P.woodLight), { x: -2.7, y: 0.4, z: 2.4, ry: 0.3 }, g)
  part(G.cyl(0.15, 0.2, 0.5, 6), glowMat(P.glowGreen, 2), { x: -2.6, y: 1.05, z: 2.3, cast: false }, g)
  part(G.cyl(0.15, 0.2, 0.45, 6), glowMat(P.glowBlue, 2), { x: -2.9, y: 1.03, z: 2.6, cast: false }, g)
  return g
}

/** Blacksmith: blue roof, open forge with glowing coals, anvil, weapon rack. Achievements. */
export function blacksmith() {
  const g = cottage({ w: 4.6, d: 4, h: 2.7, roof: P.roofBlue, seed: 31 })
  // forge on the side
  const forge = new THREE.Group()
  forge.position.set(3.4, 0, 0.6)
  part(jitter(G.box(1.8, 1.2, 1.6), 0.08, 32), mat(P.stoneDark), { y: 0.6 }, forge)
  part(G.box(1.3, 0.2, 1.1), glowMat(P.glowOrange, 3.2), { y: 1.22, cast: false }, forge)
  part(jitter(G.box(1.2, 3.6, 1.2), 0.08, 33), mat(P.stone), { y: 2.6, z: -0.5 }, forge)
  part(G.box(2.2, 0.15, 2), mat(P.woodDark), { y: 3.1, z: 0.2 }, forge)
  for (const [x, z] of [[-1, 1], [1, 1]]) part(G.box(0.15, 3.1, 0.15), mat(P.woodDark), { x, y: 1.55, z }, forge)
  g.add(forge)
  // anvil
  part(G.box(0.5, 0.6, 0.5), mat(P.wood), { x: 2.2, y: 0.3, z: 3 }, g)
  part(G.box(0.9, 0.3, 0.4), mat(P.iron, { metal: 0.6, rough: 0.4 }), { x: 2.2, y: 0.75, z: 3 }, g)
  // weapon rack
  part(G.box(1.8, 0.12, 0.12), mat(P.woodDark), { x: -2.6, y: 1.6, z: 2.6 }, g)
  for (let i = 0; i < 4; i++) {
    part(G.box(0.08, 1.8, 0.2), mat('#c9ced8', { metal: 0.7, rough: 0.35 }), { x: -3.3 + i * 0.45, y: 1.1, z: 2.75, rz: (i - 1.5) * 0.06 }, g)
    part(G.box(0.4, 0.08, 0.12), mat(P.gold, { metal: 0.6, rough: 0.4 }), { x: -3.3 + i * 0.45, y: 0.45, z: 2.75 }, g)
  }
  optimize(g)
  const fh = halo(P.glowOrange, 4, 0.55); fh.position.set(3.4, 1.6, 0.8); g.add(fh)
  if (g.userData.chimneyTop) g.add(smoke(g.userData.chimneyTop, '#7d7a8c'))
  // flickering embers
  const embers = []
  const emberMat = glowMat('#ffd27a', 3)
  for (let i = 0; i < 8; i++) { const e = part(G.octa(0.05), emberMat, { cast: false }, g); e.userData.o = i / 8; e.userData.dynamic = true; embers.push(e) }
  g.userData.update = (t) => {
    fh.material.opacity = 0.45 + Math.sin(t * 13) * 0.05 + Math.sin(t * 7.3) * 0.05
    for (const e of embers) { const k = (t * 0.6 + e.userData.o) % 1; e.position.set(3.4 + Math.sin(e.userData.o * 30 + t) * 0.5, 1.3 + k * 2.4, 0.6 + Math.cos(e.userData.o * 30) * 0.4) }
  }
  return g
}

/** Magic tower: stacked stone with a balcony and a tall purple cone. History. */
export function magicTower() {
  const g = new THREE.Group()
  part(jitter(G.cyl(2.3, 2.7, 1.0, 9), 0.12, 41), mat(P.stoneDark), { y: 0.5 }, g)
  part(jitter(G.cyl(1.9, 2.2, 4.6, 9), 0.1, 42), mat(P.stone), { y: 3.3 }, g)
  part(G.cyl(2.8, 2.8, 0.3, 12), mat(P.woodDark), { y: 5.7 }, g) // balcony
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; part(G.box(0.1, 0.7, 0.1), mat(P.wood), { x: Math.cos(a) * 2.7, y: 6.2, z: Math.sin(a) * 2.7 }, g) }
  part(G.torus(2.7, 0.06, 4, 24), mat(P.wood), { y: 6.55, rx: Math.PI / 2 }, g)
  part(jitter(G.cyl(1.5, 1.8, 3.6, 9), 0.1, 43), mat(P.stoneLight), { y: 7.6 }, g)
  part(G.cyl(2.1, 2.1, 0.3, 9), mat(P.woodDark), { y: 9.5 }, g)
  part(jitter(G.cone(2.3, 5.4, 9), 0.15, 44), mat(P.roofPurple), { y: 12.3, rz: 0.06 }, g)
  // door + windows
  part(G.box(1.1, 1.8, 0.2), mat(P.wood), { y: 1.9, z: 2.05 }, g)
  const win = glowMat('#9fd6ff', 2.4)
  for (const [y, a] of [[3.4, 0.9], [4.4, -1.6], [7.6, 0.2], [8.2, 2.4], [3.8, 2.8]]) {
    const rr = y > 6 ? 1.62 : 2.03
    part(G.box(0.5, 0.8, 0.12), win, { x: Math.sin(a) * rr, y, z: Math.cos(a) * rr, ry: a, cast: false }, g)
  }
  // book shelf + steps
  part(G.box(1.6, 0.3, 1.2), mat(P.stoneLight), { y: 0.95, z: 2.6 }, g)
  part(G.box(2, 0.3, 1.2), mat(P.stoneLight), { y: 0.5, z: 3.1 }, g)
  optimize(g)
  // floating crystal orbit
  const orbit = new THREE.Group()
  orbit.userData.dynamic = true
  orbit.position.y = 12
  for (let i = 0; i < 3; i++) {
    const c = part(G.octa(0.4), glowMat(i === 0 ? P.glowBlue : P.glowPurple, 2.6), { sy: 1.8, cast: false }, orbit)
    const a = (i / 3) * Math.PI * 2; c.position.set(Math.cos(a) * 3, Math.sin(a * 2) * 0.6, Math.sin(a) * 3)
  }
  const top = part(G.octa(0.5), glowMat(P.glowPurple, 3), { y: 15.4, sy: 1.6, cast: false }, g)
  top.userData.dynamic = true
  const th = halo(P.glowPurple, 5, 0.6); th.position.y = 15.4; g.add(th)
  g.add(orbit)
  g.userData.update = (t) => { orbit.rotation.y = t * 0.4; top.rotation.y = t; top.position.y = 15.4 + Math.sin(t * 1.5) * 0.2 }
  return g
}

export function well() {
  const g = new THREE.Group()
  part(jitter(G.cyl(1.1, 1.2, 1.0, 9), 0.1, 51), mat(P.stone), { y: 0.5 }, g)
  part(G.cyl(0.9, 0.9, 0.05, 9), glowMat('#3fb2ff', 1.4), { y: 0.9, cast: false }, g)
  for (const sx of [-1, 1]) part(G.box(0.18, 2.2, 0.18), mat(P.woodDark), { x: sx * 0.95, y: 1.6 }, g)
  part(G.box(2.1, 0.15, 0.15), mat(P.wood), { y: 2.3 }, g)
  const roof = part(jitter(G.gable(2.8, 2.2, 1.1), 0.06, 52), mat(P.roofBlue), { y: 2.6 }, g)
  roof.geometry.rotateY(Math.PI / 2)
  part(G.cyl(0.18, 0.18, 0.35, 6), mat(P.woodLight), { y: 1.75 }, g)
  return optimize(g)
}
