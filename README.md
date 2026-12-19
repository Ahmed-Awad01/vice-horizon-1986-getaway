# Vice Horizon: 1986 Getaway

CSC-317 Computer Graphics, Dr. Muhammad Hataba. Final project, December 2026.

A 3D arcade driving and police-pursuit game built with Three.js (r187), WebGL 2,
custom GLSL shaders, ES modules and Vite. The player drives a 1980s sports coupe
through a beachfront district at sunset, collects four briefcases before the timer
ends, evades VCPD cruisers, and reaches the Marina Extraction Zone.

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
(keep your existing table unchanged)

## Objective
1. Collect the four briefcases (marked by beacon columns, a compass arrow and radar markers).
2. Each briefcase raises the Wanted level and sends more cruisers.
3. Avoid arrest using corners, handbrake drifts and turbo while the timer runs.
4. After the fourth case, reach the Marina Extraction Zone to win.

(keep your difficulty-levels table unchanged)

## Graphics techniques
- **Lighting:** low-angle DirectionalLight with 2048x2048 PCF shadows,
  HemisphereLight fill, FogExp2 matched to the sky horizon color.
- **Materials:** matte stucco and sand with bump maps, glossy glass, clearcoat paint,
  Phong chrome rims, PMREM sky reflections.
- **Textures:** stucco, facades, asphalt, sidewalk and sand are drawn on HTML5 Canvas
  at startup with a seeded RNG.
- **Shaders (GLSL):** sky gradient with sun disc, six-wave ocean with analytic normals,
  Schlick Fresnel and shoreline foam, animated briefcase beacons.
- **Hierarchical model:** Car > Chassis (pitch/roll/heave) and wheel groups
  (steer pivot on Y, spin on X).
- **Cameras:** chase, hood and top-down, each with its own view and projection setup;
  FOV widens during turbo.
- **Physics-like effects:** fixed 120 Hz step, slip-angle drifting, circle-vs-AABB
  collision with sliding, spring-damper suspension, spark and tire-smoke particles.
- **AI:** BFS pathfinding over the street grid, up to five cruisers with different
  roles (pursuer, interceptor, flankers, blocker).
- **Audio:** engine, siren, collision and pickup sounds synthesized with Web Audio.
- **UI:** HUD, level select and a 2D canvas radar minimap.
- **Optional bloom:** [off by default; enable with POSTFX.enabled in src/core/Constants.js]

## Project structure
(keep your tree and add a line for `docs/  feature map`)

## Assets
All textures, models and sounds are generated in code. There are no external asset files.

## Known limitations
- Audio starts after the first key press (browser autoplay policy).
- [Bloom is off by default and can be slow on older integrated GPUs.]

## Submission
- Report: CSC317_FinalReport_TeamName.pdf
- Demo video: [link]
- Feature map: docs/FEATURE_MAP.md
- Contribution sheet: submitted separately
