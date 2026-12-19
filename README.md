# Vice Horizon: 1986 Getaway

**CSC-317 Computer Graphics — Final Project**  
A real-time 3D arcade driving and police-pursuit game built with Three.js (r187), WebGL 2, custom GLSL shaders, JavaScript ES modules, and Vite 8.

## Game Overview

Drive a custom-sculpted 1986 Miami exotic sports coupe across a palm-lined coastal city at golden-hour sunset. Collect all four briefcases before the timer runs out, evade coordinated VCPD cruisers through city streets, and escape to the **DR HATABA** Marina Extraction Zone where a getaway speedboat waits by the pier.

## Requirements

- Node.js **20.19+** or **22.12+** (required by Vite 8).
- npm (included with Node.js).
- A modern browser with **WebGL 2** support and hardware acceleration enabled.

## Install and Run

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

Production build & preview:

```bash
npm run build
npm run preview
```

## Controls

| Input | Action |
| --- | --- |
| `W` / `Arrow Up` | Accelerate |
| `S` / `Arrow Down` | Brake, then reverse |
| `A` / `Arrow Left` | Steer left |
| `D` / `Arrow Right` | Steer right |
| `Space` | Handbrake / Drift (recharges turbo faster) |
| `Shift` (while accelerating) | Turbo boost (uses rechargeable turbo meter) |
| `Enter` / `Space` (on Start Screen) | Launch getaway |
| `C` | Cycle Chase → Hood → Top-Down camera |
| `1` / `2` / `3` | Select Chase / Hood / Top-Down camera |
| `O` | Toggle debug Orbit camera |
| Mouse drag / wheel | Orbit / zoom while Orbit camera is enabled |
| `Shift + 1` / `2` / `3` | Jump to Level 1 / 2 / 3 |
| `R` | Restart the current run |
| `L` | Cycle Sun + Hemisphere / Sun only / Hemisphere only lighting |
| `M` | Toggle Web Audio mute |
| `H` | Toggle HUD and radar minimap |

Difficulty levels can also be picked directly from the Start Screen cards, HUD `L1–L3` buttons, or end-of-run overlay.

## Gameplay Objective

1. Collect all four briefcases marked by animated vertical beacon columns, top-center compass arrow, and radar diamonds.
2. Each briefcase raises your Wanted Level and dispatches additional VCPD cruisers with coordinated interception roles.
3. Escape using high-speed corners, handbrake drifting, and turbo boost while managing the countdown timer.
4. Once all four cases are collected, race to the glowing **DR HATABA** Marina Extraction Zone and pier on the northeast beachfront.

### Difficulty Levels

| Level | Name | Difficulty | Time | Start Wanted | Max VCPD | Arrest Window | Collision Penalty |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | Ocean Drive | Easy | 165 s | 1 star | 2 cruisers | 3.80 s | None |
| 2 | Heat Rising | Medium | 130 s | 2 stars | 3 cruisers | 2.65 s | −1.0 s |
| 3 | Midnight Lockdown | Hard | 105 s | 3 stars | 5 cruisers | 1.95 s | −2.0 s |

## Major Upgrades & Graphics Features

- **Frame-rate-independent arcade vehicle physics (`src/vehicle/CarController.js`):**
  - Fixed-timestep physics accumulator (`120 Hz`) so handling stays identical across refresh rates.
  - Speed-dependent steering lock, torque-curve acceleration, rolling resistance, and quadratic aerodynamic drag.
  - Local forward/lateral velocity decomposition for real slip-angle drifting, smooth grip recovery, and counter-steer assist.
  - Rechargeable turbo boost meter (drifting refills turbo faster) with speed-rush FOV & exhaust flames.
  - Spring-damper chassis pitch, roll, and vertical heave decoupled from ground-planted steering/spinning wheels.
  - Wall-sliding circle-vs-AABB collision response with spark bursts and camera shake.
- **Coordinated VCPD Police AI (`src/game/PursuitManager.js`, `src/game/RoadGraph.js`, `src/entities/PoliceCruiser.js`):**
  - Real shortest-path BFS navigation over the 20-intersection street grid with line-of-sight corner cutting and 7-feeler local obstacle avoidance.
  - Displacement-based stuck detection and reverse-pivot recovery.
  - Up to 5 cruisers with tactical roles: **Pursuer**, **Interceptor**, **Flanker L**, **Flanker R**, and **Escape-Route Blocker**.
  - Compound close-range arrest pressure (surround bonus for multiple cruisers, speed-scaled capture meter that never makes a moving player completely immune).
  - Upgraded 1986 two-tone navy/white VCPD cruiser model with push-bar bumper, tinted greenhouse, flashing red/blue lightbars, suspension pitch/roll, and dynamic `PointLight`.
- **1986 Exotic Sports Coupe (`src/vehicle/Car.js`, `src/vehicle/CarMaterials.js`):**
  - Sculpted beveled widebody wedge fuselage, fender haunches, Testarossa-style side intake strakes, rear engine deck louvers, flying buttresses, pedestal rear wing, quad chrome exhausts with animated cyan turbo flames, and `VICE 86` plate.
  - Reactive brake lights, reverse lamps, pop-up headlights with soft additive road glow cones.
  - `MeshPhysicalMaterial` clearcoat pearl paint paired with classic `MeshPhongMaterial` deep-dish 5-spoke chrome rims and red brake calipers.
- **1980s Miami Environment & Billboards (`src/world/CityDecorations.js`, `src/world/ArtDecoBuilding.js`, `src/world/Ground.js`):**
  - Instanced optimization across 3 curved palm tree variations, tropical bushes/planters, warm cobra-head street lamps with additive glow pools, benches, trash cans, fire hydrants, parking meters, street barriers, striped beach umbrellas, and lounge chairs.
  - Bus stops, traffic signs (`STOP`, `40`, `BEACH`), wooden boardwalk fence, 2 pastel Miami lifeguard towers, zebra crosswalks at every intersection, and a wooden Marina pier with a gently bobbing getaway speedboat.
  - Stepped Art Deco buildings with glowing neon roofline trims, rooftop AC equipment & masts, storefront awnings, and vertical neon hotel blade signs (`SUNSET`, `PALM`, `OCEAN`, `CORAL`, `VICE`, `MARINA`).
  - Large animated neon billboards reading **`DR HATABA IN TOP`** (plus fictional 1986 Miami ads) and a prominent **`DR HATABA`** Marina Extraction archway landmark.
- **Shaders, Lighting & Post-Processing (`src/world/Sky.js`, `src/shaders/oceanShader.js`, `src/main.js`):**
  - Three-stop golden-hour sunset sky dome with drifting clouds and retro-striped low solar disc.
  - 6-wave coastal ocean GLSL shader with analytical partial-derivative normals, micro-ripple perturbation, Schlick Fresnel sunset reflections, Blinn-Phong solar shimmer path, animated shoreline surf foam, and matching `FogExp2` fade.
  - PMREM sky-environment reflections, 2048×2048 PCF directional shadows, and subtle `EffectComposer` + `UnrealBloomPass` + `OutputPass` bloom on neon signs, taillights, lightbars, and water glints.
- **Pooled VFX & Procedural Audio (`src/effects/VehicleVfx.js`, `src/audio/SoundEngine.js`):**
  - Tire smoke billboards, persistent ring-buffered asphalt skid marks, collision sparks, and briefcase pickup bursts.
  - Dual-oscillator RPM/gear engine synth, turbo whoosh, drift tire squeal, distance-attenuated wailing police siren, metallic collision crunch, pickup arpeggio, and win/lose stingers.
- **Retro Arcade UI (`index.html`, `src/ui/GameHud.js`, `src/ui/RadarMinimap.js`):**
  - Live-camera Start Screen with difficulty selector cards, top-center objective compass arrow, arrest pressure bar, briefcase pips, Wanted stars, Gear/RPM/Drift/Turbo cluster, run-stats end overlay, and heading-up neon radar minimap with edge objective pointers.

## Project Structure

```text
.
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── README.md
└── src/
    ├── main.js
    ├── audio/             # Multi-layer procedural Web Audio synthesizer
    ├── camera/            # Chase (drift-swing), hood, top-down, showcase, and debug orbit camera
    ├── core/              # Constants, renderer setup, error harness
    ├── effects/           # Pooled tire smoke, skid marks, sparks, pickup bursts
    ├── entities/          # Briefcases and upgraded VCPD police cruisers
    ├── game/              # GameController, Levels, RoadGraph BFS, coordinated PursuitManager
    ├── shaders/           # Custom Ocean (6-wave + foam) and Beacon GLSL shaders
    ├── textures/          # Procedural Canvas textures (stucco, facades, asphalt, sidewalks, sand)
    ├── ui/                # Retro 1986 HUD, Start/End screens, and radar minimap
    ├── utils/             # Deterministic seeded PRNG helpers
    ├── vehicle/           # Sculpted 1986 exotic car model, fixed-step drift controller, materials
    └── world/             # Art Deco buildings, instanced Miami decorations, billboards, sky, ocean, ground
```

## Verification & Remaining Limitations

- All 31 JavaScript modules pass `node --check` syntax validation with 0 errors.
- `npm run build` succeeds cleanly with Vite 8.4.4.
- Live runtime test caught and fixed a `ReferenceError` typo (`targetYawTarget` → `targetYawRate`) in `src/vehicle/CarController.js` and updated `RenderPass` telemetry snapshots in `src/main.js` so `Calls`/`Tris` display real 3D scene counts rather than `OutputPass`'s single full-screen quad.
- Full multi-stage manual driving/camera/level screenshot walkthrough was interrupted when the browser tab was taken over for direct testing; perform a final playtest pass in your target browser before submission.
- Minor known limitations: Web Audio unlocks only after the first user gesture (browser policy); `EffectComposer` with `HalfFloatType` MSAA and `UnrealBloomPass` may run slower on older integrated GPUs (can be toggled via `POSTFX.enabled` in `src/core/Constants.js`).

## Team and Submission

| Team Member | Student ID |
| --- | --- |
| Ahmed Mohamed Awad | 320240086 |
| Bichoy Sameh | 320240095 |
| Maichel Reda | 320240069 |
