import * as THREE from 'three';

export class InteractionManager {
  constructor(camera, controller, worldObjects) {
    this.camera = camera;
    this.controller = controller;
    this.worldObjects = worldObjects;

    this.activePOI = null;
    this.isTransitioning = false;
    this.isReturning = false;
    this.transitionProgress = 0;
    this.transitionDuration = 0.9;

    this.camStartPos = new THREE.Vector3();
    this.camStartLook = new THREE.Vector3();
    this.camTargetPos = new THREE.Vector3();
    this.camTargetLook = new THREE.Vector3();
    this.currentLookAt = new THREE.Vector3();

    this.promptEl = document.getElementById('poi-prompt');
    this.modalOverlay = document.getElementById('poi-modal-overlay');
    this.closeBtn = document.getElementById('modal-close-btn');

    this.sponsors = this.loadSponsors();
    this.projects = this.loadProjects();
    this.members = this.loadMembers();
    this.initEvents();
  }

  refreshLucideIcons() {
    if (window.lucide) {
      window.lucide.createIcons();
    }
  }

  loadSponsors() {
    const saved = localStorage.getItem('village_sponsors');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      { id: '1', name: 'Aether Guild Foundation', role: 'Premier Realm Patron', tier: 'platinum', bio: 'Championing open-source 3D web metaverses.' },
      { id: '2', name: 'Nova Interactive', role: 'Vanguard Sponsor', tier: 'gold', bio: 'Building the future of spatial web applications.' },
      { id: '3', name: 'Starlight Labs', role: 'Community Partner', tier: 'member', bio: 'Supporting indie creators and real-time worldbuilders.' }
    ];
  }

  saveSponsors() {
    localStorage.setItem('village_sponsors', JSON.stringify(this.sponsors));
  }

  loadProjects() {
    return [
      { id: 'p1', title: 'Three.js Procedural World Engine', tag: 'WebGL 3D', desc: 'Real-time multi-zone fantasy island engine with smooth sculpting and dynamic river moats.' },
      { id: 'p2', title: 'Spatial Character Controller', tag: 'Physics', desc: 'Modular slope-snapping character controller with sprint, jump, and quaternion turning.' },
      { id: 'p3', title: 'In-Game World & Model Studio', tag: 'Tools', desc: 'Live GLTF model drag-and-drop importer, ribbon path builder, and lighting suite.' }
    ];
  }

  loadMembers() {
    return [
      { name: 'Eldrin the Mage', role: 'Archmage of Code', rank: 'Level 99', badge: 'Core Dev' },
      { name: 'Lyra Moonwhisper', role: 'Environment Artisan', rank: 'Level 85', badge: '3D Design' },
      { name: 'Thorin Ironforge', role: 'Physics Architect', rank: 'Level 90', badge: 'Engine' },
      { name: 'Aurelia Sol', role: 'Community Luminary', rank: 'Level 78', badge: 'Moderator' }
    ];
  }

  initEvents() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyE' && !this.isTransitioning && !this.activePOI) {
        this.tryInteract();
      } else if (e.code === 'Escape' && this.activePOI && !this.isTransitioning) {
        this.closePOI();
      }
    });

    if (this.closeBtn) {
      this.closeBtn.addEventListener('click', () => this.closePOI());
    }

    if (this.modalOverlay) {
      this.modalOverlay.addEventListener('click', (e) => {
        if (e.target === this.modalOverlay) this.closePOI();
      });
    }
  }

  checkProximity() {
    if (this.activePOI || this.isTransitioning) return;

    let nearest = null;
    let minDistance = Infinity;

    this.worldObjects.objects.forEach((obj) => {
      if (!obj.userData.isInteractive || !obj.visible) return;
      if (obj.parent && !obj.parent.visible) return;

      const worldPos = new THREE.Vector3();
      obj.getWorldPosition(worldPos);

      const dist = this.controller.position.distanceTo(worldPos);
      const radius = obj.userData.interactionRadius || 5.0;

      if (dist < radius && dist < minDistance) {
        minDistance = dist;
        nearest = obj;
      }
    });

    if (nearest && this.promptEl) {
      this.promptEl.classList.add('visible');
      const textSpan = this.promptEl.querySelector('span');
      if (textSpan) textSpan.textContent = `Inspect ${nearest.userData.name || 'Landmark'}`;
      this.targetCandidate = nearest;
    } else if (this.promptEl) {
      this.promptEl.classList.remove('visible');
      this.targetCandidate = null;
    }
  }

  tryInteract() {
    if (!this.targetCandidate) return;
    if (!this.targetCandidate.visible || (this.targetCandidate.parent && !this.targetCandidate.parent.visible)) {
      this.targetCandidate = null;
      if (this.promptEl) this.promptEl.classList.remove('visible');
      return;
    }

    this.activePOI = this.targetCandidate;
    this.controller.isFrozen = true;
    this.isTransitioning = true;
    this.isReturning = false;
    this.transitionProgress = 0;

    this.camStartPos.copy(this.camera.position);
    this.camStartLook.copy(this.controller.position).add(this.controller.cameraTargetOffset);

    const poiGroup = this.activePOI;
    const worldPos = new THREE.Vector3();
    poiGroup.getWorldPosition(worldPos);

    const focusOffset = poiGroup.userData.cameraFocusOffset || new THREE.Vector3(0, 2.5, 4.5);
    const lookOffset = poiGroup.userData.cameraLookOffset || new THREE.Vector3(0, 1.2, 0);

    this.camTargetPos.copy(worldPos).add(focusOffset);
    this.camTargetLook.copy(worldPos).add(lookOffset);

    if (this.promptEl) this.promptEl.classList.remove('visible');
  }

  closePOI() {
    if (!this.activePOI) return;

    if (this.modalOverlay) this.modalOverlay.classList.remove('visible');
    document.body.classList.remove('modal-open');

    this.isTransitioning = true;
    this.isReturning = true;
    this.transitionProgress = 0;

    this.camStartPos.copy(this.camera.position);
    this.camStartLook.copy(this.camTargetLook);

    this.camTargetPos.copy(this.controller.position).add(this.controller.cameraOffset);
    this.camTargetLook.copy(this.controller.position).add(this.controller.cameraTargetOffset);
  }

  renderModalContent(poi) {
    const id = poi.userData.id;
    const type = poi.userData.type;
    const container = document.getElementById('poi-modal-body');
    const titleEl = document.getElementById('modal-title');
    if (!container || !titleEl) return;

    titleEl.innerHTML = `<i data-lucide="info" class="icon-md"></i> ${poi.userData.title || poi.userData.name}`;

    // Zone 1: World Tree (Members)
    if (id === 'world_tree') {
      let membersHtml = this.members.map((m) => `
        <div class="sponsor-card tier-platinum">
          <div class="card-header">
            <span class="tier-pill"><i data-lucide="shield" class="icon-xs"></i> ${m.badge}</span>
            <span style="font-size: 11px; color: #cbd5e1; font-family: monospace;">${m.rank}</span>
          </div>
          <h3 class="sponsor-name">${m.name}</h3>
          <p class="sponsor-role">${m.role}</p>
        </div>
      `).join('');

      container.innerHTML = `
        <div class="poi-story">
          <div class="poi-icon"><i data-lucide="trees" class="icon-lg"></i></div>
          <p><strong>The World Tree & Sword of Legends</strong> stand at the center of Aether Vale. Celestial mana flows through its roots, uniting guild members and community builders.</p>
          <div class="stat-badge-row">
            <span class="stat-badge">Realm: Aether Vale</span>
            <span class="stat-badge">Mana Flow: 100%</span>
            <span class="stat-badge">Members: ${this.members.length} Active</span>
          </div>
          <h4 style="font-size: 14px; font-weight: 700; margin-top: 14px; color: #f8fafc;">Guild Council & Members</h4>
          <div class="sponsors-grid" style="margin-top: 8px;">
            ${membersHtml}
          </div>
        </div>
      `;
    }
    // Zone 2: Village Fountain / Fountain (Sponsors)
    else if (id === 'village_fountain' || id === 'village_area' || id === 'well' || type === 'fountain') {
      this.renderWellSponsors(container);
    }
    // Zone 3: Ancient Stones / Tombstone / Tower (Projects)
    else if (id === 'ancient_stones' || type === 'tombstone' || type === 'tower') {
      let projectsHtml = this.projects.map((p) => `
        <div class="portal-card active" style="margin-bottom: 10px; padding: 14px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
            <h4 style="font-size: 14px; color: #38bdf8;">${p.title}</h4>
            <span class="tier-pill" style="background: rgba(56,189,248,0.2); color: #38bdf8;">${p.tag}</span>
          </div>
          <p style="font-size: 12px; color: #cbd5e1; line-height: 1.4;">${p.desc}</p>
        </div>
      `).join('');

      container.innerHTML = `
        <div class="poi-story">
          <div class="poi-icon"><i data-lucide="gem" class="icon-lg"></i></div>
          <p>The <strong>Ancient Stones of Aether</strong> stand with glowing blue runes preserving ongoing engineering quests and projects.</p>
          <div class="stat-badge-row" style="margin-bottom: 12px;">
            <span class="stat-badge">Active Projects: ${this.projects.length}</span>
            <span class="stat-badge">Status: Online</span>
          </div>
          ${projectsHtml}
          <button class="btn-action" onclick="window.open('https://github.com', '_blank')">
            <i data-lucide="globe" class="icon-xs"></i> Explore Open Source Repositories
          </button>
        </div>
      `;
    }
    // Zone 4: Portal Gate / Portals (Contact & Gateways)
    else if (id === 'portal_gate' || id === 'portal_area' || type === 'portal') {
      container.innerHTML = `
        <div class="poi-story">
          <div class="poi-icon"><i data-lucide="disc" class="icon-lg"></i></div>
          <p>The <strong>Dimensional Portal Gate</strong> connects the realm to external worlds and communication channels.</p>
          <div class="portal-grid">
            <div class="portal-card active">
              <h4><i data-lucide="message-square" class="icon-xs"></i> Discord Realm</h4>
              <span>Join 5,000+ Metaverse Builders</span>
            </div>
            <div class="portal-card">
              <h4><i data-lucide="share-2" class="icon-xs"></i> Twitter / X Nexus</h4>
              <span>@AetherRealmHQ</span>
            </div>
            <div class="portal-card">
              <h4><i data-lucide="mail" class="icon-xs"></i> Direct Dispatch</h4>
              <span>contact@aethervale.realm</span>
            </div>
            <div class="portal-card">
              <h4><i data-lucide="folder-git-2" class="icon-xs"></i> GitHub Portal</h4>
              <span>Open Source Repositories</span>
            </div>
          </div>
          <button class="btn-action" style="margin-top: 14px;" onclick="alert('Dispatching transmission through the Dimensional Portal...')">
            <i data-lucide="send" class="icon-xs"></i> Send Transmission
          </button>
        </div>
      `;
    }
    // General / Custom Spawned Objects
    else {
      const pos = poi.position;
      container.innerHTML = `
        <div class="poi-story">
          <div class="poi-icon"><i data-lucide="map-pin" class="icon-lg"></i></div>
          <p>Inspecting <strong>${poi.userData.name || 'Custom Object'}</strong>.</p>
          <div class="stat-badge-row" style="margin-bottom: 14px;">
            <span class="stat-badge">Type: ${type || 'Landmark'}</span>
            <span class="stat-badge">Position: (${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}, ${pos.z.toFixed(1)})</span>
            <span class="stat-badge">Status: Placed</span>
          </div>
          <div class="portal-card active" style="padding: 14px; margin-bottom: 14px;">
            <h4 style="color: #38bdf8; margin-bottom: 4px;">Object Details</h4>
            <p style="font-size: 12px; color: #cbd5e1;">This landmark is active in your world. Its interaction checkpoint is attached directly to the object mesh.</p>
          </div>
          <button class="btn-action" onclick="alert('Checkpoint confirmed for ${poi.userData.name || 'Object'}!')">
            <i data-lucide="check" class="icon-xs"></i> Acknowledge Landmark
          </button>
        </div>
      `;
    }
    this.refreshLucideIcons();
  }

  renderWellSponsors(container) {
    let cardsHtml = this.sponsors.map((s, idx) => `
      <div class="sponsor-card tier-${s.tier}">
        <div class="card-header">
          <span class="tier-pill">${s.tier.toUpperCase()}</span>
          <button class="btn-del" data-idx="${idx}" title="Delete">×</button>
        </div>
        <h3 class="sponsor-name">${s.name}</h3>
        <p class="sponsor-role">${s.role}</p>
        <p class="sponsor-bio">${s.bio}</p>
      </div>
    `).join('');

    container.innerHTML = `
      <div class="sponsor-showcase">
        <div class="showcase-top">
          <p class="intro-desc">Welcome to the Village Quarter! Here we honor our esteemed supporters, sponsors, and community partners.</p>
          <button class="btn-add-sponsor" id="btn-show-add-form"><i data-lucide="plus" class="icon-xs"></i> Add Sponsor / Partner</button>
        </div>

        <div id="add-sponsor-form" class="add-form hidden">
          <div class="form-grid">
            <input type="text" id="new-name" placeholder="Name / Organization" />
            <input type="text" id="new-role" placeholder="Role (e.g. Lead Sponsor)" />
            <select id="new-tier">
              <option value="platinum">Platinum</option>
              <option value="gold">Gold</option>
              <option value="member" selected>Member</option>
            </select>
            <input type="text" id="new-bio" placeholder="Short Bio / Contribution" />
          </div>
          <div class="form-actions">
            <button id="btn-save-new" class="btn-primary"><i data-lucide="save" class="icon-xs"></i> Save Sponsor</button>
            <button id="btn-cancel-new" class="btn-secondary">Cancel</button>
          </div>
        </div>

        <div class="sponsors-grid">
          ${cardsHtml}
        </div>
      </div>
    `;

    const showAddBtn = document.getElementById('btn-show-add-form');
    const formEl = document.getElementById('add-sponsor-form');
    const saveNewBtn = document.getElementById('btn-save-new');
    const cancelNewBtn = document.getElementById('btn-cancel-new');

    if (showAddBtn && formEl) {
      showAddBtn.addEventListener('click', () => formEl.classList.toggle('hidden'));
    }
    if (cancelNewBtn && formEl) {
      cancelNewBtn.addEventListener('click', () => formEl.classList.add('hidden'));
    }
    if (saveNewBtn) {
      saveNewBtn.addEventListener('click', () => {
        const name = document.getElementById('new-name').value.trim();
        const role = document.getElementById('new-role').value.trim() || 'Contributor';
        const tier = document.getElementById('new-tier').value;
        const bio = document.getElementById('new-bio').value.trim() || 'Supporter of the village.';

        if (!name) {
          alert('Please enter a name');
          return;
        }

        this.sponsors.unshift({ id: Date.now().toString(), name, role, tier, bio });
        this.saveSponsors();
        this.renderWellSponsors(container);
      });
    }

    container.querySelectorAll('.btn-del').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const idx = Number(e.target.dataset.idx);
        this.sponsors.splice(idx, 1);
        this.saveSponsors();
        this.renderWellSponsors(container);
      });
    });

    this.refreshLucideIcons();
  }

  update(delta) {
    this.checkProximity();

    if (this.isTransitioning) {
      this.transitionProgress += delta / this.transitionDuration;
      const t = Math.min(this.transitionProgress, 1.0);
      
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      this.camera.position.lerpVectors(this.camStartPos, this.camTargetPos, ease);
      this.currentLookAt.lerpVectors(this.camStartLook, this.camTargetLook, ease);
      this.camera.lookAt(this.currentLookAt);

      if (t >= 1.0) {
        this.isTransitioning = false;
        if (!this.isReturning) {
          if (this.modalOverlay) {
            this.modalOverlay.classList.add('visible');
            document.body.classList.add('modal-open');
            if (document.exitPointerLock) document.exitPointerLock();
            this.renderModalContent(this.activePOI);
          }
        } else {
          this.activePOI = null;
          this.controller.isFrozen = false;
        }
      }
    }
  }
}
