# 0030: House rules: their app first, then one you both choose

- **Status:** Accepted (amends [0021](0021-ways-in-and-handoff.md))
- **Date:** 2026-12-17

## Context
[0021](0021-ways-in-and-handoff.md) picked the hand-off app automatically from the ones both people had connected. The
founder compared a first visit to entering someone's home: you follow the house rules. Once you know each other, you can
settle on a place to talk together.

## Decision
1. **First visit: the house rules.** The person at home has already said where they can be reached, in **Ways in**. When
   they open the door for the first time, their default app is the main button.
2. **After that, the two of you can choose an app.** It's remembered for the pair, so later visits skip this.
3. Either person can change it, to any app both have connected, and both see the change *(builder's call)*.
4. If the visitor doesn't have the default app connected, the main button is the first one they share
   *(builder's call)*.
5. House rules never add a step before knocking ([0018](0018-knock-model.md)).
6. Contact details still stay private until the door opens ([0021](0021-ways-in-and-handoff.md)).

Joining doesn't change: invite links and a name for now ([0005](0005-who-can-knock.md), [0010](0010-identity.md)). Phone
numbers and contact matching come later, because an iPhone web app can't read contacts by default and every verification
text costs money.

## Alternatives considered
- **Always pick automatically:** nothing to set, but nobody gets a say in where they talk.
- **The visitor agrees to the rules before knocking:** closer to a real doorstep, but it brings back the form that
  [0018](0018-knock-model.md) removed.

## Principle check
- *Zero small talk:* it's one tap from the open door to the app.
- *Respect the door:* on a first visit, the person at home decides where the talking happens.
