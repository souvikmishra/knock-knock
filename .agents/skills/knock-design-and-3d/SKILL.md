---
name: knock-design-and-3d
description: >-
  Runbook and verification guardrails for Knock Knock 3D houses, Blender model
  exports, camera transitions, /bench checks, and static HTML mockup rounds
  (docs/design/step-2-looks-v*.html). Use when editing house.py, house.glb,
  kk3d.js, door-kit.js, /bench, or any mockup round.
---

# Knock Knock 3D, Camera, and Mockup Workflow

Follow these rules whenever changing Knock Knock's 3D house model, street/door transitions, `/bench`, or mockup rounds.

## 1. One 3D Model, Camera Moves Only
- Never draw a house or prop differently per view. The street view, door view, and inside hall use the same 3D model seen by different cameras.
- Keep `DK.scene` free of camera-dependent parts. No part may appear, vanish, or swap mid-transition (fences, benches, and foliage stay present when moving to the door).
- Verify road and street elements move coherently together (no unnatural relative parallax drift between road markings, manholes, and curbs).

## 2. Blender Model Export and `/bench` Verification
1. Rebuild the glTF model from code:
   ```sh
   blender -b -P docs/design/blender/house.py -- docs/design/models/house.glb docs/design/models/house.blend
   ```
2. Export the `/bench` kit:
   ```sh
   npm run bench:export
   ```
3. Check the result in the live bench (`npm run dev -w web`, then open `/bench`): verify Outside and Inside views, 360 degree turn, Apart mode, tweaks, and System/Light/Dark modes. Do not edit the frozen `docs/design/asset-bench.html` or `docs/design/bench/bench.mjs`.
4. Run the bench Playwright check:
   ```sh
   npx playwright test e2e/bench.spec.ts --project chromium
   ```

## 3. Frame-by-Frame Motion Verification
- Never judge camera moves or transitions by feel. Verify every camera or motion change frame by frame:
  ```sh
  node docs/design/door/check-move.mjs --page v21
  ```
  Add `--mode dark` when checking dark mode transitions.
- Inspect the generated contact sheet and end alignment before presenting changes.

## 4. HTML Mockup Rounds (`docs/design/step-2-looks-v*.html`)
- **No companion or background server:** mockup pages are self-contained HTML files. Build them with:
  ```sh
  node docs/design/looks/build.mjs
  ```
  Test with Playwright against `file://` and open directly for the founder with `open <file>`.
- **Known dirty file quirk:** `docs/design/step-2-looks-v14.html` never matches a rebuild. Restore it after building:
  ```sh
  git checkout -- docs/design/step-2-looks-v14.html
  ```
- **Keep every key screen in every round:** before showing a new mockup round, confirm it still includes all key screens (do not silently drop screens not being reworked):
  - Street view
  - Knocking at a door (including waiting state)
  - Closed door
  - Search
  - Notes on the mat
  - Arrange your street
  - Someone at your door (from inside the hall: silent/Not now, Open, Come back later, hand-off)
  - Door opening for the knocker
- **Mockup tests:** run the round 6.7 checks after edits:
  ```sh
  npx vitest run --config vitest.film.config.ts docs/design/looks/knock-v21.test.mjs
  ```
