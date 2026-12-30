// Turns the material names used in the Blender scripts into game materials.
//   paint, gloss, metal, gold   painted surfaces (colour comes from vertex colours)
//   leaf                        foliage, sways in the wind
//   water                       animated water
//   glow_RRGGBB_strength        self-lit, picked up by the bloom
// Every model shares them, which keeps the number of GPU programs and draws low.
import * as THREE from 'three'
import { shared } from '../world/shared.js'

// Things between the camera and the hero dissolve so you never lose sight of them.
const SEE_THROUGH = `
  { vec2 q = (gl_FragCoord.xy / uView.xy - uHero.xy) * vec2(uView.x / uView.y, 1.0);
    float hole = smoothstep(0.2, 0.06, length(q)) * smoothstep(1.5, 4.0, uHero.z - vFogDepth);
    if (hole > 0.02 && hole * 0.94 > fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard; }`

function patch(material, { wind = false } = {}) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uView: shared.uView, uHero: shared.uHero, uRim: shared.uRim, uTime: shared.uTime, uWind: shared.uWind })
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `uniform vec4 uView; uniform vec4 uHero; uniform vec4 uRim;\nvoid main() {\n${SEE_THROUGH}`)
      .replace('#include <opaque_fragment>', `
        { float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
          outgoingLight += uRim.rgb * rim * uRim.w * (0.4 + diffuseColor.rgb); }
        #include <opaque_fragment>`)
    if (wind) {
      s.vertexShader = s.vertexShader
        .replace('void main() {', 'uniform float uTime; uniform float uWind;\nvoid main() {')
        .replace('#include <project_vertex>', `
          vec4 wp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wp = instanceMatrix * wp;
          #endif
          wp = modelMatrix * wp;
          { float amp = uWind * smoothstep(0.2, 7.0, wp.y) * 0.55;
            float gust = sin(wp.x * 0.06 + uTime * 1.2) * 0.6 + sin(wp.z * 0.05 + uTime * 0.8) * 0.4;
            wp.xz += vec2(1.0, 0.45) * (gust + 0.35) * amp;
            wp.xyz += vec3(sin(uTime * 2.3 + wp.y * 1.7 + wp.x), sin(uTime * 2.9 + wp.x * 1.9 + wp.z), cos(uTime * 2.1 + wp.z * 1.8)) * 0.05 * (0.4 + uWind); }
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;`)
    }
  }
  material.customProgramCacheKey = () => `aether-${wind}`
  return material
}

const waterMaterial = () => {
  const m = new THREE.MeshLambertMaterial({ color: '#58c8ff', emissive: '#1f6fae', emissiveIntensity: 0.5 })
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.uTime
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vW;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uTime; varying vec3 vW;\nvoid main() {')
      .replace('#include <opaque_fragment>', `
        { float w = sin(vW.x * 5.0 + uTime * 1.7 + sin(vW.z * 4.0 + uTime)) * sin(vW.z * 5.5 - uTime * 1.3);
          outgoingLight += vec3(0.75, 0.95, 1.0) * smoothstep(0.55, 0.75, w) * 0.5; }
        #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'aether-water'
  return m
}

const cache = new Map()
export function gameMaterial(name = 'paint', { vertexColors = true } = {}) {
  const base = name.replace(/\.\d+$/, '')
  const key = `${base}|${vertexColors}`
  if (cache.has(key)) return cache.get(key)
  let m
  const glow = base.match(/^glow_([0-9a-f]{6})_([\d.]+)/i)
  if (glow) m = new THREE.MeshBasicMaterial({ color: new THREE.Color(`#${glow[1]}`).multiplyScalar(Math.min(3.2, Number(glow[2]) || 2)) })
  else if (base === 'water') m = waterMaterial()
  else if (base === 'leaf') m = patch(new THREE.MeshLambertMaterial({ vertexColors, side: THREE.DoubleSide }), { wind: true })
  else if (base === 'gloss') m = patch(new THREE.MeshStandardMaterial({ vertexColors, roughness: 0.22, metalness: 0.05 }))
  else if (base === 'metal') m = patch(new THREE.MeshStandardMaterial({ vertexColors, roughness: 0.38, metalness: 0.75 }))
  else if (base === 'gold') m = patch(new THREE.MeshStandardMaterial({ vertexColors, roughness: 0.32, metalness: 0.7 }))
  else m = patch(new THREE.MeshLambertMaterial({ vertexColors }))
  m.name = base
  cache.set(key, m)
  return m
}
