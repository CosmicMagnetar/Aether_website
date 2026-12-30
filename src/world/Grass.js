// ---------------------------------------------------------------------------
// Fantasy grass, the technique Bruno Simon and the Codrops "fluffiest grass"
// article use: ONE blade geometry drawn tens of thousands of times with
// InstancedBufferGeometry, all the animation done on the GPU:
//  - wind from layered sine "gusts" sliding across the island
//  - blades bend away from the player
//  - colour gradient root -> tip, darker roots fake ambient occlusion
//  - a few blades get glowing magic tips (they catch the bloom pass)
//  - per-blade hue variation and clumping so it reads as painted, not noisy
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import { grassDensity, groundHeight, islandEdgeRadius } from './terrainData.js'
import { config } from '../game/config.js'
import { ISLAND } from './layout.js'
import { mulberry32, fbm } from '../utils/noise.js'

const fogVert = THREE.ShaderChunk.fog_pars_vertex
const fogFrag = THREE.ShaderChunk.fog_pars_fragment

function bladeGeometry() {
  // 4 segments, tapering to a point; y is 0..1 (height fraction), x is -0.5..0.5
  const segs = 4
  const pos = [], idx = []
  for (let i = 0; i <= segs; i++) {
    const t = i / segs
    const w = (1 - t) * 0.5 + 0.02
    if (i === segs) { pos.push(0, 1, 0); break }
    pos.push(-w, t, 0, w, t, 0)
  }
  for (let i = 0; i < segs - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  const tip = segs * 2; idx.push(tip - 2, tip - 1, tip)
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  return g
}

export function createGrass(count, seed = 3) {
  const geometry = bladeGeometry()
  const rnd = mulberry32(seed)
  const offsets = new Float32Array(count * 3)
  const params = new Float32Array(count * 4) // angle, height, lean, random
  let n = 0, tries = 0
  while (n < count && tries < count * 8) {
    tries++
    // sample a disc uniformly
    const r = Math.sqrt(rnd()) * (ISLAND.radius + ISLAND.edgeNoise), a = rnd() * Math.PI * 2
    const x = Math.cos(a) * r, z = Math.sin(a) * r
    const d = grassDensity(x, z)
    if (d <= 0 || rnd() > d) continue
    if (r > islandEdgeRadius(x, z) - 1) continue
    offsets[n * 3] = x; offsets[n * 3 + 1] = groundHeight(x, z) - 0.03; offsets[n * 3 + 2] = z
    const clump = fbm(x * 0.25, z * 0.25, 2)
    params[n * 4] = rnd() * Math.PI * 2
    params[n * 4 + 1] = (0.55 + rnd() * 0.6) * (0.7 + clump * 0.7) * Math.min(1, d + 0.3)
    params[n * 4 + 2] = rnd()
    params[n * 4 + 3] = rnd()
    n++
  }
  geometry.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets.subarray(0, n * 3), 3))
  geometry.setAttribute('aParams', new THREE.InstancedBufferAttribute(params.subarray(0, n * 4), 4))
  geometry.instanceCount = n
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 100)

  const g = config.grass
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 },
    uPlayer: { value: new THREE.Vector3(0, -100, 0) },
    uHeight: { value: g.height }, uWidth: { value: g.width },
    uWind: { value: g.wind }, uWindSpeed: { value: g.windSpeed },
    uBase: { value: new THREE.Color(g.base) }, uMid: { value: new THREE.Color(g.mid) }, uTip: { value: new THREE.Color(g.tip) },
    uMagic: { value: new THREE.Color(g.magicTip) }, uMagicAmount: { value: g.magicAmount }, uMagicGlow: { value: g.magicGlow },
    uBend: { value: g.playerBend },
    uLightDir: { value: new THREE.Vector3(-0.4, 0.8, 0.3).normalize() },
  }])

  const material = new THREE.ShaderMaterial({
    uniforms, fog: true, side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime, uHeight, uWidth, uWind, uWindSpeed, uBend;
      uniform vec3 uPlayer;
      attribute vec3 aOffset;
      attribute vec4 aParams;
      varying float vH;
      varying float vRand;
      varying float vShade;
      ${fogVert}
      void main() {
        float h = position.y;
        float height = uHeight * aParams.y;
        float angle = aParams.x;
        // blade shape in its own plane, then rotated around Y
        vec3 p = vec3(position.x * uWidth * (0.8 + aParams.z * 0.5), h * height, 0.0);
        float c = cos(angle), s = sin(angle);
        p = vec3(p.x * c, p.y, p.x * s);
        // natural lean
        vec2 leanDir = vec2(cos(angle * 1.7), sin(angle * 1.7));
        float curve = h * h;
        p.xz += leanDir * curve * height * 0.35 * aParams.z;
        // wind: big slow gusts + small flutter
        vec2 w = aOffset.xz;
        float gust = sin(w.x * 0.06 + uTime * uWindSpeed) * 0.6 + sin(w.y * 0.05 + w.x * 0.03 + uTime * uWindSpeed * 0.7) * 0.4;
        float flutter = sin(uTime * 5.0 + aParams.w * 30.0 + w.x) * 0.15;
        float windAmt = (gust * 0.75 + 0.35 + flutter) * uWind;
        p.xz += normalize(vec2(1.0, 0.45)) * windAmt * curve * height;
        // bend away from the player
        vec2 away = w - uPlayer.xz;
        float d = length(away);
        float push = (1.0 - smoothstep(0.0, 1.9, d)) * uBend;
        p.xz += normalize(away + 0.0001) * push * curve * height * 1.1;
        p.y *= 1.0 - push * 0.55;
        vec4 world = vec4(aOffset + p, 1.0);
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        vH = h; vRand = aParams.w;
        vShade = 0.85 + gust * 0.12;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 uBase, uMid, uTip, uMagic;
      uniform float uMagicAmount, uMagicGlow;
      varying float vH;
      varying float vRand;
      varying float vShade;
      ${fogFrag}
      void main() {
        vec3 col = mix(uBase, uMid, smoothstep(0.0, 0.55, vH));
        col = mix(col, uTip, smoothstep(0.5, 1.0, vH));
        col *= 0.88 + vRand * 0.24;                       // per blade variation
        col *= mix(0.55, 1.0, smoothstep(0.0, 0.35, vH));  // fake root occlusion
        col *= vShade;                                    // gust highlight
        if (vRand > 1.0 - uMagicAmount) {                 // magic tips
          col = mix(col, uMagic * uMagicGlow, smoothstep(0.55, 1.0, vH));
        }
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.name = 'Grass'
  return {
    mesh,
    count: n,
    update(t, playerPos) {
      uniforms.uTime.value = t
      if (playerPos) uniforms.uPlayer.value.copy(playerPos)
    },
    applyConfig() {
      const g = config.grass
      uniforms.uHeight.value = g.height; uniforms.uWidth.value = g.width
      uniforms.uWind.value = g.wind; uniforms.uWindSpeed.value = g.windSpeed
      uniforms.uBase.value.set(g.base); uniforms.uMid.value.set(g.mid); uniforms.uTip.value.set(g.tip)
      uniforms.uMagic.value.set(g.magicTip); uniforms.uMagicAmount.value = g.magicAmount; uniforms.uMagicGlow.value = g.magicGlow
      uniforms.uBend.value = g.playerBend
    },
    dispose() { geometry.dispose(); material.dispose() },
  }
}
