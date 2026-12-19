/**
 * Rotating contraband briefcase pickups aligned with BEACON.briefcaseLocations.
 * Checks player pickup radius and exposes collect/reset hooks for GameController.
 */
import * as THREE from 'three';
import { BEACON, BRIEFCASE } from '../core/Constants.js';

export function createBriefcaseManager(scene) {
  const group = new THREE.Group();
  group.name = 'Briefcases';

  const bodyGeom = new THREE.BoxGeometry(0.76, 0.50, 0.24);
  const trimGeom = new THREE.BoxGeometry(0.80, 0.08, 0.26);
  const handleGeom = new THREE.BoxGeometry(0.28, 0.12, 0.08);

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x3b2618,
    roughness: 0.65,
    metalness: 0.15
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9b15f,
    roughness: 0.28,
    metalness: 0.85,
    emissive: 0x4a3208,
    emissiveIntensity: 0.25
  });

  const items = BEACON.briefcaseLocations.map((loc, idx) => {
    const root = new THREE.Group();
    root.name = `Briefcase${idx + 1}`;
    root.position.set(loc.x, BRIEFCASE.hoverHeight, loc.z);

    const body = new THREE.Mesh(bodyGeom, leatherMat);
    body.castShadow = true;
    root.add(body);

    const band = new THREE.Mesh(trimGeom, brassMat);
    band.position.y = 0.08;
    root.add(band);

    const handle = new THREE.Mesh(handleGeom, brassMat);
    handle.position.y = 0.30;
    root.add(handle);

    group.add(root);
    return {
      index: idx,
      x: loc.x,
      z: loc.z,
      collected: false,
      root
    };
  });

  scene.add(group);

  let elapsed = 0;
  const radiusSq = BRIEFCASE.pickupRadius * BRIEFCASE.pickupRadius;

  function update(dt, playerX, playerZ, onCollect) {
    elapsed += dt;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.collected) continue;

      item.root.rotation.y += BRIEFCASE.spinSpeed * dt;
      item.root.position.y =
        BRIEFCASE.hoverHeight + Math.sin(elapsed * BRIEFCASE.bobSpeed + i * 1.4) * BRIEFCASE.bobAmplitude;

      const dx = playerX - item.x;
      const dz = playerZ - item.z;
      if (dx * dx + dz * dz <= radiusSq) {
        item.collected = true;
        item.root.visible = false;
        if (onCollect) onCollect(item);
      }
    }
  }

  function reset() {
    elapsed = 0;
    for (let i = 0; i < items.length; i++) {
      items[i].collected = false;
      items[i].root.visible = true;
      items[i].root.position.y = BRIEFCASE.hoverHeight;
      items[i].root.rotation.y = 0;
    }
  }

  function getStates() {
    return items.map(({ x, z, collected }) => ({ x, z, collected }));
  }

  function getCollectedCount() {
    let count = 0;
    for (let i = 0; i < items.length; i++) {
      if (items[i].collected) count++;
    }
    return count;
  }

  return {
    update,
    reset,
    getStates,
    getCollectedCount,
    total: items.length,
    dispose() {
      bodyGeom.dispose();
      trimGeom.dispose();
      handleGeom.dispose();
      leatherMat.dispose();
      brassMat.dispose();
      scene.remove(group);
    }
  };
}
