/**
 * Retro 1986 neon HTML5 Canvas radar minimap (car-heading-up with rotating North marker).
 * Renders roads, beach/ocean, buildings, pulsing briefcase diamonds, flashing red/blue
 * police cruiser arrows, prominent DR HATABA Marina Extraction beacon, and edge indicator
 * arrow when the active objective lies beyond radar range.
 */
import { COAST, RADAR, STREETS } from '../core/Constants.js';

export function createRadarMinimap(canvasElement) {
  const ctx = canvasElement ? canvasElement.getContext('2d') : null;
  let colliders = [];
  let markers = {
    briefcases: [],
    extraction: null,
    police: []
  };
  let allCollected = false;
  let visible = true;
  let logicalSize = RADAR.sizePx;
  let pulseTime = 0;

  function resize() {
    if (!canvasElement) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const minDim = Math.min(window.innerWidth, window.innerHeight);
    logicalSize = minDim < 720 ? Math.round(RADAR.sizePx * 0.78) : RADAR.sizePx;
    canvasElement.style.width = `${logicalSize}px`;
    canvasElement.style.height = `${logicalSize}px`;
    canvasElement.width = Math.round(logicalSize * dpr);
    canvasElement.height = Math.round(logicalSize * dpr);
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function setWorldData(world) {
    colliders = world?.colliders || [];
  }

  function setMarkers(nextMarkers, casesDone = false) {
    markers = {
      briefcases: nextMarkers?.briefcases || [],
      extraction: nextMarkers?.extraction || null,
      police: nextMarkers?.police || []
    };
    allCollected = Boolean(casesDone);
  }

  function setVisible(nextVisible) {
    visible = Boolean(nextVisible);
    if (canvasElement) {
      canvasElement.style.display = visible ? 'block' : 'none';
    }
  }

  function drawEdgePointer(cx, cy, radius, carState, targetX, targetZ, color) {
    const dx = targetX - carState.x;
    const dz = targetZ - carState.z;
    const dist = Math.hypot(dx, dz);
    if (dist < RADAR.rangeMeters * 0.88) return;

    // Rotate target vector into radar screen space (car heading up = -Z rotated by carState.yaw)
    const cosY = Math.cos(carState.yaw);
    const sinY = Math.sin(carState.yaw);
    const rx = dx * cosY - dz * sinY;
    const rz = dx * sinY + dz * cosY;
    const ang = Math.atan2(rx, -rz);

    const px = cx + Math.sin(ang) * (radius - 6);
    const py = cy - Math.cos(ang) * (radius - 6);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(5, 4);
    ctx.lineTo(-5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function render(carState, dt = 0.016) {
    if (!ctx || !visible || !carState) return;
    pulseTime += dt;

    const s = logicalSize;
    const half = s * 0.5;
    const radius = half - 5;
    const pxPerMeter = radius / RADAR.rangeMeters;
    const pulse = 0.5 + 0.5 * Math.sin(pulseTime * 6.0);

    ctx.clearRect(0, 0, s, s);

    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(11, 12, 26, 0.88)';
    ctx.fill();
    ctx.clip();

    // Subtle concentric radar rings
    ctx.strokeStyle = 'rgba(45, 242, 234, 0.14)';
    ctx.lineWidth = 1;
    for (const rFrac of [0.35, 0.7]) {
      ctx.beginPath();
      ctx.arc(half, half, radius * rFrac, 0, Math.PI * 2);
      ctx.stroke();
    }

    // World space transform
    ctx.save();
    ctx.translate(half, half);
    ctx.scale(pxPerMeter, pxPerMeter);
    ctx.rotate(carState.yaw);
    ctx.translate(-carState.x, -carState.z);

    // Beach & Ocean
    ctx.fillStyle = 'rgba(232, 208, 164, 0.24)';
    ctx.fillRect(COAST.beachStartX, -400, COAST.shorelineX - COAST.beachStartX, 800);
    ctx.fillStyle = 'rgba(24, 122, 138, 0.58)';
    ctx.fillRect(COAST.shorelineX, -400, 400, 800);

    // Roads
    const nsLen = STREETS.nsSpanZ.max - STREETS.nsSpanZ.min;
    const ewLen = STREETS.ewSpanX.max - STREETS.ewSpanX.min;
    ctx.fillStyle = 'rgba(84, 88, 108, 0.92)';
    for (const cx of STREETS.nsCentersX) {
      ctx.fillRect(cx - STREETS.nsWidth * 0.5, STREETS.nsSpanZ.min, STREETS.nsWidth, nsLen);
    }
    ctx.fillRect(STREETS.oceanDriveX - STREETS.oceanDriveWidth * 0.5, STREETS.nsSpanZ.min, STREETS.oceanDriveWidth, nsLen);
    for (const cz of STREETS.ewCentersZ) {
      ctx.fillRect(STREETS.ewSpanX.min, cz - STREETS.ewWidth * 0.5, ewLen, STREETS.ewWidth);
    }

    // Median strip
    ctx.fillStyle = 'rgba(255, 200, 120, 0.32)';
    ctx.fillRect(STREETS.oceanDriveX - STREETS.oceanDriveMedianWidth * 0.5, STREETS.nsSpanZ.min, STREETS.oceanDriveMedianWidth, nsLen);

    // Buildings
    ctx.fillStyle = 'rgba(230, 210, 224, 0.48)';
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      ctx.fillRect(c.x - c.hw, c.z - c.hd, c.hw * 2, c.hd * 2);
    }

    // Extraction zone (pulsing bright cyan beacon ring!)
    if (markers.extraction) {
      const ex = markers.extraction;
      const ringR = allCollected ? 8 + pulse * 5 : 7;
      ctx.strokeStyle = allCollected ? '#2df2ea' : 'rgba(45, 242, 234, 0.72)';
      ctx.lineWidth = (allCollected ? 3.5 : 2.2) / pxPerMeter;
      ctx.beginPath();
      ctx.arc(ex.x, ex.z, ringR, 0, Math.PI * 2);
      ctx.stroke();
      if (allCollected) {
        ctx.fillStyle = 'rgba(45, 242, 234, 0.28)';
        ctx.fill();
      }
    }

    // Uncollected briefcases (amber diamonds)
    for (let i = 0; i < markers.briefcases.length; i++) {
      const b = markers.briefcases[i];
      if (b.collected) continue;
      const sz = 4.2 + pulse * 1.4;
      ctx.save();
      ctx.translate(b.x, b.z);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-sz, -sz, sz * 2, sz * 2);
      ctx.restore();
    }

    // Active police cruisers (flashing red/blue dots)
    for (let i = 0; i < markers.police.length; i++) {
      const p = markers.police[i];
      const red = Math.sin((p.phase ?? pulseTime * 10) + i) >= 0;
      ctx.fillStyle = red ? '#ff3355' : '#3399ff';
      ctx.beginPath();
      ctx.arc(p.x, p.z, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2 / pxPerMeter;
      ctx.stroke();
    }

    ctx.restore();

    // Player heading chevron centered in crisp white/pink
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ff3b9a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(half, half - 8);
    ctx.lineTo(half + 6, half + 6);
    ctx.lineTo(half, half + 2.5);
    ctx.lineTo(half - 6, half + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Outer neon border + edge objective pointer
    ctx.strokeStyle = 'rgba(45, 242, 234, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(half, half, radius, 0, Math.PI * 2);
    ctx.stroke();

    if (allCollected && markers.extraction) {
      drawEdgePointer(half, half, radius, carState, markers.extraction.x, markers.extraction.z, '#2df2ea');
    } else {
      // Point toward nearest uncollected briefcase
      let best = null;
      let bestD = Infinity;
      for (let i = 0; i < markers.briefcases.length; i++) {
        const b = markers.briefcases[i];
        if (b.collected) continue;
        const d = Math.hypot(b.x - carState.x, b.z - carState.z);
        if (d < bestD) { bestD = d; best = b; }
      }
      if (best) {
        drawEdgePointer(half, half, radius, carState, best.x, best.z, '#ffd166');
      }
    }

    // Rotating North marker
    const northAngle = carState.yaw;
    const nx = half + Math.sin(northAngle) * (radius - 10);
    const ny = half - Math.cos(northAngle) * (radius - 10);
    ctx.fillStyle = '#ff9bc7';
    ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny);
  }

  resize();

  return {
    setWorldData,
    setMarkers,
    setVisible,
    resize,
    render,
    dispose() {
      colliders = [];
    }
  };
}
