# 0024: Answering a knock from inside your hall

- **Status:** Accepted (builds on [0017](0017-3d-houses.md) and [0020](0020-customisable-houses-and-doors.md); amended by [0025](0025-the-peephole.md); and [0028](0028-three-ways-to-answer.md): "Not now" becomes "come back later")
- **Date:** 2026-12-16

## Context
Early mockups drew the recipient's incoming knock screen as the outside of a door — the same side the knocker saw. Physically, when someone knocks on your door, you are **inside your own hall** looking at the back of your door. Using one 3D house model ([0017](0017-3d-houses.md)) lets both sides share the exact same door and colours from opposite sides.

## Decision
1. **Doll's-house hall cutaway:** when someone knocks on your door and you open the app (or tap the push notification), you view the **inside of your own 3D house** (`cutaway: true` hides the back wall, left wall, and roof) lit warmly by your hall lamp regardless of whether it's night outside. Your door's colour, hardware finish, window curtains, and hall runner rug carry over automatically from your `HouseSpec` (verified in `/bench` via the Outside/Inside switch).
2. **Live knock feedback:** when their knock plays in-app, it plays their saved rhythm ([0023](0023-your-knock-rhythm-and-styles.md)) in your door's timbre and animates the inner letterbox flap.
3. **Opening the door:**
   - Tapping **Open** swings your 3D door smoothly inward toward you into the hall, revealing the visitor's calling-card name board standing on your top step.
   - **Zero furniture collision:** indoor hall objects (console table, table lamp, floor lamp, coats, umbrella stand) are placed strictly outside the door's inward swing arc (`W = 44` about hinge `(HX, HY)`), enforced by an export-time geometric guard in [house.py](../design/blender/house.py).
   - **Immediate hand-off:** the words swap (`150 ms`) and the primary hand-off button (`WhatsApp Arjun` + small alternates + `Done`) is live immediately — never waiting for the door swing to finish ([0016](0016-look-motion-and-sound.md)).
4. **Knocker's side on open:** simultaneously on the knocker's phone, the neighbour's door swings away into their lit hall and the matching hand-off buttons go live immediately.
5. **Not now:** tapping **Not now** opens a calm sheet offering **`Not now`** or **`Maybe later today`**, with no error sound, shake, or red styling.

## Alternatives considered
- **Show the outside of the door to both sides:** saves modelling the interior, but breaks the spatial clarity of "someone is at *your* door" vs. "you are at *their* door".
- **Separate 2D illustration for the inside view:** diverges from the user's customised door colours and violates the one-model rule ([0017](0017-3d-houses.md)).

## Principle check
- **A knock is a moment, not a message:** standing inside your own hall makes answering feel immediate and human.
- **Zero small talk:** hand-off buttons are live the instant you tap Open.
- **Not answering is normal:** **Not now** is calm and unhurried, with no guilt.
- **Respect the door:** it is literally your own door you choose to open or leave shut.
