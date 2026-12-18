# Handoff: step 2 design (2026-11-28)

For the next agent picking up Knock Knock. Read this, then `AGENTS.md`, `docs/spec-v0.md` and
`docs/decisions/` (0001–0016) before doing anything.

## Where things stand
- **Step 1 is done and merged.** `main` (`d646cea` at handoff) has the spec, all decisions, and the scaffold with
  the four commands (`npm run dev | test | check | smoke`). Everything passes locally.
- **Repo:** github.com/souvikmishra/knock-knock, public, **AGPL-3.0**. Every commit on `main` is GitHub-verified.
- **This branch** (`design/step-2-handoff`, local only, not pushed) adds the design research, the mockup page and
  this handoff. Ask the founder before pushing or opening a PR (see "Costs" below).
- **Step 2 hasn't started.** The founder wants to **revisit the visual design first**, then plan and build step 2.

## Decisions made after the spec was first written (all already in docs/decisions and the spec)
- 0005: neighbours by **double opt-in** (opening an invite link sends a request; the owner accepts). Requests expire
  after 7 days; "No thanks" is silent. Link codes ≥128 bits; a separate 6-char, single-use, 10-minute type-in code;
  `requestNeighbour` rate-limited. Owner-only `neighbourRequests` + requester-side `sentRequests` (never shows a decline).
- 0005/0003: **Knock back** skips the cooldown **once per missed knock** (`knock(..., knockBackOf)` + `knockBackUsed`).
- 0011: delivery is measured from the tap (`createdAt`) to `pushReceivedAt`.
- 0012: push fallback reuses the FCM VAPID key; push endpoints restricted to known push services; the service worker
  shows a notification for **every** push, including when the app is open (silent, same tag, then the page closes it).

## Founder preferences (also in Claude's memory for this project)
- **Costs: review bots and CI cost money.** Never @mention `@greptileai` to re-review (it burned all 50 free credits).
  CodeRabbit: at most one request per PR head commit, only if needed. Batch fixes into one commit; send minor comments
  to a follow-up PR. Before triggering any bot, CI run or deploy, check it hasn't already run and say what it costs.
- **Merging:** the founder now asks to be **pinged** when PRs are mergeable rather than having the agent merge, unless
  they say otherwise. Gate: checks finished; CodeRabbit reviewed the latest commit; Greptile's most recent full review
  counts while it's out of credits; minor-only comments don't block. Use normal merge commits (not squash) for stacked PRs.
- **Commits must be verified:** the global git config signs with the founder's GPG key, tied to their Gmail. Don't set a
  repo-local `user.email` or disable signing. Check with `git log -1 --format=%G?` (must print `G`).
- **Never force-push or rewrite pushed history** without asking.
- Plain language, ask one question at a time, offer options with a recommendation.

## Environment notes
- Java 21 for the emulators: non-interactive shells need `export PATH="/opt/homebrew/opt/openjdk@21/bin:$PATH"`.
- **Disk is tight** (about 4 GB free at handoff). Check `df -h /System/Volumes/Data` before installing anything big.
- Stop `npm run dev` before `npm test` / `npm run smoke` (emulator ports clash). Smoke uses port 3100.

## The design question (what to do next)
1. **Open `docs/design/step-2-looks.html`** in a browser (`open docs/design/step-2-looks.html`). It shows three
   directions for the Doors list and the full-screen incoming door, each with a "Play the knock" button:
   - **A · Porch light**: dark, warm amber glow on open doors, lit doorway, Bricolage Grotesque + DM Sans.
   - **B · Front door**: daylight, painted teal door with brass knocker, Fraunces + Public Sans.
   - **C · Doorbell**: signal-yellow bell, chunky press-down pills, Unbounded + Manrope.
   The founder hasn't picked yet. They also want the directions **revisited against the new design references**.
2. **New design references** (founder, 2026-11-28), with research notes in `docs/design/research/`:
   - Ideology: Benji's "Family values" (benji.org/family-values), Rauno's interaction design, especially *Frequency &
     Novelty* (rauno.me/craft/interaction-design#frequency-novelty), UX Language (uxlanguage.com/overview).
     → `docs/design/research/ideology.md` ends with **12 rules for Knock Knock's UI**.
   - Inspiration: inspora.design (mood only; never copy a creator's work).
   - Icons: the `draw-icons` skill (skills.ronykax.com/draw-icons; installed locally as a Claude skill).
   - Design-system upkeep: `@shadcn/lint` (github.com/shadcn-ui/lint).
   - UI libraries: Arc UI (uiarc.dev) and Pin UI (pinui.xyz).
   - Illustrations / 3D: the `anatomy` skill or Linejig (linejig.com/docs).
   - Sound: sensory-ui (sensory-ui.com).
   → `docs/design/research/ui-tooling.md` and `docs/design/research/illustration-icons.md`.
3. **Key findings to carry into the redesign:**
   - **Frequency decides motion:** the Doors list, Knock tap, sheet choices and door toggle are instant and quiet;
     delight goes to rare moments (first run, empty list, first door opened). The door-opening morph is the one hero animation,
     and it never delays the hand-off button.
   - **Not answering is neutral:** no red, no "failed / declined / missed".
   - **Door hero:** build our own with the `anatomy` skill as pure SVG (server component + one small client component for
     motion, CSS glow, no WebGL). **Linejig is not a fit for the hero** (iframes on a third-party origin, no door in the free
     set; Pro is $37 one-time and needs a licence check for a public AGPL repo; founder's call, don't buy).
   - **UI libraries:** our shadcn style (`base-nova`) is on **Base UI**; **Arc UI is built on Radix**, so adopting it means two
     primitive libraries. Copy ideas or single free items only. **Pin UI's MIT licence is unverified** (README only, no LICENSE
     file); check before vendoring (Lamp Switch is the candidate for the door toggle). Skip Presence Cards (no presence rule).
   - **@shadcn/lint** (0.x, MIT) plugs into the existing `eslint .` in `web/`; ignore vendored folders.
   - **sensory-ui** (MIT) works with Base UI wrappers but has **no knock/door cue** (we make our own Web Audio sound), no
     explicit iOS unlock step, and mutes when Reduce Motion is on by default. Test on a real iPhone.
   - **Icons:** after the palette is chosen, run `draw-icons` for door-open, door-closed, knock, knock-back and invite; lucide
     for generic ones at a matching stroke; neutral glyphs for FaceTime/WhatsApp/Signal unless brand use is cleared.
   - **Conflict to resolve:** the ideology notes suggest a haptic knock rhythm, but **iPhone web apps have no haptics** (0016).
     Treat that as "visual + sound only".
   - Keep third-party notices (`THIRD_PARTY.md`) with the first vendored file.
4. **Suggested sequence:**
   1. With the founder, revise the mockups (they live in `docs/design/step-2-looks.html`) using the 12 rules and the
      findings above, and get a pick. Consider also mocking the **knock sheet** and **Door's open**, since the door → open
      morph is the hero moment.
   2. Record the choice as **decision 0017 (visual direction)**: palette tokens, type, door art approach, motion and sound plan.
   3. Plan step 2 (superpowers `writing-plans`). Scope from AGENTS.md step 2 plus the three step 1 carry-overs, styled in the
      chosen direction. Builder's call to settle in the plan: how a browser becomes one of the two seeded users in emulator
      mode (e.g. a dev-only "Sign in as Arjun / Riya").
   4. The founder previously chose **subagent-driven** execution for plans.
   5. One PR at the end; CodeRabbit reviews it once on open. Ping the founder when it's mergeable.

## Files
- `docs/design/step-2-looks.html`: the three mockup directions (open locally; Artifact publishing needs a claude.ai login).
- `docs/design/research/ideology.md`, `ui-tooling.md`, `illustration-icons.md`: full research notes with sources.
- `docs/superpowers/plans/2026-11-27-step-1-scaffold.md`: the step 1 plan, for format reference.
