/**
 * Three-mode cinematic camera rig:
 * 1. Chase (spring-damped third-person with drift slip-swing, speed/turbo FOV, and impact shake)
 * 2. Hood (stable first-person mounted above sculpted hood with damped pitch/roll)
 * 3. Top-Down (smooth north-up overview leading along velocity vector)
 * Also supports smooth transitions between modes and an idle start-screen showcase orbit.
 */
import * as THREE from 'three';
import { CAMERA, CAR } from '../core/Constants.js';

export function createCameraRig(camera) {
  let mode = 'chase';
  let boostActive = false;
  let dampedPitch = 0;
  let dampedRoll = 0;
  let shakeIntensity = 0;
  let shakeTime = 0;
  let showcaseAngle = -0.55;

  const upAxis = new THREE.Vector3(0, 1, 0);
  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  const currentLook = new THREE.Vector3();
  const forwardDir = new THREE.Vector3();
  const rolledUp = new THREE.Vector3();

  function getTargetFov(speed = 0) {
    if (mode === 'topdown') return CAMERA.topdown.fov;
    if (mode === 'chase') {
      const speedBonus = Math.min(1, Math.abs(speed) / CAR.maxSpeed) * CAMERA.maxSpeedFovBonus;
      return boostActive ? CAMERA.boostFov : CAMERA.baseFov + speedBonus;
    }
    // Slight speed rush in hood cam too!
    const hoodBonus = boostActive ? 10 : Math.min(1, Math.abs(speed) / CAR.maxSpeed) * 5;
    return CAMERA.baseFov + hoodBonus;
  }

  function computeChaseYaw(state) {
    // Gently swing camera toward travel velocity vector during drifts to showcase the car's side profile!
    const vx = state.vx ?? -Math.sin(state.yaw) * (state.speed || 0);
    const vz = state.vz ?? -Math.cos(state.yaw) * (state.speed || 0);
    const spd = Math.hypot(vx, vz);
    if (spd < 5 || !state.isDrifting) return state.yaw;

    const velYaw = Math.atan2(-vx, -vz);
    let diff = velYaw - state.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return state.yaw + diff * CAMERA.chase.driftYawFollow;
  }

  function computeChase(state, outPos, outLook) {
    const followYaw = computeChaseYaw(state);
    outPos
      .set(CAMERA.chase.offset.x, CAMERA.chase.offset.y, CAMERA.chase.offset.z)
      .applyAxisAngle(upAxis, followYaw);
    outPos.x += state.x;
    outPos.z += state.z;

    outLook
      .set(0, CAMERA.chase.lookHeight, -CAMERA.chase.lookForward)
      .applyAxisAngle(upAxis, state.yaw);
    outLook.x += state.x;
    outLook.z += state.z;
  }

  function snapToCar(state) {
    shakeIntensity = 0;
    if (mode === 'hood') {
      desiredPos
        .set(CAMERA.hood.offset.x, CAMERA.hood.offset.y, CAMERA.hood.offset.z)
        .applyAxisAngle(upAxis, state.yaw);
      desiredPos.x += state.x;
      desiredPos.z += state.z;

      desiredLook
        .set(0, CAMERA.hood.lookHeight, -CAMERA.hood.lookForward)
        .applyAxisAngle(upAxis, state.yaw);
      desiredLook.x += state.x;
      desiredLook.z += state.z;

      camera.up.set(0, 1, 0);
      camera.position.copy(desiredPos);
      currentLook.copy(desiredLook);
      camera.lookAt(currentLook);
    } else if (mode === 'topdown') {
      camera.up.set(0, 0, -1);
      camera.position.set(state.x, CAMERA.topdown.height, state.z);
      currentLook.set(state.x, 0, state.z);
      camera.lookAt(currentLook);
    } else {
      camera.up.set(0, 1, 0);
      computeChase(state, desiredPos, desiredLook);
      camera.position.copy(desiredPos);
      currentLook.copy(desiredLook);
      camera.lookAt(currentLook);
    }

    camera.fov = getTargetFov(state.totalSpeed ?? state.speed);
    camera.updateProjectionMatrix();
  }

  function setMode(nextMode, carState = null) {
    if (!CAMERA.modes.includes(nextMode)) return mode;
    mode = nextMode;
    dampedPitch = 0;
    dampedRoll = 0;
    // Let top-down/chase transition smoothly; hood snaps closer for clear driving view
    if (carState && nextMode === 'hood') {
      snapToCar(carState);
    }
    return mode;
  }

  function cycleMode(carState = null) {
    const idx = CAMERA.modes.indexOf(mode);
    const next = CAMERA.modes[(idx + 1) % CAMERA.modes.length];
    return setMode(next, carState);
  }

  function setBoostActive(active) {
    boostActive = Boolean(active);
  }

  function addShake(amount = 0.25) {
    shakeIntensity = Math.min(0.55, Math.max(shakeIntensity, amount));
  }

  function updateShowcase(dt, state) {
    showcaseAngle += dt * 0.24;
    const radius = 9.8;
    const cx = state.x + Math.sin(showcaseAngle) * radius;
    const cz = state.z + Math.cos(showcaseAngle) * radius;
    const cy = 3.2 + Math.sin(showcaseAngle * 0.7) * 0.65;
    camera.up.set(0, 1, 0);
    camera.position.set(cx, cy, cz);
    camera.lookAt(state.x, 0.9, state.z);
    if (Math.abs(camera.fov - 50) > 0.1) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, 50, Math.min(1, 5 * dt));
      camera.updateProjectionMatrix();
    }
  }

  function update(dt, state, chassisRotation = { x: 0, z: 0 }) {
    const speedMag = state.totalSpeed ?? Math.abs(state.speed || 0);
    const targetFov = getTargetFov(speedMag);
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      const fovAlpha = 1 - Math.exp(-CAMERA.fovLerpRate * dt);
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, fovAlpha);
      camera.updateProjectionMatrix();
    }

    // Decay impact / boost micro-shake
    shakeTime += dt * 38;
    shakeIntensity = Math.max(0, shakeIntensity - dt * 1.45);
    const activeShake = shakeIntensity + (boostActive && mode !== 'topdown' ? 0.025 : 0);
    const sx = activeShake * Math.sin(shakeTime * 1.7);
    const sy = activeShake * Math.cos(shakeTime * 2.3) * 0.65;

    if (mode === 'hood') {
      const dampAlpha = 1 - Math.exp(-12 * dt);
      dampedPitch = THREE.MathUtils.lerp(dampedPitch, chassisRotation.x * CAMERA.hood.pitchDamp, dampAlpha);
      dampedRoll = THREE.MathUtils.lerp(dampedRoll, chassisRotation.z * CAMERA.hood.rollDamp, dampAlpha);

      desiredPos
        .set(CAMERA.hood.offset.x, CAMERA.hood.offset.y, CAMERA.hood.offset.z)
        .applyAxisAngle(upAxis, state.yaw);
      desiredPos.x += state.x;
      desiredPos.z += state.z;

      desiredLook
        .set(0, CAMERA.hood.lookHeight, -CAMERA.hood.lookForward)
        .applyAxisAngle(upAxis, state.yaw);
      desiredLook.x += state.x;
      desiredLook.z += state.z;
      desiredLook.y -= Math.sin(dampedPitch) * CAMERA.hood.lookForward;

      forwardDir.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw)).normalize();
      rolledUp.set(0, 1, 0).applyAxisAngle(forwardDir, dampedRoll);
      camera.up.copy(rolledUp);

      camera.position.set(desiredPos.x + sx * 0.3, desiredPos.y + sy * 0.3, desiredPos.z);
      currentLook.copy(desiredLook);
      camera.lookAt(currentLook);
      return;
    }

    if (mode === 'topdown') {
      const vx = state.vx ?? -Math.sin(state.yaw) * (state.speed || 0);
      const vz = state.vz ?? -Math.cos(state.yaw) * (state.speed || 0);
      const spd = Math.hypot(vx, vz);
      const lx = spd > 1 ? (vx / spd) * CAMERA.topdown.lookAhead : -Math.sin(state.yaw) * CAMERA.topdown.lookAhead * 0.5;
      const lz = spd > 1 ? (vz / spd) * CAMERA.topdown.lookAhead : -Math.cos(state.yaw) * CAMERA.topdown.lookAhead * 0.5;
      desiredPos.set(state.x + lx, CAMERA.topdown.height, state.z + lz);

      const posAlpha = 1 - Math.exp(-CAMERA.topdown.posLerpRate * dt);
      camera.position.lerp(desiredPos, posAlpha);
      camera.up.set(0, 0, -1);
      currentLook.set(camera.position.x, 0, camera.position.z);
      camera.lookAt(currentLook);
      return;
    }

    // Default: Third-person chase camera
    camera.up.set(0, 1, 0);
    computeChase(state, desiredPos, desiredLook);
    const posAlpha = 1 - Math.exp(-CAMERA.chase.posLerpRate * dt);
    const lookAlpha = 1 - Math.exp(-CAMERA.chase.lookLerpRate * dt);
    camera.position.lerp(desiredPos, posAlpha);
    currentLook.lerp(desiredLook, lookAlpha);

    camera.position.x += sx;
    camera.position.y += sy;
    camera.lookAt(currentLook);
  }

  return {
    update,
    updateShowcase,
    setMode,
    cycleMode,
    getMode: () => mode,
    setBoostActive,
    addShake,
    snapToCar
  };
}
