import * as THREE from 'three';

export class WorldObjects {
  constructor(scene, terrain) {
    this.scene = scene;
    this.terrain = terrain;
    this.objects = new Map();
    this.animatedWaterSprays = [];
    this.floatingFireflies = [];
    this.treePositions = [];
    this.boundaryTreeColliders = [];

    this.initLandmarks();
    this.initBridges();
    this.initCentralWaterfalls();
    this.initRealisticPathways();
    this.initRichWorldVegetation();
    this.initDenseForestBoundary();
  }

  registerObject(id, name, group, defaultPos, meta = {}) {
    group.position.set(defaultPos[0], defaultPos[1] || 0.5, defaultPos[2]);
    group.userData = {
      id,
      name,
      fixed: false,
      isInteractive: meta.isInteractive || false,
      interactionRadius: meta.interactionRadius || 5.0,
      cameraFocusOffset: meta.cameraFocusOffset || new THREE.Vector3(0, 3.0, 5.5),
      cameraLookOffset: meta.cameraLookOffset || new THREE.Vector3(0, 1.5, 0),
      title: meta.title || name,
      zoneNumber: meta.zoneNumber || null,
      ...meta
    };

    this.scene.add(group);
    this.objects.set(id, group);
    return group;
  }

  initLandmarks() {
    this.createWorldTreeAndSword();
    this.createVillageFountainPlaza();
    this.createAncientStones();
    this.createPortalGate();
  }

  // =========================================================================
  // ZONE 1: World Tree & Sword in Stone (Center Island [0, 1.3, 0])
  // =========================================================================
  createWorldTreeAndSword() {
    const group = new THREE.Group();

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8, flatShading: true });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.2 });
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6, flatShading: true });
    const fireflyMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    // Concentric Circular Stone Dais & Steps
    const outerRing = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.8, 0.35, 32), stoneMat);
    outerRing.position.y = 0.18;
    outerRing.receiveShadow = true;
    group.add(outerRing);

    const midRing = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.9, 0.45, 28), stoneMat);
    midRing.position.y = 0.45;
    midRing.receiveShadow = true;
    group.add(midRing);

    // Stone Steps leading up to dais (South facing)
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 0.8), stoneMat);
      step.position.set(0, 0.1 + s * 0.14, 5.6 - s * 0.7);
      step.receiveShadow = true;
      group.add(step);
    }

    // Pedestal Stone & Sword of Legends (Front of Tree)
    const pedestal = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 0), stoneMat);
    pedestal.position.set(0, 1.0, 2.2);
    pedestal.scale.set(1.5, 0.75, 1.5);
    pedestal.castShadow = true;
    group.add(pedestal);

    const swordMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.95,
      roughness: 0.08,
      emissive: 0xfef08a,
      emissiveIntensity: 0.8
    });

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.4, 0.06), swordMat);
    blade.position.set(0, 2.3, 2.2);
    blade.castShadow = true;
    group.add(blade);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.2), goldMat);
    guard.position.set(0, 3.3, 2.2);
    group.add(guard);

    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.7), stoneMat);
    hilt.position.set(0, 3.7, 2.2);
    group.add(hilt);

    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), goldMat);
    pommel.position.set(0, 4.1, 2.2);
    group.add(pommel);

    const swordLight = new THREE.PointLight(0xfef08a, 2.5, 12);
    swordLight.position.set(0, 2.6, 2.2);
    group.add(swordLight);

    // Mighty World Tree (Positioned behind sword)
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 4.8, 13.0, 12), barkMat);
    trunk.position.set(0, 6.5, -3.0);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    // Tree Roots spreading into the ground
    for (let r = 0; r < 6; r++) {
      const angle = (r * Math.PI * 2) / 6;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.3, 5.5, 6), barkMat);
      root.position.set(Math.cos(angle) * 4.0, 0.9, -3.0 + Math.sin(angle) * 4.0);
      root.rotation.z = Math.cos(angle) * 0.5;
      root.rotation.x = Math.sin(angle) * 0.5;
      group.add(root);
    }

    // Lush Spreading Canopies
    const canopies = [
      [0, 15.5, -3.0, 8.8],
      [-4.2, 13.8, -1.2, 6.0],
      [4.2, 14.0, -1.8, 5.8],
      [1.8, 13.5, 1.8, 5.2],
      [-2.6, 14.5, -5.8, 5.5]
    ];

    canopies.forEach(([cx, cy, cz, cscale]) => {
      const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(cscale, 1), leafMat);
      foliage.position.set(cx, cy, cz);
      foliage.castShadow = true;
      group.add(foliage);
    });

    // Hanging Golden Lanterns / Fireflies under canopy
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI * 2) / 12;
      const radius = 3.2 + (i % 2) * 1.8;
      const fly = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), fireflyMat);
      const fx = Math.cos(angle) * radius;
      const fz = -3.0 + Math.sin(angle) * radius;
      const fy = 7.5 + (i % 3) * 0.9;
      fly.position.set(fx, fy, fz);
      group.add(fly);

      this.floatingFireflies.push({
        mesh: fly,
        baseY: fy,
        offset: i * 0.8,
        speed: 1.2 + (i % 3) * 0.4
      });
    }

    this.registerObject('world_tree', 'World Tree & Sword of Legends', group, [0, 1.3, 0], {
      isInteractive: true,
      interactionRadius: 6.0,
      cameraFocusOffset: new THREE.Vector3(0, 3.2, 6.0),
      cameraLookOffset: new THREE.Vector3(0, 2.2, 2.2),
      title: 'Zone 1: World Tree (Members)',
      zoneNumber: 1
    });
  }

  // =========================================================================
  // Cliffside Waterfalls flowing from Central Island into the Moat
  // =========================================================================
  initCentralWaterfalls() {
    this.waterfallGroup = new THREE.Group();
    this.waterfallGroup.name = 'IslandWaterfalls';

    const rockMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9, flatShading: true });
    const foamMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.88,
      roughness: 0.2
    });

    const fallLocations = [
      [7.5, 7.5, Math.PI / 4],
      [-7.5, 7.5, -Math.PI / 4],
      [0, -10.5, Math.PI]
    ];

    fallLocations.forEach(([fx, fz, rotY]) => {
      const cascade = new THREE.Group();

      const ledge = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 0), rockMat);
      ledge.position.set(0, 0.4, 0);
      ledge.scale.set(1.4, 0.6, 1.2);
      cascade.add(ledge);

      const stream = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8, 2, 4), foamMat);
      stream.position.set(0, -0.4, 0.8);
      stream.rotation.x = Math.PI / 6;
      cascade.add(stream);

      const splash = new THREE.Mesh(new THREE.RingGeometry(0.3, 1.4, 16), foamMat);
      splash.position.set(0, -1.1, 1.3);
      splash.rotation.x = -Math.PI / 2;
      cascade.add(splash);

      cascade.position.set(fx, 1.1, fz);
      cascade.rotation.y = rotY;
      this.waterfallGroup.add(cascade);
    });

    this.scene.add(this.waterfallGroup);
  }

  // =========================================================================
  // ZONE 2: Village Fountain & Medieval Cottages (West [-36, 0.5, 4])
  // =========================================================================
  createVillageFountainPlaza() {
    const group = new THREE.Group();

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.75 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.5,
      roughness: 0.1,
      metalness: 0.6,
      transparent: true,
      opacity: 0.85
    });

    // Circular Cobblestone Plaza Dais
    const plazaPavement = new THREE.Mesh(new THREE.CylinderGeometry(11.0, 11.5, 0.2, 36), darkStoneMat);
    plazaPavement.position.y = 0.1;
    plazaPavement.receiveShadow = true;
    group.add(plazaPavement);

    // Stone Fountain Basin
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.0, 0.8, 24), stoneMat);
    basin.position.y = 0.4;
    basin.castShadow = true;
    basin.receiveShadow = true;
    group.add(basin);

    const water = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.1, 24), waterMat);
    water.position.y = 0.7;
    group.add(water);

    // Central Tiered Pillar
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 1.6, 16), stoneMat);
    stem.position.y = 1.2;
    stem.castShadow = true;
    group.add(stem);

    const midBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.4, 20), stoneMat);
    midBowl.position.y = 1.8;
    midBowl.castShadow = true;
    group.add(midBowl);

    const midWater = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.08, 16), waterMat);
    midWater.position.y = 2.0;
    group.add(midWater);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.0, 12), stoneMat);
    spire.position.y = 2.5;
    spire.castShadow = true;
    group.add(spire);

    const fountainLight = new THREE.PointLight(0x38bdf8, 2.0, 12);
    fountainLight.position.set(0, 2.5, 0);
    group.add(fountainLight);

    // Medieval Cottages flanking the circular plaza
    this.createVillageCottage(group, [-11.0, 0, -4.0], Math.PI / 4, 1.15);  // North-West Cottage
    this.createVillageCottage(group, [-11.5, 0, 7.5], -Math.PI / 6, 1.1);   // South-West Cottage
    this.createVillageCottage(group, [4.0, 0, -11.0], Math.PI / 1.8, 1.2);  // North Cottage
    this.createVillageCottage(group, [7.5, 0, 8.5], -Math.PI / 2.2, 1.05); // South-East Cottage

    this.registerObject('village_fountain', 'Village Fountain Plaza', group, [-36, 0.5, 4], {
      isInteractive: true,
      interactionRadius: 8.0,
      cameraFocusOffset: new THREE.Vector3(0, 3.0, 6.0),
      cameraLookOffset: new THREE.Vector3(0, 1.5, 0),
      title: 'Zone 2: Village Fountain (Sponsors)',
      zoneNumber: 2
    });
  }

  createVillageCottage(parentGroup, pos, rotY, scale = 1.0) {
    const cottage = new THREE.Group();

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x3730a3, roughness: 0.5 });
    const winMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.2 });

    const walls = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.2, 3.6), wallMat);
    walls.position.y = 1.6;
    walls.castShadow = true;
    walls.receiveShadow = true;
    cottage.add(walls);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 2.4, 4), roofMat);
    roof.position.y = 4.2;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.25, 1.0, 0.95);
    roof.castShadow = true;
    cottage.add(roof);

    [-2.3, 2.3].forEach((x) => {
      [-1.7, 1.7].forEach((z) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.2, 0.3), woodMat);
        post.position.set(x, 1.6, z);
        post.castShadow = true;
        cottage.add(post);
      });
    });

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.8, 0.1), woodMat);
    door.position.set(0, 0.9, 1.82);
    cottage.add(door);

    const win1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.1), winMat);
    win1.position.set(1.4, 1.8, 1.82);
    cottage.add(win1);

    const win2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.1), winMat);
    win2.position.set(-1.4, 1.8, 1.82);
    cottage.add(win2);

    cottage.position.set(pos[0], pos[1], pos[2]);
    cottage.rotation.y = rotY;
    cottage.scale.set(scale, scale, scale);
    parentGroup.add(cottage);
  }

  // =========================================================================
  // ZONE 3: Ancient Stones Shrine (Top-Right [32, 2.8, -30])
  // =========================================================================
  createAncientStones() {
    const group = new THREE.Group();

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, flatShading: true });
    const blueRuneMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 2.2
    });

    const plateau = new THREE.Mesh(new THREE.CylinderGeometry(9.0, 10.0, 0.5, 28), stoneMat);
    plateau.position.y = 0.25;
    plateau.receiveShadow = true;
    group.add(plateau);

    for (let s = 0; s < 5; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 0.9), stoneMat);
      step.position.set(-5.5 + s * 0.9, -0.6 + s * 0.2, 6.5 - s * 0.9);
      step.rotation.y = -Math.PI / 4;
      step.receiveShadow = true;
      group.add(step);
    }

    const centralStone = new THREE.Mesh(new THREE.BoxGeometry(1.8, 4.8, 0.8), stoneMat);
    centralStone.position.set(0, 2.4, -2.5);
    centralStone.castShadow = true;
    group.add(centralStone);

    const centralRune = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.8), blueRuneMat);
    centralRune.position.set(0, 2.6, -2.08);
    group.add(centralRune);

    const runeLight = new THREE.PointLight(0x38bdf8, 3.0, 14);
    runeLight.position.set(0, 2.8, -1.5);
    group.add(runeLight);

    const menhirCount = 7;
    for (let i = 0; i < menhirCount; i++) {
      const angle = (i * Math.PI * 2) / menhirCount;
      const radius = 5.6;
      const mx = Math.cos(angle) * radius;
      const mz = Math.sin(angle) * radius;

      const menhir = new THREE.Group();
      const stone = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.2 + (i % 3) * 0.4, 0.6), stoneMat);
      stone.position.y = 1.6;
      stone.rotation.z = (Math.random() - 0.5) * 0.12;
      stone.castShadow = true;
      menhir.add(stone);

      const rune = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 1.6), blueRuneMat);
      rune.position.set(0, 1.8, 0.32);
      menhir.add(rune);

      menhir.position.set(mx, 0.4, mz);
      menhir.lookAt(0, 0.4, 0);
      group.add(menhir);
    }

    this.registerObject('ancient_stones', 'Ancient Stones Shrine', group, [32, 2.8, -30], {
      isInteractive: true,
      interactionRadius: 7.5,
      cameraFocusOffset: new THREE.Vector3(-6.0, 3.5, 6.0),
      cameraLookOffset: new THREE.Vector3(0, 2.0, -1.0),
      title: 'Zone 3: Ancient Stones (Projects)',
      zoneNumber: 3
    });
  }

  // =========================================================================
  // ZONE 4: Dimensional Portal Gate (Bottom-Right [34, 1.2, 22])
  // =========================================================================
  createPortalGate() {
    const group = new THREE.Group();

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8, flatShading: true });
    const purpleRuneMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x7e22ce,
      emissiveIntensity: 2.5
    });
    const vortexMat = new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });

    const base1 = new THREE.Mesh(new THREE.CylinderGeometry(7.0, 7.5, 0.4, 28), stoneMat);
    base1.position.y = 0.2;
    base1.receiveShadow = true;
    group.add(base1);

    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 0.4, 24), stoneMat);
    base2.position.y = 0.55;
    base2.receiveShadow = true;
    group.add(base2);

    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 0.8), stoneMat);
      step.position.set(-4.2 + s * 0.8, -0.2 + s * 0.18, -4.2 + s * 0.8);
      step.rotation.y = Math.PI / 4;
      step.receiveShadow = true;
      group.add(step);
    }

    const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 1.1), stoneMat);
    p1.position.set(0, 2.6, -2.4);
    p1.castShadow = true;
    group.add(p1);

    const p2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 1.1), stoneMat);
    p2.position.set(0, 2.6, 2.4);
    p2.castShadow = true;
    group.add(p2);

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 6.0), stoneMat);
    lintel.position.set(0, 5.2, 0);
    lintel.castShadow = true;
    group.add(lintel);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.16, 16, 32), purpleRuneMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(0, 2.8, 0);
    group.add(ring);

    this.portalVortex = new THREE.Mesh(new THREE.CircleGeometry(2.0, 24), vortexMat);
    this.portalVortex.rotation.y = Math.PI / 2;
    this.portalVortex.position.set(0, 2.8, 0);
    group.add(this.portalVortex);

    [-3.2, 3.2].forEach((bz) => {
      const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 1.2, 8), stoneMat);
      brazier.position.set(-2.8, 1.1, bz);
      group.add(brazier);

      const fire = new THREE.Mesh(new THREE.OctahedronGeometry(0.25), purpleRuneMat);
      fire.position.set(-2.8, 1.8, bz);
      group.add(fire);
    });

    const portalLight = new THREE.PointLight(0xa855f7, 3.8, 18);
    portalLight.position.set(0, 3.2, 0);
    group.add(portalLight);

    this.registerObject('portal_gate', 'Dimensional Portal Gate', group, [34, 1.2, 22], {
      isInteractive: true,
      interactionRadius: 7.0,
      cameraFocusOffset: new THREE.Vector3(-7.5, 4.0, 0),
      cameraLookOffset: new THREE.Vector3(0, 3.2, 0),
      title: 'Zone 4: Dimensional Portal Gate (Contact)',
      zoneNumber: 4
    });
  }

  // =========================================================================
  // 3 Wooden Footbridges Spanning Across the Circular Moat
  // =========================================================================
  initBridges() {
    this.createFootbridge('bridge_west', [-14.5, 0.9, 2], Math.PI / 10, 11.5);
    this.createFootbridge('bridge_east', [14.5, 0.9, 2], -Math.PI / 10, 11.5);
    this.createFootbridge('bridge_northwest', [-10.5, 0.8, -14.5], -Math.PI / 3, 10.0);
  }

  createFootbridge(id, pos, rotY, length = 11.5) {
    const group = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });

    const deckGeo = new THREE.BoxGeometry(3.2, 0.3, length);
    const deck = new THREE.Mesh(deckGeo, woodMat);
    deck.position.y = 0.15;
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);

    const pierGeo = new THREE.BoxGeometry(3.4, 2.2, 1.2);
    const pier1 = new THREE.Mesh(pierGeo, stoneMat);
    pier1.position.set(0, -0.7, -length / 2 + 0.6);
    group.add(pier1);

    const pier2 = new THREE.Mesh(pierGeo, stoneMat);
    pier2.position.set(0, -0.7, length / 2 - 0.6);
    group.add(pier2);

    const postGeo = new THREE.BoxGeometry(0.14, 1.05, 0.14);
    const railGeo = new THREE.BoxGeometry(0.12, 0.12, length);

    [-1.52, 1.52].forEach((rx) => {
      const rail = new THREE.Mesh(railGeo, woodMat);
      rail.position.set(rx, 0.85, 0);
      rail.castShadow = true;
      group.add(rail);

      const midRail = new THREE.Mesh(railGeo, woodMat);
      midRail.position.set(rx, 0.45, 0);
      group.add(midRail);

      const postSteps = 5;
      for (let p = 0; p <= postSteps; p++) {
        const pz = -length / 2 + (p / postSteps) * length;
        const post = new THREE.Mesh(postGeo, woodMat);
        post.position.set(rx, 0.52, pz);
        post.castShadow = true;
        group.add(post);
      }
    });

    group.position.set(pos[0], pos[1], pos[2]);
    group.rotation.y = rotY;

    this.scene.add(group);
    this.objects.set(id, group);
  }

  // =========================================================================
  // Realistic Paved Cobblestone Pathways with Stone Kerbs
  // =========================================================================
  initRealisticPathways() {
    this.pathwayGroup = new THREE.Group();
    this.pathwayGroup.name = 'RealisticPavedRoads';

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x947c5d,
      roughness: 0.85,
      metalness: 0.08
    });
    const kerbMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.8
    });

    this.buildPavedRoadSegment([-36, 4], [-21, 2], 3.2, stoneMat, kerbMat);
    this.buildPavedRoadSegment([5, 1], [10, 1], 3.0, stoneMat, kerbMat);
    this.buildPavedRoadSegment([20, 2], [24, 2], 3.2, stoneMat, kerbMat);
    this.buildPavedRoadSegment([24, 2], [28, -12], 3.0, stoneMat, kerbMat);
    this.buildPavedRoadSegment([28, -12], [32, -22], 3.0, stoneMat, kerbMat);
    this.buildPavedRoadSegment([24, 2], [28, 12], 3.0, stoneMat, kerbMat);
    this.buildPavedRoadSegment([28, 12], [34, 16], 3.0, stoneMat, kerbMat);

    this.scene.add(this.pathwayGroup);
  }

  buildPavedRoadSegment(p1, p2, width, roadMat, kerbMat) {
    const start = new THREE.Vector2(p1[0], p1[1]);
    const end = new THREE.Vector2(p2[0], p2[1]);
    const len = start.distanceTo(end);
    const angle = Math.atan2(end.x - start.x, end.y - start.y);
    const midX = (start.x + end.x) / 2;
    const midZ = (start.y + end.y) / 2;
    const y = 0.52;

    const road = new THREE.Mesh(new THREE.BoxGeometry(width, 0.04, len), roadMat);
    road.position.set(midX, y, midZ);
    road.rotation.y = angle;
    road.receiveShadow = true;
    this.pathwayGroup.add(road);

    const kerbGeo = new THREE.BoxGeometry(0.2, 0.08, len);
    const leftKerb = new THREE.Mesh(kerbGeo, kerbMat);
    leftKerb.position.set(midX - Math.cos(angle) * (width / 2), y + 0.02, midZ + Math.sin(angle) * (width / 2));
    leftKerb.rotation.y = angle;
    this.pathwayGroup.add(leftKerb);

    const rightKerb = new THREE.Mesh(kerbGeo, kerbMat);
    rightKerb.position.set(midX + Math.cos(angle) * (width / 2), y + 0.02, midZ - Math.sin(angle) * (width / 2));
    rightKerb.rotation.y = angle;
    this.pathwayGroup.add(rightKerb);
  }

  // =========================================================================
  // Rich World Vegetation (Placed Trees, Groves, Blossoms & Boulders)
  // =========================================================================
  initRichWorldVegetation() {
    this.vegetationGroup = new THREE.Group();
    this.vegetationGroup.name = 'RichWorldVegetation';

    const barkMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65, flatShading: true });
    const cherryMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.6, flatShading: true });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, flatShading: true });

    this.treePositions = [
      // Village Surrounding Trees & Cherry Blossoms
      [-48, 6, 'cherry', 1.3],
      [-45, -6, 'oak', 1.2],
      [-42, 18, 'pine', 1.4],
      [-30, 20, 'oak', 1.1],
      [-28, -12, 'cherry', 1.2],
      [-40, -16, 'pine', 1.3],

      // Riverbank & Bridge Flanking Trees
      [-20, 10, 'oak', 1.1],
      [-19, -8, 'pine', 1.2],
      [-10, 18, 'oak', 1.0],
      [8, 18, 'pine', 1.1],
      [18, -10, 'oak', 1.2],
      [20, 14, 'pine', 1.1],

      // Central Island Accent Trees & Rocks
      [-5.5, -4.5, 'oak', 0.85],
      [5.5, -3.5, 'oak', 0.85],
      [-5.0, 4.0, 'rock', 1.2],
      [5.0, 4.0, 'rock', 1.1],

      // Ancient Stones Plateau Surrounding Mountain Pines
      [26, -38, 'pine', 1.5],
      [42, -38, 'pine', 1.6],
      [46, -26, 'pine', 1.4],
      [32, -44, 'pine', 1.7],
      [22, -26, 'rock', 1.5],

      // Portal Gate Surrounding Arcane Trees
      [46, 28, 'oak', 1.3],
      [44, 12, 'cherry', 1.2],
      [28, 30, 'pine', 1.4],
      [42, 34, 'rock', 1.3],

      // Pathways Flanking Groves
      [24, -4, 'oak', 1.0],
      [34, -8, 'pine', 1.2],
      [26, 8, 'oak', 1.0],
      [38, 6, 'pine', 1.3]
    ];

    this.treePositions.forEach(([tx, tz, type, scale]) => {
      const y = this.terrain ? this.terrain.getHeightAt(tx, tz) : 0.5;
      const group = new THREE.Group();

      if (type === 'cherry' || type === 'oak') {
        const mat = type === 'cherry' ? cherryMat : leafMat;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 2.5, 6), barkMat);
        trunk.position.y = 1.25;
        group.add(trunk);

        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.0, 1), mat);
        crown.position.y = 3.2;
        group.add(crown);
      } else if (type === 'pine') {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.4, 2.0, 6), barkMat);
        trunk.position.y = 1.0;
        group.add(trunk);

        const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.2, 6), leafMat);
        c1.position.y = 2.4;
        group.add(c1);

        const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.8, 6), leafMat);
        c2.position.y = 3.6;
        group.add(c2);

        const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.4, 6), leafMat);
        c3.position.y = 4.6;
        group.add(c3);
      } else if (type === 'rock') {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2, 0), rockMat);
        rock.position.y = 0.6;
        rock.scale.set(1.4, 0.8, 1.2);
        group.add(rock);
      }

      group.position.set(tx, y, tz);
      group.scale.set(scale, scale, scale);
      group.rotation.y = Math.random() * Math.PI * 2;
      this.vegetationGroup.add(group);
    });

    this.scene.add(this.vegetationGroup);
  }

  // =========================================================================
  // Dense Forest Boundary & Perimeter Framing
  // =========================================================================
  initDenseForestBoundary() {
    this.forestGroup = new THREE.Group();
    this.forestGroup.name = 'DenseForestBoundary';

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.7, flatShading: true });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, flatShading: true });

    const trunkGeo = new THREE.CylinderGeometry(0.3, 0.55, 2.8, 6);
    const cone1Geo = new THREE.ConeGeometry(2.2, 2.8, 6);
    const cone2Geo = new THREE.ConeGeometry(1.7, 2.4, 6);
    const cone3Geo = new THREE.ConeGeometry(1.1, 1.8, 6);

    this.boundaryTreeColliders = [];
    const treeCount = 95;

    for (let i = 0; i < treeCount; i++) {
      const angle = (i * Math.PI * 2) / treeCount + (Math.random() - 0.5) * 0.1;
      const radius = 55.0 + (i % 3) * 8.0 + Math.random() * 12.0;
      const px = Math.cos(angle) * radius;
      const pz = Math.sin(angle) * radius;
      const scale = 1.0 + Math.random() * 0.8;

      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, woodMat);
      trunk.position.y = 1.4;
      tree.add(trunk);

      const c1 = new THREE.Mesh(cone1Geo, leafMat);
      c1.position.y = 3.2;
      tree.add(c1);

      const c2 = new THREE.Mesh(cone2Geo, leafMat);
      c2.position.y = 4.8;
      tree.add(c2);

      const c3 = new THREE.Mesh(cone3Geo, leafMat);
      c3.position.y = 6.2;
      tree.add(c3);

      const y = this.terrain ? this.terrain.getHeightAt(px, pz) : 0.5;
      tree.position.set(px, y, pz);
      tree.scale.set(scale, scale, scale);
      tree.rotation.y = Math.random() * Math.PI * 2;
      this.forestGroup.add(tree);

      this.boundaryTreeColliders.push({
        id: `bound_tree_${i}`,
        name: 'Boundary Tree',
        x: px,
        z: pz,
        radius: 1.1 * scale,
        active: true
      });
    }

    // Mossy Rock Boulders along forest floor
    for (let b = 0; b < 32; b++) {
      const angle = (b * Math.PI * 2) / 32;
      const radius = 50.0 + (b % 4) * 6.0;
      const bx = Math.cos(angle) * radius;
      const bz = Math.sin(angle) * radius;

      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5 + Math.random() * 1.0, 0), rockMat);
      const by = this.terrain ? this.terrain.getHeightAt(bx, bz) : 0.5;
      boulder.position.set(bx, by + 0.6, bz);
      boulder.rotation.set(Math.random(), Math.random(), Math.random());
      this.forestGroup.add(boulder);

      this.boundaryTreeColliders.push({
        id: `bound_rock_${b}`,
        name: 'Boundary Boulder',
        x: bx,
        z: bz,
        radius: 1.4,
        active: true
      });
    }

    this.scene.add(this.forestGroup);
  }

  getColliders() {
    const colliders = [];

    // 1. Registered Landmarks
    this.objects.forEach((group, id) => {
      if (!group.visible) return;
      if (id === 'world_tree') {
        colliders.push({ id: 'world_tree_trunk', name: 'World Tree Trunk', x: group.position.x, z: group.position.z - 3.0, radius: 3.2, active: true });
        colliders.push({ id: 'world_tree_pedestal', name: 'Sword Pedestal', x: group.position.x, z: group.position.z + 2.2, radius: 1.4, active: true });
      } else if (id === 'village_fountain') {
        colliders.push({ id: 'village_fountain_basin', name: 'Village Fountain', x: group.position.x, z: group.position.z, radius: 3.8, active: true });
        colliders.push({ id: 'cottage_nw', name: 'North-West Cottage', x: group.position.x - 11.0, z: group.position.z - 4.0, radius: 2.8, active: true });
        colliders.push({ id: 'cottage_sw', name: 'South-West Cottage', x: group.position.x - 11.5, z: group.position.z + 7.5, radius: 2.8, active: true });
        colliders.push({ id: 'cottage_n', name: 'North Cottage', x: group.position.x + 4.0, z: group.position.z - 11.0, radius: 2.8, active: true });
        colliders.push({ id: 'cottage_se', name: 'South-East Cottage', x: group.position.x + 7.5, z: group.position.z + 8.5, radius: 2.8, active: true });
      } else if (id === 'ancient_stones') {
        colliders.push({ id: 'ancient_monolith', name: 'Ancient Rune Monolith', x: group.position.x, z: group.position.z - 2.5, radius: 1.8, active: true });
        for (let i = 0; i < 7; i++) {
          const angle = (i * Math.PI * 2) / 7;
          colliders.push({ id: `menhir_${i}`, name: 'Menhir Stone', x: group.position.x + Math.cos(angle) * 5.6, z: group.position.z + Math.sin(angle) * 5.6, radius: 1.0, active: true });
        }
      } else if (id === 'portal_gate') {
        colliders.push({ id: 'portal_pillar_1', name: 'Portal Pillar Left', x: group.position.x, z: group.position.z - 2.4, radius: 1.4, active: true });
        colliders.push({ id: 'portal_pillar_2', name: 'Portal Pillar Right', x: group.position.x, z: group.position.z + 2.4, radius: 1.4, active: true });
      }
    });

    // 2. Placed Trees & Rocks in vegetation group
    if (this.vegetationGroup && this.vegetationGroup.visible && this.treePositions) {
      this.treePositions.forEach(([tx, tz, type, scale], idx) => {
        const rad = (type === 'rock' ? 1.3 : 1.0) * scale;
        colliders.push({ id: `veg_${idx}`, name: `${type} object`, x: tx, z: tz, radius: rad, active: true });
      });
    }

    // 3. Boundary forest colliders
    if (this.forestGroup && this.forestGroup.visible && this.boundaryTreeColliders) {
      colliders.push(...this.boundaryTreeColliders);
    }

    return colliders;
  }

  update(time) {
    if (this.portalVortex) {
      this.portalVortex.rotation.z = time * 0.8;
    }

    if (this.floatingFireflies) {
      this.floatingFireflies.forEach((f) => {
        f.mesh.position.y = f.baseY + Math.sin(time * f.speed + f.offset) * 0.35;
        f.mesh.rotation.y = time * 0.5;
      });
    }
  }

  exportConfig() {
    const data = {};
    this.objects.forEach((group, id) => {
      data[id] = {
        position: [Number(group.position.x.toFixed(2)), Number(group.position.y.toFixed(2)), Number(group.position.z.toFixed(2))],
        rotationY: Number(group.rotation.y.toFixed(3)),
        scale: Number(group.scale.x.toFixed(2)),
        fixed: group.userData.fixed || false
      };
    });
    return data;
  }

  hideDefaultWorld() {
    this.objects.forEach((group) => {
      group.visible = false;
    });
    if (this.pathwayGroup) this.pathwayGroup.visible = false;
    if (this.vegetationGroup) this.vegetationGroup.visible = false;
    if (this.forestGroup) this.forestGroup.visible = false;
    if (this.waterfallGroup) this.waterfallGroup.visible = false;
  }

  showDefaultWorld() {
    this.objects.forEach((group) => {
      group.visible = true;
    });
    if (this.pathwayGroup) this.pathwayGroup.visible = true;
    if (this.vegetationGroup) this.vegetationGroup.visible = true;
    if (this.forestGroup) this.forestGroup.visible = true;
    if (this.waterfallGroup) this.waterfallGroup.visible = true;
  }

  resetToAetherLayout() {
    this.showDefaultWorld();
    const defaultPositions = {
      world_tree: [0, 1.3, 0],
      village_fountain: [-36, 0.5, 4],
      ancient_stones: [32, 2.8, -30],
      portal_gate: [34, 1.2, 22],
      bridge_west: [-14.5, 0.9, 2],
      bridge_east: [14.5, 0.9, 2],
      bridge_northwest: [-10.5, 0.8, -14.5]
    };

    Object.keys(defaultPositions).forEach((id) => {
      const group = this.objects.get(id);
      if (group) {
        const p = defaultPositions[id];
        group.position.set(p[0], p[1], p[2]);
        group.rotation.set(0, 0, 0);
        if (id === 'bridge_west') group.rotation.y = Math.PI / 10;
        if (id === 'bridge_east') group.rotation.y = -Math.PI / 10;
        if (id === 'bridge_northwest') group.rotation.y = -Math.PI / 3;
        group.scale.set(1, 1, 1);
        group.userData.fixed = false;
      }
    });
  }
}
