// The #debug panel: every number in config.js, live, plus shortcuts for testing.
// "Copy settings" gives you the config as text to paste into config.js.
import * as THREE from 'three'
import { config, TIMES } from './config.js'
import { BIOMES, biomeColors } from '../world/biomes.js'
import { SHARDS } from '../world/layout.js'
import { progress } from './progress.js'

const KEY = 'aether-debug'

export function buildDebugPanel(game) {
  const factory = structuredClone(config)
  const gui = (game.debug.gui = new game.debug.GUI({ title: 'AETHER debug', width: 310 }))
  const lights = () => game.applyLights(), grass = () => game.world.grass.applyConfig()

  // what is happening right now
  const stats = { fps: 0, ms: 0, calls: 0, triangles: '', place: '' }
  const live = gui.addFolder('Now')
  for (const k of Object.keys(stats)) live.add(stats, k).listen().disable()
  let frames = 0, time = 0, work = 0
  const info = game.renderer.info
  info.autoReset = false
  const render = game.step.bind(game)
  game.step = (dt) => { info.reset(); const s = performance.now(); render(dt); work += performance.now() - s }
  game.debug.frame = (g, dt) => {
    frames++; time += dt
    if (time < 0.5) return
    const p = g.player.position
    stats.fps = Math.round(frames / time); stats.ms = +(work / frames).toFixed(1); stats.calls = info.render.calls
    stats.triangles = `${(info.render.triangles / 1e6).toFixed(2)} M`; stats.place = `${g.biome?.name || ''} ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`
    frames = time = work = 0
  }

  const mood = gui.addFolder('Mood')
  mood.add(config, 'time', Object.keys(TIMES)).name('time of day').onChange((n) => { game.setTime(n); refresh() })
  mood.add(config.renderer, 'exposure', 0.4, 2, 0.01).onChange(lights)
  const weather = { land: 'follow the hero' }
  mood.add(weather, 'land', ['follow the hero', ...BIOMES.map((b) => b.id)]).name('weather of').onChange((id) => { game.world.effects.forceWeather = BIOMES.find((b) => b.id === id)?.weather || null })

  const fog = gui.addFolder('Fog').close()
  fog.addColor(config.fog, 'color')
  fog.add(config.fog, 'density', 0, 0.06, 0.001); fog.add(config.fog, 'start', 0, 90, 1); fog.add(config.fog, 'mist', 0, 1.5, 0.01).name('ground mist')
  fog.add(config.fog, 'mistHeight', 0, 10, 0.1); fog.add(config.fog, 'noise', 0, 1, 0.01); fog.add(config.fog, 'speed', 0, 4, 0.05); fog.add(config.fog, 'zoneTint', 0, 1, 0.01).name('land tint')
  const lands = fog.addFolder('Colour in each land').close()
  BIOMES.forEach((b, i) => lands.addColor(biomeColors[i], 'fog').name(b.name))

  const L = config.lights, light = gui.addFolder('Light and sky').close()
  for (const k of ['moonColor', 'hemiSky', 'hemiGround', 'fillColor']) light.addColor(L, k).onChange(lights)
  light.add(L, 'moonIntensity', 0, 6, 0.05).onChange(lights); light.add(L, 'hemiIntensity', 0, 4, 0.05).onChange(lights); light.add(L, 'fillIntensity', 0, 3, 0.05).onChange(lights); light.add(L, 'rim', 0, 1.5, 0.01).onChange(lights)
  for (const k of ['moonX', 'moonY', 'moonZ']) light.add(L, k, k === 'moonY' ? 10 : -80, 80, 1).onChange(lights)
  for (const k of ['top', 'middle', 'horizon']) light.addColor(config.sky, k).name(`sky ${k}`).onChange(lights)
  light.add(config.sky, 'stars', 0, 3, 0.05).onChange(lights)

  const glow = gui.addFolder('Glow').close(), bloom = () => { const b = config.bloom; Object.assign(game.bloom, { strength: b.strength, radius: b.radius, threshold: b.threshold, enabled: b.enabled }) }
  glow.add(config.bloom, 'enabled').onChange(bloom); glow.add(config.bloom, 'strength', 0, 2, 0.01).onChange(bloom); glow.add(config.bloom, 'radius', 0, 1, 0.01).onChange(bloom); glow.add(config.bloom, 'threshold', 0, 2, 0.01).onChange(bloom)

  const land = gui.addFolder('Grass').close()
  land.add(config.grass, 'density', 0, 1.5, 0.05).onFinishChange(() => { game.world.buildGrass(); game.shadowFor = null })
  land.add(config.grass, 'height', 0.1, 2, 0.01).onChange(grass); land.add(config.grass, 'width', 0.05, 0.5, 0.01).onChange(grass); land.add(config.grass, 'wind', 0, 1.5, 0.01).onChange(grass); land.add(config.grass, 'windSpeed', 0, 4, 0.05).onChange(grass)
  land.add(config.grass, 'magicAmount', 0, 0.4, 0.005).name('glowing tips').onChange(grass); land.add(config.grass, 'magicGlow', 0, 5, 0.1).onChange(grass)

  const cam = gui.addFolder('Camera').close()
  cam.add(config.camera, 'fov', 20, 75, 1); cam.add(config.camera, 'distance', 8, 60, 0.5); cam.add(config.camera, 'height', 2, 50, 0.5); cam.add(config.camera, 'followSpeed', 0.5, 12, 0.1); cam.add(config.camera, 'lookAhead', 0, 1, 0.01)
  const hero = gui.addFolder('Hero').close()
  for (const [k, a, b] of [['walkSpeed', 1, 15], ['runSpeed', 2, 25], ['travelSpeed', 4, 30], ['acceleration', 1, 20], ['friction', 1, 20], ['jump', 2, 20], ['gravity', 5, 50], ['lean', 0, 0.2]]) hero.add(config.player, k, a, b, b > 1 ? 0.1 : 0.005)
  hero.add(config.spells, 'regen', 0, 100, 1).name('mana per second')

  // shortcuts
  const zones = game.world.zones, visit = { place: '' }
  const jump = (x, z) => { game.player.cancelTravel(); game.player.position.set(x, 4, z); game.player.velocity.set(0, 0, 0); game.cameraRig.snap(game.player.position) }
  const test = gui.addFolder('Shortcuts')
  test.add(visit, 'place', ['', ...BIOMES.map((b) => b.name), ...zones.map((z) => z.def.title)]).name('jump to').onChange((n) => {
    const b = BIOMES.find((q) => q.name === n), z = zones.find((q) => q.def.title === n)
    if (z) jump(z.def.x + Math.sin(z.def.rotation || 0) * (z.def.front || 4), z.def.z + Math.cos(z.def.rotation || 0) * (z.def.front || 4))
    else if (b) jump(b.id === 'heart' ? 0 : b.x * 0.85, b.id === 'heart' ? 12 : b.z * 0.85)
  })
  const c = game.cutscene, find = (id) => zones.find((z) => z.def.id === id), magician = () => game.villagers.list.find((n) => n.magician)
  const films = { arrival: () => c.arrival(), 'pull the sword': () => c.pullSword(find('members')), magician: () => magician() && c.magician(magician()), finale: () => c.finale(), portal: () => c.portal(find('contact')) }
  const film = test.addFolder('Play a cutscene').close()
  for (const [k, f] of Object.entries(films)) film.add({ f }, 'f').name(k)
  const next = { i: 0 }
  const act = {
    sword: () => c.takeSword(find('members')), spells: () => game.spells.unlock(),
    shard: () => { const s = SHARDS[next.i++ % SHARDS.length]; jump(s.x + 2.4, s.z) },
    colliders: () => showColliders(game), reset: () => { progress.reset(); location.reload() },
  }
  test.add(act, 'sword').name('get the sword'); test.add(act, 'spells').name('learn the spells'); test.add(act, 'shard').name('next rune shard'); test.add(act, 'colliders').name('show / hide colliders'); test.add(act, 'reset').name('forget my progress')

  // keeping your changes
  const clean = () => { const out = structuredClone(config); return out }
  const save = {
    copy: async () => { const text = JSON.stringify(clean(), null, 2); try { await navigator.clipboard.writeText(text); game.hud.toast('Settings copied. Paste them into src/game/config.js') } catch { console.log(text); game.hud.toast('Settings printed in the console') } },
    keep: () => { localStorage.setItem(KEY, JSON.stringify(clean())); game.hud.toast('Kept in this browser. Only the debug view uses them.') },
    reset: () => { localStorage.removeItem(KEY); load(factory); game.hud.toast('Back to config.js') },
  }
  gui.add(save, 'copy').name('Copy settings'); gui.add(save, 'keep').name('Keep in this browser'); gui.add(save, 'reset').name('Reset')
  const refresh = () => gui.controllersRecursive().forEach((q) => q.updateDisplay())
  const load = (data) => { for (const [k, v] of Object.entries(data)) if (typeof v === 'object' && config[k]) Object.assign(config[k], v); else if (k === 'time') config.time = v; lights(); grass(); bloom(); refresh() }
  try { const kept = JSON.parse(localStorage.getItem(KEY)); if (kept) load(kept) } catch { /* ignore a broken save */ }
}

function showColliders(game) {
  if (game.colliderView) { game.scene.remove(game.colliderView); game.colliderView = null; return }
  const list = game.world.colliders, m = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ff4d6d', wireframe: true }), list.length), M = new THREE.Matrix4()
  list.forEach((c, i) => { const h = Math.min(c.top ?? 3, 3); m.setMatrixAt(i, M.makeScale(c.r, h, c.r).setPosition(c.x, (c.top ?? 3) - h / 2, c.z)) })
  m.frustumCulled = false
  game.scene.add((game.colliderView = m))
}
