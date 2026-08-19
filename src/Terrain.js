import * as THREE from 'three';

function distToSegment(px, pz, x1, z1, x2, z2) {
  const l2 = (x2 - x1) * (x2 - x1) + (z2 - z1) * (z2 - z1);
  if (l2 === 0) return Math.hypot(px - x1, pz - z1);
  let t = ((px - x1) * (x2 - x1) + (pz - z1) * (z2 - z1)) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * (x2 - x1)), pz - (z1 + t * (z2 - z1)));
}

export class Terrain {
  constructor(scene, size = 200, segments = 120) {
    this.scene = scene;
    this.size = size;
    this.segments = segments;

    this.geometry = new THREE.PlaneGeometry(size, size, segments, segments);
    this.geometry.rotateX(-Math.PI / 2);

    this.posAttr = this.geometry.attributes.position;
    this.originalHeights = new Float32Array(this.posAttr.count);

    // Multi-tone vertex colors (Red/Brown=Paths, Green=Grass, Blue/Slate=Riverbed/Cliffs)
    this.colors = new Float32Array(this.posAttr.count * 3);
    this.colorAttr = new THREE.BufferAttribute(this.colors, 3);
    this.geometry.setAttribute('color', this.colorAttr);

    this.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.76,
      metalness: 0.08,
      flatShading: false
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = true;
    this.mesh.name = 'AetherTerrainMesh';
    this.scene.add(this.mesh);

    // Grid & Selection System
    this.gridVisible = false;
    this.gridSubdivisions = 80;
    this.gridSnapEnabled = false;
    this.selectedGridCells = new Map(); // "gx,gz" -> cell info
    this.initGridOverlay(80);
    this.initGridSelectionVisuals();

    this.generateSpaciousAetherTopography();
    this.initWater();
    this.initFloatingIslands();

    this.grassList = [];
    this.maxGrass = 8000;
    this.initGrass(0); // Zero auto-spawn grass; user manually places/paints grass
  }

  // =========================================================================
  // 3D Grid Overlay System with Customizable Subdivisions
  // =========================================================================
  initGridOverlay(subdivisions = 80) {
    if (this.gridHelper) {
      this.scene.remove(this.gridHelper);
      if (this.gridHelper.geometry) this.gridHelper.geometry.dispose();
      if (this.gridHelper.material) this.gridHelper.material.dispose();
    }

    this.gridSubdivisions = subdivisions;
    this.gridHelper = new THREE.GridHelper(this.size, subdivisions, 0x38bdf8, 0x475569);
    this.gridHelper.position.y = 0.52;
    this.gridHelper.material.transparent = true;
    this.gridHelper.material.opacity = 0.45;
    this.gridHelper.material.depthWrite = false;
    this.gridHelper.visible = this.gridVisible;
    this.gridHelper.name = 'TerrainGridHelper';
    this.scene.add(this.gridHelper);

    this.updateGridSelectionVisuals();
  }

  toggleGrid(visible, subdivisions = null) {
    if (subdivisions !== null && subdivisions !== this.gridSubdivisions) {
      this.initGridOverlay(subdivisions);
    }
    this.gridVisible = visible !== undefined ? visible : !this.gridVisible;
    if (this.gridHelper) {
      this.gridHelper.visible = this.gridVisible;
    }
    if (this.gridHoverMesh) {
      this.gridHoverMesh.visible = this.gridVisible;
    }
    if (this.gridSelectionGroup) {
      this.gridSelectionGroup.visible = this.gridVisible || this.selectedGridCells.size > 0;
    }
    return this.gridVisible;
  }

  updateGridSubdivisions(subdivisions) {
    this.initGridOverlay(subdivisions);
  }

  getSnapGridCoord(worldX, worldZ) {
    if (!this.gridSnapEnabled) return { x: worldX, z: worldZ };
    const step = this.size / this.gridSubdivisions;
    const snappedX = Math.round(worldX / step) * step;
    const snappedZ = Math.round(worldZ / step) * step;
    return { x: snappedX, z: snappedZ };
  }

  // =========================================================================
  // Grid Item Selection System
  // =========================================================================
  initGridSelectionVisuals() {
    this.gridSelectionGroup = new THREE.Group();
    this.gridSelectionGroup.name = 'GridSelectionTilesGroup';
    this.scene.add(this.gridSelectionGroup);

    // Hover Indicator Tile
    const step = this.size / this.gridSubdivisions;
    const hoverGeo = new THREE.PlaneGeometry(step * 0.94, step * 0.94);
    hoverGeo.rotateX(-Math.PI / 2);

    const hoverMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    this.gridHoverMesh = new THREE.Mesh(hoverGeo, hoverMat);
    this.gridHoverMesh.visible = false;
    this.gridHoverMesh.name = 'GridHoverTile';
    this.scene.add(this.gridHoverMesh);
  }

  getGridCell(worldX, worldZ) {
    const half = this.size / 2;
    const step = this.size / this.gridSubdivisions;
    const gx = Math.floor((worldX + half) / step);
    const gz = Math.floor((worldZ + half) / step);
    const minX = gx * step - half;
    const maxX = (gx + 1) * step - half;
    const minZ = gz * step - half;
    const maxZ = (gz + 1) * step - half;
    const wx = (minX + maxX) / 2;
    const wz = (minZ + maxZ) / 2;
    const y = this.getHeightAt(wx, wz);
    return { gx, gz, wx, wz, y, step, minX, maxX, minZ, maxZ, key: `${gx},${gz}` };
  }

  updateHoveredGridCell(worldX, worldZ) {
    if (!this.gridHoverMesh) return;
    const cell = this.getGridCell(worldX, worldZ);
    this.gridHoverMesh.position.set(cell.wx, cell.y + 0.04, cell.wz);
    this.gridHoverMesh.scale.set(cell.step / (this.size / 80), 1, cell.step / (this.size / 80));
    this.gridHoverMesh.visible = true;
  }

  selectGridItem(worldX, worldZ, multi = false) {
    const cell = this.getGridCell(worldX, worldZ);
    if (!multi) {
      if (this.selectedGridCells.has(cell.key) && this.selectedGridCells.size === 1) {
        this.selectedGridCells.clear();
      } else {
        this.selectedGridCells.clear();
        this.selectedGridCells.set(cell.key, cell);
      }
    } else {
      if (this.selectedGridCells.has(cell.key)) {
        this.selectedGridCells.delete(cell.key);
      } else {
        this.selectedGridCells.set(cell.key, cell);
      }
    }

    this.updateGridSelectionVisuals();
    return Array.from(this.selectedGridCells.values());
  }

  selectGridArea(centerWorldX, centerWorldZ, radius, multi = false) {
    if (!multi) {
      this.selectedGridCells.clear();
    }

    const step = this.size / this.gridSubdivisions;
    const stepsInRadius = Math.ceil(radius / step);
    const centerCell = this.getGridCell(centerWorldX, centerWorldZ);

    for (let dx = -stepsInRadius; dx <= stepsInRadius; dx++) {
      for (let dz = -stepsInRadius; dz <= stepsInRadius; dz++) {
        const gx = centerCell.gx + dx;
        const gz = centerCell.gz + dz;
        const half = this.size / 2;
        const wx = (gx + 0.5) * step - half;
        const wz = (gz + 0.5) * step - half;

        if (Math.hypot(wx - centerWorldX, wz - centerWorldZ) <= radius) {
          const cell = this.getGridCell(wx, wz);
          this.selectedGridCells.set(cell.key, cell);
        }
      }
    }

    this.updateGridSelectionVisuals();
    return Array.from(this.selectedGridCells.values());
  }

  clearGridSelection() {
    this.selectedGridCells.clear();
    this.updateGridSelectionVisuals();
  }

  updateGridSelectionVisuals() {
    if (!this.gridSelectionGroup) return;

    while (this.gridSelectionGroup.children.length > 0) {
      const child = this.gridSelectionGroup.children[0];
      this.gridSelectionGroup.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    }

    if (this.selectedGridCells.size === 0) return;

    const step = this.size / this.gridSubdivisions;
    const tileGeo = new THREE.PlaneGeometry(step * 0.92, step * 0.92);
    tileGeo.rotateX(-Math.PI / 2);

    const tileMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    const borderMat = new THREE.LineBasicMaterial({ color: 0xf59e0b });

    this.selectedGridCells.forEach((cell) => {
      cell.y = this.getHeightAt(cell.wx, cell.wz);
      const mesh = new THREE.Mesh(tileGeo, tileMat);
      mesh.position.set(cell.wx, cell.y + 0.05, cell.wz);
      this.gridSelectionGroup.add(mesh);

      // Outline border
      const edges = new THREE.EdgesGeometry(tileGeo);
      const line = new THREE.LineSegments(edges, borderMat);
      line.position.set(cell.wx, cell.y + 0.055, cell.wz);
      this.gridSelectionGroup.add(line);
    });
  }

  // Elevate / Move only the selected grid items
  moveSelectedGridItems(deltaY) {
    if (this.selectedGridCells.size === 0) return;

    const half = this.size / 2;
    const rowSize = this.segments + 1;
    let modified = false;

    for (let i = 0; i < this.posAttr.count; i++) {
      const vx = this.posAttr.getX(i);
      const vz = this.posAttr.getZ(i);
      const cell = this.getGridCell(vx, vz);

      if (this.selectedGridCells.has(cell.key)) {
        const currentY = this.posAttr.getY(i);
        this.posAttr.setY(i, currentY + deltaY);
        modified = true;
      }
    }

    if (modified) {
      this.posAttr.needsUpdate = true;
      this.geometry.computeVertexNormals();
      this.updateGridSelectionVisuals();
      this.updateGrassHeightsInRadius(0, 0, this.size);
    }
  }

  // Smooth only the selected grid items against their surrounding neighbors
  smoothSelectedGridItems(intensity = 0.7, iterations = 3) {
    if (this.selectedGridCells.size === 0) return;

    const rowSize = this.segments + 1;
    const count = this.posAttr.count;

    for (let it = 0; it < iterations; it++) {
      const copyHeights = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        copyHeights[i] = this.posAttr.getY(i);
      }

      for (let gz = 0; gz <= this.segments; gz++) {
        for (let gx = 0; gx <= this.segments; gx++) {
          const idx = gz * rowSize + gx;
          if (idx >= count) continue;

          const vx = this.posAttr.getX(idx);
          const vz = this.posAttr.getZ(idx);
          const cell = this.getGridCell(vx, vz);

          if (this.selectedGridCells.has(cell.key)) {
            let sum = copyHeights[idx];
            let neighbors = 1;

            if (gx > 0) { sum += copyHeights[idx - 1]; neighbors++; }
            if (gx < this.segments) { sum += copyHeights[idx + 1]; neighbors++; }
            if (gz > 0) { sum += copyHeights[idx - rowSize]; neighbors++; }
            if (gz < this.segments) { sum += copyHeights[idx + rowSize]; neighbors++; }

            const avg = sum / neighbors;
            const cur = this.posAttr.getY(idx);
            this.posAttr.setY(idx, cur + (avg - cur) * intensity);
          }
        }
      }
    }

    this.posAttr.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.updateGridSelectionVisuals();
    this.updateGrassHeightsInRadius(0, 0, this.size);
  }

  // Flatten selected grid items to uniform height
  flattenSelectedGridItems(targetHeight = null) {
    if (this.selectedGridCells.size === 0) return;

    let avgH = targetHeight;
    if (avgH === null) {
      let sumH = 0;
      let count = 0;
      this.selectedGridCells.forEach((c) => {
        sumH += this.getHeightAt(c.wx, c.wz);
        count++;
      });
      avgH = sumH / count;
    }

    for (let i = 0; i < this.posAttr.count; i++) {
      const vx = this.posAttr.getX(i);
      const vz = this.posAttr.getZ(i);
      const cell = this.getGridCell(vx, vz);

      if (this.selectedGridCells.has(cell.key)) {
        this.posAttr.setY(i, avgH);
      }
    }

    this.posAttr.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.updateGridSelectionVisuals();
    this.updateGrassHeightsInRadius(0, 0, this.size);
  }

  // Color only the selected grid items
  colorSelectedGridItems(colorHex) {
    if (this.selectedGridCells.size === 0) return;
    const targetCol = new THREE.Color(colorHex);

    for (let i = 0; i < this.posAttr.count; i++) {
      const vx = this.posAttr.getX(i);
      const vz = this.posAttr.getZ(i);
      const cell = this.getGridCell(vx, vz);

      if (this.selectedGridCells.has(cell.key)) {
        this.colors[i * 3] = targetCol.r;
        this.colors[i * 3 + 1] = targetCol.g;
        this.colors[i * 3 + 2] = targetCol.b;
      }
    }

    this.colorAttr.needsUpdate = true;
  }

  // =========================================================================
  // Dynamic Mesh Subdivisions (Resamples terrain resolution seamlessly)
  // =========================================================================
  setSubdivisions(newSegments) {
    if (newSegments === this.segments) return;

    const oldGetColor = (wx, wz) => {
      const half = this.size / 2;
      const gx = ((wx + half) / this.size) * this.segments;
      const gz = ((wz + half) / this.size) * this.segments;
      const x0 = Math.max(0, Math.min(Math.floor(gx), this.segments));
      const z0 = Math.max(0, Math.min(Math.floor(gz), this.segments));
      const rowSize = this.segments + 1;
      const idx = z0 * rowSize + x0;
      if (idx >= this.posAttr.count) return { r: 0.16, g: 0.5, b: 0.27 };
      return {
        r: this.colors[idx * 3],
        g: this.colors[idx * 3 + 1],
        b: this.colors[idx * 3 + 2]
      };
    };

    const newGeo = new THREE.PlaneGeometry(this.size, this.size, newSegments, newSegments);
    newGeo.rotateX(-Math.PI / 2);
    const newPos = newGeo.attributes.position;
    const newColors = new Float32Array(newPos.count * 3);

    for (let i = 0; i < newPos.count; i++) {
      const vx = newPos.getX(i);
      const vz = newPos.getZ(i);
      const h = this.getHeightAt(vx, vz);
      newPos.setY(i, h);

      const col = oldGetColor(vx, vz);
      newColors[i * 3] = col.r;
      newColors[i * 3 + 1] = col.g;
      newColors[i * 3 + 2] = col.b;
    }

    this.geometry.dispose();
    this.geometry = newGeo;
    this.segments = newSegments;
    this.posAttr = this.geometry.attributes.position;
    this.colors = newColors;
    this.colorAttr = new THREE.BufferAttribute(this.colors, 3);
    this.geometry.setAttribute('color', this.colorAttr);

    this.geometry.computeVertexNormals();
    this.mesh.geometry = this.geometry;

    this.updateGridSelectionVisuals();
    this.updateGrassHeightsInRadius(0, 0, this.size);
  }

  // =========================================================================
  // Grid Area Move & Transform Tool
  // =========================================================================
  moveGridArea(centerWorldX, centerWorldZ, radius, deltaY, falloffType = 'smooth') {
    const half = this.size / 2;
    const rowSize = this.segments + 1;

    const minGridX = Math.max(0, Math.floor(((centerWorldX - radius + half) / this.size) * this.segments));
    const maxGridX = Math.min(this.segments, Math.ceil(((centerWorldX + radius + half) / this.size) * this.segments));
    const minGridZ = Math.max(0, Math.floor(((centerWorldZ - radius + half) / this.size) * this.segments));
    const maxGridZ = Math.min(this.segments, Math.ceil(((centerWorldZ + radius + half) / this.size) * this.segments));

    let modified = false;

    for (let gz = minGridZ; gz <= maxGridZ; gz++) {
      for (let gx = minGridX; gx <= maxGridX; gx++) {
        const idx = gz * rowSize + gx;
        if (idx >= this.posAttr.count) continue;

        const vx = this.posAttr.getX(idx);
        const vz = this.posAttr.getZ(idx);
        const dist = Math.hypot(vx - centerWorldX, vz - centerWorldZ);

        if (dist < radius) {
          let falloff = 1.0;
          if (falloffType === 'smooth') {
            falloff = 0.5 * (1 + Math.cos((dist / radius) * Math.PI));
          } else if (falloffType === 'linear') {
            falloff = Math.max(0, 1.0 - dist / radius);
          } else if (falloffType === 'plateau') {
            falloff = dist < radius * 0.6 ? 1.0 : 0.5 * (1 + Math.cos(((dist - radius * 0.6) / (radius * 0.4)) * Math.PI));
          }

          const currentY = this.posAttr.getY(idx);
          this.posAttr.setY(idx, currentY + deltaY * falloff);
          modified = true;
        }
      }
    }

    if (modified) {
      this.posAttr.needsUpdate = true;
      this.geometry.computeVertexNormals();
      this.updateGridSelectionVisuals();
      this.updateGrassHeightsInRadius(centerWorldX, centerWorldZ, radius);
    }
  }

  smoothGridArea(centerWorldX, centerWorldZ, radius, intensity = 0.6, iterations = 2) {
    const half = this.size / 2;
    const rowSize = this.segments + 1;

    for (let it = 0; it < iterations; it++) {
      const copyHeights = new Float32Array(this.posAttr.count);
      for (let i = 0; i < this.posAttr.count; i++) {
        copyHeights[i] = this.posAttr.getY(i);
      }

      const minGridX = Math.max(0, Math.floor(((centerWorldX - radius + half) / this.size) * this.segments));
      const maxGridX = Math.min(this.segments, Math.ceil(((centerWorldX + radius + half) / this.size) * this.segments));
      const minGridZ = Math.max(0, Math.floor(((centerWorldZ - radius + half) / this.size) * this.segments));
      const maxGridZ = Math.min(this.segments, Math.ceil(((centerWorldZ + radius + half) / this.size) * this.segments));

      for (let gz = minGridZ; gz <= maxGridZ; gz++) {
        for (let gx = minGridX; gx <= maxGridX; gx++) {
          const idx = gz * rowSize + gx;
          if (idx >= this.posAttr.count) continue;

          const vx = this.posAttr.getX(idx);
          const vz = this.posAttr.getZ(idx);
          const dist = Math.hypot(vx - centerWorldX, vz - centerWorldZ);

          if (dist < radius) {
            const falloff = 0.5 * (1 + Math.cos((dist / radius) * Math.PI));
            let sum = copyHeights[idx];
            let count = 1;

            if (gx > 0) { sum += copyHeights[idx - 1]; count++; }
            if (gx < this.segments) { sum += copyHeights[idx + 1]; count++; }
            if (gz > 0) { sum += copyHeights[idx - rowSize]; count++; }
            if (gz < this.segments) { sum += copyHeights[idx + rowSize]; count++; }

            const avg = sum / count;
            const currentY = this.posAttr.getY(idx);
            this.posAttr.setY(idx, currentY + (avg - currentY) * falloff * Math.min(intensity, 1.0));
          }
        }
      }
    }

    this.posAttr.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.updateGridSelectionVisuals();
    this.updateGrassHeightsInRadius(centerWorldX, centerWorldZ, radius);
  }

  smoothEntireTerrain(iterations = 2) {
    const rowSize = this.segments + 1;
    const count = this.posAttr.count;

    for (let it = 0; it < iterations; it++) {
      const copyHeights = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        copyHeights[i] = this.posAttr.getY(i);
      }

      for (let gz = 0; gz <= this.segments; gz++) {
        for (let gx = 0; gx <= this.segments; gx++) {
          const idx = gz * rowSize + gx;
          if (idx >= count) continue;

          let sum = copyHeights[idx];
          let neighbors = 1;

          if (gx > 0) { sum += copyHeights[idx - 1]; neighbors++; }
          if (gx < this.segments) { sum += copyHeights[idx + 1]; neighbors++; }
          if (gz > 0) { sum += copyHeights[idx - rowSize]; neighbors++; }
          if (gz < this.segments) { sum += copyHeights[idx + rowSize]; neighbors++; }

          this.posAttr.setY(idx, sum / neighbors);
        }
      }
    }

    this.posAttr.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.updateGridSelectionVisuals();
    this.updateGrassHeightsInRadius(0, 0, this.size);
  }

  // Exact topography matching the Aether World Map artwork:
  generateSpaciousAetherTopography() {
    const grassColor = new THREE.Color(0x288046);
    const pathColor = new THREE.Color(0x8f7556);
    const stoneColor = new THREE.Color(0x475569);
    const magicPurple = new THREE.Color(0x8b5cf6);
    const magicBlue = new THREE.Color(0x38bdf8);
    const forestDark = new THREE.Color(0x134024);

    for (let i = 0; i < this.posAttr.count; i++) {
      const x = this.posAttr.getX(i);
      const z = this.posAttr.getZ(i);
      const distFromCenter = Math.hypot(x, z);

      let h = 0.5;
      let col = grassColor.clone();

      if (distFromCenter < 11.5) {
        h = 1.3;
        if (distFromCenter < 7.5) {
          col.lerp(pathColor, 0.9);
        } else {
          col.lerp(stoneColor, 0.7);
        }
      }
      else if (distFromCenter >= 11.5 && distFromCenter <= 21.5) {
        const moatFactor = 1.0 - Math.abs((distFromCenter - 16.5) / 5.0);
        h = 0.5 - 1.35 * Math.max(0, moatFactor);
        col.lerp(stoneColor, 0.9);
      }
      else {
        const dVillage = Math.hypot(x - (-36), z - 4);
        if (dVillage < 22.0) {
          h = 0.5;
          if (dVillage < 13.5) {
            col.lerp(pathColor, 0.88);
          } else {
            col.lerp(pathColor, 0.45);
          }
        }
        else if (x > 12 && z < -10) {
          const dStones = Math.hypot(x - 32, z - (-30));
          if (dStones < 16.0) {
            h = 2.8;
            col.lerp(magicBlue, 0.45).lerp(pathColor, 0.45);
          } else if (dStones < 24.0) {
            const t = (dStones - 16.0) / 8.0;
            h = 2.8 * (1.0 - t) + 0.5 * t;
            col.lerp(stoneColor, 0.65);
          }
        }
        else if (x > 14 && z > 4) {
          const dPortal = Math.hypot(x - 34, z - 22);
          if (dPortal < 15.0) {
            h = 1.2;
            col.lerp(magicPurple, 0.55).lerp(pathColor, 0.45);
          } else if (dPortal < 22.0) {
            const t = (dPortal - 15.0) / 7.0;
            h = 1.2 * (1.0 - t) + 0.5 * t;
            col.lerp(stoneColor, 0.55);
          }
        }
        else {
          h = 0.5;
        }

        const dPathWest = distToSegment(x, z, -36, 4, -17, 2);
        const dPathEastMain = distToSegment(x, z, 17, 2, 23, 2);
        const dPathToStones = distToSegment(x, z, 23, 2, 32, -22);
        const dPathToPortal = distToSegment(x, z, 23, 2, 34, 16);
        const minPathDist = Math.min(dPathWest, dPathEastMain, dPathToStones, dPathToPortal);

        if (minPathDist < 3.4) {
          col.lerp(pathColor, Math.max(0, 1.0 - minPathDist / 3.4));
        }

        if (distFromCenter > 52.0) {
          const forestFactor = Math.min((distFromCenter - 52.0) / 22.0, 1.0);
          h += forestFactor * 4.2 + Math.sin(x * 0.15) * Math.cos(z * 0.15) * 1.8;
          col.lerp(forestDark, forestFactor * 0.9);
        }
      }

      this.posAttr.setY(i, h);
      this.originalHeights[i] = h;

      this.colors[i * 3] = col.r;
      this.colors[i * 3 + 1] = col.g;
      this.colors[i * 3 + 2] = col.b;
    }

    this.posAttr.needsUpdate = true;
    this.colorAttr.needsUpdate = true;
    this.geometry.computeVertexNormals();

    this.smoothAllColors(2);
  }

  initWater() {
    this.waterGroup = new THREE.Group();
    this.waterGroup.name = 'AetherWaterSystem';

    this.waterGeo = new THREE.PlaneGeometry(this.size + 40, this.size + 40, 1, 1);
    this.waterGeo.rotateX(-Math.PI / 2);

    this.waterMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.38,
      roughness: 0.03,
      metalness: 0.92,
      transparent: true,
      opacity: 0.84
    });

    this.waterMesh = new THREE.Mesh(this.waterGeo, this.waterMat);
    this.waterMesh.position.y = -0.32;
    this.waterMesh.receiveShadow = true;
    this.waterMesh.name = 'AetherCalmWaterMesh';
    this.waterGroup.add(this.waterMesh);

    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    const innerFoamGeo = new THREE.RingGeometry(11.2, 12.0, 48);
    innerFoamGeo.rotateX(-Math.PI / 2);
    const innerFoam = new THREE.Mesh(innerFoamGeo, foamMat);
    innerFoam.position.y = -0.31;
    this.waterGroup.add(innerFoam);

    const outerFoamGeo = new THREE.RingGeometry(21.0, 21.8, 48);
    outerFoamGeo.rotateX(-Math.PI / 2);
    const outerFoam = new THREE.Mesh(outerFoamGeo, foamMat);
    outerFoam.position.y = -0.31;
    this.waterGroup.add(outerFoam);

    const lilyMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7, side: THREE.DoubleSide });
    const lotusMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.35 });

    const lilyPadGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.04, 8);
    const lotusGeo = new THREE.OctahedronGeometry(0.18, 0);

    const lilyCount = 18;
    for (let l = 0; l < lilyCount; l++) {
      const angle = (l * Math.PI * 2) / lilyCount + (Math.random() - 0.5) * 0.2;
      const radius = 14.0 + (l % 3) * 2.2 + Math.random() * 1.5;
      const lx = Math.cos(angle) * radius;
      const lz = Math.sin(angle) * radius;

      const lily = new THREE.Group();
      const pad = new THREE.Mesh(lilyPadGeo, lilyMat);
      pad.position.y = 0.02;
      pad.scale.set(1.0 + Math.random() * 0.4, 1.0, 0.85 + Math.random() * 0.3);
      pad.rotation.y = Math.random() * Math.PI;
      lily.add(pad);

      if (l % 2 === 0) {
        const blossom = new THREE.Mesh(lotusGeo, lotusMat);
        blossom.position.set((Math.random() - 0.5) * 0.2, 0.14, (Math.random() - 0.5) * 0.2);
        blossom.scale.set(1, 1.3, 1);
        lily.add(blossom);
      }

      lily.position.set(lx, -0.30, lz);
      this.waterGroup.add(lily);
    }

    this.scene.add(this.waterGroup);
  }

  update(time) {
    // Water is completely stationary / calm
  }

  getHeightAt(worldX, worldZ) {
    const half = this.size / 2;
    if (worldX < -half || worldX > half || worldZ < -half || worldZ > half) {
      return 0.5;
    }

    const gridX = ((worldX + half) / this.size) * this.segments;
    const gridZ = ((worldZ + half) / this.size) * this.segments;

    const x0 = Math.max(0, Math.min(Math.floor(gridX), this.segments - 1));
    const z0 = Math.max(0, Math.min(Math.floor(gridZ), this.segments - 1));
    const x1 = x0 + 1;
    const z1 = z0 + 1;

    const fx = gridX - x0;
    const fz = gridZ - z0;

    const rowSize = this.segments + 1;
    const idx00 = z0 * rowSize + x0;
    const idx10 = z0 * rowSize + x1;
    const idx01 = z1 * rowSize + x0;
    const idx11 = z1 * rowSize + x1;

    if (idx11 >= this.posAttr.count) return 0.5;

    const h00 = this.posAttr.getY(idx00);
    const h10 = this.posAttr.getY(idx10);
    const h01 = this.posAttr.getY(idx01);
    const h11 = this.posAttr.getY(idx11);

    const h0 = h00 * (1 - fx) + h10 * fx;
    const h1 = h01 * (1 - fx) + h11 * fx;

    return h0 * (1 - fz) + h1 * fz;
  }

  sculpt(centerWorldX, centerWorldZ, radius, intensity, mode = 'raise') {
    const half = this.size / 2;
    const rowSize = this.segments + 1;

    const minGridX = Math.max(0, Math.floor(((centerWorldX - radius + half) / this.size) * this.segments));
    const maxGridX = Math.min(this.segments, Math.ceil(((centerWorldX + radius + half) / this.size) * this.segments));
    const minGridZ = Math.max(0, Math.floor(((centerWorldZ - radius + half) / this.size) * this.segments));
    const maxGridZ = Math.min(this.segments, Math.ceil(((centerWorldZ + radius + half) / this.size) * this.segments));

    let modified = false;
    let targetHeight = 0;

    if (mode === 'flatten') {
      targetHeight = this.getHeightAt(centerWorldX, centerWorldZ);
    }

    const riverbedColor = new THREE.Color(0x334155);

    for (let gz = minGridZ; gz <= maxGridZ; gz++) {
      for (let gx = minGridX; gx <= maxGridX; gx++) {
        const idx = gz * rowSize + gx;
        if (idx >= this.posAttr.count) continue;

        const vx = this.posAttr.getX(idx);
        const vz = this.posAttr.getZ(idx);
        const dist = Math.hypot(vx - centerWorldX, vz - centerWorldZ);

        if (dist < radius) {
          const falloff = 0.5 * (1 + Math.cos((dist / radius) * Math.PI));
          const currentY = this.posAttr.getY(idx);

          let newY = currentY;
          if (mode === 'raise') {
            newY = currentY + intensity * falloff * 0.14;
          } else if (mode === 'lower') {
            newY = currentY - intensity * falloff * 0.14;
          } else if (mode === 'dig_river' || mode === 'add_water') {
            newY = currentY + (-0.85 - currentY) * falloff * Math.min(intensity * 0.35, 1.0);
            this.colors[idx * 3] = riverbedColor.r;
            this.colors[idx * 3 + 1] = riverbedColor.g;
            this.colors[idx * 3 + 2] = riverbedColor.b;
            this.colorAttr.needsUpdate = true;
          } else if (mode === 'flatten') {
            newY = currentY + (targetHeight - currentY) * falloff * Math.min(intensity * 0.15, 1.0);
          } else if (mode === 'smooth') {
            let sum = currentY;
            let count = 1;
            if (gx > 0) { sum += this.posAttr.getY(idx - 1); count++; }
            if (gx < this.segments) { sum += this.posAttr.getY(idx + 1); count++; }
            if (gz > 0) { sum += this.posAttr.getY(idx - rowSize); count++; }
            if (gz < this.segments) { sum += this.posAttr.getY(idx + rowSize); count++; }
            const avg = sum / count;
            newY = currentY + (avg - currentY) * falloff * Math.min(intensity * 0.3, 1.0);
          }

          this.posAttr.setY(idx, newY);
          modified = true;
        }
      }
    }

    if (modified) {
      this.posAttr.needsUpdate = true;
      this.geometry.computeVertexNormals();
      this.updateGridSelectionVisuals();
      this.updateGrassHeightsInRadius(centerWorldX, centerWorldZ, radius);
    }
  }

  resetTerrain() {
    this.generateSpaciousAetherTopography();
    this.clearGridSelection();
    this.initGrass(3200);
  }

  createGrassClumpGeometry() {
    const geometries = [];
    const bladeCount = 3;

    for (let b = 0; b < bladeCount; b++) {
      const angle = (b * Math.PI) / bladeCount;
      const bladeGeo = new THREE.PlaneGeometry(0.24, 0.85, 1, 3);
      bladeGeo.translate(0, 0.42, 0);

      const pos = bladeGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const tipFactor = Math.max(0, y / 0.85);
        const x = pos.getX(i);
        pos.setX(i, x * (1.0 - tipFactor * 0.75));
        pos.setZ(i, Math.pow(tipFactor, 2.0) * 0.2);
      }

      bladeGeo.rotateY(angle);
      geometries.push(bladeGeo);
    }

    let totalVerts = 0;
    geometries.forEach((g) => (totalVerts += g.attributes.position.count));

    const mergedPos = new Float32Array(totalVerts * 3);
    const mergedNorm = new Float32Array(totalVerts * 3);
    const mergedColors = new Float32Array(totalVerts * 3);
    const mergedIndices = [];

    const rootColor = new THREE.Color(0x15803d);
    const tipColor = new THREE.Color(0x4ade80);

    let vOffset = 0;

    geometries.forEach((g) => {
      const pos = g.attributes.position;
      const norm = g.attributes.normal;
      const idx = g.index;

      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const t = Math.min(Math.max(y / 0.85, 0), 1);
        const col = rootColor.clone().lerp(tipColor, t);

        const dst = (vOffset + i) * 3;
        mergedPos[dst] = pos.getX(i);
        mergedPos[dst + 1] = pos.getY(i);
        mergedPos[dst + 2] = pos.getZ(i);

        mergedNorm[dst] = norm.getX(i);
        mergedNorm[dst + 1] = norm.getY(i);
        mergedNorm[dst + 2] = norm.getZ(i);

        mergedColors[dst] = col.r;
        mergedColors[dst + 1] = col.g;
        mergedColors[dst + 2] = col.b;
      }

      if (idx) {
        for (let j = 0; j < idx.count; j++) {
          mergedIndices.push(idx.getX(j) + vOffset);
        }
      }

      vOffset += pos.count;
      g.dispose();
    });

    const finalGeo = new THREE.BufferGeometry();
    finalGeo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
    finalGeo.setAttribute('normal', new THREE.BufferAttribute(mergedNorm, 3));
    finalGeo.setAttribute('color', new THREE.BufferAttribute(mergedColors, 3));
    finalGeo.setIndex(mergedIndices);

    return finalGeo;
  }

  initGrass(initialCount = 0) {
    if (this.grassMesh) {
      this.scene.remove(this.grassMesh);
      if (this.grassMesh.geometry) this.grassMesh.geometry.dispose();
      if (this.grassMesh.material) this.grassMesh.material.dispose();
    }

    const clumpGeo = this.createGrassClumpGeometry();

    const bladeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.6,
      metalness: 0.05,
      side: THREE.DoubleSide
    });

    this.grassMesh = new THREE.InstancedMesh(clumpGeo, bladeMat, this.maxGrass);
    this.grassMesh.castShadow = true;
    this.grassMesh.receiveShadow = true;
    this.grassList = [];

    for (let i = 0; i < initialCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 3.0 + Math.random() * 68;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const dist = Math.hypot(x, z);

      if (dist >= 11.2 && dist <= 21.8) continue;
      if (dist < 6.5) continue;
      if (Math.hypot(x - (-36), z - 4) < 12.0) continue;

      const y = this.getHeightAt(x, z);
      if (y < 0.1) continue;

      const rotY = Math.random() * Math.PI * 2;
      const scale = 0.7 + Math.random() * 0.7;

      this.grassList.push({ x, y, z, rotY, scale });
    }

    this.rebuildGrassMesh();
    this.scene.add(this.grassMesh);
  }

  exportGrass() {
    return this.grassList.map((g) => ({
      x: Number(g.x.toFixed(2)),
      z: Number(g.z.toFixed(2)),
      scale: Number((g.scale || 1.0).toFixed(2)),
      rotY: Number((g.rotY || 0).toFixed(2))
    }));
  }

  importGrass(grassArray) {
    if (!grassArray || !Array.isArray(grassArray)) return;
    this.grassList = [];
    for (const item of grassArray) {
      if (this.grassList.length >= this.maxGrass) break;
      const x = item.x;
      const z = item.z;
      const y = this.getHeightAt(x, z); // Strictly snapped to ground surface!
      const rotY = item.rotY !== undefined ? item.rotY : Math.random() * Math.PI * 2;
      const scale = item.scale !== undefined ? item.scale : 1.0;
      this.grassList.push({ x, y, z, rotY, scale });
    }
    this.rebuildGrassMesh();
  }

  updateAllGrassHeights() {
    if (!this.grassMesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < this.grassList.length; i++) {
      const g = this.grassList[i];
      g.y = this.getHeightAt(g.x, g.z); // Snapped directly on ground
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(0, g.rotY, 0);
      dummy.scale.set(g.scale, g.scale, g.scale);
      dummy.updateMatrix();
      this.grassMesh.setMatrixAt(i, dummy.matrix);
    }
    this.grassMesh.instanceMatrix.needsUpdate = true;
  }

  addGrassClump(worldX, worldZ, scale = 1.0) {
    if (this.grassList.length >= this.maxGrass) return false;
    const y = this.getHeightAt(worldX, worldZ);
    const rotY = Math.random() * Math.PI * 2;
    this.grassList.push({ x: worldX, y, z: worldZ, rotY, scale });
    this.rebuildGrassMesh();
    return true;
  }

  paintGrass(centerWorldX, centerWorldZ, radius, count = 20) {
    if (this.grassList.length >= this.maxGrass) return;

    for (let i = 0; i < count; i++) {
      if (this.grassList.length >= this.maxGrass) break;
      const r = Math.sqrt(Math.random()) * radius;
      const theta = Math.random() * Math.PI * 2;
      const x = centerWorldX + Math.cos(theta) * r;
      const z = centerWorldZ + Math.sin(theta) * r;
      const y = this.getHeightAt(x, z);
      if (y < -0.1) continue;

      const rotY = Math.random() * Math.PI * 2;
      const scale = 0.65 + Math.random() * 0.75;

      this.grassList.push({ x, y, z, rotY, scale });
    }

    this.rebuildGrassMesh();
  }

  clearGrass(centerWorldX, centerWorldZ, radius) {
    this.grassList = this.grassList.filter((g) => {
      const d = Math.hypot(g.x - centerWorldX, g.z - centerWorldZ);
      return d >= radius;
    });
    this.rebuildGrassMesh();
  }

  clearAllGrass() {
    this.grassList = [];
    this.rebuildGrassMesh();
  }

  scatterGrass(count = 500) {
    for (let i = 0; i < count; i++) {
      if (this.grassList.length >= this.maxGrass) break;
      const x = (Math.random() - 0.5) * (this.size - 20);
      const z = (Math.random() - 0.5) * (this.size - 20);
      const dist = Math.hypot(x, z);
      if (dist >= 11.2 && dist <= 21.8) continue;

      const y = this.getHeightAt(x, z);
      if (y < 0.1) continue;

      const rotY = Math.random() * Math.PI * 2;
      const scale = 0.7 + Math.random() * 0.6;
      this.grassList.push({ x, y, z, rotY, scale });
    }
    this.rebuildGrassMesh();
  }

  rebuildGrassMesh() {
    if (!this.grassMesh) return;
    const dummy = new THREE.Object3D();

    for (let i = 0; i < this.maxGrass; i++) {
      if (i < this.grassList.length) {
        const g = this.grassList[i];
        g.y = this.getHeightAt(g.x, g.z);
        dummy.position.set(g.x, g.y, g.z);
        dummy.rotation.set(0, g.rotY, 0);
        dummy.scale.set(g.scale, g.scale, g.scale);
      } else {
        dummy.position.set(0, -999, 0);
        dummy.scale.set(0, 0, 0);
      }
      dummy.updateMatrix();
      this.grassMesh.setMatrixAt(i, dummy.matrix);
    }
    this.grassMesh.instanceMatrix.needsUpdate = true;
  }

  updateGrassHeightsInRadius(centerWorldX, centerWorldZ, radius) {
    if (!this.grassMesh) return;
    const dummy = new THREE.Object3D();
    let updated = false;

    for (let i = 0; i < this.grassList.length; i++) {
      const g = this.grassList[i];
      const dist = Math.hypot(g.x - centerWorldX, g.z - centerWorldZ);
      if (dist <= radius + 1.0) {
        g.y = this.getHeightAt(g.x, g.z);
        dummy.position.set(g.x, g.y, g.z);
        dummy.rotation.set(0, g.rotY, 0);
        dummy.scale.set(g.scale, g.scale, g.scale);
        dummy.updateMatrix();
        this.grassMesh.setMatrixAt(i, dummy.matrix);
        updated = true;
      }
    }

    if (updated) {
      this.grassMesh.instanceMatrix.needsUpdate = true;
    }
  }

  setFlatPlain(colorHex = '#22c55e', height = 0.4, initialGrass = 0) {
    const col = new THREE.Color(colorHex);
    for (let i = 0; i < this.posAttr.count; i++) {
      this.posAttr.setY(i, height);
      this.originalHeights[i] = height;
      this.colors[i * 3] = col.r;
      this.colors[i * 3 + 1] = col.g;
      this.colors[i * 3 + 2] = col.b;
    }
    this.posAttr.needsUpdate = true;
    this.colorAttr.needsUpdate = true;
    this.geometry.computeVertexNormals();

    this.clearGridSelection();

    if (initialGrass > 0) {
      this.initGrass(initialGrass);
    } else {
      this.clearAllGrass();
    }
  }

  paintColor(centerWorldX, centerWorldZ, radius, colorHex, opacity = 0.6) {
    const targetCol = new THREE.Color(colorHex);
    const half = this.size / 2;
    const rowSize = this.segments + 1;

    const minGridX = Math.max(0, Math.floor(((centerWorldX - radius + half) / this.size) * this.segments));
    const maxGridX = Math.min(this.segments, Math.ceil(((centerWorldX + radius + half) / this.size) * this.segments));
    const minGridZ = Math.max(0, Math.floor(((centerWorldZ - radius + half) / this.size) * this.segments));
    const maxGridZ = Math.min(this.segments, Math.ceil(((centerWorldZ + radius + half) / this.size) * this.segments));

    let modified = false;

    for (let gz = minGridZ; gz <= maxGridZ; gz++) {
      for (let gx = minGridX; gx <= maxGridX; gx++) {
        const idx = gz * rowSize + gx;
        if (idx >= this.posAttr.count) continue;

        const vx = this.posAttr.getX(idx);
        const vz = this.posAttr.getZ(idx);
        const dist = Math.hypot(vx - centerWorldX, vz - centerWorldZ);

        if (dist < radius) {
          const falloff = 0.5 * (1 + Math.cos((dist / radius) * Math.PI));
          const blend = Math.min(opacity * falloff, 1.0);

          const r = this.colors[idx * 3];
          const g = this.colors[idx * 3 + 1];
          const b = this.colors[idx * 3 + 2];

          this.colors[idx * 3] = r + (targetCol.r - r) * blend;
          this.colors[idx * 3 + 1] = g + (targetCol.g - g) * blend;
          this.colors[idx * 3 + 2] = b + (targetCol.b - b) * blend;

          modified = true;
        }
      }
    }

    if (modified) {
      this.colorAttr.needsUpdate = true;
    }
  }

  smoothColor(centerWorldX, centerWorldZ, radius, intensity = 0.5) {
    const half = this.size / 2;
    const rowSize = this.segments + 1;

    const minGridX = Math.max(0, Math.floor(((centerWorldX - radius + half) / this.size) * this.segments));
    const maxGridX = Math.min(this.segments, Math.ceil(((centerWorldX + radius + half) / this.size) * this.segments));
    const minGridZ = Math.max(0, Math.floor(((centerWorldZ - radius + half) / this.size) * this.segments));
    const maxGridZ = Math.min(this.segments, Math.ceil(((centerWorldZ + radius + half) / this.size) * this.segments));

    let modified = false;

    for (let gz = minGridZ; gz <= maxGridZ; gz++) {
      for (let gx = minGridX; gx <= maxGridX; gx++) {
        const idx = gz * rowSize + gx;
        if (idx >= this.posAttr.count) continue;

        const vx = this.posAttr.getX(idx);
        const vz = this.posAttr.getZ(idx);
        const dist = Math.hypot(vx - centerWorldX, vz - centerWorldZ);

        if (dist < radius) {
          const falloff = 0.5 * (1 + Math.cos((dist / radius) * Math.PI));
          const blend = Math.min(intensity * falloff * 0.45, 1.0);

          let rSum = this.colors[idx * 3];
          let gSum = this.colors[idx * 3 + 1];
          let bSum = this.colors[idx * 3 + 2];
          let count = 1;

          if (gx > 0) {
            const nIdx = gz * rowSize + (gx - 1);
            rSum += this.colors[nIdx * 3];
            gSum += this.colors[nIdx * 3 + 1];
            bSum += this.colors[nIdx * 3 + 2];
            count++;
          }
          if (gx < this.segments) {
            const nIdx = gz * rowSize + (gx + 1);
            rSum += this.colors[nIdx * 3];
            gSum += this.colors[nIdx * 3 + 1];
            bSum += this.colors[nIdx * 3 + 2];
            count++;
          }
          if (gz > 0) {
            const nIdx = (gz - 1) * rowSize + gx;
            rSum += this.colors[nIdx * 3];
            gSum += this.colors[nIdx * 3 + 1];
            bSum += this.colors[nIdx * 3 + 2];
            count++;
          }
          if (gz < this.segments) {
            const nIdx = (gz + 1) * rowSize + gx;
            rSum += this.colors[nIdx * 3];
            gSum += this.colors[nIdx * 3 + 1];
            bSum += this.colors[nIdx * 3 + 2];
            count++;
          }

          const avgR = rSum / count;
          const avgG = gSum / count;
          const avgB = bSum / count;

          this.colors[idx * 3] += (avgR - this.colors[idx * 3]) * blend;
          this.colors[idx * 3 + 1] += (avgG - this.colors[idx * 3 + 1]) * blend;
          this.colors[idx * 3 + 2] += (avgB - this.colors[idx * 3 + 2]) * blend;

          modified = true;
        }
      }
    }

    if (modified) {
      this.colorAttr.needsUpdate = true;
    }
  }

  smoothAllColors(iterations = 3) {
    const rowSize = this.segments + 1;
    const count = this.posAttr.count;

    for (let it = 0; it < iterations; it++) {
      const copy = new Float32Array(this.colors);
      for (let gz = 0; gz <= this.segments; gz++) {
        for (let gx = 0; gx <= this.segments; gx++) {
          const idx = gz * rowSize + gx;
          if (idx >= count) continue;

          let rSum = copy[idx * 3];
          let gSum = copy[idx * 3 + 1];
          let bSum = copy[idx * 3 + 2];
          let neighbors = 1;

          if (gx > 0) {
            const nIdx = gz * rowSize + (gx - 1);
            rSum += copy[nIdx * 3];
            gSum += copy[nIdx * 3 + 1];
            bSum += copy[nIdx * 3 + 2];
            neighbors++;
          }
          if (gx < this.segments) {
            const nIdx = gz * rowSize + (gx + 1);
            rSum += copy[nIdx * 3];
            gSum += copy[nIdx * 3 + 1];
            bSum += copy[nIdx * 3 + 2];
            neighbors++;
          }
          if (gz > 0) {
            const nIdx = (gz - 1) * rowSize + gx;
            rSum += copy[nIdx * 3];
            gSum += copy[nIdx * 3 + 1];
            bSum += copy[nIdx * 3 + 2];
            neighbors++;
          }
          if (gz < this.segments) {
            const nIdx = (gz + 1) * rowSize + gx;
            rSum += copy[nIdx * 3];
            gSum += copy[nIdx * 3 + 1];
            bSum += copy[nIdx * 3 + 2];
            neighbors++;
          }

          this.colors[idx * 3] = rSum / neighbors;
          this.colors[idx * 3 + 1] = gSum / neighbors;
          this.colors[idx * 3 + 2] = bSum / neighbors;
        }
      }
    }
    this.colorAttr.needsUpdate = true;
  }

  exportColors() {
    const result = [];
    for (let i = 0; i < this.posAttr.count; i++) {
      const r = Math.round(this.colors[i * 3] * 255);
      const g = Math.round(this.colors[i * 3 + 1] * 255);
      const b = Math.round(this.colors[i * 3 + 2] * 255);
      result.push((r << 16) | (g << 8) | b);
    }
    return result;
  }

  importColors(colorList) {
    if (!colorList) return;
    const colorsArray = Array.isArray(colorList) ? colorList : (colorList.colors || colorList.data || []);
    if (colorsArray.length === 0) return;

    const importedCount = colorsArray.length;
    const importedDim = Math.max(2, Math.floor(Math.sqrt(importedCount)));
    const col = new THREE.Color();

    if (importedCount === this.posAttr.count) {
      for (let i = 0; i < this.posAttr.count; i++) {
        col.setHex(colorsArray[i]);
        this.colors[i * 3] = col.r;
        this.colors[i * 3 + 1] = col.g;
        this.colors[i * 3 + 2] = col.b;
      }
    } else {
      const srcSegments = importedDim - 1;
      for (let gz = 0; gz <= this.segments; gz++) {
        for (let gx = 0; gx <= this.segments; gx++) {
          const u = gx / this.segments;
          const v = gz / this.segments;
          const srcX = Math.min(Math.round(u * srcSegments), srcSegments);
          const srcZ = Math.min(Math.round(v * srcSegments), srcSegments);
          const idx = Math.min(srcZ * importedDim + srcX, colorsArray.length - 1);
          const hex = colorsArray[idx];
          if (hex !== undefined) {
            col.setHex(hex);
            const dstIdx = gz * (this.segments + 1) + gx;
            if (dstIdx < this.posAttr.count) {
              this.colors[dstIdx * 3] = col.r;
              this.colors[dstIdx * 3 + 1] = col.g;
              this.colors[dstIdx * 3 + 2] = col.b;
            }
          }
        }
      }
    }
    this.colorAttr.needsUpdate = true;
  }

  importColormap(colorData) {
    this.importColors(colorData);
  }

  exportColormap() {
    return {
      version: '2.3',
      size: this.size,
      segments: this.segments,
      colors: this.exportColors()
    };
  }

  initFloatingIslands() {
    this.floatingGroup = new THREE.Group();
    this.floatingGroup.name = 'FloatingSkyIslands';
    this.floatingGroup.visible = false;

    const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, flatShading: true });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7, flatShading: true });
    const crystalMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.5 });

    const islandPositions = [
      [-75, 45, -75, 14],
      [80, 50, -65, 16],
      [-65, 40, 75, 12],
      [75, 55, 70, 15]
    ];

    islandPositions.forEach(([ix, iy, iz, isize]) => {
      const isl = new THREE.Group();
      const top = new THREE.Mesh(new THREE.CylinderGeometry(isize, isize * 0.7, 3.5, 8), grassMat);
      top.position.y = 1.75;
      isl.add(top);

      const bottom = new THREE.Mesh(new THREE.ConeGeometry(isize * 0.7, isize * 1.3, 8), rockMat);
      bottom.position.y = -isize * 0.65;
      bottom.rotation.x = Math.PI;
      isl.add(bottom);

      const cry = new THREE.Mesh(new THREE.OctahedronGeometry(2.5), crystalMat);
      cry.position.y = 4.5;
      isl.add(cry);

      isl.position.set(ix, iy, iz);
      this.floatingGroup.add(isl);
    });

    this.scene.add(this.floatingGroup);
  }

  toggleFloatingIslands(visible) {
    if (this.floatingGroup) {
      this.floatingGroup.visible = visible;
    }
  }

  exportHeights() {
    const heights = [];
    for (let i = 0; i < this.posAttr.count; i++) {
      heights.push(Number(this.posAttr.getY(i).toFixed(3)));
    }
    return heights;
  }

  importHeights(heights) {
    if (!heights) return;
    const heightsArray = Array.isArray(heights) ? heights : (heights.heights || heights.data || []);
    if (heightsArray.length === 0) return;

    const importedCount = heightsArray.length;
    const importedDim = Math.max(2, Math.floor(Math.sqrt(importedCount)));

    if (importedCount === this.posAttr.count) {
      for (let i = 0; i < this.posAttr.count; i++) {
        this.posAttr.setY(i, heightsArray[i]);
      }
    } else {
      const srcSegments = importedDim - 1;
      for (let gz = 0; gz <= this.segments; gz++) {
        for (let gx = 0; gx <= this.segments; gx++) {
          const u = gx / this.segments;
          const v = gz / this.segments;
          const srcX = u * srcSegments;
          const srcZ = v * srcSegments;
          const x0 = Math.floor(srcX);
          const z0 = Math.floor(srcZ);
          const x1 = Math.min(x0 + 1, srcSegments);
          const z1 = Math.min(z0 + 1, srcSegments);
          const fx = srcX - x0;
          const fz = srcZ - z0;

          const idx00 = Math.min(z0 * importedDim + x0, heightsArray.length - 1);
          const idx10 = Math.min(z0 * importedDim + x1, heightsArray.length - 1);
          const idx01 = Math.min(z1 * importedDim + x0, heightsArray.length - 1);
          const idx11 = Math.min(z1 * importedDim + x1, heightsArray.length - 1);

          const h00 = heightsArray[idx00] !== undefined ? heightsArray[idx00] : 0.4;
          const h10 = heightsArray[idx10] !== undefined ? heightsArray[idx10] : 0.4;
          const h01 = heightsArray[idx01] !== undefined ? heightsArray[idx01] : 0.4;
          const h11 = heightsArray[idx11] !== undefined ? heightsArray[idx11] : 0.4;

          const h0 = h00 * (1 - fx) + h10 * fx;
          const h1 = h01 * (1 - fx) + h11 * fx;
          const h = h0 * (1 - fz) + h1 * fz;

          const dstIdx = gz * (this.segments + 1) + gx;
          if (dstIdx < this.posAttr.count) {
            this.posAttr.setY(dstIdx, h);
          }
        }
      }
    }

    this.posAttr.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.updateGridSelectionVisuals();
    this.updateAllGrassHeights();
  }

  importHeightmap(heightData) {
    this.importHeights(heightData);
  }

  exportHeightmap() {
    return {
      version: '2.3',
      size: this.size,
      segments: this.segments,
      heights: this.exportHeights()
    };
  }
}
