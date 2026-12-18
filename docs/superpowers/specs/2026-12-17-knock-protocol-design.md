# The knock protocol: draft

- **Status:** Approved by the founder on 2026-12-17, proposals included. Recorded as decisions
  [0025](../../decisions/0025-the-peephole.md) to [0030](../../decisions/0030-house-rules.md), which win if they and this
  draft disagree.
- **Date:** 2026-12-17
- **Linear:** [KIV-23](https://linear.app/kivous/issue/KIV-23/write-up-the-knock-protocol-and-compare-it-with-the-locked-v0-spec)
- **Source:** a voice call between the founder and a voice assistant. The transcript was made by speech recognition and
  nobody checked it, so correct anything that sounds wrong.
- **Still to update:** [spec-v0.md](../../spec-v0.md) and the mockups.

Each rule says where it came from:

| Mark | Meaning |
|------|---------|
| **Said** | The founder said it, on the call or in reply to this draft |
| **Agreed** | The voice assistant suggested it and the founder agreed |
| **Suggested** | The voice assistant suggested it and the founder didn't answer. Not a decision |
| **Proposal** | Added while writing this draft. Accepted when the founder approved it |

---

## 1. Why

A text you send stays in the chat forever. If they don't reply, it sits there, it's embarrassing, and they can show it
to friends. Pokes and nudges had the same problem, because they stayed in the chat too.

Before phones, you walked up to someone's house and knocked. If nobody came, nothing was left behind.

Knock Knock is that knock, as a **protocol**: a way for two people to find out that they both want to talk right now.
If they don't, it's as if the knock never happened. It isn't a messaging platform. It solves a problem that messaging
platforms have.

**The test for every rule below:** could this leave the knocker embarrassed? If so, the rule is wrong.

## 2. The protocol

```
 Knocker                                Person at home
 ───────                                ──────────────
 knocks
   │                                    "There's a knock at the door"   (no name)
   │                                              │
   │                                    goes to the door, looks through the peephole
   │   (never learns they looked)       sees who it is
   │                                              │
   │            ┌─────────────────────────────────┼─────────────────────────┐
   │       lets them in                "come back at 5:30"            does nothing
   ▼            ▼                                 ▼                         ▼
 both go to the app                    the visitor accepts (reminder   the timer ends,
 they've agreed on                     at 5:30) or declines (texts     the knock is gone
                                       in the app instead)
```

### 2.1 The knock
1. A knock is live for a limited time, then goes away as if it never existed. **Said**
2. You can't knock again and again on the same door. **Said**
3. Knocking more than once could be a premium feature. **Said**, as a possibility. A cap even then: **Suggested**
4. If a knock isn't answered, you can't knock on that door again until **3 hours** after you knocked. It's the same for
   everyone. **Said** A knock you take back counts as unanswered, or someone could keep knocking and taking it back.
   **Proposal**
5. After a certain number of unanswered knocks, the knocker sees that person as **away** and can't knock, so they can't
   spam. Only that knocker sees it. **Said**

Details of "away", all **Proposal**:
- It starts after 3 unanswered knocks in a row and lasts 24 hours.
- After that they can knock again. If that knock isn't answered either, it's another 24 hours, so someone who's being
  ignored gets one knock a day at most.
- Any answer resets the count, including "come back later". So does the person at home knocking on them.
- There's no "Leave a note" while someone is away, or notes would become the way to spam.
- It never says why. It depends only on the count, so it doesn't reveal whether anyone looked.

### 2.2 The peephole
1. The notification says only that there's a knock at the door. It never says who. **Said**
2. You find out who it is by going to your door, which means opening the app. **Said**
3. Looking is invisible. The knocker can't tell whether you're there. **Said**
4. The knocker learns something only if you open the door, to let them in or to suggest a later time. **Agreed**

### 2.3 The timer
1. The person at home sets the timers, not the knocker. They choose the defaults when they set up their house. **Said**
2. The length depends on who is knocking. **Said**

   | Visitor | Knock lasts, by default |
   |---|---|
   | First visit | 5 minutes, because it may be someone you want to avoid |
   | Neighbour | 10 minutes |
   | Close friend | 15 minutes |
   | Someone you're expecting | 20 minutes |

3. The knocker never sees the length, so nobody can read it as a sign of how the other person feels. **Agreed**
4. Each person can change the defaults for their own door, up to 60 minutes. **Proposal**, see 4.2

### 2.4 Three ways to answer
When someone is at your door, you can do what you'd do in real life:

1. **Stay silent.** You look, and you don't open. The knocker learns nothing. **Said**
2. **Let them in.** You open the door and you both go to the agreed app (2.5). **Said**
3. **Ask them to come back later.** You're busy or on your way out, so you open the door briefly and suggest a time, such
   as 5:30. **Said**
   - **They accept:** they get a reminder, such as "5:30 with Souvik", and the door is ready for them then. **Said**
   - **They decline:** they take the conversation to the agreed app and text you there. **Said**

This replaces "Not now" and "maybe later today". It fits the peephole, because you chose to open the door. **Agreed**

**At the agreed time, they knock again.** The rules of the game don't change because a time was agreed. **Said** So it's
an ordinary knock: the notification still doesn't say who it is, and you can still not answer. The timer is the one for
someone you're expecting (2.3).

Details to fill in, all **Proposal**:
- You pick from a few times or a time wheel, as notes do now. There's no free text.
- You get the reminder too, since it's your door they're coming to.
- The one exception is the limit on knocking again (2.1). It doesn't apply to the agreed visit, or they couldn't knock
  when they come back.
- If they don't answer your suggestion, or nobody turns up, it goes away quietly. There's no "missed" message.
- One suggestion per knock. If the time doesn't work, they decline and sort it out in the app, so this doesn't turn into
  negotiating.

### 2.5 When the door opens
1. Both people are sent to another app. There's no chat inside Knock Knock. **Said**
2. On a first visit, the visitor follows the **house rules**: the person at home says where they can be reached. **Said**
3. After that, the two can settle on a platform together. **Said**
4. The agreed platform is remembered, so later knocks skip that step. **Suggested**
5. Contact details are revealed only once the door opens. **Suggested**, and already in the current spec

### 2.6 Who can knock
1. You knock on the doors of people you know. **Said**
2. For now, people connect through invite links, and the link's owner accepts, as in
   [0005](../../decisions/0005-who-can-knock.md). Joining takes only a name ([0010](../../decisions/0010-identity.md)).
   **Said**
3. Phone numbers come later: verified with a code at sign-up and matched against contacts, with usernames perhaps after
   that. **Agreed** on the call, then put off because of 4.4

### 2.7 Notes on the mat
1. Notes stay, because leaving one is something people do in real life. **Said**, after reading the first draft
2. A note is the only thing an unanswered knock can leave behind, and only if the knocker chooses to leave one. With no
   note, nothing is left. This follows from 1 and 2.1
3. A note shows the knocker's name, because they chose to leave it. It works as it does in
   [0019](../../decisions/0019-notes-on-the-mat.md): when you're free and where to reach you, no free text, gone at
   midnight, with Knock back on it.
4. The knocker can leave a note as soon as they've knocked, instead of being offered one when the timer ends. Leaving it
   ends the knock, like walking away from the door. **Proposal**, see 4.1

## 3. Compared with what's there now

**Very little of this is built in code.** There are no knock functions yet, and the database rules deny everything. The
only knock rule in code is `functions/src/rules/windows.ts`. It still offers 5, 15 and 60 minutes, which is already out
of date against [0018](../../decisions/0018-knock-model.md). So these changes mostly cost decisions, spec text and
mockups.

| Topic | Now | This draft | Result |
|-------|-----|-----------|--------|
| Hand-off | Sent to another app, chosen after opening ([0002](../../decisions/0002-after-the-door-opens.md), [0021](../../decisions/0021-ways-in-and-handoff.md)) | The same idea | **Same** |
| No "seen" | No read receipts or online dots ([0009](../../decisions/0009-different-from-presence.md)) | Looking is invisible | **Same** |
| Contact details | Hidden until the door opens ([0021](../../decisions/0021-ways-in-and-handoff.md)) | The same | **Same** |
| House rules | The app shared by both is picked automatically ([0021](../../decisions/0021-ways-in-and-handoff.md)) | Their rules on the first visit, then a choice per pair | **New** |
| Notification | "Arjun is knocking" ([0008](../../decisions/0008-knock-feel.md), [0018](../../decisions/0018-knock-model.md)) | "There's a knock at the door" | **Conflict** |
| Unanswered knock, no note | "Arjun knocked · 4:10" with Knock back, until midnight ([0003](../../decisions/0003-unanswered-knocks.md)) | Nothing is left | **Conflict** |
| Notes on the mat | Optional, offered once the timer ends ([0019](../../decisions/0019-notes-on-the-mat.md)) | Kept, but offered as soon as you've knocked | **Small change** |
| Timer | Always 10 minutes ([0018](../../decisions/0018-knock-model.md)) | Set by the person at home, per relationship | **Conflict** |
| What the knocker sees | "Knocking · 10 min left", then "Riya's not in" ([0018](../../decisions/0018-knock-model.md)) | The length is hidden | **Conflict** |
| Not now | A soft decline, with an optional "maybe later today" ([0013](../../decisions/0013-knocker-notifications.md), [0024](../../decisions/0024-answering-from-inside.md)) | Open the door and suggest a time, which they accept or decline | **Replaced** |
| Agreed visits | None | A reminder at the agreed time | **New** |
| Knocking again | After 10 minutes ([0005](../../decisions/0005-who-can-knock.md)) | After 3 hours, and "away" after repeated unanswered knocks | **Conflict** |
| Identity | A name, no login ([0010](../../decisions/0010-identity.md)) | The same for now, a verified phone number later | **Same for now** |
| Finding people | Invite link, and the owner accepts. No search by number ([0005](../../decisions/0005-who-can-knock.md)) | The same for now, contacts later | **Same for now** |

## 4. Problems the call didn't cover

### 4.1 A hidden timer leaks unless the ending is hidden too
If the knocker's screen changes to "not in" when the timer ends, they can time it and work out the length. That also
tells them how they've been sorted. Being allowed to knock again gives it away in the same way.

**Proposal:** the knocker sees "You knocked" and is never told when it ends. The screen clears, and knocking becomes
possible again, 3 hours after the knock for everyone. The knock record holds the end time today and the knocker can
read it, so that would have to move to a record only the person at home can read.

Notes have the same problem. Today "Leave a note" appears when the timer ends, which gives away the length. Offering it
from the moment you knock fixes that.

### 4.2 Long timers bring back missed-call ping-pong
[0001](../../decisions/0001-target-user-and-purpose.md) exists partly because of this: you call, they miss it, you make
other plans, then they call back. With a long timer that the knocker can't see, the door can open long after the
knocker has moved on. The defaults in 2.3 are short enough to avoid this, but people can change them.

**Proposal:** cap every timer at 60 minutes, and let the knocker take a knock back at any time.

### 4.3 An iPhone web app can't erase its notification on time
Every push to an iPhone web app must show a notification ([0007](../../decisions/0007-platform.md)). When a knock
expires, we can replace the old notification with a quiet one or clear it when the app next opens. We can't make it
vanish by itself.

The anonymous text helps: what's left behind says someone knocked, but not who. Vanishing completely needs a native app.

### 4.4 Contact matching doesn't work in an iPhone web app
Safari on iPhone has the contact picker
[switched off by default](https://developer.mozilla.org/en-US/docs/Web/API/Contact_Picker_API). People would have to type
each number, or we'd need a native app.

Verification codes also cost money: Firebase [bills for each SMS](https://firebase.google.com/pricing).

On the call, the voice assistant said hashing numbers would protect them. It helps only a little. There are few enough
possible phone numbers that someone with the hashes can try them all.

**Decided:** keep invite links for now, and treat phone numbers as the way to grow later. A link already means "someone I
know", and it's free.

### 4.5 Paying to knock more works against the idea
The limit protects the person at home. If a knocker can pay to get past it, the person at home loses that protection.

**Proposal:** leave it out of v0. If it comes back, the person at home should be the one who allows extra knocks.

### 4.6 "Like it never existed" isn't true of the test data
[0014](../../decisions/0014-data-kept-during-test.md) keeps every knock record for the two-week test. The two people
wouldn't see them, but the founder could. Testers are already told this before joining, and the wording must not promise
more than that.

### 4.7 Agreed times add work, and a little obligation
This is the first part of Knock Knock that looks ahead. It needs suggested visits to be stored, accept and decline, and
timed reminders. The task queue already planned for ending knocks can send the reminders.

An agreed time is also a small promise, while the product is built on not answering being fine. The quiet ending in 2.4
is there for that reason.

**Proposal:** only allow times later the same day. Anything further ahead belongs in a calendar.

## 5. Open questions

None. The last one, how "away" works, was settled at 3 unanswered knocks in a row and 24 hours (2.1).

## 6. Approaches considered

| | What changes | Trade-off |
|---|---|---|
| **A. Privacy first** (picked) | Anonymous notification, peephole, hidden timers per relationship, the three ways to answer, nothing left behind except a note the knocker chooses to leave, house rules. Keeps invite links and the web app | Keeps the heart of the call and the two-week test. Contact matching waits |
| **B. The whole call** | A, plus phone numbers and contact matching | Closest to the call. Realistically means a native iPhone app and SMS costs before the first test |
| **C. Smallest change** | Anonymous notification and peephole only. Keeps the 10-minute timer, the "Arjun knocked" line and the notes | Fastest to build. Unanswered knocks still leave a trace, which is the problem the call started from |

The founder approved the draft with A's scope. Keeping invite links rules out B for the first test, and C would still leave a
trace.

## 7. What A changes

- **New decisions:** the peephole and anonymous notification, timers per relationship, the three ways to answer and agreed
  times, what an unanswered knock leaves behind, the limits on knocking again, and house rules. They would amend 0003,
  0005, 0008, 0013, 0018, 0019, 0021 and 0024.
- **Spec:** sections 2, 3, 4, 5 and 8.
- **Mockups:** the knocking card (now with Leave a note), the not-in card, the answer screen (with
  a time to suggest), the visitor's accept or decline screen, the reminder, and a new house-rules step.
- **Not affected:** the notes bell and tray, the 3D houses, the street, the knock rhythms and `/bench`.
