/**
 * Places 4 briefcase pickup beacon columns and 1 Marina Extraction Zone marker.
 * Exposes marker coordinates for RadarMinimap and updates shader animation time.
 */
import * as THREE from 'three';
import { BEACON } from '../core/Constants.js';
import { createBeaconMaterial } from '../shaders/beaconShader.js';

export function buildPickupBeacons(scene) {
  const group = new THREE.Group();
  group.name = 'PickupBeacons';

  const briefcaseGeom = new THREE.CylinderGeometry(
    BEACON.beamRadius,
    BEACON.beamRadius,
    BEACON.beamHeight,
    20,
    1,
    true
  );
  briefcaseGeom.translate(0, BEACON.beamHeight * 0.5, 0);

  const briefcaseMat = createBeaconMaterial(BEACON.briefcaseColor, 0.16);

  const briefcases = BEACON.briefcaseLocations.map((loc, idx) => {
    const mesh = new THREE.Mesh(briefcaseGeom, briefcaseMat);
    mesh.name = `BriefcaseBeacon${idx + 1}`;
    mesh.position.set(loc.x, 0, loc.z);
    mesh.renderOrder = 2;
    group.add(mesh);
    return { x: loc.x, z: loc.z, collected: false, mesh };
  });

  // Marina Extraction Zone: wider seafoam-teal column + ground ring.
  const extractGeom = new THREE.CylinderGeometry(
    BEACON.extractionRadius,
    BEACON.extractionRadius,
    BEACON.extractionHeight,
    28,
    1,
    true
  );
  extractGeom.translate(0, BEACON.extractionHeight * 0.5, 0);
  const extractMat = createBeaconMaterial(BEACON.extractionColor, 0.2);

  const extractBeam = new THREE.Mesh(extractGeom, extractMat);
  extractBeam.name = 'ExtractionBeacon';
  extractBeam.position.set(BEACON.extractionLocation.x, 0, BEACON.extractionLocation.z);
  extractBeam.renderOrder = 2;
  group.add(extractBeam);

  const ringGeom = new THREE.RingGeometry(
    BEACON.extractionRadius - 0.35,
    BEACON.extractionRadius + 0.15,
    32
  );
  ringGeom.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: BEACON.extractionColor,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const extractRing = new THREE.Mesh(ringGeom, ringMat);
  extractRing.name = 'ExtractionRing';
  extractRing.position.set(BEACON.extractionLocation.x, 0.04, BEACON.extractionLocation.z);
  group.add(extractRing);

  scene.add(group);

  return {
    group,
    update(dt) {
      briefcaseMat.uniforms.uTime.value += dt;
      extractMat.uniforms.uTime.value += dt;
    },
    sync(briefcaseStates) {
      if (!briefcaseStates) return;
      for (let i = 0; i < briefcases.length && i < briefcaseStates.length; i++) {
        const collected = Boolean(briefcaseStates[i].collected);
        briefcases[i].collected = collected;
        briefcases[i].mesh.visible = !collected;
      }
    },
    getMarkers() {
      return {
        briefcases: briefcases.map(({ x, z, collected }) => ({ x, z, collected })),
        extraction: { x: BEACON.extractionLocation.x, z: BEACON.extractionLocation.z },
        police: []
      };
    },
    dispose() {
      briefcaseGeom.dispose();
      briefcaseMat.dispose();
      extractGeom.dispose();
      extractMat.dispose();
      ringGeom.dispose();
      ringMat.dispose();
      scene.remove(group);
    }
  };
}
