# Knock Knock

## Commands
```sh
npm run dev     # Firebase emulators (Auth 9099, Firestore 8080, Functions 5001, UI 4000; project demo-knock-knock)
                #   + next dev on :3000 (smoke uses :3100) pointed at them. Builds functions first; needs Java 21.
npm test        # Vitest under the Auth + Firestore emulators: unit, Firestore rules and web config tests.
                #   The functions emulator isn't started yet (step 2 extends this). The docs/design tests aren't in it.
npm run test:film  # Vitest for the design tooling (vitest.film.config.ts): the bench kit export and the teaser pipeline
                #   (docs/design/**/*.test.mjs). No emulators; needs ffmpeg + ffprobe, Playwright's Chromium (pretest:film
                #   installs it), the anatomy kit (~/.claude/skills/anatomy) and the network (compose loads Geist from Google
                #   Fonts). Runs one file at a time: under parallel load capture.test.mjs's frame 0 sometimes differed.
                #   Also runs the round 6.7 mockup tests (docs/design/looks/knock-v21.test.mjs: the knock states, the three
                #   answers, timers and the lock screen); alone: `npx vitest run --config vitest.film.config.ts
                #   docs/design/looks/knock-v21.test.mjs` (loads three.js from a CDN).
npm run check   # tsc --noEmit + ESLint for root tests/configs (tests/, e2e/, *.config.ts), web/ and functions/
                #   (web runs `next typegen` first so it works in a fresh checkout)
npm run smoke   # builds functions, then Playwright (WebKit iPhone 15 + Chromium) under the emulators:
                #   loads the home page, which signs in anonymously and shows "connected".
                #   Step 2 extends it to the real knock -> open -> tel: flow. Also runs e2e/bench.spec.ts on Chromium
                #   (/bench: 14 tests; fails on page errors and console errors or warnings). Alone, without the
                #   emulators: `npx playwright test e2e/bench.spec.ts --project chromium`.
npm run bench:export  # writes web/public/bench/{kit.js,kit.css,house.glb} from docs/design (the /bench route's house kit); rerun after
                #   changing door-kit.js, kk3d.js, door.css or house.glb. Needs the anatomy kit (~/.claude/skills/anatomy).
npm run film    # renders the 29 s bench teaser to docs/design/film/out/teaser.mp4 (+ teaser-web.mp4, contact.png): captures
                #   /bench?film=1 frame by frame (starts next dev on :3200 if needed), mixes the sound, composes, encodes,
                #   measures (+ waveform.png). Needs ffmpeg (libx264) and ffprobe. `-- --size 960x540` for a preview,
                #   `--from/--to` for a range (written to its own teaser-<from>-<to>[-WxH].mp4, never over the master),
                #   `--endline "..."` for the end card's line, `--no-capture` to reuse out/frames, `--no-sound` for a
                #   silent cut. Sound is Pixabay audio kept out of git: run
                #   `node docs/design/film/sounds/fetch.mjs` once to download it into docs/design/film/sounds/ (local only);
                #   the credits, trims and gains live in docs/design/film/sounds/manifest.json.
                #   `node docs/design/film/sounds/tap.mjs` sets the end-card knock's timing: tap space three times.
```
- Stop `npm run dev` before `npm run smoke` or `npm test`; emulator ports can't be shared.
- The functions emulator warns that Node 22 doesn't match the host's Node 24. Expected locally; Cloud Functions
  runs Node 22.

Product idea: instead of texting "hi" and waiting, you **knock**. If they open, you're talking right away. If they
don't, they're not around. See `README.md` for the pitch.

## Stage: step 2 design locked (decisions 0001–0030, round 6.7 / v21); next: plan and build step 2
- **Start here if you're picking this up:** `docs/spec-v0.md` and `docs/decisions/` (0001–0030) are locked from the
  approved round 6.7 mockups (`docs/design/step-2-looks-v21.html`). Round 6.7 changed how a knock works (0025–0030): no
  name on the notification, timers set by the person at home and never shown, three ways to answer (silent, Open, Come
  back later), notes as the only thing left behind, the 3-hour wait and "away". The 3D is unchanged since round 6.6.
  See `docs/handoff/2026-11-28-step-2-design.md` for founder preferences on costs, merging, and GPG-signed commits.
- Read `docs/spec-v0.md` and `docs/decisions/` (0001–0030) before building. If code and spec disagree, raise it; don't
  silently pick one.
- New product decisions get a new `docs/decisions/NNNN-title.md` (context, decision, alternatives, principle check).

## Stack ([0012](docs/decisions/0012-stack.md))
- **Next.js** (App Router, TypeScript) as an installable web app, tested **iPhone-first**
  ([0007](docs/decisions/0007-platform.md)). Hand-written service worker at `public/firebase-messaging-sw.js`.
- **UI:** shadcn/ui + Tailwind CSS; components copied in from Arc UI, Pin UI and sensory-ui through the shadcn
  CLI; Motion (`motion`) when a component needs it ([0016](docs/decisions/0016-look-motion-and-sound.md)).
- **Houses:** real 3D with **three.js** (orthographic camera, a flat-colour shader with ink edges that keeps the
  illustrated look), from one glTF model built in **Blender from code** ([0017](docs/decisions/0017-3d-houses.md)).
  Lazy-loaded after the street shell; rendered on demand. The SVG door kit is the fallback without WebGL.
  `three` is a web dependency (so far only `/bench` uses it).
- **Firebase:** Anonymous Auth, Firestore (live via `onSnapshot`), callable Cloud Functions for **all** writes,
  task-queue functions for knock expiry, FCM web push, App Hosting.
- **Tests:** Vitest, `@firebase/rules-unit-testing`, Playwright. Emulators for everything local.
- **Reference for Firebase wiring:** [firebase/friendlyeats-web](https://github.com/firebase/friendlyeats-web)
  `nextjs-end`. Port its patterns to TypeScript; don't fork the app.

## Layout
```
web/                 Next.js app (src/app, src/lib/firebase/, src/components/); web/AGENTS.md has Next 16 agent
                     notes: read it before writing Next-specific code
web/src/app/bench/   dev-only route /bench: the asset bench (shadcn + Motion + three). The page 404s in production, but
                     its kit in web/public/bench/ (kit.js, kit.css, house.glb) is static and still served there
functions/           Cloud Functions (TypeScript, builds to functions/lib/): callables, expiry task, push sender
functions/src/rules/ pure knock rules (timers, 3-hour wait, away, one live knock, door, transitions), unit-tested (only the window helpers so far)
scripts/             helper scripts (require-java.mjs)
tests/rules/         Firestore security rules tests
e2e/                 Playwright smoke test; bench.spec.ts (the /bench route, Chromium only)
vitest.config.ts  vitest.film.config.ts  playwright.config.ts  firebase.json  .firebaserc  firestore.rules
tsconfig.json  eslint.config.mjs   root type-check/lint for tests/, e2e/ and the root configs (web/ and functions/ have their own)
package.json         root scripts: dev, test, test:film, check, smoke, bench:export, film
docs/design/         step 2 design: mockups (step-2-looks-v*.html, built by looks/build.mjs), the SVG door kit (door/),
                     the old asset bench (asset-bench.html + bench/bench.mjs, frozen), the 3D house (blender/house.py ->
                     models/house.glb + house.blend), research and handoff notes
docs/design/film/    the teaser pipeline (npm run film): timeline.mjs (beats, camera), capture.mjs (fake-clock capture),
                     compose.html + compose.mjs (window, camera, cursor, end card -> h264 + AAC), sound.mjs (cue sheet
                     from the timeline, ffmpeg mix), sounds/ (manifest.json, fetch.mjs, tap.mjs; the mp3s are ignored),
                     measure.mjs, film.mjs; out/ ignored
.agents/skills/      workspace agent skills (knock-design-and-3d, knock-teaser-film), loaded on demand
```
`apphosting.yaml` (step 5) and `firestore.indexes.json` do not exist yet.
`web/src/lib/utils.ts` is `export { cn } from "cn"`: the shadcn 4.x generator's output (the `cn` package is a
clsx + tailwind-merge drop-in) and registry components import it. Intended; don't replace it with a hand-written helper.

## Getting started (feedback loop first, then features)
Prereqs: Node 24.12+ (the Firebase client and test packages require it; the deployed Functions runtime stays on Node 22), Java 21 (emulators; `brew install openjdk@21`), `firebase-tools` (a root devDependency).
Changing a 3D model also needs Blender 5.3+ (`brew install --cask blender`):
`blender -b -P docs/design/blender/house.py -- docs/design/models/house.glb docs/design/models/house.blend`.
Steps 1–4 need no real Firebase project. Java 21 is keg-only: it's on PATH via `~/.zshrc` for interactive shells;
non-interactive shells (agents, scripts) need `export PATH="/opt/homebrew/opt/openjdk@21/bin:$PATH"`.

1. **Scaffold and the four commands. (Done.)** `create-next-app` into `web/` (TypeScript, App Router, ESLint),
   `firebase init` (Firestore, Functions in TS, Emulators; App Hosting waits for step 5, it needs a real project), `shadcn init` in `web/`, port
   friendlyeats' `lib/firebase` setup to TS. Add Vitest and Playwright. `dev`, `test`, `check` and `smoke` all pass on an empty app (smoke can
   just load the home page at this point). Commit.
2. **Smallest knock → open, end to end.** Two emulator users made neighbours by a seed script; `knock(to)` (no
   pre-knock sheet, [0018](docs/decisions/0018-knock-model.md)) writing both sides of the knock: `knocks` for the person
   at home with the default timers ([0026](docs/decisions/0026-knock-timers.md)) and `sentKnocks` for the knocker, which
   never holds the end time (spec §5). `open(id)` with the rules in transactions; 3D Street screen with walk-up +
   frosted-glass door dock showing "You knocked" ([0022](docs/decisions/0022-street-navigation-search-arrange-and-sky.md)),
   inside-hall answer screen with Open and Back to street ([0024](docs/decisions/0024-answering-from-inside.md)), and
   immediate hand-off with the first-visit house rule ([0021](docs/decisions/0021-ways-in-and-handoff.md),
   [0030](docs/decisions/0030-house-rules.md)), live via `onSnapshot`. No push. Turn the smoke test into the real
   knock → open → hand-off check. `functions/src/rules/windows.ts` still has the old 5/15/60-minute windows; replace it.
   Carry-overs from the step 1 review:
   - `npm run dev` should also watch-build functions (today it builds once in `predev`).
   - `npm test` needs the functions emulator and a functions build, and `fileParallelism: false` for the rules
     project once rules tests clear shared emulator state.
   - `firebase-status` can show "connected" from a cached anonymous user (fresh Playwright contexts are unaffected).
3. **Invites and names.** `/k/[code]`, `acceptInvite`, name step, the Safari → Home Screen cookie hand-over
   and the short-code fallback. The smoke test starts from an invite link.
4. **Push, locally.** Service worker, token registration, push sender writing to `pushOutbox` in emulator mode:
   "There's a knock at the door" to the person at home, with no name in the payload ([0025](docs/decisions/0025-the-peephole.md)),
   and "opened" to the knocker. Tests assert the outbox, including that the knock push has no name.
5. **First deploy and a real iPhone.** **Ask the founder first** ([0015](docs/decisions/0015-setup-and-deploys.md));
   they create the project and repo. Then add App Hosting (`firebase init apphosting`, `apphosting.yaml`). Check the pre-test list in spec §8 items 1–4 on real iPhones. If delivery
   or the invite hand-over fails, stop and report before building further.
6. **Expiry and the quiet outcomes.** `expireKnock` (the home's side only) + "The knock has passed" push; Leave a note
   and Take it back, both working after expiry ([0026](docs/decisions/0026-knock-timers.md),
   [0027](docs/decisions/0027-nothing-left-behind.md)); Notes on the mat + Knock back ([0019](docs/decisions/0019-notes-on-the-mat.md));
   Come back later with `visits`, accept/decline and `remindVisit` ([0028](docs/decisions/0028-three-ways-to-answer.md));
   `clearKnock`, the 3-hour wait and away ([0029](docs/decisions/0029-knocking-again.md)); the 5-minute "reach out when
   you can" fallback.
7. **Door, My knock, and settings.** Open/closed with auto-reopen; Build your door ([0020](docs/decisions/0020-customisable-houses-and-doors.md)),
   3-style My knock ([0023](docs/decisions/0023-your-knock-rhythm-and-styles.md)), Arrange your street, How long a
   knock lasts, a neighbour's page (close friend, expecting today, where you talk; [0026](docs/decisions/0026-knock-timers.md),
   [0030](docs/decisions/0030-house-rules.md)), and settings (phone, FaceTime, Telegram, ways in, invite reset, remove
   neighbour).
8. **Ready for the test.** Delivery-metric logging, `handoffTappedAt`, onboarding polish, the full spec §8
   checklist on real iPhones, the tester data notice ([0014](docs/decisions/0014-data-kept-during-test.md)).

## Design, motion and sound ([0016](docs/decisions/0016-look-motion-and-sound.md)–[0024](docs/decisions/0024-answering-from-inside.md))
- **Ideology:** [Family values](https://benji.org/family-values),
  [Rauno: interaction design, frequency & novelty](https://rauno.me/craft/interaction-design#frequency-novelty),
  [UX Language](https://www.uxlanguage.com/overview). Distilled into 12 rules in `docs/design/research/ideology.md`.
- **Mood:** [Inspora](https://www.inspora.design/) for direction only. Never copy a specific creator's work.
- **Icons:** the `draw-icons` skill ([skills.ronykax.com/draw-icons](https://skills.ronykax.com/draw-icons)).
  **Design-system lint:** [`@shadcn/lint`](https://github.com/shadcn-ui/lint).
- Research notes: `docs/design/research/`. Locked mockups: `docs/design/step-2-looks-v21.html` (round 6.7).
- **Components:** [Arc UI](https://uiarc.dev/), [Pin UI](https://www.pinui.xyz/#components),
  [Bencho](https://bencho.dev/), installed through the shadcn CLI and restyled to one frosted-glass & Inter theme ([0022](docs/decisions/0022-street-navigation-search-arrange-and-sky.md)).
- **Houses & street** are real 3D ([0017](docs/decisions/0017-3d-houses.md), [0020](docs/decisions/0020-customisable-houses-and-doors.md), [0024](docs/decisions/0024-answering-from-inside.md)): one model in every view (no part may depend
  on the camera; hall interior verified clear of door swing at export), checked in the asset bench: `npm run dev -w web`,
  then `/bench` (Outside/Inside, turn, take apart, tweak, System/Light/Dark). `docs/design/asset-bench.html` and
  `bench/bench.mjs` are frozen; `/bench` is the live bench. Check camera moves frame by frame
  (`node docs/design/door/check-move.mjs --page v21`), not by feel.
- **Sounds:** all door timbres (8 materials), brass ring knocker, doorbell chime, and door-open cues are synthesized
  live in Web Audio — user's 3-style knock patterns × the house owner's door ([0023](docs/decisions/0023-your-knock-rhythm-and-styles.md)).
  [sensory-ui](https://www.sensory-ui.com/) for subtle UI cues where helpful.
- **Motion review:** use the `web-animation-design` skill (Emil Kowalski's animations.dev) for every piece of
  motion before calling it done.
- Motion never delays the hand-off. No error sounds or red for silence, "come back later" or "away". Nothing that looks like online
  presence. Sounds can be switched off. Respect `prefers-reduced-motion`.
- Check the licence before adding any component, figure or sound. **Ask the founder before buying any Pro tier.**

## Product principles (check every decision against these)
- **A knock is a moment, not a message.** No unread piles, no guilt. Knocks expire.
- **Zero small talk.** Once the door opens, you're in the conversation with no extra step.
- **Not answering is a normal outcome**, not a failure, and shouldn't feel rude to either side.
- **Respect the door.** People control when they can be knocked on.

## Engineering rules (from the first line of code)
- Set up the feedback loop before features: one command each for dev, test, lint/typecheck, and a smoke test of the core knock → open flow. Put the commands at the top of this file.
- The smallest thing that works end to end beats complete layers. Get one knock from user A to user B and opened, then build out.
- Prefer boring, well-supported tools. Every dependency should earn its place.
- Small commits on your branch, one concern each. Don't push, create remotes or deploy unless asked.
- Before saying something works, run it and show the output.

## Git, PRs, CI costs and review workflow
- **Paid review bots and CI:** treat every AI review, CI re-run, or deploy trigger as costing money. Never `@mention`
  `@greptileai` to re-review. Request CodeRabbit at most once per PR head commit (only if needed and not already
  reviewed); keep PRs under 100 files so CodeRabbit does not skip them. Batch fixes into one commit and defer minor
  comments to a follow-up PR instead of pushing extra commits. Check whether checks already ran on the head SHA before
  triggering anything, and ask the founder if unsure.
- **PR merge gate:** ping the founder when a PR is mergeable instead of merging unprompted. Mergeable means: all status
  checks finished on the head commit; CodeRabbit reviewed the latest commit; and Greptile has a real full code review
  on the PR (its security-only review and rate-limit/out-of-credits notices do not count; when Greptile is out of
  credits, its most recent full review on that PR counts). Minor-only comments do not block. Use normal merge commits
  (not squash) for stacked PRs.
- **Verified commits:** every pushed commit must show Verified on GitHub. Never set a repo-local `user.email` or
  disable GPG signing; let the founder's global git config and GPG key apply. Verify with `git log -1 --format=%G?`
  (must print `G`). Never force-push or rewrite pushed history without asking.
- **Install and workspace hygiene:** install dependencies with one root `npm ci` (`web/` is a workspace; running
  `npm ci` inside `web/` wipes root `node_modules`). Keep untracked scratch files or old local drafts in a gitignored
  folder (such as `.local/`). Never commit, push, or start building code during an active review cycle or right after a
  design lock without explicit approval.
- **Large binaries and storage:** do not commit large videos or enable paid storage (such as Git LFS). Upload exported
  video cuts as GitHub Release assets, and never commit or upload raw third-party audio files whose licence forbids
  standalone redistribution.
- **Visual craft bar:** do not ship cheap workaround overlays (hazy nameplates, abrupt pop-in/out legibility hacks)
  that fall below the rest of the app's polish.

## Keep this file current
When the stack, commands or layout change, update this file in the same commit.
