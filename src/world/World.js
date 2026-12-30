// Puts the whole scene together: ground, water, plants, buildings, obstacles,
// creatures, sky and effects. Exposes colliders and zone anchors to the hero.
import * as THREE from 'three'
import { createIsland } from './Ground.js'
import { createWater } from './Water.js'
import { createMist } from './Mist.js'
import { createGrass } from './Grass.js'
import { createScatter } from './Scatter.js'
import { createSky, glowTexture } from './Sky.js'
import { Effects } from './Effects.js'
import { Hazards } from './Hazards.js'
import { Wildlife } from './Wildlife.js'
import { SPAWN, ZONES, PROPS, BRIDGES } from './layout.js'
import { groundHeight, walkHeight, walkLimit, BRIDGE_SPAN } from './terrainData.js'
import { shared } from './shared.js'
import { loadModel, preload, Animator } from '../models/ModelLibrary.js'
import { config } from '../game/config.js'

/** Soft round shadows under everything that moves (the real shadow map is static) */
class Blobs {
  constructor(scene, max = 80) {
    this.items = []
    const c = document.createElement('canvas'); c.width = c.height = 64
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 31)
    g.addColorStop(0, 'rgba(12,10,40,.62)'); g.addColorStop(0.45, 'rgba(12,10,40,.42)'); g.addColorStop(1, 'rgba(12,10,40,0)')
    x.fillStyle = g; x.fillRect(0, 0, 64, 64)
    const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 })
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.8, 2.8).rotateX(-Math.PI / 2), m, max)
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 1
    scene.add(this.mesh)
  }
  add(object, r) { if (this.items.length < 80) this.items.push({ object, r }) }
  update() {
    let n = 0
    for (const { object, r } of this.items) {
      const p = object.position, g = walkHeight(p.x, p.z), k = r * Math.max(0.25, 1 - (p.y - g) * 0.14)
      this.mesh.setMatrixAt(n++, M.makeScale(k, 1, k).setPosition(p.x, g + 0.05, p.z))
    }
    this.mesh.count = n
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
const M = new THREE.Matrix4()
const NEAR = (p) => Math.hypot(p.x - SPAWN.x, p.z - SPAWN.z) < 42

export class World {
  constructor(game) {
    this.game = game
    this.scene = game.scene
    this.updatables = []
    this.colliders = []
    this.platforms = []
    this.zones = [] // { def, object, anchor: Vector3, marker, animator }
    this.animated = []
  }

  async load(progress = () => {}) {
    // start every download at once; the island is built while they arrive
    const names = [...new Set(['bridge', ...ZONES.map((z) => z.model), ...PROPS.filter(NEAR).map((p) => p.model)])]
    const models = preload(names)
    const breathe = () => new Promise((r) => setTimeout(r)) // lets the loading bar move
    progress('Raising the island', 0.08); await breathe()
    const island = createIsland()
    this.scene.add(island.group)
    this.ground = island.top
    this.water = createWater()
    this.scene.add(this.water.group)
    this.mist = createMist(this.game.preset.mist)
    this.scene.add(this.mist.mesh)
    this.sky = createSky()
    this.scene.add(this.sky.group)
    this.effects = new Effects(this.game)
    this.blobs = new Blobs(this.scene)
    this.scene.add(this.createBarrier())

    progress('Sowing the meadows', 0.25); await breathe()
    this.buildGrass()

    progress('Growing the forests', 0.4); await breathe()
    const scatter = await createScatter({ density: this.game.preset.scatter })
    this.scene.add(scatter.group)
    this.colliders.push(...scatter.colliders)
    const lamp = new THREE.Color('#ffb45e')
    for (const { m } of scatter.items.get('lantern') || []) this.effects.halo(new THREE.Vector3(0.5, 1.77, 0).applyMatrix4(m), 2.4, lamp)

    progress('Raising the buildings', 0.62)
    await models
    const span = (BRIDGE_SPAN.inner + BRIDGE_SPAN.outer) / 2
    for (const b of BRIDGES) {
      const { object } = await loadModel('bridge')
      object.position.set(Math.cos(b.angle) * span, 0, Math.sin(b.angle) * span)
      object.rotation.y = -b.angle
      this.scene.add(object)
    }
    for (const def of ZONES) {
      const { object, animations, source } = await loadModel(def.model)
      const animator = this.place(object, def, animations)
      const anchor = new THREE.Vector3(def.x, groundHeight(def.x, def.z), def.z)
      const marker = this.createMarker(def)
      this.scene.add(marker)
      object.traverse((o) => { o.userData.zoneId = def.id })
      this.zones.push({ def, object, anchor, marker, source, animator, inStone: def.action === 'pullSword' && !!animator?.has('pull') })
      this.colliders.push({ x: def.x, z: def.z, r: def.collider })
    }
    for (const def of PROPS) {
      if (def.collider) this.colliders.push({ x: def.x, z: def.z, r: def.collider })
      if (def.model === 'gate') for (const e of [-3.3, 3.3]) this.colliders.push({ x: def.x + e, z: def.z, r: 0.8 })
    }
    await this.placeProps(PROPS.filter(NEAR))
    progress('Hiding a few surprises', 0.82)
    this.hazards = new Hazards(this.game, this)
    await this.hazards.load()
    this.effects.build()
    this.wildlife = new Wildlife(this.game, this)
  }

  async placeProps(list) {
    await preload([...new Set(list.map((d) => d.model))])
    for (const def of list) { const { object, animations } = await loadModel(def.model); this.place(object, def, animations) }
  }
  /** Buildings on the far side of the island: they arrive once you can already play */
  async loadFar() {
    await this.placeProps(PROPS.filter((p) => !NEAR(p)))
    this.effects.build()
    this.game.renderer.shadowMap.needsUpdate = true
  }

  place(object, def, animations = []) {
    object.position.set(def.x, groundHeight(def.x, def.z) - 0.05, def.z)
    object.rotation.y = def.rotation ?? 0
    if (def.scale) object.scale.setScalar(def.scale)
    this.scene.add(object)
    this.effects.scan(object, { scale: def.scale || 1 })
    if (!animations.length) return null
    const anim = new Animator(object, animations)
    if (anim.has('idle')) { anim.play('idle', 0); anim.update(Math.abs(def.x * 7 + def.z) % 5); this.animated.push({ anim, x: def.x, z: def.z, far: def.model === 'windmill' || def.model === 'world-tree' ? 120 : 48 }) }
    return anim
  }

  /** Glowing rune ring on the ground, shown when the hero is close */
  createMarker(def) {
    const r = def.collider + 1.5
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.2, r * 2.2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uShow: { value: 0 } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy * 2.0 / ' + (r * 2.2).toFixed(2) + '; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime, uShow; varying vec2 vP;
        void main() { float r = length(vP), a = atan(vP.y, vP.x) + uTime * 0.25;
          float g = smoothstep(0.012, 0.0, abs(r - 0.9)) + smoothstep(0.008, 0.0, abs(r - 0.8)) * 0.7;
          float cell = floor(a * 7.0); float tick = step(0.35, fract(sin(cell * 91.7) * 437.5)) * smoothstep(0.32, 0.2, abs(fract(a * 7.0) - 0.5)) * smoothstep(0.035, 0.02, abs(r - 0.85));
          float sweep = 0.6 + 0.4 * sin(a * 2.0 - uTime * 3.0);
          gl_FragColor = vec4(vec3(1.0, 0.86, 0.5) * (g + tick) * sweep * 1.8 * uShow, 1.0); }`,
    }))
    ring.rotation.x = -Math.PI / 2
    ring.position.set(def.x, groundHeight(def.x, def.z) + 0.22, def.z)
    ring.visible = false
    return ring
  }

  /** The edge ward: an invisible wall that lights up when you walk into it */
  createBarrier() {
    const N = 256, pos = [], uv = [], idx = []
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), r = walkLimit(x, z) + 0.9, y = groundHeight(x * r, z * r)
      pos.push(x * r, y - 1, z * r, x * r, y + 5, z * r); uv.push(i, 0, i, 1)
      if (i < N) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uHero: shared.uHeroPos, uHit: (this.barrierHit = { value: 0 }) },
      vertexShader: 'varying vec3 vW; varying vec2 vUv; void main() { vW = position; vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime, uHit; uniform vec3 uHero; varying vec3 vW; varying vec2 vUv;
        void main() { float d = distance(vW.xz, uHero.xz), h = distance(vW, uHero + vec3(0.0, 1.0, 0.0));
          float show = smoothstep(8.5, 1.5, d); if (show < 0.01) discard;
          vec2 p = vec2(vUv.x * 2.1, vW.y) * 1.15; vec2 s = vec2(1.0, 1.732); vec2 a = mod(p, s) - s * 0.5, b = mod(p - s * 0.5, s) - s * 0.5; vec2 q = abs(dot(a, a) < dot(b, b) ? a : b);
          float hex = max(q.x, dot(q, s * 0.5)); float line = smoothstep(0.44, 0.5, hex);
          float ripple = smoothstep(0.5, 0.0, abs(h - uHit * 7.0)) * step(0.001, uHit) * (1.0 - uHit);
          float fade = smoothstep(1.0, 0.25, vUv.y);
          vec3 c = mix(vec3(0.35, 0.75, 1.3), vec3(0.9, 0.5, 1.4), vUv.y);
          gl_FragColor = vec4(c * (line * (0.6 + 0.3 * sin(uTime * 2.0 + vUv.x)) + 0.07 + ripple * 1.6) * show * fade, 1.0); }`,
    }))
    m.frustumCulled = false; m.renderOrder = 4
    return m
  }
  touchBarrier() { if (this.barrierHit.value === 0) { this.barrierHit.value = 0.01; this.game.audio.sfx('ward') } }

  buildGrass() {
    if (this.grass) { this.scene.remove(this.grass.mesh); this.grass.dispose() }
    this.grass = createGrass(Math.round(this.game.preset.grassBlades * config.grass.density))
    this.game.applyLights?.()
    this.scene.add(this.grass.mesh)
  }

  /** Highest thing you could be standing on at (x, z) when your feet are at y */
  surfaceAt(x, z, y) {
    let h = walkHeight(x, z), on = null
    for (const p of this.platforms) {
      if (p.y > h && y >= p.y - 0.4 && (p.x - x) ** 2 + (p.z - z) ** 2 < p.r * p.r) { h = p.y; on = p }
    }
    return { h, on }
  }

  update(t, dt) {
    const p = this.game.player.position
    for (const fn of this.updatables) fn(t, dt)
    this.water.update(t)
    this.mist.update()
    this.sky.update(t, dt)
    for (const a of this.animated) if (Math.abs(a.x - p.x) < a.far && Math.abs(a.z - p.z) < a.far) a.anim.update(dt)
    this.hazards.update(t, dt)
    this.wildlife.update(t, dt)
    this.effects.update(t, dt, p)
    this.grass.update(this.game.camera)
    this.blobs.update()
    if (this.barrierHit.value > 0) { this.barrierHit.value += dt * 1.1; if (this.barrierHit.value >= 1) this.barrierHit.value = 0 }
  }
}
