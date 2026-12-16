# Knock protocol: mockups and spec Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show decisions 0025–0030 in a new mockup round (6.7 / v21), then bring the spec, `AGENTS.md` and the README in line with them.

**Architecture:** v21 is a copy of the v20 template with the knock screens changed and four phones added. It uses the same live door kit, 3D module and models, so nothing in 3D changes. The docs are updated after the founder approves the screens.

**Tech Stack:** plain HTML, CSS and JS in one template, built by `docs/design/looks/build.mjs`; Vitest (`vitest.film.config.ts`) with Playwright's Chromium.

**Spec:** `docs/superpowers/specs/2026-12-17-knock-protocol-design.md`. Decisions `docs/decisions/0025` to `0030` win where they differ.

**Linear:** KIV-24

## Global Constraints

- Work on `design/step-2-handoff`. Don't push, open a PR or deploy.
- Every commit is GPG-signed (`git log --format=%G?` shows `G`) and runs the git hooks. If signing fails, stop and ask.
- No new dependencies. No changes to `docs/design/door/`, `three/`, `models/`, `blender/` or `/bench`.
- Earlier rounds stay as they are: after a build, `git status` shows no change to `step-2-looks*.html` up to v20.
- The knocker never sees a countdown, a timer length, their group, "not in" or "not now".
- A knock notification never contains a name.
- No red, error sounds or "missed" wording for any quiet outcome. No online-style indicators.
- Motion never delays the hand-off. Respect `prefers-reduced-motion`.
- Timers: first visit 5, neighbour 10, close friend 15, expecting 20 minutes; each up to 60. Wait: 3 hours from the knock. Away: after 3 unanswered in a row, until 24 hours after the last knock.
- Keep every screen from v20 in the new round, except the ones a decision removes.

## Review Focus

1. **Suggesting a time close to midnight.** Times are for the same day only, so at 11:50 pm there's nothing to offer and **Come back later** isn't shown. *Task 2, `laterTimes`.*
2. **Tapping Knock twice.** The second tap must not land on **Take it back**. *Task 1, "a double tap doesn't take the knock back".*
3. **Waiting on the knocked screen.** It must look the same however long you wait. *Task 1, "nothing changes while you wait".*
4. **Several states showing at once.** Only one state's words and buttons can be visible or focusable. *Task 1, "shows one state at a time".*
5. **No WebGL or no network for three.js.** The new screens must work with the drawn houses. *Task 3, "works without three.js".*

## File map

| File | Change |
|---|---|
| `docs/design/looks/template-v21.html` | New, copied from `template-v20.html` |
| `docs/design/looks/build.mjs` | Builds v21; `--out` copies are v21 |
| `docs/design/looks/knock-v21.test.mjs` | New: checks the page's behaviour |
| `docs/design/step-2-looks-v21.html` | Built |
| `docs/spec-v0.md`, `AGENTS.md`, `README.md` | Updated after approval |

Run one test file with: `npx vitest run --config vitest.film.config.ts docs/design/looks/knock-v21.test.mjs`

---

### Task 1: The knocker's side

**Files:**
- Create: `docs/design/looks/template-v21.html`, `docs/design/looks/knock-v21.test.mjs`, `docs/design/step-2-looks-v21.html` (built)
- Modify: `docs/design/looks/build.mjs`

**Interfaces:**
- Produces: `doorPage(...)` states `idle | knocked | resting | noted | later | coming | opened | away`. `view._page = { set(state), open(quiet?), later(time) }`, where `time` is text such as `"10:30 pm"`. `PEOPLE.omar.away = true`.

| State | Line under the name | Buttons, top to bottom |
|---|---|---|
| `idle` | It's night there / It's daytime there | **Knock** · Back to street |
| `knocked` | You knocked | **Back to street** · Leave a note · Take it back |
| `resting` | You can knock again after 12:41 am | **Back to street** |
| `noted` | Note left on the mat | **Back to street** · "Goes from the mat at midnight" |
| `later` | Can you come back at 10:30 pm? | **I'll come back** · Can't make it |
| `coming` | See you at 10:30 pm | **Back to street** · "We'll remind you both" |
| `opened` | opened the door | hand-off, as in v20 |
| `away` | Away | **Back to street** |

- [ ] **Step 1: Write the failing tests** in `knock-v21.test.mjs`. Open the built page by `file://` in Chromium, walk up to Riya on `#s-hero`, and use these tests:
  - `"says nothing about time or outcome"`: the page's `innerText`, and all its `aria-label`s, don't match `/min(utes)? left|not in\b|not now|maybe later today/i`.
  - `"nothing changes while you wait"`: after **Knock**, the dock's text is the same straight away and after `page.clock.fastForward("04:00:00")`.
  - `"a double tap doesn't take the knock back"`: the box of `[data-takeback]` in `knocked` doesn't overlap the box `[data-knock]` had in `idle`.
  - `"shows one state at a time"`: for every state, exactly one `.actions [data-s]` is visible, and no button in the others can take focus.
  - `"taking it back starts the wait"`: **Take it back** leads to `resting`, with no Knock button visible.
  - `"leaving a note ends the knock"`: **Leave a note** then **Leave it at the door** leads to `noted`.
  - `"a later time can be accepted or declined"`: after `_page.later("10:30 pm")`, **I'll come back** leads to `coming`; **Can't make it** leads to `opened` with **WhatsApp Riya** visible.
  - `"an away neighbour can't be knocked"`: at Omar's door there's no Knock or Leave a note, and the text says "Away".
- [ ] **Step 2: Run the tests.** Expected: FAIL, because `step-2-looks-v21.html` doesn't exist.
- [ ] **Step 3: Copy the template and add v21 to `build.mjs`.** `render("template-v21.html", fill3d(), …)` as v20 does. Write v20 with the other finished rounds, and give `outs` and the log line v21. Add a header comment: "v21: round 6.7: the knock protocol (decisions 0025–0030)".
- [ ] **Step 4: Change `doorPage`** to the states above. Replace `notin` everywhere. `stateOf` and Dev's label say "You knocked" instead of the minutes, and "Away" for Omar. A knock back from a note ignores the wait.
- [ ] **Step 5: Build and run the tests.** `node docs/design/looks/build.mjs`, then the test command. Expected: PASS. `git status --short docs/design` lists only v21 files, the test and `build.mjs`.
- [ ] **Step 6: Commit:** `Add round 6.7 mockups: the knocker's side of the new knock (KIV-24)`

### Task 2: The person at home, and the lock screen

**Files:**
- Modify: `docs/design/looks/template-v21.html`, `docs/design/looks/knock-v21.test.mjs`

**Interfaces:**
- Consumes: `view._page.later(time)` from Task 1.
- Produces: `laterTimes(nowMin: number): number[]` (minutes since midnight): the next three half-hours at least 15 minutes away and before midnight. `__kk.laterTimes` and `__kk.setHomeTime(min)` for tests. `#s-incoming` is at 9:41 pm by default.

- [ ] **Step 1: Write the failing tests:**

```js
expect(laterTimes(21 * 60 + 41)).toEqual([1320, 1350, 1380]); // 9:41 pm → 10:00, 10:30, 11:00 pm
expect(laterTimes(23 * 60 + 10)).toEqual([1410]);             // 11:10 pm → 11:30 pm
expect(laterTimes(23 * 60 + 50)).toEqual([]);                 // 11:50 pm → nothing left today
```

  - `"no times left today hides Come back later"`: after `setHomeTime(1430)`, the button isn't visible and **Open** still is.
  - `"suggesting a time"`: **Come back later**, then "10:30 pm", then **Ask Arjun to come back** shows "You asked Arjun to come back at 10:30 pm", and Arjun's phone (`#s-opened`) is in `later` with that time.
  - `"staying silent is always there"`: before answering, the screen shows "Arjun can't tell you're here" and a **Back to street** button.
  - `"the lock screen never names the knocker"`: in `#s-lock`, the items marked `data-n="knock"` and `data-n="passed"` contain no name from `PEOPLE` or `ME`.
- [ ] **Step 2: Run them.** Expected: the new tests FAIL, Task 1's pass.
- [ ] **Step 3: Change `#s-incoming`.** Buttons: **Come back later** and **Open** side by side, then a quiet **Back to street**. Replace the `notnow` tray with a `later` tray: title "Come back later", the `laterTimes` chips, "Pick a time" with the existing wheel limited to times left today, and **Ask Arjun to come back**. Sending it opens the door part-way, then closes it. The result shows at once and doesn't wait for the door.
- [ ] **Step 4: Add the `#s-lock` phone** ("On the lock screen") with these notifications, in this order:
  - `knock`: "There's a knock at the door"
  - `passed`: "The knock has passed"
  - "Riya opened the door"
  - "Riya opened the door: come back at 10:30 pm?"
  - "10:30 pm with Riya"
- [ ] **Step 5: Build and run the tests.** Expected: PASS.
- [ ] **Step 6: Commit:** `Round 6.7: three ways to answer, and a lock screen without names (KIV-24)`

### Task 3: Setting it up, and review

**Files:**
- Modify: `docs/design/looks/template-v21.html`, `docs/design/looks/knock-v21.test.mjs`

**Interfaces:**
- Consumes: the v21 page from Tasks 1 and 2.
- Produces: phones `#s-timers`, `#s-neighbour` and `#s-away`.

- [ ] **Step 1: Write the failing tests:**
  - `"shows the default timers"`: the rows in `#s-timers` read First visit 5 min, Neighbour 10 min, Close friend 15 min, Expecting 20 min.
  - `"timers stop at 60 minutes"`: pressing + thirty times on a row shows 60 min and disables the button.
  - `"works without three.js"`: with requests for `three` blocked, every phone has visible text and there are no page errors.
- [ ] **Step 2: Run them.** Expected: the new tests FAIL.
- [ ] **Step 3: Add the phones:**
  - `#s-timers` ("How long a knock lasts", opened from My door): the four rows, each with − and + in steps of 5 from 5 to 60, and the line "Visitors never see this."
  - `#s-neighbour` ("A neighbour", opened from Neighbours): Riya's house; **Neighbour | Close friend**; a switch "Expecting them today"; "Where you talk" with the app chips, where unconnected apps are dimmed as in the note sheet; the line "Riya sees where you talk, not the rest."
  - `#s-away` ("After three unanswered knocks"): Omar's door in the `away` state.
- [ ] **Step 4: Rewrite the page's words.** The heading is "Round 6.7: a knock that leaves no trace". Update the intro, the bar, each changed phone's caption and note, and the "What I decided for you to check" cards. List the *(builder's call)* items from 0025–0030 there.
- [ ] **Step 5: Build and run the tests.** Expected: PASS. Then run `npm run check` (expected: clean) and `node docs/design/door/check-move.mjs --page v21` (expected: no FAIL lines).
- [ ] **Step 6: Review the screens.** Screenshot every phone in Light and Dark and look at each one. Then use `baseline-ui`, `fixing-accessibility` and `web-animation-design` on the changed parts, and fix what they find.
- [ ] **Step 7: Commit:** `Round 6.7: timers, neighbour settings and the away door (KIV-24)`
- [ ] **Step 8: Stop for the founder.** Open the page with `open docs/design/step-2-looks-v21.html` and ask what to change. Don't start Task 4 until they approve it.

### Task 4: The spec, AGENTS.md and README

**Files:**
- Modify: `docs/spec-v0.md`, `AGENTS.md`, `README.md`

**Interfaces:**
- Consumes: the approved v21 screens and wording.

- [ ] **Step 1: Spec sections 1 to 3.** Status: locked after round 6.7 / v21, decisions 0001–0030.
  - The knocker only ever sees **opened**, **come back later** or **away**.
  - Vocabulary: remove Not now and Not in; change Knock, Note and Knock back; add Peephole, Come back later, Agreed visit, Away, Close friend, Expecting and House rules.
  - Redraw the flow and the states, and rewrite rules, hand-off and notifications from 0025–0030.
- [ ] **Step 2: Spec section 4.** Describe the v21 screens.
- [ ] **Step 3: Spec section 5.** The split below is what keeps the timer hidden:
  - `knocks/{id}`: readable only by `to`. Keeps `expiresAt` and `windowMin`, adds `group: 'first'|'neighbour'|'close'|'expecting'`. `status: 'live'|'opened'|'later'|'expired'|'taken_back'|'noted'`. Drops `laterToday` and `knockBackUsed`.
  - `sentKnocks/{id}`: same id, readable only by `from`. `state: 'sent'|'opened'|'later'|'taken_back'|'noted'`, `createdAt`, `clearsAt` (+3 hours), `handoff`. It never holds `expiresAt`, the group or an expired state, and isn't written when a knock expires.
  - `visits/{id}`: `knockId`, `from`, `to`, `at`, `status: 'suggested'|'accepted'|'declined'|'ended'`. Readable by both.
  - `users/{uid}/private/door`: `timers: { first, neighbour, close, expecting }`, `closeFriends: uid[]`, `expecting: { [uid]: Timestamp }`. Owner only.
  - `neighbours/{pairId}`: adds `talkOn: Way | null` and `openedTo: uid[]` (who has been let in, so first visits can be told apart).
  - `knockLimits/{from_to}`: `unansweredInRow`, `lastKnockAt`. Not readable by clients.
  - `sentLimits/{from_to}`: `nextKnockAt`, `awayUntil`. Readable only by `from`.
  - Callables: remove `notNow`; add `comeBackLater(id, at)`, `answerVisit(visitId, accept)`, `setKnockTimers(timers)`, `setNeighbour(uid, { closeFriend?, expectingToday? })` and `setTalkOn(uid, way)`. `cancelKnock` and `leaveNote` succeed after the knock has expired.
  - Tasks: `expireKnock` changes only the `to` side. `clearKnock` runs at `clearsAt` and is the only thing that sets `awayUntil`. `remindVisit` runs at `at`.
  - The knock push has no name in its payload.
- [ ] **Step 4: Spec sections 6 to 10.** Out of scope: add phone-number sign-in, contact matching, paid extra knocks and agreed times on another day. Before-the-test checks: replace number 5 with "On expiry the notification changes to 'The knock has passed', with no name", and add one for a reminder reaching both phones. Update the round and decision numbers in section 10.
- [ ] **Step 5: `AGENTS.md`.** Update the stage, the decision range, the locked mockup file and the `check-move` command to v21. Remove the "Newer than the spec" note. Rewrite build steps 2, 4, 6 and 7 for the new rules. Add the `knock-v21.test.mjs` run to the `test:film` note.
- [ ] **Step 6: `README.md`.** Rewrite core flow steps 2 to 4 and the decided list for 0018 and 0025–0030. Keep the pitch.
- [ ] **Step 7: Check for leftovers.**

Run: `grep -nEi 'not now|not in"|later today|min left|is knocking|10-min|0001–0024|v20' docs/spec-v0.md AGENTS.md README.md`
Expected: only lines that say what a decision replaced. Then check that every relative `.md` link in the three files points to a file that exists.

- [ ] **Step 8: Commit:** `Update the spec, AGENTS.md and README to the new knock protocol (KIV-24)`, then set KIV-24 to Done.

---

**Not in this plan:** the app itself. `functions/src/rules/windows.ts` still has the old 5, 15 and 60 minutes. Step 2's build plan replaces it, after Task 4.
