import * as THREE from 'three';
import { defaultHeightmap } from './heightmapData.js';
import { defaultColormap } from './colormapData.js';

export class WorldEditor {
  constructor(scene, camera, terrain, worldObjects, lighting, interactionManager, pathBuilder, modelLoader, controller) {
    this.scene = scene;
    this.camera = camera;
    this.terrain = terrain;
    this.worldObjects = worldObjects;
    this.lighting = lighting;
    this.interactionManager = interactionManager;
    this.pathBuilder = pathBuilder;
    this.modelLoader = modelLoader;
    this.controller = controller;

    this.isOpen = false;
    this.isAuthenticated = sessionStorage.getItem('agy_editor_auth') === 'true';
    this.creatorPassword = 'krishna0207';
    this.autoSaveTimeout = null;
    this.selectedObjectId = 'world_tree';
    this.sculptEnabled = false;
    this.sculptMode = 'move_grid';
    this.brushRadius = 5.0;
    this.brushStrength = 1.0;
    this.isSculpting = false;
    this.gridMoveHeight = 1.5;
    this.gridMoveFalloff = 'smooth';
    this.lastHitPoint = new THREE.Vector3(0, 0.5, 0);

    // Color painting & smoothing state
    this.colorPaintEnabled = false;
    this.colorBrushMode = 'paint';
    this.currentColor = '#22c55e';
    this.colorBrushRadius = 6.0;
    this.colorBrushOpacity = 0.7;
    this.isPaintingColor = false;

    // Top-down camera state
    this.isTopView = false;
    this.topCamPos = new THREE.Vector3(0, 75, 0.01);
    this.topCamTarget = new THREE.Vector3(0, 0, 0);
    this.savedCamPos = new THREE.Vector3();
    this.savedCamLook = new THREE.Vector3();
    this.transitionProgress = 1.0;
    this.transitionDuration = 0.8;
    this.isTransitioning = false;

    // Pan & Zoom in top view
    this.isPanning = false;
    this.panStart = new THREE.Vector2();

    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    this.panelEl = document.getElementById('world-editor-panel');
    this.toggleBtn = document.getElementById('btn-toggle-editor');

    this.createBrushIndicator();
    this.initUI();
    this.initInteractiveInput();
    this.loadSavedConfig();
  }

  refreshLucideIcons() {
    if (window.lucide) {
      window.lucide.createIcons();
    }
  }

  createBrushIndicator() {
    this.brushIndicator = new THREE.Group();
    this.brushIndicator.name = '3DBrushIndicator';

    const ringGeo = new THREE.RingGeometry(0.92, 1.0, 48);
    ringGeo.rotateX(-Math.PI / 2);
    this.brushRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthTest: false
    });
    this.brushRingMesh = new THREE.Mesh(ringGeo, this.brushRingMat);
    this.brushRingMesh.renderOrder = 999;
    this.brushIndicator.add(this.brushRingMesh);

    const fillGeo = new THREE.CircleGeometry(0.92, 32);
    fillGeo.rotateX(-Math.PI / 2);
    this.brushFillMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.18,
      depthTest: false
    });
    this.brushFillMesh = new THREE.Mesh(fillGeo, this.brushFillMat);
    this.brushFillMesh.renderOrder = 998;
    this.brushIndicator.add(this.brushFillMesh);

    const dotGeo = new THREE.SphereGeometry(0.2, 12, 12);
    this.brushDotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false });
    this.brushDotMesh = new THREE.Mesh(dotGeo, this.brushDotMat);
    this.brushDotMesh.renderOrder = 1000;
    this.brushIndicator.add(this.brushDotMesh);

    this.brushIndicator.visible = false;
    this.scene.add(this.brushIndicator);
    this.updateBrushColors();
  }

  updateBrushColors() {
    let colorHex = 0x38bdf8;
    if (this.sculptMode === 'select_grid') colorHex = 0xfacc15;
    else if (this.sculptMode === 'move_grid') colorHex = 0x38bdf8;
    else if (this.sculptMode === 'raise') colorHex = 0x10b981;
    else if (this.sculptMode === 'lower') colorHex = 0xf43f5e;
    else if (this.sculptMode === 'smooth') colorHex = 0x06b6d4;
    else if (this.sculptMode === 'flatten') colorHex = 0xc084fc;
    else if (this.sculptMode === 'dig_river') colorHex = 0x0284c7;
    else if (this.sculptMode === 'paint_grass') colorHex = 0x22c55e;
    else if (this.sculptMode === 'clear_grass') colorHex = 0xf59e0b;

    if (this.brushRingMat) this.brushRingMat.color.setHex(colorHex);
    if (this.brushFillMat) this.brushFillMat.color.setHex(colorHex);
  }

  updateGridSelectionUI() {
    const countEl = document.getElementById('grid-selected-count');
    const infoEl = document.getElementById('grid-selected-info');
    const card = document.getElementById('grid-item-selection-card');
    const size = this.terrain.selectedGridCells ? this.terrain.selectedGridCells.size : 0;

    if (countEl) countEl.textContent = size;
    if (card) {
      card.style.borderColor = size > 0 ? '#facc15' : 'rgba(250, 204, 21, 0.2)';
    }

    if (infoEl) {
      if (size === 0) {
        infoEl.textContent = 'Click on grid cells to select. Hold Shift for multi-select.';
        infoEl.style.color = '#94a3b8';
      } else if (size === 1) {
        const first = this.terrain.selectedGridCells.values().next().value;
        infoEl.textContent = `Cell [${first.gx}, ${first.gz}] at (${first.wx.toFixed(1)}, ${first.wz.toFixed(1)}) • Height: ${first.y.toFixed(2)}m`;
        infoEl.style.color = '#fef08a';
      } else {
        infoEl.textContent = `${size} grid items selected across map (ready to elevate, smooth, or flatten).`;
        infoEl.style.color = '#fef08a';
      }
    }
  }

  initUI() {
    this.setupAuthModal();

    if (this.toggleBtn) {
      this.toggleBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.requestEditorAccess();
      });
    }

    const closeBtn = document.getElementById('btn-close-editor');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.togglePanel();
      });
    }

    window.addEventListener(
      'keydown',
      (e) => {
        if ((e.key === 'Tab' || e.code === 'Tab' || e.keyCode === 9) && !e.target.matches('input, textarea, select')) {
          e.preventDefault();
          e.stopPropagation();
          this.requestEditorAccess();
        } else if ((e.code === 'KeyG' || e.key === 'g' || e.key === 'G') && !e.target.matches('input, textarea, select')) {
          const isVis = this.terrain.toggleGrid();
          const gridCheckbox = document.getElementById('grid-overlay-toggle');
          if (gridCheckbox) gridCheckbox.checked = isVis;
        }
      },
      true
    );

    this.setupTabs();
    this.setupCanvasModeControls();
    this.setupColorPaintingControls();
    this.setupObjectControls();
    this.setupModelSpawnerControls();
    this.setupPathControls();
    this.setupTerrainControls();
    this.setupLightingControls();
    this.setupExportControls();
    this.refreshLucideIcons();
  }

  togglePanel() {
    this.isOpen = !this.isOpen;
    if (this.panelEl) {
      this.panelEl.classList.toggle('visible', this.isOpen);
    }
    document.body.classList.toggle('editor-open', this.isOpen);

    const banner = document.getElementById('top-view-banner');
    if (banner) banner.classList.toggle('hidden', !this.isOpen);

    if (this.isOpen) {
      if (document.exitPointerLock) document.exitPointerLock();
      this.isTopView = true;
      this.controller.isFrozen = true;
      this.topCamTarget.set(this.controller.position.x, 0, this.controller.position.z);
      this.topCamPos.set(this.topCamTarget.x, 75, this.topCamTarget.z + 0.01);
      this.savedCamPos.copy(this.camera.position);
      this.transitionProgress = 0;
      this.isTransitioning = true;
      this.refreshObjectSelectDropdown();
      this.updateObjectControlsUI();
      this.refreshLucideIcons();
    } else {
      this.isTopView = false;
      this.controller.isFrozen = false;
      this.savedCamPos.copy(this.camera.position);
      this.transitionProgress = 0;
      this.isTransitioning = true;
      if (this.brushIndicator) this.brushIndicator.visible = false;
      if (this.pathBuilder) this.pathBuilder.cancelDrawing();
      if (this.modelLoader) this.modelLoader.cancelPendingSpawn();
    }
  }

  requestEditorAccess() {
    if (this.isOpen) {
      this.togglePanel();
      return;
    }

    if (this.isAuthenticated) {
      this.togglePanel();
    } else {
      const modal = document.getElementById('editor-auth-modal');
      const passInput = document.getElementById('editor-auth-password');
      const errorMsg = document.getElementById('editor-auth-error');
      if (modal) {
        modal.classList.add('visible');
        if (errorMsg) errorMsg.style.display = 'none';
        if (passInput) {
          passInput.value = '';
          setTimeout(() => passInput.focus(), 100);
        }
        if (window.lucide) window.lucide.createIcons();
      }
    }
  }

  setupAuthModal() {
    const modal = document.getElementById('editor-auth-modal');
    const closeBtn = document.getElementById('editor-auth-close-btn');
    const cancelBtn = document.getElementById('btn-editor-auth-cancel');
    const unlockBtn = document.getElementById('btn-editor-unlock');
    const passInput = document.getElementById('editor-auth-password');
    const errorMsg = document.getElementById('editor-auth-error');
    const form = document.getElementById('editor-auth-form');
    const lockBtn = document.getElementById('btn-lock-editor');

    const closeModal = () => {
      if (modal) modal.classList.remove('visible');
      if (errorMsg) errorMsg.style.display = 'none';
    };

    const verifyPass = () => {
      const typed = passInput ? passInput.value.trim() : '';
      if (typed === this.creatorPassword) {
        this.isAuthenticated = true;
        sessionStorage.setItem('agy_editor_auth', 'true');
        closeModal();
        this.togglePanel();
      } else {
        if (errorMsg) errorMsg.style.display = 'block';
        if (passInput) {
          passInput.style.borderColor = '#f43f5e';
          passInput.focus();
        }
      }
    };

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
    if (unlockBtn) unlockBtn.addEventListener('click', verifyPass);
    if (form) form.addEventListener('submit', (e) => { e.preventDefault(); verifyPass(); });

    if (lockBtn) {
      lockBtn.addEventListener('click', () => {
        this.isAuthenticated = false;
        sessionStorage.removeItem('agy_editor_auth');
        if (this.isOpen) this.togglePanel();
        alert('Editor session locked.');
      });
    }
  }

  scheduleAutoSave() {
    if (this.autoSaveTimeout) clearTimeout(this.autoSaveTimeout);
    this.autoSaveTimeout = setTimeout(() => {
      this.saveCurrentConfig();
      const indicator = document.getElementById('autosave-indicator');
      if (indicator) {
        indicator.textContent = 'Autosaved ✓';
        indicator.style.opacity = '1';
        setTimeout(() => {
          indicator.style.opacity = '0.7';
        }, 1500);
      }
    }, 400);
  }

  setupCanvasModeControls() {
    const plainBtn = document.getElementById('btn-mode-plain');
    const customMapBtn = document.getElementById('btn-mode-custom-map');
    const aetherBtn = document.getElementById('btn-mode-aether');

    if (plainBtn) {
      plainBtn.addEventListener('click', () => {
        if (confirm('Switch to Blank Plain Sandbox? (Flat ground, zero objects)')) {
          this.terrain.setFlatPlain('#22c55e', 0.4, 0);
          this.worldObjects.hideDefaultWorld();
          this.modelLoader.clearAllCustomModels();
          if (this.pathBuilder) this.pathBuilder.clearAllPaths();
          this.controller.position.set(0, 0.4, 0);
          this.refreshObjectSelectDropdown();
          this.refreshLucideIcons();
          this.scheduleAutoSave();
        }
      });
    }

    if (customMapBtn) {
      customMapBtn.addEventListener('click', () => {
        if (confirm('Reload your custom sculpted height and color layers?')) {
          this.terrain.importHeightmap(defaultHeightmap);
          this.terrain.importColormap(defaultColormap);
          this.worldObjects.hideDefaultWorld();
          this.scheduleAutoSave();
          alert('Custom Sculpted Map layers loaded successfully!');
        }
      });
    }

    if (aetherBtn) {
      aetherBtn.addEventListener('click', () => {
        if (confirm('Restore default Aether World Map Preset with all landmark structures?')) {
          this.terrain.resetTerrain();
          this.worldObjects.resetToAetherLayout();
          this.controller.position.set(-36, 0.4, 10);
          this.refreshObjectSelectDropdown();
          this.refreshLucideIcons();
          this.scheduleAutoSave();
        }
      });
    }
  }

  setupColorPaintingControls() {
    const toggle = document.getElementById('color-paint-toggle');
    if (toggle) {
      toggle.addEventListener('change', (e) => {
        this.colorPaintEnabled = e.target.checked;
        if (this.colorPaintEnabled) {
          this.sculptEnabled = false;
          const sculptToggle = document.getElementById('terrain-sculpt-toggle');
          if (sculptToggle) sculptToggle.checked = false;
        }
        if (!this.colorPaintEnabled && !this.sculptEnabled && this.brushIndicator) {
          this.brushIndicator.visible = false;
        }
      });
    }

    const modeSelect = document.getElementById('color-brush-mode-select');
    if (modeSelect) {
      modeSelect.addEventListener('change', (e) => {
        this.colorBrushMode = e.target.value;
        if (this.brushRingMat) {
          this.brushRingMat.color.set(this.colorBrushMode === 'smooth' ? 0x38bdf8 : this.currentColor);
        }
      });
    }

    const smoothAllBtn = document.getElementById('btn-smooth-all-colors');
    if (smoothAllBtn) {
      smoothAllBtn.addEventListener('click', () => {
        this.terrain.smoothAllColors(3);
        alert('All terrain colors smoothed into a soft watercolor gradient!');
      });
    }

    const colorPicker = document.getElementById('color-picker-input');
    if (colorPicker) {
      colorPicker.addEventListener('input', (e) => {
        this.currentColor = e.target.value;
        if (this.brushRingMat && this.colorBrushMode !== 'smooth') this.brushRingMat.color.set(this.currentColor);
      });
    }

    document.querySelectorAll('.btn-color-swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.currentColor = btn.dataset.color;
        if (colorPicker) colorPicker.value = this.currentColor;
        if (this.brushRingMat && this.colorBrushMode !== 'smooth') this.brushRingMat.color.set(this.currentColor);
      });
    });

    const radiusSlider = document.getElementById('color-brush-radius');
    const radiusVal = document.getElementById('color-brush-radius-val');
    if (radiusSlider) {
      radiusSlider.addEventListener('input', (e) => {
        this.colorBrushRadius = parseFloat(e.target.value);
        if (radiusVal) radiusVal.textContent = this.colorBrushRadius.toFixed(1);
      });
    }

    const opacitySlider = document.getElementById('color-brush-opacity');
    const opacityVal = document.getElementById('color-brush-opacity-val');
    if (opacitySlider) {
      opacitySlider.addEventListener('input', (e) => {
        this.colorBrushOpacity = parseFloat(e.target.value);
        if (opacityVal) opacityVal.textContent = this.colorBrushOpacity.toFixed(2);
      });
    }

    const fillBtn = document.getElementById('btn-fill-terrain-color');
    if (fillBtn) {
      fillBtn.addEventListener('click', () => {
        if (confirm(`Fill the entire terrain with color ${this.currentColor}?`)) {
          this.terrain.setFlatPlain(this.currentColor, this.terrain.posAttr.getY(0) || 0.4, 0);
        }
      });
    }
  }

  setupTabs() {
    const tabBtns = document.querySelectorAll('.editor-tab-btn');
    const tabPanes = document.querySelectorAll('.editor-tab-pane');

    tabBtns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();

        tabBtns.forEach((b) => b.classList.remove('active'));
        tabPanes.forEach((p) => p.classList.remove('active'));

        btn.classList.add('active');
        const targetId = btn.dataset.tab;
        const targetPane = document.getElementById(`tab-${targetId}`);
        if (targetPane) {
          targetPane.classList.add('active');
        }

        if (targetId !== 'terrain' && targetId !== 'colors' && this.brushIndicator) {
          this.brushIndicator.visible = false;
        }
        if (targetId !== 'models' && this.modelLoader) {
          this.modelLoader.cancelPendingSpawn();
        }
        this.refreshLucideIcons();
      });
    });
  }

  refreshObjectSelectDropdown() {
    const selectEl = document.getElementById('editor-obj-select');
    if (!selectEl) return;

    selectEl.innerHTML = '';
    this.worldObjects.objects.forEach((group, id) => {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = group.userData.name || id;
      if (id === this.selectedObjectId) opt.selected = true;
      selectEl.appendChild(opt);
    });
  }

  setupObjectControls() {
    this.refreshObjectSelectDropdown();

    const selectEl = document.getElementById('editor-obj-select');
    if (selectEl) {
      selectEl.addEventListener('change', (e) => {
        this.selectedObjectId = e.target.value;
        this.updateObjectControlsUI();
      });
    }

    ['x', 'y', 'z'].forEach((axis) => {
      const slider = document.getElementById(`obj-pos-${axis}`);
      const valText = document.getElementById(`obj-pos-${axis}-val`);
      if (slider) {
        slider.addEventListener('input', (e) => {
          const group = this.worldObjects.objects.get(this.selectedObjectId);
          if (group && !group.userData.fixed) {
            group.position[axis] = parseFloat(e.target.value);
            if (valText) valText.textContent = group.position[axis].toFixed(1);
          }
        });
      }
    });

    const rotYSlider = document.getElementById('obj-rot-y');
    const rotYVal = document.getElementById('obj-rot-y-val');
    if (rotYSlider) {
      rotYSlider.addEventListener('input', (e) => {
        const group = this.worldObjects.objects.get(this.selectedObjectId);
        if (group && !group.userData.fixed) {
          group.rotation.y = parseFloat(e.target.value);
          if (rotYVal) rotYVal.textContent = group.rotation.y.toFixed(2);
        }
      });
    }

    const scaleSlider = document.getElementById('obj-scale');
    const scaleVal = document.getElementById('obj-scale-val');
    if (scaleSlider) {
      scaleSlider.addEventListener('input', (e) => {
        const group = this.worldObjects.objects.get(this.selectedObjectId);
        if (group && !group.userData.fixed) {
          const s = parseFloat(e.target.value);
          group.scale.set(s, s, s);
          if (scaleVal) scaleVal.textContent = s.toFixed(2);
        }
      });
    }

    const fixedToggle = document.getElementById('obj-fixed-toggle');
    if (fixedToggle) {
      fixedToggle.addEventListener('change', (e) => {
        const group = this.worldObjects.objects.get(this.selectedObjectId);
        if (group) group.userData.fixed = e.target.checked;
      });
    }

    const repoBtn = document.getElementById('btn-reposition-obj');
    const repoStatus = document.getElementById('reposition-status-text');
    if (repoBtn) {
      repoBtn.addEventListener('click', () => {
        const group = this.worldObjects.objects.get(this.selectedObjectId);
        if (!group) return;
        this.isRepositioning = !this.isRepositioning;
        if (this.isRepositioning) {
          repoBtn.innerHTML = '<i data-lucide="x" class="icon-sm"></i> Cancel Move';
          repoBtn.style.background = '#e11d48';
          if (repoStatus) repoStatus.textContent = `Click anywhere on the ground to move "${group.userData.name || this.selectedObjectId}"!`;
        } else {
          repoBtn.innerHTML = '<i data-lucide="map-pin" class="icon-sm"></i> Click Ground to Place / Move Object';
          repoBtn.style.background = '';
          if (repoStatus) repoStatus.textContent = '';
        }
        this.refreshLucideIcons();
      });
    }
  }

  updateObjectControlsUI() {
    const group = this.worldObjects.objects.get(this.selectedObjectId);
    if (!group) return;

    ['x', 'y', 'z'].forEach((axis) => {
      const slider = document.getElementById(`obj-pos-${axis}`);
      const valText = document.getElementById(`obj-pos-${axis}-val`);
      if (slider) slider.value = group.position[axis];
      if (valText) valText.textContent = group.position[axis].toFixed(1);
    });

    const rotYSlider = document.getElementById('obj-rot-y');
    const rotYVal = document.getElementById('obj-rot-y-val');
    if (rotYSlider) rotYSlider.value = group.rotation.y;
    if (rotYVal) rotYVal.textContent = group.rotation.y.toFixed(2);

    const scaleSlider = document.getElementById('obj-scale');
    const scaleVal = document.getElementById('obj-scale-val');
    if (scaleSlider) scaleSlider.value = group.scale.x;
    if (scaleVal) scaleVal.textContent = group.scale.x.toFixed(2);

    const fixedToggle = document.getElementById('obj-fixed-toggle');
    if (fixedToggle) fixedToggle.checked = group.userData.fixed || false;
  }

  setupModelSpawnerControls() {
    const fileInput = document.getElementById('glb-file-input');
    const uploadBtn = document.getElementById('btn-upload-glb');
    const spawnStatus = document.getElementById('spawn-status-text');

    if (uploadBtn && fileInput) {
      uploadBtn.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          this.modelLoader.loadGLTFFile(file, (modelName) => {
            this.modelLoader.setPendingSpawn('uploaded');
            if (spawnStatus) spawnStatus.textContent = `Ready to place ${modelName}! Click on ground to spawn.`;
          });
        }
      });
    }

    document.querySelectorAll('.btn-spawn-preset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.presetModel;
        this.modelLoader.setPendingSpawn(type);
        if (spawnStatus) spawnStatus.textContent = `Click anywhere on the ground to spawn ${type.replace('_', ' ')}!`;
      });
    });

    const cancelSpawnBtn = document.getElementById('btn-cancel-spawn');
    if (cancelSpawnBtn) {
      cancelSpawnBtn.addEventListener('click', () => {
        this.modelLoader.cancelPendingSpawn();
        if (spawnStatus) spawnStatus.textContent = '';
      });
    }

    const clearModelsBtn = document.getElementById('btn-clear-all-models');
    if (clearModelsBtn) {
      clearModelsBtn.addEventListener('click', () => {
        if (confirm('Clear all spawned custom objects and models from the world?')) {
          this.modelLoader.clearAllCustomModels();
          this.refreshObjectSelectDropdown();
          if (spawnStatus) spawnStatus.textContent = 'Cleared all custom placed objects!';
        }
      });
    }
  }

  setupPathControls() {
    const styleSelect = document.getElementById('path-style-select');
    if (styleSelect) {
      styleSelect.addEventListener('change', (e) => {
        this.pathBuilder.currentStyle = e.target.value;
      });
    }

    const widthSlider = document.getElementById('path-width');
    const widthVal = document.getElementById('path-width-val');
    if (widthSlider) {
      widthSlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        this.pathBuilder.currentWidth = val;
        if (widthVal) widthVal.textContent = val.toFixed(1);
      });
    }

    const startDrawBtn = document.getElementById('btn-start-path');
    const finishDrawBtn = document.getElementById('btn-finish-path');
    const undoPointBtn = document.getElementById('btn-undo-point');
    const clearPathsBtn = document.getElementById('btn-clear-paths');
    const statusText = document.getElementById('path-status-text');

    if (startDrawBtn) {
      startDrawBtn.addEventListener('click', () => {
        this.pathBuilder.startDrawing();
        if (startDrawBtn) startDrawBtn.classList.add('hidden');
        if (finishDrawBtn) finishDrawBtn.classList.remove('hidden');
        if (undoPointBtn) undoPointBtn.classList.remove('hidden');
        if (statusText) statusText.textContent = 'Click on ground to place Point A, then Point B...';
        this.refreshLucideIcons();
      });
    }

    if (finishDrawBtn) {
      finishDrawBtn.addEventListener('click', () => {
        this.pathBuilder.stopDrawing();
        if (startDrawBtn) startDrawBtn.classList.remove('hidden');
        if (finishDrawBtn) finishDrawBtn.classList.add('hidden');
        if (undoPointBtn) undoPointBtn.classList.add('hidden');
        if (statusText) statusText.textContent = 'Path completed and saved!';
        this.refreshLucideIcons();
      });
    }

    if (undoPointBtn) {
      undoPointBtn.addEventListener('click', () => {
        this.pathBuilder.undoPoint();
      });
    }

    if (clearPathsBtn) {
      clearPathsBtn.addEventListener('click', () => {
        if (confirm('Clear all drawn roads and paths?')) {
          this.pathBuilder.clearAllPaths();
        }
      });
    }

    document.querySelectorAll('.btn-preset-path').forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.connect;
        this.createPresetRoad(type);
      });
    });
  }

  createPresetRoad(type) {
    const sword = this.worldObjects.objects.get('world_tree');
    const village = this.worldObjects.objects.get('village_fountain');
    const stones = this.worldObjects.objects.get('ancient_stones');
    const portal = this.worldObjects.objects.get('portal_gate');
    const style = this.pathBuilder.currentStyle || 'cobblestone';
    const width = this.pathBuilder.currentWidth || 3.0;

    if (type === 'village_sword' && village && sword) {
      this.pathBuilder.addPresetPath([village.position.x, 0, village.position.z], [sword.position.x, 0, sword.position.z], style, width);
    } else if (type === 'sword_tree' && sword) {
    } else if (type === 'village_stones' && village && stones) {
      this.pathBuilder.addPresetPath([village.position.x, 0, village.position.z], [stones.position.x, 0, stones.position.z], style, width);
    }
  }

  setupTerrainControls() {
    const gridToggle = document.getElementById('grid-overlay-toggle');
    if (gridToggle) {
      gridToggle.addEventListener('change', (e) => {
        this.terrain.toggleGrid(e.target.checked);
      });
    }

    const gridSubdivSlider = document.getElementById('grid-subdivisions-slider');
    const gridSubdivVal = document.getElementById('grid-subdivisions-val');
    if (gridSubdivSlider) {
      gridSubdivSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        this.terrain.updateGridSubdivisions(val);
        if (gridSubdivVal) gridSubdivVal.textContent = val;
      });
    }

    const snapToggle = document.getElementById('grid-snap-toggle');
    if (snapToggle) {
      snapToggle.addEventListener('change', (e) => {
        this.terrain.gridSnapEnabled = e.target.checked;
      });
    }

    const meshSubdivSelect = document.getElementById('terrain-subdivisions-select');
    if (meshSubdivSelect) {
      meshSubdivSelect.addEventListener('change', (e) => {
        const val = parseInt(e.target.value, 10);
        this.terrain.setSubdivisions(val);
      });
    }

    const gridMoveSlider = document.getElementById('grid-move-height-slider');
    const gridMoveVal = document.getElementById('grid-move-height-val');
    if (gridMoveSlider) {
      gridMoveSlider.addEventListener('input', (e) => {
        this.gridMoveHeight = parseFloat(e.target.value);
        if (gridMoveVal) gridMoveVal.textContent = (this.gridMoveHeight > 0 ? '+' : '') + this.gridMoveHeight.toFixed(1);
      });
    }

    const gridMoveFalloffSelect = document.getElementById('grid-move-falloff-select');
    if (gridMoveFalloffSelect) {
      gridMoveFalloffSelect.addEventListener('change', (e) => {
        this.gridMoveFalloff = e.target.value;
      });
    }

    const clearSelectionBtn = document.getElementById('btn-grid-clear-selection');
    if (clearSelectionBtn) {
      clearSelectionBtn.addEventListener('click', () => {
        this.terrain.clearGridSelection();
        this.updateGridSelectionUI();
      });
    }

    const elevateUpBtn = document.getElementById('btn-grid-elevate-up');
    if (elevateUpBtn) {
      elevateUpBtn.addEventListener('click', () => {
        this.terrain.moveSelectedGridItems(0.5);
        this.updateGridSelectionUI();
      });
    }

    const elevateDownBtn = document.getElementById('btn-grid-elevate-down');
    if (elevateDownBtn) {
      elevateDownBtn.addEventListener('click', () => {
        this.terrain.moveSelectedGridItems(-0.5);
        this.updateGridSelectionUI();
      });
    }

    const smoothItemsBtn = document.getElementById('btn-grid-smooth-items');
    if (smoothItemsBtn) {
      smoothItemsBtn.addEventListener('click', () => {
        this.terrain.smoothSelectedGridItems(0.8, 3);
        this.updateGridSelectionUI();
      });
    }

    const flattenItemsBtn = document.getElementById('btn-grid-flatten-items');
    if (flattenItemsBtn) {
      flattenItemsBtn.addEventListener('click', () => {
        this.terrain.flattenSelectedGridItems();
        this.updateGridSelectionUI();
      });
    }

    const smoothSelectedBtn = document.getElementById('btn-smooth-selected-grid');
    if (smoothSelectedBtn) {
      smoothSelectedBtn.addEventListener('click', () => {
        this.terrain.smoothGridArea(this.lastHitPoint.x, this.lastHitPoint.z, this.brushRadius * 1.2, 0.8, 3);
      });
    }

    const smoothEntireBtn = document.getElementById('btn-smooth-entire-terrain');
    if (smoothEntireBtn) {
      smoothEntireBtn.addEventListener('click', () => {
        this.terrain.smoothEntireTerrain(3);
        alert('All map heights smoothly softened!');
      });
    }

    const enableToggle = document.getElementById('terrain-sculpt-toggle');
    if (enableToggle) {
      enableToggle.addEventListener('change', (e) => {
        this.sculptEnabled = e.target.checked;
        if (this.sculptEnabled) {
          this.colorPaintEnabled = false;
          const colorToggle = document.getElementById('color-paint-toggle');
          if (colorToggle) colorToggle.checked = false;
        }
        if (!this.sculptEnabled && !this.colorPaintEnabled && this.brushIndicator) {
          this.brushIndicator.visible = false;
        }
      });
    }

    const modeSelect = document.getElementById('terrain-mode-select');
    if (modeSelect) {
      modeSelect.addEventListener('change', (e) => {
        this.sculptMode = e.target.value;
        const moveControls = document.getElementById('grid-move-controls');
        if (moveControls) {
          moveControls.style.display = this.sculptMode === 'move_grid' ? 'block' : 'none';
        }
        const selectionCard = document.getElementById('grid-item-selection-card');
        if (selectionCard) {
          selectionCard.style.display = (this.sculptMode === 'select_grid' || (this.terrain.selectedGridCells && this.terrain.selectedGridCells.size > 0)) ? 'block' : 'block';
        }
        this.updateBrushColors();
        this.refreshLucideIcons();
      });
    }

    const radiusSlider = document.getElementById('terrain-brush-radius');
    const radiusVal = document.getElementById('terrain-brush-radius-val');
    if (radiusSlider) {
      radiusSlider.addEventListener('input', (e) => {
        this.brushRadius = parseFloat(e.target.value);
        if (radiusVal) radiusVal.textContent = this.brushRadius.toFixed(1);
        if (this.brushIndicator) {
          this.brushIndicator.scale.set(this.brushRadius, 1, this.brushRadius);
        }
      });
    }

    const strengthSlider = document.getElementById('terrain-brush-strength');
    const strengthVal = document.getElementById('terrain-brush-strength-val');
    if (strengthSlider) {
      strengthSlider.addEventListener('input', (e) => {
        this.brushStrength = parseFloat(e.target.value);
        if (strengthVal) strengthVal.textContent = this.brushStrength.toFixed(1);
      });
    }

    const waterSlider = document.getElementById('water-level');
    const waterVal = document.getElementById('water-level-val');
    if (waterSlider && this.terrain.waterMesh) {
      waterSlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        this.terrain.waterMesh.position.y = val;
        if (waterVal) waterVal.textContent = val.toFixed(1);
      });
    }

    const scatterGrassBtn = document.getElementById('btn-scatter-grass');
    if (scatterGrassBtn) {
      scatterGrassBtn.addEventListener('click', () => {
        this.terrain.scatterGrass(500);
      });
    }

    const clearGrassBtn = document.getElementById('btn-clear-all-grass');
    if (clearGrassBtn) {
      clearGrassBtn.addEventListener('click', () => {
        if (confirm('Clear all grass from the terrain?')) {
          this.terrain.clearAllGrass();
        }
      });
    }

    const resetBtn = document.getElementById('btn-reset-terrain');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm('Reset terrain back to base Aether World Map topography?')) {
          this.terrain.resetTerrain();
        }
      });
    }
  }

  initInteractiveInput() {
    window.addEventListener('mousemove', (e) => {
      this.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

      if (this.isOpen) {
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObject(this.terrain.mesh);

        if (intersects.length > 0) {
          const hit = intersects[0].point;

          if (this.colorPaintEnabled) {
            if (this.brushIndicator) {
              this.brushIndicator.position.set(hit.x, hit.y + 0.08, hit.z);
              this.brushIndicator.scale.set(this.colorBrushRadius, 1, this.colorBrushRadius);
              const indCol = this.colorBrushMode === 'smooth' ? 0x38bdf8 : this.currentColor;
              if (this.brushRingMat) this.brushRingMat.color.set(indCol);
              if (this.brushFillMat) this.brushFillMat.color.set(indCol);
              this.brushIndicator.visible = true;
            }

            if (this.isPaintingColor) {
              if (this.colorBrushMode === 'smooth') {
                this.terrain.smoothColor(hit.x, hit.z, this.colorBrushRadius, this.colorBrushOpacity);
              } else {
                this.terrain.paintColor(hit.x, hit.z, this.colorBrushRadius, this.currentColor, this.colorBrushOpacity);
              }
            }
          } else if (this.sculptEnabled) {
            if (this.brushIndicator) {
              this.brushIndicator.position.set(hit.x, hit.y + 0.08, hit.z);
              this.brushIndicator.scale.set(this.brushRadius, 1, this.brushRadius);
              this.updateBrushColors();
              this.brushIndicator.visible = true;
            }

            if (this.sculptMode === 'select_grid') {
              this.terrain.updateHoveredGridCell(hit.x, hit.z);
            }

            if (this.isSculpting && this.sculptMode !== 'select_grid') {
              this.performSculptAt(hit);
            }
          }

          if (this.pathBuilder && this.pathBuilder.isDrawing) {
            this.pathBuilder.updatePreview(hit.x, hit.z);
          }

          if (this.modelLoader && this.modelLoader.pendingSpawnType) {
            this.modelLoader.updatePreviewPosition(hit.x, hit.z);
          }
        }
      }

      if (this.isPanning && this.isTopView) {
        const deltaX = (e.clientX - this.panStart.x) * 0.08;
        const deltaZ = (e.clientY - this.panStart.y) * 0.08;
        this.panStart.set(e.clientX, e.clientY);

        this.topCamTarget.x -= deltaX;
        this.topCamTarget.z -= deltaZ;
        this.topCamPos.x -= deltaX;
        this.topCamPos.z -= deltaZ;
      }
    });

    window.addEventListener('mousedown', (e) => {
      if (!this.isOpen) return;
      if (e.target.closest('#world-editor-panel') || e.target.closest('#ui-overlay') || e.target.closest('#poi-modal-overlay')) return;

      if (e.button === 2 || e.button === 1) {
        this.isPanning = true;
        this.panStart.set(e.clientX, e.clientY);
        return;
      }

      if (e.button === 0) {
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObject(this.terrain.mesh);

        if (intersects.length > 0) {
          const hit = intersects[0].point;

          if (this.isRepositioning && this.selectedObjectId) {
            const group = this.worldObjects.objects.get(this.selectedObjectId);
            if (group && !group.userData.fixed) {
              const type = group.userData.type || 'cottage';
              const scale = group.scale ? group.scale.x : 1.0;
              const validPos = this.modelLoader.findValidSpawnPosition(hit.x, hit.z, type, scale, this.selectedObjectId);
              const groundY = this.terrain.getHeightAt(validPos.x, validPos.z);
              group.position.set(validPos.x, groundY, validPos.z);
              this.updateObjectControlsUI();
              const repoBtn = document.getElementById('btn-reposition-obj');
              const repoStatus = document.getElementById('reposition-status-text');
              this.isRepositioning = false;
              if (repoBtn) {
                repoBtn.innerHTML = '<i data-lucide="map-pin" class="icon-sm"></i> Click Ground to Place / Move Object';
                repoBtn.style.background = '';
              }
              if (repoStatus) {
                repoStatus.textContent = validPos.adjusted
                  ? `Moved "${group.userData.name || this.selectedObjectId}" to clear position (${validPos.x.toFixed(1)}, ${validPos.z.toFixed(1)}) without overlap!`
                  : `Moved "${group.userData.name || this.selectedObjectId}" to (${hit.x.toFixed(1)}, ${hit.z.toFixed(1)})!`;
              }
              this.refreshLucideIcons();
            }
            return;
          }

          if (this.modelLoader && this.modelLoader.pendingSpawnType) {
            const spawned = this.modelLoader.spawnAt(hit.x, hit.z);
            if (spawned) {
              this.refreshObjectSelectDropdown();
              this.selectedObjectId = spawned.id;
              this.updateObjectControlsUI();
              const spawnStatus = document.getElementById('spawn-status-text');
              if (spawnStatus) {
                spawnStatus.textContent = spawned.adjusted
                  ? `Spawned ${spawned.name} at clear position (adjusted to avoid overlapping)!`
                  : `Spawned ${spawned.name}! Select it in Objects tab to adjust.`;
              }
              this.refreshLucideIcons();
            }
            return;
          }

          if (this.pathBuilder && this.pathBuilder.isDrawing) {
            this.pathBuilder.addPoint(hit.x, hit.z);
            return;
          }

          if (this.colorPaintEnabled) {
            this.isPaintingColor = true;
            if (this.colorBrushMode === 'smooth') {
              this.terrain.smoothColor(hit.x, hit.z, this.colorBrushRadius, this.colorBrushOpacity);
            } else {
              this.terrain.paintColor(hit.x, hit.z, this.colorBrushRadius, this.currentColor, this.colorBrushOpacity);
            }
          } else if (this.sculptEnabled) {
            if (this.sculptMode === 'select_grid') {
              this.terrain.selectGridItem(hit.x, hit.z, e.shiftKey);
              this.updateGridSelectionUI();
            } else {
              this.isSculpting = true;
              this.performSculptAt(hit);
            }
          }
        }
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (this.isSculpting || this.isPaintingColor) {
        this.scheduleAutoSave();
      }
      this.isSculpting = false;
      this.isPaintingColor = false;
      if (e.button === 2 || e.button === 1) {
        this.isPanning = false;
      }
    });

    window.addEventListener('contextmenu', (e) => {
      if (this.isOpen) e.preventDefault();
    });

    window.addEventListener('wheel', (e) => {
      if (this.isOpen && this.isTopView) {
        this.topCamPos.y = Math.max(15, Math.min(130, this.topCamPos.y + e.deltaY * 0.05));
      }
    }, { passive: true });
  }

  performSculptAt(hitPoint) {
    this.lastHitPoint.copy(hitPoint);

    if (this.sculptMode === 'move_grid') {
      this.terrain.moveGridArea(hitPoint.x, hitPoint.z, this.brushRadius, this.gridMoveHeight * 0.15, this.gridMoveFalloff);
    } else if (this.sculptMode === 'smooth') {
      this.terrain.smoothGridArea(hitPoint.x, hitPoint.z, this.brushRadius, this.brushStrength * 0.4, 1);
    } else if (this.sculptMode === 'paint_grass') {
      this.terrain.paintGrass(hitPoint.x, hitPoint.z, this.brushRadius, Math.floor(this.brushStrength * 20));
    } else if (this.sculptMode === 'clear_grass') {
      this.terrain.clearGrass(hitPoint.x, hitPoint.z, this.brushRadius);
    } else {
      this.terrain.sculpt(hitPoint.x, hitPoint.z, this.brushRadius, this.brushStrength, this.sculptMode);
    }
  }

  setupLightingControls() {
    const sunIntensitySlider = document.getElementById('light-sun-intensity');
    const sunIntensityVal = document.getElementById('light-sun-intensity-val');
    if (sunIntensitySlider && this.lighting.dirLight) {
      sunIntensitySlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        this.lighting.dirLight.intensity = val;
        if (sunIntensityVal) sunIntensityVal.textContent = val.toFixed(1);
      });
    }

    const sunColorPicker = document.getElementById('light-sun-color');
    if (sunColorPicker && this.lighting.dirLight) {
      sunColorPicker.addEventListener('input', (e) => {
        this.lighting.dirLight.color.set(e.target.value);
      });
    }

    const ambientSlider = document.getElementById('light-ambient-intensity');
    const ambientVal = document.getElementById('light-ambient-intensity-val');
    if (ambientSlider && this.lighting.ambientLight) {
      ambientSlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        this.lighting.ambientLight.intensity = val;
        if (ambientVal) ambientVal.textContent = val.toFixed(1);
      });
    }

    const fogSlider = document.getElementById('light-fog-density');
    const fogVal = document.getElementById('light-fog-density-val');
    if (fogSlider && this.scene.fog) {
      fogSlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        this.scene.fog.density = val;
        if (fogVal) fogVal.textContent = val.toFixed(3);
      });
    }

    const floatingToggle = document.getElementById('floating-islands-toggle');
    if (floatingToggle) {
      floatingToggle.addEventListener('change', (e) => {
        if (this.terrain.toggleFloatingIslands) {
          this.terrain.toggleFloatingIslands(e.target.checked);
        }
      });
    }

    document.querySelectorAll('.btn-preset').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.applyPreset(btn.dataset.preset);
      });
    });
  }

  applyPreset(name) {
    if (name === 'day') {
      this.lighting.dirLight.intensity = 1.8;
      this.lighting.dirLight.color.set(0xffffff);
      this.lighting.dirLight.position.set(20, 30, 20);
      this.lighting.ambientLight.intensity = 0.7;
      this.lighting.ambientLight.color.set(0xffffff);
      this.lighting.hemisphereLight.color.set(0x6366f1);
      this.lighting.hemisphereLight.groundColor.set(0x0f172a);
      this.scene.background.set(0x0b0f19);
      if (this.scene.fog) {
        this.scene.fog.color.set(0x0b0f19);
        this.scene.fog.density = 0.025;
      }
    } else if (name === 'sunset') {
      this.lighting.dirLight.intensity = 2.4;
      this.lighting.dirLight.color.set(0xf97316);
      this.lighting.dirLight.position.set(35, 12, -20);
      this.lighting.ambientLight.intensity = 0.4;
      this.lighting.ambientLight.color.set(0xfb7185);
      this.lighting.hemisphereLight.color.set(0xf43f5e);
      this.lighting.hemisphereLight.groundColor.set(0x1e1b4b);
      this.scene.background.set(0x1a0b1c);
      if (this.scene.fog) {
        this.scene.fog.color.set(0x1a0b1c);
        this.scene.fog.density = 0.03;
      }
    } else if (name === 'midnight') {
      this.lighting.dirLight.intensity = 0.8;
      this.lighting.dirLight.color.set(0x818cf8);
      this.lighting.dirLight.position.set(-20, 25, -15);
      this.lighting.ambientLight.intensity = 0.3;
      this.lighting.ambientLight.color.set(0x4338ca);
      this.lighting.hemisphereLight.color.set(0x4f46e5);
      this.lighting.hemisphereLight.groundColor.set(0x020617);
      this.scene.background.set(0x030712);
      if (this.scene.fog) {
        this.scene.fog.color.set(0x030712);
        this.scene.fog.density = 0.03;
      }
    }
  }

  setupExportControls() {
    const saveBtn = document.getElementById('btn-save-world');
    const saveWorldBtn = document.getElementById('btn-save-world');
    const downloadBtn = document.getElementById('btn-download-json');
    const importBtn = document.getElementById('btn-import-json');
    const fileInput = document.getElementById('json-file-input');
    const exportBtn = document.getElementById('btn-export-json');
    const jsonOutput = document.getElementById('json-export-output');
    const copyBtn = document.getElementById('btn-copy-json');
    const downloadHeightmapBtn = document.getElementById('btn-download-heightmap');
    const downloadColormapBtn = document.getElementById('btn-download-colormap');
    const importHeightmapBtn = document.getElementById('btn-import-heightmap');
    const importColormapBtn = document.getElementById('btn-import-colormap');
    const heightmapFileInput = document.getElementById('heightmap-file-input');
    const colormapFileInput = document.getElementById('colormap-file-input');

    if (downloadHeightmapBtn) {
      downloadHeightmapBtn.addEventListener('click', () => {
        const heightData = this.terrain.exportHeightmap();
        const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(heightData, null, 2));
        const a = document.createElement('a');
        a.setAttribute('href', dataStr);
        a.setAttribute('download', `terrain_heightmap_${Date.now()}.json`);
        document.body.appendChild(a);
        a.click();
        a.remove();
      });
    }

    if (downloadColormapBtn) {
      downloadColormapBtn.addEventListener('click', () => {
        const colorData = this.terrain.exportColormap();
        const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(colorData, null, 2));
        const a = document.createElement('a');
        a.setAttribute('href', dataStr);
        a.setAttribute('download', `terrain_colormap_${Date.now()}.json`);
        document.body.appendChild(a);
        a.click();
        a.remove();
      });
    }

    if (importHeightmapBtn && heightmapFileInput) {
      importHeightmapBtn.addEventListener('click', () => heightmapFileInput.click());
      heightmapFileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            try {
              const data = JSON.parse(event.target.result);
              this.terrain.importHeightmap(data);
              this.scheduleAutoSave();
              alert('Successfully imported Heightmap Layer!');
            } catch (err) {
              alert('Invalid heightmap JSON: ' + err.message);
            }
          };
          reader.readAsText(file);
        }
      });
    }

    if (importColormapBtn && colormapFileInput) {
      importColormapBtn.addEventListener('click', () => colormapFileInput.click());
      colormapFileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            try {
              const data = JSON.parse(event.target.result);
              this.terrain.importColormap(data);
              this.scheduleAutoSave();
              alert('Successfully imported Colormap Layer!');
            } catch (err) {
              alert('Invalid colormap JSON: ' + err.message);
            }
          };
          reader.readAsText(file);
        }
      });
    }

    if (saveWorldBtn) {
      saveWorldBtn.addEventListener('click', () => {
        this.saveCurrentConfig();
        alert('World configuration saved to browser local storage!');
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        const fullConfig = this.generateFullConfig();
        const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(fullConfig, null, 2));
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute('href', dataStr);
        downloadAnchor.setAttribute('download', `aether_world_map_${Date.now()}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
      });
    }

    if (importBtn && fileInput) {
      importBtn.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            try {
              const imported = JSON.parse(event.target.result);
              this.applyImportedConfig(imported);
              alert('Successfully imported and loaded world layout!');
            } catch (err) {
              alert('Invalid JSON file: ' + err.message);
            }
          };
          reader.readAsText(file);
        }
      });
    }

    if (exportBtn && jsonOutput) {
      exportBtn.addEventListener('click', () => {
        const fullConfig = this.generateFullConfig();
        jsonOutput.value = JSON.stringify(fullConfig, null, 2);
        jsonOutput.classList.remove('hidden');
        if (copyBtn) copyBtn.classList.remove('hidden');
      });
    }

    if (copyBtn && jsonOutput) {
      copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(jsonOutput.value);
        copyBtn.textContent = 'Copied!';
        setTimeout(() => (copyBtn.textContent = 'Copy JSON'), 2000);
      });
    }
  }

  generateFullConfig() {
    return {
      version: '2.3',
      timestamp: new Date().toISOString(),
      objects: this.worldObjects.exportConfig(),
      customModels: this.modelLoader ? this.modelLoader.exportCustomModels() : [],
      terrainHeights: this.terrain.exportHeights(),
      terrainColors: this.terrain.exportColors(),
      grass: this.terrain.exportGrass(),
      waterLevel: this.terrain.waterMesh ? this.terrain.waterMesh.position.y : -0.7,
      paths: this.pathBuilder ? this.pathBuilder.exportPaths() : [],
      lighting: {
        sunIntensity: this.lighting.dirLight.intensity,
        sunColor: '#' + this.lighting.dirLight.color.getHexString(),
        ambientIntensity: this.lighting.ambientLight.intensity,
        ambientColor: '#' + this.lighting.ambientLight.color.getHexString(),
        fogDensity: this.scene.fog ? this.scene.fog.density : 0.025,
        enableFloatingIslands: this.terrain.floatingGroup ? this.terrain.floatingGroup.visible : false
      }
    };
  }

  saveCurrentConfig() {
    const config = this.generateFullConfig();
    localStorage.setItem('aether_world_config', JSON.stringify(config));
  }

  applyImportedConfig(config) {
    if (!config) return;
    if (config.objects) this.worldObjects.importConfig(config.objects);
    if (config.customModels && this.modelLoader) this.modelLoader.importCustomModels(config.customModels);
    if (config.terrainHeights) this.terrain.importHeights(config.terrainHeights);
    if (config.terrainColors) this.terrain.importColors(config.terrainColors);
    if (config.grass) this.terrain.importGrass(config.grass);
    if (config.paths && this.pathBuilder) this.pathBuilder.importPaths(config.paths);
    if (config.waterLevel !== undefined && this.terrain.waterMesh) {
      this.terrain.waterMesh.position.y = config.waterLevel;
    }
    if (config.lighting && config.lighting.enableFloatingIslands !== undefined) {
      this.terrain.toggleFloatingIslands(config.lighting.enableFloatingIslands);
      const toggle = document.getElementById('floating-islands-toggle');
      if (toggle) toggle.checked = config.lighting.enableFloatingIslands;
    }
    this.refreshObjectSelectDropdown();
    this.updateObjectControlsUI();
    this.refreshLucideIcons();
  }

  loadSavedConfig() {
    const saved = localStorage.getItem('aether_world_config');
    if (saved) {
      try {
        const config = JSON.parse(saved);
        this.applyImportedConfig(config);
        return;
      } catch (err) {
        console.warn('Failed to parse saved Aether world config:', err);
      }
    }

    this.terrain.importHeightmap(defaultHeightmap);
    this.terrain.importColormap(defaultColormap);
    this.worldObjects.hideDefaultWorld();
  }

  update(delta) {
    if (this.isTransitioning) {
      this.transitionProgress += delta / this.transitionDuration;
      const t = Math.min(this.transitionProgress, 1.0);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      if (this.isTopView) {
        this.camera.position.lerpVectors(this.savedCamPos, this.topCamPos, ease);
        const lookTarget = new THREE.Vector3().lerpVectors(
          this.controller.position.clone().add(this.controller.cameraTargetOffset),
          this.topCamTarget,
          ease
        );
        this.camera.lookAt(lookTarget);
      } else {
        const target3rdCam = this.controller.position.clone().add(this.controller.cameraOffset);
        this.camera.position.lerpVectors(this.savedCamPos, target3rdCam, ease);
        const lookTarget = this.controller.position.clone().add(this.controller.cameraTargetOffset);
        this.camera.lookAt(lookTarget);
      }

      if (t >= 1.0) {
        this.isTransitioning = false;
      }
    } else if (this.isTopView) {
      this.camera.position.copy(this.topCamPos);
      this.camera.lookAt(this.topCamTarget);
    }
  }
}
