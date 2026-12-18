# 0026: Knock timers: set by the person at home, hidden from the knocker

- **Status:** Accepted (amends [0003](0003-unanswered-knocks.md) and [0018](0018-knock-model.md))
- **Date:** 2026-12-17

## Context
[0018](0018-knock-model.md) gave every knock the same 10 minutes and showed the knocker a countdown. The founder wants
the length to depend on who's knocking: short for a first visit, which may be someone you want to avoid, and longer for
someone you're expecting.

## Decision
1. **The person at home sets the timers.** Knocking still needs no choices ([0018](0018-knock-model.md)).
2. **Defaults:**

   | Visitor | Knock lasts | When it applies |
   |---|---|---|
   | First visit | 5 minutes | Until your door has opened to them once *(builder's call)* |
   | Neighbour | 10 minutes | Everyone else |
   | Close friend | 15 minutes | People you mark as close friends |
   | Someone you're expecting | 20 minutes | An agreed visit ([0028](0028-three-ways-to-answer.md)), or someone you mark for today *(builder's call)* |

3. Each person can change these for their own door, **up to 60 minutes**.
4. **The knocker never sees the length or which group they're in.** There's no countdown.
5. **The ending is hidden too**, or they could time it:
   - The knocker sees "You knocked", with **Back to street**, **Leave a note** and **Take it back**.
   - Nothing changes when the timer runs out. "Riya's not in. That's fine." is dropped.
   - The screen clears **3 hours** after the knock, the same for everyone ([0029](0029-knocking-again.md)).
   - Taking a knock back, or leaving a note, works the same way after the timer has run out, with no error
     *(builder's call)*.
6. The end time, the timer and the group are kept where only the person at home and the server can read them. The
   knocker gets a separate record that shows only that they knocked, and any answer.

## Alternatives considered
- **The same 10 minutes for everyone:** simpler, but a stranger gets as much of your attention as a close friend.
- **Let the knocker see the timer:** they'd know how long to wait, but could read it as a sign of how you feel about them.
- **Timers of several hours:** the door could open long after the knocker has made other plans, which is the missed-call
  problem in [0001](0001-target-user-and-purpose.md).

## Consequences
- The knocker doesn't know how long to stay free. Short defaults, the 60-minute cap and **Take it back** keep that small.
- `functions/src/rules/windows.ts` (5, 15 or 60 minutes, picked by the knocker) is out of date.

## Principle check
- *Respect the door:* the person at home decides how long someone can stand there.
- *Not answering is normal:* the knocker is never told "no", or that time ran out.
- *A knock is a moment:* every knock still ends within the hour.
