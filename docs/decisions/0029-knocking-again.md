# 0029: Knocking again: a 3-hour wait, then "away"

- **Status:** Accepted (amends [0005](0005-who-can-knock.md) and [0009](0009-different-from-presence.md))
- **Date:** 2026-12-17

## Context
[0005](0005-who-can-knock.md) let you knock on the same door again after 10 minutes. The founder doesn't want people
knocking over and over, and wants someone who keeps trying to see the person as away, so that they can't spam.

## Decision
1. **3-hour wait.** If a knock isn't answered, you can knock on that door again 3 hours after you knocked. It's the same
   for everyone, so it gives nothing away about the hidden timer ([0026](0026-knock-timers.md)).
2. **What counts as unanswered:** a knock that ran out, was taken back, or ended with a note. If taking it back didn't
   count, someone could knock and take it back over and over.
3. **Away.** After **3 unanswered knocks in a row**, the knocker sees that person as **away** and can't knock.
   - Only that knocker sees it.
   - It lasts until **24 hours** after the last knock.
   - It appears when the 3-hour wait ends, never when the timer runs out, which would give the length away
     *(builder's call)*.
   - If the next knock isn't answered either, it's another 24 hours. Someone who's being ignored gets one knock a day at
     most.
4. **The count resets** when the person at home opens the door, suggests a time, or knocks on them.
5. **There's no Leave a note while someone is away**, or notes would become the way to spam.
6. **It never says why.** Away depends only on the count, so it doesn't show whether anyone looked.
7. **Knock back** from a note skips the wait once, as before ([0019](0019-notes-on-the-mat.md)).
8. **No paid way around it** in v0. If extra knocks ever come back, the person at home should be the one who allows them.

## Alternatives considered
- **10 minutes, as before:** too easy to pester someone.
- **A day after every unanswered knock:** someone who missed you in the morning couldn't be reached that evening.
- **Tell the knocker they've been limited:** honest, but it's the rejection this product is meant to avoid.

## Consequences
- "Away" can be shown for someone who's home. It's a polite fiction, like an unanswered door, and it's the one status
  people don't set themselves. It says nothing about whether they're online.

## Principle check
- *Respect the door:* the limits protect the person at home, with nothing for them to do.
- *Not answering is normal:* repeated silence turns into "away", not a rejection.
