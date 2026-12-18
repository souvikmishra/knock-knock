# 0020: Customisable 3D houses and doors (one house model, personal craft)

- **Status:** Accepted (builds on [0017](0017-3d-houses.md))
- **Date:** 2026-12-16

## Context
Once houses became real 3D models built from code ([0017](0017-3d-houses.md)), each neighbour's house on the street became their personal home rather than a generic list row. Design rounds 4–6.6 explored how much a person should be able to personalise their house while keeping one cohesive illustrated world and one glTF model.

## Decision
1. **One model, one `HouseSpec`:** every user owns a `HouseSpec` rendered by the same Blender house model ([house.py](../design/blender/house.py), `D = 76` grounded townhouse depth, flat-tone shader with ink edges, SVG door kit fallback without WebGL) and inspectable inside-and-out in `/bench`.
2. **Three starter templates:** new users pick a starting style — **Porch light**, **Front door**, or **Doorbell** — and can customise any part in **Build your door**:
   - **Roof:** `parapet` (flat roof with skylight, chimney, and roof planters), `tiles` (clay tiles), or `slate`, plus roof colour.
   - **Walls:** `brick`, `siding`, or `plaster` finish, plus wall colour.
   - **Door leaf:** `panel4` (panelled), `glazed`, `plank`, or `flush`, door colour, and **material** (`painted`, `oak`, `pine`, `teak`, `walnut`, `steel`, `copper`, `glass`) which sets the wood/metal/glass knock timbre ([0023](0023-your-knock-rhythm-and-styles.md)).
   - **Hardware & finish:** ring `knocker` (`ring` / `none`), `bell` (`round` / `none`), `handle` (`knob` / `lever`), and metal `finish`.
   - **Name sign:** `board` (solid architectural plaque with inset hairline), `plate` (thin plaque with four corner pins), or `painted` (flush cream architectural plaque). Always shows the person's **name, never a house number**, nestled cleanly in the frieze band (`z = 115.0..124.4`), painted onto a `1024×256` anisotropic opaque front-face-matched canvas with WCAG contrast-checked Inter Semibold lettering.
   - **Frame, porch & details:** `classic` or `plain` architrave + colour; `1`–`3` stone steps + stone colour; doorstep `mat` and hall `rug` colours; `hex` / `globe` / `none` lantern + warm glow colour; optional sash `window` (with window box & indoor curtains), wall `postbox`, step `pots`, and doorstep friend (`cat` that curls up at night, `plant`, or `none`).
3. **Physical state, never presence dots:** a house shows its own state physically — porch lamp lit at night only while open, dark lamp + hanging `"Back ..."` tag when closed, envelopes on the mat when notes wait, and the door physically swinging open when answered. No green dots or online indicators.

## Alternatives considered
- **Fixed avatar icons or plain list rows:** faster to build, but loses the warmth and spatial memory of walking down a street of friends' actual doors.
- **Freeform 3D uploads or arbitrary geometry per house:** breaks the cohesive illustrated look and multiplies asset weight on mobile.

## Principle check
- **Respect the door:** your door looks and sounds like yours, and clearly communicates open vs. closed without presence pressure.
- **Not answering is normal:** closed state is a quiet physical tag and unlit porch lamp, never a harsh warning.
