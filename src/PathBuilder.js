import * as THREE from 'three';

export class PathBuilder {
  constructor(scene, terrain) {
    this.scene = scene;
    this.terrain = terrain;

    this.paths = [];
    this.activePoints = [];
    this.isDrawing = false;
    this.currentStyle = 'cobblestone';
    this.currentWidth = 2.4;

    this.pathGroup = new THREE.Group();
    this.pathGroup.name = 'WorldPaths';
    this.scene.add(this.pathGroup);

    this.materials = this.createMaterials();
    this.createPreviewMesh();
  }

  createMaterials() {
    return {
      cobblestone: new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.8,
        metalness: 0.1,
        side: THREE.DoubleSide
      }),
      wood: new THREE.MeshStandardMaterial({
        color: 0x78350f,
        roughness: 0.7,
        metalness: 0.05,
        side: THREE.DoubleSide
      }),
      dirt: new THREE.MeshStandardMaterial({
        color: 0x854d0e,
        roughness: 0.9,
        metalness: 0.0,
        side: THREE.DoubleSide
      }),
      arcane: new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x0891b2,
        emissiveIntensity: 0.8,
        roughness: 0.2,
        metalness: 0.5,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide
      })
    };
  }

  createPreviewMesh() {
    const previewGeo = new THREE.BufferGeometry();
    const previewMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthTest: false
    });
    this.previewMesh = new THREE.Mesh(previewGeo, previewMat);
    this.previewMesh.visible = false;
    this.previewMesh.renderOrder = 1001;
    this.scene.add(this.previewMesh);

    // Waypoint markers group
    this.markerGroup = new THREE.Group();
    this.scene.add(this.markerGroup);
  }

  startDrawing() {
    this.isDrawing = true;
    this.activePoints = [];
    this.clearMarkers();
  }

  stopDrawing() {
    if (this.activePoints.length >= 2) {
      this.commitActivePath();
    }
    this.isDrawing = false;
    this.activePoints = [];
    this.previewMesh.visible = false;
    this.clearMarkers();
  }

  cancelDrawing() {
    this.isDrawing = false;
    this.activePoints = [];
    this.previewMesh.visible = false;
    this.clearMarkers();
  }

  addPoint(worldX, worldZ) {
    if (!this.isDrawing) return;

    this.activePoints.push(new THREE.Vector2(worldX, worldZ));
    this.createWaypointMarker(worldX, worldZ, this.activePoints.length);

    if (this.activePoints.length >= 2) {
      this.updatePreview(worldX, worldZ);
    }
  }

  undoPoint() {
    if (this.activePoints.length > 0) {
      this.activePoints.pop();
      if (this.markerGroup.children.length > 0) {
        const lastMarker = this.markerGroup.children[this.markerGroup.children.length - 1];
        this.markerGroup.remove(lastMarker);
      }
      if (this.activePoints.length === 0) {
        this.previewMesh.visible = false;
      }
    }
  }

  updatePreview(cursorX, cursorZ) {
    if (!this.isDrawing || this.activePoints.length === 0) {
      this.previewMesh.visible = false;
      return;
    }

    const allPts = [...this.activePoints, new THREE.Vector2(cursorX, cursorZ)];
    const geo = this.buildRibbonGeometry(allPts, this.currentWidth);

    if (geo) {
      if (this.previewMesh.geometry) this.previewMesh.geometry.dispose();
      this.previewMesh.geometry = geo;
      this.previewMesh.visible = true;
    }
  }

  commitActivePath() {
    if (this.activePoints.length < 2) return null;

    const pathData = {
      id: 'path_' + Date.now(),
      style: this.currentStyle,
      width: this.currentWidth,
      points: this.activePoints.map((p) => [Number(p.x.toFixed(2)), Number(p.y.toFixed(2))])
    };

    this.constructPathMesh(pathData);
    this.paths.push(pathData);
    return pathData;
  }

  constructPathMesh(pathData) {
    const pts = pathData.points.map((p) => new THREE.Vector2(p[0], p[1]));

    if (pathData.style === 'fence') {
      const fenceGroup = this.buildFenceGroup(pts);
      fenceGroup.userData = { pathId: pathData.id };
      this.pathGroup.add(fenceGroup);
      return fenceGroup;
    }

    const geo = this.buildRibbonGeometry(pts, pathData.width);
    if (!geo) return null;

    const mat = this.materials[pathData.style] || this.materials.cobblestone;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    mesh.userData = { pathId: pathData.id };
    this.pathGroup.add(mesh);
    return mesh;
  }

  buildRibbonGeometry(points, width) {
    if (points.length < 2) return null;

    const positions = [];
    const uvs = [];
    const indices = [];

    const halfWidth = width / 2;
    let vertexCount = 0;
    let distanceTraveled = 0;

    // Resample points into small equidistant segments (0.8m) to conform to terrain elevation
    const finePoints = [];
    finePoints.push(points[0]);

    for (let i = 0; i < points.length - 1; i++) {
      const p1 = points[i];
      const p2 = points[i + 1];
      const segDist = p1.distanceTo(p2);
      const steps = Math.max(1, Math.ceil(segDist / 0.8));

      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        finePoints.push(new THREE.Vector2(
          p1.x + (p2.x - p1.x) * t,
          p1.y + (p2.y - p1.y) * t
        ));
      }
    }

    for (let i = 0; i < finePoints.length; i++) {
      const cur = finePoints[i];
      let tangent = new THREE.Vector2(0, 1);

      if (i < finePoints.length - 1) {
        tangent = new THREE.Vector2().subVectors(finePoints[i + 1], cur).normalize();
      } else if (i > 0) {
        tangent = new THREE.Vector2().subVectors(cur, finePoints[i - 1]).normalize();
      }

      // Perpendicular vector for road width
      const normal = new THREE.Vector2(-tangent.y, tangent.x).multiplyScalar(halfWidth);

      const leftX = cur.x + normal.x;
      const leftZ = cur.y + normal.y;
      const leftY = (this.terrain ? this.terrain.getHeightAt(leftX, leftZ) : 0) + 0.04;

      const rightX = cur.x - normal.x;
      const rightZ = cur.y - normal.y;
      const rightY = (this.terrain ? this.terrain.getHeightAt(rightX, rightZ) : 0) + 0.04;

      positions.push(leftX, leftY, leftZ);
      positions.push(rightX, rightY, rightZ);

      if (i > 0) {
        distanceTraveled += cur.distanceTo(finePoints[i - 1]);
      }
      uvs.push(0, distanceTraveled / width);
      uvs.push(1, distanceTraveled / width);

      if (i > 0) {
        const i0 = (i - 1) * 2;
        const i1 = i0 + 1;
        const i2 = i * 2;
        const i3 = i2 + 1;

        indices.push(i0, i2, i1);
        indices.push(i1, i2, i3);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    return geo;
  }

  buildFenceGroup(points) {
    const group = new THREE.Group();
    const woodMat = this.materials.wood;
    const postGeo = new THREE.BoxGeometry(0.16, 1.1, 0.16);
    const railGeo = new THREE.BoxGeometry(0.1, 0.08, 1);

    for (let i = 0; i < points.length - 1; i++) {
      const p1 = points[i];
      const p2 = points[i + 1];
      const segDist = p1.distanceTo(p2);
      const steps = Math.max(1, Math.ceil(segDist / 2.0));

      for (let s = 0; s < steps; s++) {
        const t1 = s / steps;
        const t2 = (s + 1) / steps;

        const x1 = p1.x + (p2.x - p1.x) * t1;
        const z1 = p1.y + (p2.y - p1.y) * t1;
        const y1 = (this.terrain ? this.terrain.getHeightAt(x1, z1) : 0);

        const x2 = p1.x + (p2.x - p1.x) * t2;
        const z2 = p1.y + (p2.y - p1.y) * t2;
        const y2 = (this.terrain ? this.terrain.getHeightAt(x2, z2) : 0);

        // Fence post
        const post = new THREE.Mesh(postGeo, woodMat);
        post.position.set(x1, y1 + 0.55, z1);
        post.castShadow = true;
        group.add(post);

        // Rails connecting to next post
        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;
        const midZ = (z1 + z2) / 2;
        const len = Math.hypot(x2 - x1, z2 - z1);
        const angle = Math.atan2(x2 - x1, z2 - z1);

        const railTop = new THREE.Mesh(railGeo, woodMat);
        railTop.scale.set(1, 1, len);
        railTop.position.set(midX, midY + 0.8, midZ);
        railTop.rotation.y = angle;
        railTop.castShadow = true;
        group.add(railTop);

        const railBot = new THREE.Mesh(railGeo, woodMat);
        railBot.scale.set(1, 1, len);
        railBot.position.set(midX, midY + 0.4, midZ);
        railBot.rotation.y = angle;
        railBot.castShadow = true;
        group.add(railBot);
      }
    }

    const last = points[points.length - 1];
    const lastY = (this.terrain ? this.terrain.getHeightAt(last.x, last.y) : 0);
    const endPost = new THREE.Mesh(postGeo, woodMat);
    endPost.position.set(last.x, lastY + 0.55, last.y);
    endPost.castShadow = true;
    group.add(endPost);

    return group;
  }

  createWaypointMarker(x, z, num) {
    const y = (this.terrain ? this.terrain.getHeightAt(x, z) : 0) + 0.5;
    const markerGeo = new THREE.CylinderGeometry(0.3, 0.05, 0.8, 8);
    const markerMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const marker = new THREE.Mesh(markerGeo, markerMat);
    marker.position.set(x, y, z);
    this.markerGroup.add(marker);
  }

  clearMarkers() {
    while (this.markerGroup.children.length > 0) {
      const obj = this.markerGroup.children[0];
      if (obj.geometry) obj.geometry.dispose();
      this.markerGroup.remove(obj);
    }
  }

  clearAllPaths() {
    while (this.pathGroup.children.length > 0) {
      const obj = this.pathGroup.children[0];
      if (obj.geometry) obj.geometry.dispose();
      this.pathGroup.remove(obj);
    }
    this.paths = [];
    this.clearMarkers();
  }

  addPresetPath(fromPos, toPos, style = 'cobblestone', width = 2.4) {
    const pathData = {
      id: 'path_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      style,
      width,
      points: [
        [Number(fromPos[0].toFixed(2)), Number(fromPos[2].toFixed(2))],
        [Number(toPos[0].toFixed(2)), Number(toPos[2].toFixed(2))]
      ]
    };
    this.constructPathMesh(pathData);
    this.paths.push(pathData);
    return pathData;
  }

  exportPaths() {
    return this.paths;
  }

  importPaths(pathsData) {
    if (!Array.isArray(pathsData)) return;
    this.clearAllPaths();
    pathsData.forEach((p) => {
      this.constructPathMesh(p);
      this.paths.push(p);
    });
  }
}
