# Craft spec for round 3 mockups

What every round 3 mockup has to follow. Researched 2026-12-04. Each rule is one line, with its source in brackets (keys
at the bottom). **[ours]** marks an opinion of ours that still needs the founder's eye. Read with `ideology.md` (the 12
rules) and spec §4. Where a source and this file disagree, this file wins for the mockups, and the reason is given.

Round 2 went wrong in a few places. It used three display families. Every element had its own radius. Colour was
spread across the chrome instead of the doors. Buttons, badges and rows had no shared anatomy. The door art was right,
so everything else should stay quiet and let the doors stand out.

## 0. The one-paragraph version
One type family at four sizes that do the work. A 4 px grid. Radii that nest (40 → 24 → 16 → 12). A warm neutral
ramp, one accent that means "the light's on", and no red for anything social. One filled button per surface. Dots
with no numbers. Trays for one-job moments, pages for settings. Everything frequent is instant. The door opening is
the only place we spend time.

## 1. Type
- One family: **Inter** (Google Fonts, variable, `opsz` 14..32, `wght` 400..700), with fallback `system-ui, -apple-system, sans-serif`. [ours; Linear-redesign: Inter + Inter Display; HIG-type: "Minimize the number of typefaces"]
- Why not SF via `system-ui`: Inter renders the same on the iPhone, in the Chromium smoke test and in desktop mockups, and `opsz` gives a Display cut at large sizes on its own. SF is the fallback, not a second voice. [ours]
- No second display face. The door art is the personality; the type isn't. [ours, from round 2 feedback]
- Three weights only: 400 (reading), 500 (labels, meta), 600 (titles, buttons). Nothing under 400, nothing over 600. [Rauno-guidelines: "Font weights below 400 should not be used"; HIG-type: avoid light weights; Linear-css uses 400/510/590]
- Weight never changes on press or selection. Selection uses colour or a fill. [Rauno-guidelines]
- Scale (px = pt on iPhone, sizes from the HIG "Large" Dynamic Type defaults, tracking from Inter's dynamic-metrics formula):

| Role | Size / line | Weight | Tracking | Used for |
|---|---|---|---|---|
| Display | 34 / 40 | 600 | -0.022em | Name on a full-screen door ("Maya's door"), the hand-off title. Door screens only. |
| Title | 22 / 28 | 600 | -0.018em | Screen titles (Street, My door, Ways in), tray titles. |
| Headline | 17 / 22 | 600 | -0.013em | Button labels, row titles that need weight. |
| Body | 17 / 24 | 400 | -0.013em | Row titles, sentences, inputs. |
| Subhead | 15 / 20 | 400 or 500 | -0.009em | Second line in rows, names under door tiles (500). |
| Footnote | 13 / 18 | 500 | -0.003em | Door state lines, timestamps, section headers, helper text. |

- Sources for the scale: HIG Large defaults are verified as 34/41, 28/34, 22/28, 20/25, 17/22 (Headline semibold, Body), 16/21, 15/20, 13/18, 12/16, 11/13. [HIG-type]
- Tracking uses Inter's formula: tracking (em) = -0.0223 + 0.185 × e^(-0.1745 × size). [Inter-dyn] If `opsz` already tightens the 34 px size, halve the display value. Check by eye.
- Six sizes is the ceiling. Don't use Title 1 (28), Callout (16) or Caption (11/12). Fewer steps read as more deliberate. [ours; Linear-css uses about 6 text roles]
- Smallest text is 13 px, which stays above the HIG minimum of 11. [HIG-type]
- Inputs are 17 px, never below 16, so iOS doesn't zoom on focus. [Rauno-guidelines]
- Every number that changes (countdowns, "12 min left") uses `font-variant-numeric: tabular-nums`. [Rauno-guidelines]
- Set `-webkit-font-smoothing: antialiased` and `-webkit-text-size-adjust: 100%` on the root. [Rauno-guidelines]
- Sentence case everywhere. No all-caps section labels and no letter-spaced eyebrows. [UXL; HIG-lists: nouns in sentence case]
- Hierarchy comes from colour (text-1/2/3) before size. Change one thing at a time, size or weight or colour. [ours; Linear-redesign: contrast over chrome]
- Dynamic Type: the web doesn't follow the iOS text size by itself. Try `font: -apple-system-body` on the root and then set `font-family` back to Inter, so the size can scale. (Unverified on device.)

## 2. Spacing and layout
- Base unit 4 px. Allowed steps: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Nothing in between. [ours]
- Screen side margin is 20 px (16 px below 375 px wide). Rows, headers and door grids all align to it. [ours; Linear-redesign: alignment you "feel after a few minutes"]
- Gap between sections is 32. Between a section header and its content, 8. Inside a group, 0 (rows touch and separators divide them). [ours]
- Bottom action area: 16 px above `max(16px, env(safe-area-inset-bottom))`. Primary actions sit there, inside thumb reach. [Rauno-craft: Fitts; ideology rule 7]
- Header: 44 px tall under `env(safe-area-inset-top)`, with the title on the leading side and up to two 44 px icon buttons on the trailing side. [HIG-buttons: 44 × 44]
- Every hit area is at least 44 × 44, even when the thing you see is smaller (the requests dot icon, swatches, the close X). [HIG-buttons]
- Lists and grids have no dead zones between targets. Grow the padding instead of the gap. [Rauno-guidelines]
- One column. Content never scrolls sideways, except the swatch rail in the door builder (it scrolls with a fade at the edge). [ours]

## 3. Radius (concentric, tied to size)
- Inside a container, inner radius = outer radius − padding. The scale is built so that it always works out. [Concentric; HIG-layout concentricity]
- Scale: **40** tray → (16 padding) → **24** card inside a tray → (8) → **16** group or input → (4) → **12** control inside a track → **8** small thumbnails (app icons in rows). Plus **pill** for buttons, chips and segments. [ours]
- Floating trays are inset 8 px from the screen edges and use radius 40. The screen corner is 47.33 pt on iPhone 12–14, 55 on 14 Pro–16 and 62 on 16 Pro, so 40 stays inside every screen curve. A web app can't read the device's radius. [ScreenCorners]
- Buttons are capsules (pill), whatever their size. Segmented controls are a pill track with a pill thumb inset by 4. [ours; matches iOS's current capsule-heavy controls]
- Grouped list sections use 16. Door tiles have no box (the door stands on the street). Cards inside trays use 24. [ours]
- If a radius isn't on the scale, it's wrong. Linear's own tokens are a fixed scale too (4, 6, 8, 12, 16, 24, 32, circle, rounded). [Linear-css]
- `corner-shape: squircle` is allowed only as a progressive enhancement; don't design for it. (Safari support unverified.)

## 4. Colour
- The chrome is neutral and the doors carry the colour. Swatches in the door builder are content, not theme. [Linear-redesign: "limiting how much chrome … was used"]
- Roles, in the style of Linear's four text levels and stepped surfaces. [Linear-css: text primary/secondary/tertiary/quaternary, bg level-0..3]

| Role | Day | Night | Use |
|---|---|---|---|
| canvas | `oklch(0.985 0.004 80)` #fbfaf7 | `oklch(0.165 0.006 70)` #100e0c | Page background, the street. |
| surface | `oklch(1 0 0)` #fff | `oklch(0.205 0.007 70)` #191714 | Trays, grouped sections. |
| fill | `oklch(0.955 0.005 80)` #f2f0ec | `oklch(0.255 0.008 70)` #25221f | Secondary buttons, segment tracks, pressed rows. |
| line | `oklch(0.905 0.006 80)` #e2dfdb | `oklch(0.30 0.008 70)` #302d2a | Hairlines (0.5 px), input borders. |
| text-1 | `oklch(0.22 0.008 70)` #1d1a17 (17:1) | `oklch(0.955 0.004 80)` #f1f0ed (17:1) | Titles, primary labels, the primary button fill. |
| text-2 | `oklch(0.46 0.01 70)` #5c5752 (6.8:1) | `oklch(0.76 0.008 80)` #b4b1ab (9:1) | Second lines, icons at rest, state lines. |
| text-3 | `oklch(0.55 0.01 70)` (about 4.6:1) | `oklch(0.64 0.008 80)` #8f8c87 (5.7:1) | Timestamps, placeholders, chevrons. Never a sole label. |
| accent | `oklch(0.80 0.135 75)` #f0b04f | `oklch(0.82 0.13 78)` #f2b95a | "Light's on": open door lamp, the knock moment, the requests dot. |
| accent-ink | `oklch(0.50 0.11 65)` #8d5406 (5.9:1) | same as accent | Accent used as text or icon on light backgrounds. |
| fault | `oklch(0.52 0.14 35)` #aa442b | `oklch(0.70 0.13 35)` #e37f65 | System faults (offline, couldn't send) and the remove-neighbour confirm only. |

- Contrast ratios in brackets are against canvas and were computed from the OKLCH values. Body text is always text-1 or text-2. [WCAG AA 4.5:1]
- **One accent, one meaning:** amber is lamp light, so it means "open" or "arriving". It's never a button fill, a link colour or decoration. [ours; the accent pick itself is the founder's call in decision 0017]
- The primary button is ink: a text-1 fill with a canvas-coloured label. It's the most premium neutral, and it works on any door colour. [ours]
- **No red, orange-red or warning yellow for social outcomes** (not now, not in, expired, declined request). They render in text-2. [ideology rule 8; 0016]
- `fault` appears at most once per screen and always comes with a fix ("Couldn't send. Try again?"). [UXL errors]
- Night isn't pure black. Elevation goes lighter in steps (canvas → surface → fill), with no shadows. [Linear-css bg levels; ours]
- Day uses one shadow, on trays only: `0 8px 32px oklch(0.22 0.008 70 / 0.12)`. Cards and rows get none; a hairline or a surface step does the job. [ours]
- Hairlines are 0.5 px in `line`, inset to where the text starts in rows (as on iOS). [HIG-lists; ours]
- **Day or night:** the chrome follows the phone's appearance (`prefers-color-scheme`). Each door is drawn at its owner's local time (lit lamp and window at night). A full-screen neighbour's door takes the owner's time for the whole scene. [ours, from the round 3 brief]
- Switching the theme never animates. [Rauno-guidelines]

## 5. Icons
- One set: lucide (already configured) until the `draw-icons` set replaces it. Never mix sets on one screen. [ui-tooling.md; ours]
- Stroke 1.75 at 20 px and 24 px, with `absoluteStrokeWidth` so it doesn't thin out when scaled. Round caps and joins. [ours]
- Sizes: 20 px beside 15–17 px text (buttons, rows), 24 px for header icon buttons. The icon's optical centre lines up with the text's x-height. [ours]
- Colour: text-2 at rest, text-1 when active or pressed, accent only for the lamp glyph. [ours]
- An icon replaces text only for close, back and the two header icons (my-door status and requests), each with an `aria-label`. Everything app-specific (knock, open, ways in) keeps a text label. [HIG-buttons: "Consider using text when a short label communicates more clearly"; Rauno-guidelines aria-label]
- App icons for the ways in (Phone, FaceTime, WhatsApp, Telegram) are real brand marks at 28 px with radius 8, used only where the app is the destination. [ours; check each brand's usage guidelines]

## 6. Badges and status
- **A badge is a dot, never a number:** 8 px, accent, with a 2 px canvas ring, on the top-trailing corner of the 24 px requests icon. It disappears once the requests tray opens. [spec §4: no counters; ideology]
- There's no badge anywhere else: not on door tiles, not on the app icon, not on tabs. [spec §4]
- **The door state is never a dot.** A plain filled circle reads as "online" (0009). The "my door" header indicator is a small door glyph whose lamp is lit (accent) when open and unlit (text-3) when closed. [0009; ours]
- State text is the source of truth and the glyph is a hint. Door tiles say "Open", "Closed till 7 pm", "Knocking · 12 min left" or "Waiting for Tara". [ours]
- Expiry is shown in minutes ("12 min left") and never ticks in seconds. Seconds create urgency theatre. [ours, from "a knock is a moment, not a message"]

## 7. Rows and tiles
- **Door tile (Street):** a 3-column grid with 12 px gaps (about 110 px wide on a 393 pt iPhone). Door figure on the shared ground line, the name 15/500 text-1 8 px below, the state line 13/500 text-2. The whole tile is one target that opens the neighbour's door. [ours]
- Tiles have no Knock button. You knock at the door, which keeps the street calm and the knock deliberate. [ours, round 3 brief]
- Your own live knock shows on that neighbour's tile ("Knocking · 12 min left") and nowhere else. [spec §4]
- The faint "Arjun knocked · 4:10 pm" line sits above the street as one row: text-2 copy, a tertiary "Knock back" on the trailing side, today only. [spec §4]
- **List row (Ways in, Requests, settings):** an inset grouped section (surface, radius 16, 20 px margins). The row is at least 52 tall with one line or 64 with two, 16 px horizontal padding and 12 px between leading item, text and trailing item. [HIG-lists grouped style; ours]
- Row parts: an optional leading item (28 px app icon or 32 px door thumbnail), title 17/400 text-1, an optional second line 15/400 text-2, and a trailing value (text-2), switch, drag handle or chevron (16 px, text-3). [HIG-lists]
- A chevron means "goes deeper" and nothing else. Toggled options use a checkmark or a switch. [HIG-lists: disclosure vs info]
- Press feedback: the row fills with `fill` at 0 ms and fades out over 150 ms. [Linear-css: highlightFadeIn 0s, highlightFadeOut .15s]
- Section header: 13/500 text-2, sentence case, 8 px above the group, aligned with the row text. Footers use the same style and explain rather than label. [HIG-lists; ours]
- Requests row: name and "wants to be neighbours", with an Accept capsule (secondary) and "No thanks" (tertiary). Neither is red. [spec §4; UXL]
- Ways in: an ordered list with a drag handle on the trailing side. The order is the preference order shown to knockers. Per-neighbour overrides read "Your defaults" or "Custom" in the trailing value. [ours]

## 8. Buttons
- **One primary per surface:** an ink capsule 52 tall, full width in the bottom action area, with a 17/600 label. [HIG-buttons: "Keep the number of prominent buttons to one or two per view"; Family: one primary per tray]
- Secondary: a `fill` capsule with a text-1 label, 52 tall when it pairs with the primary and 44 elsewhere. [HIG-buttons styles]
- Tertiary: text only, 15/500 text-2, with a 44 hit area. Use it for "Take it back", "Done" and "Knock back". [ours]
- Pairs are the same size with different styles: Open (primary) and Not now (secondary) sit side by side, each 50% wide with a 12 px gap. [HIG-buttons: "Use style — not size — to distinguish the preferred choice"]
- **Hand-off:** the largest thing on the screen, 56 tall, primary, with the app icon and the verb ("Call Maya", "FaceTime Maya"). Alternates sit below as a row of 44 px secondary capsules, with Done as tertiary. [ideology rules 5 and 7; spec §3.4]
- Labels are a verb or verb + noun in sentence case, with no "OK/Cancel" pairs (except the system-fault retry). [UXL]
- Pending: the label changes ("Knocking…") with an inline spinner, the width stays fixed and the button disables to stop double sends. [HIG-buttons activity indicator; Rauno-guidelines]
- Cooldown: show the reason in the label ("Knock in 7 min") on the secondary style. Never grey a primary out silently. [spec §4]
- Destructive (remove neighbour, reset invite): `fault`-coloured text, never filled, always confirmed with outcome-paired buttons ("Remove Maya / Keep"). [HIG-buttons destructive role; UXL confirmations]
- Every button has a press state. [HIG-buttons: "Always include a press state"]

## 9. Trays and sheets
- **Component:** shadcn `drawer` from the `base-nova` registry, which wraps Base UI's `Drawer` (`@base-ui/react/drawer`). No Vaul and no Arc bottom sheet. Details in the "Sheets on our stack" section below. [shadcn; Base UI]
- Tray (a Family-style floating card): 8 px inset from the sides and bottom (`--drawer-inset`), radius 40, 24 px padding, height fits the content. Use it for knock options, Not now / later today, the note after no answer, requests and confirmations. [Family trays; ours]
- Page, not tray: My door (door builder), Ways in and settings. They're multi-control and long-lived, and a sheet for complex flows is the wrong tool. [HIG-sheets: "For complex or prolonged user flows, consider alternatives to sheets"]
- Each tray does one job: a title (Title 22/600) on the leading side, a close X on the trailing side (44 hit area), content, and one primary at the bottom. [Family; HIG-sheets]
- No grabber on fixed-height trays. A grabber appears only if a sheet has snap points. [HIG-sheets: "Include a grabber in a resizable sheet"]
- Swipe down, a tap on the backdrop or the X all dismiss. Dismissing never sends anything. [HIG-sheets; ideology rule 6]
- Only one tray at a time. A next step morphs the same tray to a clearly different height instead of stacking a second drawer. [HIG-sheets: "Display only one sheet at a time"; Family: "each subsequent tray is designed to vary in height"]
- The backdrop is ink at 10–20% in day and black at 40% at night, and it fades with `--drawer-swipe-progress`. Keep the blur at `xs` or skip it (large blurs are slow on phones). [shadcn drawer; Rauno-guidelines]
- The note tray uses `Drawer.VirtualKeyboardProvider` and keeps the footer outside the scroll area. [Base UI]
- Add `body { position: relative; }` globally, or the overlay can miss the viewport on iOS Safari after scrolling. [shadcn migration note]
- The incoming knock is **not** a tray. It's a full-screen door with no swipe-to-dismiss and explicit Open / Not now, so a stray swipe can't answer a person. [ideology rule 6]

## 10. Gestures
- **Tap** does every action. Press feedback starts on pointer-down and the action fires on release (`click`). Sliding the finger off cancels. [Rauno-craft: commit on release]
- **Knock:** a tap on the door (or the Knock button under it) sends on release. There's no confirm dialog; "Take it back" appears straight away instead. Undo beats confirm. [Rauno-craft; UXL: confirm only irreversible actions]
- **Swipe down** dismisses trays and nothing else. It's velocity-aware and decided on release. [Emil-drawer; Base UI]
- **Drag** only reorders, in Ways in, using the visible handle. The new order is saved on drop. [ours]
- **Long-press: not used in v0.** No action lives only behind a hidden gesture. Set `-webkit-touch-callout: none` and `user-select: none` on interactive elements. [ours; Rauno-guidelines user-select]
- No swipe actions on rows (no swipe-to-delete piles) and no pull-to-refresh (data is live). [ui-tooling.md; spec]
- Back: every pushed page has a visible back button top-leading. A Home Screen web app has no Safari edge-swipe back (verify on device). [ours]
- Toggles (door open/closed, switches) take effect at once with no confirmation. [Rauno-guidelines: "Toggles should immediately take effect"]
- Set `-webkit-tap-highlight-color: transparent` and always replace it with our own press state. [Rauno-guidelines]
- Hover styles only under `@media (hover: hover)`. [Rauno-guidelines]

## 11. Motion
- **Frequency decides.** Instant (0 ms): Street render, segment and tab switches, swatch selection, list updates and the row highlight-in. [Rauno-craft frequency; Emil-dont]
- Press: `scale(0.97)` in 150 ms with ease-out on buttons and door tiles. [Easing; Emil-tips]
- Micro (fades, a label morph): 150 ms. Standard UI (tray content height, appear and disappear): 200–250 ms. [web-animation-design skill; Linear-css quick .1s / regular .25s]
- Default curve: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` (quint), for anything that enters, leaves or responds. [Linear-css; web-animation-design skill]
- Things already on screen that move or morph use `cubic-bezier(0.645, 0.045, 0.355, 1)` (in-out cubic). [Easing: ease-in-out for on-screen morphs]
- Trays use the iOS sheet curve `cubic-bezier(0.32, 0.72, 0, 1)`: 320 ms in, 220 ms out, and `calc(var(--drawer-swipe-strength) * 400ms)` on swipe release. That's shorter than shadcn's 450 ms because the knock tray is frequent. [Emil-drawer; shadcn drawer; Base UI]
- Never use ease-in for UI. Never start from `scale(0)`; start at 0.95 or higher with opacity. [Easing; Emil-tips]
- Animate only `transform`, `opacity` (and `clip-path` for the door). Prefer CSS transitions over keyframes so motion can be interrupted. [Emil-great]
- Things that move as a unit (tray and backdrop) share duration and curve. [web-animation-design skill]
- Origin-aware: a tray or popover grows from its trigger using Base UI's `--transform-origin`. [Emil-tips]
- **The hero:** the door opening can take up to 600 ms with in-out easing. The hand-off button is live from frame 0 and can be tapped mid-animation. [0016; ideology rule 3]
- Delight goes only to rare moments: the first door opened, the first neighbour accepted, the empty street. [Family delight-impact curve]
- A knock you send visibly leaves (a small settle on the tile or door, under 250 ms) so nobody double-knocks out of doubt. [Family trust through motion]
- Countdowns don't animate digits. Text swaps in place with tabular numbers. [ours]
- Reduced motion: every movement becomes a 150 ms opacity crossfade, and the door appears open with no swing. [Emil-great]
- Loops (a lamp flicker, ambient night) pause off-screen and under reduced motion. [Rauno-guidelines]

## 12. Copy voice
- Calm, warm and plain. The rules live in `ideology.md` (rules 8–11); these are the round 3 specifics. [UXL]
- Titles are nouns ("Street", "My door", "Ways in", "Requests"). Buttons are verbs ("Knock", "Open", "Not now", "Take it back", "Call Maya"). [UXL]
- State lines are short facts in the present tense: "Open", "Closed till 7 pm", "Knocking · 12 min left", "Maya's not in. That's fine." [UXL; spec §4]
- Times: lowercase am/pm with a space ("4:10 pm"), "today"/"tomorrow" over dates, minutes over clocks. [UXL]
- No "easy", "just", "missed", "failed", "declined", "unanswered". At most one exclamation mark, only on rare firsts. [UXL; ideology]
- Structured note after no answer: a few short pre-written chips ("Call when free", "Nothing urgent", "Later today?"), no free text in v0. [ours, round 3 brief; zero small talk]
- Empty street: "Your neighbours will live here." with "Invite someone" as the primary. [UXL empty states]

## Sheets on our stack (Vaul vs Base UI)
- **Vaul is unmaintained.** The README opens with "This repo is unmaintained." The last npm release is v1.1.2 (14 Dec 2024), the last push to the repo was 3 Oct 2025, and 163 issues are open. It isn't archived. [Vaul]
- **shadcn's Base UI drawer no longer uses Vaul.** The docs say the base drawer "now uses Base UI instead of Vaul". The `base-nova` registry item depends only on `cn` and `@base-ui/react` and imports `@base-ui/react/drawer`. The Radix styles (`radix-nova`, `new-york-v4`) still depend on `vaul`. [shadcn]
- **Base UI has its own Drawer.** It was a preview in 1.2.0 (Feb 2026) and stable in 1.3.0 (Mar 2026). `SwipeArea` came in 1.3, `VirtualKeyboardProvider` in 1.6, and swipe and keyboard fixes in 1.9.0 (9 Oct 2026, the current release). [Base UI releases]
- It covers what we need. Swipe to dismiss (`swipeDirection`, down by default) with velocity-based release and `--drawer-swipe-strength`. Snap points (`snapPoints`, from 0–1 fractions, px or rem, with `snapToSequentialPoints`). Nested drawers and an iOS-style background `Indent`. A non-modal mode. `data-base-ui-swipe-ignore` for child scrollers. [Base UI Drawer]
- **Recommendation:** add the shadcn `drawer` from `base-nova` (it brings `@base-ui/react`, no Vaul) once the founder runs the CLI. Pin `@base-ui/react` at 1.9.0 or later. Restyle it to the tray rules above (inset 8, radius 40, 320 ms). Don't install Vaul or Arc's Radix bottom sheet. Skip `Indent` (background scaling) for the knock tray, because it's frequent motion. [ours]
- Base UI's docs don't mention reduced motion for Drawer. We handle it in our own CSS (section 11). [Base UI Drawer]

## Sources
- [HIG-type] Apple HIG, Typography (Dynamic Type sizes, SF tracking table, minimum sizes): https://developer.apple.com/design/human-interface-guidelines/typography
- [HIG-buttons] Apple HIG, Buttons (44 × 44 pt, one or two prominent buttons, style not size, press state): https://developer.apple.com/design/human-interface-guidelines/buttons
- [HIG-sheets] Apple HIG, Sheets (detents, grabber, one sheet at a time): https://developer.apple.com/design/human-interface-guidelines/sheets
- [HIG-lists] Apple HIG, Lists and tables: https://developer.apple.com/design/human-interface-guidelines/lists-and-tables
- [HIG-layout] Apple HIG, Layout: https://developer.apple.com/design/human-interface-guidelines/layout
- [Linear-redesign] How we redesigned the Linear UI (part II): https://linear.app/now/how-we-redesigned-the-linear-ui
- [Linear-css] Design tokens read from linear.app's production CSS on 2026-12-04 (type roles, weights 510/590, radius scale, `--speed-*`, easing variables, colour levels): https://linear.app
- [Linear-method] https://linear.app/method/introduction ("Say no to busy work", "Simple first, then powerful")
- [Family] Benji Taylor, Family Values: https://benji.org/family-values
- [Emil-great] Emil Kowalski, Great animations: https://emilkowal.ski/ui/great-animations
- [Emil-tips] Emil Kowalski, 7 practical animation tips: https://emilkowal.ski/ui/7-practical-animation-tips
- [Emil-dont] Emil Kowalski, You don't need animations: https://emilkowal.ski/ui/you-dont-need-animations
- [Emil-drawer] Emil Kowalski, Building a drawer component (Vaul, iOS curve): https://emilkowal.ski/ui/building-a-drawer-component
- [Emil-sonner] Emil Kowalski, Building a toast component (Sonner): https://emilkowal.ski/ui/building-a-toast-component
- [Easing] animations.dev, The easing blueprint: https://animations.dev/learn/animation-theory/the-easing-blueprint
- [Rauno-craft] Rauno Freiberg, Invisible details of interaction design: https://rauno.me/craft/interaction-design
- [Rauno-guidelines] Rauno Freiberg, Web interface guidelines: https://interfaces.rauno.me
- [UXL] UX Language: https://www.uxlanguage.com/overview
- [Inter-dyn] Inter dynamic metrics (v3 site): https://d.rsms.me/inter-website/v3/dynmetrics/
- [Concentric] The secret formula for Apple's rounded corners: https://arun.is/blog/apple-rounded-corners/
- [ScreenCorners] Measured iPhone screen corner radii: https://swiftpackageregistry.com/kylebshr/ScreenCorners
- [Vaul] https://github.com/emilkowalski/vaul (README notice, GitHub API, npm `vaul`)
- [shadcn] https://ui.shadcn.com/docs/components/base/drawer and the registry item https://ui.shadcn.com/r/styles/base-nova/drawer.json
- [Base UI] https://base-ui.com/react/components/drawer and https://base-ui.com/react/overview/releases
- web-animation-design skill (local, `~/.claude/skills/web-animation-design`): duration table and easing variables.
