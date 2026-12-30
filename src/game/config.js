// ---------------------------------------------------------------------------
// All the look-and-feel numbers in one place. Open the site with #debug at the
// end of the URL to tweak them live, then press "Copy settings" in the panel
// and paste the result over this object to keep them.
// ---------------------------------------------------------------------------
export const config = {
  quality: 'auto', // 'auto' | 'high' | 'low'
  time: 'twilight', // see TIMES below
  renderer: { exposure: 1.02, shadows: true },
  fog: { color: '#7a6cc4', zoneTint: 0.65, density: 0.015, start: 36, mist: 0.6, mistHeight: 2.6, noise: 1, speed: 1 },
  sky: { top: '#141a4e', middle: '#4a4296', horizon: '#c58ac8', stars: 1 },
  lights: {
    hemiSky: '#a9b4ff', hemiGround: '#4a3a6a', hemiIntensity: 0.95,
    moonColor: '#ffd9b8', moonIntensity: 2.6, moonX: -38, moonY: 48, moonZ: 34,
    fillColor: '#7f8bff', fillIntensity: 0.7, rim: 0.3,
  },
  grass: { density: 1, height: 0.62, width: 0.17, wind: 0.32, windSpeed: 1.2, magicAmount: 0.035, magicGlow: 1.7, playerBend: 1 },
  water: { deep: '#1d4fae', shallow: '#4fc3f7', foam: '#eafaff', speed: 1 },
  bloom: { enabled: true, strength: 0.3, radius: 0.55, threshold: 1 },
  camera: { fov: 36, distance: 23, height: 15, followSpeed: 4.5, minDistance: 10, maxDistance: 46, lookAhead: 0.32 },
  player: { walkSpeed: 5.2, runSpeed: 9.5, travelSpeed: 13, acceleration: 7, friction: 6, turnSpeed: 11, jump: 8.2, gravity: 23, lean: 0.05 },
  particles: { weather: 1, bursts: true },
  spells: { regen: 14 },
}

// Moods you can switch between in the debug panel. Each one overrides parts of the config.
export const TIMES = {
  twilight: {
    fog: { color: '#7a6cc4' }, sky: { top: '#141a4e', middle: '#4a4296', horizon: '#c58ac8', stars: 1 }, renderer: { exposure: 1.02 },
    lights: { hemiSky: '#a9b4ff', hemiGround: '#4a3a6a', hemiIntensity: 0.95, moonColor: '#ffd9b8', moonIntensity: 2.6, fillColor: '#7f8bff', fillIntensity: 0.7 },
  },
  night: {
    fog: { color: '#2b2c6e' }, sky: { top: '#050820', middle: '#171a52', horizon: '#3b3a8c', stars: 1.8 }, renderer: { exposure: 1.1 },
    lights: { hemiSky: '#7f92ff', hemiGround: '#2c2a55', hemiIntensity: 1.1, moonColor: '#bcd0ff', moonIntensity: 1.9, fillColor: '#a46bff', fillIntensity: 0.6 },
  },
  dawn: {
    fog: { color: '#e6a9a0' }, sky: { top: '#4a6fc0', middle: '#c79ad0', horizon: '#ffd0a8', stars: 0.2 }, renderer: { exposure: 1.05 },
    lights: { hemiSky: '#ffd9e6', hemiGround: '#7a5a6a', hemiIntensity: 1.6, moonColor: '#ffcf9e', moonIntensity: 2.9, fillColor: '#8fa6ff', fillIntensity: 0.6 },
  },
  day: {
    fog: { color: '#a9cdea' }, sky: { top: '#3c86d8', middle: '#86c0f0', horizon: '#e2f1fb', stars: 0 }, renderer: { exposure: 1 },
    lights: { hemiSky: '#d9ecff', hemiGround: '#7d8a62', hemiIntensity: 1.7, moonColor: '#fff3d6', moonIntensity: 3, fillColor: '#bcd4ff', fillIntensity: 0.4 },
  },
}

export const QUALITY_PRESETS = {
  high: { grassBlades: 230000, pixelRatioMax: 1.75, shadowMap: 4096, scatter: 1, weather: 900, mist: 70 },
  low: { grassBlades: 70000, pixelRatioMax: 1.25, shadowMap: 2048, scatter: 0.6, weather: 350, mist: 26 },
}

export function detectQuality() {
  if (config.quality !== 'auto') return config.quality
  const touch = matchMedia('(pointer: coarse)').matches
  const small = Math.min(innerWidth, innerHeight) < 700
  const cores = navigator.hardwareConcurrency || 4
  return touch || small || cores <= 4 ? 'low' : 'high'
}
