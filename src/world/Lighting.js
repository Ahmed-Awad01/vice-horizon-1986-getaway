/**
 * Golden-hour coastal lighting setup: low-angle DirectionalLight sun with
 * tight orthographic shadow frustum, HemisphereLight fill, Exp2 fog, and L-key debug modes.
 */
import * as THREE from 'three';
import { LIGHTING, SKY } from '../core/Constants.js';

export const LIGHTING_MODES = ['both', 'sun', 'hemisphere'];

export function createLighting(scene) {
  const sunDir = new THREE.Vector3(
    LIGHTING.sunDirection.x,
    LIGHTING.sunDirection.y,
    LIGHTING.sunDirection.z
  ).normalize();

  const sun = new THREE.DirectionalLight(LIGHTING.sunColor, LIGHTING.sunIntensity);
  sun.target.position.set(LIGHTING.sunTarget.x, LIGHTING.sunTarget.y, LIGHTING.sunTarget.z);
  sun.position.copy(sun.target.position).addScaledVector(sunDir, LIGHTING.sunDistance);

  sun.castShadow = true;
  sun.shadow.mapSize.set(LIGHTING.shadowMapSize, LIGHTING.shadowMapSize);

  // Tightly fit the orthographic shadow frustum around the playable city block and beach
  // (~280 m x 280 m) so the 2048x2048 map keeps high texel density and sharp building shadows.
  const half = LIGHTING.shadowFrustumHalfSize;
  sun.shadow.camera.left = -half;
  sun.shadow.camera.right = half;
  sun.shadow.camera.top = half;
  sun.shadow.camera.bottom = -half;
  sun.shadow.camera.near = LIGHTING.shadowNear;
  sun.shadow.camera.far = LIGHTING.shadowFar;
  sun.shadow.bias = LIGHTING.shadowBias;
  sun.shadow.normalBias = LIGHTING.shadowNormalBias;

  scene.add(sun);
  scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(
    LIGHTING.hemiSkyColor,
    LIGHTING.hemiGroundColor,
    LIGHTING.hemiIntensity
  );
  scene.add(hemi);

  scene.fog = new THREE.FogExp2(SKY.horizon, SKY.fogDensity);

  let modeIndex = 0;

  function setLightingMode(mode) {
    if (mode === 'sun') {
      sun.intensity = LIGHTING.sunIntensity;
      hemi.intensity = 0;
      modeIndex = 1;
    } else if (mode === 'hemisphere') {
      sun.intensity = 0;
      hemi.intensity = LIGHTING.hemiIntensity;
      modeIndex = 2;
    } else {
      sun.intensity = LIGHTING.sunIntensity;
      hemi.intensity = LIGHTING.hemiIntensity;
      modeIndex = 0;
    }
    return LIGHTING_MODES[modeIndex];
  }

  function cycleLightingMode() {
    modeIndex = (modeIndex + 1) % LIGHTING_MODES.length;
    return setLightingMode(LIGHTING_MODES[modeIndex]);
  }

  function followTarget(x, z, snapMeters = 2) {
    // Snap shadow target to grid increments so shadow texels do not shimmer while driving.
    const sx = Math.round(x / snapMeters) * snapMeters;
    const sz = Math.round(z / snapMeters) * snapMeters;
    sun.target.position.set(sx, 0, sz);
    sun.target.updateMatrixWorld();
    sun.position.copy(sun.target.position).addScaledVector(sunDir, LIGHTING.sunDistance);
  }

  return {
    sun,
    hemi,
    sunDir,
    setLightingMode,
    cycleLightingMode,
    followTarget,
    dispose() {
      sun.shadow.map?.dispose();
      sun.dispose();
      hemi.dispose();
    }
  };
}
