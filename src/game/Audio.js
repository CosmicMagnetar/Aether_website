// Music and sound. The soundtrack is an original waltz made for AETHER by
// scripts/music.mjs (public/audio/theme.mp3); swap the file, or MUSIC_FILE, for your own.
// Sound effects are synthesised here, so there is nothing else to download. Browsers
// only allow sound after a click or key press. Toggle with the speaker button or L.
const MUSIC_FILE = `${import.meta.env.BASE_URL}audio/theme.mp3`
const LEVEL = 0.55
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12)

export class Audio {
  constructor() {
    this.enabled = localStorage.getItem('aether-sound') !== 'off'
    this.ctx = null
    this.button = document.getElementById('sound-toggle')
    this.button?.addEventListener('click', (e) => { e.stopPropagation(); this.toggle() })
    addEventListener('keydown', (e) => { if (e.code === 'KeyL' && !e.target.closest?.('input,textarea')) this.toggle() })
    const unlock = () => { if (this.enabled) this.start(); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock) }
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock)
    this.render()
  }

  render() { if (this.button) { this.button.setAttribute('aria-label', this.enabled ? 'Mute sound' : 'Turn sound on'); this.button.classList.toggle('off', !this.enabled) } }

  toggle() {
    this.enabled = !this.enabled
    localStorage.setItem('aether-sound', this.enabled ? 'on' : 'off')
    if (this.enabled) this.start()
    if (this.master) this.master.gain.setTargetAtTime(this.enabled ? LEVEL : 0, this.ctx.currentTime, 0.3)
    if (this.audioEl) this.enabled ? this.audioEl.play() : this.audioEl.pause()
    this.render()
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return }
    this.ctx = new AudioContext()
    this.master = this.ctx.createGain(); this.master.gain.value = 0; this.master.connect(this.ctx.destination)
    this.master.gain.setTargetAtTime(LEVEL, this.ctx.currentTime, 1.5)
    // shared reverb-ish delay
    const delay = this.ctx.createDelay(); delay.delayTime.value = 0.42
    const fb = this.ctx.createGain(); fb.gain.value = 0.38
    const wet = this.ctx.createGain(); wet.gain.value = 0.35
    delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(this.master)
    this.send = delay
    this.audioEl = new window.Audio(MUSIC_FILE); this.audioEl.loop = true
    this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = this.musicVolume ?? 0.6
    this.ctx.createMediaElementSource(this.audioEl).connect(this.musicGain); this.musicGain.connect(this.master)
    this.audioEl.play().catch(() => {})
    this.ambience()
  }

  setMusicVolume(v) { this.musicVolume = v; this.musicGain?.gain.setTargetAtTime(v, this.ctx.currentTime, 0.2) }

  /** Soft wind that never quite repeats; louder in the frost and near the edge */
  ambience() {
    const ctx = this.ctx, len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0)
    for (let i = 0, b = 0; i < len; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3.5 * Math.min(1, i / 4000, (len - i) / 4000) }
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), depth = ctx.createGain()
    this.wind = ctx.createGain(); this.wind.gain.value = 0.05
    src.buffer = buf; src.loop = true; f.type = 'bandpass'; f.frequency.value = 480; f.Q.value = 0.6
    lfo.frequency.value = 0.07; depth.gain.value = 260; lfo.connect(depth); depth.connect(f.frequency); lfo.start()
    src.connect(f); f.connect(this.wind); this.wind.connect(this.master); src.start()
  }
  setWind(v) { this.wind?.gain.setTargetAtTime(v, this.ctx.currentTime, 1.5) }

  /** A pitched thump or swoop */
  tone(from, to, dur, vol = 0.2, type = 'sine', delay = 0) {
    const ctx = this.ctx, t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain()
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur)
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05)
  }

  bell(freq, t = this.ctx.currentTime, vol = 0.08) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain()
    o.type = 'triangle'; o.frequency.value = freq
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 2)
    o.connect(g); g.connect(this.master); g.connect(this.send); o.start(t); o.stop(t + 2.1)
  }

  noise(duration, { freq = 1200, q = 1, vol = 0.2, type = 'bandpass', sweep = 0 } = {}) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * duration)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    src.buffer = buf; f.type = type; f.frequency.value = freq; f.Q.value = q
    if (sweep) f.frequency.linearRampToValueAtTime(freq + sweep, ctx.currentTime + duration)
    g.gain.value = vol; src.connect(f); f.connect(g); g.connect(this.master); src.start()
  }

  sfx(name, k = 1) {
    if (!this.ctx || !this.enabled) return
    const chime = (notes, gap = 0.08, vol = 0.1, delay = 0) => notes.forEach((m, i) => this.bell(hz(m), this.ctx.currentTime + delay + i * gap, vol))
    const r = 0.9 + Math.random() * 0.2
    switch (name) {
      case 'step': return this.noise(0.07, { freq: 420 * r, q: 0.7, vol: 0.09 * k, type: 'lowpass' })
      case 'stepWood': this.tone(190 * r, 120, 0.07, 0.07 * k, 'triangle'); return this.noise(0.04, { freq: 1400, vol: 0.05 * k })
      case 'stepSnow': return this.noise(0.12, { freq: 2300 * r, q: 0.5, vol: 0.06 * k })
      case 'swing': return this.noise(0.25, { freq: 600, sweep: 2400, q: 2, vol: 0.25 })
      case 'hit': this.tone(190, 60, 0.16, 0.3); return this.noise(0.12, { freq: 900, q: 0.8, vol: 0.3 })
      case 'break': this.noise(0.4, { freq: 900, q: 0.5, vol: 0.4 }); return this.noise(0.25, { freq: 200, vol: 0.4, type: 'lowpass' })
      case 'bonk': this.tone(320, 110, 0.18, 0.28, 'triangle'); return this.noise(0.08, { freq: 500, vol: 0.2 })
      case 'boom': this.tone(130, 32, 0.6, 0.5); return this.noise(0.7, { freq: 420, q: 0.4, vol: 0.45, type: 'lowpass' })
      case 'splash': return this.noise(0.6, { freq: 1500, sweep: -900, q: 0.5, vol: 0.35 })
      case 'jump': return this.tone(260, 480, 0.14, 0.07, 'triangle')
      case 'land': this.tone(120, 50, 0.12, 0.22 * k); return this.noise(0.12, { freq: 300, vol: 0.2 * k, type: 'lowpass' })
      case 'bounce': this.tone(180, 720, 0.28, 0.2, 'triangle'); return chime([79, 86], 0.06, 0.05)
      case 'geyser': return this.noise(1.1, { freq: 500, sweep: 1500, q: 0.5, vol: 0.3 * k })
      case 'ward': return chime([84, 91, 96], 0.05, 0.06)
      case 'pickup': return chime([76, 81, 88], 0.08, 0.1)
      case 'talk': return chime([72, 74], 0.06, 0.05)
      case 'open': return chime([74, 81], 0.05, 0.05)
      case 'close': return chime([81, 74], 0.05, 0.035)
      case 'go': return chime([69, 76], 0.07, 0.05)
      case 'land-name': return chime([57, 64, 69], 0.12, 0.05)
      case 'fizzle': return this.noise(0.2, { freq: 1800, sweep: -1200, q: 3, vol: 0.12 })
      case 'spell-ember': this.noise(0.4, { freq: 300, sweep: 1600, q: 0.8, vol: 0.3 }); return this.tone(180, 420, 0.25, 0.1, 'sawtooth')
      case 'spell-gale': return this.noise(0.9, { freq: 300, sweep: 1900, q: 1.4, vol: 0.4 })
      case 'spell-bloom': return chime([69, 74, 78, 81, 86, 90], 0.07, 0.07)
      case 'spell-feather': this.noise(0.6, { freq: 900, sweep: 1700, q: 1, vol: 0.18 }); return chime([81, 88, 93], 0.1, 0.05)
      case 'sword': this.noise(2.2, { freq: 200, sweep: 3000, q: 3, vol: 0.18 }); return chime([57, 64, 69, 73, 76], 0.38, 0.07)
      case 'shine': this.tone(90, 45, 0.9, 0.3); return chime([69, 73, 76, 81, 85, 88, 93], 0.06, 0.1)
      case 'portal': this.noise(1.9, { freq: 160, sweep: 900, q: 2, vol: 0.28 }); return chime([52, 59, 64, 71], 0.22, 0.07)
      case 'firework': this.tone(150, 50, 0.3, 0.12); return this.noise(0.5, { freq: 2400, sweep: -1600, q: 0.6, vol: 0.12 })
    }
  }
}
