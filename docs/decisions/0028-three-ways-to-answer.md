# 0028: Three ways to answer, including "come back later"

- **Status:** Accepted (amends [0013](0013-knocker-notifications.md), [0018](0018-knock-model.md) and [0024](0024-answering-from-inside.md); replaces "Not now")
- **Date:** 2026-12-17

## Context
"Not now" told the knocker that you were home, had looked and said no. That breaks the peephole
([0025](0025-the-peephole.md)). The founder described what people really do when someone's at the door: stay quiet, let
them in, or, if they're in a rush, open the door and say "come back at 5:30".

## Decision
1. **Stay silent.** The knocker learns nothing.
2. **Open.** Both of you go to the agreed app ([0030](0030-house-rules.md)).
3. **Come back later.** You open the door briefly and suggest a time. The visitor hears right away and can:
   - **Accept:** both of you get a reminder at that time.
   - **Decline:** they get the hand-off buttons, so they can text you in the agreed app.
4. **At the agreed time they knock again.** The rules don't change because a time was agreed: the notification has no
   name, and you can still stay silent. The timer is the one for someone you're expecting
   ([0026](0026-knock-timers.md)).
5. **Limits on suggestions:** you pick a time, with no free text. It's for later the same day, and there's one
   suggestion per knock.
6. **It ends quietly.** If the visitor doesn't reply by the suggested time, or nobody knocks, it disappears. Nobody sees
   "missed".
7. An agreed visit isn't held back by the limits in [0029](0029-knocking-again.md). If it isn't answered, it doesn't
   count towards "away" *(builder's call)*.
8. If your door is closed at the agreed time ([0006](0006-door-status.md)), it stays closed and they can't knock
   *(builder's call)*.

| Event | Who hears | Notification *(wording is the builder's call)* | Sound |
|---|---|---|---|
| A time is suggested | visitor | "Riya opened the door: come back at 5:30?" | default |
| Accepted | person at home | "Arjun's coming back at 5:30" | silent |
| Declined | person at home | "Arjun can't make 5:30" | silent |
| The agreed time | both | "5:30 with Riya" / "5:30 with Arjun" | default |

## Alternatives considered
- **Keep "Not now":** friendly, but it's a refusal, and it shows that you looked.
- **Only open or stay silent:** simplest, but there'd be no way to say "I want to talk, just not this minute".
- **Go straight to the app at the agreed time:** faster, but it commits you to being there and gives agreed visits their
  own rules.

## Consequences
- This is the first feature that looks ahead. It needs stored visits, accept and decline, and timed reminders, which can
  use the same task queue as knock expiry.
- An agreed time is a small promise. The quiet ending keeps it from turning into guilt.

## Principle check
- *Not answering is normal:* silence is a complete answer, and breaking an agreed time has no "missed" message.
- *Zero small talk:* "come back at 5:30" is one choice, not a conversation.
- *Respect the door:* agreeing a time never opens the door for you.
