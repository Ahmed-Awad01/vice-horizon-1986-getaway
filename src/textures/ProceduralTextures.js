/**
 * Procedural Canvas texture synthesis for stucco, Art Deco facades, asphalt,
 * concrete sidewalks, and rippled coastal sand. Uses deterministic seeded RNG.
 */
import * as THREE from 'three';
import { PALETTE, WORLD_SEED } from '../core/Constants.js';
import { mulberry32, randRange } from '../utils/Random.js';

const createdTextures = new Set();

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function hexToRgb(hex) {
  return {
    r: (hex >> 16) & 0xff,
    g: (hex >> 8) & 0xff,
    b: hex & 0xff
  };
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function configureTexture(canvas, isColor, maxAnisotropy) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  createdTextures.add(tex);
  return tex;
}

function getAnisotropy(renderer) {
  return renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
}

/**
 * Generates seamless 512x512 stucco color + bump maps.
 * Noise is +/-5% around base brightness with faint horizontal/diagonal trowel streaks.
 */
export function makeStucco(hex, renderer, seedOffset = 101) {
  const size = 512;
  const rng = mulberry32(WORLD_SEED ^ (hex & 0xffffff) ^ seedOffset);
  const base = hexToRgb(hex);

  const colorCanvas = makeCanvas(size, size);
  const colorCtx = colorCanvas.getContext('2d');
  const colorImg = colorCtx.createImageData(size, size);

  const bumpCanvas = makeCanvas(size, size);
  const bumpCtx = bumpCanvas.getContext('2d');
  const bumpImg = bumpCtx.createImageData(size, size);

  const cd = colorImg.data;
  const bd = bumpImg.data;

  // Low-frequency trowel streaks mapped via periodic sine terms for seamless tiling.
  const streakCount = 8;
  const streaks = [];
  for (let i = 0; i < streakCount; i++) {
    streaks.push({
      fx: 1 + Math.floor(rng() * 3),
      fy: 3 + Math.floor(rng() * 6),
      phase: rng() * Math.PI * 2,
      amp: randRange(rng, 0.012, 0.025)
    });
  }

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      // Per-pixel brightness noise (~ +/-5%) plus faint trowel variation.
      const grain = (rng() * 2 - 1) * 0.05;
      let trowel = 0;
      for (let s = 0; s < streakCount; s++) {
        const st = streaks[s];
        trowel += Math.sin((u * st.fx + v * st.fy) * Math.PI * 2 + st.phase) * st.amp;
      }
      trowel /= streakCount * 0.45;

      const delta = grain + trowel;
      const factor = 1 + delta;

      cd[idx] = clampByte(base.r * factor);
      cd[idx + 1] = clampByte(base.g * factor);
      cd[idx + 2] = clampByte(base.b * factor);
      cd[idx + 3] = 255;

      const bumpVal = clampByte(128 + delta * 420);
      bd[idx] = bumpVal;
      bd[idx + 1] = bumpVal;
      bd[idx + 2] = bumpVal;
      bd[idx + 3] = 255;
    }
  }

  colorCtx.putImageData(colorImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  const aniso = getAnisotropy(renderer);
  return {
    map: configureTexture(colorCanvas, true, aniso),
    bumpMap: configureTexture(bumpCanvas, false, aniso)
  };
}

/**
 * Generates aligned 512x512 facade maps (4 bays x 2 floors = 12 m x 6.4 m).
 * Returns { map, roughnessMap, bumpMap } sharing identical pixel layout.
 */
export function makeFacade(hex, renderer, seedOffset = 202) {
  const size = 512;
  const baseStucco = makeStucco(hex, renderer, seedOffset);
  const base = hexToRgb(hex);
  const rng = mulberry32(WORLD_SEED ^ (hex & 0xffffff) ^ (seedOffset + 17));

  const colorCanvas = makeCanvas(size, size);
  const colorCtx = colorCanvas.getContext('2d');
  colorCtx.drawImage(baseStucco.map.image, 0, 0);

  const roughCanvas = makeCanvas(size, size);
  const roughCtx = roughCanvas.getContext('2d');
  // Base matte wall roughness ~ 0.90 (230 / 255).
  roughCtx.fillStyle = 'rgb(230, 230, 230)';
  roughCtx.fillRect(0, 0, size, size);

  const bumpCanvas = makeCanvas(size, size);
  const bumpCtx = bumpCanvas.getContext('2d');
  bumpCtx.drawImage(baseStucco.bumpMap.image, 0, 0);

  // Dispose temporary base canvases' textures since we copied their pixels into facade maps.
  baseStucco.map.dispose();
  createdTextures.delete(baseStucco.map);
  baseStucco.bumpMap.dispose();
  createdTextures.delete(baseStucco.bumpMap);

  const bays = 4;
  const floors = 2;
  const bayWidth = size / bays;     // 128 px = 3.0 m
  const floorHeight = size / floors; // 256 px = 3.2 m

  // Window geometry in pixels matching 1.4 m x 1.9 m in 12 m x 6.4 m tile.
  const winW = Math.round((1.4 / 12) * size); // 60 px
  const winH = Math.round((1.9 / 6.4) * size); // 152 px
  const framePad = 4;
  const ledgeH = 10; // ~0.125 m horizontal floor ledge

  const ledgeColor = `rgb(${clampByte(base.r * 1.09)}, ${clampByte(base.g * 1.09)}, ${clampByte(base.b * 1.09)})`;
  const frameColor = `rgb(${clampByte(base.r * 0.72)}, ${clampByte(base.g * 0.72)}, ${clampByte(base.b * 0.72)})`;

  for (let f = 0; f < floors; f++) {
    const floorTop = f * floorHeight;

    // Horizontal ledge line at the bottom of each floor.
    const ledgeY = floorTop + floorHeight - ledgeH;
    colorCtx.fillStyle = ledgeColor;
    colorCtx.fillRect(0, ledgeY, size, ledgeH);

    // Subtle underside shadow beneath the upper floor ledge.
    colorCtx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    colorCtx.fillRect(0, (ledgeY + ledgeH) % size, size, 3);

    roughCtx.fillStyle = 'rgb(195, 195, 195)';
    roughCtx.fillRect(0, ledgeY, size, ledgeH);

    bumpCtx.fillStyle = 'rgb(225, 225, 225)';
    bumpCtx.fillRect(0, ledgeY, size, ledgeH);

    for (let b = 0; b < bays; b++) {
      const winX = Math.round(b * bayWidth + (bayWidth - winW) * 0.5);
      const winY = floorTop + 42;

      // Recessed outer window reveal.
      colorCtx.fillStyle = frameColor;
      colorCtx.fillRect(winX - framePad, winY - framePad, winW + framePad * 2, winH + framePad * 2);

      // Dark teal glass with a subtle vertical sky-reflection gradient.
      const grad = colorCtx.createLinearGradient(0, winY, 0, winY + winH);
      const tintJitter = randRange(rng, -0.04, 0.04);
      grad.addColorStop(0, `rgb(${clampByte(42 + tintJitter * 80)}, ${clampByte(88 + tintJitter * 80)}, ${clampByte(94 + tintJitter * 80)})`);
      grad.addColorStop(1, 'rgb(16, 40, 44)');
      colorCtx.fillStyle = grad;
      colorCtx.fillRect(winX, winY, winW, winH);

      // Thin horizontal transom bar across upper third of glass.
      colorCtx.fillStyle = 'rgba(20, 44, 48, 0.85)';
      colorCtx.fillRect(winX, winY + Math.round(winH * 0.32), winW, 3);

      // Roughness map: glass ~0.15 (38 / 255) for crisp low-sun glint, frame ~0.65.
      roughCtx.fillStyle = 'rgb(166, 166, 166)';
      roughCtx.fillRect(winX - framePad, winY - framePad, winW + framePad * 2, winH + framePad * 2);
      roughCtx.fillStyle = 'rgb(38, 38, 38)';
      roughCtx.fillRect(winX, winY, winW, winH);

      // Bump map: beveled recess at frame, deep recess on glass.
      bumpCtx.fillStyle = 'rgb(84, 84, 84)';
      bumpCtx.fillRect(winX - framePad, winY - framePad, winW + framePad * 2, winH + framePad * 2);
      bumpCtx.fillStyle = 'rgb(32, 32, 32)';
      bumpCtx.fillRect(winX, winY, winW, winH);
    }
  }

  const aniso = getAnisotropy(renderer);
  return {
    map: configureTexture(colorCanvas, true, aniso),
    roughnessMap: configureTexture(roughCanvas, false, aniso),
    bumpMap: configureTexture(bumpCanvas, false, aniso)
  };
}

/**
 * Generates weathered 512x512 asphalt color + bump maps.
 * Designed to tile every 8 m across road surfaces.
 */
export function makeAsphalt(renderer) {
  const size = 512;
  const rng = mulberry32(WORLD_SEED ^ 0x415350);
  const base = hexToRgb(PALETTE.asphalt);

  const colorCanvas = makeCanvas(size, size);
  const colorCtx = colorCanvas.getContext('2d');
  const colorImg = colorCtx.createImageData(size, size);

  const bumpCanvas = makeCanvas(size, size);
  const bumpCtx = bumpCanvas.getContext('2d');
  const bumpImg = bumpCtx.createImageData(size, size);

  const cd = colorImg.data;
  const bd = bumpImg.data;

  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    const aggregate = (rng() * 2 - 1) * 10;
    const speckle = rng() > 0.96 ? 12 : 0;

    cd[idx] = clampByte(base.r + aggregate + speckle);
    cd[idx + 1] = clampByte(base.g + aggregate + speckle);
    cd[idx + 2] = clampByte(base.b + aggregate + speckle);
    cd[idx + 3] = 255;

    const bVal = clampByte(128 + aggregate * 4 + speckle * 2);
    bd[idx] = bVal;
    bd[idx + 1] = bVal;
    bd[idx + 2] = bVal;
    bd[idx + 3] = 255;
  }

  colorCtx.putImageData(colorImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  // A few lighter weathered repair patches.
  for (let p = 0; p < 5; p++) {
    const pw = randRange(rng, 28, 76);
    const ph = randRange(rng, 20, 56);
    const px = randRange(rng, 0, size - pw);
    const py = randRange(rng, 0, size - ph);
    colorCtx.fillStyle = `rgba(92, 92, 96, ${randRange(rng, 0.14, 0.28).toFixed(2)})`;
    colorCtx.fillRect(px, py, pw, ph);
    bumpCtx.fillStyle = 'rgba(145, 145, 145, 0.2)';
    bumpCtx.fillRect(px, py, pw, ph);
  }

  // Hairline surface cracks.
  colorCtx.strokeStyle = 'rgba(22, 22, 24, 0.55)';
  colorCtx.lineWidth = 1.2;
  bumpCtx.strokeStyle = 'rgba(50, 50, 50, 0.7)';
  bumpCtx.lineWidth = 1.5;

  for (let c = 0; c < 6; c++) {
    let cx = randRange(rng, 20, size - 20);
    let cy = randRange(rng, 20, size - 20);
    colorCtx.beginPath();
    bumpCtx.beginPath();
    colorCtx.moveTo(cx, cy);
    bumpCtx.moveTo(cx, cy);

    const steps = 8;
    for (let s = 0; s < steps; s++) {
      cx += randRange(rng, -24, 24);
      cy += randRange(rng, -24, 24);
      colorCtx.lineTo(cx, cy);
      bumpCtx.lineTo(cx, cy);
    }
    colorCtx.stroke();
    bumpCtx.stroke();
  }

  const aniso = getAnisotropy(renderer);
  return {
    map: configureTexture(colorCanvas, true, aniso),
    bumpMap: configureTexture(bumpCanvas, false, aniso)
  };
}

/**
 * Generates 256x256 concrete sidewalk maps with expansion joints every 128 px
 * and soft weathering stains. Tiled every 4 m.
 */
export function makeSidewalk(renderer) {
  const size = 256;
  const rng = mulberry32(WORLD_SEED ^ 0x534944);
  const base = hexToRgb(PALETTE.sidewalk);

  const colorCanvas = makeCanvas(size, size);
  const colorCtx = colorCanvas.getContext('2d');
  const colorImg = colorCtx.createImageData(size, size);

  const bumpCanvas = makeCanvas(size, size);
  const bumpCtx = bumpCanvas.getContext('2d');
  const bumpImg = bumpCtx.createImageData(size, size);

  const cd = colorImg.data;
  const bd = bumpImg.data;

  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    const grain = (rng() * 2 - 1) * 7;

    cd[idx] = clampByte(base.r + grain);
    cd[idx + 1] = clampByte(base.g + grain);
    cd[idx + 2] = clampByte(base.b + grain);
    cd[idx + 3] = 255;

    const bVal = clampByte(128 + grain * 4);
    bd[idx] = bVal;
    bd[idx + 1] = bVal;
    bd[idx + 2] = bVal;
    bd[idx + 3] = 255;
  }

  colorCtx.putImageData(colorImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  // Soft circular weathering stains.
  for (let s = 0; s < 10; s++) {
    const sx = randRange(rng, 0, size);
    const sy = randRange(rng, 0, size);
    const sr = randRange(rng, 14, 38);
    const grad = colorCtx.createRadialGradient(sx, sy, 2, sx, sy, sr);
    grad.addColorStop(0, 'rgba(95, 88, 76, 0.14)');
    grad.addColorStop(1, 'rgba(95, 88, 76, 0)');
    colorCtx.fillStyle = grad;
    colorCtx.beginPath();
    colorCtx.arc(sx, sy, sr, 0, Math.PI * 2);
    colorCtx.fill();
  }

  // Expansion joints every 128 px (0 and 128).
  const jointPositions = [0, 128];
  colorCtx.fillStyle = 'rgba(78, 74, 68, 0.72)';
  bumpCtx.fillStyle = 'rgb(36, 36, 36)';
  for (const pos of jointPositions) {
    colorCtx.fillRect(pos, 0, 3, size);
    colorCtx.fillRect(0, pos, size, 3);
    bumpCtx.fillRect(pos, 0, 3, size);
    bumpCtx.fillRect(0, pos, size, 3);
  }

  const aniso = getAnisotropy(renderer);
  return {
    map: configureTexture(colorCanvas, true, aniso),
    bumpMap: configureTexture(bumpCanvas, false, aniso)
  };
}

/**
 * Generates seamless 512x512 sand color + bump maps (tiled every 16 m).
 * Uses 3 integer-frequency sine ripples modulated by a periodic 128 px value-noise mask,
 * plus separate fine grain. When ripple is false, only grain and mask are applied.
 */
export function makeSand({ hex = PALETTE.sand, ripple = true } = {}, renderer = null) {
  const size = 512;
  const cellSize = 128;
  const grid = size / cellSize; // 4x4 periodic noise grid
  const rng = mulberry32(WORLD_SEED ^ 0x53414e ^ (hex & 0xffffff) ^ (ripple ? 1 : 0));
  const base = hexToRgb(hex);

  const colorCanvas = makeCanvas(size, size);
  const colorCtx = colorCanvas.getContext('2d');
  const colorImg = colorCtx.createImageData(size, size);

  const bumpCanvas = makeCanvas(size, size);
  const bumpCtx = bumpCanvas.getContext('2d');
  const bumpImg = bumpCtx.createImageData(size, size);

  const cd = colorImg.data;
  const bd = bumpImg.data;

  // Periodic 4x4 value-noise lattice so the mask wraps seamlessly at tile boundaries.
  const lattice = new Float32Array(grid * grid);
  for (let i = 0; i < lattice.length; i++) {
    lattice[i] = rng();
  }

  // Integer wave vectors on [0, 1) give ~3.9 m, ~4.4 m, and ~3.1 m wavelengths across a 16 m tile.
  const bands = [
    { a: 4, b: 1, phase: 0.4 },
    { a: 2, b: 3, phase: 1.7 },
    { a: 1, b: -5, phase: 2.9 }
  ];

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const gy = y / cellSize;
    const iy0 = Math.floor(gy) % grid;
    const iy1 = (iy0 + 1) % grid;
    const ty = gy - Math.floor(gy);
    const sy = ty * ty * (3 - 2 * ty);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const gx = x / cellSize;
      const ix0 = Math.floor(gx) % grid;
      const ix1 = (ix0 + 1) % grid;
      const tx = gx - Math.floor(gx);
      const sx = tx * tx * (3 - 2 * tx);

      const n00 = lattice[iy0 * grid + ix0];
      const n10 = lattice[iy0 * grid + ix1];
      const n01 = lattice[iy1 * grid + ix0];
      const n11 = lattice[iy1 * grid + ix1];
      const nx0 = n00 + (n10 - n00) * sx;
      const nx1 = n01 + (n11 - n01) * sx;
      const noise01 = nx0 + (nx1 - nx0) * sy;

      // Mask in [0.25, 1.0] fades ripple bands in and out across the tile.
      const mask = 0.25 + 0.75 * noise01;

      let rippleHeight = 0;
      if (ripple) {
        let sum = 0;
        for (let i = 0; i < bands.length; i++) {
          const band = bands[i];
          sum += Math.sin(Math.PI * 2 * (band.a * u + band.b * v) + band.phase);
        }
        // +/-0.12 height amplitude modulated by the periodic mask.
        rippleHeight = (sum / bands.length) * 0.12 * mask;
      }

      // Separate +/-0.04 fine grain noise.
      const grain = (rng() * 2 - 1) * 0.04;
      const height01 = Math.max(0, Math.min(1, 0.5 + rippleHeight + grain));

      // Color brightness varies +/-4% using the same mask, plus subtle fine grain.
      const colorFactor = 1 + (noise01 * 2 - 1) * 0.04 + grain * 0.5;
      const idx = (y * size + x) * 4;

      cd[idx] = clampByte(base.r * colorFactor);
      cd[idx + 1] = clampByte(base.g * colorFactor);
      cd[idx + 2] = clampByte(base.b * colorFactor);
      cd[idx + 3] = 255;

      const bVal = clampByte(height01 * 255);
      bd[idx] = bVal;
      bd[idx + 1] = bVal;
      bd[idx + 2] = bVal;
      bd[idx + 3] = 255;
    }
  }

  colorCtx.putImageData(colorImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  const aniso = getAnisotropy(renderer);
  return {
    map: configureTexture(colorCanvas, true, aniso),
    bumpMap: configureTexture(bumpCanvas, false, aniso)
  };
}

export function disposeAllProceduralTextures() {
  for (const tex of createdTextures) {
    tex.dispose();
  }
  createdTextures.clear();
}
