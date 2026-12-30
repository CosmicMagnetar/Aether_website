// Everything above and below: painted sky dome, stars, moon with a ring, a sea of
// clouds under the island and the sky whale that circles it.
import * as THREE from 'three'
import { config } from '../game/config.js'
import { shared } from './shared.js'
import { mulberry32 } from '../utils/noise.js'
import { loadModel, Animator } from '../models/ModelLibrary.js'

const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += noise(p) * a; p = p * 2.03 + 7.1; a *= 0.5; } return s; }`

/** Soft round glow texture shared by every halo and light shaft */
export const glowTexture = (() => {
  let tex
  return () => {
    if (tex) return tex
    const c = document.createElement('canvas'); c.width = c.height = 128
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [s, a] of [[0, 1], [0.15, 0.62], [0.4, 0.2], [0.7, 0.045], [1, 0]]) g.addColorStop(s, `rgba(255,255,255,${a})`)
    x.fillStyle = g; x.fillRect(0, 0, 128, 128)
    return (tex = new THREE.CanvasTexture(c))
  }
})()

export function createSky() {
  const group = new THREE.Group()
  const u = {
    uTop: { value: new THREE.Color() }, uMiddle: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uStars: { value: 1 },
    uMoon: { value: new THREE.Vector3(-0.42, 0.4, -0.81).normalize() }, uTime: shared.uTime,
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uTop, uMiddle, uHorizon, uMoon; uniform float uStars, uTime; varying vec3 vDir;
      ${NOISE}
      void main() {
        vec3 d = normalize(vDir); float y = d.y;
        vec3 col = mix(uHorizon, uMiddle, smoothstep(-0.02, 0.24, y));
        col = mix(col, uTop, smoothstep(0.2, 0.8, y));
        vec2 p = d.xz / (abs(y) + 0.35);
        // ribbons of aurora
        float r = fbm(p * vec2(1.2, 2.4) + vec2(uTime * 0.012, 0.0));
        float band = smoothstep(0.1, 0.0, abs(r - 0.5)) * smoothstep(0.05, 0.3, y) * smoothstep(0.95, 0.45, y);
        col += mix(vec3(0.1, 0.55, 0.6), vec3(0.6, 0.25, 0.8), noise(p * 1.5 + 4.0)) * band * 0.28 * min(uStars, 1.4);
        // stars
        vec2 sp = vec2(atan(d.z, d.x) * 60.0, asin(y) * 75.0), cell = floor(sp);
        float h = hash(cell);
        float star = step(0.93, h) * smoothstep(0.16, 0.0, length(fract(sp) - 0.3 - 0.4 * vec2(hash(cell + 3.0), hash(cell + 8.0))));
        col += vec3(0.9, 0.92, 1.0) * star * (0.6 + 0.4 * sin(uTime * (1.0 + h * 3.0) + h * 90.0)) * uStars * smoothstep(0.02, 0.35, y) * 1.4;
        // high wisps of cloud, lit from the horizon
        float cl = smoothstep(0.5, 0.85, fbm(p * 1.7 + uTime * 0.006));
        col = mix(col, uHorizon * 1.1, cl * 0.45 * smoothstep(0.0, 0.2, y));
        // moon, its craters, a thin magic ring and a wide glow
        float m = acos(clamp(dot(d, uMoon), -1.0, 1.0));
        vec3 side = normalize(cross(uMoon, vec3(0, 1, 0))), up = cross(side, uMoon);
        vec2 mp = vec2(dot(d, side), dot(d, up));
        float disc = smoothstep(0.079, 0.076, m);
        col = mix(col, vec3(1.5, 1.42, 1.3) * (0.82 + 0.25 * smoothstep(0.35, 0.6, noise(mp * 40.0 + 2.0))), disc);
        col += vec3(1.0, 0.85, 0.75) * (exp(-m * 11.0) * 0.4 + smoothstep(0.004, 0.0, abs(m - 0.115)) * 0.4);
        gl_FragColor = vec4(col, 1.0);
      }`,
  }))
  dome.renderOrder = -10
  dome.frustumCulled = false
  group.add(dome)

  // sea of clouds far below; hides the void past the edge
  const sea = new THREE.Mesh(new THREE.CircleGeometry(410, 64), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uTop, uMiddle, uHorizon; uniform float uTime; varying vec2 vP;
      ${NOISE}
      void main() {
        vec2 p = vP * 0.018 + uTime * vec2(0.006, 0.004);
        float n = fbm(p + fbm(p * 1.7 - uTime * 0.008) * 0.9);
        float lit = fbm(p + vec2(0.05, 0.08) + fbm(p * 1.7 - uTime * 0.008) * 0.9);
        float puff = smoothstep(0.3, 0.7, n);
        vec3 col = mix(uMiddle * 0.85, uHorizon * 1.05, puff) + vec3(1.0, 0.75, 0.7) * clamp((n - lit) * 2.6, 0.0, 1.0) * 0.5;
        float far = smoothstep(230.0, 405.0, length(vP));
        gl_FragColor = vec4(mix(col, uHorizon, far), 1.0);
      }`,
  }))
  sea.rotation.x = -Math.PI / 2
  sea.position.y = -34
  sea.renderOrder = -9
  group.add(sea)

  // soft cloud banks lapping at the cliffs
  const rnd = mulberry32(21), N = 90
  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1))
  const at = new Float32Array(N * 4)
  for (let i = 0; i < N; i++) {
    const a = rnd() * Math.PI * 2, r = 92 + rnd() * 70
    at.set([Math.cos(a) * r, -10 - rnd() * 16, Math.sin(a) * r, 26 + rnd() * 34], i * 4)
  }
  geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4))
  geo.instanceCount = N
  const banks = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aAt; uniform float uTime; varying vec2 vUv; varying float vS;
      void main() { vUv = uv; vS = aAt.w; float a = uTime * 0.004; vec3 c = aAt.xyz; c.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * c.xz;
        vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += position.xy * vec2(aAt.w * 1.7, aAt.w * 0.8); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uMiddle, uHorizon; uniform float uTime; varying vec2 vUv; varying float vS;
      ${NOISE}
      void main() { vec2 q = vUv - 0.5; float n = fbm(vUv * vec2(4.0, 2.4) + vS + uTime * 0.02);
        float a = smoothstep(0.5, 0.05, length(q)) * smoothstep(0.25, 0.75, n + 0.12);
        gl_FragColor = vec4(mix(uMiddle * 1.1, uHorizon * 1.15, smoothstep(0.1, 0.85, vUv.y + (n - 0.5) * 0.5)), a * 0.75); }`,
  }))
  banks.frustumCulled = false
  banks.renderOrder = -8
  group.add(banks)

  let whale = null, whaleAnim = null
  loadModel('sky-whale').then(({ object, animations }) => {
    whale = object; whale.scale.setScalar(2.4); group.add(whale)
    whaleAnim = new Animator(whale, animations); whaleAnim.play('idle')
  })

  const api = {
    group,
    update(t, dt) {
      if (!whale) return
      const a = t * 0.03 + 3.9
      whale.position.set(Math.cos(a) * 118, 16 + Math.sin(t * 0.17) * 7, Math.sin(a) * 118)
      whale.rotation.y = -a + Math.PI
      whale.rotation.z = Math.sin(t * 0.17) * 0.06
      whaleAnim.update(dt)
    },
    applyConfig() {
      const c = config.sky
      u.uTop.value.set(c.top); u.uMiddle.value.set(c.middle); u.uHorizon.value.set(c.horizon); u.uStars.value = c.stars
    },
  }
  api.applyConfig()
  return api
}
