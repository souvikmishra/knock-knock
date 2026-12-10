# Asset bench: System / Light / Dark switch

**Intent.** The founder wants the asset bench (`docs/design/bench/bench.mjs` → `docs/design/asset-bench.html`) in
dark mode too, following the system by default.

**Where it stood.** The bench already had light and dark tokens and followed `prefers-color-scheme`, with
`data-theme` overrides in the CSS, but nothing set `data-theme`, so there was no way to choose.

**Approaches.**
- *Picked:* a three-way System · Light · Dark segmented group in the top bar, reusing `.seg` and `aria-pressed`.
  Shows the current state at a glance, one click to change.
- *Dropped:* one icon button cycling the three (hides the state, needs a new icon); a setting in the sidebar (out of
  sight for a one-click change).

**Design.**
- System = no `data-theme` on `<html>`; Light / Dark set it. The pick is saved in `localStorage["kk-bench-v1-theme"]`
  (removed on System) and applied by a small `<head>` script before first paint.
- Changing the theme, or the OS theme while on System, redraws so the 3D highlight picks up the new `--sel`.
- Page chrome only: house, street and door colours are the assets and don't change. Day / Night stays the scene.
- The top bar's controls no longer wrap; the subtitle truncates first. Under 900 px the bar scrolls inside itself
  rather than widening the page.

**Non-goals.** The mockups (`step-2-looks-v*.html`) and the planned `/bench` port in `web/` (it can carry the same
switch over).
