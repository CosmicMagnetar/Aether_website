// Fantasy fog. Replaces three.js fog everywhere at once (it edits the shared
// shader chunks, so import this file before any material is created):
//  - distance fog that starts behind the hero and thickens softly
//  - a low ground mist that pools in the hollows and drifts with noise
//  - two colours, one near the ground and one higher up, tinted by the zone you are in
import * as THREE from 'three'
import { config } from '../game/config.js'

// Plain objects on purpose: three.js copies them by reference into every material.
export const fog = {
  a: { x: 0.012, y: 40, z: 3, w: 0.5 },   // density, start distance, mist height, mist strength
  low: { x: 0.4, y: 0.4, z: 0.7, w: 0 },  // colour near the ground, w = time
  high: { x: 0.3, y: 0.3, z: 0.6, w: 1 }, // colour above, w = noise amount
}
const uniforms = { uFogA: { value: fog.a }, uFogLow: { value: fog.low }, uFogHigh: { value: fog.high } }
for (const lib of [THREE.UniformsLib.fog, ...Object.values(THREE.ShaderLib).map((s) => s.uniforms).filter((u) => u?.fogColor)]) Object.assign(lib, uniforms)

THREE.ShaderChunk.fog_pars_vertex = `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogWorld;
#endif`
THREE.ShaderChunk.fog_vertex = `
#ifdef USE_FOG
  vFogDepth = -mvPosition.z;
  vFogWorld = transpose(mat3(viewMatrix)) * mvPosition.xyz + cameraPosition;
#endif`
THREE.ShaderChunk.fog_pars_fragment = `
#ifdef USE_FOG
  uniform vec3 fogColor;
  uniform vec4 uFogA, uFogLow, uFogHigh;
  varying float vFogDepth;
  varying vec3 vFogWorld;
  float fogHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float fogNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(fogHash(i), fogHash(i + vec2(1, 0)), f.x), mix(fogHash(i + vec2(0, 1)), fogHash(i + vec2(1, 1)), f.x), f.y); }
  float fogAmount() {
    float n = fogNoise(vFogWorld.xz * 0.05 + uFogLow.w * vec2(0.05, 0.03)) * 0.65 + fogNoise(vFogWorld.xz * 0.14 - uFogLow.w * vec2(0.04, 0.07)) * 0.35;
    n = mix(0.5, n, uFogHigh.w);
    float far = max(0.0, vFogDepth - uFogA.y);
    float dist = 1.0 - exp(-far * uFogA.x * (0.7 + n * 0.6));
    float mist = smoothstep(uFogA.z * (0.4 + n * 1.2), -1.2, vFogWorld.y) * uFogA.w * smoothstep(6.0, 60.0, vFogDepth) * (0.35 + n);
    return clamp(1.0 - (1.0 - dist) * (1.0 - clamp(mist, 0.0, 0.92)), 0.0, 1.0);
  }
  vec3 fogTint() { return mix(uFogLow.rgb, uFogHigh.rgb, smoothstep(-2.0, 26.0, vFogWorld.y)); }
#endif`
THREE.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogTint(), fogAmount());
#endif`

const low = new THREE.Color(), high = new THREE.Color(), tint = new THREE.Color()
/** Eases the fog towards the zone the hero is in. */
export function updateFog(t, dt, zoneColor, away = 0) { // away: how far a film camera is from the island
  const c = config.fog
  const k = dt >= 1 ? 1 : 1 - Math.exp(-dt * 0.9)
  tint.set(c.color)
  if (zoneColor) tint.lerp(zoneColor, c.zoneTint)
  low.lerp(tint, k)
  high.lerp(tint.lerp(new THREE.Color(config.sky.horizon), 0.55), k)
  Object.assign(fog.a, { x: c.density / (1 + away * 0.05), y: c.start + away, z: c.mistHeight, w: c.mist })
  fog.low.x = low.r; fog.low.y = low.g; fog.low.z = low.b; fog.low.w = t * c.speed
  fog.high.x = high.r; fog.high.y = high.g; fog.high.z = high.b; fog.high.w = c.noise
  // vec4 uniforms are read as .rgb in the shader, so x/y/z are the colour
}
