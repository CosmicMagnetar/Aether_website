// Banks of mist: big soft cards that drift over the ground, thicker over the river,
// the ruins and the grove. They thin out near the camera and around the hero, so the
// fog feels deep without hiding the game.
import * as THREE from 'three'
import { shared } from './shared.js'
import { groundHeight, islandEdgeRadius } from './terrainData.js'
import { RIVER } from './layout.js'
import { biomeWeights, biomeColors, BIOMES } from './biomes.js'
import { config } from '../game/config.js'

const THICK = { ruins: 1, grove: 0.9, amethyst: 0.8, frost: 0.55, ember: 0.35, heart: 0.4, meadow: 0.35, village: 0.25 }

export function createMist(count) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1)
  g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv
  const at = [], tint = [], c = new THREE.Color(), white = new THREE.Color('#e9e6ff')
  for (let tries = 0; at.length < count * 4 && tries < count * 40; tries++) {
    const river = at.length / 4 < count * 0.25, a = Math.random() * Math.PI * 2
    const r = river ? RIVER.center + (Math.random() - 0.5) * 4 : 22 + Math.sqrt(Math.random()) * 66, x = Math.cos(a) * r, z = Math.sin(a) * r
    if (r > islandEdgeRadius(x, z) + 3) continue
    const w = biomeWeights(x, z)
    let thick = 0; c.setRGB(0, 0, 0)
    w.forEach((k, i) => { thick += THICK[BIOMES[i].id] * k; c.r += biomeColors[i].fog.r * k; c.g += biomeColors[i].fog.g * k; c.b += biomeColors[i].fog.b * k })
    if (!river && Math.random() > thick) continue
    c.lerp(white, 0.45)
    at.push(x, Math.max(-0.4, groundHeight(x, z)) + 0.9, z, Math.random() * 100)
    tint.push(c.r, c.g, c.b, river ? 0.5 : 0.35 + thick * 0.35)
  }
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4))
  g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 4))
  g.instanceCount = at.length / 4
  const uniforms = { uTime: shared.uTime, uHeroPos: shared.uHeroPos, uAmount: { value: 1 } }
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `attribute vec4 aAt, aTint; uniform float uTime; uniform vec3 uHeroPos; varying vec2 vUv; varying vec4 vTint; varying float vSeed;
      void main() {
        vUv = uv; vSeed = aAt.w;
        vec3 p = aAt.xyz; p.x += sin(uTime * 0.05 + aAt.w) * 5.0; p.z += cos(uTime * 0.04 + aAt.w * 1.7) * 5.0;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float size = 9.0 + fract(aAt.w) * 8.0;
        mv.xy += position.xy * vec2(size, size * 0.34);
        vTint = aTint; vTint.a *= smoothstep(10.0, 30.0, -mv.z) * smoothstep(3.0, 11.0, distance(p.xz, uHeroPos.xz));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uTime, uAmount; varying vec2 vUv; varying vec4 vTint; varying float vSeed;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 c = vUv * 2.0 - 1.0; float edge = 1.0 - dot(c, c); if (edge <= 0.0) discard;
        vec2 q = vUv * vec2(4.0, 1.6) + vSeed + vec2(uTime * 0.06, 0.0);
        float a = smoothstep(0.0, 0.9, edge) * smoothstep(0.25, 0.85, n(q) * 0.65 + n(q * 2.3) * 0.35);
        gl_FragColor = vec4(vTint.rgb, a * vTint.a * uAmount);
        #include <colorspace_fragment>
      }`,
  }))
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  return { mesh, update() { uniforms.uAmount.value = Math.min(1.6, config.fog.mist * 1.1) } }
}
