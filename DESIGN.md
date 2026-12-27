---
schema: zaki-zzz/design-md@1
system: zaki-zzz-instrument-v1
posture: local-first-git-archaeology-console
tokens:
  --zz-obsidian: "#0b141c"
  --zz-panel: "#111f2b"
  --zz-surface: "#182a38"
  --zz-border: "#2a4153"
  --zz-ink: "#eff7fc"
  --zz-ink-muted: "#a2b8c9"
  --zz-cyan: "#79eed8"
  --zz-lime: "#d6eb83"
  --zz-gold: "#ffbd7d"
  --zz-violet: "#c2a5ff"
radii:
  sm: "6px"
  md: "8px"
  lg: "12px"
shadows:
  cast_blur: "none"
typography:
  sans: 'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif'
  mono: '"JetBrains Mono", "IBM Plex Mono", Consolas, ui-monospace, monospace'
  cjk_enhancement: "text-autospace: normal; text-spacing-trim: space-first"
  numeric: "font-variant-numeric: tabular-nums"
omitted:
  - blurred-drop-shadows
  - decorative-text-shadows
  - cloud-backend-dependencies
---

# RepoMuseum Engineering & Interface Contract

> Concise machine-and-human design contract (`<= 110` lines) aligned with the `zaki-zzz` research lab identity.

## 1. Dark Instrument Console Principles
- **ISA-101 Dark Console Silence**: Deep slate/obsidian (`#0b141c` / `#111f2b`) frame keeps 3D WebGL commit strata and vanished-file violet arcs legible without visual glare.
- **Swiss Hairline Elevation**: Zero blurred `box-shadow` and zero `text-shadow` on HUD markers or titles; separation comes strictly from `1px` crisp borders and high-contrast ink (`>= 10:1` AAA).
- **Tabular Playback Stability**: Commit counters (`#counts strong`, `#commit`, `#position`, `#totals`) enforce `font-variant-numeric: tabular-nums` so numbers never jitter during commit-by-commit playback.
- **Native CJK Enhancement**: `text-autospace: normal; text-spacing-trim: space-first`; `:lang(zh)` headings reset `letter-spacing: 0`.
- **Pinned Snapshot Integrity**: Keep `city.js` synced via `npm run build` and keep `windows.html` byte-identical to `review.py` output.
