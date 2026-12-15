# 0017: Houses are real 3D (three.js), built in Blender from code

- **Status:** Accepted (extended by [0020](0020-customisable-houses-and-doors.md), [0022](0022-street-navigation-search-arrange-and-sky.md), and [0024](0024-answering-from-inside.md))
- **Date:** 2026-12-08

## Context
Through the step 2 design rounds the houses were drawn by a parametric SVG kit (the `anatomy` iso kit plus
`docs/design/door/door-kit.js`): flat shapes painted back to front, with no depth buffer. That worked for the views the
app showed (the street, straight on, and the 3/4 door view), but it hit limits as the design grew:

- **Free angles break it.** The asset bench lets you turn a house all the way round. The painter's order is decided per
  part from a rough distance, so at some angles parts show through each other (a roof planter through a parapet).
  It can be tuned, never made correct by construction.
- **The walk-up needs pre-drawn frames.** The street-to-door camera move (round 5.7) is 32 bitmaps per house, rendered
  ahead in idle time: about 46 MB per house, and a short wait if you tap before they're ready.
- **One model everywhere** (round 5.7: no part may depend on the camera) is easiest to keep when the model really is 3D.

A spike built Riya's house in Blender from a Python script and drew it with three.js in the asset bench, beside the SVG
drawing at the same camera. The look matched (same palette, four-tone faces, ink edges), it was right from every angle,
and taking it apart, picking parts and tweaking the spec all worked. The founder: "I love the 3D look."

## Decision
1. **Houses are rendered in real 3D with three.js** (WebGL, a depth buffer), in an **orthographic camera** so the
   street still reads flat and straight on and the door view keeps its illustrated 3/4 angle.
2. **The look is the kit's look, in a shader**: flat colour per face, lighter tops, sides in four tones lit from the
   camera's left, edges and line art (brick courses, panel insets) in the colour mixed with ink, and at night every
   colour mixed toward the night sky with the glass lit. No realistic lighting, shadows or textures.
3. **Models are built in Blender from code**: `docs/design/blender/house.py` writes `house.glb` (and a `.blend` to look
   at). Blender is needed only to change a model, never to build or run the app. The script is the source; the
   `.blend` is regenerated, so hand edits to it are lost.
4. **One house model, many houses**: every option (door style, knocker, handle, frame, steps, lantern, sign, window,
   postbox, pots, the cat at night, the closed tag) is a named variant in the model; colours and the name on the sign
   come from each person's spec at runtime. Parts carry names, roles and explode directions as glTF extras.
5. **The walk-up is a live camera move** in the same scene: no pre-drawn frames, no wait.
6. **Same scene, same model, everywhere**: the street, the door view, the asset bench and thumbnails render the same
   model. The SVG kit stays as the fallback when WebGL isn't available, and for pieces not yet built in 3D (street
   furniture, the inside of the door) until they are.
7. **Weight and power**: three.js and the model load after the first paint of the street shell (lazy), render on
   demand (no continuous loop when nothing moves), and pixel ratio is capped at 2.

## Alternatives considered
- **Fix the SVG painter's order** (sort faces, not parts). About a day; most angles right, never all, and the walk-up
  stays a frame flipbook.
- **Three.js with models written directly in JavaScript** (no Blender). No new tool, but no way to open and look at a
  model, and modelling helpers (bevels, booleans, export) we'd have to write ourselves.
- **Hand-modelled `.blend` as the source.** Best for hand craft and for the founder editing directly, but changes
  aren't reviewable in git and variants are easy to break. Can be revisited if the founder wants to model.

## Principle check
- **A knock is a moment, not a message**: unchanged; this is how the door looks, not what a knock is.
- **Zero small talk**: the live camera move has no wait for frames; motion still never holds back the hand-off
  ([0016](0016-look-motion-and-sound.md)).
- **Not answering is normal / respect the door**: unchanged.
- **Weight** ([0016](0016-look-motion-and-sound.md)): three.js (about 170 KB gzipped) and the model (~430 KB, to be
  compressed) are the price; both load lazily after the shell, and the door screen must still open fast on a phone,
  which step 5 checks on a real iPhone.

## Still open
- Model compression (meshopt or Draco) and a WebGL performance check on real iPhones (step 5).
- Accessibility of a canvas scene: doors stay real buttons laid over the projected door rectangles, as they are today.
*(Done in rounds 6.3–6.6: 3D street furniture, inside-hall cutaway with zero-collision guard, deeper `D = 76` house body, pitched tile and slate roofs, and crisp anisotropic nameplates.)*
