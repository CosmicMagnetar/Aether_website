// Particles and glow. Four draws cover the whole island:
//  hooks   smoke, fire, sparks, bubbles... placed wherever a model has an fx_* empty
//  halos   soft additive glows on every lamp and crystal
//  bursts  one-off puffs: footsteps, hits, spells, pickups (a ring buffer, simulated on the GPU)
//  weather petals, snow, embers, spores and motes that follow the hero and change with the land
import * as THREE from 'three'
import { shared } from './shared.js'
import { glowTexture } from './Sky.js'
import { biomeAt, BIOMES } from './biomes.js'

// Premultiplied output lets one draw mix additive sparks with solid smoke.
const blend = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation }

const KINDS = { smoke: 0, fire: 1, sparks: 2, bubbles: 3, fountain: 4, motes: 5, spill: 6 }
const COUNTS = { smoke: 12, fire: 22, sparks: 14, bubbles: 14, fountain: 70, motes: 26, spill: 10 }

export class Effects {
  constructor(game) {
    this.game = game
    this.scene = game.scene
    this.emitters = []
    this.halos = []
    this.beams = []
    this.portals = []
    this.makeBursts()
  }

  /** Reads the fx_* empties of a placed model */
  scan(object, { scale = 1 } = {}) {
    object.updateMatrixWorld(true)
    object.traverse((o) => {
      const m = o.name.match(/^fx_([a-z]+)/)
      if (!m) return
      const kind = m[1], p = o.getWorldPosition(new THREE.Vector3())
      if (kind === 'glow') this.halos.push({ p, size: o.scale.x * scale, color: o.userData.color || tintFor(object.name), node: o })
      else if (kind === 'beam') this.beams.push({ p })
      else if (kind === 'portal') this.portals.push({ p, node: o, radius: Math.max(1.2, o.scale.x || 2.25) })
      else if (kind in KINDS) this.emitters.push({ kind, p, scale, color: emitterColor(kind, object.name) })
    })
  }
  halo(p, size, color) { this.halos.push({ p, size, color }) }
  emitter(kind, p, scale = 1, color) { this.emitters.push({ kind, p, scale, color: color || emitterColor(kind, '') }) }

  /** Call after placing things; call again for things placed later */
  build() {
    // --- looping emitters
    const pos = [], info = [], col = []
    for (const e of this.emitters) for (let i = 0; i < COUNTS[e.kind]; i++) {
      pos.push(e.p.x, e.p.y, e.p.z); info.push(KINDS[e.kind], Math.random(), Math.random(), e.scale); col.push(e.color.r, e.color.g, e.color.b)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 4))
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3))
    const loop = new THREE.Points(g, new THREE.ShaderMaterial({
      ...blend, uniforms: { uTime: shared.uTime, uView: shared.uView },
      vertexShader: `attribute vec4 aInfo; attribute vec3 aColor; uniform float uTime; uniform vec4 uView; varying vec4 vC; varying float vRing;
        void main() {
          float k = aInfo.x, a = aInfo.y * 6.2831, s2 = aInfo.z, sc = aInfo.w;
          vec3 p = position; float size = 0.2, alpha = 1.0, add = 1.0; vRing = 0.0; vec3 c = aColor;
          if (k < 0.5) { float l = fract(uTime * 0.16 + aInfo.y); p += vec3(sin(a) * 0.15 + l * l * 1.6 + sin(uTime + a) * 0.1 * l, l * 3.6, cos(a) * 0.15 + l * 0.5) * sc; size = 0.5 + l * 1.5; alpha = smoothstep(0.0, 0.15, l) * (1.0 - l) * 0.34; add = 0.15; }
          else if (k < 1.5) { float l = fract(uTime * (0.9 + s2 * 0.5) + aInfo.y); float r = (1.0 - l) * 0.34 * s2; p += vec3(sin(a) * r, l * (0.7 + s2 * 0.7), cos(a) * r) * sc; size = mix(0.62, 0.1, l); alpha = smoothstep(0.0, 0.12, l) * (1.0 - l); c = mix(vec3(2.4, 1.5, 0.5), c * vec3(1.6, 0.5, 0.3), l); }
          else if (k < 2.5) { float l = fract(uTime * 0.55 + aInfo.y); p += vec3(sin(a + l * 5.0) * 0.6 * l, l * (1.2 + s2 * 2.0), cos(a + l * 4.0) * 0.6 * l) * sc; size = 0.09; alpha = (1.0 - l); c *= 2.4; }
          else if (k < 3.5) { float l = fract(uTime * 0.35 + aInfo.y); p += vec3(sin(a + l * 4.0) * 0.28, l * 1.7, cos(a + l * 3.0) * 0.28) * sc; size = 0.12 + s2 * 0.16; alpha = smoothstep(0.0, 0.1, l) * smoothstep(1.0, 0.9, l) * 0.9; vRing = 1.0; c *= 1.5; }
          else if (k < 4.5) { float l = fract(uTime * 0.72 + aInfo.y); float T = l * 1.05; float v = 0.5 + s2 * 0.65; p += vec3(sin(a) * v * T, 4.1 * T - 4.6 * T * T, cos(a) * v * T) * sc; size = 0.14 + 0.1 * l; alpha = (1.0 - l * l) * 0.85; add = 0.5; }
          else if (k < 5.5) { float t = uTime * (0.12 + s2 * 0.12) + a; float r = 1.5 + s2 * 5.0; p += vec3(sin(t) * r, sin(t * 2.3 + a) * 1.4 + s2 * 1.6, cos(t * 1.1) * r) * sc; size = 0.1 + s2 * 0.08; alpha = 0.35 + 0.65 * sin(uTime * (1.0 + s2 * 2.0) + a * 3.0); c *= 1.8; }
          else { float l = fract(uTime * 1.1 + aInfo.y); vec2 out2 = normalize(vec2(sin(a), cos(a)) + 0.001); p += vec3(out2.x * 0.18 * l, -1.3 * l * l, out2.y * 0.18 * l) * sc; size = 0.15; alpha = (1.0 - l) * 0.7; add = 0.5; }
          vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          alpha *= smoothstep(95.0, 55.0, -mv.z);
          gl_PointSize = size * sc * uView.y * projectionMatrix[1][1] * 0.5 / -mv.z;
          vC = vec4(c * max(alpha, 0.0), max(alpha, 0.0) * (1.0 - add));
        }`,
      fragmentShader: `varying vec4 vC; varying float vRing;
        void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
          float a = vRing > 0.5 ? smoothstep(0.55, 0.85, d) * smoothstep(1.0, 0.9, d) + 0.18 : pow(1.0 - d, 1.4);
          gl_FragColor = vC * a; }`,
    }))
    loop.frustumCulled = false; loop.renderOrder = 5
    this.scene.add(loop)

    // --- halos
    const hg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), n = this.halos.length
    const at = new Float32Array(n * 4), hc = new Float32Array(n * 3)
    this.halos.forEach((h, i) => { at.set([h.p.x, h.p.y, h.p.z, h.size], i * 4); hc.set([h.color.r, h.color.g, h.color.b], i * 3) })
    hg.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4)); hg.setAttribute('aCol', new THREE.InstancedBufferAttribute(hc, 3)); hg.instanceCount = n
    const halo = new THREE.Mesh(hg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uMap: { value: glowTexture() } },
      vertexShader: `attribute vec4 aAt; attribute vec3 aCol; uniform float uTime; varying vec2 vUv; varying vec3 vC;
        void main() { vUv = uv; vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0); float d = -mv.z;
          float f = 0.86 + 0.1 * sin(uTime * 2.1 + aAt.x) + 0.05 * sin(uTime * 7.3 + aAt.z * 3.0);
          vC = aCol * f * smoothstep(120.0, 50.0, d); mv.xyz += normalize(-mv.xyz) * 0.5; mv.xy += position.xy * aAt.w * 1.6; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; varying vec3 vC; void main() { gl_FragColor = vec4(vC * texture2D(uMap, vUv).a * 0.55, 1.0); }',
    }))
    halo.frustumCulled = false; halo.renderOrder = 6
    this.scene.add(halo)

    // --- light shafts (the sword) and portal discs
    for (const b of this.beams) this.scene.add(this.makeBeam(b.p))
    for (const p of this.portals) this.makePortal(p)
    if (!this.weather) this.makeWeather()
    for (const list of [this.emitters, this.halos, this.beams, this.portals]) list.length = 0
  }

  makeBeam(p) {
    const g = new THREE.CylinderGeometry(0.5, 1.5, 15, 24, 1, true); g.translate(0, 7.5, 0)
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uPower: { value: 1 } },
      vertexShader: 'varying vec2 vUv; varying float vF; void main() { vUv = uv; vec3 n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vF = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform float uTime, uPower; varying vec2 vUv; varying float vF;
        void main() { float s = 0.6 + 0.4 * sin(vUv.x * 50.0 + uTime * 0.7) * sin(vUv.x * 31.0 - uTime * 0.5);
          gl_FragColor = vec4(vec3(0.55, 0.95, 1.3) * pow(1.0 - vUv.y, 1.6) * s * vF * vF * 0.42 * uPower, 1.0); }`,
    }))
    m.position.copy(p); m.renderOrder = 4
    this.beam = m
    return m
  }

  makePortal({ node, radius }) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { uTime: shared.uTime, uOpen: (this.portalOpen = { value: 0.35 }) },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime, uOpen; varying vec2 vP;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
        void main() {
          float r = length(vP), a = atan(vP.y, vP.x);
          float sw = a + (1.0 - r) * (3.5 + uOpen * 3.0) - uTime * 0.5;
          vec2 q = vec2(cos(sw), sin(sw)) * r * 2.6;
          float n = noise(q * 1.6 + uTime * 0.25) * 0.6 + noise(q * 4.0 - uTime * 0.4) * 0.4;
          vec3 col = mix(vec3(0.12, 0.03, 0.4), vec3(0.75, 0.25, 1.5), smoothstep(0.3, 0.75, n));
          col = mix(col, vec3(0.4, 1.4, 1.9), smoothstep(0.66, 0.85, n));
          float stars = step(0.985, hash(floor(q * 14.0))) * step(r, 0.8); col += stars * 1.5;
          float rim = smoothstep(0.72, 0.98, r + (n - 0.5) * 0.12); col += vec3(1.5, 0.7, 2.4) * rim * 1.2;
          col += vec3(1.4, 1.3, 1.8) * smoothstep(0.5, 0.0, r) * uOpen;
          gl_FragColor = vec4(col * 0.95, smoothstep(1.0, 0.95, r) * 0.95);
        }`,
    }))
    const s = node.getWorldScale(new THREE.Vector3())
    disc.scale.setScalar(s.x > 1.3 ? 1 : radius)
    node.add(disc)
    this.portalDisc = disc
  }

  // --- one-off bursts --------------------------------------------------------
  makeBursts() {
    const N = (this.max = 2400), g = new THREE.BufferGeometry()
    const attr = (name, size) => { const a = new THREE.BufferAttribute(new Float32Array(N * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a }
    this.b = { p: attr('position', 3), v: attr('aVel', 4), c: attr('aCol', 4), t: attr('aTime', 4) }
    this.b.t.array.fill(-99)
    this.head = 0
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      ...blend, uniforms: { uTime: shared.uTime, uView: shared.uView },
      vertexShader: `attribute vec4 aVel, aCol, aTime; uniform float uTime; uniform vec4 uView; varying vec4 vC;
        void main() { float l = (uTime - aTime.x) / aTime.y; float T = max(0.0, uTime - aTime.x); float drag = (1.0 - exp(-T * 2.2)) / 2.2;
          vec3 p = position + aVel.xyz * drag; p.y -= aTime.w * T * T * 0.5;
          vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          float alive = step(0.0, l) * step(l, 1.0); float a = alive * (1.0 - l) * smoothstep(0.0, 0.05, l + 0.02);
          gl_PointSize = alive * aTime.z * (0.6 + l * aVel.w) * uView.y * projectionMatrix[1][1] * 0.5 / -mv.z;
          vC = vec4(aCol.rgb * a, a * (1.0 - aCol.a)); }`,
      fragmentShader: 'varying vec4 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vC * pow(1.0 - d, 1.2); }',
    }))
    pts.frustumCulled = false; pts.renderOrder = 7
    this.scene.add(pts)
  }

  /** burst(position, { count, color, speed, up, spread, size, life, gravity, grow, solid }) */
  burst(at, { count = 12, color = '#ffffff', glow = 1.6, speed = 2, up = 1, spread = 0.2, size = 0.25, life = 0.8, gravity = 0, grow = 0.6, solid = 0, dir = null } = {}) {
    const { p, v, c, t } = this.b, col = tmpColor.set(color), k = solid ? 1 : glow, now = shared.uTime.value
    for (let n = 0; n < count; n++) {
      const i = this.head; this.head = (this.head + 1) % this.max
      const a = Math.random() * Math.PI * 2, y = Math.random() * 2 - 1, s = Math.sqrt(1 - y * y), q = speed * (0.4 + Math.random() * 0.8)
      p.setXYZ(i, at.x + Math.cos(a) * spread * Math.random(), at.y + Math.random() * spread, at.z + Math.sin(a) * spread * Math.random())
      v.setXYZW(i, Math.cos(a) * s * q + (dir?.x || 0), Math.abs(y) * q * 0.6 + up * (0.5 + Math.random() * 0.8) + (dir?.y || 0), Math.sin(a) * s * q + (dir?.z || 0), grow)
      c.setXYZW(i, col.r * k, col.g * k, col.b * k, 1 - solid)
      t.setXYZW(i, now + Math.random() * 0.05, life * (0.6 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.8), gravity)
    }
    this.dirty = true
  }
  dust(at, amount = 5) { const b = biomeAt(at.x, at.z); this.burst(at, { count: amount, color: b.id === 'frost' ? '#f2f8ff' : b.path, speed: 1.1, up: 0.7, size: 0.42, life: 0.7, grow: 1.2, solid: 1 }) }
  /** A wave that rolls out over grass and ground */
  shockwave(x, z, reach = 9) { this.wave = { t: 0, reach }; shared.uGust.value.set(x, z, 0, 0) }

  // --- weather ---------------------------------------------------------------
  makeWeather() {
    const N = this.game.preset.weather, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), seed = new Float32Array(N * 4)
    for (let i = 0; i < N; i++) { pos.set([Math.random(), Math.random(), Math.random()], i * 3); seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4) }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
    this.weather = {
      uTime: shared.uTime, uView: shared.uView, uCenter: { value: new THREE.Vector3() }, uDrift: { value: new THREE.Vector3() }, uMove: { value: new THREE.Vector4(0, 0.4, 0.12, 1) }, // fall offset, wobble, size, amount
      uColA: { value: new THREE.Color(1, 1, 1) }, uColB: { value: new THREE.Color(1, 1, 1) }, uGlow: { value: 1 },
    }
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      ...blend, uniforms: this.weather,
      vertexShader: `attribute vec4 aSeed; uniform float uTime, uGlow; uniform vec4 uView, uMove; uniform vec3 uCenter, uDrift, uColA, uColB; varying vec4 vC; varying float vSpin;
        void main() { vec3 box = vec3(52.0, 17.0, 52.0);
          vec3 p = position * box + uDrift * (0.6 + aSeed.x * 0.8);
          p.xz += vec2(sin(uTime * (0.5 + aSeed.y) + aSeed.x * 20.0), cos(uTime * (0.4 + aSeed.x) + aSeed.y * 20.0)) * uMove.y;
          p = mod(p - uCenter + box * 0.5, box) + uCenter - box * 0.5; p.y += 5.5;
          vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          vec3 q = abs(p - uCenter - vec3(0.0, 5.5, 0.0)) / (box * 0.5);
          float edge = smoothstep(1.0, 0.75, max(q.x, max(q.y, q.z)));
          float tw = mix(1.0, 0.35 + 0.65 * sin(uTime * (1.5 + aSeed.z * 3.0) + aSeed.w * 30.0), uGlow);
          float a = edge * max(tw, 0.0) * step(aSeed.w, uMove.w) * smoothstep(2.0, 6.0, -mv.z);
          gl_PointSize = uMove.z * (0.6 + aSeed.z * 0.9) * uView.y * projectionMatrix[1][1] * 0.5 / -mv.z;
          vec3 c = mix(uColA, uColB, aSeed.y); vC = vec4(c * a, a * (1.0 - uGlow)); vSpin = uTime * (1.0 + aSeed.x * 2.0) + aSeed.y * 9.0; }`,
      fragmentShader: `uniform float uGlow; varying vec4 vC; varying float vSpin;
        void main() { vec2 q = (gl_PointCoord - 0.5) * 2.0; float c = cos(vSpin), s = sin(vSpin); vec2 r = mat2(c, s, -s, c) * q; r.x *= mix(1.0 + abs(sin(vSpin * 0.7)) * 1.6, 1.0, uGlow);
          float d = length(r); if (d > 1.0) discard; gl_FragColor = vC * mix(smoothstep(1.0, 0.8, d), pow(1.0 - d, 1.5), uGlow); }`,
    }))
    pts.frustumCulled = false; pts.renderOrder = 8
    this.scene.add(pts)
    this.weatherNow = null
  }

  update(t, dt, heroPos) {
    if (this.dirty) { for (const a of Object.values(this.b)) a.needsUpdate = true; this.dirty = false }
    const w = this.weather
    if (w) {
      const biome = this.forceWeather ? BIOMES.find((b) => b.weather === this.forceWeather) : biomeAt(heroPos.x, heroPos.z), W = WEATHER[biome.weather]
      const k = this.weatherNow ? 1 - Math.exp(-dt * 1.1) : 1
      this.weatherNow = biome.weather
      w.uCenter.value.copy(heroPos)
      w.uDrift.value.addScaledVector(W.drift, dt)
      w.uColA.value.lerp(tmpColor.set(W.a).multiplyScalar(W.power), k); w.uColB.value.lerp(tmpColor.set(W.b).multiplyScalar(W.power), k)
      const m = w.uMove.value
      m.y += (W.wobble - m.y) * k; m.z += (W.size - m.z) * k; m.w += (W.amount * this.game.config.particles.weather - m.w) * k
      w.uGlow.value += (W.glow - w.uGlow.value) * k
    }
    if (this.wave) {
      this.wave.t += dt * 1.5
      const g = shared.uGust.value, q = Math.min(1, this.wave.t)
      g.z = this.wave.reach * (1 - (1 - q) * (1 - q)); g.w = q
      if (q >= 1) { this.wave = null; g.w = 99 }
    }
  }
}

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const WEATHER = {
  motes: { a: '#fff2a8', b: '#a8ffc4', drift: V(0.2, 0.12, 0.1), wobble: 1.2, size: 0.15, amount: 0.35, glow: 1, power: 1.5 },
  petals: { a: '#ffc4dd', b: '#ff94bf', drift: V(1.3, -1, 0.6), wobble: 0.7, size: 0.2, amount: 0.5, glow: 0, power: 0.95 },
  wisps: { a: '#7df5ff', b: '#a8ffe0', drift: V(0.25, 0.25, -0.2), wobble: 2.4, size: 0.2, amount: 0.3, glow: 1, power: 1.5 },
  snow: { a: '#ffffff', b: '#dcecff', drift: V(0.7, -1.9, 0.3), wobble: 0.6, size: 0.15, amount: 1, glow: 0, power: 1 },
  sparks: { a: '#d79bff', b: '#8ab4ff', drift: V(0.1, 0.6, 0.1), wobble: 0.8, size: 0.14, amount: 0.5, glow: 1, power: 1.8 },
  embers: { a: '#ff9a3d', b: '#ff5a2a', drift: V(0.8, 1.5, 0.2), wobble: 0.9, size: 0.12, amount: 0.65, glow: 1, power: 2.4 },
  spores: { a: '#7dffd4', b: '#d6a8ff', drift: V(0.15, 0.3, 0.2), wobble: 1.6, size: 0.18, amount: 0.55, glow: 1, power: 1.5 },
}
const tmpColor = new THREE.Color()
const color = (hex) => new THREE.Color(hex)
const TINTS = { 'world-tree': '#ffd98a', sword: '#6fd8ff', portal: '#a55bff', 'rune-stones': '#5ee7ff', 'magic-tower': '#a08bff', gate: '#ffd98a', lantern: '#ffb45e', magician: '#b57bff', 'potion-house': '#9dff8a', fountain: '#7fd8ff' }
const tintFor = (name) => color(TINTS[name] || '#ffb45e')
function emitterColor(kind, model) {
  if (kind === 'smoke') return color(model === 'potion-house' ? '#b59ad8' : '#c9c2dd')
  if (kind === 'fire') return color('#ff9a4a')
  if (kind === 'sparks') return color('#ffb04a')
  if (kind === 'bubbles') return color('#9dffb0')
  if (kind === 'motes') return color(model === 'rune-stones' ? '#7df0ff' : model === 'sword' ? '#9fe8ff' : '#ffe39a')
  return color('#d6f3ff')
}
