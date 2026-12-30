import * as THREE from 'three';
import { CharacterController } from './CharacterController.js';
import { Terrain } from './Terrain.js';
import { WorldObjects } from './WorldObjects.js';
import { InteractionManager } from './InteractionManager.js';
import { WorldEditor } from './WorldEditor.js';
import { PathBuilder } from './PathBuilder.js';
import { ModelLoader } from './ModelLoader.js';
import { defaultHeightmap } from './heightmapData.js';
import { defaultColormap } from './colormapData.js';

const container = document.getElementById('canvas-container');
const statusText = document.getElementById('status-text');
const speedText = document.getElementById('speed-text');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0c1e);
scene.fog = new THREE.FogExp2(0x0a0c1e, 0.014);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1200);
camera.position.set(0, 5, 10);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  stencil: false
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// =========================================================================
// ATMOSPHERE & CELESTIAL SKY DOME
// =========================================================================
function createCelestialSkyDome() {
  const skyGeo = new THREE.SphereGeometry(600, 32, 24);
  skyGeo.scale(-1, 1, 1); // Invert faces inward

  const pos = skyGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const topColor = new THREE.Color(0x060714);
  const midColor = new THREE.Color(0x1e1b4b);
  const horizonColor = new THREE.Color(0x1e293b);

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 600; // Normalized -1 to 1
    const t = Math.max(0, Math.min(1, (y + 0.1) / 1.1));
    const col = t > 0.5 ? midColor.clone().lerp(topColor, (t - 0.5) * 2) : horizonColor.clone().lerp(midColor, t * 2);

    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  skyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const skyMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    depthWrite: false
  });

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.name = 'CelestialSkyDome';
  scene.add(skyMesh);

  // Distant twinkling stars
  const starCount = 600;
  const starGeo = new THREE.BufferGeometry();
  const starPositions = new Float32Array(starCount * 3);

  for (let s = 0; s < starCount; s++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * 2.0 * Math.PI;
    const phi = Math.acos(2.0 * v - 1.0);
    const r = 580;

    const x = r * Math.sin(phi) * Math.cos(theta);
    const y = Math.abs(r * Math.cos(phi)) + 20; // Keep in upper hemisphere
    const z = r * Math.sin(phi) * Math.sin(theta);

    starPositions[s * 3] = x;
    starPositions[s * 3 + 1] = y;
    starPositions[s * 3 + 2] = z;
  }

  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 2.2,
    transparent: true,
    opacity: 0.85,
    depthWrite: false
  });

  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  return { skyMesh, stars };
}

const { skyMesh, stars } = createCelestialSkyDome();

// =========================================================================
// AMBIENT FLOATING LIGHT MOTES (ATMOSPHERIC PARTICLES)
// =========================================================================
function createAtmosphericMotes() {
  const moteCount = 180;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  const moteOffsets = [];

  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 160;
    motePos[i * 3 + 1] = 0.5 + Math.random() * 16;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 160;
    moteOffsets.push({
      speedX: (Math.random() - 0.5) * 0.4,
      speedY: 0.2 + Math.random() * 0.5,
      speedZ: (Math.random() - 0.5) * 0.4,
      baseY: motePos[i * 3 + 1]
    });
  }

  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xfef08a,
    size: 1.6,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  return { motes, moteGeo, moteOffsets };
}

const { motes, moteGeo, moteOffsets } = createAtmosphericMotes();

// =========================================================================
// LIGHTING SETUP
// =========================================================================
const ambientLight = new THREE.AmbientLight(0xd8b4fe, 0.75); // Soft magical ambient fill
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffedd5, 2.1); // Warm sunlight
dirLight.position.set(35, 50, 28);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 180;
dirLight.shadow.camera.left = -70;
dirLight.shadow.camera.right = 70;
dirLight.shadow.camera.top = 70;
dirLight.shadow.camera.bottom = -70;
dirLight.shadow.bias = -0.0002;
scene.add(dirLight);

const hemisphereLight = new THREE.HemisphereLight(0x818cf8, 0x1e1b4b, 0.7);
scene.add(hemisphereLight);

// Subtle rim fill light
const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.6);
rimLight.position.set(-30, 20, -30);
scene.add(rimLight);

const terrain = new Terrain(scene, 200, 120);
terrain.importHeightmap(defaultHeightmap);
terrain.importColormap(defaultColormap);

const worldObjects = new WorldObjects(scene, terrain);
worldObjects.hideDefaultWorld(); // Clean map with no pre-placed objects

const pathBuilder = new PathBuilder(scene, terrain);
const modelLoader = new ModelLoader(scene, terrain, worldObjects);

const startGroundY = terrain.getHeightAt(0, 0);
const controller = new CharacterController(scene, camera, terrain, worldObjects, modelLoader);
controller.position.set(0, startGroundY, 0);
controller.resolveSpawnCollision();

const interactionManager = new InteractionManager(camera, controller, worldObjects);

const lighting = {
  ambientLight,
  dirLight,
  hemisphereLight
};

const editor = new WorldEditor(scene, camera, terrain, worldObjects, lighting, interactionManager, pathBuilder, modelLoader, controller);

const mapBtn = document.getElementById('btn-toggle-map');
const mapModal = document.getElementById('map-overview-modal');
const mapCloseBtn = document.getElementById('map-close-btn');

if (mapBtn && mapModal) {
  mapBtn.addEventListener('click', () => {
    mapModal.classList.add('visible');
    document.body.classList.add('modal-open');
    if (document.exitPointerLock) document.exitPointerLock();
    if (window.lucide) window.lucide.createIcons();
  });
}
if (mapCloseBtn && mapModal) {
  mapCloseBtn.addEventListener('click', () => {
    mapModal.classList.remove('visible');
    document.body.classList.remove('modal-open');
  });
  mapModal.addEventListener('click', (e) => {
    if (e.target === mapModal) {
      mapModal.classList.remove('visible');
      document.body.classList.remove('modal-open');
    }
  });
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.1);
  const elapsedTime = clock.getElapsedTime();

  terrain.update(elapsedTime);
  worldObjects.update(elapsedTime);
  interactionManager.update(delta);
  controller.update(delta);
  editor.update(delta);

  // Animate drifting atmospheric dust motes
  if (moteGeo && moteOffsets) {
    const pos = moteGeo.attributes.position;
    for (let i = 0; i < moteOffsets.length; i++) {
      const o = moteOffsets[i];
      let y = o.baseY + Math.sin(elapsedTime * o.speedY + i) * 1.8;
      pos.setY(i, y);
      pos.setX(i, pos.getX(i) + o.speedX * delta);
      pos.setZ(i, pos.getZ(i) + o.speedZ * delta);

      // Wrap around bounds
      if (pos.getX(i) > 80) pos.setX(i, -80);
      if (pos.getX(i) < -80) pos.setX(i, 80);
      if (pos.getZ(i) > 80) pos.setZ(i, -80);
      if (pos.getZ(i) < -80) pos.setZ(i, 80);
    }
    moteGeo.attributes.position.needsUpdate = true;
  }

  // Slowly rotate celestial star dome
  if (stars) {
    stars.rotation.y = elapsedTime * 0.003;
  }

  if (statusText) statusText.textContent = controller.getStatus();
  if (speedText) speedText.textContent = controller.getSpeed().toFixed(2);

  renderer.render(scene, camera);
}

animate();
