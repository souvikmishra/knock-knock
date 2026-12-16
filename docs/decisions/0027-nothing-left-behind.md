# 0027: An unanswered knock leaves nothing, unless the knocker leaves a note

- **Status:** Accepted (amends [0003](0003-unanswered-knocks.md) and [0019](0019-notes-on-the-mat.md))
- **Date:** 2026-12-17

## Context
[0003](0003-unanswered-knocks.md) left a faint "Arjun knocked · 4:10pm" line until midnight, whether or not Arjun wanted
it there. That's a small version of the text that sits in the chat. [0019](0019-notes-on-the-mat.md) added notes, which
the knocker chooses to leave. The founder wants to keep notes, because leaving one is something people do in real life.

## Decision
1. **Without a note, nothing is left.** The "Arjun knocked" line is gone, and so is Knock back on a missed knock.
2. **Notes on the mat stay** as in [0019](0019-notes-on-the-mat.md): when you're free and where to reach you, no free
   text, one per sender, gone at midnight, with **Knock back** on the note. A note shows the sender's name, because they
   chose to leave it.
3. **Leave a note is there from the moment you've knocked**, not when the timer ends. Offering it at the end would give
   away the hidden timer ([0026](0026-knock-timers.md)).
4. **Leaving a note ends the knock**, like walking away from the door.

## Alternatives considered
- **Nothing at all, not even notes:** the purest version, but it removes something people really do.
- **Keep the faint line:** the person at home learns they missed someone, but the knocker has no say in it.

## Consequences
- If someone knocks and leaves no note, you'll never know who it was. That's the point.
- Knock records are still kept for the two-week test ([0014](0014-data-kept-during-test.md)), and testers are told so.
  We must not promise them that a knock leaves no record anywhere.

## Principle check
- *A knock is a moment, not a message:* the only thing that can outlast it is something you chose to leave.
- *No guilt:* there's no list of people you missed.
