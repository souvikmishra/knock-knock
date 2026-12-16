# 0025: The peephole: no name on the knock, and looking is invisible

- **Status:** Accepted (amends [0008](0008-knock-feel.md), [0009](0009-different-from-presence.md), [0013](0013-knocker-notifications.md) and [0024](0024-answering-from-inside.md))
- **Date:** 2026-12-17

## Context
The founder went back to why Knock Knock exists. A text that gets no reply stays in the chat, and it's embarrassing for
the person who sent it. A knock shouldn't be able to do that. But the locked design named the knocker on the lock
screen ("🚪 Arjun is knocking") and left that name behind when nobody answered.

In real life you hear a knock, walk to the door and look through the peephole. The person outside can't tell whether
you looked.

## Decision
1. **The notification has no name.** It says "There's a knock at the door". The name isn't in the push payload either
   *(builder's call)*.
2. **You find out who it is by going to your door:** open the app and you're inside your hall
   ([0024](0024-answering-from-inside.md)), where you see who's there.
3. **Looking is invisible.** Nothing tells the knocker that you opened the app, saw the knock or chose not to answer.
4. **The knocker learns something only if you open the door**, to let them in or to ask them to come back later
   ([0028](0028-three-ways-to-answer.md)).
5. **When a knock ends**, the notification is silently replaced by "The knock has passed", with no name. The text is the
   same whether it ran out or was taken back. The app clears it the next time it opens *(builder's call)*.
6. **If the app is already open**, you hear the knock and see "There's a knock at the door". Tapping it takes you to the
   hall *(builder's call)*.
7. **A late tap** on a knock that has ended shows "Nobody's there now", with no name *(builder's call)*.

## Alternatives considered
- **Keep the name on the notification:** faster to judge from the lock screen, but the name stays there after the knock
  has gone, where other people can see it.
- **Tell the knocker you looked:** that's a read receipt, which [0009](0009-different-from-presence.md) rules out.

## Consequences
- An iPhone web app can't remove its own notification on time ([0007](0007-platform.md)), so a trace without a name can
  stay on the lock screen until the app next opens. Removing it completely needs a native app.
- People may open the app just to see who it is. That's the peephole working as intended.
- You may recognise someone by their rhythm ([0023](0023-your-knock-rhythm-and-styles.md)). That's fine, as in real life.

## Principle check
- *A knock is a moment, not a message:* nothing on the lock screen says who came by.
- *Not answering is normal:* nobody can tell that you looked and stayed quiet.
- *Respect the door:* you decide who finds out that you're home.
