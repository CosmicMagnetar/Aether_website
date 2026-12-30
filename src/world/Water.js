// Stylised river ring + waterfalls over the island edge.
import * as THREE from 'three'
import { RIVER } from './layout.js'
import { islandEdgeRadius, groundHeight } from './terrainData.js'
import { config } from '../game/config.js'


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
      #include <fog_pars_vertex>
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
      #include <fog_pars_fragment>
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      void main() {
        float r = length(vWorld.xz);
        float a = atan(vWorld.z, vWorld.x);
        float edge = abs(r - uCenter) / uHalf;              // 0 middle, 1 bank
        vec2 flow = vec2(a * 24.0 + uTime * 0.5, r * 1.1);   // the river runs around the tree
        float n = noise(flow * vec2(0.6, 1.0)) * 0.6 + noise(flow * 2.3 + uTime * 0.3) * 0.4;
        vec3 col = mix(uDeep, uShallow, smoothstep(0.15, 1.0, edge) * 0.75 + n * 0.25);
        // caustic web, brighter towards the shallows
        float c1 = abs(noise(vWorld.xz * 1.3 + uTime * 0.35) - 0.5), c2 = abs(noise(vWorld.xz * 1.5 - uTime * 0.28 + 9.0) - 0.5);
        col += vec3(0.5, 0.85, 1.0) * smoothstep(0.075, 0.0, min(c1, c2)) * (0.1 + 0.3 * edge);
        // sky reflected at a glancing angle, with moving glints
        vec3 v = normalize(cameraPosition - vWorld);
        col = mix(col, uFogHigh.rgb * 1.15, pow(1.0 - v.y, 3.0) * 0.6);
        col += vec3(1.0, 0.92, 0.8) * smoothstep(0.83, 0.87, noise(vec2(a * 60.0 + uTime * 1.2, r * 3.0))) * 0.5;
        // foam lapping the banks in two bands
        float lap = edge + (n - 0.5) * 0.22 + sin(uTime * 0.8 + a * 12.0) * 0.025;
        float foam = smoothstep(0.86, 0.96, lap) + smoothstep(0.7, 0.73, lap) * smoothstep(0.78, 0.75, lap) * 0.7;
        col = mix(col, uFoam, clamp(foam, 0.0, 1.0) * 0.8);
        gl_FragColor = vec4(col, 0.9);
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
      #include <fog_pars_vertex>
      void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
      #include <fog_pars_fragment>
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
