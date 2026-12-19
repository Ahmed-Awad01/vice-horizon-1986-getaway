/**
 * Cached materials for the player's 1986 exotic sports coupe.
 * Uses MeshPhysicalMaterial clearcoat paint + PBR trims/glass/rubber alongside classic
 * MeshPhongMaterial chrome rims to showcase both shading models cleanly.
 */
import * as THREE from 'three';
import { CAR } from '../core/Constants.js';

let cached = null;

function createLicensePlateTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8f2e8';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#2df2ea';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 112);
  ctx.fillStyle = '#ff3b9a';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLORIDA 1986', 128, 36);
  ctx.fillStyle = '#182436';
  ctx.font = 'bold 54px monospace';
  ctx.fillText('VICE 86', 128, 92);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function getCarMaterials() {
  if (cached) return cached;

  const plateTex = createLicensePlateTexture();

  cached = {
    paint: new THREE.MeshPhysicalMaterial({
      color: CAR.paintColor,
      metalness: 0.24,
      roughness: 0.28,
      clearcoat: 1.0,
      clearcoatRoughness: 0.14
    }),
    accentPaint: new THREE.MeshStandardMaterial({
      color: CAR.accentColor,
      metalness: 0.35,
      roughness: 0.32
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x0c222e,
      roughness: 0.06,
      metalness: 0.18,
      reflectivity: 1.0,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88
    }),
    // Classic Phong specular highlights give wheel rims & trim crisp sunset glints.
    chrome: new THREE.MeshPhongMaterial({
      color: 0xeaf0f5,
      specular: 0xffffff,
      shininess: 140
    }),
    caliper: new THREE.MeshStandardMaterial({
      color: 0xff3b5c,
      roughness: 0.35,
      metalness: 0.4
    }),
    rubber: new THREE.MeshStandardMaterial({
      color: 0x16171a,
      roughness: 0.88,
      metalness: 0.02
    }),
    trim: new THREE.MeshStandardMaterial({
      color: 0x1b1e24,
      roughness: 0.55,
      metalness: 0.28
    }),
    taillight: new THREE.MeshStandardMaterial({
      color: 0x9e1f2c,
      emissive: 0xc92638,
      emissiveIntensity: 0.38,
      roughness: 0.28,
      metalness: 0.1
    }),
    headlight: new THREE.MeshStandardMaterial({
      color: 0xf2ece0,
      emissive: 0xebdcb8,
      emissiveIntensity: 0.32,
      roughness: 0.2,
      metalness: 0.08
    }),
    reverseLight: new THREE.MeshStandardMaterial({
      color: 0xe6e8ee,
      emissive: 0xffffff,
      emissiveIntensity: 0.06,
      roughness: 0.25
    }),
    flame: new THREE.MeshBasicMaterial({
      color: 0x7fdce8,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }),
    plate: new THREE.MeshStandardMaterial({
      map: plateTex,
      roughness: 0.45,
      metalness: 0.1
    }),
    _plateTex: plateTex
  };

  return cached;
}

export function disposeCarMaterials() {
  if (!cached) return;
  for (const [k, asset] of Object.entries(cached)) {
    if (k.startsWith('_')) {
      asset.dispose();
    } else if (asset && asset.dispose) {
      asset.dispose();
    }
  }
  cached = null;
}
