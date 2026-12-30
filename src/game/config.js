// ---------------------------------------------------------------------------
// All the look-and-feel numbers in one place. Open the site with #debug at the
// end of the URL to tweak them live, then press "Copy settings" in the panel
// and paste the result over this object to keep them.
// ---------------------------------------------------------------------------
export const config = {
  quality: 'auto', // 'auto' | 'high' | 'low'
  renderer: { exposure: 1.05, pixelRatioMax: 1.75, shadows: true },
  fog: { color: '#1f1445', near: 60, far: 230 },
  sky: { top: '#050314', middle: '#1a1045', horizon: '#40246e', stars: 1 },
  lights: {
    hemiSky: '#9c8cff', hemiGround: '#2f4a1f', hemiIntensity: 1.1,
    moonColor: '#cdd8ff', moonIntensity: 2.3, moonX: -30, moonY: 55, moonZ: 25,
    fillColor: '#ff9d5c', fillIntensity: 0.35,
  },
  grass: {
    density: 1, // multiplied with the quality preset
    height: 0.75, width: 0.16,
    wind: 0.32, windSpeed: 1.2,
    base: '#173d1a', mid: '#3f8a2c', tip: '#b4ea62',
    magicTip: '#79f2ff', magicAmount: 0.06, magicGlow: 1.8,
    playerBend: 1,
  },
  water: { deep: '#14307f', shallow: '#3aa6ff', foam: '#dff6ff', speed: 1 },
  bloom: { enabled: true, strength: 0.7, radius: 0.55, threshold: 0.9 },
  camera: { fov: 40, distance: 22, height: 16, followSpeed: 3.5, minDistance: 12, maxDistance: 42 },
  player: { walkSpeed: 4.6, runSpeed: 8.2, acceleration: 9, turnSpeed: 10, jump: 7, gravity: 22 },
  particles: { fireflies: 520 },
}

export const QUALITY_PRESETS = {
  high: { grassBlades: 260000, pixelRatioMax: 1.75, shadowMap: 4096 },
  low: { grassBlades: 80000, pixelRatioMax: 1, shadowMap: 2048 },
}

export function detectQuality() {
  if (config.quality !== 'auto') return config.quality
  const touch = matchMedia('(pointer: coarse)').matches
  const small = Math.min(innerWidth, innerHeight) < 700
  const cores = navigator.hardwareConcurrency || 4
  return touch || small || cores <= 4 ? 'low' : 'high'
}
