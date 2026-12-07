import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const HOME_POSITION = new THREE.Vector3(27, 25, 56);
const HOME_TARGET = new THREE.Vector3(0, 7, 0);

export function createControls(camera, domElement) {
  const controls = new OrbitControls(camera, domElement);
  controls.target.copy(HOME_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.62;
  controls.zoomSpeed = 0.85;
  controls.enablePan = false;
  controls.minDistance = 30;
  controls.maxDistance = 100;
  controls.minPolarAngle = 0.18;
  controls.maxPolarAngle = 1.43;
  controls.autoRotate = false;
  camera.position.copy(HOME_POSITION);
  controls.update();

  const state = {
    animating: false,
    t: 0,
    duration: 1.35,
    startTime: 0,
    fromPos: new THREE.Vector3(),
    fromTgt: new THREE.Vector3(),
    onDone: null,
  };

  function reset(animate = true) {
    if (!animate) {
      camera.position.copy(HOME_POSITION);
      controls.target.copy(HOME_TARGET);
      controls.update();
      return;
    }
    state.fromPos.copy(camera.position);
    state.fromTgt.copy(controls.target);
    state.t = 0;
    state.startTime = performance.now();
    state.animating = true;
    controls.enabled = false;
  }

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  return {
    controls,
    reset,
    update(dt) {
      if (state.animating) {
        const elapsed = (performance.now() - state.startTime) / 1000;
        state.t = Math.min(1, elapsed / state.duration);
        const k = ease(state.t);
        camera.position.lerpVectors(state.fromPos, HOME_POSITION, k);
        controls.target.lerpVectors(state.fromTgt, HOME_TARGET, k);
        camera.lookAt(controls.target);
        if (state.t >= 1) {
          state.animating = false;
          controls.enabled = true;
          controls.update();
        }
        return;
      }
      controls.update();
    },
    get animating() { return state.animating; },
    home: HOME_POSITION,
    homeTarget: HOME_TARGET,
  };
}
