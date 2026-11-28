# Design ideology research for Knock Knock

Sources: Family Values (benji.org), Invisible Details of Interaction Design (Rauno Freiberg's Craft series, rauno.me), UX Language / Product Language Framework (Quinn Keast). Researched 2026-11-28. Quotes are short and attributed. Note: the two essay pages did not name an author in the fetched text; attributions below reflect how they are publicly credited (benji.org is Benji Taylor, Family's designer; rauno.me is Rauno Freiberg, which the Family essay itself references). Treat those two names as likely but not confirmed by the fetched text.

Reminder of the screens: Doors list, knock sheet, full-screen incoming door (Open / Not now), "Door's open" hand-off.

---

## 1. Family Values (benji.org/family-values, 8 July 2024)

**What it is:** A designer's write-up of how the team behind Family (an iOS self-custody crypto wallet, from the team that built the delight-heavy messaging app Honk) made a complex product feel welcoming. Not a tutorial.

### Key principles
- Three pillars: **Simplicity, Fluidity, Delight**, framed as respecting the user's time, intelligence and experience.
- **Gradual revelation.** Show one thing at a time. Use compact "trays" that overlay or grow out of the thing you tapped, so context is preserved instead of replaced by a new page. One focus or one primary action per tray. Only the user triggers them.
- **Each successive tray has a clearly different height**, so the change is visible. Content is sometimes rewritten to make that work.
- **Fluidity: nothing teleports.** Every element that changes should visibly become the next thing, with consistent "physical rules". Animation exists to explain how you got from A to B. Examples: tabs move in the direction of travel; a button label morphs "Continue" to "Confirm" keeping shared letters; a spinner flies into the nav to show where a pending item lives.
- **Persist what persists.** If a component carries into the next step, keep it in place rather than redrawing it. Only change the part that changed (even in empty-state text).
- **Smooth motion builds trust**; glitches erode it. Quality comes from thousands of small decisions.
- **Delight is selective.** The "delight-impact curve": potential for delight rises as frequency of use falls. Novelty wears off like candy. Put the rich moments on rare, significant events (wallet creation, backup confetti), and keep frequent flows (send) restrained with small touches.
- **Consistency of polish everywhere** (the "fancy restaurant with a dirty bathroom" idea). Delight should not be in one place only.
- Utility, performance and security are table stakes; accept slower launch for craft.

### How it applies to Knock Knock
- **The knock sheet is a tray.** It should grow out of the Knock button on the neighbour's row (origin-aware), have one job (how / how long / tag), and a single primary action. Do not navigate to a new page for it.
- **Incoming door and "Door's open" should be one continuous object.** When the user taps Open, the Open button/door morphs into the hand-off button rather than cutting to a new screen. Keep the neighbour's avatar and name in the same place across both screens; only the changing parts (verb, button label) animate. The Open to hand-off label morph (like "Continue" to "Confirm") is a good fit.
- **Direction carries meaning.** A knock sent should visibly leave (from your row toward the neighbour); a knock arriving should come in. A door that opens should feel like a door opening, not a fade.
- **Gradual revelation for the Doors list:** neighbour row = name, state, Knock. Defaults for how/how long/tag should be sticky so the sheet is usually one tap. Reveal options only when asked.
- **Delight placement (per the curve):**
  - Frequent and should stay quiet: opening the app, scrolling Doors, tapping Knock, the knock sheet confirm, toggling your own door.
  - Rare and can be warm: first-ever door opened, first knock answered, onboarding/inviting the first neighbour, a neighbour's first time at your door, a streak-less "you two haven't talked in a while" moment (optional, careful of guilt).
- **Empty states are a delight spot** (Family animates an arrow for first-use browser empty state). The empty Doors list is seen once or twice: invest there.
- **Trust through motion:** the "sent" state needs to feel confirmed (a knock leaving, a small settle) so users do not double-knock out of uncertainty.
- Consistent polish: the "Not now" and "Door closed" states deserve the same craft as "Open".

---

## 2. Invisible Details of Interaction Design (rauno.me/craft/interaction-design, July 2023)

**What it is:** An essay in Rauno Freiberg's Craft series on the unspoken reasoning behind interactions that feel right, with iOS/macOS examples. Reflects on why, to build intuition and vocabulary.

### Key principles
- **Metaphors and consistency.** Reusable metaphors (layers/cards you can throw away, book pages) let people guess gestures they were never taught.
- **Kinetic physics / momentum.** Dismissals keep the velocity and angle of the throw; interactions are interruptible, not fixed animations you wait out.
- **Swipe gestures: when to trigger.** Lightweight, previewable actions can fire during the gesture. Destructive or committing actions fire on release, so people can change their mind mid-gesture.
- **Responsive gestures.** Give immediate, proportional feedback to touch, then animate once a threshold passes. Do not make people wait for an animation to finish before they can act again (iOS Settings back-swipe counterexample).
- **Spatial consistency.** Things should come from and return to the same place so the source is never ambiguous (Clock always emerges from the Island).
- **Fluid morphing** between states and shapes.
- **Frequency and novelty (the key section).**
  - Animation provides object permanence, focal points and delight, but knowing when not to animate is the harder skill.
  - A thing used hundreds of times a day (command menu) gets annoying: after the hundredth viewing a fade becomes "cognitive burden". A routine action is not special enough to "merit a special flourish".
  - His own case: animations on an active indicator and list changes felt sluggish within days; removing motion from core interactions made the app feel much faster.
  - High frequency + low novelty = instant. macOS context menus appear instantly; Cmd+Tab never animates and a fast press skips the UI altogether. A brief confirming blink then a fade out on close is acceptable.
  - Input modality matters: touch is direct and benefits from motion more than keyboard/mouse.
- **Fidgetability.** Satisfying, purely tactile interactions (AirPods case, Pencil tip) have value beyond utility.
- **Scroll landmarks.** Help people not lose their place.
- **Touch content visibility.** Fingers hide content; show feedback offset from the finger (loupe, key pop-ups), and keep drags alive when the finger drifts off the track.
- **Implicit input.** The ideal input is none: context reveals intent (Maps on glance, Wallet brightening, blurring in the app switcher).
- **Fitts's law.** Big targets, corners and edges are fast; place the important actions where thumbs land. Radial/equidistant options allow directional muscle memory.
- **Scrolling hijack** annoyances: do not steal in-progress input.

### How it applies to Knock Knock
- **Frequency map** (the core takeaway for our product):
  | Interaction | Frequency | Novelty | Treatment |
  |---|---|---|---|
  | Open app / Doors list render | Very high | Nil | Instant. No entrance stagger, no skeleton theatre. Render from cache. |
  | Tap Knock on a row | High | Low | Immediate press response (scale/tint within a frame), sheet opens fast (short, ~150-200 ms, interruptible). If a default is remembered, consider one-tap knock with the sheet only for changes. |
  | Knock sheet choices (how/how long/tag) | High | Low | No animated flourishes; segmented controls that change instantly. |
  | Toggle your own door open/closed | Medium | Low | Quick, tactile, small state change; a short confirming motion at most. |
  | Receiving a knock (incoming door) | Lower, high stakes | Medium | This is the one place motion earns its keep: it is an interruption, so it needs a clear focal point and a sense of arrival. Still quick to act on. |
  | Tapping Open / Not now | Per knock | Low | Immediate response. The buttons must be usable the instant the screen appears (no waiting for the entrance animation to finish). |
  | "Door's open" hand-off | Per success | Medium | One tap, one big target, no extras. A short, satisfying door-open beat is fine, then get out of the way. |
  | First run, first door opened, first answered knock | Rare | High | Allowed to be delightful (see Family). |
- **Interruptible motion.** Every transition (sheet, incoming door, hand-off) must be cancelable mid-flight, and controls active during entrance.
- **Trigger timing.** Sending a knock is a commit (it notifies a person): fire on tap release/confirm, not on press. If a swipe gesture (e.g. swipe to dismiss "Not now") exists, "Not now" can be light and fire on release; keep it forgiving. Never fire "Open" mid-gesture, because it tells the knocker you are there.
- **Thumb reach (Fitts).** Open and Not now at the bottom, large, with Open the primary. The Knock button sits at the trailing edge of each row at full row height. Hand-off button is the largest thing on screen.
- **Touch visibility.** Show press and "sent" feedback offset from the thumb (the row can show status text, not just a pressed tint under the finger).
- **Implicit input.** Respect context: if a door is closed (focus/DND/schedule), do not make the knocker discover that by failing; show it up front. If the user is already in the app when a knock arrives, present it in-app; if it is in the background, a push that opens straight to the incoming door.
- **Spatial consistency.** Knock sheet always rises from the row you tapped; incoming door always arrives the same way; hand-off always lands where Open was.
- **Fidgetability (small, optional):** the door knock itself (a haptic double-tap rhythm on send and receive) is the one tactile signature worth owning. Keep it quiet and reserved for the knock.
- **Do not hijack:** do not trap scroll or steal focus with auto-presented screens when the user is mid-action in the app; queue gently.

---

## 3. UX Language, Product Language Framework (uxlanguage.com, by Quinn Keast)

**What it is:** An MIT-licensed UX copywriting and style framework (with GitHub source) built around a fictional book-recommendation product, meant to be consulted while designing. Pages: Overview, Voice and tone, Actionable language, Style and mechanics, Word list, References. There are no dedicated pages for notifications, onboarding, loading or permissions; the relevant material sits inside Actionable language and Voice and tone. (Word list and References not read in depth.)

### Key principles
- **Voice constant, tone adjusts.** Voice is sage (calm, assumes positive intent even when things go wrong), curious, confident. Tone moves along funny/serious, formal/casual, respectful/irreverent, enthusiastic/matter-of-fact based on how the user probably feels.
- **Tone by situation.** Success: encourage, do not claim credit, do not imply it was easy. Neutral: confident, tie action to benefit, do not introduce doubt. Negative: be honest, give next steps, do not downplay, and do not tell users how they feel.
- **Buttons:** sentence case; action buttons are verb + noun ("Add book"); confirm buttons pair outcomes ("Cancel / Discard", never "No / Yes"); in tough moments buttons can sound human.
- **Headings** short, sentence case, no terminal period. Labels drop articles; conversational headings keep them.
- **Lead with the action, then the outcome.** Avoid permissive "you can".
- **Errors:** say the problem, offer a fix, avoid the words "error" and "failure" ("Sorry, we couldn't save your changes. Try again?"). Passive voice is acceptable to avoid blame.
- **Confirmations** only for irreversible or hard-to-reverse actions; verb + noun question title; plain "This can't be undone."
- **Success messages** address the user, not the system ("Recommendation sent!" not "successfully completed"); reinforce the value; suggest a next step.
- **Empty states** are transitional and positive; teach what belongs here and offer a next step. Avoid "Oh no, there's nothing…".
- **Placeholders/helper text:** avoid unless needed; never as labels; be terse.
- **Mechanics:** present tense for results ("Book added"), numerals for numbers, "Today / Tomorrow" over dates, am/pm lowercase with a space, relative durations ("20 minutes ago"), avoid abbreviations and idioms, positive framing ("Remember to save" over "Don't forget"), avoid "easy" (sets expectations that can make people feel bad), contractions encouraged, curly quotes/apostrophes, no directional cues ("at the bottom right"), inclusive language.

### How it applies to Knock Knock
- **Voice:** calm, warm, plain. Sage: assume positive intent of the other person. No guilt, no nagging, no streaks. Tone is casual and matter-of-fact (not jokey on every screen); enthusiasm reserved for door opening.
- **No error vocabulary for social outcomes.** "Not now" and "not in" are neutral outcomes. Never use red, warning icons, "failed", "declined", "rejected", "no response", "missed" or "unanswered". Use neutral, factual, kind lines, e.g. "Maya isn't around right now." / "No answer. That's okay." / "Door's closed for now." Prefer passive framing that avoids blame (per the framework).
- **Reserve true error language** for real system problems (offline, push blocked, send failed), and then follow the framework: say what happened, give a fix, no "error/failure": "Couldn't send your knock. Try again?" Show it distinct from social outcomes.
- **Buttons:** sentence case, short verbs. "Knock" (not "Send knock request"), "Open", "Not now", and on hand-off a verb + destination such as "Call on FaceTime" / "Open WhatsApp". Pair outcomes where a choice is needed (e.g. "Keep door open / Close door"). Avoid "Yes/No", "OK/Cancel".
- **Success copy** addresses the person, present tense, factual: "Knock sent." / "Maya's at the door." rather than "Knock successfully delivered."
- **Do not tell the user how they feel** (no "Don't worry!" / "Sorry you missed this!").
- **Empty states** (positive, transitional, next step): "Your neighbours will show up here." with a clear "Invite someone" action. Closed-door empty state: "Your door's closed. Nobody can knock." with an "Open door" action, not an alarming warning.
- **Confirmations:** knocks are expiring and cheap, so no "Are you sure?" on Knock or Not now. Reserve confirmation for truly irreversible things (remove a neighbour, delete account) with outcome-paired buttons.
- **Time language:** relative and short ("2 min ago", "Until 6 pm", "Expires in 5 min"); numerals; lowercase am/pm.
- **Avoid "easy"/"just"/"quick" in copy** and avoid exclamation marks everywhere except genuinely rare delight moments.
- **Notification copy** (not covered by the framework, derived from its principles): lead with the person and action, present tense, no urgency theatre: "Maya is knocking" with a subtitle for how ("wants to FaceTime"). No badge counts, no "you missed 3 knocks".

---

## Top 12 rules for Knock Knock's UI

1. **High-frequency, low-novelty interactions are instant and quiet:** Doors list render, Knock tap, sheet choices, door toggle get no flourish. (Rauno, Frequency & Novelty)
2. **Spend delight on rare moments only:** first-run, empty Doors list, first door opened, first answered knock; never on the every-day tap. (Family, delight-impact curve; Rauno)
3. **Never make people wait on animation:** all transitions are interruptible and controls are live the moment the screen appears, especially Open / Not now. (Rauno, Responsive Gestures)
4. **Nothing teleports:** the knock sheet grows out of the tapped row; incoming door to "Door's open" is one continuous morph with the avatar and name staying put. (Family, Fluidity; Rauno, Spatial Consistency)
5. **One focus, one primary action per surface:** knock sheet is a tray with sticky defaults, hand-off is a single big button. (Family, Gradual revelation)
6. **Commit on release, not on press:** sending a knock and opening a door notify another person, so fire them on confirmed release and never mid-gesture. (Rauno, Swipe Gestures)
7. **Primary actions in thumb reach and large:** bottom-anchored Open, full-height row Knock buttons, biggest hand-off button. (Rauno, Fitts's Law)
8. **Not answering is neutral, never an error:** no red, no warning icons, no words like "failed", "declined", "missed"; use calm, factual lines such as "Maya isn't around right now." (UX Language, voice and tone, errors; product principles)
9. **Reserve real error styling and the "Sorry, couldn't... Try again?" pattern for system faults only**, with a fix offered and no "error/failure" wording. (UX Language, Error messages)
10. **Copy is sentence case, verb-led, present tense, and addresses the person:** "Knock", "Open", "Not now", "Knock sent", "Maya's at the door"; outcome-paired buttons instead of Yes/No. (UX Language, Actionable language)
11. **Empty and closed states are positive and transitional, with a next step:** "Your neighbours will show up here" + Invite; "Your door's closed" + Open door. (UX Language, Empty states; Family, empty-state craft)
12. **Show motion that confirms and reassures, not decorates:** the sent knock visibly leaves, the door visibly opens, status text sits offset from the thumb; haptic knock rhythm is the one signature tactile flourish. (Family, trust through motion; Rauno, Touch Content Visibility and Fidgetability)
