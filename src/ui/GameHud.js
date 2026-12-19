/**
 * Retro 1986 Miami neon arcade HUD:
 * - Start Screen overlay with live level selector cards
 * - Top-center objective compass arrow (Briefcase / DR HATABA MARINA)
 * - Telemetry pill (FPS / Calls / Tris / Camera)
 * - Mission panel (Timer, briefcase pips, Wanted stars, Police count, Arrest bar, L1-L3 buttons)
 * - Speedometer, Gear, DRIFT badge, RPM & TURBO bars
 * - Victory / Defeat card with run stats
 */
import { HUD, LEVELS } from '../core/Constants.js';

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatStars(level, maxStars) {
  const clamped = Math.max(0, Math.min(maxStars, Math.round(level)));
  return '★'.repeat(clamped) + '☆'.repeat(Math.max(0, maxStars - clamped));
}

export function createGameHud(renderer, rootElement, { onSelectLevel = null } = {}) {
  let visible = true;
  let elapsed = 0;
  let frames = 0;
  let fps = 0;

  let currentCameraLabel = 'CHASE';
  let currentLevelId = 1;
  let currentLevelName = LEVELS[0].name;
  let currentDifficulty = LEVELS[0].difficulty;
  let currentTimer = HUD.initialTimerSeconds;
  let currentBriefcases = 0;
  let totalBriefcases = HUD.totalBriefcases;
  let currentWanted = 1;
  let currentMaxWanted = 2;
  let currentBusted = 0;
  let currentCruisers = 0;
  let currentGuidance = null;
  let currentStatus = 'COLLECT CASES';
  let onStartPlay = null;
  let onStartSelect = null;
  let restartHandler = null;

  rootElement.innerHTML = `
    <div id="hud-telemetry" class="hud-panel"></div>
    <div id="hud-compass" class="hud-panel">
      <span class="compass-arrow" id="compass-arrow">▲</span>
      <span id="compass-text">BRIEFCASE · 0m</span>
    </div>
    <div id="hud-status" class="hud-panel"></div>
    <div id="hud-drive" class="hud-panel">
      <div class="drive-top">
        <div class="hud-speed"><span id="spd-val">0</span><span>km/h</span></div>
        <div class="drive-badges">
          <div class="badge-drift" id="badge-drift">DRIFT</div>
          <div class="badge-gear" id="badge-gear">G1</div>
        </div>
      </div>
      <div class="meter-row">
        <div class="meter-lbl">RPM</div>
        <div class="meter-track"><div class="meter-fill-rpm" id="bar-rpm"></div></div>
      </div>
      <div class="meter-row">
        <div class="meter-lbl">TURBO</div>
        <div class="meter-track"><div class="meter-fill-turbo" id="bar-turbo"></div></div>
      </div>
      <div class="hud-hint">WASD Drive · Space Drift · Shift Turbo · C/1-3 Cam · Shift+1-3 Lvl · M Mute · R Reset · H HUD</div>
    </div>

    <div id="start-overlay" role="dialog" aria-modal="true">
      <div class="start-card">
        <div class="start-kicker">CSC-317 · MIAMI BEACH · 1986</div>
        <div class="start-title">VICE HORIZON</div>
        <div class="start-sub">1986 GETAWAY — Collect 4 briefcases, evade VCPD, escape at <strong>DR HATABA</strong> Marina.</div>
        <div class="level-grid" id="start-level-grid"></div>
        <button type="button" class="start-play-btn" id="start-play-btn">START GETAWAY</button>
        <div class="start-controls">
          <strong>WASD / Arrows</strong> Drive &nbsp;·&nbsp; <strong>Space</strong> Drift &nbsp;·&nbsp; <strong>Shift</strong> Turbo &nbsp;·&nbsp; <strong>C / 1–3</strong> Camera<br/>
          <strong>R</strong> Restart &nbsp;·&nbsp; <strong>L</strong> Lighting &nbsp;·&nbsp; <strong>M</strong> Audio &nbsp;·&nbsp; <strong>H</strong> Toggle HUD
        </div>
      </div>
    </div>

    <div id="end-overlay" role="dialog" aria-modal="true">
      <div class="end-card" id="end-card">
        <h2 id="end-title"></h2>
        <p id="end-subtitle"></p>
        <div class="end-stats" id="end-stats"></div>
        <div class="end-levels" id="end-levels"></div>
        <button type="button" id="end-restart-btn">Restart</button>
      </div>
    </div>
  `;

  const telemetryEl = rootElement.querySelector('#hud-telemetry');
  const compassEl = rootElement.querySelector('#hud-compass');
  const compassArrowEl = rootElement.querySelector('#compass-arrow');
  const compassTextEl = rootElement.querySelector('#compass-text');
  const statusEl = rootElement.querySelector('#hud-status');
  const driveEl = rootElement.querySelector('#hud-drive');
  const spdValEl = rootElement.querySelector('#spd-val');
  const badgeDriftEl = rootElement.querySelector('#badge-drift');
  const badgeGearEl = rootElement.querySelector('#badge-gear');
  const barRpmEl = rootElement.querySelector('#bar-rpm');
  const barTurboEl = rootElement.querySelector('#bar-turbo');

  const startOverlayEl = rootElement.querySelector('#start-overlay');
  const startGridEl = rootElement.querySelector('#start-level-grid');
  const startPlayBtn = rootElement.querySelector('#start-play-btn');

  const endOverlayEl = rootElement.querySelector('#end-overlay');
  const endCardEl = rootElement.querySelector('#end-card');
  const endTitleEl = rootElement.querySelector('#end-title');
  const endSubtitleEl = rootElement.querySelector('#end-subtitle');
  const endStatsEl = rootElement.querySelector('#end-stats');
  const endLevelsEl = rootElement.querySelector('#end-levels');
  const endRestartBtn = rootElement.querySelector('#end-restart-btn');

  startPlayBtn.addEventListener('click', () => {
    startPlayBtn.blur();
    if (onStartPlay) onStartPlay(currentLevelId);
  });

  endRestartBtn.addEventListener('click', () => {
    endRestartBtn.blur();
    if (restartHandler) restartHandler();
  });

  function renderStartLevelCards() {
    startGridEl.innerHTML = LEVELS.map((lvl) => {
      const selected = lvl.id === currentLevelId ? 'selected' : '';
      return `
        <button type="button" class="level-card ${selected}" data-level="${lvl.id}">
          <div class="lc-diff">LVL ${lvl.id} · ${lvl.difficulty}</div>
          <div class="lc-name">${lvl.name}</div>
          <div class="lc-meta">${lvl.timerSeconds}s · ${lvl.maxCruisers} VCPD</div>
        </button>
      `;
    }).join('');
    startGridEl.querySelectorAll('button[data-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-level'));
        currentLevelId = id;
        renderStartLevelCards();
        if (onStartSelect) onStartSelect(id);
      });
    });
  }

  function renderLevelButtons(container) {
    container.innerHTML = LEVELS.map((lvl) => {
      const active = lvl.id === currentLevelId ? 'active' : '';
      return `<button type="button" class="hud-lvl-btn ${active}" data-level="${lvl.id}">L${lvl.id}</button>`;
    }).join('');

    container.querySelectorAll('button[data-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        btn.blur();
        const id = Number(btn.getAttribute('data-level'));
        if (onSelectLevel) onSelectLevel(id);
      });
    });
  }

  let lastSceneStats = null;

  function renderTelemetry() {
    const calls = lastSceneStats ? lastSceneStats.calls : renderer.info.render.calls;
    const triangles = lastSceneStats ? lastSceneStats.triangles : renderer.info.render.triangles;
    telemetryEl.innerHTML =
      `<div class="hud-row"><span>FPS</span><strong>${fps.toFixed(0)}</strong></div>` +
      `<div class="hud-row"><span>Calls</span><strong>${calls}</strong></div>` +
      `<div class="hud-row"><span>Tris</span><strong>${triangles.toLocaleString()}</strong></div>` +
      `<div class="hud-row"><span>Cam</span><strong>${currentCameraLabel}</strong></div>`;
  }

  function renderStatusStructure() {
    const pips = Array.from({ length: totalBriefcases }, (_, i) =>
      `<div class="case-pip ${i < currentBriefcases ? 'collected' : ''}"></div>`
    ).join('');

    statusEl.innerHTML =
      `<div class="hud-row"><span>LVL ${currentLevelId} · ${currentDifficulty}</span><strong id="st-name">${currentLevelName}</strong></div>` +
      `<div class="hud-row"><span>TIME</span><strong id="st-time" class="hud-accent-sand">${formatTime(currentTimer)}</strong></div>` +
      `<div class="hud-row"><span>CASES</span><div class="hud-cases" id="st-cases">${pips}</div></div>` +
      `<div class="hud-row"><span>WANTED</span><strong id="st-wanted" class="hud-accent-coral">${formatStars(currentWanted, currentMaxWanted)}</strong></div>` +
      `<div class="hud-row"><span>VCPD</span><strong id="st-vcpd">${currentCruisers} ACTIVE</strong></div>` +
      `<div class="hud-arrest-wrap ${currentBusted > 0.04 ? 'visible' : ''}" id="st-arrest-wrap">` +
        `<div class="hud-arrest-label"><span>ARRESTING</span><span id="st-arrest-pct">${Math.round(currentBusted * 100)}%</span></div>` +
        `<div class="hud-arrest-bar"><div class="hud-arrest-fill" id="st-arrest-fill" style="width:${Math.round(currentBusted * 100)}%"></div></div>` +
      `</div>` +
      `<div class="hud-status-line ${currentBusted > 0.06 ? 'alert' : ''}" id="st-line">${currentStatus}</div>` +
      `<div class="hud-level-bar" id="hud-level-bar"></div>`;

    const bar = statusEl.querySelector('#hud-level-bar');
    if (bar) renderLevelButtons(bar);
  }

  function updateStatusValues() {
    const timeEl = statusEl.querySelector('#st-time');
    if (!timeEl) {
      renderStatusStructure();
      return;
    }
    timeEl.textContent = formatTime(currentTimer);
    timeEl.classList.toggle('hud-timer-danger', currentTimer <= 20);

    const casesEl = statusEl.querySelector('#st-cases');
    if (casesEl && casesEl.children.length === totalBriefcases) {
      for (let i = 0; i < totalBriefcases; i++) {
        casesEl.children[i].classList.toggle('collected', i < currentBriefcases);
      }
    }

    const wantedEl = statusEl.querySelector('#st-wanted');
    if (wantedEl) wantedEl.textContent = formatStars(currentWanted, currentMaxWanted);

    const vcpdEl = statusEl.querySelector('#st-vcpd');
    if (vcpdEl) vcpdEl.textContent = `${currentCruisers} ACTIVE`;

    const arrestWrap = statusEl.querySelector('#st-arrest-wrap');
    const arrestPct = statusEl.querySelector('#st-arrest-pct');
    const arrestFill = statusEl.querySelector('#st-arrest-fill');
    if (arrestWrap && arrestPct && arrestFill) {
      const pct = Math.round(currentBusted * 100);
      arrestWrap.classList.toggle('visible', currentBusted > 0.04);
      arrestPct.textContent = `${pct}%`;
      arrestFill.style.width = `${pct}%`;
    }

    const lineEl = statusEl.querySelector('#st-line');
    if (lineEl) {
      lineEl.textContent = currentStatus;
      lineEl.classList.toggle('alert', currentBusted > 0.06);
    }

    if (currentGuidance) {
      compassEl.classList.toggle('extraction', currentGuidance.isExtraction);
      compassArrowEl.style.transform = `rotate(${currentGuidance.relAngle}rad)`;
      compassTextEl.textContent = `${currentGuidance.label} · ${Math.round(currentGuidance.dist)}m`;
    }
  }

  function setCameraLabel(label) {
    currentCameraLabel = label;
    if (visible) renderTelemetry();
  }

  function setMissionState(info = {}) {
    const levelChanged = info.levelId !== undefined && info.levelId !== currentLevelId;
    if (info.levelId !== undefined) currentLevelId = info.levelId;
    if (info.levelName !== undefined) currentLevelName = info.levelName;
    if (info.difficulty !== undefined) currentDifficulty = info.difficulty;
    if (info.timer !== undefined) currentTimer = info.timer;
    if (info.briefcases !== undefined) currentBriefcases = info.briefcases;
    if (info.total !== undefined) totalBriefcases = info.total;
    if (info.wanted !== undefined) currentWanted = info.wanted;
    if (info.maxWanted !== undefined) currentMaxWanted = info.maxWanted;
    if (info.bustedProgress !== undefined) currentBusted = info.bustedProgress;
    if (info.activeCruisers !== undefined) currentCruisers = info.activeCruisers;
    if (info.guidance !== undefined) currentGuidance = info.guidance;
    if (info.status !== undefined) currentStatus = info.status;

    if (visible) {
      if (levelChanged || !statusEl.querySelector('#hud-level-bar')) {
        renderStatusStructure();
      } else {
        updateStatusValues();
      }
    }
    if (endOverlayEl.classList.contains('visible') && levelChanged) {
      renderLevelButtons(endLevelsEl);
    }
  }

  function update(delta, carStateOrSpeed = 0, sceneStats = null) {
    if (sceneStats) lastSceneStats = sceneStats;
    if (!visible) return;
    const isObj = typeof carStateOrSpeed === 'object' && carStateOrSpeed !== null;
    const spd = isObj ? carStateOrSpeed.speedKmh : carStateOrSpeed;
    const gear = isObj ? (carStateOrSpeed.gear ?? 1) : 1;
    const rpm = isObj ? (carStateOrSpeed.rpm ?? 0) : 0;
    const turboFrac = isObj ? (carStateOrSpeed.turbo / Math.max(1, carStateOrSpeed.turboMax)) : 1;
    const isDrifting = isObj ? Boolean(carStateOrSpeed.isDrifting) : false;

    spdValEl.textContent = Math.round(spd);
    badgeGearEl.textContent = `G${gear}`;
    badgeDriftEl.classList.toggle('active', isDrifting);
    barRpmEl.style.width = `${Math.round(Math.min(1, rpm) * 100)}%`;
    barTurboEl.style.width = `${Math.round(Math.max(0, Math.min(1, turboFrac)) * 100)}%`;

    elapsed += delta;
    frames += 1;
    if (elapsed >= 0.5) {
      fps = frames / elapsed;
      elapsed = 0;
      frames = 0;
      renderTelemetry();
    }
  }

  function setHudPanelsVisible(show) {
    const d = show ? '' : 'none';
    telemetryEl.style.display = d;
    compassEl.style.display = d;
    statusEl.style.display = d;
    driveEl.style.display = d;
  }

  function setVisible(nextVisible) {
    visible = Boolean(nextVisible);
    setHudPanelsVisible(visible && !startOverlayEl.classList.contains('visible'));
  }

  function toggle() {
    setVisible(!visible);
    return visible;
  }

  function showStartOverlay({ activeLevelId = 1, onSelectLevel: onSel = null, onPlay = null } = {}) {
    currentLevelId = activeLevelId;
    onStartSelect = onSel;
    onStartPlay = onPlay;
    renderStartLevelCards();
    startOverlayEl.classList.add('visible');
    setHudPanelsVisible(false);
  }

  function hideStartOverlay() {
    startOverlayEl.classList.remove('visible');
    setHudPanelsVisible(visible);
  }

  function showEndOverlay({ won = false, title = 'Run Complete', subtitle = '', stats = null, buttonLabel = 'Restart', onRestart = null } = {}) {
    endCardEl.classList.toggle('won', won);
    endTitleEl.textContent = title;
    endSubtitleEl.textContent = subtitle;
    endRestartBtn.textContent = buttonLabel;
    restartHandler = onRestart;

    if (stats) {
      endStatsEl.innerHTML =
        `<div class="end-stat-box"><span>DIFFICULTY</span><strong>${stats.level}</strong></div>` +
        `<div class="end-stat-box"><span>TOP SPEED</span><strong>${stats.topSpeed}</strong></div>` +
        `<div class="end-stat-box"><span>DRIFT TIME</span><strong>${stats.drift}</strong></div>` +
        `<div class="end-stat-box"><span>COLLISIONS</span><strong>${stats.collisions}</strong></div>`;
    } else {
      endStatsEl.innerHTML = '';
    }

    renderLevelButtons(endLevelsEl);
    endOverlayEl.classList.add('visible');
  }

  function hideEndOverlay() {
    endOverlayEl.classList.remove('visible');
    restartHandler = null;
  }

  renderTelemetry();
  renderStatusStructure();

  return {
    update,
    setCameraLabel,
    setMissionState,
    setVisible,
    toggle,
    isVisible: () => visible,
    showStartOverlay,
    hideStartOverlay,
    showEndOverlay,
    hideEndOverlay,
    dispose() {
      rootElement.innerHTML = '';
    }
  };
}
