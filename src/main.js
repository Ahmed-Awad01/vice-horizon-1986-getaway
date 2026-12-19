/**
 * Application entry point for Vice Horizon: 1986 Getaway.
 * Wires WebGL 2 renderer, subtle UnrealBloomPass post-processing, PMREM environment,
 * procedural 1986 Miami city, sculpted exotic sports coupe with drift VFX & collisions,
 * CameraRig, Briefcases, coordinated PursuitManager, SoundEngine, GameController, HUD, and RadarMinimap.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { createSoundEngine } from './audio/SoundEngine.js';
import { createCameraRig } from './camera/CameraRig.js';
import { CAMERA, CAR, POSTFX, RENDERER } from './core/Constants.js';
import { assertWebGL2Available, installGlobalErrorHandlers } from './core/ErrorHarness.js';
import { attachResizeHandler, createRenderer } from './core/RendererSetup.js';
import { createVehicleVfx } from './effects/VehicleVfx.js';
import { createBriefcaseManager } from './entities/Briefcase.js';
import { createGameController } from './game/GameController.js';
import { createPursuitManager } from './game/PursuitManager.js';
import { disposeAllProceduralTextures } from './textures/ProceduralTextures.js';
import { createGameHud } from './ui/GameHud.js';
import { createRadarMinimap } from './ui/RadarMinimap.js';
import { createCar } from './vehicle/Car.js';
import { createCarController } from './vehicle/CarController.js';
import { buildEnvironment } from './world/Environment.js';
import { createLighting } from './world/Lighting.js';
import { createSky } from './world/Sky.js';
import { buildWorld } from './world/World.js';

installGlobalErrorHandlers();

function formatCameraLabel(mode) {
  if (mode === 'hood') return 'HOOD';
  if (mode === 'topdown') return 'TOP-DOWN';
  return 'CHASE';
}

if (assertWebGL2Available()) {
  console.log(`THREE.REVISION: ${THREE.REVISION}`);

  const container = document.getElementById('app');
  const hudEl = document.getElementById('hud');
  const radarEl = document.getElementById('radar-minimap');

  const renderer = createRenderer(container);
  const scene = new THREE.Scene();

  const width = container.clientWidth || window.innerWidth;
  const height = Math.max(container.clientHeight || window.innerHeight, 1);
  const camera = new THREE.PerspectiveCamera(CAMERA.baseFov, width / height, 0.5, 1300);

  // Subtle UnrealBloomPass post-processing for Miami neon signs, taillights, lightbars & sunset glints.
  let composer = null;
  let bloomPass = null;
  const sceneStats = { calls: 0, triangles: 0 };
  if (POSTFX.enabled) {
    try {
      const renderTarget = new THREE.WebGLRenderTarget(width, height, {
        type: THREE.HalfFloatType,
        samples: 2
      });
      composer = new EffectComposer(renderer, renderTarget);
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(width, height);
      const renderPass = new RenderPass(scene, camera);
      const origRenderPass = renderPass.render.bind(renderPass);
      renderPass.render = (r, wb, rb, dt, ma) => {
        origRenderPass(r, wb, rb, dt, ma);
        sceneStats.calls = r.info.render.calls;
        sceneStats.triangles = r.info.render.triangles;
      };
      composer.addPass(renderPass);
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        POSTFX.bloomStrength,
        POSTFX.bloomRadius,
        POSTFX.bloomThreshold
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    } catch (err) {
      console.warn('Post-processing disabled, falling back to direct render:', err);
      composer = null;
    }
  }

  const detachResize = attachResizeHandler(renderer, camera, container);
  let game = null;
  const hud = createGameHud(renderer, hudEl, {
    onSelectLevel: (levelId) => {
      if (game) game.startGame(levelId);
    }
  });
  const radar = createRadarMinimap(radarEl);
  const sound = createSoundEngine();

  const lighting = createLighting(scene);
  const sky = createSky(scene, lighting.sunDir);
  const environment = buildEnvironment(renderer, scene, sky);
  const world = buildWorld(scene, renderer, lighting.sunDir);
  radar.setWorldData(world);

  const car = createCar();
  scene.add(car.root);
  const chassis = car.root.getObjectByName('Chassis');
  const vfx = createVehicleVfx(scene);
  const cameraRig = createCameraRig(camera);

  const carController = createCarController(car.root, CAR.spawn, {
    colliders: world.colliders,
    onCollide: (impactSpeed, hitInfo) => {
      sound.playCollision(impactSpeed);
      cameraRig.addShake(Math.min(0.45, impactSpeed * 0.022));
      if (hitInfo) {
        vfx.emitSparks(hitInfo.x, hitInfo.z, hitInfo.nx, hitInfo.nz, impactSpeed);
      }
      if (game) game.applyCollisionPenalty();
    }
  });

  const briefcases = createBriefcaseManager(scene);
  const pursuit = createPursuitManager(scene, world.colliders);

  game = createGameController({
    world,
    carController,
    cameraRig,
    briefcases,
    pursuit,
    sound,
    hud,
    radar,
    vfx
  });

  const initialState = carController.getState();
  lighting.followTarget(initialState.x, initialState.z, CAR.shadowSnapMeters);

  // OrbitControls debug escape hatch (toggled via O).
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.enabled = false;
  let useOrbitCamera = false;

  const onResize = () => {
    radar.resize();
    if (composer) {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(container.clientHeight || window.innerHeight, 1);
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(w, h);
    }
  };
  window.addEventListener('resize', onResize);

  function selectCameraMode(mode) {
    useOrbitCamera = false;
    controls.enabled = false;
    const active = cameraRig.setMode(mode, carController.getState());
    hud.setCameraLabel(formatCameraLabel(active));
  }

  const onKeyDown = (event) => {
    if (event.repeat) return;

    // Allow starting directly from title screen with Enter or Space.
    if (game.isTitle() && (event.code === 'Enter' || event.code === 'Space')) {
      event.preventDefault();
      game.startGame(game.getLevelId());
      return;
    }

    // Shift+1/2/3 switches difficulty level directly.
    if (event.shiftKey) {
      if (event.code === 'Digit1') { game.startGame(1); return; }
      if (event.code === 'Digit2') { game.startGame(2); return; }
      if (event.code === 'Digit3') { game.startGame(3); return; }
    }

    const key = event.key.toLowerCase();
    if (key === 'h') {
      const visible = hud.toggle();
      radar.setVisible(visible && !game.isTitle());
    } else if (key === 'm') {
      const muted = sound.toggleMute();
      console.log(`Audio muted: ${muted}`);
    } else if (key === 'l') {
      const mode = lighting.cycleLightingMode();
      console.log(`Lighting debug mode: ${mode}`);
    } else if (key === 'r' && !game.isTitle()) {
      game.reset();
    } else if (key === 'c') {
      useOrbitCamera = false;
      controls.enabled = false;
      const active = cameraRig.cycleMode(carController.getState());
      hud.setCameraLabel(formatCameraLabel(active));
    } else if (key === '1') {
      selectCameraMode('chase');
    } else if (key === '2') {
      selectCameraMode('hood');
    } else if (key === '3') {
      selectCameraMode('topdown');
    } else if (key === 'o') {
      useOrbitCamera = !useOrbitCamera;
      controls.enabled = useOrbitCamera;
      if (useOrbitCamera) {
        const s = carController.getState();
        camera.up.set(0, 1, 0);
        controls.target.set(s.x, 1.2, s.z);
        controls.update();
        hud.setCameraLabel('ORBIT');
      } else {
        cameraRig.snapToCar(carController.getState());
        hud.setCameraLabel(formatCameraLabel(cameraRig.getMode()));
      }
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const timer = new THREE.Timer();
  timer.connect(document);
  let rafId = 0;
  let loggedFirstFrame = false;

  function logFirstFrameDiagnostics() {
    const fogHex = scene.fog.color.getHexString();
    console.info(
      `[Diagnostics] postFX=${Boolean(composer)}, render.calls=${renderer.info.render.calls}, ` +
      `tris=${renderer.info.render.triangles}, fog=#${fogHex}`
    );
  }

  function animate() {
    rafId = requestAnimationFrame(animate);
    timer.update();
    const delta = Math.min(Math.max(timer.getDelta(), 0), RENDERER.maxFrameDelta);

    const playing = game.isPlaying();
    const onTitle = game.isTitle();

    if (playing) {
      carController.update(delta);
    }
    const carState = carController.getState();

    game.update(delta);
    car.updateVisuals(delta, carState);
    vfx.update(delta, playing ? carState : null, camera);
    world.update(delta, {
      fogColor: scene.fog.color,
      fogDensity: scene.fog.density
    });
    lighting.followTarget(carState.x, carState.z, CAR.shadowSnapMeters);

    cameraRig.setBoostActive(carState.boostActive);

    if (useOrbitCamera) {
      controls.update();
    } else if (!onTitle) {
      cameraRig.update(delta, carState, chassis ? chassis.rotation : undefined);
    }

    sky.update(camera.position, delta);

    if (composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
      sceneStats.calls = renderer.info.render.calls;
      sceneStats.triangles = renderer.info.render.triangles;
    }

    if (!loggedFirstFrame) {
      loggedFirstFrame = true;
      logFirstFrameDiagnostics();
    }
    hud.update(delta, carState, sceneStats);
    radar.setVisible(hud.isVisible() && !onTitle);
    if (!onTitle) {
      radar.render(carState, delta);
    }
  }

  animate();

  window.addEventListener('beforeunload', () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', onResize);
    detachResize();
    timer.dispose();
    controls.dispose();
    carController.dispose();
    vfx.dispose();
    pursuit.dispose();
    briefcases.dispose();
    sound.dispose();
    car.dispose();
    radar.dispose();
    hud.dispose();
    world.dispose();
    environment.dispose();
    sky.dispose();
    lighting.dispose();
    if (composer) composer.dispose();
    disposeAllProceduralTextures();
    renderer.dispose();
  });
}
