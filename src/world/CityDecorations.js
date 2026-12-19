/**
 * Instanced 1986 Miami coastal city decorations, animated neon billboards ("DR HATABA IN TOP"),
 * Marina Extraction landmark arch ("DR HATABA") with bobbing getaway speedboat,
 * varied palm trees, tropical planters, street lamps with warm glow pools, bus stops,
 * benches, trash cans, parking meters, fire hydrants, traffic signs, barriers,
 * beach umbrellas/chairs, lifeguard towers, and boardwalk fence.
 *
 * Uses shared geometries, shared materials, and InstancedMesh wherever possible
 * to keep draw calls low while delivering a rich, varied coastal city.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BEACON, COAST, LOTS, STREETS, WORLD_SEED } from '../core/Constants.js';
import { mulberry32, randRange } from '../utils/Random.js';

function createCurvedPalmGeometries(height = 7.4, bend = 0.85, frondCount = 9, frondLen = 3.2) {
  const trunkParts = [];
  const segs = 6;
  let topX = 0;
  let topY = 0;

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const rBot = THREE.MathUtils.lerp(0.32, 0.14, t0);
    const rTop = THREE.MathUtils.lerp(0.32, 0.14, t1);
    const segH = height / segs;
    const sg = new THREE.CylinderGeometry(rTop, rBot, segH * 1.08, 7);
    const curve0 = bend * t0 * t0;
    const curve1 = bend * t1 * t1;
    const mx = (curve0 + curve1) * 0.5;
    const tilt = Math.atan2(curve1 - curve0, segH);
    sg.rotateZ(-tilt);
    sg.translate(mx, (t0 + t1) * 0.5 * height, 0);
    trunkParts.push(sg);
    topX = curve1;
    topY = height;
  }

  const trunkGeom = mergeGeometries(trunkParts, false);
  trunkParts.forEach((p) => p.dispose());

  // Arching fronds radiating around the crown
  const frondParts = [];
  for (let i = 0; i < frondCount; i++) {
    const angle = (i / frondCount) * Math.PI * 2 + (i % 2) * 0.18;
    const droop = 0.52 + (i % 3) * 0.16;
    const fg1 = new THREE.ConeGeometry(0.46, frondLen * 0.62, 4);
    fg1.scale(1.0, 1.0, 0.24);
    fg1.rotateZ(-Math.PI * 0.36);
    fg1.translate(frondLen * 0.28, 0.24, 0);

    const fg2 = new THREE.ConeGeometry(0.34, frondLen * 0.56, 4);
    fg2.scale(1.0, 1.0, 0.2);
    fg2.rotateZ(-Math.PI * (0.58 + droop * 0.22));
    fg2.translate(frondLen * 0.72, -0.18 - droop * 0.15, 0);

    const mergedSingle = mergeGeometries([fg1, fg2], false);
    fg1.dispose(); fg2.dispose();
    mergedSingle.rotateY(angle);
    mergedSingle.translate(topX, topY - 0.1, 0);
    frondParts.push(mergedSingle);
  }
  const crownGeom = mergeGeometries(frondParts, false);
  frondParts.forEach((p) => p.dispose());

  return { trunkGeom, crownGeom };
}

function makeNeonBillboardTexture(title, subtitle, primary = '#c46e80', secondary = '#4e9694') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Clean vintage coastal slate backdrop (no harsh purple/pink neon wash)
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#202b38');
  bg.addColorStop(0.65, '#2b3947');
  bg.addColorStop(1, '#34404a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Crisp subtle horizontal horizon bands along lower third
  ctx.save();
  ctx.strokeStyle = secondary;
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 2;
  const horizonY = 360;
  for (let y = horizonY; y <= 512; y += 30) {
    ctx.beginPath(); ctx.moveTo(42, y); ctx.lineTo(982, y); ctx.stroke();
  }
  ctx.restore();

  // Outer painted accent frame + crisp inner hairline border (no glow/shadowBlur)
  ctx.strokeStyle = primary;
  ctx.lineWidth = 12;
  ctx.strokeRect(20, 20, 984, 472);

  ctx.strokeStyle = secondary;
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, 940, 428);

  // Sharp, legible vintage billboard headline
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f4efe6';
  const fontSize = title.length > 14 ? 92 : 114;
  ctx.font = `900 ${fontSize}px Impact, "Arial Black", sans-serif`;
  ctx.fillText(title, 512, 218, 890);

  // Clean subhead
  ctx.fillStyle = '#d7e6e4';
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.fillText(subtitle, 512, 336, 880);

  // Decorative accent rule
  ctx.fillStyle = primary;
  ctx.fillRect(140, 392, 744, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeTrafficSignTexture(label, bgHex, fgHex, borderHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 18;
  ctx.strokeRect(12, 12, 232, 232);
  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = label.length > 5 ? 'bold 54px Arial, sans-serif' : 'bold 76px Arial, sans-serif';
  ctx.fillText(label, 128, 132, 210);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildInstancedSet(group, geom, mat, matrices, colors = null, castShadow = true, receiveShadow = false, name = '') {
  if (!matrices.length) return null;
  const im = new THREE.InstancedMesh(geom, mat, matrices.length);
  im.castShadow = castShadow;
  im.receiveShadow = receiveShadow;
  if (name) im.name = name;
  for (let i = 0; i < matrices.length; i++) {
    im.setMatrixAt(i, matrices[i]);
    if (colors && colors[i]) im.setColorAt(i, colors[i]);
  }
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  group.add(im);
  return im;
}

export function buildCityDecorations(scene) {
  const rng = mulberry32(WORLD_SEED ^ 0x1986cafe);
  const group = new THREE.Group();
  group.name = 'CityDecorations';

  const geometries = [];
  const materials = [];
  const textures = [];

  const trackG = (g) => { geometries.push(g); return g; };
  const trackM = (m) => { materials.push(m); return m; };
  const trackT = (t) => { textures.push(t); return t; };

  const dummy = new THREE.Object3D();

  // --- Shared Materials ---
  const trunkMat = trackM(new THREE.MeshStandardMaterial({ color: 0x7b5a3c, roughness: 0.94 }));
  const leafMat = trackM(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, side: THREE.DoubleSide }));
  const bushMat = trackM(new THREE.MeshStandardMaterial({ color: 0x2c6e49, roughness: 0.88 }));
  const poleMat = trackM(new THREE.MeshStandardMaterial({ color: 0x303c45, metalness: 0.6, roughness: 0.45 }));
  const bulbMat = trackM(new THREE.MeshStandardMaterial({ color: 0xf5ecd8, emissive: 0xe8cfa0, emissiveIntensity: 0.42, roughness: 0.35 }));
  const woodMat = trackM(new THREE.MeshStandardMaterial({ color: 0x8f6244, roughness: 0.86 }));
  const pastelPinkMat = trackM(new THREE.MeshStandardMaterial({ color: 0xd992a3, roughness: 0.78 }));
  const pastelTealMat = trackM(new THREE.MeshStandardMaterial({ color: 0x4b9491, roughness: 0.75 }));
  const whiteMat = trackM(new THREE.MeshStandardMaterial({ color: 0xf0ebe2, roughness: 0.68 }));
  const hydrantMat = trackM(new THREE.MeshStandardMaterial({ color: 0xc9423a, roughness: 0.5, metalness: 0.2 }));
  const chromeMat = trackM(new THREE.MeshStandardMaterial({ color: 0xdce4ea, metalness: 0.8, roughness: 0.28 }));
  const glassMat = trackM(new THREE.MeshStandardMaterial({ color: 0x7ec9d4, transparent: true, opacity: 0.45, roughness: 0.1 }));
  const barrierMat = trackM(new THREE.MeshStandardMaterial({ color: 0xd97045, roughness: 0.62 }));

  // --- 1. Three Distinct Palm Tree Variations (Instanced!) ---
  const palmTypes = [
    { ...createCurvedPalmGeometries(8.0, 0.9, 9, 3.3), matrices: [], colors: [] },   // Tall Queen Palm
    { ...createCurvedPalmGeometries(6.0, 1.35, 8, 2.9), matrices: [], colors: [] },  // Leaning Coconut Palm
    { ...createCurvedPalmGeometries(5.4, 0.25, 10, 2.5), matrices: [], colors: [] }  // Stocky Fan Palm
  ];
  palmTypes.forEach((p) => { trackG(p.trunkGeom); trackG(p.crownGeom); });
  const leafColors = [0x2a7a53, 0x348c5c, 0x226846, 0x3b844e];

  const pushPalm = (x, z, typeIdx, scaleMin = 0.85, scaleMax = 1.18) => {
    const t = palmTypes[typeIdx % palmTypes.length];
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, randRange(rng, 0, Math.PI * 2), 0);
    dummy.scale.setScalar(randRange(rng, scaleMin, scaleMax));
    dummy.updateMatrix();
    t.matrices.push(dummy.matrix.clone());
    t.colors.push(new THREE.Color(leafColors[Math.floor(rng() * leafColors.length)]));
  };

  // Ocean Drive center median palms (safe inside 4m median)
  for (let z = -112; z <= 112; z += 18) {
    if (STREETS.ewCentersZ.some((cz) => Math.abs(cz - z) < 10)) continue;
    pushPalm(STREETS.oceanDriveX, z, 0, 0.95, 1.2);
  }
  // Beachfront promenade & sandy edge palms
  for (let z = -118; z <= 118; z += 14) {
    pushPalm(119.5 + randRange(rng, -0.8, 1.2), z + randRange(rng, -2, 2), z % 28 === 0 ? 1 : 0, 0.9, 1.22);
    if (z % 28 === 0) {
      pushPalm(142 + randRange(rng, -3, 2), z + randRange(rng, -4, 4), 1, 0.92, 1.15);
    }
  }
  // Sidewalk boulevard palms on interior avenues (placed cleanly on outer sidewalk corners)
  for (const lx of LOTS.centersX) {
    for (const lz of LOTS.centersZ) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const px = lx + sx * (LOTS.size * 0.5 - 1.0);
          const pz = lz + sz * (LOTS.size * 0.5 - 1.0);
          if (Math.abs(px - BEACON.extractionLocation.x) < 10 && Math.abs(pz - BEACON.extractionLocation.z) < 10) continue;
          if (rng() > 0.35) {
            pushPalm(px, pz, Math.floor(rng() * 3), 0.78, 1.02);
          }
        }
      }
    }
  }
  // Open plaza corner accents
  for (const lot of LOTS.openLots) {
    for (const sx of [-15, 15]) {
      for (const sz of [-15, 15]) {
        pushPalm(lot.x + sx, lot.z + sz, 2, 0.85, 1.08);
      }
    }
  }

  palmTypes.forEach((p, idx) => {
    buildInstancedSet(group, p.trunkGeom, trunkMat, p.matrices, null, true, true, `PalmTrunks${idx}`);
    buildInstancedSet(group, p.crownGeom, leafMat, p.matrices, p.colors, true, false, `PalmCrowns${idx}`);
  });

  // --- 2. Tropical Bushes & Planter Beds ---
  const bushGeom = trackG(new THREE.DodecahedronGeometry(0.68, 1));
  const bushMats = [];
  for (let z = -108; z <= 108; z += 9) {
    if (STREETS.ewCentersZ.some((cz) => Math.abs(cz - z) < 9.5)) continue;
    dummy.position.set(STREETS.oceanDriveX, 0.42, z);
    dummy.rotation.set(0, randRange(rng, 0, Math.PI), 0);
    dummy.scale.set(randRange(rng, 1.1, 1.5), randRange(rng, 0.65, 0.9), randRange(rng, 1.1, 1.5));
    dummy.updateMatrix();
    bushMats.push(dummy.matrix.clone());
  }
  for (const lot of LOTS.openLots) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      dummy.position.set(lot.x + Math.cos(a) * 18.5, 0.42, lot.z + Math.sin(a) * 18.5);
      dummy.scale.set(randRange(rng, 1.0, 1.4), randRange(rng, 0.7, 1.0), randRange(rng, 1.0, 1.4));
      dummy.updateMatrix();
      bushMats.push(dummy.matrix.clone());
    }
  }
  buildInstancedSet(group, bushGeom, bushMat, bushMats, null, true, true, 'TropicalBushes');

  // --- 3. Ordinary Street Lamps (Instanced, no oversized ground glow pools) ---
  const poleParts = [
    new THREE.CylinderGeometry(0.08, 0.14, 6.6, 8),
    new THREE.BoxGeometry(1.65, 0.10, 0.10),
    new THREE.BoxGeometry(0.45, 0.12, 0.22)
  ];
  poleParts[0].translate(0, 3.3, 0);
  poleParts[1].translate(-0.75, 6.52, 0);
  poleParts[2].translate(-1.52, 6.48, 0);
  const lampPoleGeom = trackG(mergeGeometries(poleParts, false));
  poleParts.forEach((p) => p.dispose());

  const bulbGeom = trackG(new THREE.SphereGeometry(0.11, 8, 6));
  bulbGeom.translate(-1.52, 6.39, 0);

  const lampMatrices = [];
  const addLamp = (x, z, rotY) => {
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampMatrices.push(dummy.matrix.clone());
  };

  for (let z = -108; z <= 108; z += 24) {
    addLamp(115.6, z, 0);      // East beachfront promenade facing west
    addLamp(84.4, z + 12, Math.PI); // West Ocean Drive apron facing east
  }
  for (const sx of STREETS.nsCentersX) {
    for (const cz of [-90, -30, 30, 90]) {
      addLamp(sx + STREETS.nsWidth * 0.5 + 0.9, cz, 0);
    }
  }
  buildInstancedSet(group, lampPoleGeom, poleMat, lampMatrices, null, true, false, 'StreetLampPoles');
  buildInstancedSet(group, bulbGeom, bulbMat, lampMatrices, null, false, false, 'StreetLampBulbs');

  // --- 4. Street Furniture (Benches, Trash Cans, Hydrants, Parking Meters, Bus Stops, Signs, Barriers) ---
  // Benches
  const benchParts = [
    new THREE.BoxGeometry(2.1, 0.12, 0.58),
    new THREE.BoxGeometry(2.1, 0.62, 0.10),
    new THREE.BoxGeometry(0.10, 0.54, 0.45),
    new THREE.BoxGeometry(0.10, 0.54, 0.45)
  ];
  benchParts[0].translate(0, 0.52, 0);
  benchParts[1].translate(0, 0.90, 0.24);
  benchParts[2].translate(-0.82, 0.27, 0);
  benchParts[3].translate(0.82, 0.27, 0);
  const benchGeom = trackG(mergeGeometries(benchParts, false));
  benchParts.forEach((p) => p.dispose());
  const benchMatrices = [];
  for (const z of [-92, -62, -26, 6, 38, 72, 102]) {
    dummy.position.set(117.2, 0, z);
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    benchMatrices.push(dummy.matrix.clone());
  }
  for (const lot of LOTS.openLots) {
    dummy.position.set(lot.x, 0, lot.z + 17); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
    benchMatrices.push(dummy.matrix.clone());
    dummy.position.set(lot.x, 0, lot.z - 17); dummy.rotation.set(0, Math.PI, 0); dummy.updateMatrix();
    benchMatrices.push(dummy.matrix.clone());
  }
  buildInstancedSet(group, benchGeom, woodMat, benchMatrices, null, true, false, 'Benches');

  // Trash cans
  const trashGeom = trackG(new THREE.CylinderGeometry(0.28, 0.24, 0.85, 8));
  trashGeom.translate(0, 0.425, 0);
  const trashMatrices = [];
  for (const z of [-90, -48, -6, 36, 78]) {
    dummy.position.set(116.0, 0.15, z + 3.2); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
    trashMatrices.push(dummy.matrix.clone());
  }
  for (const sx of [-90, -30, 30]) {
    dummy.position.set(sx + 8.0, 0.15, 22); dummy.updateMatrix(); trashMatrices.push(dummy.matrix.clone());
    dummy.position.set(sx - 8.0, 0.15, -22); dummy.updateMatrix(); trashMatrices.push(dummy.matrix.clone());
  }
  buildInstancedSet(group, trashGeom, poleMat, trashMatrices, null, true, false, 'TrashCans');

  // Fire hydrants
  const hydParts = [
    new THREE.CylinderGeometry(0.16, 0.18, 0.68, 8),
    new THREE.CylinderGeometry(0.20, 0.16, 0.14, 8),
    new THREE.CylinderGeometry(0.08, 0.08, 0.48, 6)
  ];
  hydParts[0].translate(0, 0.34, 0);
  hydParts[1].translate(0, 0.72, 0);
  hydParts[2].rotateZ(Math.PI / 2); hydParts[2].translate(0, 0.48, 0);
  const hydGeom = trackG(mergeGeometries(hydParts, false));
  hydParts.forEach((p) => p.dispose());
  const hydMatrices = [];
  for (const cz of [-60, 0, 60]) {
    for (const sx of [-90, -30, 30, 88]) {
      dummy.position.set(sx - 8.0, 0.15, cz + 9.0);
      dummy.rotation.set(0, randRange(rng, 0, Math.PI), 0);
      dummy.updateMatrix();
      hydMatrices.push(dummy.matrix.clone());
    }
  }
  buildInstancedSet(group, hydGeom, hydrantMat, hydMatrices, null, true, false, 'FireHydrants');

  // Parking meters along Ocean Drive west curb
  const pmParts = [
    new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6),
    new THREE.BoxGeometry(0.16, 0.24, 0.12)
  ];
  pmParts[0].translate(0, 0.55, 0);
  pmParts[1].translate(0, 1.18, 0);
  const pmGeom = trackG(mergeGeometries(pmParts, false));
  pmParts.forEach((p) => p.dispose());
  const pmMatrices = [];
  for (let z = -100; z <= 100; z += 12) {
    if (STREETS.ewCentersZ.some((cz) => Math.abs(cz - z) < 9.5)) continue;
    dummy.position.set(86.2, 0.15, z); dummy.rotation.set(0, Math.PI / 2, 0); dummy.updateMatrix();
    pmMatrices.push(dummy.matrix.clone());
  }
  buildInstancedSet(group, pmGeom, chromeMat, pmMatrices, null, true, false, 'ParkingMeters');

  // Street barriers along outer road edges
  const barGeom = trackG(new THREE.BoxGeometry(2.6, 0.85, 0.35));
  barGeom.translate(0, 0.425, 0);
  const barMatrices = [];
  for (const sx of [-90, -30, 30, 94, 106]) {
    dummy.position.set(sx, 0, 126.5); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); barMatrices.push(dummy.matrix.clone());
    dummy.position.set(sx, 0, -126.5); dummy.updateMatrix(); barMatrices.push(dummy.matrix.clone());
  }
  for (const cz of [-120, -60, 0, 60, 120]) {
    dummy.position.set(-99, 0, cz); dummy.rotation.set(0, Math.PI / 2, 0); dummy.updateMatrix(); barMatrices.push(dummy.matrix.clone());
  }
  buildInstancedSet(group, barGeom, barrierMat, barMatrices, null, true, true, 'StreetBarriers');

  // Bus stops (3 along Ocean Drive & West Ave)
  const busPositions = [
    { x: 84.5, z: -26, rot: Math.PI / 2 },
    { x: 84.5, z: 34, rot: Math.PI / 2 },
    { x: -21.5, z: -32, rot: Math.PI / 2 }
  ];
  const bsFrameG = trackG(new THREE.BoxGeometry(3.8, 0.14, 1.5));
  const bsPostG = trackG(new THREE.BoxGeometry(0.12, 2.6, 0.12));
  const bsGlassG = trackG(new THREE.BoxGeometry(3.6, 2.1, 0.08));
  for (const bp of busPositions) {
    const bs = new THREE.Group();
    bs.position.set(bp.x, 0.15, bp.z);
    bs.rotation.y = bp.rot;
    const roof = new THREE.Mesh(bsFrameG, pastelTealMat); roof.position.y = 2.6; roof.castShadow = true;
    const back = new THREE.Mesh(bsGlassG, glassMat); back.position.set(0, 1.35, -0.68);
    const p1 = new THREE.Mesh(bsPostG, poleMat); p1.position.set(-1.8, 1.3, -0.68);
    const p2 = new THREE.Mesh(bsPostG, poleMat); p2.position.set(1.8, 1.3, -0.68);
    const seat = new THREE.Mesh(benchGeom, woodMat); seat.scale.set(0.85, 0.9, 0.85); seat.position.set(0, 0, -0.2);
    bs.add(roof, back, p1, p2, seat);
    group.add(bs);
  }

  // Road & traffic signs (STOP, 40 MPH, BEACH)
  const signTexStop = trackT(makeTrafficSignTexture('STOP', '#cc2936', '#ffffff', '#ffffff'));
  const signTexSpeed = trackT(makeTrafficSignTexture('40', '#f5f2eb', '#181a1f', '#181a1f'));
  const signTexBeach = trackT(makeTrafficSignTexture('BEACH', '#168a8a', '#ffffff', '#ffe4aa'));
  const signMatStop = trackM(new THREE.MeshStandardMaterial({ map: signTexStop, roughness: 0.4, side: THREE.DoubleSide }));
  const signMatSpeed = trackM(new THREE.MeshStandardMaterial({ map: signTexSpeed, roughness: 0.4, side: THREE.DoubleSide }));
  const signMatBeach = trackM(new THREE.MeshStandardMaterial({ map: signTexBeach, roughness: 0.4, side: THREE.DoubleSide }));
  const signPoleG = trackG(new THREE.CylinderGeometry(0.05, 0.05, 3.0, 6));
  const signFaceG = trackG(new THREE.PlaneGeometry(0.95, 0.95));

  const signs = [
    { x: 84.8, z: 12, mat: signMatSpeed, rot: 0 },
    { x: 84.8, z: -48, mat: signMatBeach, rot: 0 },
    { x: -21.8, z: 8, mat: signMatStop, rot: 0 },
    { x: 38.2, z: -52, mat: signMatStop, rot: Math.PI },
    { x: -81.8, z: 52, mat: signMatSpeed, rot: 0 },
    { x: 115.8, z: 68, mat: signMatBeach, rot: -Math.PI / 2 }
  ];
  for (const s of signs) {
    const sg = new THREE.Group();
    sg.position.set(s.x, 0.15, s.z);
    sg.rotation.y = s.rot;
    const sp = new THREE.Mesh(signPoleG, poleMat); sp.position.y = 1.5;
    const sf = new THREE.Mesh(signFaceG, s.mat); sf.position.set(0, 2.75, 0.03);
    sg.add(sp, sf);
    group.add(sg);
  }

  // --- 5. Beach Scene (Fence, Umbrellas, Chairs, Lifeguard Towers) ---
  // Wooden coastal fence along x = 117.0
  const fenceParts = [];
  for (let z = -124; z <= 124; z += 4) {
    // Leave clean opening to enter Marina Extraction zone!
    if (z > -112 && z < -96) continue;
    const post = new THREE.BoxGeometry(0.16, 1.05, 0.16);
    post.translate(116.8, 0.525, z);
    fenceParts.push(post);
    if (z < 124) {
      const rail1 = new THREE.BoxGeometry(0.08, 0.08, 4.0); rail1.translate(116.8, 0.85, z + 2);
      const rail2 = new THREE.BoxGeometry(0.08, 0.08, 4.0); rail2.translate(116.8, 0.45, z + 2);
      fenceParts.push(rail1, rail2);
    }
  }
  const fenceGeom = trackG(mergeGeometries(fenceParts, false));
  fenceParts.forEach((p) => p.dispose());
  const fenceMesh = new THREE.Mesh(fenceGeom, woodMat);
  fenceMesh.castShadow = true;
  fenceMesh.receiveShadow = true;
  group.add(fenceMesh);

  // Beach umbrellas + paired lounge chairs (instanced!)
  const uPoleG = trackG(new THREE.CylinderGeometry(0.045, 0.055, 2.2, 6)); uPoleG.translate(0, 1.1, 0);
  const uCanopyG = trackG(new THREE.ConeGeometry(1.75, 0.56, 10, 1, true)); uCanopyG.rotateX(Math.PI); uCanopyG.translate(0, 2.15, 0);
  const uCanopyMat = trackM(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, side: THREE.DoubleSide }));
  const chairG = trackG(new THREE.BoxGeometry(0.72, 0.22, 1.85)); chairG.translate(0, 0.24, 0);

  const uColors = [0xd68494, 0x4ba39c, 0xdcba74, 0xd9937e, 0x8f82a8];
  const uMatrices = [];
  const uInstColors = [];
  const cMatrices = [];
  for (let i = 0; i < 14; i++) {
    const z = -88 + i * 16.5;
    if (Math.abs(z - (-104)) < 12) continue;
    const ux = 132 + (i % 3) * 4.5 + randRange(rng, -1, 1);
    const uy = -((ux - COAST.beachStartX) / (COAST.shorelineX - COAST.beachStartX)) * 0.4;
    dummy.position.set(ux, uy, z);
    dummy.rotation.set(randRange(rng, -0.06, 0.06), randRange(rng, 0, Math.PI * 2), randRange(rng, -0.08, 0.08));
    dummy.scale.setScalar(randRange(rng, 0.92, 1.12));
    dummy.updateMatrix();
    uMatrices.push(dummy.matrix.clone());
    uInstColors.push(new THREE.Color(uColors[i % uColors.length]));

    for (const off of [-0.95, 0.95]) {
      dummy.position.set(ux + 0.3, uy, z + off);
      dummy.rotation.set(0, Math.PI * 0.5, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cMatrices.push(dummy.matrix.clone());
    }
  }
  buildInstancedSet(group, uPoleG, whiteMat, uMatrices, null, true, false, 'UmbrellaPoles');
  buildInstancedSet(group, uCanopyG, uCanopyMat, uMatrices, uInstColors, true, false, 'UmbrellaCanopies');
  buildInstancedSet(group, chairG, whiteMat, cMatrices, null, true, false, 'BeachChairs');

  // 2 iconic pastel Miami lifeguard towers!
  const addLifeguardTower = (x, z, bodyMat, roofMat) => {
    const tw = new THREE.Group();
    const sandY = -((x - COAST.beachStartX) / (COAST.shorelineX - COAST.beachStartX)) * 0.4;
    tw.position.set(x, sandY, z);
    const stiltG = trackG(new THREE.BoxGeometry(0.22, 2.4, 0.22));
    for (const sx of [-1.2, 1.2]) {
      for (const sz of [-1.2, 1.2]) {
        const st = new THREE.Mesh(stiltG, woodMat);
        st.position.set(sx, 1.2, sz); st.castShadow = true;
        tw.add(st);
      }
    }
    const deck = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.4, 0.22, 3.4)), woodMat);
    deck.position.y = 2.4; deck.castShadow = true; tw.add(deck);
    const hut = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.4, 2.1, 2.4)), bodyMat);
    hut.position.y = 3.55; hut.castShadow = true; tw.add(hut);
    const roof = new THREE.Mesh(trackG(new THREE.ConeGeometry(2.5, 1.0, 4)), roofMat);
    roof.rotation.y = Math.PI * 0.25; roof.position.y = 5.1; roof.castShadow = true; tw.add(roof);
    const ramp = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.1, 0.14, 3.6)), woodMat);
    ramp.position.set(0, 1.2, 2.9); ramp.rotation.x = 0.68; tw.add(ramp);
    group.add(tw);
  };
  addLifeguardTower(138, -28, pastelPinkMat, whiteMat);
  addLifeguardTower(138, 62, pastelTealMat, pastelPinkMat);

  // --- 6. Illuminated Vintage Billboards ("DR HATABA IN TOP" + Miami 1986 Ads) ---
  const addBillboard = (x, z, rotY, title, subtitle, w = 13, h = 5.6, primary = '#c46e80', secondary = '#4e9694', elev = 6.2) => {
    const tex = trackT(makeNeonBillboardTexture(title, subtitle, primary, secondary));
    const panelMat = trackM(new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.14,
      roughness: 0.55,
      metalness: 0.05,
      side: THREE.DoubleSide
    }));

    const b = new THREE.Group();
    b.position.set(x, elev, z);
    b.rotation.y = rotY;

    const panel = new THREE.Mesh(trackG(new THREE.PlaneGeometry(w, h)), panelMat);
    panel.castShadow = true;
    b.add(panel);

    // Dark backing plate + sleek steel frame & support pylons
    const backing = new THREE.Mesh(trackG(new THREE.BoxGeometry(w + 0.5, h + 0.5, 0.35)), poleMat);
    backing.position.z = -0.2;
    b.add(backing);

    const postG = trackG(new THREE.BoxGeometry(0.32, elev + 0.6, 0.32));
    for (const px of [-w * 0.38, w * 0.38]) {
      const post = new THREE.Mesh(postG, poleMat);
      post.position.set(px, -elev * 0.5 - 0.1, -0.2);
      post.castShadow = true;
      b.add(post);
    }

    // Painted metal top/bottom framing trim rails (no glowing emissive neon)
    const railMat = trackM(new THREE.MeshStandardMaterial({
      color: primary, roughness: 0.45, metalness: 0.32
    }));
    const railG = trackG(new THREE.BoxGeometry(w + 0.7, 0.18, 0.22));
    const topR = new THREE.Mesh(railG, railMat); topR.position.set(0, h * 0.5 + 0.32, 0.08);
    const botR = new THREE.Mesh(railG, railMat); botR.position.set(0, -h * 0.5 - 0.32, 0.08);
    b.add(topR, botR);

    group.add(b);
  };

  // Prominent "DR HATABA IN TOP" billboards across the city & Ocean Drive!
  addBillboard(126, 44, -Math.PI / 2, 'DR HATABA IN TOP', 'VICE HORIZON • 1986 GETAWAY', 13.5, 5.8, '#c46e80', '#4e9694', 6.4);
  addBillboard(126, -24, -Math.PI / 2, 'DR HATABA IN TOP', 'OCEAN DRIVE • NUMBER ONE', 13.5, 5.8, '#4e9694', '#c46e80', 6.4);
  addBillboard(-58, -14, 0, 'DR HATABA IN TOP', 'DOWNTOWN BOULEVARD • 1986', 12.5, 5.4, '#c46e80', '#c9a05d', 6.2);
  addBillboard(2, 46, Math.PI, 'DR HATABA IN TOP', 'PALM PLAZA • SOUTH BEACH', 12.0, 5.2, '#c46e80', '#4e9694', 6.2);

  // Additional authentic 1986 Miami-inspired sponsor billboards
  addBillboard(126, 94, -Math.PI / 2, 'NEON WAVE FM', '104.6 • NON-STOP SYNTH 86', 11.5, 5.0, '#7d739e', '#4e9694', 5.8);
  addBillboard(126, -68, -Math.PI / 2, 'SUNSET PALMS', 'OCEANFRONT LUXURY SUITES', 11.5, 5.0, '#c9935a', '#c46e80', 5.8);

  // --- 7. Marina Extraction Zone Landmark ("DR HATABA") + Wooden Pier + Speedboat ---
  const ex = BEACON.extractionLocation.x;
  const ez = BEACON.extractionLocation.z;

  // Clean architectural archway gantry over the Marina Extraction entrance
  const archGroup = new THREE.Group();
  archGroup.position.set(ex - 4, 0, ez);
  archGroup.rotation.y = -Math.PI / 2;
  const pillarG = trackG(new THREE.BoxGeometry(0.75, 8.2, 0.75));
  const pL = new THREE.Mesh(pillarG, poleMat); pL.position.set(-6.0, 4.1, 0); pL.castShadow = true;
  const pR = new THREE.Mesh(pillarG, poleMat); pR.position.set(6.0, 4.1, 0); pR.castShadow = true;
  archGroup.add(pL, pR);

  const marTex = trackT(makeNeonBillboardTexture('DR HATABA', '★ MARINA EXTRACTION ZONE ★', '#4e9694', '#c46e80'));
  const marMat = trackM(new THREE.MeshStandardMaterial({
    map: marTex, emissive: 0xffffff, emissiveMap: marTex, emissiveIntensity: 0.16, roughness: 0.52, metalness: 0.05, side: THREE.DoubleSide
  }));
  const marBanner = new THREE.Mesh(trackG(new THREE.BoxGeometry(12.8, 3.4, 0.45)), marMat);
  marBanner.position.set(0, 8.6, 0);
  archGroup.add(marBanner);
  group.add(archGroup);

  // Wooden marina pier extending into the surf
  const pier = new THREE.Mesh(trackG(new THREE.BoxGeometry(26, 0.45, 7.2)), woodMat);
  pier.position.set(152, 0.08, ez);
  pier.receiveShadow = true;
  pier.castShadow = true;
  group.add(pier);

  const pierPilingG = trackG(new THREE.CylinderGeometry(0.28, 0.32, 2.4, 8));
  for (const px of [143, 149, 155, 161]) {
    for (const pz of [ez - 3.2, ez + 3.2]) {
      const pil = new THREE.Mesh(pierPilingG, woodMat);
      pil.position.set(px, -0.35, pz);
      group.add(pil);
      const cap = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.18, 8, 6)), bulbMat);
      cap.position.set(px, 0.95, pz);
      group.add(cap);
    }
  }

  // Sleek 1986 cigarette getaway speedboat gently bobbing beside the pier!
  const boat = new THREE.Group();
  boat.name = 'GetawaySpeedboat';
  boat.position.set(157, -0.05, ez + 6.4);
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-4.8, 0);
  hullShape.lineTo(2.4, 0);
  hullShape.lineTo(5.6, 0.7);
  hullShape.lineTo(2.2, 1.15);
  hullShape.lineTo(-4.6, 1.05);
  hullShape.closePath();
  const hullG = trackG(new THREE.ExtrudeGeometry(hullShape, { depth: 2.5, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 2 }));
  hullG.translate(0, 0, -1.25);
  const hull = new THREE.Mesh(hullG, whiteMat);
  hull.castShadow = true;
  boat.add(hull);
  const stripe = new THREE.Mesh(trackG(new THREE.BoxGeometry(8.2, 0.18, 2.82)), pastelPinkMat);
  stripe.position.set(-0.2, 0.72, 0);
  boat.add(stripe);
  const screen = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.8, 0.55, 2.1)), glassMat);
  screen.position.set(0.6, 1.25, 0); screen.rotation.z = -0.35;
  boat.add(screen);
  group.add(boat);

  scene.add(group);

  let animTime = 0;

  return {
    group,
    update(dt) {
      animTime += dt;
      // Gentle ocean swell bobbing for the getaway speedboat.
      boat.position.y = -0.05 + Math.sin(animTime * 1.9) * 0.14;
      boat.rotation.z = Math.sin(animTime * 1.45) * 0.04;
      boat.rotation.x = Math.cos(animTime * 1.2) * 0.035;
    },
    dispose() {
      scene.remove(group);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    }
  };
}
