# Final Code-Readiness Changes

This pass focused on the instructor's minimum Computer Graphics and gameplay checklist.

## Code changes

- Added a classic `MeshPhongMaterial` chrome finish to the player's wheel rims, with an explicit specular color and shininess. The rest of the car retains its PBR materials.
- Matched the visible Marina extraction ring/beacon radius to the gameplay extraction radius by using `BEACON.extractionRadius` as the single source of truth.
- Prevented browser page scrolling when the player presses Arrow keys or Space for driving controls.
- Updated the in-game control hint to include the orbit camera, lighting toggle, mute, and level shortcuts.
- Removed obsolete, unused placeholder ocean and duplicate FPS HUD modules.
- Updated stale comments that still described live gameplay markers and the ocean as placeholders.
- Rewrote the README with current gameplay rules, difficulty levels, controls, graphics techniques, project structure, installation, build, and troubleshooting instructions.
- Added the Node.js engine requirement used by the Vite 8 toolchain.

## Verification performed

- All JavaScript source files pass `node --check` syntax validation.
- All relative JavaScript imports resolve to files in the project.
- `package.json` and `package-lock.json` parse successfully and declare the same Node.js engine requirement.

A fresh Vite production build could not be completed in the current Linux workspace because the uploaded archive contained Windows-native dependencies and reinstalling dependencies timed out. Reinstall dependencies on the target machine with `npm install`, then run `npm run build` before submission. Also perform an in-browser gameplay and FPS test on the presentation laptop.

## Still required outside the code

- Capture actual gameplay screenshots and a 2–5 minute demo video.
- Prepare the 8–10 page PDF report and signed team contribution sheet.
- Push the cleaned project to GitHub and verify instructor access.
- Ensure each team member makes their own meaningful commits; do not fabricate commit history.

## Driving, police difficulty, and world decoration pass

- Retuned vehicle acceleration, braking, drag, steering response, reverse speed, and handbrake yaw/speed scrub for a more responsive arcade driving feel.
- Increased police cruiser top speed, acceleration, turn rate, and collision footprint.
- Added predictive police interception using the player's heading and speed, plus distance-based catch-up acceleration.
- Reworked the busted meter so police can build capture pressure while the player is moving; high speed slows capture progress but no longer makes the player effectively immune.
- Increased police pressure and capture difficulty progressively across Levels 1, 2, and 3.
- Added a coastal decoration pass: palm trees, street lamps, beach umbrellas, benches, and multiple illuminated billboards reading “DR HATABA IN TOP”.
- Added a clearly branded “DR HATABA” Marina Extraction landmark sign.

## Additional verification

- All JavaScript files pass `node --check`.
- All relative JavaScript imports resolve to existing project files.
- Production build remains unverified in this workspace because dependency installation did not complete; run `npm install` and `npm run build` locally.
