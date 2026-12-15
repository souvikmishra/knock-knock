# 0022: Walkable 3D street, sky, navigation, search, arrange, and frosted-glass door dock

- **Status:** Accepted (extends [0016](0016-look-motion-and-sound.md) and [0017](0017-3d-houses.md))
- **Date:** 2026-12-16

## Context
[0016](0016-look-motion-and-sound.md) left the concrete visual direction, layout, and navigation open to settle through mockups. Across rounds 1–6.6 (finalised in [step-2-looks-v20.html](../design/step-2-looks-v20.html)), the home screen evolved from a vertical list of doors into a walkable 3D street with a unified frosted-glass surface language for floating UI.

## Decision
1. **One 3D world, one camera, one world-fixed light (`65°`):**
   - Neighbours' houses stand side by side along a horizontally scrollable 3D street (`Knock Lane` street sign at the start; a building plot with an *Invite* notice at the far end), on 3D pavement, kerb, and road with layered gap scenery (back trees, middle fences/hedges/gates/planters, front kerbside trees/lamps/benches/bikes/pillarboxes).
   - **Protection rule:** front scenery never touches a house's protected parts (door, frame, sign, window, lantern, bell, postbox, steps, roof/cornice/chimney) and overlaps plain wall by at most `12 px`.
   - **One light everywhere:** the flat-tone shader uses one world-fixed light (`65°`), so a house keeps identical colours between street and door views (verified pixel-for-pixel by `check-light.mjs`).
2. **Day or night only (sky follows where you stop):**
   - Every house is either **day** (`6 am–6 pm` in its owner's local timezone) or **night** (never a twilight strip).
   - The sky crossfades with a smooth sun/moon orbit **only when you stop on a house** (landed or paused mid-swipe). Passing houses during a fast swipe or search travel never flickers the sky; a long jump compares start and destination once.
3. **Walk-up camera move & floating frosted-glass door dock:**
   - Only a clean tap on a door (`< 6 px` movement, `< 300 ms`) walks up to it; dragging starting on a door scrolls the street.
   - Walking up is a live orthographic camera turn in the same 3D scene (`az 90°, el 7°` → `az 62°, el 22°`), verified frame-by-frame (`check-move.mjs`: `0 px` endpoint alignment, `SSIM 1.0000` after Back).
   - Neighbouring houses and tall foreground obstructions fade; **low street pieces** (fences, railings, gates, hedges, benches, bollards, planters, bikes, pillarboxes) **stay visible** so the house remains grounded in its street.
   - **No flat gradient scrim over the road.** Instead, the neighbour's name, status, and actions sit in a floating **frosted-glass dock card** (`backdrop-filter: blur(22px) saturate(1.5)`, rounded `28 px`, subtle hairline ring — matching Search and Notes). The Search pill tucks away on tap; the door card glides smoothly up during the final deceleration (`t = 0.72`) and glides back down on Back.
4. **Floating Search & Arrange your street:**
   - **Search** floats as a frosted-glass pill at the bottom of the street; empty search suggests nearest neighbours; pressing Enter travels smoothly along the street to that house without opening its door.
   - **Arrange your street** (from Neighbours) lets you drag handles to order houses left-to-right. Your own house is always first; new neighbours move in at the far end.
5. **App appearance, Easter eggs & accessibility:**
   - **App appearance** (`Light` / `Dark` / `System`) themes app chrome (Search, Notes, Arrange, My knock, door card); houses always show their owner's local day or night.
   - **Street Easter eggs** (poking the cat, lamps, trees, bike, postbox, moon, or road ball) play small local animations/sounds and never navigate.
   - **Accessibility & reduced motion:** every door keeps a real overlaid button with a spoken label (e.g., *"Kabir's door, closed until 7 am"*); `prefers-reduced-motion` replaces camera orbits and glides with calm crossfades.

## Alternatives considered
- **Flat vertical list of neighbours:** simpler to implement, but lacks the warmth, spatial calm, and sense of visiting someone's place that differentiates Knock Knock from a contact list.
- **Full-width gradient scrim behind door-view text:** felt tacked-on over the 3D road and clashed with the frosted-glass language used by Search and Notes.

## Principle check
- **A knock is a moment, not a message:** the street feels like a quiet neighbourhood, not an inbox.
- **Zero small talk:** tapping a house walks straight up to the door; Search jumps directly to anyone without clutter.
- **Not answering is normal:** no red badges, no unread counters, calm frosted surfaces throughout.
- **Respect the door:** only tapping a door walks up; closed doors are immediately readable on the street.
