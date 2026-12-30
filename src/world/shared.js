// Uniforms every shader on the island shares. Updated once per frame.
import * as THREE from 'three'
import { config } from '../game/config.js'

export const shared = {
  uTime: { value: 0 },
  uWind: { value: config.grass.wind },
  uView: { value: new THREE.Vector4(1, 1, 0, 0) },      // drawing buffer size
  uHero: { value: new THREE.Vector4(-9, -9, 0, 0) },    // hero on screen (0..1) and depth
  uHeroPos: { value: new THREE.Vector3(0, -100, 0) },   // hero in the world
  uRim: { value: new THREE.Vector4(0.6, 0.65, 1, 0.45) },
  uGust: { value: new THREE.Vector4(0, 0, 0, 99) },     // spell shockwave: x, z, radius, strength
}
