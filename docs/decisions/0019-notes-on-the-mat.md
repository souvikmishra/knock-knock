# 0019: Notes on the mat (optional structured note when nobody's in)

- **Status:** Accepted (amends [0003](0003-unanswered-knocks.md); amended by [0027](0027-nothing-left-behind.md): offered as soon as you've knocked)
- **Date:** 2026-12-16

## Context
In [0003](0003-unanswered-knocks.md), an unanswered knock left a single faint line (*"Arjun knocked · 4:10pm · [Knock back]"*) until local midnight. In practice, if you knock on a friend's door and they're out, you often want to let them know *when* you'll be free again and *where* to reach you — without opening a free-text chat thread.

## Decision
1. **Optional structured note after "not in":** when a knock expires unanswered, the knocker can tap **`Leave a note`** (or **`Done`** to leave nothing). There is **no free text**. A note has two structured picks:
   - **I'm free:** preset chips (`In 30 min`, `In an hour`, `After 8 pm`, `Tomorrow morning`) or `Pick a time` (scroll wheel for hour / minute / am-pm).
   - **Reach me on:** one connected app from [Ways in](0021-ways-in-and-handoff.md). Unconnected apps show dimmed with a quiet link to connect them in *Ways in*.
2. **Physical presence on the mat:** pending notes appear on the recipient's house as small envelopes tucked onto their doorstep mat (up to 3 stacked visually — never a count or red badge).
3. **Notes tray:** tapping the bell icon in the street header (which carries a single small amber dot when notes exist, never a number) opens a frosted-glass **Notes** sheet from the top.
   - Each row displays the sender's **full 3D house** at a 3/4 angle on a transparent background (no tile or sky box), their name, when they're free, the chosen app and timestamp, and two round actions: a red-tinted **Dismiss** button and **Knock back**.
   - **Knock back** sends a fresh knock and skips the 10-minute cooldown **once per note** (same rule as [0005](0005-who-can-knock.md)).
4. **Gone at midnight:** every note disappears from the mat and the Notes tray at the recipient's local midnight. Multiple notes from the same person replace their earlier note (one note per sender at a time). No archive, no unread pile.

## Alternatives considered
- **Keep only the passive "Arjun knocked" line:** simpler, but gives the recipient no hint of when the knocker is free again, reviving missed-call ping-pong.
- **Short free-text note ("call me after dinner"):** turns Knock Knock into an asynchronous messenger with inbox guilt.

## Principle check
- **A knock is a moment, not a message:** notes are structured availability hints that vanish at midnight, never a chat thread.
- **Not answering is normal:** dismissing a note folds the row away silently with no notice sent back.
- **Zero small talk:** tapping **Knock back** jumps straight into a fresh knock.
