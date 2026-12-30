// The map: a painted plan of the island drawn from the same data as the ground.
// Pick a place and the hero runs there.
import { ISLAND, PATHS, RIVER, ZONES, INNER_RING_PATH } from '../world/layout.js'
import { islandEdgeRadius } from '../world/terrainData.js'
import { BIOMES, biomeWeights, biomeColors } from '../world/biomes.js'

const R = ISLAND.radius + ISLAND.edgeNoise + 3
const pct = (v) => `${((v / R) * 0.5 + 0.5) * 100}%`

function paint() {
  const S = 220, small = document.createElement('canvas')
  small.width = small.height = S
  const sx = small.getContext('2d'), img = sx.createImageData(S, S)
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = (i / S * 2 - 1) * R, z = (j / S * 2 - 1) * R
    if (Math.hypot(x, z) > islandEdgeRadius(x, z)) continue
    const w = biomeWeights(x, z), o = (j * S + i) * 4
    let r = 0, g = 0, b = 0
    w.forEach((k, n) => { const c = biomeColors[n].ground, d = biomeColors[n].ground2; r += (c.r + d.r) * 0.5 * k; g += (c.g + d.g) * 0.5 * k; b += (c.b + d.b) * 0.5 * k })
    const gam = (v) => 255 * Math.pow(v, 1 / 2.2)
    img.data.set([gam(r), gam(g), gam(b), 255], o)
  }
  sx.putImageData(img, 0, 0)
  const C = 1100, c = document.createElement('canvas'), x = c.getContext('2d')
  c.width = c.height = C
  const P = (v) => ((v / R) * 0.5 + 0.5) * C, L = (v) => (v / R) * 0.5 * C
  x.beginPath()
  for (let i = 0; i <= 200; i++) { const a = (i / 200) * Math.PI * 2, r = islandEdgeRadius(Math.cos(a), Math.sin(a)); x.lineTo(P(Math.cos(a) * r), P(Math.sin(a) * r)) }
  x.closePath()
  x.shadowColor = 'rgba(8,10,40,.65)'; x.shadowBlur = 40; x.shadowOffsetY = 18; x.fillStyle = '#3d3a6b'; x.fill(); x.shadowColor = 'transparent'
  x.save(); x.clip(); x.imageSmoothingQuality = 'high'; x.drawImage(small, 0, 0, C, C)
  x.strokeStyle = '#5cc4f2'; x.lineWidth = L(RIVER.halfWidth * 2); x.beginPath(); x.arc(P(0), P(0), L(RIVER.center), 0, 7); x.stroke()
  x.lineCap = x.lineJoin = 'round'
  for (const [color, grow] of [['rgba(40,25,50,.3)', 1.6], ['#f0dcb4', 0]]) {
    x.strokeStyle = color
    for (const p of PATHS) { x.lineWidth = L(p.width + grow); x.beginPath(); p.points.forEach(([a, b]) => x.lineTo(P(a), P(b))); x.stroke() }
    x.lineWidth = L(INNER_RING_PATH.width + grow); x.beginPath(); x.arc(P(0), P(0), L(INNER_RING_PATH.radius), 0, 7); x.stroke()
  }
  x.restore()
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 3; x.stroke()
  return c
}

export class IslandMap {
  constructor(game) {
    this.game = game
    this.el = document.getElementById('map')
    this.open = false
    document.getElementById('map-toggle').addEventListener('click', () => this.toggle())
    addEventListener('keydown', (e) => {
      if (e.target.closest?.('input,textarea') || game.cutscene.playing) return
      if (e.code === 'KeyM') this.toggle()
      if (e.code === 'Escape' && this.open) this.toggle(false)
    })
    this.el.addEventListener('click', (e) => { if (e.target === this.el) this.toggle(false) })
  }

  build() {
    this.el.innerHTML = '<div class="sheet glass"><header><h2>The island</h2><button class="close" type="button" aria-label="Close">✕</button></header><div class="chart"><i class="me"></i></div><ol></ol></div>'
    this.el.querySelector('.close').addEventListener('click', () => this.toggle(false))
    const chart = this.el.querySelector('.chart'), list = this.el.querySelector('ol')
    chart.prepend(paint())
    for (const b of BIOMES) {
      const s = document.createElement('span')
      s.className = 'land'; s.textContent = b.name; s.style.left = pct(b.x); s.style.top = pct(b.z + (b.id === 'heart' ? -13 : b.z < 0 ? -11 : 13))
      chart.append(s)
    }
    ZONES.forEach((z, i) => {
      const go = () => { this.toggle(false); this.game.interactions.goTo(z.id) }
      const pin = document.createElement('button')
      pin.type = 'button'; pin.className = 'pin'; pin.style.left = pct(z.x); pin.style.top = pct(z.z); pin.textContent = i + 1; pin.setAttribute('aria-label', z.title)
      const li = document.createElement('li'), b = document.createElement('button')
      b.type = 'button'
      const n = document.createElement('i'), t = document.createElement('b'), s = document.createElement('span')
      n.textContent = i + 1; t.textContent = z.title; s.textContent = z.subtitle; b.append(n, t, s); li.append(b); list.append(li)
      const hot = (on) => { pin.classList.toggle('hot', on); b.classList.toggle('hot', on) }
      for (const el of [pin, b]) { el.addEventListener('click', go); el.addEventListener('pointerenter', () => hot(true)); el.addEventListener('pointerleave', () => hot(false)); el.addEventListener('focus', () => hot(true)); el.addEventListener('blur', () => hot(false)) }
      chart.append(pin)
    })
    this.me = this.el.querySelector('.me')
    this.built = true
  }

  toggle(on = !this.open) {
    if (on && document.body.classList.contains('screen-open')) return
    if (on && !this.built) this.build()
    this.open = on
    this.el.classList.toggle('visible', on)
    if (on) { const p = this.game.player; this.me.style.left = pct(p.position.x); this.me.style.top = pct(p.position.z); this.me.style.rotate = `${Math.PI - p.yaw}rad`; this.el.querySelector('.close').focus() }
    this.game.audio.sfx(on ? 'open' : 'close')
  }
}
