/**
 * Animated coastal ocean mesh east of the shoreline (x = 150 to 700, y = -0.4).
 * Uses a subdivided PlaneGeometry driven by oceanShader.js.
 */
import * as THREE from 'three';
import { COAST, OCEAN } from '../core/Constants.js';
import {
  createOceanUniforms,
  OCEAN_FRAGMENT_SHADER,
  OCEAN_VERTEX_SHADER
} from '../shaders/oceanShader.js';

export function buildOcean(scene, sunDir) {
  const width = COAST.oceanEndX - COAST.shorelineX;
  const depth = COAST.basePlaneSize;
  const centerX = (COAST.shorelineX + COAST.oceanEndX) * 0.5;

  const geometry = new THREE.PlaneGeometry(width, depth, OCEAN.segmentsX, OCEAN.segmentsZ);
  geometry.rotateX(-Math.PI / 2);

  const uniforms = createOceanUniforms(sunDir);
  const material = new THREE.ShaderMaterial({
    vertexShader: OCEAN_VERTEX_SHADER,
    fragmentShader: OCEAN_FRAGMENT_SHADER,
    uniforms,
    fog: false,
    toneMapped: true
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Ocean';
  mesh.position.set(centerX, COAST.waterY, 0);

  scene.add(mesh);

  return {
    mesh,
    update(dt, { fogColor, fogDensity } = {}) {
      uniforms.uTime.value += dt;
      if (fogColor) {
        uniforms.uHorizonColor.value.copy(fogColor);
      }
      if (fogDensity !== undefined) {
        uniforms.uFogDensity.value = fogDensity;
      }
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      scene.remove(mesh);
    }
  };
}
