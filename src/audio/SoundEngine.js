/**
 * Procedural Web Audio API synthesizer:
 * - Dual-oscillator sports car engine with RPM/gear modulation & low-pass sweep
 * - Turbo boost air whoosh
 * - Tire squeal during drifting / hard braking
 * - Distance-attenuated VCPD two-tone wailing siren
 * - Metallic collision crunch, retro 80s briefcase pickup arpeggio, win/lose stingers
 * Unlocks safely on first user gesture; M toggles mute.
 */
import { AUDIO, CAR } from '../core/Constants.js';

export function createSoundEngine() {
  let ctx = null;
  let masterGain = null;
  let engineOsc1 = null;
  let engineOsc2 = null;
  let engineFilter = null;
  let engineGain = null;
  let sirenOsc = null;
  let sirenGain = null;
  let tireGain = null;
  let tireFilter = null;
  let turboGain = null;
  let noiseBuffer = null;

  let muted = false;
  let unlocked = false;
  let sirenPhase = 0;

  function createNoiseBuffer(audioCtx) {
    const length = audioCtx.sampleRate * 1.5;
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function unlock() {
    if (unlocked) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : AUDIO.masterGain;
      masterGain.connect(ctx.destination);

      noiseBuffer = createNoiseBuffer(ctx);

      // Dual-oscillator retro V8/flat-12 engine hum
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      engineFilter.Q.value = 2.0;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;

      engineOsc1 = ctx.createOscillator();
      engineOsc1.type = 'sawtooth';
      engineOsc1.frequency.value = AUDIO.engineBaseHz;

      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'triangle';
      engineOsc2.frequency.value = AUDIO.engineBaseHz * 1.505;

      engineOsc1.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(masterGain);
      engineOsc1.start();
      engineOsc2.start();

      // Continuous tire squeal noise loop
      const tireNoise = ctx.createBufferSource();
      tireNoise.buffer = noiseBuffer;
      tireNoise.loop = true;

      tireFilter = ctx.createBiquadFilter();
      tireFilter.type = 'bandpass';
      tireFilter.frequency.value = 1480;
      tireFilter.Q.value = 7.5;

      tireGain = ctx.createGain();
      tireGain.gain.value = 0;

      tireNoise.connect(tireFilter);
      tireFilter.connect(tireGain);
      tireGain.connect(masterGain);
      tireNoise.start();

      // Turbo boost air whoosh loop
      const turboNoise = ctx.createBufferSource();
      turboNoise.buffer = noiseBuffer;
      turboNoise.loop = true;

      const turboFilter = ctx.createBiquadFilter();
      turboFilter.type = 'bandpass';
      turboFilter.frequency.value = 920;
      turboFilter.Q.value = 1.8;

      turboGain = ctx.createGain();
      turboGain.gain.value = 0;

      turboNoise.connect(turboFilter);
      turboFilter.connect(turboGain);
      turboGain.connect(masterGain);
      turboNoise.start();

      // Distance-responsive VCPD siren oscillator
      sirenGain = ctx.createGain();
      sirenGain.gain.value = 0;

      sirenOsc = ctx.createOscillator();
      sirenOsc.type = 'triangle';
      sirenOsc.frequency.value = 660;
      sirenOsc.connect(sirenGain);
      sirenGain.connect(masterGain);
      sirenOsc.start();

      unlocked = true;
    } catch {
      // Fail silently when audio is unavailable.
    }
  }

  function onFirstGesture() {
    unlock();
  }

  window.addEventListener('keydown', onFirstGesture, { once: true });
  window.addEventListener('pointerdown', onFirstGesture, { once: true });

  function update(dt, carStateOrSpeed, wantedLevel = 0, active = true, nearestCruiserDist = Infinity) {
    if (!ctx || !unlocked) return;
    try {
      const now = ctx.currentTime;
      const isObj = typeof carStateOrSpeed === 'object' && carStateOrSpeed !== null;
      const speed = isObj ? (carStateOrSpeed.totalSpeed ?? Math.abs(carStateOrSpeed.speed || 0)) : Math.abs(carStateOrSpeed || 0);
      const rpm = isObj ? (carStateOrSpeed.rpm ?? Math.min(1, speed / CAR.maxSpeed)) : Math.min(1, speed / CAR.maxSpeed);
      const isDrifting = isObj ? Boolean(carStateOrSpeed.isDrifting) : false;
      const boostActive = isObj ? Boolean(carStateOrSpeed.boostActive) : false;
      const speedRatio = Math.min(1, speed / CAR.maxSpeed);

      if (engineOsc1 && engineOsc2 && engineGain && engineFilter) {
        const baseFreq = AUDIO.engineBaseHz + rpm * (AUDIO.engineMaxHz - AUDIO.engineBaseHz) + (boostActive ? 38 : 0);
        engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
        engineOsc2.frequency.setTargetAtTime(baseFreq * 1.505, now, 0.05);
        engineFilter.frequency.setTargetAtTime(240 + rpm * 720 + (boostActive ? 450 : 0), now, 0.06);
        engineGain.gain.setTargetAtTime(active ? 0.075 + speedRatio * 0.11 + (boostActive ? 0.05 : 0) : 0.0, now, 0.08);
      }

      if (tireGain && tireFilter) {
        const squealLevel = active && isDrifting ? Math.min(0.14, 0.05 + speedRatio * 0.09) : 0;
        tireGain.gain.setTargetAtTime(squealLevel, now, 0.05);
        tireFilter.frequency.setTargetAtTime(1320 + speedRatio * 340, now, 0.08);
      }

      if (turboGain) {
        turboGain.gain.setTargetAtTime(active && boostActive ? 0.11 : 0, now, 0.06);
      }

      if (sirenOsc && sirenGain) {
        if (active && wantedLevel > 0) {
          const proximity = Number.isFinite(nearestCruiserDist)
            ? Math.max(0.18, Math.min(1.0, 1.0 - (nearestCruiserDist - 8) / 95))
            : 0.45;
          const rate = 2.8 + proximity * 3.4;
          sirenPhase += dt * rate;
          const wail = 620 + Math.sin(sirenPhase) * 195;
          sirenOsc.frequency.setTargetAtTime(wail, now, 0.04);
          sirenGain.gain.setTargetAtTime((0.02 + wantedLevel * 0.008) * proximity * 1.65, now, 0.06);
        } else {
          sirenGain.gain.setTargetAtTime(0, now, 0.1);
        }
      }
    } catch {
      // Ignore transient Web Audio errors.
    }
  }

  function playPickup() {
    if (!ctx || !unlocked || muted) return;
    try {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.06);
        g.gain.setValueAtTime(0.001, now + i * 0.06);
        g.gain.exponentialRampToValueAtTime(0.18, now + i * 0.06 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.28);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.30);
      });
    } catch {}
  }

  function playCollision(impactSpeed = 8) {
    if (!ctx || !unlocked || muted) return;
    try {
      const now = ctx.currentTime;
      const strength = Math.min(1, Math.max(0.22, impactSpeed / 24));
      // Low chassis thud
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.16);
      g.gain.setValueAtTime(0.34 * strength, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.19);

      // Metallic crunch burst
      if (noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const flt = ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.value = 640 + strength * 400;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.24 * strength, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        src.connect(flt);
        flt.connect(ng);
        ng.connect(masterGain);
        src.start(now);
        src.stop(now + 0.15);
      }
    } catch {}
  }

  function playEndStinger(won) {
    if (!ctx || !unlocked || muted) return;
    try {
      const now = ctx.currentTime;
      const notes = won ? [392.0, 493.88, 587.33, 783.99] : [261.63, 233.08, 196.0, 146.83];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = won ? 'sawtooth' : 'triangle';
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = won ? 1600 : 700;
        osc.frequency.setValueAtTime(f, now + i * 0.11);
        g.gain.setValueAtTime(0.001, now + i * 0.11);
        g.gain.exponentialRampToValueAtTime(0.16, now + i * 0.11 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.48);
        osc.connect(flt);
        flt.connect(g);
        g.connect(masterGain);
        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.5);
      });
    } catch {}
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : AUDIO.masterGain, ctx.currentTime, 0.02);
    }
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  return {
    unlock,
    update,
    playPickup,
    playCollision,
    playEndStinger,
    toggleMute,
    setMuted,
    isMuted: () => muted,
    dispose() {
      window.removeEventListener('keydown', onFirstGesture);
      window.removeEventListener('pointerdown', onFirstGesture);
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
      unlocked = false;
    }
  };
}
