// ---------------------------------------------------------------------------
// Fantasy grass: one blade drawn many thousands of times, all motion on the GPU.
//  - wind from layered gusts sliding across the island
//  - blades bend away from the hero and from spell shockwaves
//  - colours are read from the same maps as the ground, so each land has its own
//  - a few blades get glowing magic tips that catch the bloom
// Blades are grouped in tiles; tiles off screen or lost in the fog are skipped.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import { grassDensity, groundHeight, HALF } from './terrainData.js'
import { groundMaps } from './Ground.js'
import { shared } from './shared.js'
import { config } from '../game/config.js'
import { ISLAND } from './layout.js'
import { mulberry32, fbm } from '../utils/noise.js'

const TILE = 16

function bladeGeometry() {
  const pos = [-0.52, 0, 0, 0.52, 0, 0, -0.4, 0.38, 0, 0.4, 0.38, 0, -0.22, 0.74, 0, 0.22, 0.74, 0, 0, 1, 0]
  return { position: new THREE.Float32BufferAttribute(pos, 3), index: new THREE.Uint16BufferAttribute([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6], 1) }
}

export function createGrass(count, seed = 3) {
  const blade = bladeGeometry()
  const rnd = mulberry32(seed)
  const tiles = new Map()
  const R = ISLAND.radius + ISLAND.edgeNoise
  for (let n = 0, tries = 0; n < count && tries < count * 5; tries++) {
    const x = (rnd() * 2 - 1) * R, z = (rnd() * 2 - 1) * R
    if (x * x + z * z > R * R) continue
    const d = grassDensity(x, z)
    if (d <= 0 || rnd() > d) continue
    const key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`
    let t = tiles.get(key)
    if (!t) tiles.set(key, (t = { offsets: [], params: [] }))
    t.offsets.push(x, groundHeight(x, z) - 0.03, z)
    t.params.push(rnd() * Math.PI * 2, (0.5 + rnd() * 0.6) * (0.6 + fbm(x * 0.2, z * 0.2, 2) * 0.85) * Math.min(1, d + 0.25), rnd(), rnd())
    n++
  }

  const maps = groundMaps()
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uHeight: { value: 1 }, uWidth: { value: 1 }, uWindSpeed: { value: 1 }, uMagicAmount: { value: 0 }, uMagicGlow: { value: 0 }, uBend: { value: 1 },
  }])
  Object.assign(uniforms, { uTime: shared.uTime, uWind: shared.uWind, uPlayer: shared.uHeroPos, uGust: shared.uGust, uGround: { value: maps.ground }, uTip: { value: maps.tip }, uSplat: { value: maps.splat }, uSun: { value: new THREE.Color() }, uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShade: { value: new THREE.Color() } })

  const material = new THREE.ShaderMaterial({
    uniforms, fog: true, side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime, uHeight, uWidth, uWind, uWindSpeed, uBend;
      uniform vec3 uPlayer; uniform vec4 uGust;
      uniform sampler2D uGround, uTip, uSplat; uniform highp sampler2DShadow uShadow; uniform mat4 uShadowM;
      attribute vec3 aOffset; attribute vec4 aParams;
      varying float vH, vRand, vShade, vLit; varying vec3 vBase, vTip; varying vec2 vXZ;
      #include <fog_pars_vertex>
      void main() {
        float h = position.y, height = uHeight * aParams.y, angle = aParams.x;
        vec3 p = vec3(position.x * uWidth * (0.8 + aParams.z * 0.5), h * height, 0.0);
        float c = cos(angle), s = sin(angle);
        p = vec3(p.x * c, p.y, p.x * s);
        float curve = h * h;
        p.xz += vec2(cos(angle * 1.7), sin(angle * 1.7)) * curve * height * 0.4 * aParams.z;
        vec2 w = aOffset.xz;
        float gust = sin(w.x * 0.06 + uTime * uWindSpeed) * 0.6 + sin(w.y * 0.05 + w.x * 0.03 + uTime * uWindSpeed * 0.7) * 0.4;
        float flutter = sin(uTime * 5.0 + aParams.w * 30.0 + w.x) * 0.15;
        p.xz += vec2(0.91, 0.41) * (gust * 0.75 + 0.35 + flutter) * uWind * curve * height;
        vec2 away = w - uPlayer.xz;
        float push = (1.0 - smoothstep(0.0, 1.7, length(away))) * uBend * (1.0 - smoothstep(0.3, 1.5, uPlayer.y - aOffset.y));
        p.xz += normalize(away + 0.0001) * push * curve * height * 1.1;
        p.y *= 1.0 - push * 0.55;
        vec2 ga = w - uGust.xy; float gd = length(ga);
        float wave = smoothstep(2.2, 0.0, abs(gd - uGust.z)) * max(0.0, 1.0 - uGust.w);
        p.xz += normalize(ga + 0.0001) * wave * curve * height * 1.4; p.y *= 1.0 - wave * 0.5;
        vec4 mvPosition = viewMatrix * vec4(aOffset + p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        vec2 st = w / ${(HALF * 2).toFixed(1)} + 0.5;
        vBase = texture2D(uGround, st).rgb; vBase *= vBase;
        vec4 tip = texture2D(uTip, st); vTip = tip.rgb * tip.rgb;
        float lamp = texture2D(uSplat, st).b;
        vH = h; vRand = aParams.w; vXZ = w; vShade = 0.9 + gust * 0.1 + wave * 0.6;
        vTip += vec3(1.0, 0.6, 0.25) * lamp * 0.5;
        vec4 sc = uShadowM * vec4(aOffset + vec3(0.0, 0.35, 0.0), 1.0); sc.z -= 0.001;
        vLit = 0.0;
        for (int i = 0; i < 4; i++) vLit += texture(uShadow, sc.xyz + vec3(float(i / 2) - 0.5, float(i % 2) - 0.5, 0.0) * 0.0016) * 0.25;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uMagicAmount, uMagicGlow, uTime; uniform vec3 uSun, uShade;
      varying float vH, vRand, vShade, vLit; varying vec3 vBase, vTip; varying vec2 vXZ;
      #include <fog_pars_fragment>
      void main() {
        vec3 col = mix(vBase * 0.62, vBase * 1.05, smoothstep(0.0, 0.5, vH));
        col = mix(col, vTip * 0.85, smoothstep(0.45, 1.0, vH) * 0.8);
        col *= (0.86 + vRand * 0.28) * vShade * (uShade + uSun * vLit);
        col *= 0.78 + 0.3 * smoothstep(0.3, 0.62, fogNoise(vXZ * 0.028 + uTime * vec2(0.02, 0.012)));
        if (vRand > 1.0 - uMagicAmount) col = mix(col, (vTip * 0.6 + 0.4) * uMagicGlow, smoothstep(0.6, 1.0, vH));
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }`,
  })

  const group = new THREE.Group()
  group.name = 'Grass'
  const list = []
  let total = 0
  for (const t of tiles.values()) {
    const geo = new THREE.InstancedBufferGeometry()
    geo.setAttribute('position', blade.position); geo.setIndex(blade.index)
    geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(new Float32Array(t.offsets), 3))
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(new Float32Array(t.params), 4))
    geo.instanceCount = t.params.length / 4
    total += geo.instanceCount
    const box = new THREE.Box3().setFromArray(t.offsets)
    box.expandByScalar(1)
    geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere())
    const mesh = new THREE.Mesh(geo, material)
    mesh.userData.full = geo.instanceCount
    group.add(mesh); list.push(mesh)
  }

  const api = {
    mesh: group, count: total,
    update(camera) {
      // far tiles draw fewer blades; the order is random, so they thin out evenly
      for (const m of list) {
        const s = m.geometry.boundingSphere, d = s.center.distanceTo(camera.position) - s.radius
        m.visible = d < 95
        m.geometry.instanceCount = Math.ceil(m.userData.full * (d < 34 ? 1 : d < 60 ? 0.6 : 0.35))
      }
    },
    setSun(sun, shade) { uniforms.uSun.value.copy(sun); uniforms.uShade.value.copy(shade) },
    /** The one shadow map of the static world, so blades under a tree are in its shade */
    setShadow(light) { uniforms.uShadow.value = light.shadow.map.depthTexture; uniforms.uShadowM.value.copy(light.shadow.matrix) },
    applyConfig() {
      const g = config.grass
      uniforms.uHeight.value = g.height; uniforms.uWidth.value = g.width; uniforms.uWindSpeed.value = g.windSpeed
      uniforms.uMagicAmount.value = g.magicAmount; uniforms.uMagicGlow.value = g.magicGlow; uniforms.uBend.value = g.playerBend
      shared.uWind.value = g.wind
    },
    dispose() { list.forEach((m) => m.geometry.dispose()); material.dispose() },
  }
  api.applyConfig()
  return api
}
