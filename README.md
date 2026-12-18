# Knock Knock

> Don't text "hi". Knock.

## Pitch
Most conversations start with a "hi", a "hello", a "you there?", and then waiting. Knock Knock skips that. If you want to talk to someone, you go up and **knock**. If they open the door, they're free: you go straight in and talk or call, no hesitation. If they don't open, they're not around, and that's fine.

## Core flow
1. **Pick a person** (or a room).
2. **Knock**: one tap, nothing to choose.
3. **They hear a knock**, not a name. They see who it is only by going to the door, and you can't tell whether they
   looked. They can:
   - **Open**: you're both in a chat or call right away.
   - **Ask you to come back later**, at a time today. You both get a reminder, then you knock again.
   - **Stay silent**: you never learn whether the knock ran out or they just didn't answer.
4. No unread pile, no guilt. A knock is a moment, not a message: unless you leave a note on the mat, it leaves nothing
   behind.

## Ideas to explore
- **Door status**: open / closed / do not disturb. If someone's door is closed, knocking is discouraged, or the knock waits until the door opens.
- **Knocks expire** instead of piling up like unread messages.
- **No history before the door opens.** The conversation starts when both people are there.
- **Rooms**: knock on a group space (a team, friends, a house) and whoever's in answers.
- **Knock back**: one tap to return a missed knock once you're free.

## Open questions: decided
Settled for v0 on 2026-11-27; how a knock works was revised on 2026-12-17. See [`docs/spec-v0.md`](docs/spec-v0.md) and [`docs/decisions/`](docs/decisions/).
- After the door opens → hand off to call, FaceTime, WhatsApp, Signal or meet ([0002](docs/decisions/0002-after-the-door-opens.md))
- A knock → one tap, nothing to choose ([0018](docs/decisions/0018-knock-model.md); replaced 0003's windows and 0004's tags)
- Who's knocking → the notification has no name; you see who it is at your door, and looking is invisible ([0025](docs/decisions/0025-the-peephole.md))
- How long a knock lasts → set by the person at home, never shown to the knocker ([0026](docs/decisions/0026-knock-timers.md))
- Unanswered knocks → leave nothing behind, except a note on the mat if the knocker leaves one ([0027](docs/decisions/0027-nothing-left-behind.md))
- Answering → stay silent, open, or ask them to come back later today ([0028](docs/decisions/0028-three-ways-to-answer.md))
- Knocking again → a 3-hour wait, and "away" after 3 unanswered knocks in a row ([0029](docs/decisions/0029-knocking-again.md))
- Where you talk → the home's app on a first visit, then the one you both chose ([0030](docs/decisions/0030-house-rules.md))
- Who can knock → mutual neighbours via invite link, with limits ([0005](docs/decisions/0005-who-can-knock.md))
- Platform → installable web app, iPhone-first ([0007](docs/decisions/0007-platform.md))
- How a knock feels → [0008](docs/decisions/0008-knock-feel.md)
- Different from presence → [0009](docs/decisions/0009-different-from-presence.md)

## Next steps
- [x] Pick a platform for v0.
- [x] Sketch the 3 core screens: people/door list, incoming knock, the open conversation.
- [x] Decide what happens after the door opens.
- [ ] Scaffold the stack (see "Getting started" in `AGENTS.md`).
