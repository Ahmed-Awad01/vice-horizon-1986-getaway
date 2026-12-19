/**
 * Pooled real-time vehicle VFX system:
 * - Tire smoke puffs during drifting & hard braking (single InstancedMesh / soft radial sprites)
 * - Persistent ring-buffered asphalt skid marks beneath rear tires
 * - Collision spark bursts with velocity & gravity
 * - Briefcase pickup sparkle bursts
 * Designed for low draw calls and zero per-frame allocations.
 */
import * as THREE from 'three';
import { CAR } from '../core/Constants.js';

const MAX_SMOKE = 120;
const MAX_SPARKS = 80;
const MAX_SKIDS = 420;
const SKID_Y = 0.032;

function createSmokeTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(246, 240, 236, 0.72)');
  grad.addColorStop(0.45, 'rgba(235, 224, 218, 0.36)');
  grad.addColorStop(1, 'rgba(220, 210, 206, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createVehicleVfx(scene) {
  const group = new THREE.Group();
  group.name = 'VehicleVfx';
  scene.add(group);

  // --- Tire smoke pool (camera-facing instanced billboards) ---
  const smokeTex = createSmokeTexture();
  const smokeGeom = new THREE.PlaneGeometry(1, 1);
  const smokeMat = new THREE.MeshBasicMaterial({
    map: smokeTex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    color: 0xf4ebe6
  });
  const smokeMesh = new THREE.InstancedMesh(smokeGeom, smokeMat, MAX_SMOKE);
  smokeMesh.frustumCulled = false;
  smokeMesh.renderOrder = 3;
  group.add(smokeMesh);

  const smokeData = Array.from({ length: MAX_SMOKE }, () => ({
    active: false,
    x: 0, y: -10, z: 0,
    vx: 0, vy: 0, vz: 0,
    age: 0, life: 1,
    size: 0.5, grow: 1.5,
    rot: 0
  }));
  let smokeCursor = 0;

  // --- Spark pool (additive stretched glowing shards) ---
  const sparkGeom = new THREE.BoxGeometry(0.06, 0.06, 0.36);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const sparkMesh = new THREE.InstancedMesh(sparkGeom, sparkMat, MAX_SPARKS);
  sparkMesh.frustumCulled = false;
  sparkMesh.renderOrder = 4;
  group.add(sparkMesh);

  const sparkData = Array.from({ length: MAX_SPARKS }, () => ({
    active: false,
    x: 0, y: -10, z: 0,
    vx: 0, vy: 0, vz: 0,
    age: 0, life: 0.4,
    isPickup: false
  }));
  let sparkCursor = 0;

  // --- Skid mark ring buffer (flat asphalt quads) ---
  const skidGeom = new THREE.PlaneGeometry(CAR.wheelWidth * 1.15, 1.0);
  skidGeom.rotateX(-Math.PI / 2);
  const skidMat = new THREE.MeshBasicMaterial({
    color: 0x111114,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4
  });
  const skidMesh = new THREE.InstancedMesh(skidGeom, skidMat, MAX_SKIDS);
  skidMesh.frustumCulled = false;
  skidMesh.renderOrder = 1;
  group.add(skidMesh);

  let skidCursor = 0;
  let lastRearL = null;
  let lastRearR = null;
  let smokeAccum = 0;

  const dummy = new THREE.Object3D();
  const tempColor = new THREE.Color();
  const hiddenMatrix = new THREE.Matrix4().makeTranslation(0, -100, 0).scale(new THREE.Vector3(0.001, 0.001, 0.001));

  // Hide all instances initially.
  for (let i = 0; i < MAX_SMOKE; i++) smokeMesh.setMatrixAt(i, hiddenMatrix);
  for (let i = 0; i < MAX_SPARKS; i++) {
    sparkMesh.setMatrixAt(i, hiddenMatrix);
    sparkMesh.setColorAt(i, tempColor.setHex(0xffd166));
  }
  for (let i = 0; i < MAX_SKIDS; i++) skidMesh.setMatrixAt(i, hiddenMatrix);
  smokeMesh.instanceMatrix.needsUpdate = true;
  sparkMesh.instanceMatrix.needsUpdate = true;
  if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
  skidMesh.instanceMatrix.needsUpdate = true;

  function spawnSmoke(x, y, z, vx, vy, vz, size = 0.55, grow = 2.2, life = 0.72) {
    const p = smokeData[smokeCursor];
    smokeCursor = (smokeCursor + 1) % MAX_SMOKE;
    p.active = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.age = 0; p.life = life;
    p.size = size; p.grow = grow;
    p.rot = Math.random() * Math.PI * 2;
  }

  function spawnSkidSegment(x0, z0, x1, z1) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.22 || len > 5.0) return false;

    const midX = (x0 + x1) * 0.5;
    const midZ = (z0 + z1) * 0.5;
    const angle = Math.atan2(dx, dz);

    dummy.position.set(midX, SKID_Y, midZ);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.set(1, 1, len * 1.12);
    dummy.updateMatrix();
    skidMesh.setMatrixAt(skidCursor, dummy.matrix);
    skidCursor = (skidCursor + 1) % MAX_SKIDS;
    skidMesh.instanceMatrix.needsUpdate = true;
    return true;
  }

  function emitSparks(x, z, nx = 0, nz = 1, intensity = 10) {
    const count = Math.min(22, Math.max(6, Math.round(intensity * 0.9)));
    for (let i = 0; i < count; i++) {
      const p = sparkData[sparkCursor];
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      const spread = (Math.random() - 0.5) * 1.9;
      const baseAngle = Math.atan2(nx, nz) + spread;
      const speed = 6 + Math.random() * (8 + intensity * 0.5);
      p.active = true;
      p.isPickup = false;
      p.x = x;
      p.y = 0.55 + Math.random() * 0.35;
      p.z = z;
      p.vx = Math.sin(baseAngle) * speed;
      p.vy = 2.5 + Math.random() * 5.2;
      p.vz = Math.cos(baseAngle) * speed;
      p.age = 0;
      p.life = 0.22 + Math.random() * 0.24;
    }
  }

  function emitPickupBurst(x, z) {
    for (let i = 0; i < 20; i++) {
      const p = sparkData[sparkCursor];
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      const angle = (i / 20) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const speed = 5 + Math.random() * 7;
      p.active = true;
      p.isPickup = true;
      p.x = x;
      p.y = 0.9;
      p.z = z;
      p.vx = Math.cos(angle) * speed;
      p.vy = 4.5 + Math.random() * 4.5;
      p.vz = Math.sin(angle) * speed;
      p.age = 0;
      p.life = 0.48 + Math.random() * 0.25;
    }
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      spawnSmoke(
        x + Math.cos(angle) * 0.6,
        0.5,
        z + Math.sin(angle) * 0.6,
        Math.cos(angle) * 2.4,
        2.0,
        Math.sin(angle) * 2.4,
        0.75,
        2.4,
        0.58
      );
    }
  }

  function reset() {
    lastRearL = null;
    lastRearR = null;
    for (let i = 0; i < MAX_SMOKE; i++) {
      smokeData[i].active = false;
      smokeMesh.setMatrixAt(i, hiddenMatrix);
    }
    for (let i = 0; i < MAX_SPARKS; i++) {
      sparkData[i].active = false;
      sparkMesh.setMatrixAt(i, hiddenMatrix);
    }
    for (let i = 0; i < MAX_SKIDS; i++) {
      skidMesh.setMatrixAt(i, hiddenMatrix);
    }
    smokeMesh.instanceMatrix.needsUpdate = true;
    sparkMesh.instanceMatrix.needsUpdate = true;
    skidMesh.instanceMatrix.needsUpdate = true;
  }

  function update(dt, carState, camera) {
    if (!carState || dt <= 0) return;

    const cosY = Math.cos(carState.yaw);
    const sinY = Math.sin(carState.yaw);

    // Rear tire world positions.
    const rearLocalZ = CAR.rearAxleZ;
    const rearX = carState.x + sinY * rearLocalZ;
    const rearZ = carState.z + cosY * rearLocalZ;
    const rlx = rearX - cosY * CAR.halfTrack;
    const rlz = rearZ + sinY * CAR.halfTrack;
    const rrx = rearX + cosY * CAR.halfTrack;
    const rrz = rearZ - sinY * CAR.halfTrack;

    const leavingMarks =
      carState.isDrifting || (carState.handbrake && carState.totalSpeed > 4.0) || (carState.braking && carState.totalSpeed > 18);

    if (leavingMarks) {
      if (lastRearL && lastRearR) {
        if (spawnSkidSegment(lastRearL.x, lastRearL.z, rlx, rlz)) {
          lastRearL.x = rlx; lastRearL.z = rlz;
        }
        if (spawnSkidSegment(lastRearR.x, lastRearR.z, rrx, rrz)) {
          lastRearR.x = rrx; lastRearR.z = rrz;
        }
      } else {
        lastRearL = { x: rlx, z: rlz };
        lastRearR = { x: rrx, z: rrz };
      }

      smokeAccum += dt;
      const rate = carState.isDrifting ? 0.026 : 0.055;
      while (smokeAccum >= rate) {
        smokeAccum -= rate;
        const j = 0.22;
        spawnSmoke(
          rlx + (Math.random() - 0.5) * j,
          0.22,
          rlz + (Math.random() - 0.5) * j,
          (Math.random() - 0.5) * 1.4,
          0.85 + Math.random() * 0.65,
          (Math.random() - 0.5) * 1.4,
          0.52,
          carState.isDrifting ? 2.6 : 1.7,
          carState.isDrifting ? 0.78 : 0.52
        );
        spawnSmoke(
          rrx + (Math.random() - 0.5) * j,
          0.22,
          rrz + (Math.random() - 0.5) * j,
          (Math.random() - 0.5) * 1.4,
          0.85 + Math.random() * 0.65,
          (Math.random() - 0.5) * 1.4,
          0.52,
          carState.isDrifting ? 2.6 : 1.7,
          carState.isDrifting ? 0.78 : 0.52
        );
      }
    } else {
      lastRearL = null;
      lastRearR = null;
      smokeAccum = 0;
    }

    // Update smoke billboard instances.
    let smokeDirty = false;
    for (let i = 0; i < MAX_SMOKE; i++) {
      const p = smokeData[i];
      if (!p.active) continue;
      smokeDirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        smokeMesh.setMatrixAt(i, hiddenMatrix);
        continue;
      }
      const t = p.age / p.life;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= Math.exp(-2.2 * dt);
      p.vz *= Math.exp(-2.2 * dt);
      const scale = (p.size + p.grow * t) * (1 - t * 0.25);

      dummy.position.set(p.x, p.y, p.z);
      if (camera) dummy.quaternion.copy(camera.quaternion);
      dummy.rotateZ(p.rot + p.age * 0.6);
      dummy.scale.set(scale, scale, 1);
      dummy.updateMatrix();
      smokeMesh.setMatrixAt(i, dummy.matrix);
    }
    if (smokeDirty) smokeMesh.instanceMatrix.needsUpdate = true;

    // Update spark instances.
    let sparkDirty = false;
    let sparkColorDirty = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const p = sparkData[i];
      if (!p.active) continue;
      sparkDirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        sparkMesh.setMatrixAt(i, hiddenMatrix);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const t = p.age / p.life;
      const s = 1 - t;

      dummy.position.set(p.x, p.y, p.z);
      dummy.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
      dummy.scale.set(s, s, 0.7 + s * 0.8);
      dummy.updateMatrix();
      sparkMesh.setMatrixAt(i, dummy.matrix);

      if (p.isPickup) {
        tempColor.setHex(i % 2 === 0 ? 0x2df2ea : 0xffd166);
      } else {
        tempColor.setHex(t < 0.4 ? 0xfff0a0 : 0xff7b29);
      }
      sparkMesh.setColorAt(i, tempColor);
      sparkColorDirty = true;
    }
    if (sparkDirty) sparkMesh.instanceMatrix.needsUpdate = true;
    if (sparkColorDirty && sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
  }

  return {
    update,
    emitSparks,
    emitPickupBurst,
    reset,
    dispose() {
      smokeTex.dispose();
      smokeGeom.dispose();
      smokeMat.dispose();
      sparkGeom.dispose();
      sparkMat.dispose();
      skidGeom.dispose();
      skidMat.dispose();
      scene.remove(group);
    }
  };
}
