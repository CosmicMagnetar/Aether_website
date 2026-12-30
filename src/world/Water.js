// Stylised river ring + waterfalls over the island edge.
import * as THREE from 'three'
import { RIVER } from './layout.js'
import { islandEdgeRadius, groundHeight } from './terrainData.js'
import { config } from '../game/config.js'

const fogVert = THREE.ShaderChunk.fog_pars_vertex
const fogFrag = THREE.ShaderChunk.fog_pars_fragment

export function createWater() {
  const group = new THREE.Group()
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(config.water.deep) },
    uShallow: { value: new THREE.Color(config.water.shallow) },
    uFoam: { value: new THREE.Color(config.water.foam) },
    uCenter: { value: RIVER.center }, uHalf: { value: RIVER.halfWidth },
  }])
  const material = new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true,
    vertexShader: `
      varying vec3 vWorld;
      ${fogVert}
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uFoam;
      uniform float uCenter; uniform float uHalf;
      varying vec3 vWorld;
      ${fogFrag}
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      void main() {
        float r = length(vWorld.xz);
        float a = atan(vWorld.z, vWorld.x);
        float edge = abs(r - uCenter) / uHalf;              // 0 middle, 1 bank
        vec2 flow = vec2(a * 30.0 + uTime * 0.6, r * 1.2);   // water flows around the ring
        float n = noise(flow * vec2(0.6, 1.0)) * 0.6 + noise(flow * 2.3 + uTime * 0.3) * 0.4;
        vec3 col = mix(uDeep, uShallow, smoothstep(0.1, 1.0, edge) * 0.7 + n * 0.3);
        // cartoon highlight streaks
        float streak = smoothstep(0.72, 0.78, noise(vec2(a * 55.0 + uTime * 1.2, r * 2.5)));
        col += streak * 0.18;
        // foam along both banks
        float foam = smoothstep(0.82, 1.0, edge + (n - 0.5) * 0.25) * 0.7;
        col = mix(col, uFoam, foam);
        gl_FragColor = vec4(col * 0.95, 0.92);
        #include <fog_fragment>
      }`,
  })
  const ring = new THREE.Mesh(new THREE.RingGeometry(RIVER.center - RIVER.halfWidth - 0.2, RIVER.center + RIVER.halfWidth + 0.2, 192, 2), material)
  ring.rotation.x = -Math.PI / 2
  ring.position.y = RIVER.waterLevel
  group.add(ring)

  // waterfalls pouring off the island edge
  const fallMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uColor: { value: new THREE.Color(config.water.shallow) } }]),
    vertexShader: `varying vec2 vUv;
      ${fogVert}
      void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
      ${fogFrag}
      void main(){
        float s = fract(vUv.y * 3.0 + uTime * 1.4 + sin(vUv.x * 18.0) * 0.08);
        float stripes = smoothstep(0.0, 0.2, s) * smoothstep(0.7, 0.35, s);
        vec3 col = mix(uColor, vec3(0.9, 0.97, 1.0), stripes * 0.6) * 1.3;
        float alpha = (1.0 - smoothstep(0.55, 1.0, 1.0 - vUv.y)) * smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        gl_FragColor = vec4(col, alpha * 0.85);
        #include <fog_fragment>
      }`,
  })
  const falls = []
  const poolMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(config.water.shallow).multiplyScalar(1.1) })
  for (const angle of [Math.PI * 0.62, Math.PI * 0.08, Math.PI * 1.28, Math.PI * 1.78]) {
    const dx = Math.cos(angle), dz = Math.sin(angle)
    const edge = islandEdgeRadius(dx * 50, dz * 50) + 0.2
    const y = groundHeight(dx * (edge - 2), dz * (edge - 2)) - 0.3
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 26, 1, 12), fallMat)
    fall.position.set(dx * edge, y - 13, dz * edge)
    fall.lookAt(dx * 200, y - 13, dz * 200)
    // curve the top outward a little
    const p = fall.geometry.attributes.position
    for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 13) / 26; p.setZ(i, Math.pow(t, 3) * 1.2) }
    group.add(fall)
    falls.push(fall)
    // a little pool + stream on top feeding the fall
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.6, 10), poolMat)
    pool.rotation.x = -Math.PI / 2
    pool.position.set(dx * (edge - 1.6), y + 0.25, dz * (edge - 1.6))
    group.add(pool)
  }

  return {
    group,
    update(t) {
      uniforms.uTime.value = t * config.water.speed
      fallMat.uniforms.uTime.value = t
    },
    applyConfig() {
      uniforms.uDeep.value.set(config.water.deep)
      uniforms.uShallow.value.set(config.water.shallow)
      uniforms.uFoam.value.set(config.water.foam)
      fallMat.uniforms.uColor.value.set(config.water.shallow)
    },
  }
}
