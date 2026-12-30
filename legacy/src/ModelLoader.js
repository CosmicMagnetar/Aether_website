import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export class ModelLoader {
  constructor(scene, terrain, worldObjects) {
    this.scene = scene;
    this.terrain = terrain;
    this.worldObjects = worldObjects;

    this.gltfLoader = new GLTFLoader();
    this.customModels = [];
    this.pendingSpawnType = null;
    this.pendingUploadedModel = null;

    this.previewGroup = new THREE.Group();
    this.previewGroup.name = 'ModelSpawnPreview';
    this.previewGroup.visible = false;
    this.scene.add(this.previewGroup);

    this.modelGroup = new THREE.Group();
    this.modelGroup.name = 'CustomSpawnedModels';
    this.scene.add(this.modelGroup);
  }

  getObjectRadius(type, scale = 1.0) {
    const radii = {
      pine_tree: 0.9,
      oak_tree: 1.2,
      cherry_tree: 1.1,
      willow_tree: 1.2,
      bruno_tree: 1.2,
      bare_tree: 1.1,
      bush_plane: 0.8,
      dense_bush: 1.2,
      flowering_bush: 0.9,
      leaf_cluster: 0,
      boulder: 1.4,
      mossy_rock: 1.3,
      runestone: 1.0,
      rock_cluster: 1.5,
      cottage: 2.8,
      tower: 2.4,
      crystal: 1.0,
      lamp: 0.5,
      tombstone: 0.9,
      fountain: 2.6,
      portal: 2.2,
      uploaded: 2.0,
      grass_clump: 0,
      wildflowers: 0
    };
    return (radii[type] !== undefined ? radii[type] : 1.2) * scale;
  }

  getColliders() {
    const colliders = [];
    this.customModels.forEach((m) => {
      const rad = this.getObjectRadius(m.type, m.scale || 1.0);
      if (rad > 0.1) {
        colliders.push({
          id: m.id,
          name: m.name,
          x: m.position[0],
          z: m.position[2],
          radius: rad,
          active: true
        });
      }
    });
    return colliders;
  }

  checkOverlap(worldX, worldZ, type, scale = 1.0, ignoreId = null) {
    const newRad = this.getObjectRadius(type, scale);
    if (newRad <= 0.1) return null; // Grass / foliage has no blocking collision

    const allColliders = [];
    if (this.worldObjects && this.worldObjects.getColliders) {
      allColliders.push(...this.worldObjects.getColliders());
    }
    allColliders.push(...this.getColliders());

    for (const col of allColliders) {
      if (ignoreId && col.id === ignoreId) continue;
      if (!col.active || col.radius <= 0.1) continue;

      const dist = Math.hypot(worldX - col.x, worldZ - col.z);
      if (dist < newRad + col.radius - 0.15) {
        return col; // Found collision overlap!
      }
    }
    return null;
  }

  findValidSpawnPosition(worldX, worldZ, type, scale = 1.0, ignoreId = null) {
    const overlap = this.checkOverlap(worldX, worldZ, type, scale, ignoreId);
    if (!overlap) return { x: worldX, z: worldZ, adjusted: false };

    const newRad = this.getObjectRadius(type, scale);

    // Search outwards in expanding spiral rings to find the closest non-overlapping point
    for (let r = newRad + 0.8; r <= 15.0; r += 1.0) {
      const steps = Math.max(8, Math.floor(r * 4));
      for (let s = 0; s < steps; s++) {
        const theta = (s / steps) * Math.PI * 2;
        const testX = worldX + Math.cos(theta) * r;
        const testZ = worldZ + Math.sin(theta) * r;

        if (!this.checkOverlap(testX, testZ, type, scale, ignoreId)) {
          return { x: testX, z: testZ, adjusted: true };
        }
      }
    }

    return { x: worldX, z: worldZ, adjusted: false };
  }

  createPlaneFoliageGeometry(radius = 1.0, cardCount = 6, baseHex = 0x15803d, midHex = 0x22c55e, tipHex = 0x86efac) {
    const geometries = [];
    const baseCol = new THREE.Color(baseHex);
    const midCol = new THREE.Color(midHex);
    const tipCol = new THREE.Color(tipHex);

    for (let i = 0; i < cardCount; i++) {
      const angle = (i / cardCount) * Math.PI;
      const tilt = (Math.random() - 0.5) * 0.45;
      const w = radius * (1.65 + Math.random() * 0.35);
      const h = radius * (1.4 + Math.random() * 0.3);

      const geo = new THREE.PlaneGeometry(w, h, 2, 2);
      const pos = geo.attributes.position;
      for (let p = 0; p < pos.count; p++) {
        const px = pos.getX(p);
        const py = pos.getY(p);
        const pz = pos.getZ(p);
        const dist = Math.hypot(px, py);
        pos.setZ(p, pz - (dist / radius) * 0.18);
      }
      geo.rotateX(tilt);
      geo.rotateY(angle);

      const ox = (Math.random() - 0.5) * radius * 0.22;
      const oy = (Math.random() - 0.5) * radius * 0.18;
      const oz = (Math.random() - 0.5) * radius * 0.22;
      geo.translate(ox, oy, oz);
      geometries.push(geo);
    }

    let totalVerts = 0;
    geometries.forEach((g) => (totalVerts += g.attributes.position.count));

    const mergedPos = new Float32Array(totalVerts * 3);
    const mergedNorm = new Float32Array(totalVerts * 3);
    const mergedCols = new Float32Array(totalVerts * 3);
    const mergedIndices = [];

    let vOffset = 0;
    geometries.forEach((g) => {
      const pos = g.attributes.position;
      const idx = g.index;

      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);

        const dst = (vOffset + i) * 3;
        mergedPos[dst] = vx;
        mergedPos[dst + 1] = vy;
        mergedPos[dst + 2] = vz;

        // Spherical normal trick (Bruno Simon volumetric foliage lighting)
        const len = Math.hypot(vx, vy, vz) || 1;
        mergedNorm[dst] = vx / len;
        mergedNorm[dst + 1] = Math.max(0.1, vy / len);
        mergedNorm[dst + 2] = vz / len;

        // Lush vertex color gradient from darker base to vibrant sunlight tip
        const t = Math.min(Math.max((vy + radius) / (radius * 2), 0), 1);
        const col = t < 0.5 ? baseCol.clone().lerp(midCol, t * 2) : midCol.clone().lerp(tipCol, (t - 0.5) * 2);
        mergedCols[dst] = col.r;
        mergedCols[dst + 1] = col.g;
        mergedCols[dst + 2] = col.b;
      }

      if (idx) {
        for (let j = 0; j < idx.count; j++) {
          mergedIndices.push(idx.getX(j) + vOffset);
        }
      }
      vOffset += pos.count;
      g.dispose();
    });

    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
    mergedGeo.setAttribute('normal', new THREE.BufferAttribute(mergedNorm, 3));
    mergedGeo.setAttribute('color', new THREE.BufferAttribute(mergedCols, 3));
    mergedGeo.setIndex(mergedIndices);
    return mergedGeo;
  }

  createPresetModel(type) {
    const group = new THREE.Group();

    // =========================================================================
    // BRUNO SIMON FOLIAGE, BUSHES & BARE TREE STICKS
    // =========================================================================
    if (type === 'bush_plane') {
      const foliageGeo = this.createPlaneFoliageGeometry(0.95, 8, 0x14532d, 0x22c55e, 0x86efac);
      const foliageMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.65,
        metalness: 0.05,
        side: THREE.DoubleSide
      });
      const bush = new THREE.Mesh(foliageGeo, foliageMat);
      bush.position.y = 0.8;
      bush.castShadow = true;
      group.add(bush);
    }
    else if (type === 'dense_bush') {
      const foliageMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.65,
        metalness: 0.05,
        side: THREE.DoubleSide
      });

      const centerBush = new THREE.Mesh(this.createPlaneFoliageGeometry(1.2, 8, 0x14532d, 0x16a34a, 0x4ade80), foliageMat);
      centerBush.position.set(0, 0.9, 0);
      centerBush.castShadow = true;
      group.add(centerBush);

      const leftBush = new THREE.Mesh(this.createPlaneFoliageGeometry(0.85, 6, 0x166534, 0x22c55e, 0x86efac), foliageMat);
      leftBush.position.set(-0.9, 0.65, 0.3);
      leftBush.castShadow = true;
      group.add(leftBush);

      const rightBush = new THREE.Mesh(this.createPlaneFoliageGeometry(0.8, 6, 0x14532d, 0x15803d, 0x4ade80), foliageMat);
      rightBush.position.set(0.85, 0.6, -0.25);
      rightBush.castShadow = true;
      group.add(rightBush);
    }
    else if (type === 'flowering_bush') {
      const foliageMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.65,
        metalness: 0.05,
        side: THREE.DoubleSide
      });
      const flowerMatPink = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.35, side: THREE.DoubleSide });
      const flowerMatYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.35, side: THREE.DoubleSide });

      const bush = new THREE.Mesh(this.createPlaneFoliageGeometry(1.0, 8, 0x15803d, 0x22c55e, 0xa3e635), foliageMat);
      bush.position.y = 0.85;
      bush.castShadow = true;
      group.add(bush);

      // Flower petals scattered on top of the foliage planes
      const petalGeo = new THREE.PlaneGeometry(0.2, 0.2);
      for (let i = 0; i < 7; i++) {
        const theta = (i / 7) * Math.PI * 2 + Math.random() * 0.3;
        const rad = 0.4 + Math.random() * 0.45;
        const petal = new THREE.Mesh(petalGeo, i % 2 === 0 ? flowerMatPink : flowerMatYellow);
        petal.position.set(Math.cos(theta) * rad, 1.1 + Math.random() * 0.35, Math.sin(theta) * rad);
        petal.rotation.set(Math.random() * 0.5, Math.random() * Math.PI, Math.random() * 0.5);
        group.add(petal);
      }
    }
    else if (type === 'bare_tree') {
      // Stylized bare tree trunk with sticks and no leaves
      const woodMat = new THREE.MeshStandardMaterial({
        color: 0x452312,
        roughness: 0.85,
        flatShading: true
      });

      const trunkGeo = new THREE.CylinderGeometry(0.32, 0.58, 3.2, 7);
      const trunk = new THREE.Mesh(trunkGeo, woodMat);
      trunk.position.y = 1.6;
      trunk.castShadow = true;
      group.add(trunk);

      // Organic Bare Branch Sticks
      const branches = [
        [0.16, 0.28, 1.8,  0.4, 2.4,  0.3,  0.4,   0.6, -0.6],
        [0.15, 0.26, 1.9, -0.4, 2.6, -0.2, -0.3,  -1.2,  0.5],
        [0.14, 0.24, 1.6,  0.2, 2.9, -0.4, -0.5,   2.1, -0.4],
        [0.13, 0.22, 1.4, -0.3, 3.1,  0.3,  0.6,  -2.5,  0.3],
        [0.12, 0.20, 1.3,  0.0, 3.4,  0.0,  0.1,   0.0,  0.0]
      ];

      branches.forEach(([rTop, rBot, len, px, py, pz, rx, ry, rz]) => {
        const stickGeo = new THREE.CylinderGeometry(rTop, rBot, len, 6);
        stickGeo.translate(0, len / 2, 0);
        const stick = new THREE.Mesh(stickGeo, woodMat);
        stick.position.set(px, py, pz);
        stick.rotation.set(rx, ry, rz);
        stick.castShadow = true;
        group.add(stick);
      });
    }
    else if (type === 'leaf_cluster') {
      // Standalone Bruno Simon plane-based foliage leaf cloud
      const foliageMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.65,
        metalness: 0.05,
        side: THREE.DoubleSide
      });
      const cluster = new THREE.Mesh(this.createPlaneFoliageGeometry(1.2, 8, 0x15803d, 0x22c55e, 0x86efac), foliageMat);
      cluster.position.y = 1.0;
      cluster.castShadow = true;
      group.add(cluster);
    }
    else if (type === 'bruno_tree') {
      // Complete Bruno Simon Tree: Bare sticks trunk + Plane foliage leaf clouds on tips
      const woodMat = new THREE.MeshStandardMaterial({
        color: 0x452312,
        roughness: 0.85,
        flatShading: true
      });
      const foliageMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.65,
        metalness: 0.05,
        side: THREE.DoubleSide
      });

      const trunkGeo = new THREE.CylinderGeometry(0.34, 0.62, 3.4, 7);
      const trunk = new THREE.Mesh(trunkGeo, woodMat);
      trunk.position.y = 1.7;
      trunk.castShadow = true;
      group.add(trunk);

      const branches = [
        [0.16, 0.28, 1.8,  0.4, 2.4,  0.3,  0.4,   0.6, -0.6],
        [0.15, 0.26, 1.9, -0.4, 2.6, -0.2, -0.3,  -1.2,  0.5],
        [0.14, 0.24, 1.6,  0.2, 2.9, -0.4, -0.5,   2.1, -0.4],
        [0.13, 0.22, 1.4, -0.3, 3.1,  0.3,  0.6,  -2.5,  0.3],
        [0.12, 0.20, 1.3,  0.0, 3.4,  0.0,  0.1,   0.0,  0.0]
      ];

      branches.forEach(([rTop, rBot, len, px, py, pz, rx, ry, rz]) => {
        const stickGeo = new THREE.CylinderGeometry(rTop, rBot, len, 6);
        stickGeo.translate(0, len / 2, 0);
        const stick = new THREE.Mesh(stickGeo, woodMat);
        stick.position.set(px, py, pz);
        stick.rotation.set(rx, ry, rz);
        stick.castShadow = true;
        group.add(stick);
      });

      // Layered Plane Foliage Clouds on top of every branch stick tip & crown
      const leafPlacements = [
        [0.0, 4.6, 0.0, 1.45],   // Apex top
        [1.25, 3.4, 0.75, 1.1],   // Branch 1
        [-1.3, 3.6, -0.55, 1.15], // Branch 2
        [0.6, 3.9, -1.25, 0.95],  // Branch 3
        [-0.8, 4.0, 0.9, 0.9]     // Branch 4
      ];

      leafPlacements.forEach(([lx, ly, lz, lrad]) => {
        const cloud = new THREE.Mesh(this.createPlaneFoliageGeometry(lrad, 7, 0x14532d, 0x22c55e, 0x86efac), foliageMat);
        cloud.position.set(lx, ly, lz);
        cloud.castShadow = true;
        group.add(cloud);
      });
    }

    // =========================================================================
    // CLASSIC TREES & VEGETATION PRESETS
    // =========================================================================
    else if (type === 'pine_tree') {
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7, flatShading: true });

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.45, 2.2, 6), woodMat);
      trunk.position.y = 1.1;
      trunk.castShadow = true;
      group.add(trunk);

      const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.7, 2.3, 6), leafMat);
      cone1.position.y = 2.5;
      cone1.castShadow = true;
      group.add(cone1);

      const cone2 = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.9, 6), leafMat);
      cone2.position.y = 3.8;
      cone2.castShadow = true;
      group.add(cone2);

      const cone3 = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.5, 6), leafMat);
      cone3.position.y = 4.9;
      cone3.castShadow = true;
      group.add(cone3);
    }
    else if (type === 'oak_tree') {
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.85 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65, flatShading: true });

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 2.6, 6), woodMat);
      trunk.position.y = 1.3;
      trunk.castShadow = true;
      group.add(trunk);

      const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.0, 1), leafMat);
      crown1.position.set(0, 3.4, 0);
      crown1.castShadow = true;
      group.add(crown1);

      const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 1), leafMat);
      crown2.position.set(0.9, 4.2, -0.4);
      crown2.castShadow = true;
      group.add(crown2);
    }
    else if (type === 'cherry_tree') {
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x4a2810, roughness: 0.85 });
      const blossomMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.6, flatShading: true });

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 2.4, 6), woodMat);
      trunk.position.y = 1.2;
      trunk.castShadow = true;
      group.add(trunk);

      const canopy1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.8, 1), blossomMat);
      canopy1.position.set(0, 3.2, 0);
      canopy1.castShadow = true;
      group.add(canopy1);

      const canopy2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 1), blossomMat);
      canopy2.position.set(-0.8, 3.8, 0.4);
      canopy2.castShadow = true;
      group.add(canopy2);
    }
    else if (type === 'willow_tree') {
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b220c, roughness: 0.9 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7, flatShading: true });

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.7, 3.2, 8), woodMat);
      trunk.position.y = 1.6;
      trunk.castShadow = true;
      group.add(trunk);

      const top = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 1), leafMat);
      top.position.set(0, 4.4, 0);
      top.scale.set(1.4, 0.9, 1.4);
      top.castShadow = true;
      group.add(top);

      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        const droop = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.2, 5), leafMat);
        droop.position.set(Math.cos(a) * 1.8, 3.2, Math.sin(a) * 1.8);
        droop.rotation.x = Math.PI;
        group.add(droop);
      }
    }
    // =========================================================================
    // ROCKS & MINERALS PRESETS
    // =========================================================================
    else if (type === 'boulder') {
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, flatShading: true });
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 0), rockMat);
      rock.position.y = 0.8;
      rock.scale.set(1.5, 0.85, 1.3);
      rock.rotation.set(Math.PI / 8, Math.PI / 6, 0);
      rock.castShadow = true;
      group.add(rock);
    }
    else if (type === 'mossy_rock') {
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9, flatShading: true });
      const mossMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75, flatShading: true });

      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 0), rockMat);
      rock.position.y = 0.7;
      rock.scale.set(1.4, 0.8, 1.2);
      rock.castShadow = true;
      group.add(rock);

      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), mossMat);
      moss.position.set(0.1, 1.2, 0.1);
      moss.scale.set(1.1, 0.45, 0.9);
      group.add(moss);
    }
    else if (type === 'runestone') {
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, flatShading: true });
      const runeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.6 });

      const stone = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.8, 0.5), stoneMat);
      stone.position.y = 1.4;
      stone.castShadow = true;
      group.add(stone);

      const rune = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.5), runeMat);
      rune.position.set(0, 1.4, 0.26);
      group.add(rune);

      const light = new THREE.PointLight(0x38bdf8, 1.2, 6);
      light.position.set(0, 1.5, 0.5);
      group.add(light);
    }
    else if (type === 'rock_cluster') {
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, flatShading: true });
      const offsets = [
        [0, 0.5, 0, 1.0, 1.4, 0.8],
        [1.1, 0.35, 0.4, 0.7, 0.6, 0.8],
        [-0.9, 0.3, 0.6, 0.6, 0.5, 0.7],
        [0.2, 0.25, -0.9, 0.5, 0.5, 0.5]
      ];
      offsets.forEach(([ox, oy, oz, sx, sy, sz]) => {
        const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(ox === 0 ? 1.0 : 0.8, 0), rockMat);
        pebble.position.set(ox, oy, oz);
        pebble.scale.set(sx, sy, sz);
        pebble.rotation.set(Math.random(), Math.random(), Math.random());
        pebble.castShadow = true;
        group.add(pebble);
      });
    }
    else if (type === 'grass_clump') {
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6, side: THREE.DoubleSide });
      for (let b = 0; b < 5; b++) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 3), leafMat);
        const a = (b * Math.PI * 2) / 5;
        blade.position.set(Math.cos(a) * 0.2, 0.45, Math.sin(a) * 0.2);
        blade.rotation.set((Math.random() - 0.5) * 0.3, a, (Math.random() - 0.5) * 0.3);
        group.add(blade);
      }
    }
    else if (type === 'wildflowers') {
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6, side: THREE.DoubleSide });
      const flowerMat1 = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.4 });
      const flowerMat2 = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.4 });
      const flowerMat3 = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.4 });

      for (let b = 0; b < 6; b++) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.75, 3), leafMat);
        const a = (b * Math.PI * 2) / 6;
        blade.position.set(Math.cos(a) * 0.25, 0.38, Math.sin(a) * 0.25);
        blade.rotation.set((Math.random() - 0.5) * 0.2, a, (Math.random() - 0.5) * 0.2);
        group.add(blade);
      }

      const flowerColors = [flowerMat1, flowerMat2, flowerMat3];
      for (let f = 0; f < 3; f++) {
        const fa = (f * Math.PI * 2) / 3 + 0.3;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.9, 4), leafMat);
        stem.position.set(Math.cos(fa) * 0.2, 0.45, Math.sin(fa) * 0.2);
        group.add(stem);

        const blossom = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), flowerColors[f % 3]);
        blossom.position.set(Math.cos(fa) * 0.2, 0.9, Math.sin(fa) * 0.2);
        group.add(blossom);
      }
    }
    // =========================================================================
    // STRUCTURES & PROPS PRESETS
    // =========================================================================
    else if (type === 'cottage') {
      const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x4f46e5, roughness: 0.5 });
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x582a10, roughness: 0.7 });
      const winMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.2 });

      const walls = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 3.2), wallMat);
      walls.position.y = 1.4;
      walls.castShadow = true;
      walls.receiveShadow = true;
      group.add(walls);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.0, 4), roofMat);
      roof.position.y = 3.6;
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.2, 1, 0.9);
      roof.castShadow = true;
      group.add(roof);

      [-1.9, 1.9].forEach((x) => {
        [-1.4, 1.4].forEach((z) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.8, 0.3), woodMat);
          post.position.set(x, 1.4, z);
          group.add(post);
        });
      });

      const door = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.1), woodMat);
      door.position.set(0, 0.8, 1.62);
      group.add(door);

      const win = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.1), winMat);
      win.position.set(1.2, 1.6, 1.62);
      group.add(win);
    }
    else if (type === 'tower') {
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 });

      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.0, 7.0, 16), stoneMat);
      body.position.y = 3.5;
      body.castShadow = true;
      group.add(body);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3.2, 16), roofMat);
      roof.position.y = 8.6;
      roof.castShadow = true;
      group.add(roof);
    }
    else if (type === 'crystal') {
      const cryMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.8 });
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });

      const base = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2, 0), rockMat);
      base.position.y = 0.4;
      base.scale.set(1.2, 0.6, 1.2);
      group.add(base);

      const c1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 0), cryMat);
      c1.position.set(0, 1.4, 0);
      c1.scale.set(0.8, 1.8, 0.8);
      group.add(c1);

      const light = new THREE.PointLight(0x38bdf8, 1.5, 8);
      light.position.y = 1.2;
      group.add(light);
    }
    else if (type === 'lamp') {
      const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6 });
      const lampMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.5 });

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 8), postMat);
      post.position.y = 1.3;
      group.add(post);

      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 0.35), lampMat);
      lamp.position.y = 2.6;
      group.add(lamp);

      const light = new THREE.PointLight(0xf59e0b, 1.2, 8);
      light.position.set(0, 2.6, 0);
      group.add(light);
    }
    else if (type === 'tombstone') {
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, flatShading: true });
      const runeMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 1.2 });

      const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 0.8), stoneMat);
      base.position.y = 0.15;
      group.add(base);

      const slab = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.8, 0.3), stoneMat);
      slab.position.y = 1.05;
      group.add(slab);

      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16), stoneMat);
      top.rotation.x = Math.PI / 2;
      top.position.y = 1.95;
      group.add(top);

      const cross = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.8), runeMat);
      cross.position.set(0, 1.2, 0.16);
      group.add(cross);
    }
    else if (type === 'fountain') {
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 });
      const waterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6, roughness: 0.1 });

      const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.7, 0.6, 20), stoneMat);
      basin.position.y = 0.3;
      group.add(basin);

      const water = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.1, 20), waterMat);
      water.position.y = 0.55;
      group.add(water);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 1.2, 12), stoneMat);
      stem.position.y = 1.0;
      group.add(stem);

      const upper = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.35, 16), stoneMat);
      upper.position.y = 1.5;
      group.add(upper);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.7, 8), stoneMat);
      spire.position.y = 1.95;
      group.add(spire);

      const light = new THREE.PointLight(0x38bdf8, 1.8, 10);
      light.position.y = 2.0;
      group.add(light);
    }
    else if (type === 'portal') {
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
      const runeMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 2.2 });
      const energyMat = new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.8, side: THREE.DoubleSide });

      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.0, 0.8), stoneMat);
      p1.position.set(0, 2.0, -1.8);
      group.add(p1);

      const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.0, 0.8), stoneMat);
      p2.position.set(0, 2.0, 1.8);
      group.add(p2);

      const top = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 4.4), stoneMat);
      top.position.set(0, 4.2, 0);
      group.add(top);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.12, 12, 24), runeMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(0, 2.4, 0);
      group.add(ring);

      const vortex = new THREE.Mesh(new THREE.CircleGeometry(1.5, 20), energyMat);
      vortex.rotation.y = Math.PI / 2;
      vortex.position.set(0, 2.4, 0);
      group.add(vortex);

      const light = new THREE.PointLight(0xa855f7, 2.2, 10);
      light.position.set(0, 2.4, 0);
      group.add(light);
    }

    return group;
  }

  loadGLTFFile(file, onLoaded) {
    const url = URL.createObjectURL(file);
    this.gltfLoader.load(
      url,
      (gltf) => {
        const root = gltf.scene;
        root.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        this.pendingUploadedModel = {
          name: file.name.replace(/\.[^/.]+$/, ''),
          scene: root
        };
        if (onLoaded) onLoaded(this.pendingUploadedModel.name);
      },
      undefined,
      (error) => {
        console.error('Error loading custom GLTF:', error);
        alert('Failed to load 3D model: ' + error.message);
      }
    );
  }

  setPendingSpawn(type) {
    this.pendingSpawnType = type;

    while (this.previewGroup.children.length > 0) {
      this.previewGroup.remove(this.previewGroup.children[0]);
    }

    let model = null;
    if (type === 'uploaded' && this.pendingUploadedModel) {
      model = this.pendingUploadedModel.scene.clone();
    } else {
      model = this.createPresetModel(type);
    }

    if (model) {
      model.traverse((child) => {
        if (child.isMesh && child.material) {
          child.material = child.material.clone();
          child.material.transparent = true;
          child.material.opacity = 0.6;
        }
      });
      this.previewGroup.add(model);
      this.previewGroup.visible = true;
    }
  }

  updatePreviewPosition(worldX, worldZ) {
    if (!this.previewGroup.visible) return;
    const y = this.terrain ? this.terrain.getHeightAt(worldX, worldZ) : 0;
    this.previewGroup.position.set(worldX, y, worldZ);

    const overlap = this.checkOverlap(worldX, worldZ, this.pendingSpawnType);
    const tintColor = overlap ? 0xef4444 : 0x22c55e;
    const opacity = overlap ? 0.8 : 0.6;

    this.previewGroup.traverse((child) => {
      if (child.isMesh && child.material) {
        if (child.material.color) child.material.color.set(tintColor);
        child.material.opacity = opacity;
      }
    });
  }

  spawnAt(worldX, worldZ) {
    if (!this.pendingSpawnType) return null;

    let model = null;
    let name = 'Custom Object';

    if (this.pendingSpawnType === 'uploaded' && this.pendingUploadedModel) {
      model = this.pendingUploadedModel.scene.clone();
      name = this.pendingUploadedModel.name;
    } else {
      model = this.createPresetModel(this.pendingSpawnType);
      name = this.pendingSpawnType.charAt(0).toUpperCase() + this.pendingSpawnType.slice(1).replace('_', ' ');
    }

    if (!model) return null;

    // Resolve non-overlapping spawn position
    const validPos = this.findValidSpawnPosition(worldX, worldZ, this.pendingSpawnType);
    const spawnX = validPos.x;
    const spawnZ = validPos.z;
    const y = this.terrain ? this.terrain.getHeightAt(spawnX, spawnZ) : 0;
    const id = 'custom_' + Date.now() + '_' + Math.random().toString(36).substring(2, 5);

    model.position.set(spawnX, y, spawnZ);
    const isInteractive = ['fountain', 'portal', 'tombstone', 'tower', 'cottage', 'crystal', 'uploaded'].includes(this.pendingSpawnType);

    this.modelGroup.add(model);
    this.worldObjects.registerObject(id, name, model, [spawnX, y, spawnZ], {
      type: this.pendingSpawnType,
      isInteractive: isInteractive,
      interactionRadius: 5.0,
      cameraFocusOffset: new THREE.Vector3(0, 2.5, 4.5),
      cameraLookOffset: new THREE.Vector3(0, 1.2, 0)
    });

    const record = {
      id,
      name,
      type: this.pendingSpawnType,
      position: [spawnX, y, spawnZ],
      rotationY: 0,
      scale: 1.0,
      adjusted: validPos.adjusted
    };
    this.customModels.push(record);

    this.cancelPendingSpawn();
    return record;
  }

  cancelPendingSpawn() {
    this.pendingSpawnType = null;
    this.previewGroup.visible = false;
    while (this.previewGroup.children.length > 0) {
      this.previewGroup.remove(this.previewGroup.children[0]);
    }
  }

  clearAllCustomModels() {
    while (this.modelGroup.children.length > 0) {
      const child = this.modelGroup.children[0];
      this.modelGroup.remove(child);
      if (child.userData && child.userData.id) {
        this.worldObjects.objects.delete(child.userData.id);
      }
    }
    this.customModels = [];
  }

  exportCustomModels() {
    const list = [];
    this.modelGroup.children.forEach((obj) => {
      list.push({
        id: obj.userData.id,
        name: obj.userData.name,
        type: obj.userData.type || 'preset',
        position: [Number(obj.position.x.toFixed(2)), Number(obj.position.y.toFixed(2)), Number(obj.position.z.toFixed(2))],
        rotationY: Number(obj.rotation.y.toFixed(3)),
        scale: Number(obj.scale.x.toFixed(2))
      });
    });
    return list;
  }

  importCustomModels(modelsData) {
    if (!Array.isArray(modelsData)) return;

    while (this.modelGroup.children.length > 0) {
      this.modelGroup.remove(this.modelGroup.children[0]);
    }

    modelsData.forEach((data) => {
      let model = this.createPresetModel(data.type || 'cottage');
      if (model) {
        model.position.set(data.position[0], data.position[1], data.position[2]);
        model.rotation.y = data.rotationY || 0;
        const s = data.scale || 1.0;
        model.scale.set(s, s, s);
        model.userData = { id: data.id, name: data.name, type: data.type, fixed: false };

        this.modelGroup.add(model);
        this.worldObjects.registerObject(data.id, data.name, model, data.position);
      }
    });
  }
}
