// Night sky dome with a painted gradient, twinkling stars, a moon and
// small floating islets drifting around the main island.
import * as THREE from 'three'
import { config } from '../game/config.js'
import { mulberry32 } from '../utils/noise.js'
import { halo, mat, jitter, G } from '../models/standins/kit.js'
import { pineGeometry } from '../models/standins/nature.js'

export function createSky() {
  const group = new THREE.Group()
  const uniforms = {
    uTop: { value: new THREE.Color(config.sky.top) },
    uMiddle: { value: new THREE.Color(config.sky.middle) },
    uHorizon: { value: new THREE.Color(config.sky.horizon) },
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uTop, uMiddle, uHorizon; varying vec3 vDir;
      void main(){
        float y = vDir.y;
        vec3 col = mix(uHorizon, uMiddle, smoothstep(-0.15, 0.25, y));
        col = mix(col, uTop, smoothstep(0.25, 0.85, y));
        // soft nebula band
        float band = exp(-pow((vDir.y - 0.25 + sin(vDir.x * 3.0) * 0.08) * 6.0, 2.0));
        col += vec3(0.35, 0.12, 0.55) * band * 0.25;
        gl_FragColor = vec4(col, 1.0);
      }`,
  }))
  dome.renderOrder = -10
  dome.frustumCulled = false
  group.add(dome)

  // stars
  const rnd = mulberry32(11)
  const N = 1400
  const pos = new Float32Array(N * 3), seeds = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    const u = rnd() * Math.PI * 2, v = Math.acos(rnd() * 0.95)
    pos[i * 3] = Math.sin(v) * Math.cos(u) * 400
    pos[i * 3 + 1] = Math.cos(v) * 400 - 30
    pos[i * 3 + 2] = Math.sin(v) * Math.sin(u) * 400
    seeds[i] = rnd()
  }
  const sg = new THREE.BufferGeometry()
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  sg.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
  const starUniforms = { uTime: { value: 0 }, uBright: { value: config.sky.stars } }
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: starUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float uTime; varying float vA;
      void main(){ vA = 0.45 + 0.55 * sin(uTime * (0.6 + aSeed * 2.0) + aSeed * 40.0);
        gl_PointSize = 1.2 + aSeed * 2.4; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uBright; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
      gl_FragColor = vec4(vec3(0.9, 0.9, 1.0) * 1.6 * uBright, (1.0 - d * 2.0) * vA); }`,
  }))
  stars.frustumCulled = false
  group.add(stars)

  // moon
  const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(9, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color('#e9e4ff').multiplyScalar(1.6), toneMapped: false }))
  moon.position.set(-140, 150, -260)
  group.add(moon)
  const mh = halo('#b9a6ff', 90, 0.35); mh.position.copy(moon.position); group.add(mh)

  // floating islets
  const islets = []
  const rock = mat('#5b5068'), top = mat('#3f7a2c')
  const pine = new THREE.Mesh(pineGeometry(1), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true }))
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + rnd() * 0.4
    const d = 115 + rnd() * 70
    const s = 0.8 + rnd() * 2.4
    const islet = new THREE.Group()
    const under = new THREE.Mesh(jitter(G.cone(3, 6, 7), 0.6, 300 + i), rock)
    under.rotation.x = Math.PI; under.position.y = -3
    const cap = new THREE.Mesh(jitter(G.cyl(3.1, 3, 0.8, 7), 0.3, 320 + i), top)
    islet.add(under, cap)
    if (rnd() > 0.35) { const p = pine.clone(); p.position.set(rnd() - 0.5, 0.4, rnd() - 0.5); islet.add(p) }
    islet.scale.setScalar(s)
    islet.position.set(Math.cos(a) * d, 2 + rnd() * 28 - (i % 3) * 8, Math.sin(a) * d)
    islet.userData.base = islet.position.y
    islet.userData.speed = 0.3 + rnd() * 0.4
    group.add(islet)
    islets.push(islet)
  }

  return {
    group,
    update(t) {
      starUniforms.uTime.value = t
      stars.rotation.y = t * 0.002
      islets.forEach((it, i) => { it.position.y = it.userData.base + Math.sin(t * it.userData.speed + i) * 1.2; it.rotation.y = t * 0.02 * (i % 2 ? 1 : -1) })
    },
    applyConfig() {
      uniforms.uTop.value.set(config.sky.top); uniforms.uMiddle.value.set(config.sky.middle); uniforms.uHorizon.value.set(config.sky.horizon)
      starUniforms.uBright.value = config.sky.stars
    },
  }
}

/** Floating magic motes / fireflies over the island */
export function createFireflies(count) {
  const rnd = mulberry32(21)
  const pos = new Float32Array(count * 3), seed = new Float32Array(count), color = new Float32Array(count * 3)
  const palette = [new THREE.Color('#d8ff8a'), new THREE.Color('#8fe9ff'), new THREE.Color('#c79bff'), new THREE.Color('#ffd27a')]
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(rnd()) * 80, a = rnd() * Math.PI * 2
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = 0.6 + rnd() * 7; pos[i * 3 + 2] = Math.sin(a) * r
    seed[i] = rnd()
    const c = palette[i % palette.length]; color[i * 3] = c.r; color[i * 3 + 1] = c.g; color[i * 3 + 2] = c.b
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  g.setAttribute('aColor', new THREE.BufferAttribute(color, 3))
  const uniforms = { uTime: { value: 0 }, uPixelRatio: { value: Math.min(devicePixelRatio, 2) } }
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; attribute vec3 aColor; uniform float uTime; uniform float uPixelRatio; varying vec3 vColor; varying float vA;
      void main(){
        vec3 p = position;
        p.x += sin(uTime * 0.4 + aSeed * 30.0) * 1.5;
        p.z += cos(uTime * 0.35 + aSeed * 20.0) * 1.5;
        p.y += sin(uTime * 0.8 + aSeed * 10.0) * 0.8;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vA = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (1.0 + aSeed * 2.0) + aSeed * 50.0), 3.0);
        vColor = aColor;
        gl_PointSize = (40.0 + aSeed * 50.0) * uPixelRatio / -mv.z;
      }`,
    fragmentShader: `varying vec3 vColor; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vColor * 2.4, a * a * vA); }`,
  }))
  points.frustumCulled = false
  return { points, update(t) { uniforms.uTime.value = t } }
}
