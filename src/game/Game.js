// The engine: renderer, scene, lights, post-processing (bloom), loop.
// World = what's in the scene, Player = you, Interactions = zones and screens.
import '../world/fog.js' // first: it rewrites the fog shader for every material
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { config, TIMES, QUALITY_PRESETS, detectQuality } from './config.js'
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
import { Spells } from './Spells.js'
import { progress as saved } from './progress.js'
import { getContent } from '../content/api.js'
import { SHARDS, ZONES } from '../world/layout.js'
import { groundHeight } from '../world/terrainData.js'
import { biomeAt, biomeColors, BIOMES } from '../world/biomes.js'
import { updateFog } from '../world/fog.js'
import { shared } from '../world/shared.js'
import { loadModel, Animator } from '../models/ModelLibrary.js'
import { buildDebugPanel } from './debugPanel.js'

export class Game {
  constructor(container) {
    this.container = container
    this.config = config
    this.quality = detectQuality()
    this.preset = QUALITY_PRESETS[this.quality]
    this.debug = new Debug()
    this.inputs = new Inputs()
    this.audio = new Audio()
    this.hud = new Hud(this)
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
    this.scene.fog = new THREE.Fog('#7a6cc4', 1, 100) // only switches fog on; fog.js does the work
    this.camera = new THREE.PerspectiveCamera(config.camera.fov, innerWidth / innerHeight, 0.1, 900)
    this.cameraRig = new CameraRig(this.camera, this.renderer.domElement)
    this.setupLights()
    this.setupPost()

    this.timer = new THREE.Timer()
    this.timer.connect(document)
    addEventListener('resize', () => this.resize())
  }

  setupLights() {
    this.hemi = new THREE.HemisphereLight()
    this.moon = new THREE.DirectionalLight()
    this.moon.castShadow = true
    const s = this.moon.shadow
    s.mapSize.setScalar(this.preset.shadowMap)
    Object.assign(s.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 260 })
    s.camera.updateProjectionMatrix()
    s.bias = -0.0005; s.normalBias = 0.06
    this.fill = new THREE.DirectionalLight()
    this.fill.position.set(40, 14, -30)
    this.scene.add(this.hemi, this.moon, this.fill)
    // something shiny for metal to reflect: a tiny painted sky
    const env = new THREE.Scene(), pm = new THREE.PMREMGenerator(this.renderer)
    env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 p; void main() { vec3 d = normalize(p); vec3 c = mix(vec3(0.55, 0.35, 0.5), vec3(0.3, 0.35, 0.8), smoothstep(-0.2, 0.7, d.y)); c = mix(vec3(0.14, 0.12, 0.2), c, smoothstep(-0.3, 0.0, d.y)); c += vec3(3.0, 2.3, 1.7) * smoothstep(0.86, 0.97, dot(d, normalize(vec3(-0.5, 0.7, 0.5)))); gl_FragColor = vec4(c, 1.0); }' })))
    this.scene.environment = pm.fromScene(env, 0.04).texture
    pm.dispose()
    // a few real lights where the magic is strongest
    const zone = (id) => ZONES.find((z) => z.id === id)
    for (const [id, y, c, i, d] of [['contact', 4, '#b26bff', 60, 20], ['achievements', 3, '#ff7a2f', 45, 16], ['lounge', 1.6, '#ff9a3d', 34, 14], ['members', 2.6, '#6fd8ff', 16, 9]]) {
      const l = new THREE.PointLight(c, i, d, 1.7), z = zone(id)
      l.position.set(z.x, groundHeight(z.x, z.z) + y, z.z)
      this.scene.add(l)
    }
    this.applyLights()
  }

  /** Reads the light, sky and exposure settings again after they change */
  applyLights() {
    const L = config.lights
    this.hemi.color.set(L.hemiSky); this.hemi.groundColor.set(L.hemiGround); this.hemi.intensity = L.hemiIntensity
    this.moon.color.set(L.moonColor); this.moon.intensity = L.moonIntensity; this.moon.position.set(L.moonX, L.moonY, L.moonZ)
    this.fill.color.set(L.fillColor); this.fill.intensity = L.fillIntensity
    this.renderer.toneMappingExposure = config.renderer.exposure
    shared.uRim.value.set(this.hemi.color.r, this.hemi.color.g, this.hemi.color.b, L.rim)
    // the grass shader is unlit, so give it the sum of the lights on a flat field
    const sun = this.moon.color.clone().multiplyScalar(L.moonIntensity * 0.38)
    const shade = this.hemi.color.clone().multiplyScalar(L.hemiIntensity * 0.5).add(this.fill.color.clone().multiplyScalar(L.fillIntensity * 0.08))
    this.world?.grass?.setSun(sun, shade)
    this.world?.sky?.applyConfig()
    this.renderer.shadowMap.needsUpdate = true
  }
  /** Switch to one of the moods in config.js (TIMES) */
  setTime(name) {
    const T = TIMES[name]
    if (!T) return
    config.time = name
    for (const [k, v] of Object.entries(T)) Object.assign(config[k], structuredClone(v))
    this.applyLights()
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
    this.player = new Player(this, this.world)
    await this.world.load(progress)
    await this.player.load()
    this.spells = new Spells(this)
    this.villagers = new Villagers(this)
    this.applyLights()
    progress('Lighting the lanterns', 0.9)
    const content = await contentPromise
    this.applySettings(content.settings)
    this.physics = new Physics(this)
    await this.createShards()
    this.interactions = new Interactions(this)
    if (saved.sword) this.cutscene.takeSword(this.world.zones.find((z) => z.def.action === 'pullSword'))
    this.cameraRig.snap(this.player.position)
    await this.debug.ready
    if (this.debug.active) buildDebugPanel(this)
    progress('Ready', 1)
    // compile shaders before the curtain lifts, so the first steps don't stutter
    await this.renderer.compileAsync(this.scene, this.camera).catch(() => {})
    this.timer.update()
    this.renderer.setAnimationLoop(() => this.tick())
    // far buildings, people, animals and the things you can knock over arrive once you can already play
    this.world.loadFar().then(() => this.villagers.load(content.villagers || [])).then(() => this.world.wildlife.load()).catch((err) => console.error('[people] could not load', err))
    this.physics.init(this.world).catch((err) => console.error('[physics] could not start', err))
    const intro = content.settings?.intro !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!this.debug.active && intro && !sessionStorage.getItem('aether-arrived')) { sessionStorage.setItem('aether-arrived', '1'); this.cutscene.arrival() }
  }

  /** Site-wide settings from the admin panel */
  applySettings(s) {
    if (!s) return
    if (TIMES[s.time]) this.setTime(s.time)
    if (Number.isFinite(s.fog)) config.fog.density *= Math.min(3, Math.max(0, s.fog))
    if (Number.isFinite(s.music)) this.audio.setMusicVolume(Math.min(1, Math.max(0, s.music)))
  }

  async createShards() {
    this.shards = await Promise.all(SHARDS.map(async (s, i) => {
      const { object, animations } = await loadModel('shard')
      const y = groundHeight(s.x, s.z) + (s.high || 0.9)
      object.position.set(s.x, y, s.z)
      object.visible = !saved.shards.includes(i)
      const anim = new Animator(object, animations)
      anim.play('idle', 0)
      this.scene.add(object)
      return { object, anim, i }
    }))
    this.collected = this.shards.filter((s) => !s.object.visible).length
    this.hud.setShards(this.collected, this.shards.length)
  }

  updateShards(dt) {
    const p = this.player.position
    for (const { object: o, anim, i } of this.shards) {
      if (!o.visible) continue
      const d = Math.hypot(o.position.x - p.x, o.position.z - p.z)
      if (d < 45) anim.update(dt)
      if (d < 1.5 && Math.abs(o.position.y - p.y - 0.7) < 1.9 && !this.cutscene.playing) {
        o.visible = false
        saved.shards.push(i); saved.save()
        this.collected++
        this.audio.sfx('pickup')
        this.world.effects.burst(o.position, { count: 40, color: '#8fe9ff', glow: 2.4, speed: 5, up: 2, size: 0.28, life: 0.9 })
        this.hud.setShards(this.collected, this.shards.length, true)
        if (this.collected === this.shards.length) this.cutscene.finale().then(() => this.hud.toast('All twelve rune shards found. The island is whole again.', 6000))
        else this.hud.toast(`Rune shard ${this.collected} of ${this.shards.length}`)
      }
    }
  }

  /** Fog colour, wind and the banner follow the land you are in */
  updateBiome(t, dt) {
    const p = this.player.position, b = biomeAt(p.x, p.z)
    updateFog(t, dt, biomeColors[BIOMES.indexOf(b)].fog, this.cameraRig.shot ? Math.max(0, this.camera.position.length() - 60) : 0)
    if (b === this.biome || this.cutscene.playing) { this.biomeT = 0; return }
    this.biomeT = (this.biomeT || 0) + dt
    if (this.biomeT < 0.7) return // no flicker when walking along a border
    if (this.biome && !document.body.classList.contains('screen-open')) { this.hud.enter(b); this.audio.sfx('land-name') }
    this.biome = b
    this.audio.setWind(b.id === 'frost' ? 0.2 : b.id === 'ruins' || b.id === 'amethyst' ? 0.11 : 0.05)
  }

  tick() {
    this.timer.update()
    const dt = Math.min(this.timer.getDelta(), 1 / 20)
    this.step(dt)
    this.debug.frame(this, dt)
  }

  step(dt) {
    const t = (this.time = (this.time || 0) + dt)
    shared.uTime.value = t
    this.player.update(dt, t)
    this.physics.update(dt, this.player.position)
    this.world.update(t, dt)
    this.villagers.update(dt, t)
    this.interactions.update(dt, t)
    this.spells.update(dt, t)
    this.updateShards(dt)
    this.updateBiome(t, dt)
    this.cutscene.update(dt)
    this.cameraRig.update(dt, this.player.position, this.player.velocity)
    // tell the shaders where the hero is on screen, for the see-through circle
    this.camera.updateMatrixWorld()
    const h = V.copy(this.player.position); h.y += 1
    const depth = -h.clone().applyMatrix4(this.camera.matrixWorldInverse).z
    h.project(this.camera)
    const cine = this.cameraRig.shot || this.cameraRig.focus
    shared.uHero.value.set(h.x * 0.5 + 0.5, h.y * 0.5 + 0.5, cine ? -99 : depth, 0)
    this.renderer.getDrawingBufferSize(S)
    shared.uView.value.set(S.x, S.y, 0, 0)
    this.composer.render()
    if (this.moon.shadow.map && this.shadowFor !== this.world.grass) { this.shadowFor = this.world.grass; this.shadowFor.setShadow(this.moon) }
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(innerWidth, innerHeight)
    this.composer.setSize(innerWidth, innerHeight)
  }
}
const V = new THREE.Vector3(), S = new THREE.Vector2()
