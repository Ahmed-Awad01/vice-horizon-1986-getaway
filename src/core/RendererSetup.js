/**
 * Configures the WebGL 2 renderer, ACES Filmic tone mapping, PCF shadow map,
 * and responsive viewport resize listener.
 */
import * as THREE from 'three';
import { RENDERER } from './Constants.js';
import { installShaderErrorHook } from './ErrorHarness.js';

export function createRenderer(container) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance'
  });

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, RENDERER.maxPixelRatio));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = RENDERER.toneMappingExposure;

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  installShaderErrorHook(renderer);
  container.appendChild(renderer.domElement);

  return renderer;
}

export function attachResizeHandler(renderer, camera, container) {
  function onResize() {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, RENDERER.maxPixelRatio));
    renderer.setSize(width, height);
  }

  window.addEventListener('resize', onResize);
  return () => window.removeEventListener('resize', onResize);
}
