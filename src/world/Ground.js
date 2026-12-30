// The island itself: a smooth top painted by a shader (each land's own soil, trodden
// paths, stone plaza, light pools, snow sparkle, lava cracks) and a rocky underside.
import * as THREE from 'three'
import { groundHeight, islandEdgeRadius, splatBytes, GRID, HALF } from './terrainData.js'
import { biomeTextures } from './biomes.js'
import { PLAZA, RIVER } from './layout.js'
import { shared } from './shared.js'
import { mulberry32 } from '../utils/noise.js'

const C = (hex) => new THREE.Color(hex)
const COL = { cliffA: C('#8a7a8c'), cliffB: C('#6f6a92'), cliffC: C('#565080'), cliffD: C('#3d3a6b'), moss: C('#5d7a4c') }

export const groundMaps = (() => {
  let maps = null
  return () => {
    if (maps) return maps
    const splat = new THREE.DataTexture(splatBytes(), GRID, GRID)
    splat.magFilter = splat.minFilter = THREE.LinearFilter
    splat.needsUpdate = true
    const [ground, path, tip] = biomeTextures(160, HALF)
    return (maps = { splat, ground, path, tip })
  }
})()

const NOISE = `
  float gHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float gNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), f.x), f.y); }
  // distance to the nearest and second nearest cell point, plus a random number for the cell
  vec3 gCells(vec2 p) { vec2 n = floor(p), f = fract(p); vec3 r = vec3(8.0, 8.0, 0.0);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j); vec2 o = vec2(gHash(n + g), gHash(n + g + 17.3)); vec2 d = g + o * 0.8 + 0.1 - f; float l = dot(d, d);
      if (l < r.x) { r.y = r.x; r.x = l; r.z = o.x; } else if (l < r.y) r.y = l; }
    return vec3(sqrt(r.x), sqrt(r.y), r.z); }`

function groundMaterial() {
  const m = new THREE.MeshLambertMaterial()
  m.onBeforeCompile = (s) => {
    const { splat, ground, path } = groundMaps()
    Object.assign(s.uniforms, { uSplat: { value: splat }, uGround: { value: ground }, uPath: { value: path }, uTime: shared.uTime, uGust: shared.uGust })
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vW;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvW = transformed;')
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `uniform sampler2D uSplat, uGround, uPath; uniform float uTime; uniform vec4 uGust; varying vec3 vW;\n${NOISE}\nvoid main() {`)
      .replace('#include <map_fragment>', `
        vec2 wp = vW.xz, st = wp / ${(HALF * 2).toFixed(1)} + 0.5;
        vec4 sp = texture2D(uSplat, st), gr = texture2D(uGround, st), pc = texture2D(uPath, st);
        gr.rgb *= gr.rgb; pc.rgb *= pc.rgb;
        float n1 = gNoise(wp * 0.5), n2 = gNoise(wp * 1.9 + 7.0), n3 = gNoise(wp * 6.5);
        vec3 col = gr.rgb * (0.74 + 0.3 * n1 + 0.16 * n2 + 0.1 * n3);
        float snow = gr.a, ember = pc.a;
        vec3 glow = vec3(0.0);

        // lava showing through cracks in the Emberforge
        if (ember > 0.05) {
          vec3 ck = gCells(wp * 0.42 + (n2 - 0.5) * 0.5);
          float crack = smoothstep(0.1, 0.0, (ck.y - ck.x) + 0.12 - ember * 0.1) * smoothstep(0.5, 0.85, ember) * smoothstep(0.42, 0.62, gNoise(wp * 0.11 + 3.0));
          glow += vec3(3.2, 0.75, 0.12) * crack * (0.65 + 0.35 * sin(uTime * 1.3 + ck.z * 20.0));
        }
        // trodden path: soft irregular edge, worn middle, little stones
        float pd = (0.5 - sp.r) * 8.0 + (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.55 + (n3 - 0.5) * 0.22;
        float onPath = smoothstep(0.22, -0.28, pd);
        vec3 dirt = pc.rgb * (0.78 + 0.26 * n2 + 0.18 * n3) * mix(0.86, 1.1, smoothstep(-0.1, -1.0, pd));
        vec3 pv = gCells(wp * 1.55);
        float stone = smoothstep(0.36, 0.3, pv.x + (n3 - 0.5) * 0.08) * step(0.52, pv.z);
        dirt = mix(dirt, mix(pc.rgb, vec3(0.62, 0.6, 0.66), 0.55) * (0.9 + pv.z * 0.35), stone * 0.75);
        dirt *= 1.0 - smoothstep(0.3, 0.42, pv.x) * smoothstep(0.5, 0.42, pv.x) * step(0.52, pv.z) * 0.22;
        col = mix(col * (1.0 - 0.22 * smoothstep(1.0, 0.1, pd)), dirt, onPath);

        // stone plaza around the sword
        vec2 pp = wp - vec2(${PLAZA.x.toFixed(2)}, ${PLAZA.z.toFixed(2)});
        float pr = length(pp), rim = ${PLAZA.radius.toFixed(2)} + (n2 - 0.5) * 0.5;
        if (pr < rim + 0.4) {
          float ring = floor(pr / 1.1), count = max(1.0, 5.0 + ring * 6.0);
          float ang = (atan(pp.y, pp.x) / 6.28318 + 0.5) * count + mod(ring, 2.0) * 0.5;
          float seg = floor(ang), fr = fract(pr / 1.1), fa = fract(ang);
          float w = 0.035 * count / max(pr, 0.6);
          float joint = min(smoothstep(0.0, 0.07, fr) * smoothstep(1.0, 0.93, fr), smoothstep(0.0, w, fa) * smoothstep(1.0, 1.0 - w, fa));
          vec3 tile = mix(vec3(0.34, 0.35, 0.46), vec3(0.56, 0.55, 0.64), gHash(vec2(ring, seg) + 3.7)) * (0.88 + 0.2 * n3);
          tile = mix(vec3(0.16, 0.2, 0.18), tile, joint);
          float rune = smoothstep(0.05, 0.02, abs(pr - 3.85)) + smoothstep(0.05, 0.02, abs(pr - 4.2)) + step(abs(pr - 4.02), 0.11) * step(0.55, gHash(floor(vec2(atan(pp.y, pp.x) * 12.0, 1.0)))) * 0.8;
          glow += vec3(0.25, 1.1, 1.5) * rune * smoothstep(rim, rim - 0.4, pr) * (0.55 + 0.45 * sin(uTime * 1.4 - atan(pp.y, pp.x) * 2.0));
          col = mix(col, tile, smoothstep(rim + 0.1, rim - 0.1, pr));
        }
        // river bed and wet banks
        float bank = abs(length(wp) - ${RIVER.center.toFixed(2)}) + (n1 - 0.5) * 0.8;
        vec3 sand = mix(vec3(0.62, 0.52, 0.42), vec3(0.45, 0.42, 0.45), n2);
        col = mix(col, sand, smoothstep(${(RIVER.halfWidth + 0.9).toFixed(2)}, ${(RIVER.halfWidth + 0.1).toFixed(2)}, bank));
        col = mix(col, vec3(0.1, 0.2, 0.3), smoothstep(-0.5, -1.4, vW.y));
        // snow sparkle, drifting cloud shadows, lantern light
        glow += snow * vec3(0.7, 0.85, 1.0) * step(0.985, gHash(floor(wp * 9.0))) * max(0.0, sin(uTime * 2.0 + gHash(floor(wp * 9.0) + 5.0) * 40.0)) * 0.9;
        col *= 0.78 + 0.3 * smoothstep(0.3, 0.62, gNoise(wp * 0.028 + uTime * vec2(0.02, 0.012)));
        glow += col * vec3(1.5, 0.92, 0.42) * sp.b * 1.35;
        // spell shockwaves light the ground as they pass
        float gd = abs(length(wp - uGust.xy) - uGust.z);
        glow += vec3(0.4, 0.9, 1.2) * smoothstep(0.7, 0.0, gd) * max(0.0, 1.0 - uGust.w);
        diffuseColor.rgb = col;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glow;')
  }
  return m
}

export function createIsland() {
  const group = new THREE.Group()
  group.name = 'Island'
  // --- top: a polar grid with shared vertices, so it shades smoothly
  const RINGS = 132, SEGS = 256
  const pos = [0, groundHeight(0, 0), 0], idx = [], verts = []
  for (let i = 1; i <= RINGS; i++) for (let j = 0; j < SEGS; j++) {
    const a = ((j + (i % 2) * 0.5) / SEGS) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a)
    const r = islandEdgeRadius(dx, dz) * Math.pow(i / RINGS, 0.86)
    pos.push(dx * r, groundHeight(dx * r, dz * r), dz * r)
  }
  const at = (i, j) => 1 + (i - 1) * SEGS + ((j + SEGS) % SEGS)
  for (let j = 0; j < SEGS; j++) idx.push(0, at(1, j + 1), at(1, j))
  for (let i = 1; i < RINGS; i++) for (let j = 0; j < SEGS; j++) {
    const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j), d = at(i + 1, j + 1)
    if (i % 2) idx.push(a, d, c, a, b, d); else idx.push(a, b, c, b, d, c)
  }
  const topGeo = new THREE.BufferGeometry()
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  topGeo.setIndex(idx)
  topGeo.computeVertexNormals()
  const top = new THREE.Mesh(topGeo, groundMaterial())
  top.receiveShadow = true
  top.name = 'IslandTop'
  group.add(top)
  verts.length = RINGS + 1
  verts[RINGS] = Array.from({ length: SEGS }, (_, j) => { const o = at(RINGS, j) * 3; return new THREE.Vector3(pos[o], pos[o + 1], pos[o + 2]) })
  const tmp = new THREE.Color()

  // --- underside: cliff band then a jagged cone down to a point
  const rim = verts[RINGS]
  const LAYERS = [
    { inset: 0.0, y: -0.2, color: COL.moss },
    { inset: 0.6, y: -2.6, color: COL.cliffA },
    { inset: 2.5, y: -6.5, color: COL.cliffB },
    { inset: 8, y: -12, color: COL.cliffA },
    { inset: 17, y: -19, color: COL.cliffC },
    { inset: 30, y: -27, color: COL.cliffD },
    { inset: 50, y: -38, color: COL.cliffD },
    { inset: 64, y: -48, color: COL.cliffD },
  ]
  const rnd = mulberry32(5)
  const layers = LAYERS.map((L, li) => rim.map((v, j) => {
    const len = Math.hypot(v.x, v.z)
    const k = Math.max(0.05, (len - L.inset) / len)
    const n = li === 0 ? 0 : (rnd() - 0.5) * (1.2 + li * 0.7)
    return new THREE.Vector3(v.x * k + n * 0.5, li === 0 ? v.y - 0.15 : L.y + n, v.z * k + n * 0.5)
  }))
  const upos = [], ucol = []
  const pushU = (a, b, c, color) => {
    tmp.copy(color).multiplyScalar(0.85 + rnd() * 0.3)
    for (const v of [a, c, b]) { upos.push(v.x, v.y, v.z); ucol.push(tmp.r, tmp.g, tmp.b) }
  }
  // connect rim to first layer, and layers together
  const rings = [rim, ...layers]
  for (let l = 0; l < rings.length - 1; l++) {
    const A = rings[l], B = rings[l + 1], color = LAYERS[Math.max(0, l - 1)].color
    for (let j = 0; j < SEGS; j++) {
      const j2 = (j + 1) % SEGS
      pushU(A[j], B[j], A[j2], color); pushU(A[j2], B[j], B[j2], color)
    }
  }
  const tip = new THREE.Vector3(0, -58, 0)
  const last = rings[rings.length - 1]
  for (let j = 0; j < SEGS; j++) pushU(last[j], tip, last[(j + 1) % SEGS], COL.cliffD)
  const underGeo = new THREE.BufferGeometry()
  underGeo.setAttribute('position', new THREE.Float32BufferAttribute(upos, 3))
  underGeo.setAttribute('color', new THREE.Float32BufferAttribute(ucol, 3))
  underGeo.computeVertexNormals()
  const under = new THREE.Mesh(underGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }))
  under.name = 'IslandUnderside'
  group.add(under)

  return { group, top }
}
