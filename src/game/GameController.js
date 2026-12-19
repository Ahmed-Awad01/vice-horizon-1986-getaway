/**
 * Core gameplay state machine: start screen showcase ('title'), level selection (1-3),
 * countdown timer, briefcase collection, wanted escalation, coordinated VCPD pursuit,
 * arrest pressure meter, Marina Extraction ("DR HATABA") win condition, and reset.
 */
import { BEACON } from '../core/Constants.js';
import { getLevelConfig } from './Levels.js';

export function createGameController({
  world,
  carController,
  cameraRig,
  briefcases,
  pursuit,
  sound,
  hud,
  radar,
  vfx = null
}) {
  let activeLevelId = 1;
  let levelConfig = getLevelConfig(activeLevelId);
  let phase = 'title';
  let timeRemaining = levelConfig.timerSeconds;
  let runStartCooldown = 0;

  const extractRadiusSq = BEACON.extractionRadius * BEACON.extractionRadius;

  function formatTime(secsTotal) {
    const mins = Math.floor(Math.max(0, secsTotal) / 60);
    const secs = Math.floor(Math.max(0, secsTotal) % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function computeObjectiveGuidance(carState, collected) {
    if (collected >= levelConfig.briefcasesRequired) {
      const dx = BEACON.extractionLocation.x - carState.x;
      const dz = BEACON.extractionLocation.z - carState.z;
      const dist = Math.hypot(dx, dz);
      const angle = Math.atan2(dx, -dz) + (carState.yaw || 0);
      return { label: 'DR HATABA MARINA', dist, relAngle: angle, isExtraction: true };
    }
    const states = briefcases.getStates();
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < states.length; i++) {
      if (states[i].collected) continue;
      const d = Math.hypot(states[i].x - carState.x, states[i].z - carState.z);
      if (d < bestD) { bestD = d; best = states[i]; }
    }
    if (!best) return null;
    const dx = best.x - carState.x;
    const dz = best.z - carState.z;
    const relAngle = Math.atan2(dx, -dz) + (carState.yaw || 0);
    return { label: `BRIEFCASE`, dist: bestD, relAngle, isExtraction: false };
  }

  function endRun(nextPhase, title, subtitle, buttonLabel) {
    phase = nextPhase;
    const cs = carController.getState();
    sound.playEndStinger(nextPhase === 'won');
    hud.showEndOverlay({
      won: nextPhase === 'won',
      title,
      subtitle,
      buttonLabel,
      stats: {
        level: `LVL ${levelConfig.id} · ${levelConfig.difficulty}`,
        topSpeed: `${Math.round(cs.topSpeedKmh)} km/h`,
        drift: `${cs.driftTime.toFixed(1)} s`,
        collisions: String(cs.collisions)
      },
      onRestart: () => startGame(activeLevelId)
    });
  }

  function applyCollisionPenalty() {
    if (phase !== 'playing') return;
    if (levelConfig.collisionPenaltySec > 0) {
      timeRemaining = Math.max(0, timeRemaining - levelConfig.collisionPenaltySec);
    }
  }

  function setLevel(levelId, stayOnTitle = false) {
    levelConfig = getLevelConfig(levelId);
    activeLevelId = levelConfig.id;
    reset(stayOnTitle);
    return activeLevelId;
  }

  function startGame(levelId = activeLevelId) {
    sound.unlock();
    levelConfig = getLevelConfig(levelId);
    activeLevelId = levelConfig.id;
    reset(false);
    return activeLevelId;
  }

  function reset(toTitle = false) {
    levelConfig = getLevelConfig(activeLevelId);
    phase = toTitle ? 'title' : 'playing';
    timeRemaining = levelConfig.timerSeconds;
    runStartCooldown = 0.25;

    briefcases.reset();
    world.syncBeacons(briefcases.getStates());
    carController.reset();
    if (vfx) vfx.reset();
    cameraRig.snapToCar(carController.getState());

    pursuit.setLevelConfig(levelConfig);
    pursuit.reset();
    if (!toTitle && levelConfig.initialWanted > 0) {
      pursuit.setWantedLevel(levelConfig.initialWanted, carController.getState());
    }

    hud.hideEndOverlay();
    if (toTitle) {
      hud.showStartOverlay({
        activeLevelId,
        onSelectLevel: (id) => {
          levelConfig = getLevelConfig(id);
          activeLevelId = levelConfig.id;
        },
        onPlay: (id) => startGame(id)
      });
    } else {
      hud.hideStartOverlay();
    }

    const cs = carController.getState();
    hud.setMissionState({
      levelId: levelConfig.id,
      levelName: levelConfig.name,
      difficulty: levelConfig.difficulty,
      timer: timeRemaining,
      briefcases: 0,
      total: levelConfig.briefcasesRequired,
      wanted: pursuit.getWantedLevel(),
      maxWanted: levelConfig.maxWanted,
      bustedProgress: 0,
      activeCruisers: pursuit.getActiveCount(),
      guidance: computeObjectiveGuidance(cs, 0),
      status: `COLLECT CASES (0/${levelConfig.briefcasesRequired})`
    });

    radar.setMarkers(
      {
        briefcases: briefcases.getStates(),
        extraction: BEACON.extractionLocation,
        police: pursuit.getBlips()
      },
      false
    );
  }

  function update(dt) {
    const carState = carController.getState();

    if (phase === 'title') {
      cameraRig.updateShowcase(dt, carState);
      sound.update(dt, 0, 0, false, Infinity);
      return;
    }

    if (phase !== 'playing') {
      sound.update(dt, 0, 0, false, Infinity);
      return;
    }

    if (runStartCooldown > 0) runStartCooldown = Math.max(0, runStartCooldown - dt);
    timeRemaining = Math.max(0, timeRemaining - dt);

    briefcases.update(dt, carState.x, carState.z, (item) => {
      const collected = briefcases.getCollectedCount();
      const targetWanted = Math.min(
        levelConfig.maxWanted,
        levelConfig.initialWanted + collected
      );
      world.syncBeacons(briefcases.getStates());
      pursuit.setWantedLevel(targetWanted, carState);
      sound.playPickup();
      if (vfx) vfx.emitPickupBurst(item.x, item.z);
    });

    const collected = briefcases.getCollectedCount();
    const allCasesCollected = collected >= levelConfig.briefcasesRequired;
    const wanted = pursuit.getWantedLevel();
    const pursuitState = pursuit.update(dt, carState, { allCasesCollected });

    if (pursuitState.cruiserCollision && runStartCooldown <= 0) {
      sound.playCollision(12);
      cameraRig.addShake(0.28);
      if (pursuitState.collisionInfo) {
        const ci = pursuitState.collisionInfo;
        carController.applyExternalImpulse(ci.pushX, ci.pushZ);
        if (vfx) vfx.emitSparks(ci.x, ci.z, ci.nx, ci.nz, 12);
      }
    }

    sound.update(dt, carState, wanted, true, pursuitState.nearestCruiserDist);

    let status = !allCasesCollected
      ? `COLLECT CASES (${collected}/${levelConfig.briefcasesRequired})`
      : 'ESCAPE TO DR HATABA MARINA';

    if (pursuitState.bustedProgress > 0.06) {
      status = `INTERCEPTING... ${Math.round(pursuitState.bustedProgress * 100)}%`;
    }

    hud.setMissionState({
      levelId: levelConfig.id,
      levelName: levelConfig.name,
      difficulty: levelConfig.difficulty,
      timer: timeRemaining,
      briefcases: collected,
      total: levelConfig.briefcasesRequired,
      wanted,
      maxWanted: levelConfig.maxWanted,
      bustedProgress: pursuitState.bustedProgress,
      activeCruisers: pursuitState.activeCruisers,
      guidance: computeObjectiveGuidance(carState, collected),
      status
    });

    radar.setMarkers(
      {
        briefcases: briefcases.getStates(),
        extraction: BEACON.extractionLocation,
        police: pursuit.getBlips()
      },
      allCasesCollected
    );

    if (pursuitState.busted) {
      endRun('lost', 'BUSTED', `VCPD intercepted your getaway car on ${levelConfig.name}.`, 'Try Again');
      return;
    }

    if (timeRemaining <= 0) {
      endRun('lost', 'TIME EXPIRED', `The DR HATABA extraction boat departed without you.`, 'Try Again');
      return;
    }

    if (allCasesCollected) {
      const dx = carState.x - BEACON.extractionLocation.x;
      const dz = carState.z - BEACON.extractionLocation.z;
      if (dx * dx + dz * dz <= extractRadiusSq) {
        endRun(
          'won',
          'GETAWAY COMPLETE',
          `Escaped via DR HATABA Marina with ${formatTime(timeRemaining)} remaining!`,
          'Play Again'
        );
      }
    }
  }

  // Start cleanly on the animated title screen showcase!
  reset(true);

  return {
    update,
    reset: () => reset(false),
    showTitle: () => reset(true),
    startGame,
    setLevel,
    applyCollisionPenalty,
    getLevelId: () => activeLevelId,
    isPlaying: () => phase === 'playing',
    isTitle: () => phase === 'title',
    getPhase: () => phase
  };
}
