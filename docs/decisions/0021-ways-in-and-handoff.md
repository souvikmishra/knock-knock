# 0021: Ways in and hand-off (chosen after the door opens, connected apps only)

- **Status:** Accepted (amends [0002](0002-after-the-door-opens.md); amended by [0030](0030-house-rules.md): the home's app on a first visit, then one the pair chooses)
- **Date:** 2026-12-16

## Context
In [0002](0002-after-the-door-opens.md), the knocker picked a **way in** on a pre-knock sheet before knocking. With [0018](0018-knock-model.md) removing the pre-knock sheet, hand-off selection moves to the moment the door actually opens — when both people are live and ready to talk. Design rounds 4–6.6 also surfaced Telegram alongside WhatsApp, Call, FaceTime, and Signal for the founder's circle.

## Decision
1. **Supported ways in:** `whatsapp`, `call`, `facetime_audio`, `facetime_video`, `telegram`, `signal`, and `meet`.
   - `telegram` hands off via `https://t.me/<handle>` (or phone link where configured).
   - Call, FaceTime, WhatsApp, Signal, and Meet keep their URL schemes from [0002](0002-after-the-door-opens.md).
2. **Connected in settings ("Ways in"):** each user connects the apps they accept and picks a default primary way in. Unconnected apps appear dimmed in **Leave a note** ([0019](0019-notes-on-the-mat.md)) with a direct link to *Ways in*, never blocking a knock.
3. **Immediate one-tap hand-off on open:** the instant a knock is opened, both sides see:
   - One large primary hand-off pill (the mutually supported default, e.g., **`WhatsApp Riya`** / **`WhatsApp Arjun`**), live immediately — never delayed by the door-opening animation ([0016](0016-look-motion-and-sound.md)).
   - Smaller alternate pills underneath for the other mutually connected ways (e.g., **`Call`**, **`FaceTime`**) plus **`Done`**.
4. **Contact privacy unchanged:** phone numbers, FaceTime handles, and Telegram handles stay in `users/{uid}/private/contact` (owner-only) until `open()` resolves and writes the hand-off links onto that specific knock document.

## Alternatives considered
- **Keep picking the way in before knocking:** forces an extra step before every knock even when the other person isn't in.
- **Auto-launch the call/app without a tap on open:** blocked by iOS Safari/PWA gesture requirements and feels startling when you aren't holding the phone to your ear yet.

## Principle check
- **Zero small talk:** one tap from *"Door's open"* straight into WhatsApp, Call, FaceTime, Telegram, or Signal.
- **A knock is a moment, not a message:** Knock Knock never hosts the conversation itself.
