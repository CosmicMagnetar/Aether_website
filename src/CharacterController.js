import * as THREE from 'three';

export class CharacterController {
  constructor(scene, camera, terrain = null, worldObjects = null, modelLoader = null) {
    this.scene = scene;
    this.camera = camera;
    this.terrain = terrain;
    this.worldObjects = worldObjects;
    this.modelLoader = modelLoader;

    this.position = new THREE.Vector3(0, 0, 0);
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.isGrounded = true;
    this.isFrozen = false;
    this.radius = 0.55;

    this.walkSpeed = 5.0;
    this.runSpeed = 10.0;
    this.jumpForce = 8.0;
    this.gravity = -24.0;
    this.acceleration = 30.0;
    this.damping = 10.0;

    this.keys = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false,
      jump: false
    };

    this.cameraOffset = new THREE.Vector3(0, 3.5, 6.5);
    this.cameraTargetOffset = new THREE.Vector3(0, 1.2, 0);

    this.mesh = this.createCharacterMesh();
    this.mesh.rotation.y = Math.PI;
    this.scene.add(this.mesh);

    this.setupInputs();
  }

  createCharacterMesh() {
    const group = new THREE.Group();

    const bodyGeo = new THREE.CapsuleGeometry(0.4, 0.8, 8, 16);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x6366f1,
      roughness: 0.3,
      metalness: 0.2
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.8;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const visorGeo = new THREE.BoxGeometry(0.4, 0.15, 0.25);
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.6,
      roughness: 0.1
    });
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, 1.05, 0.3);
    group.add(visor);

    return group;
  }

  setupInputs() {
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
  }

  onKey(event, isDown) {
    switch (event.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.keys.forward = isDown;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.keys.backward = isDown;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.keys.left = isDown;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.keys.right = isDown;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.keys.sprint = isDown;
        break;
      case 'Space':
        if (isDown && this.isGrounded) {
          this.velocity.y = this.jumpForce;
          this.isGrounded = false;
        }
        this.keys.jump = isDown;
        break;
    }
  }

  getAllObstacleColliders() {
    const colliders = [];
    if (this.worldObjects && this.worldObjects.getColliders) {
      colliders.push(...this.worldObjects.getColliders());
    }
    if (this.modelLoader && this.modelLoader.getColliders) {
      colliders.push(...this.modelLoader.getColliders());
    }
    return colliders;
  }

  resolveCollisions() {
    const colliders = this.getAllObstacleColliders();
    if (!colliders || colliders.length === 0) return;

    // 2-pass iterative circle-circle sliding collision resolution
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < colliders.length; i++) {
        const col = colliders[i];
        if (!col.active || col.radius <= 0.1) continue;

        const dx = this.position.x - col.x;
        const dz = this.position.z - col.z;
        const dist = Math.hypot(dx, dz);
        const minDist = this.radius + col.radius;

        if (dist < minDist && dist > 0.0001) {
          const overlap = minDist - dist;
          const nx = dx / dist;
          const nz = dz / dist;

          this.position.x += nx * overlap;
          this.position.z += nz * overlap;

          // Slide along collision boundary
          const dot = this.velocity.x * (-nx) + this.velocity.z * (-nz);
          if (dot > 0) {
            this.velocity.x -= dot * (-nx);
            this.velocity.z -= dot * (-nz);
          }
        }
      }
    }
  }

  resolveSpawnCollision() {
    const colliders = this.getAllObstacleColliders();
    for (const col of colliders) {
      if (!col.active || col.radius <= 0.1) continue;
      const dx = this.position.x - col.x;
      const dz = this.position.z - col.z;
      const dist = Math.hypot(dx, dz);
      const minDist = this.radius + col.radius + 0.2;

      if (dist < minDist) {
        const angle = dist > 0.001 ? Math.atan2(dz, dx) : Math.random() * Math.PI * 2;
        this.position.x = col.x + Math.cos(angle) * minDist;
        this.position.z = col.z + Math.sin(angle) * minDist;
      }
    }
    if (this.terrain) {
      this.position.y = this.terrain.getHeightAt(this.position.x, this.position.z);
    }
    this.mesh.position.copy(this.position);
  }

  update(delta) {
    if (this.isFrozen) {
      this.velocity.set(0, 0, 0);
      return;
    }

    const inputVector = new THREE.Vector3();
    if (this.keys.forward) inputVector.z -= 1;
    if (this.keys.backward) inputVector.z += 1;
    if (this.keys.left) inputVector.x -= 1;
    if (this.keys.right) inputVector.x += 1;

    const isMoving = inputVector.lengthSq() > 0;
    const targetSpeed = this.keys.sprint ? this.runSpeed : this.walkSpeed;

    if (isMoving) {
      inputVector.normalize();
      const targetVelocityX = inputVector.x * targetSpeed;
      const targetVelocityZ = inputVector.z * targetSpeed;

      this.velocity.x += (targetVelocityX - this.velocity.x) * Math.min(delta * this.acceleration, 1);
      this.velocity.z += (targetVelocityZ - this.velocity.z) * Math.min(delta * this.acceleration, 1);

      const targetAngle = Math.atan2(inputVector.x, inputVector.z);
      const targetRotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), targetAngle);
      this.mesh.quaternion.slerp(targetRotation, Math.min(delta * 12, 1));
    } else {
      this.velocity.x += (0 - this.velocity.x) * Math.min(delta * this.damping, 1);
      this.velocity.z += (0 - this.velocity.z) * Math.min(delta * this.damping, 1);
    }

    const groundY = this.terrain ? this.terrain.getHeightAt(this.position.x, this.position.z) : 0;

    if (this.isGrounded && this.velocity.y <= 0) {
      const heightDiff = this.position.y - groundY;
      if (Math.abs(heightDiff) < 1.2) {
        this.position.y = groundY;
        this.velocity.y = 0;
      } else if (heightDiff >= 1.2) {
        this.isGrounded = false;
      }
    }

    if (!this.isGrounded) {
      this.velocity.y += this.gravity * delta;
    }

    this.position.x += this.velocity.x * delta;
    this.position.y += this.velocity.y * delta;
    this.position.z += this.velocity.z * delta;

    // Resolve collision against all world objects & placed structures
    this.resolveCollisions();

    const updatedGroundY = this.terrain ? this.terrain.getHeightAt(this.position.x, this.position.z) : 0;

    if (this.position.y <= updatedGroundY) {
      this.position.y = updatedGroundY;
      this.velocity.y = 0;
      this.isGrounded = true;
    }

    this.mesh.position.copy(this.position);

    this.updateCamera(delta);
  }

  updateCamera(delta) {
    const targetCamPos = this.position.clone().add(this.cameraOffset);
    this.camera.position.lerp(targetCamPos, Math.min(delta * 8, 1));

    const lookTarget = this.position.clone().add(this.cameraTargetOffset);
    this.camera.lookAt(lookTarget);
  }

  getStatus() {
    if (!this.isGrounded) return 'Jumping';
    const horizontalSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (horizontalSpeed < 0.1) return 'Idle';
    if (this.keys.sprint) return 'Running';
    return 'Walking';
  }

  getSpeed() {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }
}
