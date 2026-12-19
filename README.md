# Vice Horizon: 1986 Getaway

CSC-317 Computer Graphics, Dr. Muhammad Hataba. Final project, December 2026.

A 3D arcade driving and police-pursuit game built with Three.js (r187), WebGL 2,
custom GLSL shaders, ES modules and Vite. The player drives a 1980s sports coupe
through a beachfront district at sunset, collects four briefcases before the timer
ends, evades VCPD cruisers, and reaches the Marina Extraction Zone.

Live demo: https://ahmed-awad01.github.io/vice-horizon-1986-getaway/

## Team

| Name | Student ID |
| --- | --- |
| Ahmed Mohamed Awad | 320240086 |
| Bichoy Sameh | 320240095 |
| Maichel Reda | 320240069 |

## Requirements

- Node.js 20.19+ or 22.12+ (required by Vite 8)
- A browser with WebGL 2 and hardware acceleration enabled

## Run

    npm install
    npm run dev

Open the URL Vite prints (normally http://localhost:5173).
Production build: `npm run build`, then `npm run preview`.

## Controls

| Input | Action |
| --- | --- |
| `W` / `Up` | Accelerate |
| `S` / `Down` | Brake, then reverse |
| `A` / `Left`, `D` / `Right` | Steer |
| `Space` | Handbrake drift (recharges turbo faster) |
| `Shift` | Turbo boost while accelerating |
| `Enter` / `Space` (start screen) | Start the run |
| `C` | Switch camera (chase, top-down) |
| `O` | Toggle debug orbit camera (mouse drag and wheel) |
| `Shift + 1` / `2` / `3` | Jump to level 1 / 2 / 3 |
| `R` | Restart the current run |
| `L` | Lighting debug: sun + sky, sun only, sky only |
| `M` | Mute audio |
| `H` | Toggle HUD and minimap |

Levels can also be picked from the start screen, the HUD `L1-L3` buttons, or the end-of-run screen.

## Objective

1. Collect the four briefcases (marked by beacon columns, a compass arrow and radar markers).
2. Each briefcase raises the Wanted level and sends more cruisers.
3. Avoid arrest using corners, handbrake drifts and turbo while the timer runs.
4. After the fourth case, reach the Marina Extraction Zone to win.

| Level | Name | Difficulty | Time | Start Wanted | Max VCPD | Arrest Window | Collision Penalty |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | Ocean Drive | Easy | 165 s | 1 star | 2 | 3.80 s | None |
| 2 | Heat Rising | Medium | 130 s | 2 stars | 3 | 2.65 s | -1.0 s |
| 3 | Midnight Lockdown | Hard | 105 s | 3 stars | 5 | 1.95 s | -2.0 s |

## Graphics techniques

- **Lighting:** low-angle DirectionalLight with 2048x2048 PCF shadows, HemisphereLight
  fill, and FogExp2 matched to the sky horizon color.
- **Materials:** matte stucco and sand with bump maps, glossy glass, clearcoat paint,
  chrome rims, PMREM sky reflections.
- **Textures:** stucco, facades, asphalt, sidewalk and sand are drawn on HTML5 Canvas
  at startup with a seeded random generator.
- **Shaders (GLSL):** sky gradient with sun disc, six-wave ocean with analytic normals,
  Fresnel reflection and shoreline foam, animated briefcase beacons.
- **Hierarchical model:** Car > Chassis (pitch, roll, heave) and wheel groups
  (steer pivot on Y, spin on X).
- **Cameras:** chase and top-down, each with its own view and projection setup; the
  field of view widens during turbo.
- **Physics-like effects:** fixed 120 Hz step, slip-angle drifting, circle-vs-AABB
  collision with sliding, spring-damper suspension, spark and tire-smoke particles.
- **AI:** BFS pathfinding over the street grid, up to five cruisers with different
  roles (pursuer, interceptor, flankers, blocker).
- **Audio:** engine, siren, collision and pickup sounds synthesized with Web Audio.
- **UI:** HUD, level select, and a 2D canvas radar minimap.
- **Optional bloom:** off by default; enable with `POSTFX.enabled` in `src/core/Constants.js`.

## Project structure

    index.html
    package.json
    vite.config.js
    docs/            feature notes
    src/
      main.js
      audio/         Web Audio synthesizer
      camera/        chase, top-down and debug orbit cameras
      core/          constants, renderer setup, error overlay
      effects/       tire smoke, skid marks, sparks, pickup bursts
      entities/      briefcases and police cruisers
      game/          game controller, levels, road graph, pursuit manager
      shaders/       ocean and beacon GLSL
      textures/      canvas texture generators
      ui/            HUD, start and end screens, minimap
      utils/         seeded random helpers
      vehicle/       car model, controller, materials
      world/         buildings, decorations, billboards, sky, ocean, ground

## Assets

All textures, models and sounds are generated in code. There are no external asset files.

## Known limitations

- Audio starts after the first key press (browser autoplay policy).
- The first-person hood camera was removed because the car body clips into the view.
- Bloom is off by default and can be slow on older integrated GPUs.

## Submission

- Report: CSC317_FinalReport_TeamName.pdf
- Demo video: [add link]
- Contribution sheet: submitted separately
