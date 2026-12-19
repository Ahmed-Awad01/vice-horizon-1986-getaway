/**
 * Detailed 1986 VCPD police cruiser with two-tone livery, push-bar bumper, tinted greenhouse,
 * chrome sport rims, animated red/blue lightbar, suspension pitch/roll,
 * 7-feeler local obstacle avoidance, wall-sliding, and displacement-based stuck recovery.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAR, POLICE, WORLD_BOUNDS } from '../core/Constants.js';

const WHEEL_SPIN_SIGN = -1;

// 7 forward/angled feelers (-55, -32, -14, 0, +14, +32, +55 deg)
const FEELERS = [
  { angle: -0.96, length: 8.5, weight: -0.9 },
  { angle: -0.56, length: 12.0, weight: -1.35 },
  { angle: -0.24, length: 15.5, weight: -1.75 },
  { angle: 0, length: 17.5, weight: 0 },
  { angle: 0.24, length: 15.5, weight: 1.75 },
  { angle: 0.56, length: 12.0, weight: 1.35 },
  { angle: 0.96, length: 8.5, weight: 0.9 }
];

function normalizeAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function pointHitsExpandedColliders(px, pz, colliders, pad) {
  if (
    px < WORLD_BOUNDS.minX + pad ||
    px > WORLD_BOUNDS.maxX - pad ||
    pz < WORLD_BOUNDS.minZ + pad ||
    pz > WORLD_BOUNDS.maxZ - pad
  ) {
    return true;
  }
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (
      px >= c.x - c.hw - pad &&
      px <= c.x + c.hw + pad &&
      pz >= c.z - c.hd - pad &&
      pz <= c.z + c.hd + pad
    ) {
      return true;
    }
  }
  return false;
}

function findNearestCollider(x, z, colliders) {
  let best = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const dx = c.x - x;
    const dz = c.z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      best = c;
    }
  }
  return best;
}

export function resolveColliderPushOut(state, radius, colliders, restitution = 0.25, slide = false) {
  let collided = false;
  let maxImpact = 0;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const minX = c.x - c.hw;
    const maxX = c.x + c.hw;
    const minZ = c.z - c.hd;
    const maxZ = c.z + c.hd;

    const closestX = Math.max(minX, Math.min(maxX, state.x));
    const closestZ = Math.max(minZ, Math.min(maxZ, state.z));

    const dx = state.x - closestX;
    const dz = state.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq >= radius * radius) continue;

    let nx = 0;
    let nz = 0;
    let penetration = 0;

    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      nx = dx / dist;
      nz = dz / dist;
      penetration = radius - dist;
    } else {
      const penLeft = Math.abs(state.x - minX);
      const penRight = Math.abs(maxX - state.x);
      const penTop = Math.abs(state.z - minZ);
      const penBottom = Math.abs(maxZ - state.z);
      const minPen = Math.min(penLeft, penRight, penTop, penBottom);
      if (minPen === penLeft) {
        nx = -1;
        penetration = penLeft + radius;
      } else if (minPen === penRight) {
        nx = 1;
        penetration = penRight + radius;
      } else if (minPen === penTop) {
        nz = -1;
        penetration = penTop + radius;
      } else {
        nz = 1;
        penetration = penBottom + radius;
      }
    }

    state.x += nx * penetration;
    state.z += nz * penetration;
    collided = true;

    const forwardX = -Math.sin(state.yaw);
    const forwardZ = -Math.cos(state.yaw);
    const vn = state.speed * (forwardX * nx + forwardZ * nz);

    if (vn < 0) {
      maxImpact = Math.max(maxImpact, -vn);
      if (slide) {
        const tx = -nz;
        const tz = nx;
        const dotT = forwardX * tx + forwardZ * tz;
        const signT = dotT >= 0 ? 1 : -1;
        const slideYaw = Math.atan2(-(tx * signT), -(tz * signT));
        const diff = normalizeAngle(slideYaw - state.yaw);
        state.yaw += diff * 0.55;
        state.speed *= Math.max(0.45, Math.abs(dotT));
      } else {
        state.speed = -state.speed * restitution;
      }
    }
  }

  return { collided, maxImpact };
}

function createCruiserBodyGeometry() {
  const halfL = 2.28;
  const shape = new THREE.Shape();
  shape.moveTo(-halfL, 0.28);
  shape.lineTo(-halfL, 0.68);
  shape.lineTo(-1.05, 0.78);
  shape.lineTo(1.25, 0.80);
  shape.lineTo(halfL, 0.76);
  shape.lineTo(halfL, 0.30);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 1.84,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
    steps: 1
  });
  geom.translate(0, 0, -0.92);
  geom.rotateY(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

function createCruiserCabinGeometry() {
  const geom = new THREE.BoxGeometry(1.56, 0.50, 2.02);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0) {
      pos.setX(i, pos.getX(i) * 0.85);
      const z = pos.getZ(i);
      pos.setZ(i, z < 0 ? z * 0.68 : z * 0.82);
    }
  }
  geom.computeVertexNormals();
  return geom;
}

export function createPoliceCruiser(sharedAssets, spawnPoint, index) {
  const root = new THREE.Group();
  root.name = `PoliceCruiser${index + 1}`;
  root.visible = false;

  const chassis = new THREE.Group();
  root.add(chassis);

  // Main two-tone sedan body (midnight navy + white door stripe + white roof).
  const body = new THREE.Mesh(sharedAssets.bodyGeom, sharedAssets.navyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  chassis.add(body);

  // Iconic white side-door panel livery.
  const doorStripe = new THREE.Mesh(sharedAssets.doorGeom, sharedAssets.whiteMat);
  doorStripe.position.set(0, 0.56, 0.08);
  chassis.add(doorStripe);

  // Tinted glass greenhouse + crisp white police roof cap.
  const cabin = new THREE.Mesh(sharedAssets.cabinGeom, sharedAssets.glassMat);
  cabin.position.set(0, 1.03, 0.14);
  cabin.castShadow = true;
  chassis.add(cabin);

  const roofCap = new THREE.Mesh(sharedAssets.roofGeom, sharedAssets.whiteMat);
  roofCap.position.set(0, 1.29, 0.18);
  roofCap.castShadow = true;
  chassis.add(roofCap);

  // Push-bar bull bumper & chrome rear bumper.
  const pushBar = new THREE.Mesh(sharedAssets.pushBarGeom, sharedAssets.chromeMat);
  pushBar.position.set(0, 0.54, -2.36);
  chassis.add(pushBar);

  const frontBumper = new THREE.Mesh(sharedAssets.bumperGeom, sharedAssets.chromeMat);
  frontBumper.position.set(0, 0.34, -2.30);
  chassis.add(frontBumper);

  const rearBumper = new THREE.Mesh(sharedAssets.bumperGeom, sharedAssets.chromeMat);
  rearBumper.position.set(0, 0.35, 2.30);
  chassis.add(rearBumper);

  // Headlights & taillights.
  const hlL = new THREE.Mesh(sharedAssets.headlightGeom, sharedAssets.headlightMat);
  hlL.position.set(-0.62, 0.58, -2.31);
  chassis.add(hlL);
  const hlR = new THREE.Mesh(sharedAssets.headlightGeom, sharedAssets.headlightMat);
  hlR.position.set(0.62, 0.58, -2.31);
  chassis.add(hlR);

  const tl = new THREE.Mesh(sharedAssets.taillightGeom, sharedAssets.taillightMat);
  tl.position.set(0, 0.58, 2.32);
  chassis.add(tl);

  // Dual-dome flashing lightbar mounted on center rack.
  const barMount = new THREE.Mesh(sharedAssets.barMountGeom, sharedAssets.chromeMat);
  barMount.position.set(0, 1.36, 0.14);
  chassis.add(barMount);

  const redMat = new THREE.MeshStandardMaterial({
    color: 0xc92a30,
    emissive: 0xc92a30,
    emissiveIntensity: 0.9,
    roughness: 0.28
  });
  const blueMat = new THREE.MeshStandardMaterial({
    color: 0x2c64b8,
    emissive: 0x2c64b8,
    emissiveIntensity: 0.12,
    roughness: 0.28
  });

  const redBar = new THREE.Mesh(sharedAssets.barGeom, redMat);
  redBar.position.set(-0.34, 1.40, 0.14);
  chassis.add(redBar);

  const blueBar = new THREE.Mesh(sharedAssets.barGeom, blueMat);
  blueBar.position.set(0.34, 1.40, 0.14);
  chassis.add(blueBar);

  // One lightbar PointLight per active cruiser (cleanly scoped radius for performance).
  const sirenLight = new THREE.PointLight(0xff2a2a, 0, 18, 1.5);
  sirenLight.position.set(0, 1.85, 0.14);
  root.add(sirenLight);

  // Four wheels directly under root so chassis roll/pitch keeps tires planted.
  const wheels = [];
  const wheelCoords = [
    { x: -CAR.halfTrack, z: CAR.frontAxleZ },
    { x: CAR.halfTrack, z: CAR.frontAxleZ },
    { x: -CAR.halfTrack, z: CAR.rearAxleZ },
    { x: CAR.halfTrack, z: CAR.rearAxleZ }
  ];
  for (const wc of wheelCoords) {
    const wg = new THREE.Group();
    wg.position.set(wc.x, CAR.wheelRadius, wc.z);
    const tire = new THREE.Mesh(sharedAssets.wheelGeom, sharedAssets.rubberMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(sharedAssets.rimGeom, sharedAssets.chromeMat);
    wg.add(tire, rim);
    root.add(wg);
    wheels.push(wg);
  }

  const state = {
    x: spawnPoint.x,
    z: spawnPoint.z,
    yaw: spawnPoint.yaw,
    speed: 0,
    wheelSpin: 0,
    active: false,
    flashTimer: index * 0.41,
    stuckTimer: 0,
    recoveryTimer: 0,
    recoveryTurnDir: index % 2 === 0 ? 1 : -1,
    lastProgressX: spawnPoint.x,
    lastProgressZ: spawnPoint.z,
    progressTimer: 0,
    pitch: 0,
    roll: 0,
    steerVisual: 0
  };

  function sync() {
    root.position.set(state.x, 0, state.z);
    root.rotation.y = state.yaw;
    chassis.rotation.x = state.pitch;
    chassis.rotation.z = state.roll;
    wheels[0].rotation.y = state.steerVisual;
    wheels[1].rotation.y = state.steerVisual;
    for (let i = 0; i < wheels.length; i++) {
      wheels[i].children[0].rotation.x = state.wheelSpin;
    }
  }

  function setActive(active, playerState = null, colliders = []) {
    state.active = active;
    state.stuckTimer = 0;
    state.recoveryTimer = 0;
    state.progressTimer = 0;
    root.visible = active;
    if (!active) {
      sirenLight.intensity = 0;
      state.speed = 0;
      return;
    }

    state.x = spawnPoint.x;
    state.z = spawnPoint.z;
    state.yaw = spawnPoint.yaw;
    if (playerState) {
      const dx = playerState.x - state.x;
      const dz = playerState.z - state.z;
      // Avoid popping directly on top of the player.
      if (dx * dx + dz * dz < 42 * 42) {
        state.x = -spawnPoint.x * 0.9;
        state.z = -spawnPoint.z * 0.9;
      }
      state.yaw = Math.atan2(-(playerState.x - state.x), -(playerState.z - state.z));
    }
    if (colliders.length > 0) {
      resolveColliderPushOut(state, POLICE.collisionRadius + 0.8, colliders, 0.2, true);
    }
    state.lastProgressX = state.x;
    state.lastProgressZ = state.z;
    state.speed = 16;
    sync();
  }

  function computeFeelerAvoidance(colliders, targetYaw) {
    const pad = POLICE.collisionRadius + 1.15;
    let steerBias = 0;
    let centerBlocked = false;
    let leftClear = 0;
    let rightClear = 0;

    for (let f = 0; f < FEELERS.length; f++) {
      const feeler = FEELERS[f];
      const rayYaw = state.yaw + feeler.angle;
      const rx = -Math.sin(rayYaw);
      const rz = -Math.cos(rayYaw);

      const hitNear = pointHitsExpandedColliders(state.x + rx * (feeler.length * 0.35), state.z + rz * (feeler.length * 0.35), colliders, pad);
      const hitMid = hitNear || pointHitsExpandedColliders(state.x + rx * (feeler.length * 0.68), state.z + rz * (feeler.length * 0.68), colliders, pad);
      const hitFar = hitMid || pointHitsExpandedColliders(state.x + rx * feeler.length, state.z + rz * feeler.length, colliders, pad);

      if (hitFar) {
        const urgency = hitNear ? 2.1 : (hitMid ? 1.45 : 0.9);
        if (feeler.angle === 0) {
          centerBlocked = true;
        } else {
          steerBias -= Math.sign(feeler.angle) * Math.abs(feeler.weight) * 0.55 * urgency;
        }
      } else {
        if (feeler.angle > 0) leftClear += 1;
        if (feeler.angle < 0) rightClear += 1;
      }
    }

    if (centerBlocked) {
      if (leftClear !== rightClear) {
        steerBias += leftClear > rightClear ? 1.25 : -1.25;
      } else {
        const nearest = findNearestCollider(state.x, state.z, colliders);
        if (nearest) {
          const fx = -Math.sin(state.yaw);
          const fz = -Math.cos(state.yaw);
          const cross = fx * (nearest.z - state.z) - fz * (nearest.x - state.x);
          steerBias += cross >= 0 ? -1.25 : 1.25;
        } else {
          steerBias += normalizeAngle(targetYaw - state.yaw) >= 0 ? 1.0 : -1.0;
        }
      }
    }

    return steerBias;
  }

  function update(dt, targetX, targetZ, colliders, { speedMult = 1, turnMult = 1, aggression = 1 } = {}) {
    if (!state.active) return;

    // Alternating dual-strobe lightbar animation.
    state.flashTimer += dt * POLICE.lightFlashHz * Math.PI * 2;
    const s = Math.sin(state.flashTimer);
    const redPhase = s >= 0;
    const pulse = 0.35 + Math.abs(s) * 0.65;
    redMat.emissiveIntensity = redPhase ? 1.05 * pulse : 0.1;
    blueMat.emissiveIntensity = redPhase ? 0.1 : 1.05 * pulse;
    sirenLight.color.setHex(redPhase ? 0xd93838 : 0x3878d9);
    sirenLight.intensity = 2.0 * pulse;

    const maxCruiserSpeed = POLICE.maxSpeed * speedMult;
    const maxTurnRate = POLICE.turnRate * turnMult;
    const prevSpeed = state.speed;
    let appliedYawRate = 0;

    if (state.recoveryTimer > 0) {
      // Back out cleanly and pivot toward open avenue.
      state.recoveryTimer = Math.max(0, state.recoveryTimer - dt);
      appliedYawRate = state.recoveryTurnDir * maxTurnRate * 1.4;
      state.yaw += appliedYawRate * dt;
      state.speed = -12;
      state.steerVisual = state.recoveryTurnDir * 0.45;
    } else {
      const targetYaw = Math.atan2(-(targetX - state.x), -(targetZ - state.z));
      const avoidOffset = computeFeelerAvoidance(colliders, targetYaw);
      const desiredYaw = targetYaw + THREE.MathUtils.clamp(avoidOffset, -1.65, 1.65);

      const yawDiff = normalizeAngle(desiredYaw - state.yaw);
      const maxStep = maxTurnRate * dt;
      const step = Math.max(-maxStep, Math.min(maxStep, yawDiff));
      appliedYawRate = dt > 0 ? step / dt : 0;
      state.yaw += step;
      state.steerVisual += (THREE.MathUtils.clamp(yawDiff, -0.48, 0.48) - state.steerVisual) * Math.min(1, 10 * dt);

      // Slow gently for sharp 90-degree turns so cruisers corner smoothly instead of sliding wide into buildings.
      const absYaw = Math.abs(yawDiff);
      const cornerFactor = absYaw > 1.3 ? 0.56 : (absYaw > 0.85 ? 0.72 : (absYaw > 0.45 ? 0.88 : 1.0));
      const desiredSpeed = maxCruiserSpeed * cornerFactor;

      if (state.speed < desiredSpeed) {
        state.speed = Math.min(desiredSpeed, state.speed + POLICE.accel * speedMult * Math.max(0.8, aggression) * dt);
      } else {
        state.speed = Math.max(desiredSpeed, state.speed - POLICE.brakeDecel * dt);
      }

      // Displacement-based stuck detector catches wedged corners even when wheel speed is non-zero.
      state.progressTimer += dt;
      if (state.progressTimer >= 0.75) {
        const moved = Math.hypot(state.x - state.lastProgressX, state.z - state.lastProgressZ);
        state.lastProgressX = state.x;
        state.lastProgressZ = state.z;
        state.progressTimer = 0;

        if (moved < 2.2) {
          state.stuckTimer += 0.75;
          if (state.stuckTimer >= 1.2) {
            state.recoveryTimer = 0.68;
            state.stuckTimer = 0;
            const nearest = findNearestCollider(state.x, state.z, colliders);
            if (nearest) {
              const fx = -Math.sin(state.yaw);
              const fz = -Math.cos(state.yaw);
              const cross = fx * (nearest.z - state.z) - fz * (nearest.x - state.x);
              state.recoveryTurnDir = cross >= 0 ? -1 : 1;
            } else {
              state.recoveryTurnDir = index % 2 === 0 ? 1 : -1;
            }
          }
        } else {
          state.stuckTimer = 0;
        }
      }
    }

    state.x = THREE.MathUtils.clamp(
      state.x - Math.sin(state.yaw) * state.speed * dt,
      WORLD_BOUNDS.minX,
      WORLD_BOUNDS.maxX
    );
    state.z = THREE.MathUtils.clamp(
      state.z - Math.cos(state.yaw) * state.speed * dt,
      WORLD_BOUNDS.minZ,
      WORLD_BOUNDS.maxZ
    );

    resolveColliderPushOut(state, POLICE.collisionRadius, colliders, 0.2, true);
    state.wheelSpin += WHEEL_SPIN_SIGN * ((state.speed * dt) / CAR.wheelRadius);

    // Subtle body pitch/roll for lively pursuit visuals.
    const longAccel = dt > 0 ? (state.speed - prevSpeed) / dt : 0;
    const tPitch = THREE.MathUtils.clamp(-longAccel * 0.003, -0.045, 0.045);
    const tRoll = THREE.MathUtils.clamp(-appliedYawRate * state.speed * 0.003, -0.065, 0.065);
    const sLerp = Math.min(1, 8 * dt);
    state.pitch += (tPitch - state.pitch) * sLerp;
    state.roll += (tRoll - state.roll) * sLerp;

    sync();
  }

  return {
    root,
    state,
    setActive,
    update,
    dispose() {
      redMat.dispose();
      blueMat.dispose();
    }
  };
}

export function createCruiserSharedAssets() {
  const bodyGeom = createCruiserBodyGeometry();
  const doorGeom = new THREE.BoxGeometry(1.94, 0.42, 1.85);
  const cabinGeom = createCruiserCabinGeometry();
  const roofGeom = new THREE.BoxGeometry(1.30, 0.055, 1.38);
  const bumperGeom = new THREE.BoxGeometry(1.96, 0.14, 0.16);

  // Steel push-bar ramming grille (2 uprights + 2 crossbars merged)
  const pb1 = new THREE.BoxGeometry(0.08, 0.56, 0.10); pb1.translate(-0.36, 0, 0);
  const pb2 = new THREE.BoxGeometry(0.08, 0.56, 0.10); pb2.translate(0.36, 0, 0);
  const pb3 = new THREE.BoxGeometry(0.84, 0.07, 0.10); pb3.translate(0, 0.16, 0);
  const pb4 = new THREE.BoxGeometry(0.84, 0.07, 0.10); pb4.translate(0, -0.10, 0);
  const pushBarGeom = mergeGeometries([pb1, pb2, pb3, pb4], false);
  [pb1, pb2, pb3, pb4].forEach((g) => g.dispose());

  const headlightGeom = new THREE.BoxGeometry(0.32, 0.13, 0.08);
  const taillightGeom = new THREE.BoxGeometry(1.56, 0.11, 0.08);
  const barMountGeom = new THREE.BoxGeometry(1.18, 0.06, 0.24);
  const barGeom = new THREE.BoxGeometry(0.46, 0.12, 0.22);

  const wheelGeom = new THREE.CylinderGeometry(CAR.wheelRadius, CAR.wheelRadius, CAR.wheelWidth, 14);
  wheelGeom.rotateZ(Math.PI / 2);
  const rimGeom = new THREE.CylinderGeometry(CAR.wheelRadius * 0.56, CAR.wheelRadius * 0.56, CAR.wheelWidth + 0.02, 10);
  rimGeom.rotateZ(Math.PI / 2);

  const navyMat = new THREE.MeshStandardMaterial({ color: 0x162238, roughness: 0.34, metalness: 0.55 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf0ede6, roughness: 0.36, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f2530, roughness: 0.08, metalness: 0.25 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 0.9, metalness: 0.0 });
  const chromeMat = new THREE.MeshPhongMaterial({ color: 0xe6ecf0, specular: 0xffffff, shininess: 100 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf2ece0, emissive: 0xebdcb8, emissiveIntensity: 0.32, roughness: 0.25
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0x9e1f2c, emissive: 0xc92638, emissiveIntensity: 0.38, roughness: 0.32
  });

  return {
    bodyGeom, doorGeom, cabinGeom, roofGeom, bumperGeom, pushBarGeom,
    headlightGeom, taillightGeom, barMountGeom, barGeom, wheelGeom, rimGeom,
    navyMat, whiteMat, glassMat, rubberMat, chromeMat, headlightMat, taillightMat,
    dispose() {
      [
        bodyGeom, doorGeom, cabinGeom, roofGeom, bumperGeom, pushBarGeom,
        headlightGeom, taillightGeom, barMountGeom, barGeom, wheelGeom, rimGeom,
        navyMat, whiteMat, glassMat, rubberMat, chromeMat, headlightMat, taillightMat
      ].forEach((a) => a.dispose());
    }
  };
}
