// Stand-in hero pieces: World Tree, Sword of Legends, Ancient Stones, Portal, banners, cherry tree.
import * as THREE from 'three'
import { PALETTE as P, mat, glowMat, jitter, part, G, halo, optimize, rng } from './kit.js'

/** Leafy low-poly blob made of a few jittered icosahedrons */
function foliage(parent, { x, y, z, size, colors, seed }) {
  const r = rng(seed)
  const n = 4 + Math.floor(r() * 3)
  for (let i = 0; i < n; i++) {
    const s = size * (0.55 + r() * 0.5)
    const a = r() * Math.PI * 2
    const d = size * 0.55 * r()
    part(jitter(G.ico(s, 1), s * 0.18, seed + i), mat(colors[i % colors.length], { rough: 0.95 }),
      { x: x + Math.cos(a) * d, y: y + (r() - 0.3) * size * 0.5, z: z + Math.sin(a) * d, sy: 0.72 }, parent)
  }
}

/** World Tree (members): twisted trunk, roots, huge crown, glowing runes and a crystal crown. */
export function worldTree() {
  const g = new THREE.Group()
  const bark = mat('#5a3a26'), barkDark = mat('#43291a')
  // stone ring at the base
  part(jitter(G.cyl(4.6, 5.0, 0.5, 14), 0.15, 61), mat(P.stoneDark), { y: 0.1 }, g)
  // roots
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3
    const root = part(jitter(G.cone(0.8, 4.4, 5), 0.15, 62 + i), barkDark, { x: Math.cos(a) * 2.0, y: 0.9, z: Math.sin(a) * 2.0 }, g)
    root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), -0.45, Math.sin(a)).normalize())
  }
  // trunk: three twisted stacked segments
  const trunkGeo = jitter(G.cyl(1.25, 2.1, 6.5, 8, 4), 0.25, 70)
  const pos = trunkGeo.attributes.position
  for (let i = 0; i < pos.count; i++) { // twist
    const y = pos.getY(i), a = y * 0.18
    const x = pos.getX(i), z = pos.getZ(i)
    pos.setXYZ(i, x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a))
  }
  trunkGeo.computeVertexNormals()
  part(trunkGeo, bark, { y: 3.4 }, g)
  // branches
  const branches = [[0.4, 1.2, 9.2, 0.9], [2.4, 1.1, 8.8, 0.8], [4.3, 1.0, 9.0, 0.75], [5.6, 1.1, 8.5, 0.7]]
  const tips = []
  for (const [a, tilt, len] of branches) {
    const b = part(jitter(G.cyl(0.35, 0.8, len * 0.55, 6), 0.1, 80), bark, {}, g)
    const dir = new THREE.Vector3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt))
    b.position.set(dir.x * len * 0.27, 6.2 + dir.y * len * 0.27, dir.z * len * 0.27)
    b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
    tips.push(new THREE.Vector3(dir.x * len * 0.55, 6.2 + dir.y * len * 0.55, dir.z * len * 0.55))
  }
  // crown
  const leaves = [P.leaf, P.leafLight, P.leafDark, '#4f9135']
  foliage(g, { x: 0, y: 11.2, z: 0, size: 4.4, colors: leaves, seed: 90 })
  tips.forEach((t, i) => foliage(g, { x: t.x, y: t.y + 0.9, z: t.z, size: 3.2, colors: leaves, seed: 100 + i * 10 }))
  // runes on the trunk
  const rune = glowMat(P.glowCyan, 2.8)
  for (const [y, a] of [[2.2, 0.1], [3.6, 0.5], [5.1, -0.2], [3.0, -0.9], [6.2, 0.9]]) {
    const r = 1.95 - (y / 6.5) * 0.75
    part(G.octa(0.28), rune, { x: Math.sin(a) * r, y, z: Math.cos(a) * r, sx: 0.5, sy: 1.4, sz: 0.25, ry: a, cast: false }, g)
  }
  optimize(g)

  // crystal crown (animated)
  const crown = new THREE.Group()
  crown.userData.dynamic = true
  crown.position.y = 16.2
  part(G.octa(1.0), glowMat(P.glowPurple, 3), { sy: 1.9, cast: false }, crown)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    part(G.octa(0.35), glowMat(i % 2 ? P.glowPurple : '#d9b8ff', 2.6), { x: Math.cos(a) * 1.6, y: -0.6, z: Math.sin(a) * 1.6, sy: 2, rz: Math.cos(a) * 0.3, rx: Math.sin(a) * 0.3, cast: false }, crown)
  }
  const ring = part(G.torus(2.4, 0.06, 4, 48), glowMat(P.glowPurple, 2.2), { rx: Math.PI / 2, y: -0.4, cast: false }, crown)
  crown.add(halo(P.glowPurple, 9, 0.55))
  g.add(crown)
  // hanging crystals
  const hanging = []
  for (let i = 0; i < 6; i++) {
    const a = i * 1.1 + 0.4, d = 4 + (i % 3)
    const c = part(G.octa(0.28), glowMat(i % 2 ? P.glowBlue : P.glowCyan, 2.6), { x: Math.cos(a) * d, y: 8.2 - (i % 3) * 0.5, z: Math.sin(a) * d, sy: 1.8, cast: false }, g)
    c.userData.dynamic = true; c.userData.baseY = c.position.y; hanging.push(c)
  }
  const glow = halo(P.glowCyan, 6, 0.25); glow.position.y = 4; g.add(glow)
  // fireflies around the crown
  const flies = new THREE.Group(); flies.userData.dynamic = true
  const flyMat = glowMat('#d8ff8a', 3)
  for (let i = 0; i < 14; i++) { const f = part(G.octa(0.07), flyMat, { cast: false }, flies); f.userData.o = i }
  g.add(flies)
  g.userData.update = (t) => {
    crown.rotation.y = t * 0.3
    crown.position.y = 16.2 + Math.sin(t * 0.8) * 0.3
    ring.rotation.z = -t * 0.6
    hanging.forEach((c, i) => { c.position.y = c.userData.baseY + Math.sin(t * 1.2 + i) * 0.15; c.rotation.y = t })
    flies.children.forEach((f) => { const o = f.userData.o; f.position.set(Math.cos(t * 0.3 + o) * (5 + Math.sin(o) * 2), 7 + Math.sin(t * 0.7 + o * 2) * 3, Math.sin(t * 0.25 + o * 1.7) * (5 + Math.cos(o) * 2)) })
  }
  return g
}

/** Sword of Legends: blade in a stone on an octagonal plaza. userData.pull() lifts it out. */
export function sword() {
  const g = new THREE.Group()
  part(jitter(G.cyl(2.6, 2.9, 0.4, 8), 0.06, 111), mat(P.stoneLight), { y: 0.2 }, g)
  part(jitter(G.cyl(1.8, 2.1, 0.45, 8), 0.06, 112), mat(P.stone), { y: 0.62 }, g)
  part(jitter(G.dodeca(1.1), 0.25, 113), mat(P.stoneDark), { y: 1.3, sy: 0.75 }, g) // the stone
  // rune circle on the plaza floor
  part(G.torus(3.6, 0.07, 3, 40), glowMat(P.glowBlue, 2), { y: 0.06, rx: Math.PI / 2, cast: false }, g)
  part(G.torus(4.3, 0.05, 3, 48), glowMat(P.glowPurple, 1.8), { y: 0.06, rx: Math.PI / 2, cast: false }, g)
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; part(G.box(0.3, 0.04, 0.5), glowMat(P.glowBlue, 2.2), { x: Math.cos(a) * 3.95, y: 0.07, z: Math.sin(a) * 3.95, ry: -a, cast: false }, g) }
  optimize(g)
  // the sword, stuck in the stone
  const s = new THREE.Group(); s.userData.dynamic = true
  s.position.y = 1.05
  const steel = mat('#d6dbe6', { metal: 0.8, rough: 0.25 })
  const bladeGeo = G.cyl(0.02, 0.28, 3.6, 4); bladeGeo.scale(1, 1, 0.3)
  part(bladeGeo, steel, { y: 1.6, ry: Math.PI / 4 }, s)
  part(G.box(0.08, 3.2, 0.06), glowMat(P.glowCyan, 3), { y: 1.75, z: 0.02, cast: false }, s)
  part(G.box(1.5, 0.2, 0.28), mat(P.gold, { metal: 0.7, rough: 0.35 }), { y: 3.45 }, s)
  part(G.cyl(0.11, 0.13, 0.9, 6), mat('#3b2a5e'), { y: 4.0 }, s)
  part(G.octa(0.22), glowMat(P.glowPurple, 3), { y: 4.6, cast: false }, s)
  const sh = halo(P.glowCyan, 5, 0.5); sh.position.y = 2.4; s.add(sh)
  g.add(s)
  const flash = halo('#bff3ff', 1, 0); flash.position.y = 3; g.add(flash)
  const motes = new THREE.Group(); motes.userData.dynamic = true
  for (let i = 0; i < 10; i++) { const m = part(G.octa(0.06), glowMat('#bff3ff', 3), { cast: false }, motes); m.userData.o = i }
  g.add(motes)
  let pullT = -1, onPulled = null
  g.userData.inStone = true
  /** Animate the sword rising out of the stone; calls done() at the top. */
  g.userData.pull = (done) => { if (!g.userData.inStone || pullT >= 0) return; pullT = 0; onPulled = done }
  /** Put a sword back (used when the hero drops it). */
  g.userData.reset = () => { g.userData.inStone = true; s.visible = true; s.position.y = 1.05; s.rotation.y = 0; pullT = -1 }
  g.userData.update = (t, dt = 0.016) => {
    if (pullT >= 0) {
      pullT += dt / 1.6
      const k = Math.min(1, pullT)
      s.position.y = 1.05 + (k < 0.35 ? Math.sin(k * 60) * 0.03 : (k - 0.35) * 6)
      s.rotation.y = Math.max(0, k - 0.35) * 14
      flash.material.opacity = k > 0.6 ? (1 - k) * 2.5 : 0
      flash.scale.setScalar(2 + k * 16)
      if (pullT >= 1) { pullT = -1; g.userData.inStone = false; s.visible = false; flash.material.opacity = 0; onPulled?.() }
    } else if (g.userData.inStone) {
      s.position.y = 1.05 + Math.sin(t * 1.4) * 0.03
    }
    motes.visible = g.userData.inStone
    motes.children.forEach((m) => { const o = m.userData.o, k = (t * 0.25 + o / 10) % 1; m.position.set(Math.cos(o * 2.4 + t) * (1.2 + k), 1.4 + k * 4, Math.sin(o * 2.4 + t) * (1.2 + k)) })
  }
  return g
}

/** Ancient Stones (projects): standing stones with coloured runes around a crystal altar. */
export function runeCircle() {
  const g = new THREE.Group()
  const colors = [P.glowBlue, P.glowPurple, P.glowGreen, P.glowOrange, P.glowCyan, P.glowPurple]
  part(jitter(G.cyl(5.6, 6, 0.3, 12), 0.1, 121), mat(P.stoneDark), { y: 0.1 }, g)
  part(G.torus(4.4, 0.05, 3, 40), glowMat(P.glowBlue, 1.6), { y: 0.3, rx: Math.PI / 2, cast: false }, g)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const h = 3 + (i % 3) * 0.8
    const x = Math.cos(a) * 4.6, z = Math.sin(a) * 4.6
    part(jitter(G.box(1.3, h, 0.8), 0.22, 122 + i), mat(i % 2 ? P.stone : '#6b6f7e'), { x, y: h / 2, z, ry: -a + Math.PI / 2, rz: (i % 2 - 0.5) * 0.08 }, g)
    // rune glyph: two crossed bars and a diamond
    const ry = -a + Math.PI / 2
    const fx = x - Math.cos(a) * 0.42, fz = z - Math.sin(a) * 0.42
    part(G.box(0.12, 1.0, 0.05), glowMat(colors[i], 2.8), { x: fx, y: h * 0.55, z: fz, ry, cast: false }, g)
    part(G.octa(0.22), glowMat(colors[i], 2.8), { x: fx, y: h * 0.55 + 0.75, z: fz, ry, sz: 0.3, cast: false }, g)
    // glowing line on the floor to the center
    const line = part(G.box(0.08, 0.03, 4.2), glowMat(P.glowBlue, 1.5), { x: x / 2, y: 0.28, z: z / 2, cast: false }, g)
    line.lookAt(0, 0.28, 0)
  }
  part(jitter(G.cyl(0.9, 1.2, 1.0, 7), 0.08, 130), mat(P.stoneLight), { y: 0.8 }, g)
  optimize(g)
  const c = part(G.octa(0.6), glowMat(P.glowPurple, 3), { y: 2.6, sy: 1.8, cast: false }, g)
  c.userData.dynamic = true
  const h = halo(P.glowPurple, 5, 0.6); h.position.y = 2.6; g.add(h)
  g.userData.update = (t) => { c.rotation.y = t * 0.8; c.position.y = 2.6 + Math.sin(t * 1.3) * 0.25 }
  return g
}

/** Animated swirl shader for the portal face */
function swirlMaterial(colorA, colorB) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uA: { value: new THREE.Color(colorA) }, uB: { value: new THREE.Color(colorB) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uA; uniform vec3 uB; varying vec2 vUv;
      void main(){
        vec2 p = vUv - 0.5; float r = length(p) * 2.0; float a = atan(p.y, p.x);
        float swirl = sin(a * 3.0 + r * 10.0 - uTime * 3.0) * 0.5 + 0.5;
        float rings = sin(r * 18.0 - uTime * 4.0) * 0.5 + 0.5;
        vec3 col = mix(uA, uB, swirl * 0.7 + rings * 0.3) * (1.6 + (1.0 - r) * 2.2);
        float alpha = smoothstep(1.0, 0.82, r) * (0.75 + swirl * 0.25);
        gl_FragColor = vec4(col, alpha);
      }`,
  })
}

/** Portal (contact): stone arch with a spinning purple vortex and rune pillars. */
export function portal() {
  const g = new THREE.Group()
  part(jitter(G.cyl(3.4, 3.8, 0.5, 10), 0.1, 141), mat(P.stoneDark), { y: 0.25 }, g)
  part(jitter(G.box(5, 0.4, 2.2), 0.08, 142), mat(P.stone), { y: 0.7 }, g)
  for (let i = 0; i < 3; i++) part(G.box(3 - i * 0.4, 0.25, 0.8), mat(P.stoneLight), { y: 0.12 + i * 0.25, z: 2.6 - i * 0.5 }, g)
  // arch made of chunky blocks along a half circle
  const n = 11
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI
    const x = Math.cos(a) * 2.4, y = 0.9 + Math.sin(a) * 3.2 + (i === 0 || i === n ? -0.4 : 0)
    part(jitter(G.box(0.9, 0.95, 1.0), 0.14, 150 + i), mat(i % 2 ? P.stone : '#6c7080'), { x, y: y + 0.9, rz: a - Math.PI / 2 }, g)
  }
  for (const sx of [-1, 1]) {
    part(jitter(G.box(0.9, 2.2, 1.0), 0.1, 170 + sx), mat(P.stone), { x: sx * 2.4, y: 1.9 }, g)
    // tall rune monoliths beside the gate
    part(jitter(G.box(0.9, 4.2, 0.7), 0.25, 180 + sx), mat('#5f6372'), { x: sx * 4.3, y: 2.1, z: 0.4, rz: sx * 0.06 }, g)
    for (let k = 0; k < 3; k++) part(G.box(0.35, 0.12, 0.05), glowMat(P.glowPurple, 2.8), { x: sx * 4.3, y: 1.6 + k * 0.8, z: 0.78, rz: k * 0.6, cast: false }, g)
  }
  // purple banners
  for (const sx of [-1, 1]) {
    part(G.box(0.1, 3.4, 0.1), mat(P.woodDark), { x: sx * 5.6, y: 1.7, z: 1.2 }, g)
    part(G.box(0.9, 1.9, 0.05), mat(P.cloth), { x: sx * 5.6, y: 2.4, z: 1.28 }, g)
  }
  optimize(g)
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(2.05, 40), swirlMaterial('#7b2cff', '#e3a6ff'))
  swirl.position.set(0, 3.55, 0); swirl.scale.y = 1.25; swirl.userData.dynamic = true
  g.add(swirl)
  const h = halo(P.glowPurple, 9, 0.5); h.position.set(0, 3.5, 0.5); g.add(h)
  g.userData.update = (t) => { swirl.material.uniforms.uTime.value = t }
  return g
}

export function banner() {
  const g = new THREE.Group()
  part(G.cyl(0.07, 0.09, 3.6, 5), mat(P.woodDark), { y: 1.8 }, g)
  part(G.octa(0.14), mat(P.gold, { metal: 0.6, rough: 0.4 }), { y: 3.7 }, g)
  part(G.box(1.0, 0.08, 0.08), mat(P.woodDark), { y: 3.35, z: 0.05 }, g)
  optimize(g)
  const clothGeo = new THREE.PlaneGeometry(0.85, 1.9, 1, 6)
  const cloth = part(clothGeo, mat(P.cloth, { side: THREE.DoubleSide }), { y: 2.35, z: 0.1 }, g)
  cloth.userData.dynamic = true
  const base = clothGeo.attributes.position.array.slice()
  const emblem = part(G.octa(0.16), glowMat(P.gold, 1.8), { y: 2.6, z: 0.16, sz: 0.3, cast: false }, g)
  emblem.userData.dynamic = true
  g.userData.update = (t) => {
    const p = clothGeo.attributes.position
    for (let i = 0; i < p.count; i++) { const y = base[i * 3 + 1]; const k = (0.95 - y) / 1.9; p.setZ(i, Math.sin(t * 2.2 + y * 2) * 0.12 * k) }
    p.needsUpdate = true
  }
  return g
}

export function cherryTree() {
  const g = new THREE.Group()
  part(jitter(G.cyl(0.25, 0.45, 3, 6), 0.08, 191), mat('#5a3a2a'), { y: 1.5, rz: 0.1 }, g)
  foliage(g, { x: 0.3, y: 3.6, z: 0, size: 2.0, colors: [P.cherry, '#f7c6dc', '#e48ab3'], seed: 192 })
  optimize(g)
  return g
}
