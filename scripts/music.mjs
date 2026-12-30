// Writes the soundtrack: an original waltz in D minor for harpsichord, bass, strings,
// celesta and brushes. Everything is synthesised here, note by note, so the club owns it.
//   node scripts/music.mjs        (needs ffmpeg) -> public/audio/theme.mp3
// Change the melody, chords or tempo below and run it again.
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const SR = 44100, BPM = 152, BEAT = 60 / BPM, BAR = BEAT * 3
const NOTE = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 }
const midi = (n) => { const [, k, o] = n.match(/^([A-G][b#]?)(\d)$/); return NOTE[k] + (Number(o) + 1) * 12 }
const hz = (m) => 440 * 2 ** ((m - 69) / 12)
let seed = 7
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }

// chord: bass note, then the notes of the broken chord above it
const CH = {
  Dm: ['D2', 'D3', 'A3', 'D4', 'F4'], C: ['C2', 'C3', 'G3', 'C4', 'E4'], F: ['F2', 'F3', 'C4', 'F4', 'A4'], FA: ['A2', 'A3', 'C4', 'F4', 'A4'],
  Gm: ['G2', 'G3', 'Bb3', 'D4', 'G4'], DmF: ['F2', 'F3', 'A3', 'D4', 'F4'], Eo: ['E2', 'E3', 'Bb3', 'D4', 'G4'], A: ['A2', 'A3', 'C#4', 'E4', 'G4'],
  Bb: ['Bb2', 'Bb3', 'D4', 'F4', 'Bb4'], Eb: ['Eb2', 'Eb3', 'Bb3', 'Eb4', 'G4'], BbD: ['D2', 'D3', 'Bb3', 'D4', 'F4'], Am: ['A2', 'A3', 'C4', 'E4', 'A4'],
}
const A = { chords: 'Dm C F F Gm DmF Eo A Dm C Bb FA Gm A Dm Dm', tune: 'D5:2 E5:1|E5:1 G5:1 E5:1|F5:2 C5:1|A4:3|Bb4:1 D5:1 G5:1|F5:1.5 E5:.5 D5:1|E5:2 Bb4:1|C#5:3|D5:1 F5:1 A5:1|G5:2 E5:1|F5:1 D5:1 Bb4:1|C5:2 A4:1|Bb4:1.5 C5:.5 D5:1|E5:1 C#5:1 A4:1|D5:3|-:1 A4:1 C#5:1' }
const B = { chords: 'Bb FA Gm Dm Eb BbD A A Bb C Am Dm Gm Eo A A', tune: 'D5:1 F5:1 Bb5:1|A5:2 F5:1|G5:1 Bb5:1 G5:1|F5:3|Eb5:1 G5:1 Bb5:1|F5:2 D5:1|E5:1.5 F5:.5 E5:1|C#5:3|D5:2 F5:1|E5:1 G5:1 C6:1|C6:1 A5:1 E5:1|F5:3|Bb5:1 A5:1 G5:1|G5:1 F5:1 E5:1|E5:1 F5:.5 E5:.5 C#5:1|A4:3' }
const FORM = [
  { ...A, bars: 8, lead: 0, strings: 0, drums: 0, bells: 0 }, // just the broken chords
  { ...A, lead: 1, strings: 0, drums: 0.5, bells: 0 },
  { ...B, lead: 1, strings: 0.8, drums: 1, bells: 0 },
  { ...A, lead: 0.8, strings: 0.5, drums: 1, bells: 1 },
  { ...A, lead: 0, solo: 1, strings: 0.35, drums: 1, bells: 0 },
  { ...B, lead: 1, strings: 1, drums: 1, bells: 0.8 },
  { ...A, lead: 1, strings: 0.6, drums: 0.4, bells: 0.6 },
]
const BARS = FORM.reduce((n, s) => n + (s.bars || 16), 0)
const N = Math.round(BARS * BAR * SR)
const dry = [new Float32Array(N), new Float32Array(N)], wet = [new Float32Array(N), new Float32Array(N)]
// everything wraps round the end, so the loop has no seam
const mix = (buf, t, gain, pan, send) => {
  const at = Math.round(t * SR), l = gain * Math.cos((pan + 1) * Math.PI / 4), r = gain * Math.sin((pan + 1) * Math.PI / 4)
  for (let i = 0; i < buf.length; i++) { const k = (((at + i) % N) + N) % N; dry[0][k] += buf[i] * l; dry[1][k] += buf[i] * r; wet[0][k] += buf[i] * l * send; wet[1][k] += buf[i] * r * send }
}

/** A plucked string (Karplus-Strong), tuned with an all-pass so high notes stay in key */
const pluckCache = new Map()
function pluck(m, seconds, bright, damp) {
  const key = `${m}|${seconds.toFixed(2)}|${bright}`
  if (pluckCache.has(key)) return pluckCache.get(key)
  const n = Math.round((seconds + 0.12) * SR), out = new Float32Array(n), period = SR / hz(m) - 0.5, L = Math.floor(period), frac = period - L, c = (1 - frac) / (1 + frac)
  const line = new Float32Array(L)
  let lp = 0
  for (let i = 0; i < L; i++) { lp += (rnd() * 2 - 1 - lp) * bright; line[i] = lp }
  const p = Math.max(1, Math.round(L * 0.13)), copy = line.slice(); for (let i = 0; i < L; i++) line[i] = copy[i] - copy[(i - p + L) % L] * 0.85 // plucked near the end
  let prev = 0, ax = 0, ay = 0, i0 = 0
  for (let i = 0; i < n; i++) {
    const x = line[i0], f = damp * (0.5 * x + 0.5 * prev); prev = x
    const y = c * f + ax - c * ay; ax = f; ay = y
    line[i0] = y; i0 = (i0 + 1) % L
    out[i] = x * Math.min(1, (n - i) / (0.1 * SR)) * Math.min(1, i / 20)
  }
  pluckCache.set(key, out)
  return out
}
const harpsichord = (m, t, dur, vol, pan) => {
  mix(pluck(m, dur, 0.85, 0.9965), t, vol * 0.62, pan, 0.5)
  mix(pluck(m + 12, dur * 0.8, 0.9, 0.994), t + 0.003, vol * 0.26, pan + 0.12, 0.5) // the 4-foot stop
  const click = new Float32Array(260); for (let i = 0; i < 260; i++) click[i] = (rnd() - 0.5) * Math.exp(-i / 45)
  mix(click, t, vol * 0.22, pan, 0.2)
}
const bass = (m, t, dur, vol) => { const n = Math.round(dur * SR), b = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const s = i / SR; ph += (hz(m) * (1 + 0.02 * Math.exp(-s * 40)) * 2 * Math.PI) / SR; b[i] = (Math.sin(ph) + 0.35 * Math.sin(2 * ph) * Math.exp(-s * 5) + 0.12 * Math.sin(3 * ph) * Math.exp(-s * 9)) * Math.min(1, i / 180) * Math.exp(-s * 1.7) * Math.min(1, (n - i) / 1500) } mix(b, t, vol, 0, 0.12) }
const celesta = (m, t, vol) => { const n = Math.round(1.6 * SR), b = new Float32Array(n), f = hz(m); for (let i = 0; i < n; i++) { const s = i / SR; b[i] = (Math.sin(2 * Math.PI * f * s) * Math.exp(-s * 3) + 0.4 * Math.sin(2 * Math.PI * f * 4 * s) * Math.exp(-s * 9)) * Math.min(1, i / 60) } mix(b, t, vol, 0.35, 0.9) }
const strings = (m, t, dur, vol, pan) => {
  const n = Math.round((dur + 0.35) * SR), b = new Float32Array(n), f = hz(m), ph = [0, 0.3, 0.7], det = [0.9965, 1, 1.0038]
  let a = 0, c = 0
  const cut = 1 - Math.exp((-2 * Math.PI * Math.min(2600, f * 5)) / SR)
  for (let i = 0; i < n; i++) {
    const s = i / SR, vib = 1 + 0.0035 * Math.sin(2 * Math.PI * 5.3 * s) * Math.min(1, s * 2)
    let x = 0; for (let k = 0; k < 3; k++) { ph[k] = (ph[k] + (f * det[k] * vib) / SR) % 1; x += ph[k] * 2 - 1 }
    a += (x / 3 - a) * cut; c += (a - c) * cut
    b[i] = c * Math.min(1, s / 0.28) * Math.min(1, (n - i) / (0.35 * SR))
  }
  mix(b, t, vol, pan, 0.8)
}
const brush = (t, vol, long) => { const n = Math.round((long ? 0.24 : 0.09) * SR), b = new Float32Array(n); let l = 0; for (let i = 0; i < n; i++) { const w = rnd() * 2 - 1; l += (w - l) * 0.35; b[i] = (w - l) * Math.sin((Math.PI * i) / n) ** 0.7 * Math.exp((-i / n) * 2.5) } mix(b, t, vol, -0.2, 0.25) }
const kick = (t, vol) => { const n = Math.round(0.22 * SR), b = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const s = i / SR; ph += (2 * Math.PI * (48 + 60 * Math.exp(-s * 45))) / SR; b[i] = Math.sin(ph) * Math.exp(-s * 17) } mix(b, t, vol, 0, 0.05) }

let bar = 0
for (const s of FORM) {
  const chords = s.chords.split(' '), tune = s.tune.split('|'), count = s.bars || 16
  for (let i = 0; i < count; i++, bar++) {
    const t0 = bar * BAR, c = CH[chords[i]].map(midi), human = () => (rnd() - 0.5) * 0.012
    // left hand: rolling broken chords, turning into a two-against-three push every fourth bar
    const pattern = i % 4 === 3 ? [1, 3, 4, 2, 3, 4] : [1, 2, 3, 4, 3, 2]
    pattern.forEach((k, e) => { const push = i % 4 === 3 ? e % 2 === 0 : e === 0; harpsichord(c[k], t0 + e * BEAT / 2 + human(), BEAT * 1.4, (push ? 0.5 : 0.33) * (s.lead || s.solo ? 0.8 : 1), -0.28) })
    if (s.drums || i >= 4) { bass(c[0] < 40 ? c[0] : c[0] - (c[0] > 45 ? 12 : 0), t0, BEAT * 1.9, 0.42); if (i % 2) bass(c[2] - 12, t0 + BEAT * 2, BEAT * 0.9, 0.26) }
    if (s.drums) { kick(t0, 0.3 * s.drums); brush(t0 + BEAT, 0.13 * s.drums, true); brush(t0 + BEAT * 2, 0.1 * s.drums, true); if (i % 4 === 3) brush(t0 + BEAT * 2.5, 0.08 * s.drums, false) }
    if (s.strings) [c[2], c[3], c[4]].forEach((m, k) => strings(m, t0, BAR, 0.1 * s.strings, [-0.5, 0.1, 0.6][k]))
    if (s.lead) {
      let b = 0
      for (const x of tune[i].split(' ')) {
        const [n, d] = x.split(':'), len = Number(d)
        if (n !== '-') {
          const m = midi(n), t = t0 + b * BEAT + human()
          if (len === 3 && i % 8 === 7) { harpsichord(m + 2, t, 0.12, 0.3, 0.2); harpsichord(m, t + 0.09, len * BEAT * 1.1, 0.6 * s.lead, 0.2) } else harpsichord(m, t, len * BEAT * 1.15, 0.62 * s.lead, 0.2)
          if (s.strings > 0.9) strings(m, t, len * BEAT, 0.1, 0.3)
        }
        b += len
      }
    }
    if (s.solo) { // running quavers that lean on the chord and step between its notes
      const scale = [50, 52, 53, 55, 57, 58, 60].flatMap((n) => [n + 12, n + 24]).sort((a, b) => a - b), tones = c.slice(1).map((n) => n % 12)
      s.at ??= 74
      for (let e = 0; e < 6; e++) {
        const near = scale.filter((n) => Math.abs(n - s.at) <= (e % 2 ? 2 : 5) && n !== s.at && n >= 65 && n <= 86 && (e % 2 || tones.includes(n % 12)))
        s.at = near[Math.floor(rnd() * near.length)] ?? 74
        if (!(e === 5 && i % 4 === 3)) harpsichord(s.at, t0 + e * BEAT / 2 + human(), BEAT * 0.8, e % 2 ? 0.4 : 0.54, 0.2)
      }
    }
    if (s.bells && i % 2 === 0) [4, 3, 4].forEach((k, e) => celesta(c[k] + 12, t0 + (e + 0.5) * BEAT, 0.07 * s.bells))
  }
}

// a small hall: eight damped combs and two all-passes a side, run twice so the tail wraps too
const hall = (x, spread) => {
  const out = new Float32Array(N)
  for (const d of [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116]) {
    const L = d + spread, buf = new Float32Array(L); let j = 0, lp = 0
    for (let pass = 0; pass < 2; pass++) for (let i = pass ? 0 : N - SR * 3; i < N; i++) { const y = buf[j]; lp = y * 0.72 + lp * 0.28; buf[j] = x[i] + lp * 0.84; j = (j + 1) % L; if (pass) out[i] += y * 0.125 }
  }
  for (const d of [556, 225]) { const L = d + spread, buf = new Float32Array(L); let j = 0; for (let i = 0; i < N; i++) { const b = buf[j], y = b - out[i] * 0.5; buf[j] = out[i] + b * 0.5; out[i] = y; j = (j + 1) % L } }
  return out
}
const rev = [hall(wet[0], 0), hall(wet[1], 23)], pcm = new Float32Array(N * 2)
let peak = 0
for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) { const v = Math.tanh((dry[c][i] + rev[c][i] * 0.5) * 0.9); pcm[i * 2 + c] = v; peak = Math.max(peak, Math.abs(v)) }
for (let i = 0; i < pcm.length; i++) pcm[i] *= 0.89 / peak
mkdirSync('public/audio', { recursive: true })
const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'f32le', '-ar', SR, '-ac', 2, '-i', '-', '-af', 'highpass=f=30,lowpass=f=13000', '-b:a', '112k', 'public/audio/theme.mp3'], { input: Buffer.from(pcm.buffer), stdio: ['pipe', 'inherit', 'inherit'], maxBuffer: 1 << 30 })
if (r.status) process.exit(r.status || 1)
console.log(`theme.mp3: ${(N / SR).toFixed(1)} s, ${BARS} bars`)
