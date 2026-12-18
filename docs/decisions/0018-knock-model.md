# 0018: A knock is just a knock (fixed 10-minute window, no pre-knock sheet, no tags)

- **Status:** Accepted (amends [0002](0002-after-the-door-opens.md), [0003](0003-unanswered-knocks.md); supersedes [0004](0004-knock-reason.md) for v0; amended by [0026](0026-knock-timers.md): timers set by the person at home, no countdown, no "not in"; and [0028](0028-three-ways-to-answer.md))
- **Date:** 2026-12-16

## Context
The original v0 spec asked the knocker to fill out a three-part sheet before knocking: pick a **way in** ([0002](0002-after-the-door-opens.md)), pick a **window** of 5 / 15 / 60 minutes ([0003](0003-unanswered-knocks.md)), and optionally pick a **tag** (`quick q`, `5 min?`, `plans?`, `need you`, [0004](0004-knock-reason.md)).

Across design rounds 3–6.6, that pre-knock sheet felt like composing a mini-message before knocking — contradicting the physical metaphor of walking up to a friend's door and rapping on it. When you knock in real life, you don't fill out a form first; you knock, and if they open, you talk.

## Decision
1. **Nothing to choose before knocking.** Walk up to a neighbour's door and tap **Knock**. Knocking only ever happens from the explicit **Knock** button, never from tapping or swiping the house picture.
2. **Fixed 10-minute window.** Every knock stays live for **10 minutes** (`windowMin = 10`). There is no 5 / 15 / 60 minute picker in v0.
3. **No tags in v0.** Preset reason tags (`quick q`, `5 min?`, `plans?`, `need you`) are dropped from v0.
4. **While knocking:** the floating frosted-glass door card shows a soft breathing amber dot next to *"Knocking · 10 min left"*, a **`Back to street`** pill so you can leave the porch (or lock your phone) while your knock stays live, and a calm **`Take it back`** button underneath so a double-tap on Knock can't accidentally cancel it.
5. **If nobody's in:** when the 10 minutes end unanswered, the knocker sees *"Riya's not in. That's fine."* with **`Leave a note`** ([0019](0019-notes-on-the-mat.md)) or **`Done`**.
6. **Closed doors:** a closed house shows its hanging `"Back ..."` tag and a dark porch lamp, with a disabled `"Closed until ..."` button. The word "Knock" never appears.

## Alternatives considered
- **Keep the pre-knock sheet (way in + window + tag):** gives the recipient more upfront context, but adds friction to the most frequent action in the app and turns knocking back into filling out a form.
- **Keep a quick window picker only (5 / 15 / 60):** lighter than the full sheet, but still adds a decision before every knock; 10 minutes is long enough to notice a push and short enough to stay a real-time moment.

## Principle check
- **A knock is a moment, not a message:** stripping tags and pre-knock options makes a knock purely a moment.
- **Zero small talk:** one tap to knock, and once opened, one tap to hand off ([0021](0021-ways-in-and-handoff.md)).
- **Not answering is normal:** unanswered knocks settle quietly into *"not in. That's fine."* with an optional structured note.
- **Respect the door:** closed doors never invite a knock; knocking never fires accidentally from scrolling or tapping a house.
