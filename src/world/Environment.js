/**
 * Generates a one-time PMREM environment cubemap from the Sky dome shader so smooth
 * metallic and glass surfaces (chrome rims, car body, windows) reflect the sky at any angle.
 */
import * as THREE from 'three';
import { ENVIRONMENT } from '../core/Constants.js';

export function buildEnvironment(renderer, scene, sky) {
  // DirectionalLight only produces a narrow specular highlight on smooth surfaces;
  // PMREM gives chrome and glass a full-sphere sky reflection regardless of view angle.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSkyMesh = new THREE.Mesh(sky.mesh.geometry, sky.mesh.material);
  envScene.add(envSkyMesh);

  const envRT = pmrem.fromScene(envScene);
  scene.environment = envRT.texture;
  scene.environmentIntensity = ENVIRONMENT.intensity;

  pmrem.dispose();

  return {
    envMap: envRT.texture,
    dispose() {
      scene.environment = null;
      envRT.dispose();
    }
  };
}
