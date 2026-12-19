/**
 * Assembles the playable 1986 Miami coastal city: ground, animated ocean, pickup beacons,
 * instanced coastal/urban decorations + neon billboards, and stepped Art Deco buildings
 * placed on non-open lots, exporting axis-aligned colliders and world bounds.
 */
import { BUILDING, LOTS, PALETTE, WORLD_BOUNDS, WORLD_SEED } from '../core/Constants.js';
import { mulberry32, randInt, randRange } from '../utils/Random.js';
import { createArtDecoBuilding, disposeBuildingMaterials } from './ArtDecoBuilding.js';
import { buildCityDecorations } from './CityDecorations.js';
import { buildGround } from './Ground.js';
import { buildOcean } from './Ocean.js';
import { buildPickupBeacons } from './PickupBeacons.js';

function isOpenLot(x, z) {
  return LOTS.openLots.some((lot) => lot.x === x && lot.z === z);
}

export function buildWorld(scene, renderer, sunDir = null) {
  const rng = mulberry32(WORLD_SEED ^ 0x574f52);
  const ground = buildGround(scene, renderer);
  const ocean = buildOcean(scene, sunDir);
  const beacons = buildPickupBeacons(scene);
  const decorations = buildCityDecorations(scene);

  const buildings = [];
  const colliders = [];

  const stuccoColors = Object.values(PALETTE.stucco);
  const assignedColors = new Map();

  for (let ix = 0; ix < LOTS.centersX.length; ix++) {
    const lotX = LOTS.centersX[ix];
    for (let iz = 0; iz < LOTS.centersZ.length; iz++) {
      const lotZ = LOTS.centersZ[iz];

      if (isOpenLot(lotX, lotZ)) {
        continue;
      }

      // Avoid repeating the same stucco color on adjacent lots.
      const forbidden = new Set();
      if (ix > 0 && assignedColors.has(`${ix - 1},${iz}`)) {
        forbidden.add(assignedColors.get(`${ix - 1},${iz}`));
      }
      if (iz > 0 && assignedColors.has(`${ix},${iz - 1}`)) {
        forbidden.add(assignedColors.get(`${ix},${iz - 1}`));
      }
      const candidates = stuccoColors.filter((c) => !forbidden.has(c));
      const color = candidates[randInt(rng, 0, candidates.length - 1)];
      assignedColors.set(`${ix},${iz}`, color);

      const isHotel = lotX === LOTS.hotelColumnX;
      const width = Math.round(randRange(rng, BUILDING.minFootprint, BUILDING.maxFootprint));
      const depth = Math.round(randRange(rng, BUILDING.minFootprint, BUILDING.maxFootprint));
      const floors = isHotel ? randInt(rng, 4, 5) : randInt(rng, 3, 4);

      const maxAllowX = Math.min(BUILDING.maxJitter, (LOTS.buildableSize - width) * 0.5);
      const maxAllowZ = Math.min(BUILDING.maxJitter, (LOTS.buildableSize - depth) * 0.5);
      const posX = lotX + randRange(rng, -maxAllowX, maxAllowX);
      const posZ = lotZ + randRange(rng, -maxAllowZ, maxAllowZ);

      const buildingSeed = (WORLD_SEED ^ (ix * 73856093) ^ (iz * 19349663)) >>> 0;
      const building = createArtDecoBuilding({
        width,
        depth,
        floors,
        color,
        isHotel,
        seed: buildingSeed,
        renderer
      });

      building.position.set(posX, 0, posZ);
      scene.add(building);
      buildings.push(building);

      // Export world-space AABB collider { x, z, hw, hd } for player and police collision.
      colliders.push({
        x: posX,
        z: posZ,
        hw: width * 0.5,
        hd: depth * 0.5
      });
    }
  }

  return {
    colliders,
    bounds: WORLD_BOUNDS,
    update(dt, envState) {
      ocean.update(dt, envState);
      beacons.update(dt);
      decorations.update(dt);
    },
    syncBeacons(briefcaseStates) {
      beacons.sync(briefcaseStates);
    },
    getMarkers() {
      return beacons.getMarkers();
    },
    dispose() {
      ground.dispose();
      ocean.dispose();
      beacons.dispose();
      decorations.dispose();
      for (const b of buildings) {
        if (b.userData.disposeGeometries) {
          b.userData.disposeGeometries();
        }
        scene.remove(b);
      }
      disposeBuildingMaterials();
    }
  };
}
