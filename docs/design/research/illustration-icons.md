# Illustration, icon and mood research (checked 2026-11-28)

Context: decision 0016 (look, motion, sound). Door screen = hero, must load fast, touch only, reduced-motion respected, free tiers by default, founder approves paid tiers.

## 1. Linejig (https://linejig.com/docs)

**What it is.** Interactive 3D line-drawn objects rendered with three.js. Each figure is a small web page; you embed it in an `<iframe>`, style it with URL params, and talk to it with `postMessage`. One "hero" part per figure reacts to hover/click and posts an `action` message to the host page (the figure never navigates itself).

**Engine and embedding.**
- Core `linejig.js` (MIT) 39.9 KB gz + three.js; each figure adds 4-7 KB gz. Styles load on demand: Brand/Dots 11.7 KB, Readout 12.5 KB, Pencil 15.6 KB, shadow 5.4 KB.
- Messages in: `theme`, `style`, `shadow`, `brand`, `grid`, `intro`, `mode`, `dots`, `replay`, `reset`, `pause`, `resume`, `scrub`. `scrub` (0 to 0.75 = assemble, 0.75 to 1 = hero opens) lets our code drive the animation by time/gesture. Out: `ready`, `action`.
- Styles: lineart (default), brand (hex via `brand=`), dots, readout, pencil. `intro=stack|draw`, `mode=turntable`, `dpr`, `embed=1`.
- Next.js 16: docs say nothing about React/Next. Iframe approach is SSR-safe (it's just an element); wrap in a small `"use client"` component for `postMessage` and an `IntersectionObserver`. The in-page `kernel/stage.js` `mountFigure` path touches WebGL/DOM, so it would have to be client-only (my inference).
- Export: `export` message gives `svg`, `png` (Blob) or `duration`. Static posters at `linejig.com/posters/<id>-{light,dark,lineart-light,lineart-dark}.svg`.
- Agent skill: `npx linejig install` (MIT), then ask Claude in plain words to "draw X with linejig"; new figures work in all styles. Skill is on npm as `linejig`; repo github.com/37degree-studio/linejig.

**Free set (12 figures, confirmed from free.html / illustrations.json).** 404-compass, empty-inbox (letter tray), no-files (filing cabinet), no-results (magnifier), 404-signpost, payment-success (sealed carton), maintenance-gears, install-cartridge, **restart-switch (toggle)**, **ask-bell (desk bell)**, telescope, hourglass-loader.
- **No door, home or entry figure is free.** Pro-only near-matches: `vault-door`, `signin-letterbox` (mailbox with door), `lock-explainer`, `floor-plan`, `mail-envelope`, `device-phone`, `device-watch`, `jack-in-box`, `gift-reveal`. (Catalogue read to char 100,000 of ~119,654, so a few late entries unseen.)
- Best free conceptual fit for "knock": `ask-bell` (a bell you tap that rings). Good for the "knock" idea but it is a bell, not a door. Empty states: `empty-inbox` / `no-results` are plausible for "no neighbours yet", but also generic.

**Licence and cost.**
- Engine, skill and all styles: MIT (keep notice). Line rules built on Hairline (Lucas Marques, MIT).
- Library figures are NOT open source. Free 12: embeddable from linejig.com, no account, no cost, usable in products/client work, library not resalable, no attribution stated. Docs say self-hosting the figure files needs Pro (per docs page; pricing page is unclear on this).
- Pro: Individual $37 one-time, Team $149 (up to 10), no subscription, 3-day refund, regional discounts 20-40%. Checkout opens 5 Dec 2026 (7 days away); beta signup only until then. Source files "to host, edit and ship" are Pro.
- Repo is public AGPL-3.0: Pro figure source files committed to a public repo would likely breach the Pro licence (not MIT, can't be redistributed). Needs a read of `docs.html#licence` before any Pro purchase.

**Touch / mobile / performance.**
- Touch: drag rotates, view springs back ~2 s after release; pinch zooms; double-click resets. With `embed=1`, wheel and vertical swipes scroll the page. Reduced motion handled automatically (`reduced=1` to preview). So touch works, but the hero part's "hover/click" hook is a tap, and iframe touch capture can fight page gestures (Open / Not now buttons must sit outside the iframe, and the iframe should be `pointer-events:none` if it is decorative).
- Performance: three.js + 40 KB core + figure is the heavy option for the most latency-sensitive screen. Docs recommend lazy loading, pausing off-screen figures, poster fallback on slow connections / Save-Data; site itself caps live WebGL at 2 on phones. Third-party iframe = extra origin, cold-start latency, and offline/PWA failure (our app is installable; the door screen would not render offline or on a flaky connection unless self-hosted, which is Pro).
- Cross-origin iframe also leaks a request to linejig.com on every door view (privacy angle for a "respect the door" product).

**Recommendations.**
1. Do NOT make a Linejig iframe the incoming-door hero. Latency, offline, third-party origin, and no free door figure.
2. Use Linejig only where load time doesn't matter: onboarding / empty states, as static `posters/*.svg` (self-hosting them is a licence grey area; confirm) or skip.
3. Re-evaluate after 5 Dec only if founder wants Pro ($37) and licence allows committing figure sources to an AGPL repo; ask first.
4. The Linejig skill could generate a custom door figure in the engine's style (MIT skill, MIT engine, so our own figure would be ours). Still three.js weight; only worth it if the door is a rich 3D object.

## 2. `anatomy` skill (~/.claude/skills/anatomy/SKILL.md, MIT)

**Produces.** Highly detailed interactive isometric SVG figures of real physical objects (a lock, a dial gauge, an arcade cabinet), four-tone shading, correct painter's order, framed card (title, hint, live readout), calm eased motion. Optional WebGL layers (lamp light, glow, fire, water) registered to the isometric planes, optional beta 3D turning mode. Prints A4 PDFs; can publish to the Anatomy gallery (only if asked; do not).
- Needs Node 20.10+ and Chrome/Chromium for checks. 8 shipped examples (dial-indicator is smallest, ~300 lines; test-rig is the React/Next production example).
- Sizes: Figure 40-80 parts (hour or less), Hero 80-150 (2-4 h), Epic 6 h+ (do not start). Skill states "every creation is highly detailed", so even a small door is a dense object.

**React/Next support.** Copy `kit/` into e.g. `web/components/iso/`. Geometry in plain `.ts`; static art as a server component with `kit/react/draw.tsx` (`Solid`, `Line`, `Wire`, `Dots`, `IsoFigure`, `Plate`); one `"use client"` component using `kit/react/live.tsx` (`useLoop`, `useEased`, `useInView`, `useStillness`, `spring`, `follow`) to move things, writing attributes on refs, no per-frame re-render. Stops offscreen, goes still under reduced motion. `references/react.md` covers a large-payload key-warning trap. Pure SVG is SSR-friendly and has no network dependency, so it works offline in the PWA.

**For a door/doorway figure.** Concept-first: invent the physical object whose working is the idea. Candidates: a heavy front door in a frame with brass knocker, letterbox and a latch that lifts; hinge side swings open (rotate group around the hinge axis, eased spring); warm light spills from the gap (the "warm ambient glow"). Exactly one `lit` accent (the knocker or the door edge). Live behaviour: idle breathing glow, tap = knocker swings, "open" = door rotates with light fanning out (WebGL optional; a CSS/SVG gradient fallback is the default).
- Touch: the kit handles pointer events; for us bind to `pointerdown` (not hover) and drive a spring from the hand-off state. Hint/readout card chrome should be dropped for the door screen (full-bleed, no "Fig 1" frame).
- Palette: dark/light themes via `data-theme`; we'd override tone tokens to our warm palette (decision still open).
- Caveats: effort is real (a Figure is 40+ parts and a verification pass: audit, lines check, 4x close-ups). The skill's isometric 3/4 view suits a door in a frame but it is a different feel from a flat, front-on "door" screen. A full-screen door filling an iPhone is front-on; consider a low-iso angle or a flat front elevation built with the same kit. Keep SVG node count small on the door screen (hundreds of paths is fine, thousands is not on older iPhones). WebGL layer: cap DPR 1.5, off by default; static glow via CSS radial gradient.
- Also usable for onboarding "Add to Home Screen" how-to: an isometric phone with a share sheet figure, or keep this as plain annotated screenshots (cheaper, more honest).

**Cost/licence.** MIT skill, ours to make; cost is only model time. Output is ours, no attribution issues.

## 3. draw-icons (https://skills.ronykax.com/draw-icons and ~/.claude/skills/draw-icons/SKILL.md)

**What it is.** Agent skill by Rony Kati (ronykax). Installed with `npx skills add ronykax/skills --skill draw-icons`. Repo github.com/ronykax/skills is **Apache-2.0** (keep NOTICE, credit author, mark changed files; applies to the skill, our generated icons are ours). The page lists styles: Pixel, Slab, Whiteboard, Duotone, Brands (redrawn real logos), Jelly.

**How it works (local SKILL.md).**
- Project root gets `icons.yaml`: one line about the product plus the DNA (corners, caps, grid, gaps, detail level, style outline/duotone/filled, stroke width, `sizes`, `avoid`). Icons live in `<dir>/` (e.g. `web/components/icons`): `source/` = one centreline SVG per icon (+ `parts/`), build writes plain `<name>.svg` using `currentColor`.
- First run: `npm install --prefix <skill-dir>/scripts`. CLI `node <skill-dir>/scripts/icons.js <cmd>`: `check`, `shape`, `lint`, `render`, `sheet`, `preview <template.html>` (fills a static copy of our UI with candidate DNAs side by side), `build`.
- Setup flow: reads project, asks gaps, shows candidate looks in a preview of our UI, writes `icons.yaml`, then draws a batch of 3-6 most-different icons first, shows them in UI, then the rest in batches. Lints, renders PNGs it looks at, builds.
- Wiring: imports built SVGs inline so they take text colour. For Next.js it adds `@svgr/webpack` (needs Turbopack config in Next 16: `turbopack.rules` for `*.svg` -> `@svgr/webpack`, or use `next-svg`/inline components; verify). Icon-only buttons get `aria-label`; decorative get `aria-hidden`. Show icons only at sizes in `sizes` (e.g. 20, 24); filled twin (`<name>-filled`) for active states.
- Brands: it "redraws real logos to match". FaceTime, WhatsApp, Signal logos are trademarks: use neutral glyphs by default (phone-handset, video camera, chat bubble, shield-bubble) and treat actual brand marks as a legal check (WhatsApp/Signal/Apple brand guidelines) before shipping a redrawn logo.

**Recommendation for our icon list.** Run it once the visual direction is picked (palette/type are still open in 0016; the DNA depends on it). Mood: rounded caps/corners, 2 px outline at 24 px grid, plus a `-filled` twin for active states, duotone only if the door art wants warm accent. Batch 1 (most distinct, product-specific): `door-closed`, `door-open` (shared door-frame part), `knock` (a fist/knuckle + arc marks, or door with two knock ticks), `knock-back`. Batch 2 (conventional): `call` (handset), `facetime` (camera, neutral), `meet` (video-in-grid or camera with dot, neutral), `settings` (gear), `invite` (person-plus or paper-plane). Batch 3 (brand marks, only after legal check): `whatsapp`, `signal`. Share the door-frame part between door-open/closed. Check that `preview` can take our shadcn-styled mock page. Do not run it until direction is agreed; it does not touch the repo until `build`.
- Alternative for the generic ones (settings, call): lucide (already shipped with shadcn/ui). Custom icons only for door/knock concepts keeps work small and consistent. Mixed sets break consistency, so match lucide's stroke (2 px, round caps, 24 grid) in the DNA.

## 4. Inspora (https://www.inspora.design/): references only

The listing page shows thumbnails only; titles come from URL slugs, creator handles from profile links, and I could not judge warmth or calm from text. Nothing there matched doors, knocks, doorbells or incoming calls directly. Click through each before using as a reference. Paths relative to https://www.inspora.design.
- Calm notification: **Agentic Toasts** by pitus_ `/posts/agentic-toasts`.
- Live-voice / call-state cue: **Audio Reactive Voice Visualizer** by Jakubantalik `/posts/audio-reactive-voice-visualizer`.
- Warm ambient glow, edge-of-screen: **SwiftUI Edge Glow** by sucodeee `/posts/swiftui-edge-glow` (best fit for the knocking-door glow; and it is SwiftUI so a native-feel reference for touch).
- Glow on a control: **Rainbow Glow Button** by seanaiux `/posts/rainbow-glow-button` (we would use one warm hue, not rainbow).
- Tactile button: **Green Dotted Button** by Barbapapapps `/posts/green-dotted-button`.
- Playful but quiet: **One Tap Menu Bypass** by sonia_axion `/posts/one-tap-menu-bypass`; **Interactive Folding Rooms** by duckwhocodes `/posts/interactive-folding-rooms` (rooms/thresholds, loosely door-adjacent); **Magical Coupon Animation** by AetherMaker `/posts/magical-coupon-animation` (reveal timing); **Theater Seat Preview** by PostiauxCharles `/posts/theater-seat-preview`.
- Search the site itself for "door", "knock", "bell", "call" before settling; the front page is a sample. Mood note from 0016: gallery leans dark UI with vivid accents; we want warm and quiet, so take timing and glow ideas, not palettes. Inspiration only; never copy a shot.

## Recommended approach for the door hero, empty states and icons

1. **Door hero: build our own with the `anatomy` kit as pure SVG** (front-on or low-iso door in frame, knocker, latch, light-spill). Server component for static art + one `"use client"` component for springs. Start at "Figure" size (40-80 parts), no WebGL; warm glow from a CSS radial-gradient/blur layer. Drive: idle breathing glow, `pointerdown` knocker swing, door-opening on Open as the single hero animation. Hand-off button sits outside and never waits on the animation. Reduced motion: still door, crossfade to open state.
2. **Door opening**: same figure, rotate door group around the hinge with a spring, light fan grows. Fallback for slow devices: 2 static SVG states with a crossfade. Play the knock sound on the first tap per 0016's iOS audio rule.
3. **Empty states and "not in"**: use the same `anatomy` kit with smaller, quieter objects (closed door with a lit window for "not in", an empty doormat/street of doors for "no neighbours yet"). One-time cost, shared parts, offline-safe, consistent with the hero. Linejig free figures (`ask-bell`, `empty-inbox`) are a fallback only; they are iframes on a third-party origin, in a generic style.
4. **Onboarding "Add to Home Screen"**: plain, annotated SVG/screenshots of the Safari Share sheet (cheap, accurate). Only use an iso phone figure if time allows.
5. **Icons**: after the palette/type decision, set up `icons.yaml` with draw-icons (custom door-open, door-closed, knock, knock-back, invite) and take generic ones from lucide matched to the same stroke. Keep FaceTime/WhatsApp/Signal as neutral glyphs by default; real brand marks only after a licence/brand-guideline check.
6. **Linejig Pro**: do not buy now. Founder's call; if reconsidered after checkout opens 5 Dec, first read `docs.html#licence` to confirm Pro figures may live in a public AGPL repo and that no free-tier self-hosting is allowed. Never block v0 on it.
7. **Mood**: use the Inspora refs above for glow/timing only; confirm direction with mockups (0016 "still open") before icons or door art are drawn.
8. **Verify on a real iPhone**: touch (no hover), 60 fps on the door screen, SVG node count, `prefers-reduced-motion`, and every motion reviewed with the `web-animation-design` skill.
