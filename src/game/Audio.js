// Background music and sound effects made with the Web Audio API, so there are
// no audio files to download. A soft pad chord progression with twinkling notes,
// plus small effects (swing, pickup, sword pull, talk). Muted until the visitor
// clicks once (browsers require a gesture) and toggled with the speaker button or M.
// To use your own soundtrack, put an mp3 in public/audio/theme.mp3 and set MUSIC_FILE.
const MUSIC_FILE = null // e.g. '/audio/theme.mp3'

export class Audio {
  constructor() {
    this.enabled = localStorage.getItem('aether-sound') !== 'off'
    this.ctx = null
    this.button = document.getElementById('sound-toggle')
    this.button?.addEventListener('click', (e) => { e.stopPropagation(); this.toggle() })
    addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.target.closest?.('input,textarea')) this.toggle() })
    const unlock = () => { if (this.enabled) this.start(); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock) }
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock)
    this.render()
  }

  render() { if (this.button) { this.button.textContent = this.enabled ? '♪' : '♪̸'; this.button.setAttribute('aria-label', this.enabled ? 'Mute sound' : 'Turn sound on'); this.button.classList.toggle('off', !this.enabled) } }

  toggle() {
    this.enabled = !this.enabled
    localStorage.setItem('aether-sound', this.enabled ? 'on' : 'off')
    if (this.enabled) this.start()
    if (this.master) this.master.gain.setTargetAtTime(this.enabled ? 0.5 : 0, this.ctx.currentTime, 0.3)
    if (this.audioEl) this.enabled ? this.audioEl.play() : this.audioEl.pause()
    this.render()
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return }
    this.ctx = new AudioContext()
    this.master = this.ctx.createGain(); this.master.gain.value = 0; this.master.connect(this.ctx.destination)
    this.master.gain.setTargetAtTime(0.5, this.ctx.currentTime, 1.5)
    // shared reverb-ish delay
    const delay = this.ctx.createDelay(); delay.delayTime.value = 0.42
    const fb = this.ctx.createGain(); fb.gain.value = 0.38
    const wet = this.ctx.createGain(); wet.gain.value = 0.35
    delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(this.master)
    this.send = delay
    if (MUSIC_FILE) {
      this.audioEl = new window.Audio(MUSIC_FILE); this.audioEl.loop = true; this.audioEl.volume = 0.5
      this.ctx.createMediaElementSource(this.audioEl).connect(this.master); this.audioEl.play()
    } else this.music()
  }

  music() {
    const ctx = this.ctx
    const chords = [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 66], [52, 55, 59, 62]] // Am7 Fmaj7 G(add) Em7
    const scale = [69, 71, 72, 74, 76, 79, 81, 84]
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12)
    let bar = 0
    const playBar = () => {
      if (!this.ctx) return
      const now = ctx.currentTime + 0.05
      const chord = chords[bar % chords.length]
      for (const n of chord) { // soft pad
        const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter()
        o.type = 'sawtooth'; o.frequency.value = hz(n - 12); o.detune.value = (Math.random() - 0.5) * 12
        f.type = 'lowpass'; f.frequency.value = 700
        g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.035, now + 1.5); g.gain.linearRampToValueAtTime(0, now + 6.2)
        o.connect(f); f.connect(g); g.connect(this.master); g.connect(this.send)
        o.start(now); o.stop(now + 6.3)
      }
      for (let i = 0; i < 4; i++) { // twinkles
        if (Math.random() < 0.35) continue
        const t = now + i * 1.5 + Math.random() * 0.4
        this.bell(hz(scale[Math.floor(Math.random() * scale.length)]), t, 0.05)
      }
      bar++
      setTimeout(playBar, 6000)
    }
    playBar()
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

  sfx(name) {
    if (!this.ctx || !this.enabled) return
    const t = this.ctx.currentTime
    if (name === 'swing') this.noise(0.25, { freq: 600, sweep: 2400, q: 2, vol: 0.25 })
    if (name === 'hit') this.noise(0.15, { freq: 300, q: 0.8, vol: 0.4, type: 'lowpass' })
    if (name === 'break') { this.noise(0.4, { freq: 900, q: 0.5, vol: 0.4 }); this.noise(0.25, { freq: 200, vol: 0.4, type: 'lowpass' }) }
    if (name === 'pickup') [76, 81, 88].forEach((m, i) => this.bell(440 * Math.pow(2, (m - 69) / 12), t + i * 0.08, 0.1))
    if (name === 'talk') [72, 74].forEach((m, i) => this.bell(440 * Math.pow(2, (m - 69) / 12), t + i * 0.06, 0.05))
    if (name === 'sword') { this.noise(1.5, { freq: 200, sweep: 3000, q: 3, vol: 0.2 }); [69, 73, 76, 81, 85].forEach((m, i) => this.bell(440 * Math.pow(2, (m - 69) / 12), t + 1.1 + i * 0.09, 0.12)) }
    if (name === 'open') this.bell(660, t, 0.06)
    if (name === 'jump') this.noise(0.12, { freq: 500, sweep: 600, vol: 0.12 })
  }
}
