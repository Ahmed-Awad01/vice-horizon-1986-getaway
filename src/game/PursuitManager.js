/**
 * Manages Wanted Level escalation (0..5 stars), coordinated multi-cruiser VCPD pursuit
 * using RoadGraph BFS navigation, tactical roles (Pursuer / Interceptor / Flankers / Blocker),
 * compound surround arrest pressure, cruiser separation, and live radar blips.
 */
import { BEACON, HUD, POLICE } from '../core/Constants.js';
import { createCruiserSharedAssets, createPoliceCruiser } from '../entities/PoliceCruiser.js';
import { getLevelConfig } from './Levels.js';
import { findNextStreetWaypoint, getBlockTarget, getFlankTarget } from './RoadGraph.js';

const ROLES = ['pursuer', 'interceptor', 'flank_left', 'flank_right', 'blocker'];

export function createPursuitManager(scene, colliders) {
  const sharedAssets = createCruiserSharedAssets();
  const cruisers = POLICE.spawnPoints.map((sp, idx) => {
    const c = createPoliceCruiser(sharedAssets, sp, idx);
    scene.add(c.root);
    return c;
  });

  let levelConfig = getLevelConfig(1);
  let wantedLevel = 0;
  let bustedTimer = 0;
  let nearestCruiserDist = Infinity;

  function setLevelConfig(nextConfig) {
    levelConfig = nextConfig || getLevelConfig(1);
  }

  function setWantedLevel(level, playerState = null) {
    const maxW = Math.min(levelConfig.maxWanted ?? HUD.maxWantedStars, levelConfig.maxCruisers ?? POLICE.maxCruisers);
    const next = Math.max(0, Math.min(maxW, level));
    if (next === wantedLevel) return;
    wantedLevel = next;

    const maxAllowed = Math.min(cruisers.length, levelConfig.maxCruisers ?? POLICE.maxCruisers);
    const activeTarget = Math.min(maxAllowed, wantedLevel);

    for (let i = 0; i < cruisers.length; i++) {
      const shouldBeActive = i < activeTarget;
      if (cruisers[i].state.active !== shouldBeActive) {
        cruisers[i].setActive(shouldBeActive, playerState, colliders);
      }
    }
  }

  function separateCruisers() {
    const minSep = POLICE.collisionRadius * 2.25;
    const minSepSq = minSep * minSep;
    for (let i = 0; i < cruisers.length; i++) {
      const a = cruisers[i];
      if (!a.state.active) continue;
      for (let j = i + 1; j < cruisers.length; j++) {
        const b = cruisers[j];
        if (!b.state.active) continue;

        const dx = b.state.x - a.state.x;
        const dz = b.state.z - a.state.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < minSepSq && distSq > 1e-5) {
          const dist = Math.sqrt(distSq);
          const halfPush = (minSep - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;
          a.state.x -= nx * halfPush;
          a.state.z -= nz * halfPush;
          b.state.x += nx * halfPush;
          b.state.z += nz * halfPush;
        }
      }
    }
  }

  function computeRoleGoal(role, cruiser, playerState, allCasesCollected) {
    const pvX = playerState.vx ?? -Math.sin(playerState.yaw || 0) * (playerState.speed || 0);
    const pvZ = playerState.vz ?? -Math.cos(playerState.yaw || 0) * (playerState.speed || 0);
    const dist = Math.hypot(playerState.x - cruiser.state.x, playerState.z - cruiser.state.z);

    // Once very close, every cruiser switches to tight intercept closure so they box the player in!
    if (dist < 24) {
      const lead = Math.min(0.45, dist / 65);
      return { x: playerState.x + pvX * lead, z: playerState.z + pvZ * lead };
    }

    if (role === 'blocker') {
      if (allCasesCollected) {
        return getBlockTarget(
          playerState.x,
          playerState.z,
          BEACON.extractionLocation.x,
          BEACON.extractionLocation.z
        );
      }
      return getFlankTarget(playerState, 1, 52);
    }

    if (role === 'interceptor') {
      const lead = Math.min(1.9, 0.55 + dist / 55);
      return { x: playerState.x + pvX * lead, z: playerState.z + pvZ * lead };
    }

    if (role === 'flank_left') {
      return getFlankTarget(playerState, -1, 32);
    }

    if (role === 'flank_right') {
      return getFlankTarget(playerState, 1, 32);
    }

    // Default 'pursuer': direct smart lead toward player.
    const lead = Math.min(0.95, 0.25 + dist / 75);
    return { x: playerState.x + pvX * lead, z: playerState.z + pvZ * lead };
  }

  function update(dt, playerState, { allCasesCollected = false } = {}) {
    if (wantedLevel === 0) {
      bustedTimer = 0;
      nearestCruiserDist = Infinity;
      return {
        busted: false,
        bustedProgress: 0,
        cruiserCollision: false,
        collisionInfo: null,
        nearestCruiserDist: Infinity,
        activeCruisers: 0
      };
    }

    const speedMult = levelConfig.cruiserSpeedMult ?? 1;
    const turnMult = levelConfig.cruiserTurnMult ?? 1;
    const baseAggression = levelConfig.cruiserAggression ?? 1;
    const bustRadius = levelConfig.bustRadius ?? POLICE.interceptRadius;
    const bustTime = levelConfig.bustTime ?? POLICE.bustedHoldSeconds;
    const bustMaxSpeed = levelConfig.bustMaxSpeed ?? 24;

    let minDist = Infinity;
    let cruisersInBustRange = 0;
    let cruiserCollision = false;
    let collisionInfo = null;
    let activeCruisers = 0;
    let claimedNodeId = -1;

    for (let i = 0; i < cruisers.length; i++) {
      const c = cruisers[i];
      if (!c.state.active) continue;
      activeCruisers++;

      const role = ROLES[i % ROLES.length];
      const goal = computeRoleGoal(role, c, playerState, allCasesCollected);

      // Street-grid BFS navigation avoids buildings cleanly; discourage two cruisers picking the exact same node.
      const wp = findNextStreetWaypoint(
        c.state.x,
        c.state.z,
        goal.x,
        goal.z,
        colliders,
        i > 0 ? claimedNodeId : -1
      );
      if (i === 0 && wp.viaGrid) {
        claimedNodeId = wp.nodeId;
      }

      const distToPlayer = Math.hypot(playerState.x - c.state.x, playerState.z - c.state.z);
      // Gentle rubber-band catch-up keeps pursuits exciting without unfair teleporting.
      const catchup = distToPlayer > 55 ? 1.18 : (distToPlayer > 32 ? 1.09 : (distToPlayer < 9 ? 1.03 : 1.0));

      c.update(dt, wp.x, wp.z, colliders, {
        speedMult: speedMult * catchup,
        turnMult,
        aggression: baseAggression * (distToPlayer > 28 ? 1.15 : 1.0)
      });

      const dx = playerState.x - c.state.x;
      const dz = playerState.z - c.state.z;
      const dist = Math.hypot(dx, dz);
      if (dist < minDist) minDist = dist;
      if (dist <= bustRadius) cruisersInBustRange++;

      // Physical bumper-to-bumper separation & impact feedback.
      const minSep = POLICE.collisionRadius + 1.42;
      if (dist < minSep && dist > 1e-4) {
        const nx = dx / dist;
        const nz = dz / dist;
        const push = minSep - dist;
        c.state.x -= nx * push * 0.65;
        c.state.z -= nz * push * 0.65;
        c.state.speed *= 0.72;
        cruiserCollision = true;
        collisionInfo = {
          x: (playerState.x + c.state.x) * 0.5,
          z: (playerState.z + c.state.z) * 0.5,
          nx,
          nz,
          pushX: nx * Math.min(7.5, 3.5 + push * 5),
          pushZ: nz * Math.min(7.5, 3.5 + push * 5)
        };
      }
    }

    separateCruisers();
    nearestCruiserDist = minDist;

    // Fair compound arrest pressure:
    // - Being boxed in by multiple cruisers fills the meter faster (up to 1.85x).
    // - Moving slowly accelerates arrest; high-speed drifting/evading slows it down but never grants immunity.
    if (cruisersInBustRange > 0) {
      const playerSpeed = playerState.totalSpeed ?? Math.abs(playerState.speed);
      const surroundMult = Math.min(1.85, 1.0 + (cruisersInBustRange - 1) * 0.42);
      const speedFactor =
        playerSpeed < 6
          ? 1.45
          : playerSpeed < 14
            ? 1.08
            : Math.max(0.28, 1.0 - Math.max(0, playerSpeed - bustMaxSpeed) / 22);
      const proximityMult = Math.min(1.25, 0.75 + (1 - Math.min(1, minDist / bustRadius)) * 0.55);
      bustedTimer += dt * speedFactor * surroundMult * proximityMult;
    } else {
      // Smooth escape drain when player shakes police beyond intercept range.
      bustedTimer = Math.max(0, bustedTimer - dt * 1.05);
    }

    const bustedProgress = Math.min(1, bustedTimer / bustTime);
    return {
      busted: bustedTimer >= bustTime,
      bustedProgress,
      cruiserCollision,
      collisionInfo,
      nearestCruiserDist,
      activeCruisers
    };
  }

  function reset() {
    wantedLevel = 0;
    bustedTimer = 0;
    nearestCruiserDist = Infinity;
    for (let i = 0; i < cruisers.length; i++) {
      cruisers[i].setActive(false);
    }
  }

  function getBlips() {
    const blips = [];
    for (let i = 0; i < cruisers.length; i++) {
      if (cruisers[i].state.active) {
        blips.push({
          x: cruisers[i].state.x,
          z: cruisers[i].state.z,
          yaw: cruisers[i].state.yaw,
          phase: cruisers[i].state.flashTimer
        });
      }
    }
    return blips;
  }

  return {
    setLevelConfig,
    setWantedLevel,
    getWantedLevel: () => wantedLevel,
    getActiveCount: () => cruisers.reduce((n, c) => n + (c.state.active ? 1 : 0), 0),
    update,
    reset,
    getBlips,
    dispose() {
      for (let i = 0; i < cruisers.length; i++) {
        scene.remove(cruisers[i].root);
        cruisers[i].dispose();
      }
      sharedAssets.dispose();
    }
  };
}
