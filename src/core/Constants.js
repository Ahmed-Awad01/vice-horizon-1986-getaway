/**
 * Shared world coordinate invariants, layout dimensions, and 1986 coastal palette.
 * Right-handed, Y-up, 1 unit = 1 meter. East is +X, North is -Z, ground is y = 0.
 */

export const WORLD_SEED = 19860814;

export const WORLD_BOUNDS = {
  minX: -100,
  maxX: 150,
  minZ: -127,
  maxZ: 127
};

export const STREETS = {
  nsCentersX: [-90, -30, 30],
  nsWidth: 14,
  oceanDriveX: 100,
  oceanDriveWidth: 24,
  oceanDriveMedianWidth: 4,
  ewCentersZ: [-120, -60, 0, 60, 120],
  ewWidth: 14,
  ewSpanX: { min: -97, max: 112 },
  nsSpanZ: { min: -127, max: 127 },
  surfaceY: 0.01,
  markingY: 0.02,
  asphaltTileSize: 8
};

export const LOTS = {
  centersX: [-60, 0, 60],
  centersZ: [-90, -30, 30, 90],
  size: 46,
  sidewalkBorderWidth: 2,
  sidewalkHeight: 0.15,
  buildableSize: 42,
  sidewalkTileSize: 4,
  hotelColumnX: 60,
  openLots: [
    { x: 0, z: 30 },
    { x: -60, z: -30 }
  ]
};

export const COAST = {
  basePlaneSize: 2000,
  basePlaneY: -0.05,
  beachStartX: 116,
  shorelineX: 150,
  oceanEndX: 700,
  waterY: -0.4,
  sandTileSize: 16
};

export const BUILDING = {
  floorHeight: 3.2,
  parapetHeight: 0.8,
  facadeTileWidth: 12,
  facadeTileHeight: 6.4,
  minFootprint: 34,
  maxFootprint: 40,
  maxJitter: 2
};

export const PALETTE = {
  stucco: {
    cream: 0xf2e3c6,
    coral: 0xe28f78,
    mint: 0xa9d6c4,
    peach: 0xf3c7a6,
    fadedWhite: 0xf0ebe0
  },
  trimTeal: 0x2f6f73,
  roofCap: 0xe6dfd2,
  asphalt: 0x4e535a,
  sidewalk: 0xc8c0b2,
  sand: 0xe6d1ae,
  outerGround: 0xbcb098,
  oceanPlaceholder: 0x226872,
  laneWhite: 0xebe6dc,
  laneYellow: 0xdfc178,
  neonPink: 0xc46e80,
  neonCyan: 0x4e9694,
  neonAmber: 0xc99c66,
  neonPurple: 0x7d739e
};

export const SKY = {
  horizon: 0xebd2bc,
  midSunset: 0xbca2ab,
  zenith: 0x55779d,
  fogDensity: 0.00155,
  domeRadius: 950
};

export const LIGHTING = {
  sunColor: 0xffe2c2,
  sunIntensity: 2.35,
  // Normalized direction from scene target toward late-afternoon west-southwest sun (~24 deg elevation).
  sunDirection: { x: -0.72, y: 0.41, z: 0.56 },
  sunTarget: { x: 20, y: 0, z: 0 },
  sunDistance: 260,
  shadowMapSize: 2048,
  shadowFrustumHalfSize: 150,
  shadowNear: 1,
  shadowFar: 540,
  shadowBias: -0.00035,
  shadowNormalBias: 0.05,
  hemiSkyColor: 0xb2c8e0,
  hemiGroundColor: 0x9c8e7e,
  hemiIntensity: 1.38
};

export const RENDERER = {
  maxPixelRatio: 2,
  toneMappingExposure: 1.0,
  maxFrameDelta: 0.05
};

export const POSTFX = {
  enabled: false,
  bloomThreshold: 1.0,
  bloomStrength: 0.0,
  bloomRadius: 0.0
};

export const ENVIRONMENT = {
  intensity: 0.62
};

export const CAR = {
  length: 4.55,
  width: 1.94,
  wheelbase: 2.66,
  frontAxleZ: -1.33,
  rearAxleZ: 1.33,
  track: 1.62,
  halfTrack: 0.81,
  wheelRadius: 0.34,
  wheelWidth: 0.27,
  // Classic 1980s pearl white with restrained coral-crimson trim stripe
  paintColor: 0xf2ece4,
  accentColor: 0xc25464,
  headlightOffset: { x: 0.64, y: 0.62, z: -2.18 },

  // Physics (arcade dynamic model with lateral slip velocity & counter-steer assist)
  physicsStep: 1 / 120,
  maxSpeed: 44,
  reverseMax: 15,
  engineAccel: 28,
  lowEndTorqueBoost: 1.32,
  brakeDecel: 44,
  rollingDrag: 1.8,
  aeroDrag: 0.009,
  coastBrake: 2.4,
  handbrakeDecel: 14,
  handbrakeMinSpeed: 5.5,

  // Grip & drifting
  lateralGrip: 9.8,
  driftLateralGrip: 2.35,
  gripRecoveryRate: 4.8,
  steerMaxLowSpeed: 0.62,
  steerMaxHighSpeed: 0.30,
  steerRate: 4.8,
  steerReturnRate: 7.4,
  turnAuthority: 2.65,
  driftYawGain: 1.52,
  counterSteerAssist: 0.45,
  angularDamping: 5.2,
  driftMinAngleRad: 0.14,

  // Turbo boost meter
  turboMax: 100,
  turboDrainRate: 30,
  turboRegenRate: 16,
  turboDriftRegenRate: 22,
  turboMinToStart: 12,

  // Suspension & body dynamics
  pitchAccelGain: 0.0042,
  rollLateralGain: 0.0048,
  suspensionSpring: 9.5,
  suspensionDamp: 0.78,
  maxPitch: 0.055,
  maxRoll: 0.085,
  maxHeave: 0.045,

  // Ocean Drive is 24 m wide centered at x = 100 with a 4 m median; lane centers are 88, 94, 106, 112.
  spawn: { x: 94, z: 60, yaw: 0 },
  shadowSnapMeters: 2
};

export const CAMERA = {
  modes: ['chase', 'hood', 'topdown'],
  baseFov: 56,
  maxSpeedFovBonus: 9,
  boostFov: 74,
  fovLerpRate: 7.5,
  modeBlendRate: 8.5,
  chase: {
    offset: { x: 0, y: 3.9, z: 8.8 },
    lookForward: 5.2,
    lookHeight: 1.15,
    posLerpRate: 8.5,
    lookLerpRate: 11.5,
    driftYawFollow: 0.32
  },
  hood: {
    offset: { x: 0, y: 1.16, z: -0.45 },
    lookForward: 22.0,
    lookHeight: 0.96,
    pitchDamp: 0.35,
    rollDamp: 0.28
  },
  topdown: {
    height: 76,
    lookAhead: 8.0,
    posLerpRate: 6.5,
    fov: 50
  }
};

export const HUD = {
  totalBriefcases: 4,
  initialTimerSeconds: 160,
  maxWantedStars: 5
};

export const RADAR = {
  sizePx: 184,
  rangeMeters: 138
};

export const OCEAN = {
  segmentsX: 112,
  segmentsZ: 140,
  deepColor: 0x164a5d,
  shallowColor: 0x2c838a,
  foamColor: 0xf4ede4,
  fresnelBias: 0.06,
  fresnelPower: 4.0,
  sunSpecularStrength: 0.36,
  sunShininess: 118.0
};

export const BEACON = {
  briefcaseLocations: [
    { x: 0, z: 30 },
    { x: -60, z: -30 },
    { x: 30, z: -90 },
    { x: -30, z: 90 }
  ],
  extractionLocation: { x: 140, z: -104 },
  briefcaseColor: 0xe2bc78,
  extractionColor: 0x56b5b0,
  beamRadius: 1.45,
  beamHeight: 18.0,
  extractionRadius: 5.0,
  extractionHeight: 16.0
};

export const GAMEPLAY = {
  durationSeconds: 160,
  carCollisionRadius: 1.38,
  collisionRestitution: 0.22,
  collisionSlideFriction: 0.72,
  boostSpeedMult: 1.32,
  boostAccelMult: 1.55
};

export const BRIEFCASE = {
  pickupRadius: 3.1,
  hoverHeight: 0.95,
  spinSpeed: 2.0,
  bobAmplitude: 0.18,
  bobSpeed: 2.8
};

export const POLICE = {
  maxCruisers: 5,
  maxSpeed: 38,
  accel: 26,
  brakeDecel: 34,
  turnRate: 3.6,
  collisionRadius: 1.42,
  interceptRadius: 5.6,
  bustedHoldSeconds: 2.8,
  lightFlashHz: 5.2,
  spawnPoints: [
    { x: -30, z: -60, yaw: Math.PI },
    { x: 30, z: -120, yaw: Math.PI },
    { x: -90, z: 60, yaw: 0 },
    { x: 30, z: 120, yaw: 0 },
    { x: -90, z: -120, yaw: Math.PI * 0.5 }
  ]
};

export const AUDIO = {
  masterGain: 0.24,
  engineBaseHz: 55,
  engineMaxHz: 195
};

export const LEVELS = [
  {
    id: 1,
    name: 'Ocean Drive',
    difficulty: 'EASY',
    timerSeconds: 165,
    briefcasesRequired: 4,
    initialWanted: 1,
    maxWanted: 2,
    maxCruisers: 2,
    cruiserSpeedMult: 0.90,
    cruiserTurnMult: 1.0,
    cruiserAggression: 0.85,
    bustRadius: 5.4,
    bustTime: 3.8,
    bustMaxSpeed: 22,
    collisionPenaltySec: 0
  },
  {
    id: 2,
    name: 'Heat Rising',
    difficulty: 'MEDIUM',
    timerSeconds: 130,
    briefcasesRequired: 4,
    initialWanted: 2,
    maxWanted: 3,
    maxCruisers: 3,
    cruiserSpeedMult: 1.05,
    cruiserTurnMult: 1.18,
    cruiserAggression: 1.12,
    bustRadius: 6.0,
    bustTime: 2.65,
    bustMaxSpeed: 27,
    collisionPenaltySec: 1.0
  },
  {
    id: 3,
    name: 'Midnight Lockdown',
    difficulty: 'HARD',
    timerSeconds: 105,
    briefcasesRequired: 4,
    initialWanted: 3,
    maxWanted: 5,
    maxCruisers: 5,
    cruiserSpeedMult: 1.18,
    cruiserTurnMult: 1.35,
    cruiserAggression: 1.35,
    bustRadius: 6.6,
    bustTime: 1.95,
    bustMaxSpeed: 31,
    collisionPenaltySec: 2.0
  }
];
