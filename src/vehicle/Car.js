/**
 * Sculpted hierarchical 1986 exotic Miami sports coupe (Testarossa / Countach inspired).
 * Faces local -Z (forward), +X right, +Y up, with root origin at ground level (y = 0).
 * Wheels live directly under Car (not Chassis) so suspension pitch/roll/heave keep tires planted.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAR } from '../core/Constants.js';
import { disposeCarMaterials, getCarMaterials } from './CarMaterials.js';

function createMainBodyGeometry() {
  // Low, sculpted 1980s Italian wedge profile with chamfered bevel edges.
  const halfL = CAR.length * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-halfL + 0.08, 0.24);
  shape.lineTo(-halfL - 0.04, 0.42);  // Sharp front nose chin
  shape.lineTo(-halfL + 0.14, 0.56);  // Pop-up headlight shelf
  shape.lineTo(-0.85, 0.78);          // Low raked hood line
  shape.lineTo(0.85, 0.82);           // Muscular beltline
  shape.lineTo(1.72, 0.88);           // Rising rear haunch deck
  shape.lineTo(halfL, 0.84);          // Rear transom
  shape.lineTo(halfL + 0.02, 0.34);   // Lower diffuser cut
  shape.lineTo(halfL - 0.12, 0.24);
  shape.closePath();

  const bodyWidth = CAR.width - 0.18;
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: bodyWidth,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.045,
    bevelSegments: 3,
    steps: 1
  });

  geom.translate(0, 0, -bodyWidth * 0.5);
  geom.rotateY(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

function createWideFenderHaunch(sideSign) {
  // Sculpted rear/front muscular shoulder flare
  const shape = new THREE.Shape();
  shape.moveTo(-1.85, 0.25);
  shape.lineTo(-1.85, 0.56);
  shape.lineTo(-1.20, 0.72);
  shape.lineTo(-0.65, 0.55);
  shape.lineTo(0.65, 0.56);
  shape.lineTo(1.22, 0.82);
  shape.lineTo(2.12, 0.80);
  shape.lineTo(2.12, 0.28);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
    steps: 1
  });
  geom.translate(0, 0, -0.11);
  geom.rotateY(-Math.PI / 2);
  geom.translate(sideSign * (CAR.width * 0.5 - 0.16), 0, 0);
  geom.computeVertexNormals();
  return geom;
}

function createTaperedCabinGeometry() {
  const geom = new THREE.BoxGeometry(1.52, 0.43, 2.02);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0) {
      pos.setX(i, pos.getX(i) * 0.78);
      const z = pos.getZ(i);
      pos.setZ(i, z < 0 ? z * 0.48 : z * 0.74);
    }
  }
  geom.computeVertexNormals();
  return geom;
}

function createWheelGeometries() {
  const r = CAR.wheelRadius;
  const w = CAR.wheelWidth;

  const tireGeom = new THREE.CylinderGeometry(r, r, w, 24);
  tireGeom.rotateZ(Math.PI / 2);

  // Subtle rounded sidewall bevel ring on outer face
  const sidewallGeom = new THREE.TorusGeometry(r * 0.81, r * 0.11, 8, 24);
  sidewallGeom.rotateY(Math.PI / 2);

  // Deep-dish sport rim barrel
  const rimOuterGeom = new THREE.CylinderGeometry(r * 0.67, r * 0.67, w + 0.015, 20);
  rimOuterGeom.rotateZ(Math.PI / 2);

  const hubGeom = new THREE.CylinderGeometry(r * 0.19, r * 0.19, w + 0.06, 12);
  hubGeom.rotateZ(Math.PI / 2);

  // 5 star sport spokes recessed slightly inside rim lip
  const spokeParts = [];
  const spokeLen = r * 0.60;
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const sg = new THREE.BoxGeometry(w + 0.04, spokeLen, 0.052);
    sg.translate(0, spokeLen * 0.48, 0);
    sg.rotateX(angle);
    spokeParts.push(sg);
  }
  const spokesGeom = mergeGeometries(spokeParts, false);
  for (const sg of spokeParts) sg.dispose();

  return { tireGeom, sidewallGeom, rimOuterGeom, hubGeom, spokesGeom };
}

export function createCar() {
  const mats = getCarMaterials();
  const geometries = [];

  const registerGeom = (g) => {
    geometries.push(g);
    return g;
  };

  const makeMesh = (geom, mat, x, y, z, name, castShadow = true, receiveShadow = false) => {
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    if (name) mesh.name = name;
    return mesh;
  };

  const root = new THREE.Group();
  root.name = 'Car';

  // Chassis pivots at ground-level center so suspension roll/pitch/heave never lift tires off the road.
  const chassis = new THREE.Group();
  chassis.name = 'Chassis';
  root.add(chassis);

  // --- Body & Widebody Fenders ---
  const body = new THREE.Group();
  body.name = 'Body';
  body.add(makeMesh(registerGeom(createMainBodyGeometry()), mats.paint, 0, 0, 0, 'MainBody', true, true));
  body.add(makeMesh(registerGeom(createWideFenderHaunch(-1)), mats.paint, 0, 0, 0, 'FenderL', true, true));
  body.add(makeMesh(registerGeom(createWideFenderHaunch(1)), mats.paint, 0, 0, 0, 'FenderR', true, true));

  // Subtle sculpted hood bulge crease & retro magenta side pinstripe
  body.add(makeMesh(registerGeom(new THREE.BoxGeometry(0.68, 0.04, 1.15)), mats.paint, 0, 0.72, -1.25, 'HoodRidge', false));
  const stripeGeom = registerGeom(new THREE.BoxGeometry(0.035, 0.045, 3.85));
  body.add(makeMesh(stripeGeom, mats.accentPaint, -CAR.width * 0.5 - 0.025, 0.50, 0.05, 'SideStripeL', false));
  body.add(makeMesh(stripeGeom, mats.accentPaint, CAR.width * 0.5 + 0.025, 0.50, 0.05, 'SideStripeR', false));

  // Iconic Testarossa side intake strakes (horizontal aero fins on doors/rear haunches)
  const strakeParts = [];
  for (const side of [-1, 1]) {
    for (let s = 0; s < 4; s++) {
      const sg = new THREE.BoxGeometry(0.11, 0.025, 1.25);
      sg.translate(side * (CAR.width * 0.5 - 0.03), 0.44 + s * 0.075, 0.42);
      strakeParts.push(sg);
    }
  }
  body.add(makeMesh(registerGeom(mergeGeometries(strakeParts, false)), mats.trim, 0, 0, 0, 'SideStrakes', false));
  strakeParts.forEach((p) => p.dispose());

  chassis.add(body);

  // --- Cabin & Glass Greenhouse ---
  const cabin = new THREE.Group();
  cabin.name = 'Cabin';
  cabin.add(makeMesh(registerGeom(createTaperedCabinGeometry()), mats.glass, 0, 1.00, 0.16, 'Greenhouse', true));
  cabin.add(makeMesh(registerGeom(new THREE.BoxGeometry(1.18, 0.05, 1.14)), mats.paint, 0, 1.225, 0.24, 'RoofPanel', true));

  // Painted A-pillars and flying buttress C-pillars framing the rear engine deck
  const buttressGeom = registerGeom(new THREE.BoxGeometry(0.14, 0.09, 1.05));
  const bL = makeMesh(buttressGeom, mats.paint, -0.58, 1.04, 1.12, 'ButtressL', true);
  bL.rotation.x = 0.28;
  const bR = makeMesh(buttressGeom, mats.paint, 0.58, 1.04, 1.12, 'ButtressR', true);
  bR.rotation.x = 0.28;
  cabin.add(bL, bR);

  // Rear engine deck louvers (classic 80s supercar slats)
  const louverParts = [];
  for (let l = 0; l < 6; l++) {
    const lg = new THREE.BoxGeometry(0.96, 0.022, 0.065);
    lg.rotateX(0.22);
    lg.translate(0, 1.12 - l * 0.04, 0.72 + l * 0.14);
    louverParts.push(lg);
  }
  cabin.add(makeMesh(registerGeom(mergeGeometries(louverParts, false)), mats.trim, 0, 0, 0, 'RearLouvers', false));
  louverParts.forEach((p) => p.dispose());
  chassis.add(cabin);

  // --- Aero, Bumpers & Trim ---
  const details = new THREE.Group();
  details.name = 'Details';
  const halfL = CAR.length * 0.5;

  // Front aggressive splitter + recessed grille + side skirts
  details.add(makeMesh(registerGeom(new THREE.BoxGeometry(CAR.width + 0.04, 0.08, 0.34)), mats.trim, 0, 0.22, -halfL + 0.02, 'FrontSplitter', true));
  details.add(makeMesh(registerGeom(new THREE.BoxGeometry(1.18, 0.14, 0.10)), mats.trim, 0, 0.34, -halfL - 0.01, 'FrontGrille', false));
  details.add(makeMesh(registerGeom(new THREE.BoxGeometry(CAR.width - 0.02, 0.14, 0.20)), mats.trim, 0, 0.28, halfL + 0.02, 'RearDiffuser', true));

  // Side skirts between wheel arches
  const skirtGeom = registerGeom(new THREE.BoxGeometry(0.14, 0.09, 2.0));
  details.add(makeMesh(skirtGeom, mats.trim, -CAR.width * 0.5 + 0.05, 0.23, 0, 'SkirtL', false));
  details.add(makeMesh(skirtGeom, mats.trim, CAR.width * 0.5 - 0.05, 0.23, 0, 'SkirtR', false));

  // Sculpted pedestal rear wing spoiler with endplates
  const spParts = [
    new THREE.BoxGeometry(1.88, 0.055, 0.30),
    new THREE.BoxGeometry(0.06, 0.24, 0.34),
    new THREE.BoxGeometry(0.06, 0.24, 0.34),
    new THREE.BoxGeometry(0.09, 0.20, 0.20),
    new THREE.BoxGeometry(0.09, 0.20, 0.20)
  ];
  spParts[0].rotateX(-0.08);
  spParts[0].translate(0, 0.22, 0);
  spParts[1].translate(-0.94, 0.22, 0);
  spParts[2].translate(0.94, 0.22, 0);
  spParts[3].translate(-0.56, 0.09, 0.02);
  spParts[4].translate(0.56, 0.09, 0.02);
  const spoilerGeom = registerGeom(mergeGeometries(spParts, false));
  spParts.forEach((p) => p.dispose());
  details.add(makeMesh(spoilerGeom, mats.paint, 0, 0.86, halfL - 0.20, 'RearSpoiler', true));

  // Chrome trim accent on spoiler & nose badge
  details.add(makeMesh(registerGeom(new THREE.BoxGeometry(1.86, 0.02, 0.04)), mats.accentPaint, 0, 1.09, halfL - 0.04, 'SpoilerAccent', false));

  // Sleek aero side mirrors
  details.add(makeMesh(registerGeom(new THREE.BoxGeometry(0.22, 0.095, 0.14)), mats.paint, -1.04, 0.89, -0.58, 'MirrorL', true));
  details.add(makeMesh(registerGeom(new THREE.BoxGeometry(0.22, 0.095, 0.14)), mats.paint, 1.04, 0.89, -0.58, 'MirrorR', true));

  // License plate "VICE 86"
  details.add(makeMesh(registerGeom(new THREE.PlaneGeometry(0.46, 0.23)), mats.plate, 0, 0.45, halfL + 0.105, 'RearPlate', false));

  // Pop-up headlight housings + subtle lenses + front fog lamps
  const hl = CAR.headlightOffset;
  const podGeom = registerGeom(new THREE.BoxGeometry(0.38, 0.15, 0.24));
  const lensGeom = registerGeom(new THREE.BoxGeometry(0.32, 0.10, 0.06));
  details.add(makeMesh(podGeom, mats.paint, -hl.x, hl.y, hl.z + 0.06, 'HeadlightPodL', true));
  details.add(makeMesh(podGeom, mats.paint, hl.x, hl.y, hl.z + 0.06, 'HeadlightPodR', true));
  details.add(makeMesh(lensGeom, mats.headlight, -hl.x, hl.y, hl.z - 0.05, 'HeadlightLensL', false));
  details.add(makeMesh(lensGeom, mats.headlight, hl.x, hl.y, hl.z - 0.05, 'HeadlightLensR', false));

  const fogGeom = registerGeom(new THREE.BoxGeometry(0.22, 0.07, 0.05));
  details.add(makeMesh(fogGeom, mats.headlight, -0.56, 0.34, -halfL - 0.04, 'FogL', false));
  details.add(makeMesh(fogGeom, mats.headlight, 0.56, 0.34, -halfL - 0.04, 'FogR', false));

  // Iconic full-width louvered taillight bar + dark grille frame
  details.add(makeMesh(registerGeom(new THREE.BoxGeometry(1.78, 0.16, 0.06)), mats.trim, 0, 0.68, halfL + 0.07, 'TaillightHousing', false));
  details.add(makeMesh(registerGeom(new THREE.BoxGeometry(1.68, 0.10, 0.07)), mats.taillight, 0, 0.68, halfL + 0.085, 'TaillightBar', false));
  // Thin louver bars across taillight lens
  for (const sy of [0.65, 0.71]) {
    details.add(makeMesh(registerGeom(new THREE.BoxGeometry(1.70, 0.015, 0.08)), mats.trim, 0, sy, halfL + 0.092, null, false));
  }
  // White reverse light pods
  const revGeom = registerGeom(new THREE.BoxGeometry(0.16, 0.07, 0.08));
  details.add(makeMesh(revGeom, mats.reverseLight, -0.34, 0.56, halfL + 0.085, 'ReverseL', false));
  details.add(makeMesh(revGeom, mats.reverseLight, 0.34, 0.56, halfL + 0.085, 'ReverseR', false));

  // Quad chrome exhaust tips
  const exParts = [];
  for (const exX of [-0.58, -0.44, 0.44, 0.58]) {
    const eg = new THREE.CylinderGeometry(0.042, 0.045, 0.18, 10);
    eg.rotateX(Math.PI / 2);
    eg.translate(exX, 0, 0);
    exParts.push(eg);
  }
  details.add(makeMesh(registerGeom(mergeGeometries(exParts, false)), mats.chrome, 0, 0.28, halfL + 0.08, 'ExhaustTips', false));
  exParts.forEach((p) => p.dispose());

  // Turbo exhaust boost flames (visible during Shift boost)
  const flameGeom = registerGeom(new THREE.ConeGeometry(0.09, 0.95, 10));
  flameGeom.rotateX(Math.PI / 2);
  flameGeom.translate(0, 0, 0.46);
  const flameL = new THREE.Mesh(flameGeom, mats.flame);
  flameL.position.set(-0.51, 0.28, halfL + 0.14);
  const flameR = new THREE.Mesh(flameGeom, mats.flame);
  flameR.position.set(0.51, 0.28, halfL + 0.14);
  details.add(flameL, flameR);

  chassis.add(details);

  // --- Wheels (direct children of root so they stay upright when chassis pitches/rolls) ---
  const wheelGeoms = createWheelGeometries();
  geometries.push(
    wheelGeoms.tireGeom,
    wheelGeoms.sidewallGeom,
    wheelGeoms.rimOuterGeom,
    wheelGeoms.hubGeom,
    wheelGeoms.spokesGeom
  );

  const caliperGeom = registerGeom(new THREE.BoxGeometry(0.09, 0.19, 0.14));

  const wheelSpecs = [
    { name: 'WheelFL', x: -CAR.halfTrack, z: CAR.frontAxleZ, side: -1 },
    { name: 'WheelFR', x: CAR.halfTrack, z: CAR.frontAxleZ, side: 1 },
    { name: 'WheelRL', x: -CAR.halfTrack - 0.03, z: CAR.rearAxleZ, side: -1 },
    { name: 'WheelRR', x: CAR.halfTrack + 0.03, z: CAR.rearAxleZ, side: 1 }
  ];

  for (const spec of wheelSpecs) {
    const wheelGroup = new THREE.Group();
    wheelGroup.name = spec.name;
    wheelGroup.position.set(spec.x, CAR.wheelRadius, spec.z);

    // Non-spinning brake caliper visible behind spokes
    const caliper = makeMesh(caliperGeom, mats.caliper, spec.side * 0.04, 0.06, -0.14, 'Caliper', false);
    wheelGroup.add(caliper);

    const spinGroup = new THREE.Group();
    spinGroup.name = 'Spin';
    spinGroup.add(makeMesh(wheelGeoms.tireGeom, mats.rubber, 0, 0, 0, 'Tire', true));
    const sw = makeMesh(wheelGeoms.sidewallGeom, mats.rubber, spec.side * (CAR.wheelWidth * 0.43), 0, 0, 'Sidewall', false);
    spinGroup.add(sw);
    spinGroup.add(makeMesh(wheelGeoms.rimOuterGeom, mats.chrome, 0, 0, 0, 'Rim', false));
    spinGroup.add(makeMesh(wheelGeoms.spokesGeom, mats.chrome, 0, 0, 0, 'Spokes', false));
    spinGroup.add(makeMesh(wheelGeoms.hubGeom, mats.accentPaint, 0, 0, 0, 'Hub', false));

    wheelGroup.add(spinGroup);
    root.add(wheelGroup);
  }

  let flameTime = 0;

  function updateVisuals(dt, carState) {
    if (!carState) return;
    // Subtle brake lights brighten cleanly under braking/handbrake.
    const targetTail = carState.braking || carState.handbrake ? 1.05 : 0.38;
    mats.taillight.emissiveIntensity += (targetTail - mats.taillight.emissiveIntensity) * Math.min(1, 16 * dt);

    // Reverse lamps illuminate modestly while reversing.
    mats.reverseLight.emissiveIntensity = carState.reversing ? 0.55 : 0.06;

    // Turbo exhaust flames pulse cyan/white when boosting!
    if (carState.boostActive) {
      flameTime += dt * 42;
      const flicker = 0.8 + 0.35 * Math.sin(flameTime);
      mats.flame.opacity = 0.88;
      flameL.scale.set(0.95 + 0.15 * Math.sin(flameTime * 1.3), 0.95, flicker * 1.35);
      flameR.scale.set(0.95 + 0.15 * Math.cos(flameTime * 1.3), 0.95, flicker * 1.35);
    } else {
      mats.flame.opacity = Math.max(0, mats.flame.opacity - dt * 10);
      flameL.scale.setScalar(0.01);
      flameR.scale.setScalar(0.01);
    }
  }

  return {
    root,
    updateVisuals,
    dispose() {
      for (const g of geometries) g.dispose();
      disposeCarMaterials();
    }
  };
}
