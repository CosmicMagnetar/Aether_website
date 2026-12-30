// Arched wooden bridge, spanning local X from -length/2 to +length/2.
import * as THREE from 'three'
import { PALETTE as P, mat, part, G, jitter, optimize, glowMat, halo } from './kit.js'

export function bridge({ length = 11.2, width = 3, rise = 0.9, base = 0.35 } = {}) {
  const g = new THREE.Group()
  const planks = 16
  const plankW = length / planks
  for (let i = 0; i < planks; i++) {
    const t = (i + 0.5) / planks
    const x = -length / 2 + t * length
    const y = base + Math.sin(t * Math.PI) * rise
    const slope = Math.cos(t * Math.PI) * Math.PI * rise / length
    part(jitter(G.box(plankW * 0.92, 0.16, width), 0.03, i + 1), mat(i % 2 ? P.woodLight : P.wood), { x, y: y - 0.08, rz: Math.atan(slope) }, g)
  }
  // rails and posts
  for (const sz of [-1, 1]) {
    for (let i = 0; i <= 6; i++) {
      const t = i / 6
      const x = -length / 2 + t * length
      const y = base + Math.sin(t * Math.PI) * rise
      part(G.box(0.18, 1.0, 0.18), mat(P.woodDark), { x, y: y + 0.4, z: sz * (width / 2 - 0.05) }, g)
      if (i < 6) {
        const t2 = (i + 1) / 6
        const x2 = -length / 2 + t2 * length, y2 = base + Math.sin(t2 * Math.PI) * rise
        const len = Math.hypot(x2 - x, y2 - y)
        part(G.box(len, 0.12, 0.12), mat(P.wood), { x: (x + x2) / 2, y: (y + y2) / 2 + 0.85, z: sz * (width / 2 - 0.05), rz: Math.atan2(y2 - y, x2 - x) }, g)
      }
    }
  }
  // stone abutments
  for (const sx of [-1, 1]) part(jitter(G.box(1.4, 1.4, width + 0.8), 0.12, 40 + sx), mat(P.stone), { x: sx * (length / 2 - 0.4), y: -0.3 }, g)
  optimize(g)
  // lanterns on the middle posts
  for (const sz of [-1, 1]) {
    part(G.box(0.22, 0.26, 0.22), glowMat(P.glowWarm, 3), { x: 0, y: base + rise + 1.05, z: sz * (width / 2 - 0.05), cast: false }, g)
    const h = halo(P.glowWarm, 2.2, 0.4); h.position.set(0, base + rise + 1.05, sz * (width / 2 - 0.05)); g.add(h)
  }
  return g
}
