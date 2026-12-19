/**
 * Frame-rate-independent arcade vehicle controller using a fixed-timestep accumulator.
 * Decomposes world velocity into local forward/lateral axes for genuine slip-angle drifting,
 * smooth grip recovery, counter-steer assist, speed-dependent steering, turbo boost meter,
 * wall-sliding collision response, and spring-damped chassis suspension (pitch/roll/heave).
 */
import * as THREE from 'three';
import { CAR, GAMEPLAY, WORLD_BOUNDS } from '../core/Constants.js';

// Right-hand rule around +X: negative rotation moves the top of the wheel toward -Z (forward).
const WHEEL_SPIN_SIGN = -1;
const MAX_SUBSTEPS = 8;

function moveToward(current, target, maxDelta) {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

/**
 * Resolves circle-vs-AABB collisions against building colliders using velocity projection
 * so the player car slides gracefully along walls instead of bouncing backward or getting stuck.
 */
function resolveCarWorldCollisions(state, radius, colliders) {
  let collided = false;
  let maxImpact = 0;
  let hitX = state.x;
  let hitZ = state.z;
  let hitNx = 0;
  let hitNz = 0;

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
      // Deep penetration fallback: push out along shortest escape axis.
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

    const vn = state.vx * nx + state.vz * nz;
    if (vn < 0) {
      const impact = -vn;
      if (impact > maxImpact) {
        maxImpact = impact;
        hitX = closestX;
        hitZ = closestZ;
        hitNx = nx;
        hitNz = nz;
      }
      // Reflect only the normal component with low restitution and keep tangential glide.
      const restitution = impact > 6 ? GAMEPLAY.collisionRestitution : 0.08;
      state.vx -= (1 + restitution) * vn * nx;
      state.vz -= (1 + restitution) * vn * nz;

      // Apply light tangential scraping friction proportional to impact severity.
      const tx = -nz;
      const tz = nx;
      const vt = state.vx * tx + state.vz * tz;
      const scrape = Math.min(0.32, impact * 0.012);
      state.vx -= vt * scrape * tx;
      state.vz -= vt * scrape * tz;

      // Damp runaway yaw on glancing impacts.
      state.yawRate *= 0.65;
    }
  }

  return { collided, maxImpact, hitX, hitZ, hitNx, hitNz };
}

export function createCarController(carRoot, spawn = CAR.spawn, options = {}) {
  const colliders = options.colliders || [];
  const onCollide = options.onCollide || null;
  const chassis = carRoot.getObjectByName('Chassis');
  const wheelFL = carRoot.getObjectByName('WheelFL');
  const wheelFR = carRoot.getObjectByName('WheelFR');
  const wheelRL = carRoot.getObjectByName('WheelRL');
  const wheelRR = carRoot.getObjectByName('WheelRR');

  const spinNodes = [
    wheelFL?.getObjectByName('Spin'),
    wheelFR?.getObjectByName('Spin'),
    wheelRL?.getObjectByName('Spin'),
    wheelRR?.getObjectByName('Spin')
  ].filter(Boolean);

  const pressedKeys = new Set();
  let accumulator = 0;

  const state = {
    x: spawn.x,
    z: spawn.z,
    yaw: spawn.yaw,
    vx: 0,
    vz: 0,
    speed: 0,          // Signed forward speed (m/s)
    totalSpeed: 0,     // Magnitude of velocity vector (m/s)
    lateralSpeed: 0,   // Signed sideways slip speed (m/s)
    slipAngle: 0,
    yawRate: 0,
    steer: 0,
    steerAngle: 0,
    gripFactor: 1,     // 1 = full grip, 0 = drifting
    isDrifting: false,
    handbrake: false,
    braking: false,
    reversing: false,
    boostActive: false,
    boostLockedOut: false,
    turbo: CAR.turboMax,
    pitch: 0,
    roll: 0,
    heave: 0,
    heaveVel: 0,
    pitchVel: 0,
    rollVel: 0,
    wheelSpin: 0,
    gear: 1,
    rpm: 0.15,
    topSpeedKmh: 0,
    driftTime: 0,
    collisions: 0,
    collisionCooldown: 0
  };

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    pressedKeys.add(e.code);
  }

  function onKeyUp(e) {
    pressedKeys.delete(e.code);
  }

  function onBlur() {
    pressedKeys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  function syncTransforms() {
    carRoot.position.set(state.x, 0, state.z);
    carRoot.rotation.y = state.yaw;

    if (chassis) {
      chassis.position.y = state.heave;
      chassis.rotation.x = state.pitch;
      chassis.rotation.z = state.roll;
    }

    if (wheelFL) wheelFL.rotation.y = state.steerAngle;
    if (wheelFR) wheelFR.rotation.y = state.steerAngle;

    for (let i = 0; i < spinNodes.length; i++) {
      spinNodes[i].rotation.x = state.wheelSpin;
    }
  }

  function reset() {
    accumulator = 0;
    state.x = spawn.x;
    state.z = spawn.z;
    state.yaw = spawn.yaw;
    state.vx = 0;
    state.vz = 0;
    state.speed = 0;
    state.totalSpeed = 0;
    state.lateralSpeed = 0;
    state.slipAngle = 0;
    state.yawRate = 0;
    state.steer = 0;
    state.steerAngle = 0;
    state.gripFactor = 1;
    state.isDrifting = false;
    state.handbrake = false;
    state.braking = false;
    state.reversing = false;
    state.boostActive = false;
    state.boostLockedOut = false;
    state.turbo = CAR.turboMax;
    state.pitch = 0;
    state.roll = 0;
    state.heave = 0;
    state.heaveVel = 0;
    state.pitchVel = 0;
    state.rollVel = 0;
    state.wheelSpin = 0;
    state.gear = 1;
    state.rpm = 0.15;
    state.topSpeedKmh = 0;
    state.driftTime = 0;
    state.collisions = 0;
    state.collisionCooldown = 0;
    syncTransforms();
  }

  function updateDrivetrainTelemetry(speedAbs) {
    const maxRef = CAR.maxSpeed * GAMEPLAY.boostSpeedMult;
    const norm = Math.min(1, speedAbs / maxRef);
    const gearThresholds = [0.16, 0.34, 0.54, 0.74, 0.90, 1.05];
    let gear = 1;
    let low = 0;
    for (let i = 0; i < gearThresholds.length; i++) {
      if (norm < gearThresholds[i]) {
        gear = i + 1;
        const high = gearThresholds[i];
        state.rpm = Math.min(1, 0.22 + ((norm - low) / Math.max(0.01, high - low)) * 0.74);
        break;
      }
      low = gearThresholds[i];
      gear = i + 1;
    }
    state.gear = Math.min(5, gear);
    if (speedAbs < 0.8) {
      state.rpm = 0.14;
    }
  }

  function stepPhysics(dt) {
    const throttle = pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp');
    const brakeReverse = pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown');
    const steerLeft = pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft');
    const steerRight = pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight');
    const handbrake = pressedKeys.has('Space');
    const boostHeld = pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight');

    state.handbrake = handbrake;
    if (state.collisionCooldown > 0) {
      state.collisionCooldown = Math.max(0, state.collisionCooldown - dt);
    }

    // Forward/right basis vectors (yaw = 0 faces -Z, right is +X).
    const fwdX = -Math.sin(state.yaw);
    const fwdZ = -Math.cos(state.yaw);
    const rightX = Math.cos(state.yaw);
    const rightZ = -Math.sin(state.yaw);

    // Decompose world velocity into car-local axes.
    let vFwd = state.vx * fwdX + state.vz * fwdZ;
    let vLat = state.vx * rightX + state.vz * rightZ;
    const prevVFwd = vFwd;

    // Turbo boost logic with lockout hysteresis so holding Shift when empty doesn't stutter.
    if (state.turbo <= 0.5) {
      state.boostLockedOut = true;
    } else if (state.turbo >= CAR.turboMinToStart) {
      state.boostLockedOut = false;
    }
    const boostActive = boostHeld && throttle && !handbrake && !state.boostLockedOut && vFwd > 2.5;
    state.boostActive = boostActive;

    const effectiveMaxSpeed = boostActive ? CAR.maxSpeed * GAMEPLAY.boostSpeedMult : CAR.maxSpeed;
    const speedRatio = Math.min(1, Math.abs(vFwd) / CAR.maxSpeed);

    // Torque curve: stronger punch off the line, smoothly tapering near top speed.
    const torqueMult = CAR.lowEndTorqueBoost - (CAR.lowEndTorqueBoost - 0.58) * Math.pow(speedRatio, 1.35);
    let driveForce = 0;
    state.braking = false;
    state.reversing = false;

    if (throttle) {
      if (vFwd < -0.5) {
        driveForce = CAR.brakeDecel;
        state.braking = true;
      } else {
        const accelScale = boostActive ? GAMEPLAY.boostAccelMult : 1.0;
        driveForce = CAR.engineAccel * torqueMult * accelScale;
      }
    } else if (brakeReverse) {
      if (vFwd > 0.5) {
        driveForce = -CAR.brakeDecel;
        state.braking = true;
      } else {
        driveForce = -CAR.engineAccel * 0.72;
        state.reversing = true;
      }
    } else if (!handbrake && Math.abs(vFwd) > 0.05) {
      // Gentle natural engine braking when off throttle.
      driveForce = -Math.sign(vFwd) * CAR.coastBrake;
    }

    if (handbrake) {
      state.braking = vFwd > 1.0;
      if (Math.abs(vFwd) > 0.1) {
        // Lighter longitudinal scrub while drifting so the car carries exciting momentum through turns.
        driveForce -= Math.sign(vFwd) * CAR.handbrakeDecel;
      }
    }

    // Rolling resistance + quadratic aerodynamic drag.
    const rolling = Math.abs(vFwd) > 0.02 ? -Math.sign(vFwd) * CAR.rollingDrag : 0;
    const aero = -vFwd * Math.abs(vFwd) * CAR.aeroDrag;

    vFwd += (driveForce + rolling + aero) * dt;
    vFwd = THREE.MathUtils.clamp(vFwd, -CAR.reverseMax, effectiveMaxSpeed);

    if (!throttle && !brakeReverse && Math.abs(vFwd) < 0.08) {
      vFwd = 0;
    }

    // Smooth steering input with speed-dependent max lock angle.
    const targetSteer = (steerLeft ? 1 : 0) + (steerRight ? -1 : 0);
    const steerRate = targetSteer !== 0 ? CAR.steerRate : CAR.steerReturnRate;
    state.steer = moveToward(state.steer, targetSteer, steerRate * dt);

    const maxSteerAngle = THREE.MathUtils.lerp(
      CAR.steerMaxLowSpeed,
      CAR.steerMaxHighSpeed,
      Math.pow(speedRatio, 0.85)
    );
    state.steerAngle = state.steer * maxSteerAngle;

    // Arcade grip / drift state transitions.
    const canDrift = handbrake && Math.abs(vFwd) > CAR.handbrakeMinSpeed;
    const targetGrip = canDrift ? 0.0 : 1.0;
    const gripLerp = targetGrip < state.gripFactor ? 11.0 : CAR.gripRecoveryRate;
    state.gripFactor += (targetGrip - state.gripFactor) * (1 - Math.exp(-gripLerp * dt));

    // Yaw rate: responsive turning scaled by speed so stationary cars don't pivot in place.
    const speedSign = vFwd >= -0.05 ? 1 : -1;
    const speedFactor = Math.min(1, Math.abs(vFwd) / 7.5);
    const baseYawTarget =
      state.steer *
      THREE.MathUtils.lerp(CAR.turnAuthority * 1.18, CAR.turnAuthority * 0.72, speedRatio) *
      speedFactor *
      speedSign;

    // When handbraking/sliding, rear loosens for a juicy arcade powerslide.
    const driftBoost = canDrift ? CAR.driftYawGain : 1.0;
    // Counter-steer stabilization gently aligns yaw if player steers against their slide.
    const slipSign = Math.abs(vLat) > 1.2 ? Math.sign(vLat) : 0;
    const counterAssist =
      slipSign !== 0 && Math.sign(state.steer) === slipSign
        ? -vLat * 0.065 * CAR.counterSteerAssist
        : 0;

    const targetYawRate = baseYawTarget * driftBoost + counterAssist;
    const yawResp = canDrift ? 7.0 : 9.5;
    state.yawRate += (targetYawRate - state.yawRate) * (1 - Math.exp(-yawResp * dt));

    // Extra damping keeps drifts stable and stops spin-outs on release.
    if (Math.abs(targetSteer) < 0.01 && !canDrift) {
      state.yawRate *= Math.exp(-CAR.angularDamping * dt);
    }

    state.yaw += state.yawRate * dt;

    // Kick a subtle lateral slip impulse when initiating a handbrake drift at speed.
    if (canDrift && Math.abs(state.steer) > 0.05) {
      vLat += state.steer * Math.abs(vFwd) * 0.36 * dt;
    }

    // Recompute basis after yaw update so lateral friction acts cleanly against the new heading.
    const lateralGrip = THREE.MathUtils.lerp(CAR.driftLateralGrip, CAR.lateralGrip, state.gripFactor);
    vLat *= Math.exp(-lateralGrip * dt);

    // Clamp extreme sideways velocities for controllable arcade feel.
    vLat = THREE.MathUtils.clamp(vLat, -18, 18);

    // Also smoothly rotate a small fraction of forward speed into the new heading during tight drifts.
    const newFwdX = -Math.sin(state.yaw);
    const newFwdZ = -Math.cos(state.yaw);
    const newRightX = Math.cos(state.yaw);
    const newRightZ = -Math.sin(state.yaw);

    state.vx = newFwdX * vFwd + newRightX * vLat;
    state.vz = newFwdZ * vFwd + newRightZ * vLat;

    state.x += state.vx * dt;
    state.z += state.vz * dt;

    // Soft world-border clamping (kills outward velocity instead of snagging).
    if (state.x < WORLD_BOUNDS.minX) {
      state.x = WORLD_BOUNDS.minX;
      if (state.vx < 0) state.vx *= -0.25;
    } else if (state.x > WORLD_BOUNDS.maxX) {
      state.x = WORLD_BOUNDS.maxX;
      if (state.vx > 0) state.vx *= -0.25;
    }
    if (state.z < WORLD_BOUNDS.minZ) {
      state.z = WORLD_BOUNDS.minZ;
      if (state.vz < 0) state.vz *= -0.25;
    } else if (state.z > WORLD_BOUNDS.maxZ) {
      state.z = WORLD_BOUNDS.maxZ;
      if (state.vz > 0) state.vz *= -0.25;
    }

    // Building collisions with wall sliding & impact callback.
    if (colliders.length > 0) {
      const hit = resolveCarWorldCollisions(state, GAMEPLAY.carCollisionRadius, colliders);
      if (hit.collided && hit.maxImpact > 2.2 && state.collisionCooldown <= 0) {
        state.collisions += 1;
        state.collisionCooldown = 0.22;
        // Subtle suspension jolt on hard impact.
        state.heaveVel += Math.min(0.6, hit.maxImpact * 0.03);
        state.pitchVel += (Math.random() - 0.5) * 0.28;
        if (onCollide) {
          onCollide(hit.maxImpact, {
            x: hit.hitX,
            z: hit.hitZ,
            nx: hit.hitNx,
            nz: hit.hitNz
          });
        }
      }
    }

    // Re-read post-collision local speeds.
    vFwd = state.vx * newFwdX + state.vz * newFwdZ;
    vLat = state.vx * newRightX + state.vz * newRightZ;
    const totalSpeed = Math.hypot(state.vx, state.vz);

    state.speed = vFwd;
    state.lateralSpeed = vLat;
    state.totalSpeed = totalSpeed;
    state.slipAngle = totalSpeed > 1.5 ? Math.atan2(Math.abs(vLat), Math.max(0.5, Math.abs(vFwd))) : 0;
    state.isDrifting =
      totalSpeed > 6.5 && (state.slipAngle > CAR.driftMinAngleRad || (canDrift && Math.abs(vLat) > 1.6));

    // Turbo meter drain / recharge (reward drifting with bonus charge!).
    if (boostActive) {
      state.turbo = Math.max(0, state.turbo - CAR.turboDrainRate * dt);
    } else {
      const regen = state.isDrifting ? CAR.turboDriftRegenRate : CAR.turboRegenRate;
      state.turbo = Math.min(CAR.turboMax, state.turbo + regen * dt);
    }

    if (state.isDrifting) {
      state.driftTime += dt;
    }

    const speedKmh = totalSpeed * 3.6;
    if (speedKmh > state.topSpeedKmh) state.topSpeedKmh = speedKmh;

    state.wheelSpin += WHEEL_SPIN_SIGN * ((vFwd * dt) / CAR.wheelRadius);
    updateDrivetrainTelemetry(totalSpeed);

    // Spring-damper suspension physics (pitch under accel/brake, roll under lateral g, micro road heave).
    const longAccel = (vFwd - prevVFwd) / dt;
    const lateralAccel = state.yawRate * vFwd;

    const targetPitch = THREE.MathUtils.clamp(
      -longAccel * CAR.pitchAccelGain + (boostActive ? -0.018 : 0),
      -CAR.maxPitch,
      CAR.maxPitch
    );
    const targetRoll = THREE.MathUtils.clamp(
      -lateralAccel * CAR.rollLateralGain,
      -CAR.maxRoll,
      CAR.maxRoll
    );
    const roadRipple = totalSpeed > 2 ? Math.sin(state.wheelSpin * 0.65) * Math.min(0.006, totalSpeed * 0.00018) : 0;
    const targetHeave = roadRipple - Math.abs(targetRoll) * 0.08;

    const k = CAR.suspensionSpring * CAR.suspensionSpring;
    const c = 2 * CAR.suspensionDamp * CAR.suspensionSpring;

    state.pitchVel += (k * (targetPitch - state.pitch) - c * state.pitchVel) * dt;
    state.pitch += state.pitchVel * dt;

    state.rollVel += (k * (targetRoll - state.roll) - c * state.rollVel) * dt;
    state.roll += state.rollVel * dt;

    state.heaveVel += (k * (targetHeave - state.heave) - c * state.heaveVel) * dt;
    state.heave = THREE.MathUtils.clamp(state.heave + state.heaveVel * dt, -CAR.maxHeave, CAR.maxHeave);
  }

  function update(dt) {
    if (dt <= 0) return;
    accumulator += dt;

    let steps = 0;
    while (accumulator >= CAR.physicsStep && steps < MAX_SUBSTEPS) {
      stepPhysics(CAR.physicsStep);
      accumulator -= CAR.physicsStep;
      steps++;
    }
    if (steps === MAX_SUBSTEPS) {
      accumulator = 0;
    }

    syncTransforms();
  }

  function applyExternalImpulse(ix, iz) {
    state.vx += ix;
    state.vz += iz;
  }

  function getState() {
    return {
      x: state.x,
      z: state.z,
      yaw: state.yaw,
      vx: state.vx,
      vz: state.vz,
      speed: state.speed,
      totalSpeed: state.totalSpeed,
      lateralSpeed: state.lateralSpeed,
      slipAngle: state.slipAngle,
      yawRate: state.yawRate,
      steerAngle: state.steerAngle,
      isDrifting: state.isDrifting,
      handbrake: state.handbrake,
      braking: state.braking,
      reversing: state.reversing,
      boostActive: state.boostActive,
      turbo: state.turbo,
      turboMax: CAR.turboMax,
      gear: state.gear,
      rpm: state.rpm,
      speedKmh: state.totalSpeed * 3.6,
      topSpeedKmh: state.topSpeedKmh,
      driftTime: state.driftTime,
      collisions: state.collisions
    };
  }

  function dispose() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
  }

  syncTransforms();

  return {
    update,
    reset,
    applyExternalImpulse,
    getState,
    dispose
  };
}
