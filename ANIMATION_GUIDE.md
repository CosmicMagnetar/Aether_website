# Three.js Character Controller & Animation Guide

This guide breaks down **what every piece of the codebase does** and provides a **step-by-step tutorial on adding 3D models with animations (GLTF/GLB from Mixamo, Blender, etc.)**.

---

## 1. Breakdown of the Codebase (What Everything Does)

### `src/main.js` (The Scene & Engine Setup)
- **`THREE.Scene`**: The 3D container holding all objects, lights, cameras, and fog.
- **`THREE.PerspectiveCamera(fov, aspect, near, far)`**: Simulates human vision.
  - `fov (60)`: Field of view in degrees.
  - `aspect`: Ratio of width to height to prevent stretching.
  - `near / far (0.1, 1000)`: Clipping planes where objects closer than 0.1 or farther than 1000 are not rendered.
- **`THREE.WebGLRenderer({ antialias: true })`**: Draws the 3D scene onto an HTML5 canvas using WebGL.
  - `shadowMap.enabled = true` & `PCFSoftShadowMap`: Enables soft, realistic shadows.
  - `toneMapping = THREE.ACESFilmicToneMapping`: Applies cinematic color grading.
- **Lighting**:
  - `THREE.AmbientLight`: Illuminates all surfaces equally without direction (ensures shadows aren't pitch black).
  - `THREE.DirectionalLight`: Simulates sunlight with parallel light rays and casts shadows across the scene.
  - `THREE.HemisphereLight`: Simulates sky color from above and ground bounce color from below.
- **Ground & World**:
  - `THREE.PlaneGeometry` + `MeshStandardMaterial`: The physical floor. Rotated by `-Math.PI / 2` to lay flat on the XZ plane.
  - `THREE.GridHelper`: Visual grid aiding depth perception and distance estimation.
- **`THREE.Clock` & `delta`**:
  - `clock.getDelta()` returns the elapsed time in seconds since the last frame (e.g. `~0.016s` at 60 FPS). Multiplying movements by `delta` ensures characters move at the exact same physical speed regardless of monitor refresh rate (60Hz, 120Hz, 144Hz).
- **`requestAnimationFrame(animate)`**: Browser API that synchronizes the render loop with the display refresh rate.

---

### `src/CharacterController.js` (Movement & Camera Physics)
- **Input Tracking (`this.keys`)**: Listens to `keydown` and `keyup` events to maintain a boolean map for `forward`, `backward`, `left`, `right`, `sprint`, and `jump`.
- **Direction & Vector Math**:
  - Constructs an `inputVector` (X and Z axes).
  - Normalizes the vector (`inputVector.normalize()`) so moving diagonally (e.g. W + D) doesn't move faster than moving straight.
- **Velocity, Acceleration & Damping**:
  - Applies acceleration when inputs are pressed: `velocity += (targetVelocity - velocity) * (delta * acceleration)`.
  - Applies damping/friction when no inputs are pressed to glide smoothly to a stop.
- **Smooth Character Rotation (`slerp`)**:
  - Computes target angle with `Math.atan2(inputVector.x, inputVector.z)`.
  - Converts angle to a quaternion: `new THREE.Quaternion().setFromAxisAngle(Y_AXIS, targetAngle)`.
  - Interpolates current rotation towards target using Spherical Linear Interpolation (`quaternion.slerp`).
- **Vertical Jump & Gravity**:
  - When Space is pressed while grounded, sets `velocity.y = jumpForce`.
  - Applies constant downward gravitational acceleration (`gravity * delta`) until `position.y <= 0`.
- **Third-Person Chase Camera (`lerp`)**:
  - Defines an offset behind the character (`cameraOffset = (0, 3.5, 6.5)`).
  - Smoothly moves camera to `position + cameraOffset` using `camera.position.lerp()`.
  - Orients camera to look at the character's upper body using `camera.lookAt()`.

---

## 2. How to Add 3D Models & Animations (GLTF / GLB)

To use real animated characters (e.g. from [Mixamo](https://www.mixamo.com), Blender, or Sketchfab), follow these steps.

### Step 1: Install `three/addons` (Already available in Three.js)
Three.js includes the `GLTFLoader` module:
```javascript
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
```

---

### Step 2: Understand the Three.js Animation System
Three.js manages skeletal animations with three core classes:
1. **`THREE.AnimationClip`**: Contains the raw keyframe track data (e.g. "Idle", "Walk", "Run", "Jump").
2. **`THREE.AnimationMixer`**: The animation player attached to your character model. Must be updated each frame with `mixer.update(delta)`.
3. **`THREE.AnimationAction`**: A specific animation state that can be played, paused, looped, or crossfaded into another action.

---

### Step 3: Loading a Model and Initializing Animations

Here is the exact code to load a character and prepare animations:

```javascript
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export class AnimatedCharacterController {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    
    this.mixer = null;
    this.actions = {};
    this.currentAction = null;
    this.model = null;

    this.loadModel();
  }

  loadModel() {
    const loader = new GLTFLoader();
    
    // Place your .glb/.gltf file in the /public folder
    loader.load('/models/character.glb', (gltf) => {
      this.model = gltf.scene;
      this.model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      this.scene.add(this.model);

      // 1. Create the AnimationMixer for this model
      this.mixer = new THREE.AnimationMixer(this.model);

      // 2. Map all clips by name into this.actions
      gltf.animations.forEach((clip) => {
        this.actions[clip.name] = this.mixer.clipAction(clip);
      });

      // 3. Play default Idle animation
      if (this.actions['Idle']) {
        this.currentAction = this.actions['Idle'];
        this.currentAction.play();
      }
    });
  }

  // Crossfade smoothly between two animations (e.g., Idle -> Walk)
  fadeToAction(name, duration = 0.2) {
    const nextAction = this.actions[name];
    if (!nextAction || nextAction === this.currentAction) return;

    if (this.currentAction) {
      this.currentAction.fadeOut(duration);
    }
    nextAction.reset().fadeIn(duration).play();
    this.currentAction = nextAction;
  }

  update(delta) {
    // 1. Update movement physics (same as CharacterController.js)
    // ...
    
    // 2. Select animation based on state
    if (this.actions) {
      if (!this.isGrounded) {
        this.fadeToAction('Jump', 0.15);
      } else if (this.isMoving) {
        if (this.keys.sprint) {
          this.fadeToAction('Run', 0.2);
        } else {
          this.fadeToAction('Walk', 0.2);
        }
      } else {
        this.fadeToAction('Idle', 0.2);
      }
    }

    // 3. IMPORTANT: Advance the animation mixer each frame
    if (this.mixer) {
      this.mixer.update(delta);
    }
  }
}
```

---

## 3. Getting Free Models & Animations (Mixamo Workflow)

1. Go to [Mixamo.com](https://www.mixamo.com) and log in.
2. Choose a character and download it as **FBX for Unity** or standard T-Pose.
3. Download the following animations (choose **"In Place"** checkbox for Walk/Run so our controller handles world movement):
   - `Idle`
   - `Walking`
   - `Running`
   - `Jump`
4. Combine or convert them to `.glb` using Blender or online tools like [gltf.pmnd.rs](https://gltf.pmnd.rs).
5. Drop `character.glb` inside the `/public` folder of this project and call `loader.load('/character.glb')`.
