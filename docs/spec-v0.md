# Knock Knock: v0 spec

> Don't text "hi". Knock.

- **Status:** Locked, 2026-12-16 (design lock after round 6.6 / v20)
- **Decisions:** [docs/decisions/](decisions/) (0001–0024). This spec summarizes them. If they ever disagree, the
  decision file wins until this spec is updated.

Items marked *(builder's call)* were filled in while writing this spec, not discussed with the founder. They're
easy to change.

---

## 1. Who it's for and why

**For** people who already know each other: friends, family, close circles. The first users are the founder's own
circle, **all on iPhone** ([0001](decisions/0001-target-user-and-purpose.md), [0007](decisions/0007-platform.md)).

**Why:**
- Sending "hi" and waiting is pointless. You want attention, not small talk.
- In the real world you knocked. If they were in and willing, they opened. If not, the silence said it all, and
  nobody was rude.
- Missed-call ping-pong: you call, they don't pick up, you make other plans, they call back 5 minutes later.
- WhatsApp feels like an ad-filled marketplace, and better apps like Signal are hard to get everyone onto.

**What it is:** a **doorbell in front of every messenger**. Knock Knock gets two people to "yes, now", then hands
them off to WhatsApp, a phone call, FaceTime, Telegram, Signal or meeting up. It never becomes the conversation itself.

**How it differs from presence** ([0009](decisions/0009-different-from-presence.md)): "online" and green dots are
passive and say nothing about *you, now*. A knock is a short-lived, explicit ask (to you, right now, for 10 minutes)
with an explicit answer. There are no read receipts, no last seen and no typing indicators. The knocker only ever sees
**opened**, **not now** or **not in**.

## 2. Vocabulary

| Word | Meaning |
|------|---------|
| **Street** | Your walkable 3D home screen ([0022](decisions/0022-street-navigation-search-arrange-and-sky.md)): your house first, then your neighbours' houses side by side under each owner's local day or night sky |
| **Neighbour** | Someone you've connected with through an invite link **and the link's owner accepted**. Only neighbours can knock on each other |
| **Neighbour request** | What opening someone's invite link sends to its owner: "Riya wants to be neighbours" with **[Accept]** and **[No thanks]**. It expires after 7 days |
| **Door** | Your house and availability ([0020](decisions/0020-customisable-houses-and-doors.md)): **open** (porch lamp lit at night) or **closed** (for 1 hour / until tomorrow; lamp dark and `"Back ..."` tag on the door) |
| **Knock** | A short-lived ask to talk ([0018](decisions/0018-knock-model.md)). Nothing to pick beforehand — fixed **10-minute** window, no tags in v0 |
| **My knock** | Your three independently customisable knock rhythms & strengths (**Door**, **Knocker**, **Bell**; up to 8 taps in 4 s each). The house owner's door decides which style plays ([0023](decisions/0023-your-knock-rhythm-and-styles.md)) |
| **Note** | An optional structured note left on the mat when nobody's in ([0019](decisions/0019-notes-on-the-mat.md)): when you're free + one connected app, no free text. Gone at the recipient's local midnight |
| **Way in** | How you talk once the door opens ([0021](decisions/0021-ways-in-and-handoff.md)): WhatsApp, 📞 Call, FaceTime (audio/video), Telegram, Signal, 🤝 Meet |
| **Open** | Accept the knock from inside your hall ([0024](decisions/0024-answering-from-inside.md)). Both people get an immediate one-tap hand-off |
| **Not now** | A soft decline the knocker hears about right away, with an optional "maybe later today" |
| **Not in** | What the knocker sees when the 10-minute window ends unanswered: "Riya's not in. That's fine." |
| **Knock back** | Returning an unanswered knock or note. It's a fresh knock that skips the cooldown once |

## 3. The flow

### 3.1 Knock → open → talk (the core path)
```
 Arjun (knocker)              Firebase                           Riya (neighbour)
 ───────────────              ────────                           ────────────────
 tap Riya's door on Street
 → camera walks up to door
 tap [ Knock ]
        │  knock(riya) ──────►  check rules (transaction):
        │                       neighbours? door open?
        │                       no live knock in pair? cooldown over?
        │                       create knocks/{id} status=live (10 min)
        │                       snapshot Arjun's pattern for Riya's door
        │                       enqueue expire task @ expiresAt (+10m)
        │                       push to Riya (Urgency: high) ───►  🚪 "Arjun is knocking"
 "● Knocking · 10 min left"                                         tap notification
 [ Back to street ]                                                 → inside Riya's hall
 (can leave porch / lock)                                           (hears Arjun's rhythm
                                                                     on her door, tap Open)
                                        ◄──────────── open() ──────┘
                                status=opened, attach hand-off links
 🔔 "Riya opened" ◄──────────── push to Arjun (high)
 door swings into Riya's hall                                       door swings toward Riya;
 [ WhatsApp Riya ]                                                  Arjun's board on her step
 (or Call / FaceTime)                                               [ WhatsApp Arjun ]
        │ wa.me / tel: / …
        ▼
   conversation (outside Knock Knock)
```
When either app is on screen, it also updates live (`onSnapshot`), so nobody waits for a push they don't need.

### 3.2 Knock states
```
                 open()                      ┌───────────┐
          ┌────────────────────────────────► │  opened   │  door swings open; hand-off live on both sides
          │                                  └───────────┘
          │      notNow(laterToday?)         ┌───────────┐
   ┌──────┴─┐ ─────────────────────────────► │  not_now  │  knocker: silent push "not now"
   │  live  │                                └───────────┘
   └──────┬─┘    expire task @ +10 min       ┌───────────┐
          ├────────────────────────────────► │  expired  │  knocker: "not in" + optional [Leave a note]
          │                                  └───────────┘  recipient: note on mat / Notes tray + [Knock back]
          │      cancelKnock() by knocker    ┌───────────┐
          └────────────────────────────────► │ cancelled │  recipient's notification quietly replaced
                                             └───────────┘
```
- All end states are final. The first transition wins: a transaction checks `status == live`. User actions
  (`open`, `notNow`, `cancelKnock`) also require `now < expiresAt`; the `expireKnock` task is the one transition
  allowed at `now >= expiresAt`. An `open()` after `expiresAt` fails with "This knock has passed. Knock back?"
- **Take it back** (`cancelled`) *(builder's call)*: no cooldown, no note on the mat for the recipient.
- **Open but nobody acts** ([0013](decisions/0013-knocker-notifications.md)): if neither person taps a hand-off
  button within 5 minutes, both screens change to "Door's open · reach out when you can". The knock stays
  `opened`.

### 3.3 Rules
- Only **neighbours** can knock on each other ([0005](decisions/0005-who-can-knock.md)).
- **Opening an invite link never makes you neighbours.** It creates a **neighbour request** to the link's owner.
  Only after the owner accepts can either side knock.
  - A pending request **expires after 7 days**. No pile, no badge count, no history after it ends.
  - **No thanks is silent**: the requester only sees "waiting" until it expires.
  - One pending request per pair; asking again while one is pending changes nothing *(builder's call)*.
  - **Invite codes** *(builder's call)*: link codes are random with at least 128 bits of entropy (for example 22
    base62 characters) and are never human-typed. The type-in fallback is a **separate 6-character code**, single-use,
    expiring after 10 minutes. `requestNeighbour` is rate-limited per caller (for example 10 attempts per hour) and
    answers a bad, used or expired code only with "link not valid".
- You can't knock on a **closed door**. Nothing queues ([0006](decisions/0006-door-status.md)).
- **One live knock per pair**, in either direction *(builder's call: direction doesn't matter)*.
- **10-minute cooldown** before knocking the same person again after their `not_now`, or after your knock to them
  `expired`.
- **Knock back** is a normal knock and passes the same rules, except it skips the cooldown, since the cooldown
  protects the recipient and here the recipient is the one reaching back ([0005](decisions/0005-who-can-knock.md),
  [0019](decisions/0019-notes-on-the-mat.md)).
  Each missed knock or note allows **one** cooldown-free Knock back; any further knock to that person follows the normal
  10-minute cooldown. A Knock back is `knock(to, knockBackOf)`, where `knockBackOf` is the id of the missed knock or
  note. In one transaction the server checks that this record was sent to the caller by `to`, is eligible (`expired` /
  `not_now` knock or active note from today), and has `knockBackUsed == false`. It then sets `knockBackUsed = true` and
  skips the cooldown once. A knock without `knockBackOf` always follows the cooldown.
- Closing your door doesn't cancel knocks already live.
- **Notes on the mat** ([0019](decisions/0019-notes-on-the-mat.md)): leaving a note replaces any earlier note from the
  same sender for that recipient. Notes disappear at the recipient's local midnight.

### 3.4 Hand-off ([0002](decisions/0002-after-the-door-opens.md), [0021](decisions/0021-ways-in-and-handoff.md))
| Way in | One-tap link |
|--------|--------------|
| WhatsApp | `https://wa.me/<number>` |
| 📞 Call | `tel:<number>` |
| FaceTime audio | `facetime-audio:<number or Apple ID email>` |
| FaceTime video | `facetime:<number or Apple ID email>` |
| Telegram | `https://t.me/<handle>` |
| Signal | `https://signal.me/#p/<number>` |
| 🤝 Meet | confirmation only ("Riya's coming out 👋" / "Arjun's expecting you 👋") |

- Hand-off buttons appear **immediately once the door opens**, without waiting for the door swing animation
  ([0016](decisions/0016-look-motion-and-sound.md), [0021](decisions/0021-ways-in-and-handoff.md)).
- The mutually preferred connected way is the primary wide button (e.g. **[ WhatsApp Riya ]** / **[ WhatsApp Arjun ]**);
  other mutually connected ways appear as small alternate pills underneath (e.g. **[ Call ]**, **[ FaceTime ]**), plus
  **[ Done ]**.
- For call and FaceTime, if a person didn't save that contact, their button isn't shown on the other side; otherwise
  both sides get the direct link.

### 3.5 Notifications ([0008](decisions/0008-knock-feel.md), [0013](decisions/0013-knocker-notifications.md), [0018](decisions/0018-knock-model.md))
iPhone web apps: no buttons, no vibration patterns, no custom sounds, and **every push must show a notification**.

| Event | Who | Notification | Sound |
|-------|-----|--------------|-------|
| Knock | recipient | "🚪 Arjun is knocking · 10 min left" (tag `knock-<id>`) | default |
| Expired | recipient | replaces it: "Arjun knocked · 4:10" (same tag) | silent |
| Cancelled | recipient | replaces it: "Arjun's knock has passed" (same tag) | silent |
| Opened | knocker | "🚪 Riya opened the door" | default, high urgency |
| Not now | knocker | "Riya: not now" (+ " · maybe later today" only if she chose it) | silent |
| Not in | knocker | none (shown in app) | — |
| Neighbour request | link owner | "Riya wants to be neighbours" (tag `request-<id>`) *(builder's call)* | default |

- A request push is one notification with no count. It isn't repeated, and nothing is sent when a request expires
  or is declined.
- Tapping any notification opens the app on the matching screen.
- When the recipient opens or declines **in the app**, the app closes the knock notification locally
  (`registration.getNotifications`), with no push needed.
- With the app open, an incoming knock shows you **inside your hall** looking at the back of your door with the
  knocker's rhythm playing in your door's timbre ([0023](decisions/0023-your-knock-rhythm-and-styles.md),
  [0024](decisions/0024-answering-from-inside.md)). The service worker still shows a notification for that push during
  the push event (`silent: true`, same `tag`, as iPhone requires) and posts a message to the page, which closes that
  notification via `getNotifications({tag})` *(builder's call, [0012](decisions/0012-stack.md))*.

## 4. Screens (locked in round 6.6 / `step-2-looks-v20.html`)

Mobile-first (iPhone), real 3D houses and street (`three.js` orthographic, SVG door kit fallback without WebGL) with
frosted-glass floating UI surfaces ([0017](decisions/0017-3d-houses.md), [0022](decisions/0022-street-navigation-search-arrange-and-sky.md)).

### Screen 1: The Street (home) & Floating Search
- Full-screen horizontally scrollable 3D street (`Knock Lane` signpost at the start, a building plot opening **Invite**
  at the far end). Your house is always first, followed by your neighbours in your arranged order.
- Each house is drawn under its owner's local **day** (`6 am–6 pm`) or **night** sky; the sky crossfades with a sun/moon
  orbit only when you stop on a house.
- Header bar: `Knock Lane`, **Notes** bell (amber dot when notes exist, never a count), **My door** icon (lamp dot =
  open), and **Neighbours** icon (requests, pending invites, invite link/code, and **Arrange your street**).
- Bottom floating frosted-glass **Search** pill: empty search suggests nearest neighbours; pressing Enter travels along
  the street to that house without opening its door.

### Screen 2: At a neighbour's door (walk-up + frosted-glass door dock)
- A clean tap on a door (`< 6 px`, `< 300 ms`) turns the live 3D camera from straight-on street (`az 90°, el 7°`) to the
  3/4 door view (`az 62°, el 22°`). Neighbouring houses and tall obstructions fade; low street pieces (fences, railings,
  gates, hedges, benches, bollards, planters, bikes, pillarboxes) stay.
- The Search pill tucks away and a floating frosted-glass **door dock card** glides up cleanly at `t = 0.72` (no flat
  gradient scrim over the road):
  - **Open door (idle):** `Riya` / `It's night there` (or `It's daytime there`) · **[ Knock ]** · `Back to street`.
  - **Closed door:** dark lantern + `"Back 7 am"` tag on the door · disabled **[ Closed until 7 am ]** · `Back to street`
    (the word "Knock" never appears).
  - **Knocking:** `● Knocking · 10 min left` (breathing amber dot) · **[ Back to street ]** glass pill · `Take it back`.
  - **Not in:** `Riya's not in. That's fine.` · **[ Leave a note ]** · `Done` (opens the structured *Leave a note* sheet:
    *I'm free* chips / time wheel + *Reach me on* connected apps).
  - **Note left:** `Note left on the mat` · **[ Back to street ]** · *"Goes from the mat at midnight"*.
  - **Door opened (knocker's side):** Riya's door swings away into her lit hall · `opened the door` · **[ WhatsApp Riya ]**
    + small alternates (`Call`, `FaceTime`) + `Done`.

### Screen 3: Answering a knock (inside your hall)
- Doll's-house 3D cutaway looking at the **inside of your own door**, warmly lit by your hall lamp
  ([0024](decisions/0024-answering-from-inside.md)).
- Arjun's saved rhythm plays in your door's timbre and nudges the inner letterbox flap.
- `Arjun` / `is at your door` · **[ Not now ]** (sheet: *Not now* / *Maybe later today*) · **[ Open ]**.
- Tapping **Open** swings your door smoothly inward into your hall (guaranteed clear of all hall furniture), revealing
  Arjun's calling-card name board on your top step, while **[ WhatsApp Arjun ]** + alternates + `Done` go live at once.

### Secondary screens & sheets
- **Notes tray** (from header bell): frosted-glass sheet listing active notes until midnight — each row shows the
  sender's full 3D house (no tile/sky), name, free-time hint, app & time, **Dismiss**, and **Knock back**.
- **Arrange your street** (from Neighbours): drag handles to reorder neighbours left-to-right (your house always first).
- **My knock** (from My door): 3-way `Door | Knocker | Bell` tabs, interactive tap pad (up to 8 taps in 4 s), rhythm
  timeline, Soft ↔ Firm slider, 3D neighbour *Try it on* rail, and **Save** ([0023](decisions/0023-your-knock-rhythm-and-styles.md)).
- **My door & Build your door:** open/closed switch (1 hour / until tomorrow), house customiser (templates, roof, wall,
  door leaf/material, hardware, sign, steps, lantern, details, doorstep friend), **Ways in**, and **Appearance** (Light /
  Dark / System for app chrome).

### Small flow: invite + onboarding on iPhone ([0005](decisions/0005-who-can-knock.md), [0007](decisions/0007-platform.md), [0010](decisions/0010-identity.md))
Safari tabs and Home Screen apps don't share storage on iPhone, so the account is created **inside** the Home
Screen app, and the invite crosses over in a cookie (copied once when you add to Home Screen, iOS 17.2+).
```
 Message from Arjun: "knock on my door → <app domain>/k/<22-char-random-code>"
    ↓ tap (opens in Safari)
 Safari: "Arjun invited you to Knock Knock."
         Store invite code in a cookie.
         "First, add Knock Knock to your Home Screen:"
         [picture: Share ⬆ → Add to Home Screen → Add]
    ↓ user adds it, opens the 🚪 icon
 Home Screen app: reads the invite cookie
         "Arjun invited you to be neighbours."
    ↓
 "What should neighbours call you?"   [ Riya        ]  [ Next ]
    ↓
 "Knocks only reach you with notifications on."   [ Allow notifications ]  (needs a tap on iPhone)
    ↓
 Optional: "Add your number for calls, FaceTime, WhatsApp and Signal"  [ Add ] [ Later ]
    ↓
 Account created → app calls requestNeighbour(code) → request sent to Arjun
    ↓
 Doors screen: "Waiting for Arjun to accept"  (Arjun is a pending row, not yet a neighbour)

 Arjun's phone: "Riya wants to be neighbours"  [ Accept ]  [ No thanks ]
    ↓ Accept: both are neighbours, Riya's list shows Arjun with [ Knock ]
      No thanks: nothing is sent; Riya keeps seeing "waiting" until the request expires (7 days)
```
- The request is sent only after the account exists, because the callable needs a signed-in caller.
- If the cookie didn't carry over: before the app is installed, "Tap Arjun's link again". For an installed app, type a **6-character one-time code** that Arjun gets
  from Settings (single-use, valid 10 minutes, never the link code) *(builder's call)*.
- If the person already has the app, the link opens in Safari, which can't hand it to the app. Show
  "Open Knock Knock from your Home Screen and tap ‘Have a code?’" and ask Arjun for a one-time code *(builder's call)*.
- The app calls `navigator.storage.persist()` on every start until granted.
- Android/desktop (works, not tested in v0): the same flow with the browser's install prompt.

## 5. Data model (Firestore)
```
users/{uid}
  name: string
  door: 'open' | 'closed'
  doorUntil: Timestamp | null        // auto-reopen time
  ways: Way[]                        // ways in I accept
  defaultWay: Way | null             // primary hand-off button when a door opens
  timeZone: string                   // IANA, for day/night sky, "local midnight" and "tomorrow 8:00"
  house: HouseSpec                   // 3D house customisation (0020): roof, wall, leaf/material, hardware, sign, details
  myKnocks: {                        // 3 independently customisable styles (0023); times[] ms <= 4000, max 8 taps
    door:    { times: number[]; power: number }
    knocker: { times: number[]; power: number }
    bell:    { times: number[]; power: number }
  }
  streetOrder: string[]              // neighbour uids left-to-right (own house always first, 0022)
  createdAt: Timestamp

  Way = 'whatsapp'|'call'|'facetime_audio'|'facetime_video'|'telegram'|'signal'|'meet'

users/{uid}/private/contact          // owner-only; read by functions
  phone: string | null               // E.164
  facetime: string | null            // phone or Apple ID email
  telegram: string | null            // handle (without @)

users/{uid}/tokens/{token}           // one per device/browser
  updatedAt: Timestamp
  endpoint?: string                  // web-push fallback only; origin must be https://web.push.apple.com,
                                     // https://fcm.googleapis.com, https://updates.push.services.mozilla.com
                                     // or https://*.notify.windows.com (builder's call, 0012)

invites/{code}                       // one active personal link per user; reset = new code
  owner: uid                         // code: random, >= 128 bits (e.g. 22 base62 chars), never typed
  createdAt: Timestamp

inviteCodes/{shortCode}              // type-in fallback only; 6 chars, single-use
  owner: uid
  createdAt, expiresAt: Timestamp    // expiresAt = createdAt + 10 min
  usedAt: Timestamp | null

neighbourRequests/{id}               // owner-side record; one pending per pair; readable only by `to`
  from: uid                          // the person who opened the link
  to: uid                            // the link's owner
  fromName: string                   // snapshot of the requester's name, so the owner sees who is asking
  createdAt, expiresAt: Timestamp    // expiresAt = createdAt + 7 days
  status: 'pending'|'accepted'|'declined'|'expired'   // the real status, never readable by `from`

sentRequests/{id}                    // requester-side view, same id; written only by functions; readable only by `from`
  from: uid                          // the requester (the person who opened the link); the read rule matches on this
  to: uid                            // the link's owner
  toName: string                     // snapshot of the link owner's name, for the "waiting for Tara…" row
  createdAt, expiresAt: Timestamp
  status: 'pending'|'accepted'       // never 'declined': a decline leaves it 'pending' until expiresAt, then it is deleted

neighbours/{pairId}                  // pairId = sorted(uidA, uidB).join('_')
  members: [uidA, uidB]
  createdAt: Timestamp

knocks/{knockId}
  from, to: uid
  fromName, toName: string           // snapshot for display
  windowMin: 10                      // fixed 10-min window (0018)
  knockStyle: 'door'|'knocker'|'bell'// chosen from `to`'s house setup (0023)
  knockPattern: { times: number[]; power: number }  // snapshot of `from`'s pattern for `knockStyle`
  createdAt, expiresAt: Timestamp
  status: 'live'|'opened'|'not_now'|'expired'|'cancelled'
  laterToday: boolean                // with not_now
  knockBackUsed: boolean             // false at creation; set true when a Knock back to this missed knock is sent
  answeredAt: Timestamp | null
  handoff: { forFrom: Link[], forTo: Link[] } | null   // set by open(); Link = {way, url}
  handoffTappedAt: Timestamp | null  // first hand-off tap; drives the 5-min fallback + usefulness metric
  pushSentAt, pushReceivedAt: Timestamp | null          // delivery metric, recipient's knock push

notes/{noteId}                       // structured note left on the mat after an unanswered knock (0019)
  from, to: uid
  fromName: string
  knockId: string                    // the expired knock this note came from
  whenLabel: string                  // e.g. "In an hour", "After 8 pm", "9:00 pm"
  whenAt: Timestamp | null           // optional resolved timestamp
  wayIn: Way                         // one connected app from `from`
  createdAt, expiresAt: Timestamp    // expiresAt = recipient's next local midnight
  dismissedAt: Timestamp | null
  knockBackUsed: boolean             // one cooldown-free knock back per note

pushOutbox/{id}                      // emulator/test only: what would have been sent
```
- **Contact privacy:** a phone number, FaceTime handle or Telegram handle never sits in a document another user can read
  until `open()` copies the needed hand-off links into that knock. Only the two parties can read a knock or a note.
- **Security rules:** clients can read their own `users` doc and its subcollections, neighbours' public `users`
  fields (`name`, `door`, `doorUntil`, `ways`, `defaultWay`, `timeZone`, `house`), `neighbours` docs they're in,
  `neighbourRequests` where they're `to` (the owner side, with the real status), `sentRequests` where they're `from`
  (the requester's view, which never shows a decline), `knocks` where they're `from` or `to`, and `notes` where they're
  `from` or `to`. The `invites` and `inviteCodes` collections are not client-readable.
  **Clients write nothing directly** except their own push tokens, and the rule rejects any token whose `endpoint` is outside the push-service allowlist above. The push sender re-checks the allowlist before every request, deletes non-matching records, never follows redirects and uses a short timeout *(builder's call, [0012](decisions/0012-stack.md))*. Everything else goes through callable functions.
- **Callable functions:** `createAccount(name, timeZone)`, `requestNeighbour(code)`, `answerNeighbourRequest(id, accept)`,
  `createInviteCode()` (the 6-character fallback), `resetInvite()`,
  `removeNeighbour(uid)`, `knock(to, knockBackOf?)`, `cancelKnock(id)`, `open(id)`,
  `notNow(id, laterToday)`, `leaveNote(knockId, whenLabel, wayIn, whenAt?)`, `dismissNote(noteId)`,
  `markHandoffTapped(id)`, `setDoor(state, until?)`, `updateProfile(name?, ways?, defaultWay?, phone?, facetime?, telegram?)`,
  `updateHouse(houseSpec)`, `updateMyKnocks(myKnocks)`, `setStreetOrder(uids)`.
- **Neighbour requests** *(builder's call)*: `requestNeighbour(code)` looks up a link code or a short code and creates
  a `pending` `neighbourRequests` doc for its owner (with the requester's `fromName`) and the matching `sentRequests` doc for the requester (with `from`, `to` and the owner's `toName`). It is rate-limited per caller (for example 10 attempts per hour) and replies
  "link not valid" for anything unknown, used or expired. Only the request's `to` can call
  `answerNeighbourRequest`; accepting creates the `neighbours` doc and sets the `sentRequests` doc to `accepted` in the same transaction. A decline
  sets only the owner-side status to `declined` and sends nothing to the requester; their `sentRequests` doc stays
  `pending` until `expiresAt`. Expired requests are treated as gone even before cleanup runs.
- **Scheduled work:** the `expireKnock` task runs at `expiresAt`. A `expireNeighbourRequest` task runs at each
  request's `expiresAt` and deletes both the owner-side and requester-side docs. Door auto-reopen is a task at `doorUntil`. When it runs it rechecks the user's current `doorUntil` and does nothing
  if it has changed or been cleared, so a closure that was extended or ended early is never broken by the earlier task.
- **Delivery metric** *(builder's call)*: the knock push carries a single-use token. The service worker posts it to
  an HTTPS function on receipt (inside `event.waitUntil`), which sets `pushReceivedAt`.
- **Retention** ([0014](decisions/0014-data-kept-during-test.md)): knock records, hand-off links included, are
  kept for the 2-week test, then all knocks and delivery logs are deleted. Testers are told this before joining.

## 6. Out of scope for v0
- Rooms and group knocks
- In-app chat or calls
- Free-text notes on knocks
- Finding people by phone number, contacts or search
- Native iPhone/Android apps (the exit path if web push isn't good enough, [0007](decisions/0007-platform.md))
- Testing on Android (it should work, but nobody in the group has one)
- Scheduled quiet hours (e.g. "door closed 11pm–8am every day")
- Knock history, stats, streaks
- Multiple devices per account and account recovery
- Custom domain ([0015](decisions/0015-setup-and-deploys.md))
- Desktop menubar app, browser extension
- Blocking/reporting beyond silently removing a neighbour
- A request inbox, request counts or badges, and reminders about pending requests

## 7. Risks
- **Add to Home Screen is real friction.** Every iPhone tester must do it before anything works. We measure how
  many invited friends finish onboarding.
- **Knocks look like ordinary notifications** on iPhone: no buttons, default sound. Focus modes may silence them.
  If knocks get missed for this reason, the exit criterion is a native app ([0007](decisions/0007-platform.md)).
- **The invite cookie must cross from Safari to the Home Screen app.** Check this first on a real iPhone. A
  short-code fallback (single-use, 10 minutes) is in the flow.
- **Replacing a notification by `tag`** (the fade) is unconfirmed on iPhone. Check it on a real device.
- **Lost accounts** if someone deletes the Home Screen app ([0010](decisions/0010-identity.md)). Acceptable for a
  2-week test.
- **Blaze plan** needs a card. Set a budget alert.

## 8. How we'll know v0 works ([0011](decisions/0011-v0-success.md))
The founder + ~8 friends, all on iPhone, use it for **2 weeks**. v0 works if:

| Signal | Target | Measured by |
|--------|--------|-------------|
| Delivery | ≤ 30 s to a locked phone in ≥ 9/10 knocks | `pushReceivedAt − createdAt` per knock (`pushSentAt` is kept for server-side diagnostics) |
| Habit | each person knocks ≥ 3×/week unprompted | knock counts per person per week |
| Usefulness | most opens lead to a real call/chat | `handoffTappedAt` on opened knocks, plus asking testers |
| Feel | nobody finds it rude or naggy | a short chat with each tester at the end |
| Onboarding (watched, no target) | invited friends who finish onboarding | accounts created vs invites sent |

**Before the test starts**, each of these must pass on at least two real iPhones with the deployed app:
1. Invite link in Safari → Add to Home Screen → the Home Screen app shows the invite, creates the account and
   sends the request; the link owner accepts and both can knock.
2. A knock arrives with the screen locked; tapping it opens the full-screen door. A knock sent while the app is
   visible also shows a notification, and a later locked-phone knock still arrives.
3. Open → the knocker gets "Riya opened" with their phone locked.
4. `tel:`, `facetime:`, `wa.me` and `signal.me` links work from the Home Screen app.
5. On expiry the notification fades to "Arjun knocked · 4:10" (or the fallback works).
6. A closed door blocks knocks, and it reopens on time.

## 9. Setup and deploys ([0015](decisions/0015-setup-and-deploys.md))
- Local development uses the Firebase emulators under `demo-knock-knock`. No real project or account needed.
- The founder creates the Firebase project (Blaze, budget alert), the GitHub repo and the App Hosting backend.
- The coding agent asks before the first deploy and before any push to a deploying branch.
- Invite links use the App Hosting default domain; "knock.app" in these docs is a placeholder.

## 10. Look, motion and sound ([0016](decisions/0016-look-motion-and-sound.md)–[0024](decisions/0024-answering-from-inside.md))
- **Locked visual direction (round 6.6 / `docs/design/step-2-looks-v20.html`):**
  - **Houses & street:** real 3D with `three.js` orthographic camera, flat-tone + ink-edge shader under one world-fixed
    light (`65°`), from one Blender model built from code (`D = 76` depth, zero-collision hall interior, crisp `1024×256`
    anisotropic nameplates) with the SVG door kit as the non-WebGL fallback ([0017](decisions/0017-3d-houses.md),
    [0020](decisions/0020-customisable-houses-and-doors.md)).
  - **UI chrome:** Inter typography, Light / Dark / System app appearance, and a unified **frosted-glass** surface
    language (`backdrop-filter: blur(22px) saturate(1.5)`) for floating controls over the 3D street — header buttons,
    Search pill, Notes tray, and the floating `.doorcard` dock ([0022](decisions/0022-street-navigation-search-arrange-and-sky.md)).
- **The hero moments:** walking up to a door (live camera turn + choreographed frosted dock glide), answering from
  inside your hall (letterbox flap + inward door swing revealing the visitor's name board), and the door opening for the
  knocker. Everything else stays quiet and fast.
- **Sound:** door timbres (8 materials), brass ring knocker, doorbell chime, and door-open cues are synthesized live in
  Web Audio — your rhythm per style (`Door` / `Knocker` / `Bell`) × the house owner's door ([0023](decisions/0023-your-knock-rhythm-and-styles.md)).
  UI cues come from `sensory-ui` where helpful.
- **Rules:** motion reviewed with `web-animation-design` and verified frame-by-frame (`check-move.mjs`); nothing delays
  the hand-off; no error sounds or red for "not now"/"not in"; no presence-style indicators; sounds can be switched off;
  respect `prefers-reduced-motion`.
- **iPhone limits:** in-app sound only after a tap in the session and follows the silent switch; no web haptics;
  interactive figures work with touch.
