# UI tooling research: Arc UI, Pin UI, @shadcn/lint, sensory-ui

Checked 2026-11-28 from the sites, registry JSON and the GitHub API (read only; nothing installed).
Our stack: Next 16, React 19, Tailwind 4, shadcn 4.x CLI, style `base-nova` (**Base UI primitives**, not Radix),
lucide icons, `@/` aliases, no `components/ui` yet (only `firebase-status.tsx`).

## Summary table

| | Arc UI | Pin UI | @shadcn/lint | sensory-ui |
|---|---|---|---|---|
| What | 256 animated components + 132 blocks | 24 recreated-from-shots components + "Blocx" sections | ESLint/Oxlint rules enforcing a Tailwind v4 design system | Sound layer: wrappers around your shadcn components with a `sound` prop |
| Licence | Free tier MIT (c) Elia Kuratli; Pro proprietary | README says MIT; name/logo/demo media excluded | MIT | MIT |
| Cost | Free: 122 comps + 22 blocks; Pro paid | Free | Free | Free |
| Primitives | **Radix** (Switch: `@radix-ui/react-switch`; Bottom sheet: `@radix-ui/react-dialog`) | None (plain React + CSS) | n/a | Wraps whatever is in your `@/components/ui/*`; so Base UI for us |
| Styling | Own CSS modules + own tokens (`foundation.css`), Tailwind not needed | Own CSS file per component | Tailwind v4 only | Tailwind via your base components |
| Extra deps | `motion`, `lucide-react`, Radix packages | `motion` | `@shadcn/lint`, `@typescript-eslint/parser` | none beyond your base components (Web Audio) |

## 1. Arc UI (uiarc.dev)

**What.** React component library with a lot of motion, built to be agent-friendly (per-component Markdown pages, `llms.txt`).
Source is copied into the project.

**Install (our setup).**
1. Add the registry to `components.json`: `"registries": { "@uiarc": "https://uiarc.dev/r/{name}.json" }` (ours is currently `{}`).
2. `npx shadcn@latest add @uiarc/arc-foundation`, then import `@/components/arc/foundation.css` once at the app root.
3. `npx shadcn@latest add @uiarc/<name>` per component. Files land in `components/arc/<name>/` (tsx + CSS module).
4. Needs `npm i motion lucide-react` (lucide already in our config). Optional `ArcProvider link={Link} image={Image}` for Next routing.
5. MCP: `claude mcp add --transport http arc https://uiarc.dev/api/mcp`. Not needed; `llms.txt` + registry URLs suffice. Skip it (extra moving part; Pro registry access goes through it).

**Licence.** Free components and blocks: plain MIT. Only duty is to keep the copyright + permission notice. Registry
items carry **no header** (checked `switch.json`), so we must add the notice ourselves, e.g. a `THIRD_PARTY.md` or `NOTICE` entry for
`web/src/components/arc/`. Pro is proprietary (per seat, no redistribution; may be used in an open-source end product only if Pro files are
a minor part, keep the "from Arc Pro" notices and declare them excluded from the project licence). **Our repo is public AGPL, so Pro files would
need an AGPL exclusion statement. Avoid Pro.** Pricing is the founder's call anyway (Black Friday up to 30% off is running; not a reason to buy).
AGPL-3.0 and MIT are compatible (MIT code can be included in an AGPL work).

**Compatibility risks.**
- **Radix, not Base UI.** Every Arc component we inspected is Radix-based (`Switch`, `BottomSheet`). Adding them puts `@radix-ui/*` next to `@base-ui/react` in the bundle: two primitive systems, two behaviour models. Cost is real for the "door must open fast" rule.
- Arc does not use shadcn themes. It uses its own tokens (CSS modules + `foundation.css`), so it does **not** inherit `base-nova` look; we would need to map Arc tokens onto our shadcn variables (or edit the source).
- Arc CSS modules are invisible to `@shadcn/lint` (lint targets Tailwind classes); that is fine but means Arc files sit outside the lint-enforced system. Exclude `components/arc/**` from lint.
- Reduced motion is handled in components (switch: no stretch, instant thumb; bottom sheet: jumps between detents). Good.
- Motion version: Arc registry just says `motion`; check it against the version we install.

**Free components relevant to us (from `llms.txt`).**
- List rows: Swipe actions (free; likely not needed, swipe-to-delete is a guilt-pile smell), Reorderable list, Avatar, Avatar group, Badge, Card, Empty state.
- Toggles: **Switch** (free, Radix + motion, press-stretch, thumb 42x24), Toggle group, Billing toggle, Theme switcher.
- Segmented / chips: **Segmented control**, **Chip group**, Radio cards, Toggle group.
- Sheets / drawers: **Bottom sheet** (free; Radix Dialog + motion, detents `[0.45, 0.92]`, drag with velocity, touch drag, reduced-motion fallback, dynamic viewport height; no explicit safe-area docs, so test on iPhone), Drawer, Dialog.
- Buttons: Button, Action button, Confirm morph, Hold to confirm (too much friction for Open/Not now; do not use).
- Countdown / expiry: **Countdown** (free), Progress. (Knock expiry visual.)
- Toasts: Toast, Toast stack (we should barely need toasts; "no unread piles").
- Avatars: Avatar, Avatar group.
- Free blocks (22): Empty states, Notification center (risky: pile semantics), Page header, OTP input (sign-in later); the rest are marketing.
- **Pro only (do not rely on):** Slide to confirm, Padlock toggle, Arming switch, Sheet stack, Share sheet, Presence stack, Glass segmented/tab bar, Undo toast, Celebrate button, Time dial. The most door-like ones (Padlock toggle, Arming switch) are Pro.
- Rule conflict: **Presence stack** and **Live visitors** are presence features, forbidden by 0009 (and Pro anyway). Avatar group is fine if it never implies online status.

**Verdict.** Useful as a source to copy from, but mismatched on primitives. Best use: copy **Segmented control / Chip group / Countdown / Bottom sheet** visuals and motion tokens, ideally re-implemented on Base UI components, rather than adopting the Radix versions wholesale. If we install any, install only that one item.

## 2. Pin UI (pinui.xyz)

**What.** Shadcn Labs project by Rachit Thakur. Components recreated from Pinterest design shots, each one a single TSX file plus a CSS file, using `motion`.

**Install.** No package. `npx shadcn@latest add https://pinui.xyz/r/<name>.json` (e.g. `lamp-switch.json`). Files go to `components/pinui/<Name>.tsx` + `<name>.css` (keep the two together; the TSX imports the CSS relatively). Only npm dep seen: `motion`. `react` is assumed present.

**Licence.** README says MIT; name, logo and demo media excluded (see pinui.xyz/terms). Caveats: the repo root has **no LICENSE file** (GitHub licence API returns 404) and
registry files carry **no licence header** (checked `lamp-switch.json`). So the MIT claim rests on the README only. Before use, ask the author to add a LICENSE
file or open an issue, and record the README statement in our NOTICE. Don't reuse the "Pin UI" name or demo media.

**Compatibility.** Framework-agnostic (plain React + CSS), so no Base UI/Radix clash. Cons: its own CSS and hard-coded sizes/colours (Lamp Switch CSS uses Inter without loading it, and a "scaling" comment), so it will not follow our tokens until we edit the CSS. No keyboard/ARIA statements found on the pages I could read (pages render mostly dynamically; the Lamp Switch page showed only "OnOff"). Verify a11y by reading source.

**Component list (24 + 5 blocks).** Swap Card, Liquid Tabs, Thermal Dial, **Lamp Switch**, Joystick, Weather, Magnify, Progress Image, Prompt Composer, Calendar Card, Chat Room, Dynamic Drop Zone, Cover Drop, Sling Slider, **Presence Cards**, Theme Switch, Reader Card, Search Card, Selection List, Desk Computer, Liquid Voice, File Box, Copy Paste Pad, Task Card. Blocx: Storybook Hero, PartyLabs Hero, Smart Pricing, Contact Form, Synais Footer.

**Fit for Knock Knock.**
- **Lamp Switch** (`lamp-switch.json`; deps `motion` only; uses `animate` from `motion/react` in `useEffect`): the strongest candidate for the **open/closed door toggle**. It is a literal "light on/off" metaphor, which maps well to "door open/closed". Needs a check that it is touch-friendly (tap target size) and that the animation can be shortened or skipped under reduced motion (not confirmed; read source before adopting). Also wire it as a real `role=switch` for a11y if it is not.
- **Liquid Tabs**: possible segmented control for Doors list filters; low priority.
- **Selection List**: possible for knock-sheet options; read source first.
- **Presence Cards**: demo shows a "Welcome" list of people and a calendar-like grid; I could not confirm it shows online status. Our rule (0009/0016) allows only door open/closed. **Do not use unless the source has no online/active/last-seen state.** Probably skip.
- Chat Room, Prompt Composer, Liquid Voice: out of v0 scope (post-handoff conversation is elsewhere).

## 3. @shadcn/lint

**What.** ESLint (>=9.30) / Oxlint (>=1.80) plugin for Tailwind v4 design systems, built so agents get actionable errors ("`p-4` is not allowed on `<Button>`: it owns its spacing"). v0.2.5 on npm (so pre-1.0, ~3.6k stars, 96 commits, no GitHub releases listed). MIT. Self-reported evals only. Node >=20.19. Peer deps: `eslint >=9.30`, `@typescript-eslint/parser >=8.40`. Dependencies: `cn 0.4.0`, `@eslint/core`.
Interesting: our `web/src/lib/utils.ts` re-exports `cn` from the `cn` package, which the lint package also depends on (version 0.4.0 vs our ^0.5.2; check for duplicate install).

**Rules.** `no-restyle` (className overrides on components that own their styling; configurable allow/deny by category `layout|spacing|typography` and per-component `contracts`), `no-raw-colors` (e.g. `bg-pink-500`), `no-arbitrary-values` (`p-[13px]`), `no-inline-styles`, `no-unknown-classes`, `require-static-classes` (no `` `bg-${x}` ``).

**Install and wire-in (proposal; not run).**
```
npm install -D @shadcn/lint @typescript-eslint/parser -w web
```
Add to `web/eslint.config.mjs` (we already use flat config with `defineConfig`; `eslint-config-next` already brings the TS parser, so check whether the explicit parser entry is even needed):
```js
import { plugin as shadcn } from "@shadcn/lint";
// ...inside defineConfig([...]):
{
  files: ["src/**/*.{ts,tsx}"],
  ignores: ["src/components/ui/**", "src/components/arc/**", "src/components/pinui/**", "src/components/ui/sensory-ui/**"],
  plugins: { shadcn },
  rules: {
    "shadcn/no-raw-colors": "error",
    "shadcn/no-arbitrary-values": "error",
    "shadcn/no-inline-styles": "error",
    "shadcn/no-unknown-classes": "error",
    "shadcn/require-static-classes": "error",
    "shadcn/no-restyle": ["error", { allow: ["layout"] }],
  },
},
```
The existing `check` script (`next typegen && tsc --noEmit && eslint .`) needs **no change**: lint runs inside `eslint .`. The root `npm run check` fans out and picks it up.
Discovery reads `components.json` (ours has `tailwind.css: src/app/globals.css`, aliases `@/components/ui`) so tokens and components are found automatically; verify that `cn` from the `cn` package is recognised as a class merge function (else set `settings.shadcn.mergeFunctions`). SETUP.md says: install in the package that owns the lint config, do not enable rules blindly, and switch `no-restyle` off for component source directories.
Docs to read before enabling: `docs/design-systems.md`, `docs/how-it-works.md` in the repo.

**Caveats.**
- Tailwind v4 only (fine). Variable resolution is one hop; dynamic class building trips `require-static-classes`.
- It only sees Tailwind classes. Arc and Pin UI use CSS modules/plain CSS, so they escape the rules; keep their source folders ignored, and restyle them to our tokens by hand.
- `no-raw-colors` and `no-arbitrary-values` will flag copied component source (Pin UI, Arc) if not ignored. Expect to ignore vendored folders.
- Pre-1.0, so pin an exact version.
- Because we use Tailwind 4.3.3 and a stock `eslint-config-next 16.4.6`, check no clash in rule naming (`shadcn/` prefix is unique).

## 4. sensory-ui (sensory-ui.com, shadcn-labs/sensory-ui)

**What.** Synthesized UI sounds (Web Audio, no files, ~28 kB gz). 24 components, 17 cues, 9 packs. Part of Shadcn Labs; MIT. Small project (332 stars, 106 commits, 3 open issues; dev repo uses Biome + Bun + PostHog for its own docs site only).

**Install.**
`npx shadcn@latest add shadcn-labs/sensory-ui/sensory-ui-button` (single component; auto-installs core: `config/{engine,provider,config,sound-roles,registry,use-play-sound}.ts`, `sounds/{core,packs}`) under `components/ui/sensory-ui/`. Or `.../sensory-ui` for all 24. Requires `components.json` (we have it). Uses registry namespace form `shadcn-labs/sensory-ui/<item>`; no registry entry needed in `components.json` (docs say it is served from the GitHub repo).
Mount in root layout (can stay a server component):
```tsx
import { SensoryUIProvider } from "@/components/ui/sensory-ui/config/provider";
<body><SensoryUIProvider>{children}</SensoryUIProvider></body>
```
Optional `sensory.config.js` (CommonJS; yours, never overwritten).

**Base UI vs Radix: compatible with us.** I read the source via the GitHub API. Each wrapper (`button.tsx`, `switch.tsx`, `dialog.tsx`, `drawer.tsx`, `sheet.tsx`, `tabs.tsx`, `toggle-group.tsx`...) **imports your local `@/components/ui/<x>`** and adds the sound around callbacks (`onClick`, `onCheckedChange`, `onOpenChange`). It is therefore primitive-agnostic. The repo itself uses style `radix-lyra` but depends on both `@base-ui/react` and `radix-ui`, so no hard Radix lock-in is visible.
Risks: (a) wrappers type their handlers as Radix-style `(checked: boolean) => void`; Base UI passes a second `eventDetails` argument and some Base UI components differ in prop names (e.g. `render` vs `asChild`), so a wrapper can drop that argument or fail typecheck; we must `tsc` each one after install. (b) The wrappers import `@/components/ui/button` etc., so the **base shadcn component must be installed first**. (c) The wrapper set mirrors Radix shadcn names (no `Switch` problems seen, but `Drawer` there likely wraps vaul).

**API.**
- `sound` prop: a role string, e.g. `<Button sound="interaction.tap">`; `sound={false}` disables; `volume` 0-1 multiplier. Dialog/Drawer/Sheet also take `closeSound`. Defaults: Button `interaction.tap`, Switch `interaction.toggle`, Dialog `overlay.open`/`overlay.close`.
- Hook: `usePlaySound({ sound })` -> `{ play }`; or `useSensoryUI().playSound(role, { volume })` returns a promise of a handle with `.stop()` or `null` if suppressed. **Use this for the knock sound and the door-open sound** (programmatic, on a gesture path).
- Config: `enabled` (global kill switch), `volume` (default 0.35), `theme` (pack, default `aero`), `categories` (per-category toggles; **`hero` is off by default**), `overrides` (role -> custom audio), `reducedMotion` (`inherit` | `force-on` | `force-off`). Runtime `muted`/`setMuted` from `useSensoryUI()` gives us the in-app settings switch (0016: "All in-app sounds can be switched off in settings").

**Cues (17).** interaction: tap, subtle, toggle, confirm. overlay: open, close, expand, collapse. navigation: forward, backward, tab. notification: info, success, warning, error. hero: complete, milestone. Packs: soft, aero, arcade, organic, glass, industrial, minimal, retro, crisp.
**There is no knock/door cue.** The knock sound still needs our own Web Audio synthesis (or a licensed sample). Custom sounds via `overrides` / the engine's string sources (decoded and cached on first play, so the first play pays a fetch + decode cost; no preload).

**iPhone Safari / PWA caveats (docs silent; code read).**
- Engine does `new AudioContext()` lazily (no `webkitAudioContext` fallback; fine, iOS Safari 14.1+ has the unprefixed one) and `await ctx.resume()` before each play when not `running`. Comments in the source explicitly handle Safari's `interrupted` state (phone call/tab switch).
- **Unlock after a user gesture:** sounds are fired only from user events by design. Anything fired from an effect (e.g. an incoming knock arriving) is silently blocked until the page has had a gesture. This matches 0016's "incoming knock shows the door without sound if the app hasn't been tapped". But note: the singleton context is created on first `playSound`, so the first tap's sound can be unreliable on iOS; best practice is a one-time explicit unlock (`ctx.resume()` + a silent buffer) on the first `pointerdown`, which sensory-ui does not do. Test on a real device.
- **`await ctx.resume()` has no timeout**; if it never resolves outside a gesture, the promise hangs instead of failing. Harmless but avoid awaiting it in UI paths.
- **Silent switch:** Web Audio follows the ring/silent switch on iOS (muted when silent). Not mentioned in docs. This is expected behaviour per 0016; don't fight it. (An `audioSession` type hack exists in newer Safari but is non-standard; not recommended.)
- **Reduced motion:** `inherit` mutes sounds whenever the OS "Reduce Motion" is on (a coupling of sound to a motion pref; iPhone users with Reduce Motion will hear nothing). Decide whether that is wanted; for a knock, the sound is a feature, so probably set `reducedMotion: "force-on"` and gate sound with our own setting instead. The provider listens for live changes.
- Only one sound plays at a time (a new one stops the previous), so tap + sheet-open sounds can cut each other off.
- PWA standalone mode: no special handling needed; the same gesture rule applies. Not verified on device.
- The config file is CommonJS and the provider is a client component; both fine in Next 16.

**Fit.** Good for tap/toggle/sheet open/close cues; set `sound` defaults sparingly ("A knock is a moment"; the docs themselves say to skip sound on rapid buttons and in modals that already play sounds). Never use `notification.error`/`warning` for "Not now" or "not in" (0016: no error sound). Give Open a `hero`/`confirm` cue (enable `hero` category) for door-open, or our own synthesized cue.

## Screen-by-screen suggestions

| Screen | Suggested pieces |
|---|---|
| Doors list | shadcn base-nova list rows (own), Arc **Avatar**/Avatar group visuals (no presence), door-state badge; open/closed shown as "door open/closed" only |
| Knock sheet | shadcn Sheet/Drawer (base-nova, Base UI) with sensory `overlay.open/close`; Arc **Chip group** or **Segmented control** visuals re-done on Base UI Toggle Group; Arc **Countdown** for expiry |
| Full-screen incoming door (Open / Not now) | Our own door figure (Linejig/anatomy). Buttons: stock shadcn Button; Open = sensory `hero`/custom knock cue; Not now = silent, neutral variant (no destructive/red). No Arc/Pin component needed |
| Door's open hand-off | Own screen; one hand-off button with no animation gating (0016). Optional motion only, no component dependencies |
| Open/closed door toggle | Pin UI **Lamp Switch** (after source/a11y/reduced-motion review) or the base-nova Switch with sensory `interaction.toggle`; Arc Switch is the fallback but is Radix |

## Conflicts with our rules

- Arc free tier is MIT but **Radix**-based and unthemed vs `base-nova`; two primitive libraries are a weight/consistency cost.
- Arc Pro and anything from it: founder approval required, and its open-source clause conflicts with our public AGPL unless Pro files are excluded and notices kept. Avoid.
- Pin UI licence is only stated in a README (no LICENSE file/headers). Treat as unverified until clarified.
- Arc Presence stack / Live visitors / Pin Presence Cards: no-presence rule (0009). Skip.
- sensory-ui `notification.error/warning` cues: banned for "not answering" states.
- sensory-ui `reducedMotion: inherit` mutes sound for Reduce Motion users: decide deliberately.
- Delete confirmations / "Hold to confirm" / "Slide to confirm" add friction contrary to "zero small talk".

## Recommended setup (ordered)

1. **Base shadcn components first** (Button, Switch, Sheet or Drawer, Toggle Group, Badge, Avatar), from `base-nova`. These are the system; everything else adapts to them. (Founder decides when to run the CLI.)
2. **Define tokens before vendoring anything:** door open/closed colours, radii, motion durations/easings as CSS variables in `globals.css`. Adjust vendored CSS (Pin, Arc) to read them.
3. **`@shadcn/lint`** (pin exact version) with the config above; ignore vendored dirs (`ui/`, `ui/sensory-ui/`, `pinui/`, `arc/`). Run via the existing `npm run check`. Add a one-line rule to AGENTS.md ("fix every lint error, don't restyle components").
4. **sensory-ui** core + Button, Switch, Sheet/Drawer wrappers only. Mount provider; expose `muted` in settings; set `reducedMotion` deliberately; build a one-time audio unlock on first pointerdown; implement the knock/open sounds ourselves with Web Audio (no cue exists). Typecheck each wrapper against Base UI signatures.
5. **Pin UI Lamp Switch** only if, after reading source, it is accessible (`role=switch`, keyboard, 44px target), honours reduced motion and the LICENSE question is resolved. `npm i motion` arrives with it.
6. **Arc:** copy ideas, or add single free items (Countdown, Chip group, Segmented control) only if there is no Base UI equivalent; accept Radix cost knowingly. Do not add the MCP server or Pro registry. Add a `NOTICE`/`THIRD_PARTY.md` with Arc's MIT notice (items ship without headers), Pin UI and sensory-ui attributions in the same commit as the first vendored file.
7. Test on a real iPhone (standalone PWA): audio unlock, silent switch, bottom-sheet safe-area, touch targets.

## Open risks

- Radix vs Base UI duplication if Arc is adopted.
- Pin UI MIT unverified (README only); no headers in registry files.
- sensory-ui: Base UI handler signature differences; no iOS unlock step; no knock cue; single-voice playback; first-tap reliability; small, young project.
- `@shadcn/lint` is 0.x and does not see CSS modules; `cn` package recognition and duplicate `cn` versions need checking.
- Motion version mismatches between vendored items (Arc `motion`, Pin `motion`, our own) and bundle weight on the door screen.
- AGPL public repo: keep third-party notices; no Pro code.
- Not verified: Pin UI keyboard/a11y, Arc Bottom sheet safe-area on iOS, real-device audio.

## Sources
uiarc.dev (home, /licensing, /license, /docs/installation, /llms.txt, /components/switch, /components/bottom-sheet, /r/switch.json); pinui.xyz (home, /r/lamp-switch.json), github.com/shadcn-labs/Pin-UI; github.com/shadcn-ui/lint (+ SETUP.md, npm `@shadcn/lint`); sensory-ui.com docs (installation, core/provider, core/engine, guides/accessibility, components/button); GitHub API for shadcn-labs/sensory-ui (package.json, components.json, components/ui/sensory-ui/*, engine.ts).
