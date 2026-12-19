/**
 * Builds static ground geometry: distant sand plane, UV-tiled asphalt streets,
 * instanced lane dashes and median lines, merged lot sidewalks/plazas,
 * Ocean Drive median curb, and sloped coastal beach.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COAST, LOTS, PALETTE, STREETS, WORLD_BOUNDS } from '../core/Constants.js';
import { makeAsphalt, makeSand, makeSidewalk } from '../textures/ProceduralTextures.js';

function createTiledPlaneXZ(width, depth, tileSize, centerX, y, centerZ) {
  const geom = new THREE.PlaneGeometry(width, depth);
  geom.rotateX(-Math.PI / 2);

  const uv = geom.attributes.uv;
  const repX = width / tileSize;
  const repZ = depth / tileSize;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * repX, uv.getY(i) * repZ);
  }

  geom.translate(centerX, y, centerZ);
  return geom;
}

function createTiledBox(width, height, depth, tileSize, centerX, centerY, centerZ) {
  const geom = new THREE.BoxGeometry(width, height, depth);
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  const uv = geom.attributes.uv;

  // Map box face UVs in world meters so concrete expansion joints stay uniform across different strip sizes.
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    if (ny > 0.5) {
      uv.setXY(i, (x + width * 0.5) / tileSize, (z + depth * 0.5) / tileSize);
    } else if (nx > 0.5) {
      uv.setXY(i, (z + depth * 0.5) / tileSize, (y + height * 0.5) / tileSize);
    } else {
      uv.setXY(i, (x + width * 0.5) / tileSize, (y + height * 0.5) / tileSize);
    }
  }

  geom.translate(centerX, centerY, centerZ);
  return geom;
}

function isOpenLot(x, z) {
  return LOTS.openLots.some((lot) => lot.x === x && lot.z === z);
}

export function buildGround(scene, renderer) {
  const group = new THREE.Group();
  group.name = 'Ground';

  const geometries = [];
  const materials = [];

  // 1. Textures and shared ground materials.
  const sandTex = makeSand({ hex: PALETTE.sand, ripple: true }, renderer);
  const sandMat = new THREE.MeshStandardMaterial({
    map: sandTex.map,
    bumpMap: sandTex.bumpMap,
    bumpScale: 0.8,
    roughness: 0.9,
    metalness: 0
  });
  materials.push(sandMat);

  const outerGroundTex = makeSand({ hex: PALETTE.outerGround, ripple: false }, renderer);
  const outerGroundMat = new THREE.MeshStandardMaterial({
    map: outerGroundTex.map,
    bumpMap: outerGroundTex.bumpMap,
    bumpScale: 0.25,
    roughness: 0.95,
    metalness: 0
  });
  materials.push(outerGroundMat);

  const asphaltTex = makeAsphalt(renderer);
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.map,
    bumpMap: asphaltTex.bumpMap,
    bumpScale: 0.75,
    roughness: 0.84,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  materials.push(asphaltMat);

  const sidewalkTex = makeSidewalk(renderer);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex.map,
    bumpMap: sidewalkTex.bumpMap,
    bumpScale: 1.4,
    roughness: 0.9,
    metalness: 0
  });
  materials.push(sidewalkMat);

  // 2. Huge base sand plane shifted west of the beach edge so it never covers the lower ocean plane at y = -0.4.
  const baseWidth = COAST.basePlaneSize;
  const baseDepth = COAST.basePlaneSize;
  const baseCenterX = COAST.beachStartX - baseWidth * 0.5;
  const baseGeom = createTiledPlaneXZ(
    baseWidth,
    baseDepth,
    COAST.sandTileSize,
    baseCenterX,
    COAST.basePlaneY,
    0
  );
  geometries.push(baseGeom);
  const baseMesh = new THREE.Mesh(baseGeom, outerGroundMat);
  baseMesh.name = 'BaseSandPlane';
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // 3. Streets: merge N-S streets (continuous) + E-W segments (split between N-S streets) to prevent coplanar overlap.
  const streetParts = [];
  const nsLength = STREETS.nsSpanZ.max - STREETS.nsSpanZ.min;
  const nsCenterZ = (STREETS.nsSpanZ.min + STREETS.nsSpanZ.max) * 0.5;

  for (const cx of STREETS.nsCentersX) {
    streetParts.push(
      createTiledPlaneXZ(STREETS.nsWidth, nsLength, STREETS.asphaltTileSize, cx, STREETS.surfaceY, nsCenterZ)
    );
  }
  streetParts.push(
    createTiledPlaneXZ(
      STREETS.oceanDriveWidth,
      nsLength,
      STREETS.asphaltTileSize,
      STREETS.oceanDriveX,
      STREETS.surfaceY,
      nsCenterZ
    )
  );

  // Compute exact non-overlapping E-W segments between N-S street edges.
  const nsEdges = [
    ...STREETS.nsCentersX.map((cx) => ({ min: cx - STREETS.nsWidth * 0.5, max: cx + STREETS.nsWidth * 0.5 })),
    { min: STREETS.oceanDriveX - STREETS.oceanDriveWidth * 0.5, max: STREETS.oceanDriveX + STREETS.oceanDriveWidth * 0.5 }
  ].sort((a, b) => a.min - b.min);

  const ewSegmentsX = [];
  let cursorX = STREETS.ewSpanX.min;
  for (const edge of nsEdges) {
    if (edge.min > cursorX) {
      ewSegmentsX.push({ min: cursorX, max: edge.min });
    }
    cursorX = Math.max(cursorX, edge.max);
  }
  if (cursorX < STREETS.ewSpanX.max) {
    ewSegmentsX.push({ min: cursorX, max: STREETS.ewSpanX.max });
  }

  for (const cz of STREETS.ewCentersZ) {
    for (const seg of ewSegmentsX) {
      const segW = seg.max - seg.min;
      const segCenterX = (seg.min + seg.max) * 0.5;
      streetParts.push(
        createTiledPlaneXZ(segW, STREETS.ewWidth, STREETS.asphaltTileSize, segCenterX, STREETS.surfaceY, cz)
      );
    }
  }

  const mergedStreetsGeom = mergeGeometries(streetParts, false);
  for (const part of streetParts) part.dispose();
  geometries.push(mergedStreetsGeom);

  const streetsMesh = new THREE.Mesh(mergedStreetsGeom, asphaltMat);
  streetsMesh.name = 'Streets';
  streetsMesh.receiveShadow = true;
  group.add(streetsMesh);

  // 4. Lane markings: single InstancedMesh for dashes and Ocean Drive double yellow median lines.
  const markingSpecs = [];
  const dashLen = 3;
  const dashGap = 6;
  const dashPitch = dashLen + dashGap;
  const dashWidth = 0.15;
  const whiteColor = new THREE.Color(PALETTE.laneWhite);
  const yellowColor = new THREE.Color(PALETTE.laneYellow);

  // N-S street center dashes along each block between E-W streets.
  const sortedEw = [...STREETS.ewCentersZ].sort((a, b) => a - b);
  for (let i = 0; i < sortedEw.length - 1; i++) {
    const zStart = sortedEw[i] + STREETS.ewWidth * 0.5;
    const zEnd = sortedEw[i + 1] - STREETS.ewWidth * 0.5;
    for (let z = zStart + dashLen * 0.5 + 1.5; z + dashLen * 0.5 <= zEnd - 1.0; z += dashPitch) {
      for (const cx of STREETS.nsCentersX) {
        markingSpecs.push({ x: cx, z, sx: dashWidth, sz: dashLen, color: whiteColor });
      }
    }
  }

  // E-W street center dashes along each segment between N-S streets.
  for (const seg of ewSegmentsX) {
    for (let x = seg.min + dashLen * 0.5 + 1.5; x + dashLen * 0.5 <= seg.max - 1.0; x += dashPitch) {
      for (const cz of STREETS.ewCentersZ) {
        markingSpecs.push({ x, z: cz, sx: dashLen, sz: dashWidth, color: whiteColor });
      }
    }
  }

  // Ocean Drive 4-lane dashed dividers (two lanes on each side of the 4 m median).
  const medianHalf = STREETS.oceanDriveMedianWidth * 0.5;
  const westLaneDividerX = STREETS.oceanDriveX - medianHalf - (STREETS.oceanDriveWidth * 0.5 - medianHalf) * 0.5;
  const eastLaneDividerX = STREETS.oceanDriveX + medianHalf + (STREETS.oceanDriveWidth * 0.5 - medianHalf) * 0.5;
  for (let z = STREETS.nsSpanZ.min + 2; z + dashLen * 0.5 <= STREETS.nsSpanZ.max - 2; z += dashPitch) {
    markingSpecs.push({ x: westLaneDividerX, z, sx: dashWidth, sz: dashLen, color: whiteColor });
    markingSpecs.push({ x: eastLaneDividerX, z, sx: dashWidth, sz: dashLen, color: whiteColor });
  }

  // Solid double cream-yellow lines flanking each side of the Ocean Drive median.
  const lineOffsets = [
    STREETS.oceanDriveX - medianHalf - 0.25,
    STREETS.oceanDriveX - medianHalf - 0.55,
    STREETS.oceanDriveX + medianHalf + 0.25,
    STREETS.oceanDriveX + medianHalf + 0.55
  ];
  for (const lx of lineOffsets) {
    markingSpecs.push({ x: lx, z: nsCenterZ, sx: dashWidth, sz: nsLength, color: yellowColor });
  }

  // Zebra crosswalks & stop bars at every intersection (gives authentic coastal boulevard readability).
  const cwStripeW = 0.55;
  const cwStripeLen = 2.4;
  const cwGap = 1.25;
  const crosswalkColor = new THREE.Color(0xf4efe4);
  const allNsCross = [
    ...STREETS.nsCentersX.map((x) => ({ x, w: STREETS.nsWidth })),
    { x: STREETS.oceanDriveX, w: STREETS.oceanDriveWidth }
  ];

  for (const cz of STREETS.ewCentersZ) {
    for (const ns of allNsCross) {
      const halfNs = ns.w * 0.5;
      const halfEw = STREETS.ewWidth * 0.5;

      // Crosswalk bars across the N-S avenue on the north/south sides of intersection (skip edges beyond map).
      for (const szSign of [-1, 1]) {
        const zBar = cz + szSign * (halfEw + 1.5);
        if (zBar < STREETS.nsSpanZ.min + 1 || zBar > STREETS.nsSpanZ.max - 1) continue;
        for (let xOff = -halfNs + 1.4; xOff <= halfNs - 1.4; xOff += cwGap) {
          // Leave Ocean Drive raised concrete median clean.
          if (ns.x === STREETS.oceanDriveX && Math.abs(xOff) < medianHalf + 0.4) continue;
          markingSpecs.push({ x: ns.x + xOff, z: zBar, sx: cwStripeW, sz: cwStripeLen, color: crosswalkColor });
        }
      }

      // Crosswalk bars across the E-W street on west/east sides of intersection.
      for (const sxSign of [-1, 1]) {
        const xBar = ns.x + sxSign * (halfNs + 1.5);
        if (xBar < STREETS.ewSpanX.min + 1 || xBar > STREETS.ewSpanX.max - 1) continue;
        for (let zOff = -halfEw + 1.4; zOff <= halfEw - 1.4; zOff += cwGap) {
          markingSpecs.push({ x: xBar, z: cz + zOff, sx: cwStripeLen, sz: cwStripeW, color: crosswalkColor });
        }
      }
    }
  }

  const unitMarkingGeom = new THREE.PlaneGeometry(1, 1);
  unitMarkingGeom.rotateX(-Math.PI / 2);
  geometries.push(unitMarkingGeom);

  const markingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  materials.push(markingMat);

  const markingsMesh = new THREE.InstancedMesh(unitMarkingGeom, markingMat, markingSpecs.length);
  markingsMesh.name = 'LaneMarkings';
  markingsMesh.receiveShadow = true;
  markingsMesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < markingSpecs.length; i++) {
    const spec = markingSpecs[i];
    dummy.position.set(spec.x, STREETS.markingY, spec.z);
    dummy.scale.set(spec.sx, 1, spec.sz);
    dummy.updateMatrix();
    markingsMesh.setMatrixAt(i, dummy.matrix);
    markingsMesh.setColorAt(i, spec.color);
  }
  markingsMesh.instanceMatrix.needsUpdate = true;
  if (markingsMesh.instanceColor) markingsMesh.instanceColor.needsUpdate = true;
  group.add(markingsMesh);

  // 5. Sidewalk borders, lot ground pads/plazas, Ocean Drive coastal promenade, and median strip.
  const sidewalkParts = [];
  const halfLot = LOTS.size * 0.5;
  const bw = LOTS.sidewalkBorderWidth;
  const sh = LOTS.sidewalkHeight;
  const innerSize = LOTS.buildableSize;

  for (const lx of LOTS.centersX) {
    for (const lz of LOTS.centersZ) {
      // Four raised curb/sidewalk border strips around the 42 x 42 m interior.
      sidewalkParts.push(createTiledBox(LOTS.size, sh, bw, LOTS.sidewalkTileSize, lx, sh * 0.5, lz - halfLot + bw * 0.5));
      sidewalkParts.push(createTiledBox(LOTS.size, sh, bw, LOTS.sidewalkTileSize, lx, sh * 0.5, lz + halfLot - bw * 0.5));
      sidewalkParts.push(createTiledBox(bw, sh, innerSize, LOTS.sidewalkTileSize, lx - halfLot + bw * 0.5, sh * 0.5, lz));
      sidewalkParts.push(createTiledBox(bw, sh, innerSize, LOTS.sidewalkTileSize, lx + halfLot - bw * 0.5, sh * 0.5, lz));

      // Flat paved interior pad at street level (y = 0.01 top) for open plazas and building surrounds.
      const padH = 0.06;
      const padTopY = isOpenLot(lx, lz) ? STREETS.surfaceY : STREETS.surfaceY;
      sidewalkParts.push(
        createTiledBox(innerSize, padH, innerSize, LOTS.sidewalkTileSize, lx, padTopY - padH * 0.5, lz)
      );
    }
  }

  // Apron sidewalks bridging hotel lots (east edge x=83) to Ocean Drive west curb (x=88) between E-W streets.
  for (const lz of LOTS.centersZ) {
    sidewalkParts.push(createTiledBox(5, sh, LOTS.size, LOTS.sidewalkTileSize, 85.5, sh * 0.5, lz));
  }

  // Continuous Ocean Drive east beachfront promenade (x = 112 to 116).
  sidewalkParts.push(createTiledBox(4, sh, nsLength, LOTS.sidewalkTileSize, 114, sh * 0.5, nsCenterZ));

  const mergedSidewalkGeom = mergeGeometries(sidewalkParts, false);
  for (const part of sidewalkParts) part.dispose();
  geometries.push(mergedSidewalkGeom);

  const sidewalksMesh = new THREE.Mesh(mergedSidewalkGeom, sidewalkMat);
  sidewalksMesh.name = 'Sidewalks';
  sidewalksMesh.castShadow = true;
  sidewalksMesh.receiveShadow = true;
  group.add(sidewalksMesh);

  // Ocean Drive raised concrete median strip (4 m wide, full length).
  const medianGeom = createTiledBox(
    STREETS.oceanDriveMedianWidth,
    sh,
    nsLength,
    LOTS.sidewalkTileSize,
    STREETS.oceanDriveX,
    sh * 0.5,
    nsCenterZ
  );
  geometries.push(medianGeom);
  const medianMesh = new THREE.Mesh(medianGeom, sidewalkMat);
  medianMesh.name = 'OceanDriveMedian';
  medianMesh.castShadow = true;
  medianMesh.receiveShadow = true;
  group.add(medianMesh);

  // 6. Sloped beach from x = 116 (y = 0) down to shoreline x = 150 (y = -0.4), matching outer plane Z span.
  const beachWidth = COAST.shorelineX - COAST.beachStartX;
  const beachDepth = COAST.basePlaneSize;
  const beachCenterX = (COAST.beachStartX + COAST.shorelineX) * 0.5;
  const beachGeom = new THREE.PlaneGeometry(beachWidth, beachDepth, 32, 1);
  beachGeom.rotateX(-Math.PI / 2);

  const pos = beachGeom.attributes.position;
  const uv = beachGeom.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const localX = pos.getX(i);
    // Normalize across [0, 1] from west edge (x = 116) to shoreline (x = 150).
    const t = (localX + beachWidth * 0.5) / beachWidth;
    const y = THREE.MathUtils.lerp(0, COAST.waterY, t);
    pos.setY(i, y);
    uv.setXY(i, (uv.getX(i) * beachWidth) / COAST.sandTileSize, (uv.getY(i) * beachDepth) / COAST.sandTileSize);
  }
  beachGeom.translate(beachCenterX, 0, 0);
  beachGeom.computeVertexNormals();
  geometries.push(beachGeom);

  const beachMesh = new THREE.Mesh(beachGeom, sandMat);
  beachMesh.name = 'Beach';
  beachMesh.receiveShadow = true;
  group.add(beachMesh);

  scene.add(group);

  return {
    group,
    bounds: WORLD_BOUNDS,
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    }
  };
}
