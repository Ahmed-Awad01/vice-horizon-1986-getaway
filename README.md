# Vice Horizon: 1986 Getaway

**CSC-317 Computer Graphics — Final Project**  
**Instructor:** Dr. Muhammad Hataba  
**Presentation Date:** Sunday, December 20, 2026

A real-time 3D arcade driving and police-pursuit game built with **Three.js** (`^0.187.0`), **WebGL 2**, **custom GLSL shaders**, **JavaScript ES6+ modules**, **HTML5 2D Canvas**, **Web Audio API**, and **Vite** (`^8.4.4`).

## Team Members

| Team Member | Student ID | Primary Domain |
| --- | --- | --- |
| Ahmed Mohamed Awad | `320240086` | World & Art Deco assembly, golden-hour lighting & PCF shadows, Ocean & Beacon GLSL shaders, procedural Canvas textures |
| Bichoy Sameh | `320240095` | Hierarchical 1986 sports coupe & materials, 120 Hz drift physics, 3-mode + showcase camera rig, pooled instanced VFX |
| Maichel Reda | `320240069` | VCPD cruiser & 7-feeler avoidance, 20-intersection BFS pursuit AI, game state & difficulty levels, HUD, radar & Web Audio synth |

---

## Gameplay Overview & Objective

Drive a custom-sculpted 1986 exotic sports coupe (`VICE 86`) across a palm-lined coastal city at golden-hour sunset:

1. **Collect 4 Briefcases:** Marked by animated additive GLSL beacon columns, a top-center objective compass arrow, and radar diamonds (`(0, 30)`, `(-60, -30)`, `(30, -90)`, `(-30, 90)`).
2. **Evade Escalating VCPD Pursuit:** Each collected briefcase raises your Wanted Level and dispatches additional VCPD cruisers with coordinated interception roles.
3. **Drift & Boost:** Use handbrake drifting (`Space`) to recharge turbo faster (`22/s` vs. `16/s` passive) and trigger `Shift` turbo boost (`1.32×` top speed) while managing the countdown timer and arrest pressure meter.
4. **Marina Extraction:** Once all four briefcases are collected, race to the glowing **DR HATABA** Marina Extraction Zone (`(140, -104)`, `5.0 m` radius) beside the wooden pier and getaway speedboat.

### Difficulty Levels (`src/core/Constants.js`, `src/game/Levels.js`)

| Level | Title | Difficulty | Timer | Start / Max Wanted | Max VCPD | Bust Radius / Window | Collision Penalty |
| --- | --- | --- | ---: | --- | ---: | --- | --- |
| 1 | Ocean Drive | `EASY` | 165 s | 1 ★ / 2 ★ | 2 cruisers | 5.4 m / 3.80 s | None |
| 2 | Heat Rising | `MEDIUM` | 130 s | 2 ★ / 3 ★ | 3 cruisers | 6.0 m / 2.65 s | −1.0 s |
| 3 | Midnight Lockdown | `HARD` | 105 s | 3 ★ / 5 ★ | 5 cruisers | 6.6 m / 1.95 s | −2.0 s |

Difficulty levels can be selected from the Start Screen cards, HUD `L1–L3` buttons, end-of-run overlay, or `Shift + 1` / `2` / `3`.

---

## Graphics & Systems Highlights

- **Golden-Hour Lighting & Shadows (`src/world/Lighting.js`, `src/world/Sky.js`):**
  - Low-angle warm `DirectionalLight` (`0xffe2c2`, intensity `2.35`) with a `2048×2048` `PCFShadowMap`, tight `±150 m` orthographic frustum, and `2 m` grid target snapping (`followTarget`) to eliminate shadow swimming.
  - `HemisphereLight` sky/ground fill (`1.38`), `FogExp2` (`0xebd2bc`, density `0.00155`), `ACESFilmicToneMapping` (`1.0`), `PMREMGenerator` sky reflections (`0.62`), and `L`-key debug cycling (`both` / `sun` / `hemisphere`).
- **Dynamic Camera Rig (`src/camera/CameraRig.js`):**
  - Three gameplay modes — **Chase** (drift velocity yaw follow `0.32`, speed/boost FOV `56°` → `74°`, impact micro-shake), **Hood / First-Person** (damped pitch/roll), and **Top-Down** (`76 m` height, `50°` FOV) — plus an idle Start Screen showcase orbit and `O`-key `OrbitControls` debug mode.
- **Hierarchical 1986 Coupe & Procedural Textures (`src/vehicle/Car.js`, `src/vehicle/CarMaterials.js`, `src/textures/ProceduralTextures.js`):**
  - Ground-planted `Wheel` pivots directly under `Car` root paired with a spring-damped `Chassis` group for body pitch, roll, and heave.
  - Hybrid shading: `MeshPhysicalMaterial` clearcoat pearl paint (`clearcoat: 1.0`, `roughness: 0.28`) alongside classic `MeshPhongMaterial` chrome rims (`specular: 0xffffff`, `shininess: 140`).
  - Deterministic `mulberry32(WORLD_SEED)` (`19860814`) `512×512` Canvas textures for seamless stucco + bump maps, Art Deco facades, asphalt, sidewalks, rippled sand, and the `VICE 86` license plate.
- **Custom GLSL Shaders (`src/shaders/oceanShader.js`, `src/shaders/beaconShader.js`):**
  - **Ocean (`112×140` mesh):** 6 layered directional waves with trochoid crest bias, exact analytical partial-derivative normals, `0.045` fragment micro-ripple perturbation, Schlick Fresnel (`bias: 0.06`, `power: 4.0`) sky reflection, Blinn-Phong solar shimmer (`shininess: 118.0`), animated surf foam, and `FogExp2` horizon blending.
  - **Beacons:** Additive, depth-write-disabled cylinders with grazing-angle edge fade (`pow(|N·V|, 0.85)`), vertical falloff, and animated shimmer bands.
- **120 Hz Drift Physics & Pooled VFX (`src/vehicle/CarController.js`, `src/effects/VehicleVfx.js`):**
  - Fixed-timestep `120 Hz` (`1/120 s`) accumulator with forward/lateral velocity decomposition, handbrake slip-angle drifting (`lateralGrip: 9.8` → `2.35`), counter-steer assist (`0.45`), damped spring suspension, and circle-vs-AABB sliding collision response.
  - Zero-allocation `THREE.InstancedMesh` ring buffers for `120` tire smoke billboards, `420` asphalt skid quads, and `80` additive spark shards.
- **Coordinated VCPD Pursuit AI & Procedural Audio (`src/game/RoadGraph.js`, `src/game/PursuitManager.js`, `src/entities/PoliceCruiser.js`, `src/audio/SoundEngine.js`):**
  - Shortest-path BFS over the 20-intersection street grid with line-of-sight corner cutting, 7-feeler local obstacle avoidance, displacement-based stuck recovery, and 5 tactical roles (`pursuer`, `interceptor`, `flank_left`, `flank_right`, `blocker`).
  - Procedural Web Audio synthesizer for dual-oscillator RPM engine, turbo whoosh, drift tire squeal, distance-attenuated police siren, collision crunch, and pickup/win/lose stingers.
- **Environment & Retro UI (`src/world/CityDecorations.js`, `src/world/ArtDecoBuilding.js`, `src/ui/GameHud.js`, `src/ui/RadarMinimap.js`):**
  - `THREE.InstancedMesh` batching for palms, bushes, street lamps, benches, umbrellas, and lounge chairs; stepped Art Deco buildings, `DR HATABA IN TOP` neon billboards, and Marina Extraction archway.
  - Heading-up `184 px` neon radar (`138 m` range), top-center compass arrow, arrest bar, and Gear/RPM/Drift/Turbo cluster.

---

## Project Structure

```text
.
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── README.md
├── FINAL_CHANGES.md
├── CSC317_FinalReport_ViceHorizon.pdf
├── CSC317_ContributionSheet_ViceHorizon.pdf
├── ViceHorizon_Presentation.pptx
├── Screenshots and Demo/                   # 18 gameplay/graphics PNGs + demo recording (.mp4)
└── src/
    ├── main.js                             # Composition root: renderer, scene, fixed-step loop, input & HUD
    ├── audio/SoundEngine.js                # Procedural Web Audio synthesizer
    ├── camera/CameraRig.js                 # Chase, Hood, Top-Down & Showcase camera modes
    ├── core/                               # Constants.js, RendererSetup.js, ErrorHarness.js
    ├── effects/VehicleVfx.js               # Pooled InstancedMesh smoke, skids & sparks
    ├── entities/                           # Briefcase.js & PoliceCruiser.js (7-feeler avoidance)
    ├── game/                               # GameController.js, Levels.js, RoadGraph.js, PursuitManager.js
    ├── shaders/                            # oceanShader.js & beaconShader.js
    ├── textures/ProceduralTextures.js      # Seeded 512x512 Canvas textures
    ├── ui/                                 # GameHud.js & RadarMinimap.js
    ├── utils/Random.js                     # Deterministic mulberry32 PRNG
    ├── vehicle/                            # Car.js, CarMaterials.js, CarController.js
    └── world/                              # World.js, Lighting.js, Sky.js, Ocean.js, Ground.js,
                                            # ArtDecoBuilding.js, CityDecorations.js, PickupBeacons.js, Environment.js
```

---

## Requirements, Build & Run

- **Node.js:** `^20.19.0` or `>=22.12.0` (required by Vite `^8.4.4`)
- **Browser:** Modern desktop browser with **WebGL 2** and hardware acceleration enabled

```bash
# 1. Clone the repository
git clone <repository-url>
cd Vice-Horizon-Final

# 2. Install dependencies
npm install

# 3. Start the Vite dev server (normally http://localhost:5173)
npm run dev

# 4. Production build & preview
npm run build
npm run preview
```

### Controls (`src/main.js`, `src/vehicle/CarController.js`)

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
| `O` | Toggle debug Orbit camera (mouse drag / wheel to orbit & zoom) |
| `Shift + 1` / `2` / `3` | Jump to Level 1 / 2 / 3 |
| `R` | Restart the current run |
| `L` | Cycle Sun + Hemisphere / Sun only / Hemisphere only lighting |
| `M` | Toggle Web Audio mute |
| `H` | Toggle HUD and radar minimap |

---

## Submission Deliverables & Discussion Format

### Repository Deliverables
- **Final Project Report:** `CSC317_FinalReport_ViceHorizon.pdf` (10-page A4 report grounded in `src/` with all 18 screenshots)
- **Team Contribution Sheet:** `CSC317_ContributionSheet_ViceHorizon.pdf` (1-page breakdown totaling 100%)
- **Presentation Deck:** `ViceHorizon_Presentation.pptx` (11-slide 16:9 PowerPoint deck with speaker notes)
- **Media & Demo:** `Screenshots and Demo/` (18 PNG screenshots + gameplay demo video `Recording 2026-12-19 150349.mp4`)

### Sunday, December 20, 2026 — Discussion Format (5–7 Minutes)
1. **Part 1 — Live Demo & Technical Walkthrough (with Dr. Muhammad Hataba):** Brief overview of the 1986 coastal theme, live Chrome gameplay (`Start` → `L` lighting toggle → `1`/`2`/`3` cameras → GLSL ocean & beacons → drift & VCPD pursuit → extraction), and Q&A on shaders, lighting, transformations, and AI.
2. **Part 2 — Individual Code & Contribution Review (with the TA):** Each team member walks through their owned `src/` modules, architecture decisions, and verification checks (`node --check`, `npm run build`).
