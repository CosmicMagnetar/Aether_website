// The engine: renderer, scene, lights, post-processing (bloom), loop.
// World = what's in the scene, Player = you, Interactions = zones and screens.
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { config, QUALITY_PRESETS, detectQuality } from './config.js'
import { Inputs } from './Inputs.js'
import { Debug } from './Debug.js'
import { CameraRig } from './CameraRig.js'
import { World } from '../world/World.js'
import { Player } from '../player/Player.js'
import { Interactions } from './Interactions.js'
import { Physics } from '../physics/Physics.js'
import { Villagers } from '../npc/Villagers.js'
import { Audio } from './Audio.js'
import { Cutscene } from './Cutscene.js'
import { Hud } from '../ui/Hud.js'
import { createLeaves } from '../world/Leaves.js'
import { getContent } from '../content/api.js'
import { SHARDS, ZONES } from '../world/layout.js'
import { groundHeight } from '../world/terrainData.js'
import { shard } from '../models/standins/props.js'

export class Game {
  constructor(container) {
    this.container = container
    this.quality = detectQuality()
    this.preset = QUALITY_PRESETS[this.quality]
    this.debug = new Debug()
    this.inputs = new Inputs()
    this.audio = new Audio()
    this.hud = new Hud()
    this.cutscene = new Cutscene(this)

    this.renderer = new THREE.WebGLRenderer({ antialias: this.quality === 'high', powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.preset.pixelRatioMax))
    this.renderer.setSize(innerWidth, innerHeight)
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = config.renderer.exposure
    this.renderer.shadowMap.enabled = config.renderer.shadows
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false // static world: render the shadow map once
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.scene.fog = new THREE.Fog(config.fog.color, config.fog.near, config.fog.far)
    this.camera = new THREE.PerspectiveCamera(config.camera.fov, innerWidth / innerHeight, 0.1, 900)
    this.cameraRig = new CameraRig(this.camera, this.renderer.domElement)
    this.setupLights()
    this.setupPost()

    this.timer = new THREE.Timer()
    this.timer.connect(document)
    addEventListener('resize', () => this.resize())
  }

  setupLights() {
    const L = config.lights
    this.hemi = new THREE.HemisphereLight(L.hemiSky, L.hemiGround, L.hemiIntensity)
    this.moon = new THREE.DirectionalLight(L.moonColor, L.moonIntensity)
    this.moon.position.set(L.moonX, L.moonY, L.moonZ)
    this.moon.castShadow = true
    const s = this.moon.shadow
    s.mapSize.setScalar(this.preset.shadowMap)
    Object.assign(s.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 260 })
    s.bias = -0.0006; s.normalBias = 0.04
    this.fill = new THREE.DirectionalLight(L.fillColor, L.fillIntensity) // warm bounce from the village side
    this.fill.position.set(40, 12, -30)
    this.scene.add(this.hemi, this.moon, this.fill)
    // a few real point lights where the magic is strongest
    const zone = (id) => ZONES.find((z) => z.id === id) || { x: 0, z: 0 }
    this.points = [
      [0, 22, -4.5, '#b26bff', 60, 40],                               // tree crown
      [0, 3, 8.5, '#5ee7ff', 18, 14],                                 // sword
      [zone('contact').x, 5, zone('contact').z, '#b26bff', 26, 18],   // portal
      [zone('sponsors').x, 4, zone('sponsors').z, '#ffb347', 22, 24], // village
      [zone('achievements').x, 3, zone('achievements').z, '#ff7a2f', 18, 14], // forge
      [zone('lounge').x, 2, zone('lounge').z, '#ff9a3d', 16, 14],     // campfire
    ].map(([x, y, z, c, i, d]) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); this.scene.add(l); return l })
  }

  setupPost() {
    const size = new THREE.Vector2(innerWidth, innerHeight)
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: this.quality === 'high' ? 4 : 0 }))
    this.composer.setPixelRatio(Math.min(devicePixelRatio, this.preset.pixelRatioMax))
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.bloom = new UnrealBloomPass(size.clone().multiplyScalar(0.5), config.bloom.strength, config.bloom.radius, config.bloom.threshold)
    this.bloom.enabled = config.bloom.enabled
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())
  }

  async start(progress) {
    const contentPromise = getContent()
    this.world = new World(this)
    await this.world.load(progress)
    this.player = new Player(this, this.world)
    await this.player.load()
    progress('Waking the villagers', 0.96)
    this.villagers = new Villagers(this)
    await this.villagers.load((await contentPromise).villagers || [])
    progress('Waking the physics', 0.98)
    this.physics = new Physics(this)
    await this.physics.init(this.world)
    this.leaves = createLeaves(this.quality === 'high' ? 320 : 160)
    this.scene.add(this.leaves.mesh)
    this.createShards()
    this.interactions = new Interactions(this)
    this.cameraRig.snap(this.player.position)
    this.renderer.shadowMap.needsUpdate = true
    await this.debug.ready
    this.setupDebug()
    progress('Ready', 1)
    this.renderer.setAnimationLoop(() => this.tick())
    if (!this.debug.active && !sessionStorage.getItem('aether-arrived')) { sessionStorage.setItem('aether-arrived', '1'); this.cutscene.arrival() }
  }

  createShards() {
    this.shards = SHARDS.map((s) => {
      const o = shard()
      o.userData.baseY = groundHeight(s.x, s.z) + 1.2
      o.position.set(s.x, o.userData.baseY, s.z)
      this.scene.add(o)
      return o
    })
    this.collected = 0
    this.hud.setShards(0, this.shards.length)
  }

  updateShards(t) {
    const p = this.player.position
    for (const o of this.shards) {
      if (!o.visible) continue
      o.userData.update(t)
      if (Math.hypot(o.position.x - p.x, o.position.z - p.z) < 1.4 && Math.abs(o.position.y - p.y - 1) < 2) {
        o.visible = false
        this.collected++
        this.audio.sfx('pickup')
        this.hud.setShards(this.collected, this.shards.length)
        this.hud.toast(this.collected === this.shards.length ? 'All rune shards found! You are a true AETHER explorer.' : `Rune shard found (${this.collected}/${this.shards.length})`)
      }
    }
  }

  tick() {
    this.timer.update()
    const dt = Math.min(this.timer.getDelta(), 1 / 20)
    const t = this.timer.getElapsed()
    this.player.update(dt, t)
    this.physics.update(dt, this.player.position)
    this.world.update(t, dt, this.player.position)
    this.villagers.update(dt, t)
    this.interactions.update(dt, t)
    this.updateShards(t)
    this.leaves.update(t, dt, this.player.position, config.grass.wind)
    this.cutscene.update(dt)
    this.cameraRig.update(dt, this.player.position)
    this.composer.render()
    if (this.debug.fps) {
      this.frames = (this.frames || 0) + 1
      this.fpsTime = (this.fpsTime || 0) + dt
      if (this.fpsTime > 0.5) { this.debug.fps.fps = Math.round(this.frames / this.fpsTime); this.frames = 0; this.fpsTime = 0 }
    }
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(innerWidth, innerHeight)
    this.composer.setSize(innerWidth, innerHeight)
  }

  setupDebug() {
    const d = this.debug
    if (!d.active) return
    const shadows = () => { this.renderer.shadowMap.needsUpdate = true }
    const r = d.folder('Renderer')
    r.add(config.renderer, 'exposure', 0.3, 2.5, 0.01).onChange((v) => { this.renderer.toneMappingExposure = v })
    r.add({ quality: this.quality }, 'quality', ['high', 'low']).name('quality (reload)').onChange((v) => { config.quality = v; location.reload() })

    const f = d.folder('Fog')
    f.addColor(config.fog, 'color').onChange((v) => this.scene.fog.color.set(v))
    f.add(config.fog, 'near', 0, 200, 1).onChange((v) => { this.scene.fog.near = v })
    f.add(config.fog, 'far', 20, 400, 1).onChange((v) => { this.scene.fog.far = v })

    const s = d.folder('Sky')
    for (const k of ['top', 'middle', 'horizon']) s.addColor(config.sky, k).onChange(() => this.world.sky.applyConfig())
    s.add(config.sky, 'stars', 0, 3, 0.01).onChange(() => this.world.sky.applyConfig())

    const l = d.folder('Lights')
    const L = config.lights
    l.addColor(L, 'hemiSky').onChange((v) => this.hemi.color.set(v))
    l.addColor(L, 'hemiGround').onChange((v) => this.hemi.groundColor.set(v))
    l.add(L, 'hemiIntensity', 0, 4, 0.01).onChange((v) => { this.hemi.intensity = v })
    l.addColor(L, 'moonColor').onChange((v) => this.moon.color.set(v))
    l.add(L, 'moonIntensity', 0, 6, 0.01).onChange((v) => { this.moon.intensity = v })
    for (const k of ['moonX', 'moonY', 'moonZ']) l.add(L, k, -100, 100, 1).onChange(() => { this.moon.position.set(L.moonX, L.moonY, L.moonZ); shadows() })
    l.addColor(L, 'fillColor').onChange((v) => this.fill.color.set(v))
    l.add(L, 'fillIntensity', 0, 3, 0.01).onChange((v) => { this.fill.intensity = v })

    const g = d.folder('Grass')
    const G = config.grass, apply = () => this.world.grass.applyConfig()
    g.add(G, 'height', 0.2, 2.5, 0.01).onChange(apply)
    g.add(G, 'width', 0.03, 0.4, 0.005).onChange(apply)
    g.add(G, 'wind', 0, 1.5, 0.01).onChange(apply)
    g.add(G, 'windSpeed', 0, 4, 0.01).onChange(apply)
    for (const k of ['base', 'mid', 'tip', 'magicTip']) g.addColor(G, k).onChange(apply)
    g.add(G, 'magicAmount', 0, 0.5, 0.005).onChange(apply)
    g.add(G, 'magicGlow', 0, 5, 0.05).onChange(apply)
    g.add(G, 'playerBend', 0, 2, 0.01).onChange(apply)
    g.add(G, 'density', 0.1, 2, 0.05).name('density (rebuild)').onFinishChange(() => this.world.buildGrass())

    const w = d.folder('Water')
    for (const k of ['deep', 'shallow', 'foam']) w.addColor(config.water, k).onChange(() => this.world.water.applyConfig())
    w.add(config.water, 'speed', 0, 4, 0.01)

    const b = d.folder('Bloom')
    b.add(config.bloom, 'enabled').onChange((v) => { this.bloom.enabled = v })
    b.add(config.bloom, 'strength', 0, 3, 0.01).onChange((v) => { this.bloom.strength = v })
    b.add(config.bloom, 'radius', 0, 1.5, 0.01).onChange((v) => { this.bloom.radius = v })
    b.add(config.bloom, 'threshold', 0, 2, 0.01).onChange((v) => { this.bloom.threshold = v })

    const c = d.folder('Camera')
    c.add(config.camera, 'fov', 20, 80, 1)
    c.add(config.camera, 'distance', 6, 60, 0.5)
    c.add(config.camera, 'height', 3, 50, 0.5)
    c.add(config.camera, 'followSpeed', 0.5, 12, 0.1)

    const p = d.folder('Player')
    for (const [k, a, z] of [['walkSpeed', 1, 15], ['runSpeed', 2, 25], ['acceleration', 1, 30], ['turnSpeed', 1, 30], ['jump', 2, 15], ['gravity', 5, 50]]) p.add(config.player, k, a, z, 0.1)
    p.add({ teleport: () => { this.player.position.set(0, 2, 40) } }, 'teleport').name('back to spawn')
    p.add({ sword: () => { const z = this.world.zones.find((z) => z.def.action === 'pullSword'); if (z) this.interactions.pullSword(z) } }, 'sword').name('pull the sword')
    p.add({ cut: () => this.cutscene.arrival() }, 'cut').name('replay arrival cutscene')
  }
}
