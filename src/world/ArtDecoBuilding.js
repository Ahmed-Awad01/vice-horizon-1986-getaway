/**
 * Generates stepped Art Deco coastal buildings with UV-scaled procedural facades,
 * vertical pilasters/fins, teal trim bands, parapet caps, and hotel signage/canopies.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BUILDING, PALETTE } from '../core/Constants.js';
import { makeFacade, makeStucco } from '../textures/ProceduralTextures.js';
import { mulberry32, randInt, randRange } from '../utils/Random.js';

const materialCache = new Map();
const HOTEL_NAMES = ['SUNSET', 'PALM', 'OCEAN', 'CORAL', 'VICE', 'MARINA'];
const sharedAssets = {
  initialized: false,
  roofMat: null,
  trimMat: null,
  chromeMat: null,
  acMat: null,
  awningPinkMat: null,
  awningTealMat: null,
  signCoralMat: null,
  signWhiteMat: null,
  neonPinkMat: null,
  neonCyanMat: null,
  neonAmberMat: null,
  hotelSignTextures: [],
  hotelSignMats: []
};

function makeVerticalHotelSignTexture(name, accentHex, bgHex = '#222a36') {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 512);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 108, 492);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2ece2';
  ctx.font = 'bold 52px Arial, sans-serif';
  const chars = name.split('');
  const step = 420 / Math.max(chars.length, 1);
  chars.forEach((ch, i) => {
    ctx.fillText(ch, 64, 58 + i * step);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function ensureSharedMaterials() {
  if (sharedAssets.initialized) return;

  sharedAssets.roofMat = new THREE.MeshStandardMaterial({
    color: PALETTE.roofCap,
    roughness: 0.65,
    metalness: 0
  });

  sharedAssets.trimMat = new THREE.MeshStandardMaterial({
    color: PALETTE.trimTeal,
    roughness: 0.55,
    metalness: 0.08
  });

  sharedAssets.chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe0e5e9,
    metalness: 0.92,
    roughness: 0.24
  });

  sharedAssets.acMat = new THREE.MeshStandardMaterial({
    color: 0x8e9296,
    roughness: 0.68,
    metalness: 0.35
  });

  sharedAssets.awningPinkMat = new THREE.MeshStandardMaterial({
    color: 0xd9687a,
    roughness: 0.72,
    metalness: 0.0
  });

  sharedAssets.awningTealMat = new THREE.MeshStandardMaterial({
    color: 0x268287,
    roughness: 0.72,
    metalness: 0.0
  });

  sharedAssets.signCoralMat = new THREE.MeshStandardMaterial({
    color: PALETTE.stucco.coral,
    roughness: 0.55,
    metalness: 0.05
  });

  sharedAssets.signWhiteMat = new THREE.MeshStandardMaterial({
    color: PALETTE.stucco.fadedWhite,
    roughness: 0.55,
    metalness: 0.05
  });

  // Refined matte-satin Art Deco trim accents (no harsh neon bloom).
  sharedAssets.neonPinkMat = new THREE.MeshStandardMaterial({
    color: 0xb86e7d,
    emissive: 0x5c2e38,
    emissiveIntensity: 0.08,
    roughness: 0.45,
    metalness: 0.12
  });

  sharedAssets.neonCyanMat = new THREE.MeshStandardMaterial({
    color: 0x4f918f,
    emissive: 0x224a48,
    emissiveIntensity: 0.08,
    roughness: 0.45,
    metalness: 0.12
  });

  sharedAssets.neonAmberMat = new THREE.MeshStandardMaterial({
    color: 0xc99c66,
    emissive: 0x5c4222,
    emissiveIntensity: 0.08,
    roughness: 0.45,
    metalness: 0.12
  });

  const signAccents = ['#c47582', '#5aa09c', '#cfa165'];
  HOTEL_NAMES.forEach((name, idx) => {
    const tex = makeVerticalHotelSignTexture(name, signAccents[idx % signAccents.length]);
    sharedAssets.hotelSignTextures.push(tex);
    sharedAssets.hotelSignMats.push(new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.14,
      roughness: 0.58,
      metalness: 0.06
    }));
  });

  sharedAssets.initialized = true;
}

function getColorMaterials(hex, renderer) {
  if (materialCache.has(hex)) {
    return materialCache.get(hex);
  }

  const facadeTex = makeFacade(hex, renderer);
  const facadeMat = new THREE.MeshStandardMaterial({
    map: facadeTex.map,
    roughnessMap: facadeTex.roughnessMap,
    bumpMap: facadeTex.bumpMap,
    bumpScale: 1.4,
    roughness: 1.0,
    metalness: 0
  });

  const stuccoTex = makeStucco(hex, renderer);
  const stuccoMat = new THREE.MeshStandardMaterial({
    map: stuccoTex.map,
    bumpMap: stuccoTex.bumpMap,
    bumpScale: 1.5,
    roughness: 0.9,
    metalness: 0
  });

  const entry = { facadeMat, stuccoMat };
  materialCache.set(hex, entry);
  return entry;
}

/**
 * Scales BoxGeometry UVs per side face so facade tiles remain fixed at 12 m x 6.4 m in world units.
 * BoxGeometry face order: +x, -x, +y, -y, +z, -z.
 */
function createTierBoxGeometry(width, height, depth) {
  const geom = new THREE.BoxGeometry(width, height, depth);
  const norm = geom.attributes.normal;
  const uv = geom.attributes.uv;

  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const nz = Math.abs(norm.getZ(i));
    const u = uv.getX(i);
    const v = uv.getY(i);

    if (nx > 0.5) {
      uv.setXY(i, u * (depth / BUILDING.facadeTileWidth), v * (height / BUILDING.facadeTileHeight));
    } else if (nz > 0.5) {
      uv.setXY(i, u * (width / BUILDING.facadeTileWidth), v * (height / BUILDING.facadeTileHeight));
    }
  }

  // Pack side faces (+x, -x, +z, -z) into one draw group and cap faces (+y, -y) into another,
  // preserving compatibility with the 6-element BoxGeometry material array while cutting draw calls from 6 to 2.
  const index = geom.getIndex();
  if (index) {
    const src = index.array;
    const reordered = new src.constructor(src.length);
    // Side faces: groups 0, 1 (+x, -x: indices 0..11) and 4, 5 (+z, -z: indices 24..35)
    reordered.set(src.subarray(0, 12), 0);
    reordered.set(src.subarray(24, 36), 12);
    // Top/bottom faces: groups 2, 3 (+y, -y: indices 12..23)
    reordered.set(src.subarray(12, 24), 24);
    geom.setIndex(new THREE.BufferAttribute(reordered, 1));
    geom.clearGroups();
    geom.addGroup(0, 24, 0);
    geom.addGroup(24, 12, 2);
  }

  return geom;
}

export function createArtDecoBuilding({ width, depth, floors, color, isHotel, seed, renderer }) {
  ensureSharedMaterials();
  const { facadeMat, stuccoMat } = getColorMaterials(color, renderer);
  const rng = mulberry32(seed);

  const group = new THREE.Group();
  group.name = isHotel ? 'ArtDecoHotel' : 'ArtDecoBuilding';

  const tierMaterials = [
    facadeMat,
    facadeMat,
    sharedAssets.roofMat,
    sharedAssets.roofMat,
    facadeMat,
    facadeMat
  ];

  const createdGeometries = [];
  const registerMesh = (geom, mat, x, y, z, name) => {
    createdGeometries.push(geom);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (name) mesh.name = name;
    group.add(mesh);
    return mesh;
  };

  // Base tier: origin is at footprint center y = 0, so tier meshes build upward.
  const baseHeight = floors * BUILDING.floorHeight;
  registerMesh(
    createTierBoxGeometry(width, baseHeight, depth),
    tierMaterials,
    0,
    baseHeight * 0.5,
    0,
    'BaseTier'
  );

  // Teal trim band wrapping the top of the base tier.
  const trimHeight = 0.45;
  registerMesh(
    new THREE.BoxGeometry(width + 0.4, trimHeight, depth + 0.4),
    sharedAssets.trimMat,
    0,
    baseHeight - trimHeight * 0.5 + 0.05,
    0,
    'BaseTrimBand'
  );

  // 1 or 2 setback tiers (each 78-88% footprint, 55-75% height aligned to floor multiples).
  const setbackCount = isHotel ? 2 : (floors >= 4 ? 1 : (rng() > 0.45 ? 2 : 1));
  let curY = baseHeight;
  let curW = width;
  let curD = depth;
  let curFloors = floors;

  for (let t = 0; t < setbackCount; t++) {
    const scaleW = randRange(rng, 0.78, 0.88);
    const scaleD = randRange(rng, 0.78, 0.88);
    curW *= scaleW;
    curD *= scaleD;

    const targetRatio = randRange(rng, 0.58, 0.74);
    const minTierFloors = isHotel ? (t === 0 ? 3 : 2) : 1;
    curFloors = Math.max(minTierFloors, Math.round(curFloors * targetRatio));
    const tierH = curFloors * BUILDING.floorHeight;

    registerMesh(
      createTierBoxGeometry(curW, tierH, curD),
      tierMaterials,
      0,
      curY + tierH * 0.5,
      0,
      `SetbackTier${t + 1}`
    );

    curY += tierH;
  }

  // Parapet roof cap slightly wider than the top tier.
  const parapetH = BUILDING.parapetHeight;
  registerMesh(
    new THREE.BoxGeometry(curW + 0.6, parapetH, curD + 0.6),
    sharedAssets.roofMat,
    0,
    curY + parapetH * 0.5,
    0,
    'ParapetCap'
  );

  // Vertical Art Deco fins on the front face (+X for Ocean Drive hotels, alternating street faces otherwise).
  const finCount = randInt(rng, 2, 4);
  const frontAxisX = isHotel || rng() > 0.5;
  const frontSign = isHotel ? 1 : (rng() > 0.5 ? 1 : -1);
  const faceSpan = frontAxisX ? depth : width;
  const finWidth = 0.4;
  const finDepth = 0.55;
  const finParts = [];

  for (let f = 0; f < finCount; f++) {
    const frac = (f + 1) / (finCount + 1) - 0.5;
    const offset = frac * (faceSpan * 0.72);
    if (frontAxisX) {
      const fg = new THREE.BoxGeometry(finDepth, baseHeight + 0.6, finWidth);
      fg.translate(
        frontSign * (width * 0.5 + finDepth * 0.45),
        (baseHeight + 0.6) * 0.5,
        offset
      );
      finParts.push(fg);
    } else {
      const fg = new THREE.BoxGeometry(finWidth, baseHeight + 0.6, finDepth);
      fg.translate(
        offset,
        (baseHeight + 0.6) * 0.5,
        frontSign * (depth * 0.5 + finDepth * 0.45)
      );
      finParts.push(fg);
    }
  }

  const mergedFins = mergeGeometries(finParts, false);
  for (const fg of finParts) fg.dispose();
  registerMesh(mergedFins, stuccoMat, 0, 0, 0, 'ArtDecoFins');

  // Subtle Art Deco trim accent band around the base tier.
  const neonPool = [sharedAssets.neonPinkMat, sharedAssets.neonCyanMat, sharedAssets.neonAmberMat];
  const neonMat = neonPool[randInt(rng, 0, neonPool.length - 1)];
  const neonBandParts = [];
  const ny = baseHeight + 0.08;
  const nw = width + 0.54;
  const nd = depth + 0.54;
  const nt = 0.16;
  const nb1 = new THREE.BoxGeometry(nw, nt, nt); nb1.translate(0, ny, -nd * 0.5);
  const nb2 = new THREE.BoxGeometry(nw, nt, nt); nb2.translate(0, ny, nd * 0.5);
  const nb3 = new THREE.BoxGeometry(nt, nt, nd); nb3.translate(-nw * 0.5, ny, 0);
  const nb4 = new THREE.BoxGeometry(nt, nt, nd); nb4.translate(nw * 0.5, ny, 0);
  neonBandParts.push(nb1, nb2, nb3, nb4);
  const mergedNeon = mergeGeometries(neonBandParts, false);
  neonBandParts.forEach((p) => p.dispose());
  const neonMesh = new THREE.Mesh(mergedNeon, neonMat);
  createdGeometries.push(mergedNeon);
  group.add(neonMesh);

  // Rooftop mechanical equipment (AC chiller boxes + vent housing + optional antenna mast)
  const roofParts = [];
  const acCount = randInt(rng, 2, 4);
  const roofTopY = curY + parapetH;
  for (let a = 0; a < acCount; a++) {
    const aw = randRange(rng, 1.4, 2.8);
    const ah = randRange(rng, 0.85, 1.45);
    const ad = randRange(rng, 1.4, 2.6);
    const ac = new THREE.BoxGeometry(aw, ah, ad);
    ac.translate(
      randRange(rng, -curW * 0.3, curW * 0.3),
      roofTopY + ah * 0.5,
      randRange(rng, -curD * 0.3, curD * 0.3)
    );
    roofParts.push(ac);
  }
  if (rng() > 0.35) {
    const mast = new THREE.CylinderGeometry(0.06, 0.11, 5.2, 6);
    mast.translate(randRange(rng, -curW * 0.25, curW * 0.25), roofTopY + 2.6, randRange(rng, -curD * 0.25, curD * 0.25));
    roofParts.push(mast);
  }
  const mergedRoof = mergeGeometries(roofParts, false);
  roofParts.forEach((p) => p.dispose());
  registerMesh(mergedRoof, sharedAssets.acMat, 0, 0, 0, 'RoofEquipment');

  // Ground-floor storefront awnings along side faces for street-level richness
  const awningMat = rng() > 0.5 ? sharedAssets.awningPinkMat : sharedAssets.awningTealMat;
  if (isHotel) {
    const canopyW = 2.6;
    const canopyD = 9.0;
    const canopyH = 0.38;
    const canopyY = 3.5;
    registerMesh(
      new THREE.BoxGeometry(canopyW, canopyH, canopyD),
      sharedAssets.trimMat,
      width * 0.5 + canopyW * 0.5 - 0.05,
      canopyY,
      0,
      'HotelCanopy'
    );
    registerMesh(
      new THREE.BoxGeometry(0.16, 0.16, canopyD + 0.16),
      sharedAssets.chromeMat,
      width * 0.5 + canopyW,
      canopyY,
      0,
      'CanopyChromeStrip'
    );
    // Subtle warm entrance trim strip along hotel canopy
    const canopyNeon = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.10, canopyD - 0.4),
      neonMat
    );
    createdGeometries.push(canopyNeon.geometry);
    canopyNeon.position.set(width * 0.5 + canopyW - 0.12, canopyY - 0.18, 0);
    group.add(canopyNeon);

    // Classic vertical Miami hotel blade sign protruding over Ocean Drive side
    const signIdx = Math.abs(Math.floor(seed)) % sharedAssets.hotelSignMats.length;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 7.6, 0.28),
      sharedAssets.hotelSignMats[signIdx]
    );
    createdGeometries.push(blade.geometry);
    blade.position.set(width * 0.5 + 1.1, baseHeight * 0.65, -depth * 0.28);
    blade.castShadow = true;
    group.add(blade);
  } else {
    // Non-hotel buildings get smaller pastel street awnings over storefront windows
    const awningParts = [];
    for (let i = -1; i <= 1; i++) {
      const ag = new THREE.BoxGeometry(1.4, 0.18, 4.4);
      ag.rotateZ(-0.22);
      ag.translate(
        (frontSign) * (width * 0.5 + 0.62),
        3.25,
        i * (depth * 0.27)
      );
      awningParts.push(ag);
    }
    const mergedAwnings = mergeGeometries(awningParts, false);
    awningParts.forEach((p) => p.dispose());
    const awnMesh = new THREE.Mesh(mergedAwnings, awningMat);
    createdGeometries.push(mergedAwnings);
    awnMesh.castShadow = true;
    group.add(awnMesh);
  }

  group.userData.disposeGeometries = () => {
    for (const g of createdGeometries) g.dispose();
  };

  return group;
}

export function disposeBuildingMaterials() {
  for (const { facadeMat, stuccoMat } of materialCache.values()) {
    facadeMat.dispose();
    stuccoMat.dispose();
  }
  materialCache.clear();

  if (sharedAssets.initialized) {
    sharedAssets.roofMat.dispose();
    sharedAssets.trimMat.dispose();
    sharedAssets.chromeMat.dispose();
    sharedAssets.acMat.dispose();
    sharedAssets.awningPinkMat.dispose();
    sharedAssets.awningTealMat.dispose();
    sharedAssets.signCoralMat.dispose();
    sharedAssets.signWhiteMat.dispose();
    sharedAssets.neonPinkMat.dispose();
    sharedAssets.neonCyanMat.dispose();
    sharedAssets.neonAmberMat.dispose();
    sharedAssets.hotelSignMats.forEach((m) => m.dispose());
    sharedAssets.hotelSignTextures.forEach((t) => t.dispose());
    sharedAssets.hotelSignMats = [];
    sharedAssets.hotelSignTextures = [];
    sharedAssets.initialized = false;
  }
}
