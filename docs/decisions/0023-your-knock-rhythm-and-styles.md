# 0023: Your knock: three independently customisable styles, chosen by the house you knock on

- **Status:** Accepted (amends [0008](0008-knock-feel.md) and [0016](0016-look-motion-and-sound.md))
- **Date:** 2026-12-16

## Context
[0008](0008-knock-feel.md) and [0016](0016-look-motion-and-sound.md) imagined one generic knock sound (potentially sourced from Bencho). In real life, people have a recognizable way of knocking — their own rhythm and strength — while the sound itself comes from the door they're knocking on (knuckles on oak, rapping a brass knocker, or pressing a doorbell).

## Decision
1. **Your rhythm × their door:** how you knock is **yours**; what it sounds like comes from **the house you knock on**.
2. **Three independently customisable styles (`My knock`):**
   - **Door** — knuckles on the door's material (`painted`, `oak`, `pine`, `teak`, `walnut`, `steel`, `copper`, or `glass`).
   - **Knocker** — brass ring knocker.
   - **Bell** — doorbell chime.
   - Each style stores its own rhythm (**up to 8 taps in 4 seconds**, recorded on an interactive tap pad with live timeline dots) and its own **Soft ↔ Firm** strength (`power`).
   - The **My knock** screen includes a *Try it on* rail of 3D neighbour doors representing each house type so you can hear your patterns across different doors before saving.
3. **The house owner's door decides which style plays:** when you knock on someone's house, their house spec determines the style automatically:
   - Has a ring knocker (`knocker === "ring"`) → plays your **Knocker** pattern (and animates their 3D brass ring).
   - Else has a doorbell (`bell !== "none"`) → plays your **Bell** pattern.
   - Else → plays your **Door** pattern in their door's material timbre.
4. **Synthesized in Web Audio:** all door timbres, brass knocker, doorbell, and door-open cues are synthesized live with Web Audio — zero external audio files or paid sound-pack licences required for knocks. In-app sound plays after a user gesture, follows the iPhone silent switch, and can be muted in settings. Push notifications on iPhone still use the OS default sound ([0008](0008-knock-feel.md)).

## Alternatives considered
- **One single knock rhythm for every door:** simpler UI, but a fast 4-tap knuckle rhythm feels unnatural on a heavy brass knocker or a two-note doorbell.
- **Letting the knocker pick whether to ring or knock at every door:** adds a pre-knock choice; letting the house owner's door decide keeps knocking one tap ([0018](0018-knock-model.md)) and honours how each person built their door ([0020](0020-customisable-houses-and-doors.md)).
- **Recorded audio samples (Bencho Pro):** costs money, needs licence review for an AGPL repo, and scales poorly across 8 door materials × variable tap strength.

## Principle check
- **A knock is a moment, not a message:** you recognize a friend by the cadence of their knock on your door.
- **Zero small talk:** your patterns are set once in *My knock* and play automatically on every knock.
- **Respect the door:** the recipient's own house setup chooses the instrument, and sound can always be muted.
