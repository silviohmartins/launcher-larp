---
name: "Grand Theft Auto VI — LARP Launcher"
description: "Ocean Drive Dusk — a twilight Leonida desktop command center for launching and tuning Grand Theft Auto VI on LARP D3D12."
colors:
  sunset-rose: "#e12d87"
  sunset-rose-soft: "#ff8cc7"
  ignition-rose: "#be1869"
  ignition-crimson: "#d42964"
  ignition-ember: "#cf4726"
  sunset-coral: "#ff7a45"
  rim-cobalt: "#2d6be4"
  rim-violet: "#8a3fd8"
  biscayne-cyan: "#4ce4f2"
  palm-emerald: "#3ce398"
  sunset-gold: "#ffbe55"
  coral-crimson: "#ff5c7c"
  crash-surface: "#2a1123"
  stop-surface: "#3b1224"
  window-close-hover: "#d92d4e"
  dusk-console: "#080612"
  dusk-void: "#0a0816"
  dusk-input: "#0c0919"
  dusk-titlebar: "#0d0a1b"
  dusk-dock: "#0f0b1f"
  dusk-rail: "#100c20"
  dusk-surface: "#151128"
  dusk-secondary-fill: "#1b1533"
  dusk-raised: "#1e1838"
  dusk-nav-active: "#21193f"
  dusk-disabled-fill: "#231c3c"
  dusk-secondary-hover: "#251d45"
  dusk-window-frame: "#2c2350"
  border-subtle: "rgba(156, 136, 218, 0.15)"
  border-strong: "rgba(182, 160, 242, 0.3)"
  border-active: "rgba(225, 45, 135, 0.55)"
  ink-bright: "#faf7ff"
  ink-primary: "#f6f2ff"
  ink-secondary: "#cdc4e6"
  ink-muted: "#a396c6"
  ink-disabled: "#9386b8"
  ink-placeholder: "#8d80b2"
typography:
  display:
    fontFamily: "Barlow Condensed, Bahnschrift, Segoe UI Variable Display, sans-serif"
    fontSize: "40px"
    fontWeight: 800
    lineHeight: 0.94
    letterSpacing: "0.02em"
  headline:
    fontFamily: "Barlow Condensed, Bahnschrift, Segoe UI Variable Display, sans-serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.03em"
  title:
    fontFamily: "Barlow Condensed, Bahnschrift, Segoe UI Variable Display, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "0.04em"
  body:
    fontFamily: "Figtree Variable, Segoe UI Variable Text, system-ui, -apple-system, sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.48
    letterSpacing: "0em"
  label:
    fontFamily: "JetBrains Mono Variable, Cascadia Mono, Consolas, monospace"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0em"
    fontFeature: '"tnum" 1'
rounded:
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "12px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "20px"
  xl: "28px"
components:
  button-launch:
    backgroundColor: "{colors.ignition-crimson}"
    textColor: "#ffffff"
    typography: "{typography.title}"
    rounded: "{rounded.md}"
    height: "44px"
    padding: "0 28px"
  button-launch-disabled:
    backgroundColor: "{colors.dusk-disabled-fill}"
    textColor: "{colors.ink-disabled}"
    rounded: "{rounded.md}"
    height: "44px"
    padding: "0 28px"
  button-primary:
    backgroundColor: "{colors.ignition-rose}"
    textColor: "#ffffff"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "0 16px"
  button-secondary:
    backgroundColor: "{colors.dusk-secondary-fill}"
    textColor: "#ede7ff"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "0 14px"
  button-secondary-hover:
    backgroundColor: "{colors.dusk-secondary-hover}"
    textColor: "#ffffff"
  button-stop:
    backgroundColor: "{colors.stop-surface}"
    textColor: "#ffd5de"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: "44px"
    padding: "0 20px"
  card-surface:
    backgroundColor: "{colors.dusk-surface}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "20px"
  card-surface-compact:
    backgroundColor: "{colors.dusk-surface}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "16px"
  input-field:
    backgroundColor: "{colors.dusk-input}"
    textColor: "{colors.ink-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "0 12px"
  toggle-row:
    backgroundColor: "transparent"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "10px"
  nav-item:
    backgroundColor: "transparent"
    textColor: "#b1a4d1"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  nav-item-active:
    backgroundColor: "{colors.dusk-nav-active}"
    textColor: "#ffffff"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  status-pill-neutral:
    backgroundColor: "rgba(28, 22, 54, 0.9)"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  launch-dock:
    backgroundColor: "{colors.dusk-dock}"
    textColor: "{colors.ink-primary}"
    height: "68px"
    padding: "0 28px"
  crash-banner:
    backgroundColor: "{colors.crash-surface}"
    textColor: "#f9e6ee"
    rounded: "{rounded.lg}"
    padding: "16px"
---

# Design System: Grand Theft Auto VI — LARP Launcher

## Overview

**Creative North Star: "Ocean Drive Dusk"**

Ocean Drive Dusk replaces generic dark-slate utility wrappers with a twilight Leonida desktop command center tuned for Grand Theft Auto VI on the LARP D3D12 compatibility layer. Deep plum-indigo architectural surfaces absorb prolonged configuration sessions without eye strain, while a single 2px Vice Sunset spectrum crown and warm rose-coral ignition gradients signal launch readiness and primary actions. Operational honesty leads every view: real hardware telemetry, real pre-flight health checks, real INI targets (`settings.ini`, `menu_style.ini`, `controls.ini`), and live `play.log` streams sit cleanly inside hairline-divided planes rather than decorative cards-in-cards or retro synthwave neon clichés.

Every shipping visual asset and typeface is bundled locally for reliable offline Windows execution. The panoramic coastal sunset banner (`src/assets/gta6-banner.png`, 1376×470, sourced from user-provided `D:\GAMES\gta6\Larp-Launcher-140\assets\gta6-banner.png`) and official emblem (`src/assets/gta6-logo.png`, 1350×1100, sourced from `D:\GAMES\gta6\Larp-Launcher-140\icon.png`) anchor the opening Play hero and frameless titlebar, while `Barlow Condensed`, `Figtree Variable`, and `JetBrains Mono Variable` ship via local `@fontsource` bundles with zero external CDN dependencies.

Browser and Tauri WebView surfaces inherit the same twilight plum palette from the window perimeter inward: `src-tauri/tauri.conf.json` sets a frameless native window background of `#0a0816`, `index.html` locks `<html class="dark">` and body `#0a0816`, text selection highlights in translucent Sunset Rose (`rgba(225, 45, 135, 0.36)`) with white text, text carets glow in Sunset Rose Soft (`#ff8cc7`), native checkboxes use `#e12d87`, custom `<select>` controls render a lavender-tinted SVG chevron over `#151128` option menus, and custom 7px rounded scrollbars stay recessed in translucent violet (`rgba(132, 112, 194, 0.28)`).

**Key Characteristics:**
- Deep twilight plum-indigo ground and panel hierarchy (`#080612` through `#2c2350`) with zero neutral charcoal or generic slate grays.
- Action-only rose-to-ember sunset ignition reserved strictly for Launch, Save, and active toggle tracks, crowned by a single 2px edge-to-edge Vice Sunset spectrum rim.
- Cool Biscayne Cyan (`#4ce4f2`) separated exclusively for live GPU/VRAM telemetry, active input presets, and sync/update indicators.
- Condensed theatrical display titles (`Barlow Condensed`) paired with crisp humanist UI copy (`Figtree Variable`) and tabular monospace diagnostics (`JetBrains Mono Variable`).
- Frameless Windows desktop architecture (`38px` draggable titlebar, `232px` navigation rail, persistent `68px` bottom Launch Dock) keeping launch controls one click away on every screen.
- Flat hairline-divided operational ledgers that avoid nested card-in-card chrome and respect global `prefers-reduced-motion` clamping (`0.01ms`).

## Colors

The palette anchors all chrome in a cool plum-indigo hue band (`~290°` OKLCH) so warm sunset rose-coral ignition accents and cool Biscayne cyan telemetry separate cleanly at high legibility.

### Primary
- **Sunset Rose** (`#e12d87` / `--accent-rose`): Focus-visible keyboard outlines (`2px solid`), focused field borders, active scrollbar drag state, active console/sub-tab accent seams, and midpoint of the 2px Vice Sunset crown and shader compilation progress bar.
- **Sunset Rose Soft** (`#ff8cc7` / `--accent-rose-soft`): Text input caret (`caret-color`), active sidebar navigation icon tint, keyboard shortcut `<kbd>` cap labels, live process pill text, and GPU row icon accent.
- **Ignition Rose** (`#be1869`): Deep rose starting stop of `.launch-cta` and `.dusk-btn-primary`, calibrated so white button labels meet WCAG AA (`>= 4.5:1`) across the entire button width.
- **Ignition Crimson** (`#d42964`): Midpoint stop of `.launch-cta` and endpoint stop of `.dusk-btn-primary`, supplying the button's warm sunset glow shadow.
- **Ignition Ember** (`#cf4726`): Warm coral-ember terminal stop exclusive to the primary Launch CTA (`.launch-cta`), giving the Play button the strongest visual pull on screen.
- **Sunset Coral** (`#ff7a45` / `--accent-coral`): Warm upper-right stop in the 2px Vice Sunset spectrum rim (`.vice-rim`) and active shader progress fill (`.vice-progress-fill`).
- **Vice Rim Cobalt** (`#2d6be4`): Opening twilight-sky stop (`0%`) of the 2px `.vice-rim` window crown.
- **Vice Rim Violet** (`#8a3fd8`): Transition stop (`30%`) of the 2px `.vice-rim` crown and opening stop (`0%`) of `.vice-progress-fill`.

### Secondary
- **Biscayne Cyan** (`#4ce4f2` / `--accent-cyan`): Live hardware telemetry values (VRAM, `stream_budget`, shader percentage, Heap badge in rail), active input profile segments (`Auto` / `KB+M` / `Xbox` / `PS5`), Skip Intro active pill, update-available indicator dot, and informational status pills.

### Tertiary
- **Palm Emerald** (`#3ce398` / `--accent-ok`): Verified pre-flight health checks, "Ready" launch status dots, completed `100%` shader progress bar, and success toasts/pills.
- **Sunset Gold** (`#ffbe55` / `--accent-gold`): Pre-flight warning icons, NVIDIA Heap recommendations, Precompile flame icon, DEV PREVIEW badge, and final highlight stop (`100%`) of `.vice-rim`.
- **Coral Crimson** (`#ff5c7c` / `--accent-danger`): Blocking pre-flight errors, sidebar error count pill, crash alert icons, and active Stop button border.
- **Crash Surface** (`#2a1123`): Dedicated crimson-plum background for `CrashBanner` post-crash diagnostic alerts.
- **Stop Surface** (`#3b1224`): Dedicated deep crimson background for the live-process Stop button in `LaunchDock` (darkening/brightening to `#521832` on hover).
- **Window Close Hover** (`#d92d4e`): Hover fill reserved strictly for the top-right frameless Windows close caption button in `TitleBar`.

### Neutral
- **Dusk Console** (`#080612`): Deepest recessed plum well used exclusively for the scrollable `play.log` terminal stream in Diagnostics.
- **Dusk Void** (`#0a0816` / `--bg-void`): Root document ground, native Tauri window background, hero bottom scrim terminus, and segmented-control troughs inside `LaunchDock` and log filters.
- **Dusk Input** (`#0c0919` / `--bg-input`): Recessed background for all text inputs, path fields, and select dropdowns (`.field-control`).
- **Dusk Titlebar** (`#0d0a1b` / `--bg-titlebar`): Custom 38px frameless titlebar strip, `<kbd>` shortcut keycaps, and frosted sky readiness badge base (`#0d0a1b` at `80%` opacity).
- **Dusk Dock** (`#0f0b1f` / `--bg-dock`): Persistent 68px bottom `LaunchDock` command strip.
- **Dusk Rail** (`#100c20` / `--bg-rail`): Persistent 232px left `Sidebar` rail and focused `.field-control` background fill.
- **Dusk Surface** (`#151128` / `--bg-surface`): Primary architectural panel fill (`.dusk-surface` / `SectionCard`) and `<select>` option menu ground. *(Refined slightly deeper during implementation from the Direction Contract's `#16112A` for stronger contrast against hairline dividers.)*
- **Dusk Secondary Fill** (`#1b1533`): Resting fill of `.dusk-btn-secondary` action controls.
- **Dusk Raised** (`#1e1838` / `--bg-raised`): Hover background for `ToggleRow` rows (`70%` opacity) and frameless window minimize/maximize buttons.
- **Dusk Nav Active** (`#21193f`): Active navigation item fill inside `Sidebar`, framed by `#5d4299`.
- **Dusk Disabled Fill** (`#231c3c`): Flat desaturated plum surface for disabled `.launch-cta` and `.dusk-btn-primary` buttons.
- **Dusk Secondary Hover** (`#251d45`): Hover fill for `.dusk-btn-secondary` buttons.
- **Dusk Window Frame** (`#2c2350`): Outer 1px perimeter border framing the frameless desktop window in `App.tsx`.
- **Border Subtle** (`rgba(156, 136, 218, 0.15)` / `--border-subtle`): Primary translucent lavender-amethyst hairline dividing panels, ledger rows, rail, titlebar, and dock. *(Evolved from opaque `#2A214A` seams so dividers adapt smoothly across plum elevations.)*
- **Border Strong** (`rgba(182, 160, 242, 0.3)` / `--border-strong`): Elevated hairline border on `.field-control:hover`.
- **Border Active** (`rgba(225, 45, 135, 0.55)` / `--border-active`): Rose-accent border token for active interactive emphasis.
- **Ink Bright** (`#faf7ff`): Highest-luminance cool white reserved for condensed display titles, titlebar brand name, and active running status headers.
- **Ink Primary** (`#f6f2ff` / `--ink-primary`): Default readable text across controls, ledger values, and form labels.
- **Ink Secondary** (`#cdc4e6` / `--ink-secondary`): Secondary descriptions, shortcut descriptions, and neutral status pill copy.
- **Ink Muted** (`#a396c6` / `--ink-muted`): Field hints, subtitle copy, inactive segmented labels, and secondary telemetry captions.
- **Ink Disabled** (`#9386b8`): Label color on disabled primary/launch buttons.
- **Ink Placeholder** (`#8d80b2` / `--ink-placeholder`): Input placeholders, search icons, and empty-log prompts.

### Named Rules
**The Action-Only Ignition Rule.** Reserve the rose-to-crimson-to-ember sunset gradient (`#be1869 → #d42964 → #cf4726`) strictly for Launch, primary form commits, active toggle tracks, and active shader compilation progress—never for passive card backgrounds or decorative panels.

**The Chromatic Telemetry Separation Rule.** Keep warm Sunset Rose/Coral for user actions and active execution while reserving cool Biscayne Cyan (`#4ce4f2`) for hardware telemetry, active input presets, and sync/update signals so controls and readouts never compete visually.

**The Zero-Charcoal Ground Rule.** Every dark plane, trough, and border must carry the plum-indigo hue family (`~290°` OKLCH) from `#080612` to `#2c2350`; never introduce neutral gray, pure black `#000000`, or Tailwind slate/zinc surfaces.

## Typography

**Display Font:** Barlow Condensed (with Bahnschrift, Segoe UI Variable Display, sans-serif fallback) — bundled offline via `@fontsource/barlow-condensed` in weights 600, 700, and 800.
**Body Font:** Figtree Variable (with Segoe UI Variable Text, system-ui, -apple-system, sans-serif fallback) — bundled offline via `@fontsource-variable/figtree`.
**Label/Mono Font:** JetBrains Mono Variable (with Cascadia Mono, Consolas, monospace fallback) — bundled offline via `@fontsource-variable/jetbrains-mono` with global `font-variant-numeric: tabular-nums`.

**Character:** Tall, condensed uppercase `Barlow Condensed` headlines evoke Leonida highway signage and theatrical title cards while staying compact vertically, anchored by clean geometric `Figtree Variable` UI controls and crisp tabular `JetBrains Mono Variable` telemetry for paths, INI keys, VRAM counts, exit codes, and live `play.log` lines.

### Hierarchy
- **Display** (800 ExtraBold, `40px` / `44px` at `>= 1280px`, line-height `0.94`, tracking `0.02em`, uppercase): Exclusively for the `Grand Theft Auto VI` hero `h1` over the panoramic Vice City banner in `DashboardPage`.
- **Headline** (700 Bold, `28px`, line-height `1`, tracking `0.03em`, uppercase): Top-level section page titles (`PageHeader` `h2`) across Settings, Controls, Mods, Saves, Cache, Updates, and Diagnostics.
- **Title** (700 Bold, `18px`, line-height `1.25`, tracking `0.04em`, uppercase): `SectionCard` `h3` headings and `CrashBanner` `h4` headers; scaled to `19px` ExtraBold (`0.09em` tracking) on the signature `LaunchDock` Play CTA and `15px` Bold (`0.06em` tracking) on the `TitleBar` brand mark.
- **Body** (400–600, `13.5px` base, line-height `1.48`): Primary UI navigation (`13.5px`), form inputs and toggle labels (`13px`), health check titles and page subtitles (`12.5px`), field labels and secondary buttons (`12px`), and dense field hints (`11px–11.5px`). Prose subtitles and crash causes cap at `68ch–70ch`.
- **Label** (500–600, `11px` mono, line-height `1.35`, `tabular-nums`): `StatusPill` tags, `LaunchDock` console/input segmented buttons, `<kbd>` shortcut keycaps, `Sidebar` telemetry footers (`10.5px–11.5px`), inline INI key badges (`10px`), path inputs (`12px`), and `play.log` output lines (`11.5px`).

### Named Rules
**The Tabular Telemetry Rule.** Every numeric counter, VRAM figure, Heap MiB readout, percentage, PID, crash exit hex code, and INI badge must render in `JetBrains Mono Variable` with `font-variant-numeric: tabular-nums` so live updates never jitter horizontally.

**The Condensed-Chrome Discipline Rule.** Use uppercase `Barlow Condensed` strictly for `h1`–`h4` headings, the titlebar brand mark, and the primary Launch CTA; never set body paragraphs, form labels, or log rows in condensed uppercase display type.

## Layout

The launcher runs as a resizable, frameless Windows desktop shell (`1240×800` default, `1024×680` minimum in `tauri.conf.json`) wrapped in a `1px` `#2c2350` viewport frame with scrolling strictly isolated to the main workspace column (`<main>`) and the sidebar `<nav>` list.

- **Fixed Chrome Geometry:**
  - **Vice Rim Crown:** Full-width `2px` edge-to-edge sunset spectrum bar (`.vice-rim`) flush against the top window border.
  - **Custom Titlebar (`TitleBar`):** `38px` tall (`h-[38px]`), left-padded `14px`, draggable across empty space (`data-tauri-drag-region`) with double-click maximize toggle and three `44px`-wide (`w-11`) native-feel Windows caption buttons (`Minimize`, `Maximize/Restore`, `Close`).
  - **Left Navigation Rail (`Sidebar`):** Fixed `232px` width (`w-[232px]`, tightened from the Direction Contract's 236px), separated by a `1px` `--border-subtle` right seam. Stacks the 8 navigation destinations (`px-3 py-4`, `4px` vertical gap), a hairline-divided compact GPU/VRAM/Heap readiness strip (`px-4 py-3.5`), and a `68px`-tall footer (`h-[68px]`) housing `PT-BR`/`EN-US` and `GitHub` buttons aligned pixel-flush with the bottom `LaunchDock`.
  - **Persistent Ignition Floor (`LaunchDock`):** Fixed `68px` height (`h-[68px]`, tightened from 72px) pinned beneath `<main>`, containing an inner `max-w-[1220px]` bar matching the workspace gutter (`20px` below `1024px`, `28px` at `>= 1024px`).
- **Workspace Container & Rhythm:** Secondary pages render inside a centered `max-w-[1220px]` container with `20px` horizontal padding below `1024px` (`px-5`), expanding to `28px` (`px-7`) at `>= 1024px`, and `24px` vertical padding (`py-6`) with `20px` (`space-y-5`) vertical section cadence. The Play workspace (`DashboardPage`) mounts its hero edge-to-edge above a `max-w-[1220px]` 12-column operational grid (`lg:grid-cols-12`, `16px` gap) split 7 columns left (Paths + severity-sorted Pre-Flight Health Check) and 5 columns right (Hardware Telemetry Ledger + In-Game Hotkeys).
- **Panoramic First Viewport (`DashboardPage`):** The hero stage stands `186px` tall from `1024px–1279px` and `204px` tall at `>= 1280px` (`xl:h-[204px]`, compacted from 224px so both Paths and the top of Pre-Flight Health Check land above the fold at `1240×800`). `gta6-banner.png` fills edge-to-edge with `object-cover object-[78%_bottom]`, screened by a left-heavy horizontal scrim (`rgba(10, 8, 22, 0.94)` at `0%` fading to `0.04` at `100%`) and a subtle bottom horizon fade into `#0a0816`, keeping the palms, Vice City skyline, and streaking car completely unobstructed on the right.
- **Responsive Breakpoints:**
  - `640px` (`sm`): Reveals TitleBar build badge, Dashboard floating sky readiness badge, and LaunchDock status caption text.
  - `768px` (`md`): Reveals bottom-right layer tag caption inside the hero stage.
  - `1024px` (`lg`, window minimum): Activates Dashboard 7:5 two-column split and widens workspace horizontal gutters from `20px` to `28px`.
  - `1100px` (`min-[1100px]`): Expands the `LaunchDock` Skip Intro button from icon-only to icon + label so segmented controls never wrap at minimum window width.
  - `1280px` (`xl`): Expands hero height (`186px → 204px`), GTA VI emblem height (`72px → 78px`), and hero `h1` (`40px → 44px`).

### Named Rules
**The Persistent Ignition Floor Rule.** Keep the `68px` `LaunchDock` pinned across all eight pages and lock the `Sidebar` utility footer to the exact same `68px` height so horizontal seams align cleanly across the bottom of the application.

**The Unobstructed Right-Third Horizon Rule.** Anchor hero branding and status pills to the left two-thirds and top-right sky corner of `.vice-hero-stage` so the Vice City palm silhouettes, skyline, and streaking car in `gta6-banner.png` stay clear on the right.

## Elevation & Depth

Ocean Drive Dusk uses **flat tonal layering** across its workspace and reserves shadows strictly for high-salience primary actions, active focus/selection feedback, and floating overlays. Resting panels, telemetry strips, and form fields sit flush on stepped plum planes (`#080612 → #0a0816 → #0c0919 → #100c20 → #151128 → #1e1838`) separated solely by `1px` translucent amethyst hairlines (`rgba(156, 136, 218, 0.15)`). Frosted glass (`backdrop-blur-md`) appears in only two places: the floating readiness badge pinned over the hero sky (`bg-[#0d0a1b]/80`) and floating `ToastStack` notifications (`bg-[#140f27]/95`).

### Shadow Vocabulary
- **Launch Ignition Rest** (`box-shadow: 0 10px 26px -8px rgba(212, 41, 100, 0.52), inset 0 1px 0 rgba(255, 228, 240, 0.24)`): Warm rose ambient lift plus subtle top specular rim on `.launch-cta`.
- **Launch Ignition Hover** (`box-shadow: 0 12px 28px -6px rgba(228, 50, 111, 0.62), inset 0 1px 0 rgba(255, 236, 245, 0.34)`): Intensified sunset glow on `.launch-cta:hover`.
- **Launch Ignition Active** (`box-shadow: 0 4px 14px -4px rgba(212, 41, 100, 0.48)`): Compressed shadow paired with `translateY(1px)` press feedback on `.launch-cta:active`.
- **Primary Form Glow** (`box-shadow: 0 6px 18px -6px rgba(212, 41, 100, 0.42)`): Restrained rose lift on `.dusk-btn-primary` (Save, Zip Logs, Apply Fix).
- **Active Nav Glow** (`box-shadow: 0 6px 16px -10px rgba(225, 45, 135, 0.45)`): Subtle ambient rose underline shadow beneath the active `Sidebar` destination.
- **Crash Alert Glow** (`box-shadow: 0 12px 28px -12px rgba(255, 92, 124, 0.35)`): Urgent crimson underglow on `CrashBanner`.
- **Floating Toast** (`box-shadow: 0 14px 32px -8px rgba(6, 4, 14, 0.8)`): Deep plum drop shadow lifting `ToastStack` notifications clear of the bottom `LaunchDock` (`bottom: 88px`, `right: 24px`).
- **Field Focus Halo** (`box-shadow: 0 0 0 2px rgba(225, 45, 135, 0.24)`): Soft rose focus ring on `.field-control:focus`.
- **Toggle Thumb** (`box-shadow: 0 2px 4px rgba(0, 0, 0, 0.4)`): Crisp separation on the white `16px` switch thumb inside `ToggleRow`.
- **Hero Legibility Drop-Shadows** (`drop-shadow(0 10px 22px rgba(0, 0, 0, 0.75))` on `gta6-logo.png`; `drop-shadow(0 4px 14px rgba(0, 0, 0, 0.7))` on the hero `h1`): Keeps emblem and display title sharp against bright sunset clouds without darkening the right-hand skyline.

### Named Rules
**The Flat-By-Default Surface Rule.** Workspace panels (`.dusk-surface`) carry zero drop shadow at rest; depth comes from plum tonal stepping and translucent hairlines, reserving shadows strictly for primary CTAs, active navigation, crash alerts, and floating toasts.

**The Hairline-Over-Nesting Rule.** Inside a `.dusk-surface` container, separate repeated rows (health checks, hardware ledger entries, hotkey bindings) with `1px` `divide-y` `--border-subtle` hairlines rather than wrapping each row in a nested inner card box.

## Shapes

Ocean Drive Dusk uses a tight, architectural corner progression scaled to element size so nested elements always nest concentrically:

- **Extra Small (`4px` / `rounded`):** Inline INI key micro-badges (`settings.ini` tags), TitleBar build tag, and `CrashBanner` exit/offset tags.
- **Small (`6px` / `rounded-md`):** Segmented selector options inside `8px` wells (`Series X/S`, `Auto/KB+M/Xbox/PS5`, log level filters), `<kbd>` shortcut keycaps, and inline Pre-Flight `Apply` buttons.
- **Medium (`8px` / `rounded-lg`):** All interactive controls — buttons (`.launch-cta`, `.dusk-btn-primary`, `.dusk-btn-secondary`, Stop), form inputs and selects (`.field-control`), Sidebar navigation buttons, `ToggleRow` hover rows, sub-tab pills, and the recessed `play.log` console container.
- **Large (`12px` / `rounded-xl`):** Architectural containers — `.dusk-surface` (`SectionCard`), `CrashBanner`, and `ToastStack` notification cards.
- **Full Pill (`9999px` / `rounded-full`):** `StatusPill` telemetry badges, floating sky readiness pill, `ToggleRow` switch track and thumb, shader compilation progress track and fill, live status indicator dots, and `7px` custom scrollbar thumbs.
- **Zero Radius (`0px`):** Full-bleed edge-to-edge elements — `.vice-rim` (`2px`), `TitleBar` caption buttons (`w-11`), and the panoramic `.vice-hero-stage` banner.

All interactive borders remain `1px solid`, switching to a `2px solid #e12d87` keyboard `:focus-visible` outline (`outline-offset: 2px`) across buttons, inputs, selects, and textareas.

## Components

### Buttons
Tactile, high-contrast action controls that strictly separate sunset ignition from quiet twilight utility chrome.
- **Shape:** Medium architectural corners (`8px` radius); heights standardize at `44px` (`h-11`) in `LaunchDock`, `36px` (`h-9`) for form actions, `32px` (`h-8`) for utility bar buttons, and `28px` (`h-7`) for compact card header actions.
- **Launch Ignition CTA (`.launch-cta`):** Full 3-stop warm sunset gradient (`linear-gradient(100deg, #be1869 0%, #d42964 52%, #cf4726 100%)`), `#ffffff` uppercase `19px` `Barlow Condensed` ExtraBold text (`0.09em` tracking), `1px solid rgba(255, 198, 224, 0.28)` border, `px-7` (`28px`) horizontal padding, and warm rose ambient glow. Transitions in `150ms cubic-bezier(0.16, 1, 0.3, 1)` to brighter sunset stops (`#d11f76 → #e4326f → #de512d`) on hover, shifts `translateY(1px)` on active press, and flattens to `#231c3c` with `#9386b8` ink when pre-flight checks block launch.
- **Primary Form Button (`.dusk-btn-primary`):** 2-stop rose-crimson gradient (`linear-gradient(100deg, #be1869 0%, #d42964 100%)`), `#ffffff` `12px` SemiBold Figtree label, `1px solid rgba(255, 190, 220, 0.25)`, `140ms ease` transition to `#d22078 → #e63473` on hover, and `translateY(1px)` active press. Used for Save, Zip Logs, and Crash Fix commits.
- **Secondary Twilight Button (`.dusk-btn-secondary`):** Dark plum `#1b1533` surface, `#ede7ff` text, `1px solid rgba(168, 146, 232, 0.22)` border, shifting smoothly (`140ms ease`) to `#251d45` fill, `#ffffff` ink, and rose-tinted hover border (`rgba(225, 45, 135, 0.45)`). Disabled state drops to `0.42` opacity.
- **Destructive Stop Button:** Used exclusively when `larp.exe` is active in `LaunchDock` — `44px` tall, `#3b1224` fill, `rgba(255, 92, 124, 0.5)` border, `#ffd5de` label, brightening to `#521832` on hover.
- **Window Caption Buttons (`TitleBar`):** Sharp `0px`-radius `44px × 38px` right-edge controls in `#b3a6d4`, lighting up `#1e1738` / `#ffffff` on minimize/maximize hover and `#d92d4e` / `#ffffff` on close hover.

### Chips & Status Pills
Compact tabular readouts and quick-toggle controls that surface hardware and build state at a glance.
- **StatusPill (`Field.tsx`):** Full-pill (`9999px`), `1px` border, `px-2.5 py-0.5`, `11px` `JetBrains Mono Variable` tabular text across six semantic tones:
  - `ok`: `rgba(60, 227, 152, 0.12)` fill / `35%` border / `#64f0b1` ink
  - `warn`: `rgba(255, 190, 85, 0.12)` fill / `35%` border / `#ffd182` ink
  - `error`: `rgba(255, 92, 124, 0.14)` fill / `40%` border / `#ff8ca3` ink
  - `info`: `rgba(76, 228, 242, 0.12)` fill / `35%` border / `#7ceef8` ink
  - `rose`: `rgba(225, 45, 135, 0.14)` fill / `40%` border / `#ff9bce` ink
  - `neutral`: `rgba(28, 22, 54, 0.9)` fill / `--border-subtle` / `#cbc2e3` ink
- **INI / Build Micro-Badges:** `4px` radius (`rounded`), `#211a3d` (or `#1a1432` in TitleBar) fill, `10px–10.5px` mono text for INI keys and build strings.
- **Shortcut Keycaps (`<kbd>`):** `6px` radius (`rounded-md`), `#0d0a1b` fill, `1px solid #3e316e` border, `#ff8cc7` `11px` SemiBold mono label.
- **Segmented Profile Selectors (`LaunchDock`):** Recessed `#0a0816` `8px`-radius trough with `2px` (`p-0.5`) padding and `6px`-radius mono buttons; active Console profile highlights in `#251a48` with `rgba(225, 45, 135, 0.6)` rose border and white ink, while active Input profile highlights in `#1b2242` with `rgba(76, 228, 242, 0.55)` cyan border and `#e6fdff` ink.

### Cards / Containers
Flat architectural planes designed for dense desktop ergonomics without visual clutter.
- **SectionCard (`.dusk-surface`):** `12px` radius, `#151128` fill, `1px solid rgba(156, 136, 218, 0.15)` hairline border, zero resting shadow. Uses `20px` padding (`p-5`) by default and `16px` (`p-4`) in `compact` mode (Dashboard). Top header separates cleanly via a bottom `--border-subtle` hairline with an `18px` uppercase `Barlow Condensed` `h3`, optional `12px` `#a396c6` subtitle (`max-w-[68ch]`), and optional right-aligned action control.
- **CrashBanner:** High-priority post-crash diagnostic surface (`12px` radius, `#2a1123` fill, `rgba(255, 92, 124, 0.45)` border, `16px` padding, crimson underglow) pairing `18px` display header with mono exit/offset tags, cause summary (`max-w-[68ch]`), fix checklist, and `Apply Fix` (`.dusk-btn-primary`) + `Zip Logs` (`.dusk-btn-secondary`) actions.
- **ToastStack:** Floating non-blocking status notifications anchored `right: 24px`, `bottom: 88px` (clearing the `68px` LaunchDock), `12px` radius, `rgba(20, 15, 39, 0.95)` fill with `backdrop-blur-md`, deep plum shadow, and semantic border/icon tint (`ok`, `error`, `info`).
- **Live Log Console (`DiagnosticsPage`):** Recessed `8px`-radius `#080612` terminal well (`h-72`, `14px` padding) rendering `11.5px` `JetBrains Mono Variable` lines color-coded by severity (`#ff859e` error, `#ffd182` warn, `#7ceef8` system, `#d4cce9` info, `#7b6fa0` timestamp).

### Inputs / Fields
Recessed dark-plum troughs engineered for long INI tuning sessions without glare.
- **TextField, SelectField & PathField (`.field-control`):** `36px` height (`h-9`), `8px` radius, `#0c0919` fill, `1px solid rgba(156, 136, 218, 0.15)` border, `#f6f2ff` `13px` text (or `12px` mono for paths/technical inputs), and `#8d80b2` placeholders. Transitions in `140ms ease`: hover strengthens border to `--border-strong`, focus shifts background to `#100c20`, border to `#e12d87`, and adds a `2px` `rgba(225, 45, 135, 0.24)` halo. `SelectField` removes native arrow chrome (`appearance: none`) in favor of an inline lavender SVG chevron (`#b5a7d8`) positioned `10px` from the right edge with `#151128` option menus. `PathField` pairs the mono input with a secondary `Browse` button and optional `36×36px` `FolderOpen` icon button.
- **ToggleRow:** Full-width interactive row (`8px` radius, `px-2.5 py-2.5`, hover fill `rgba(30, 24, 56, 0.7)`) pairing label, optional `10px` mono INI badge, and hint text on the left with a `40×22px` pill `role="switch"` on the right. Off track uses `#251e42` with `--border-subtle`; On track activates `.vice-toggle-on` (`linear-gradient(90deg, #c71f72 0%, #e0532d 100%)`) with `rgba(255, 140, 199, 0.5)` border and translates the `16px` white thumb from `2px` to `20px`. Disabled rows drop to `0.5` opacity.
- **Native Checkboxes:** Styled with `accent-[#E12D87]` (`DiagnosticsPage` auto-scroll toggle).

### Navigation
Clear spatial hierarchy across three coordinated desktop navigation planes.
- **TitleBar (`TitleBar.tsx`):** `2px` `.vice-rim` above a `38px` `#0d0a1b` bar carrying `gta6-logo.png` (`20px` tall), `15px` uppercase `Barlow Condensed` title, muted `/` separator (`#594b80`), `12px` subtitle, optional `build.version` mono pill, dev-only amber `DEV PREVIEW` chip outside Tauri, live pulsing rose `PID` / `PRELOAD` pill while running, and native-feel window caption controls.
- **Sidebar (`Sidebar.tsx`):** `232px` `#100c20` rail with 8 full-width `8px`-radius `13.5px` Medium navigation buttons (`px-3 py-2`). Resting links sit transparent in `#b1a4d1` (`#8a7cb0` icon), hovering to `#191330` / `#f6f2ff`; active link (`aria-current="page"`) elevates to `#21193f` fill, `#5d4299` border, `#ffffff` ink, `#ff8cc7` icon, and subtle rose ambient glow. Supports right-aligned operational badges: crimson error count pill on Play, `8px` cyan dot on Updates, and pulsing rose dot (`#ff6bb5`) on Diagnostics when running. Below `<nav>`, a hairline-divided hardware strip displays GPU vendor, live Ready/Check indicator, GPU name, VRAM, and NVIDIA Heap/version above the `68px` `PT-BR`/`EN-US` + `GitHub` footer.
- **Horizontal Sub-Tabs (`SettingsPage`):** Inline `8px`-radius `12px` SemiBold tab strip above a `--border-subtle` bottom divider; active tab adopts `#251a48` fill, `rgba(225, 45, 135, 0.6)` border, and `#ffffff` text while inactive tabs stay transparent in `#a396c6` with `#1a1432` hover.

### Twilight Ignition Dock & Panoramic Hero Stage
The two signature components that give Ocean Drive Dusk its unmistakable GTA VI identity and one-click operational flow.
- **Twilight Ignition Dock (`LaunchDock.tsx`):** Persistent `68px` `#0f0b1f` bottom bar that cleanly swaps between two operational modes:
  - *Idle Mode:* Left cluster holds the Series X/S (`4K` / `1080p`) segmented switcher, Input Profile (`Auto` / `KB+M` / `Xbox` / `PS5`) segmented switcher, and `Skip Intro` pill toggle; right cluster holds the secondary `Precompile Shaders` button (with `#ffbe55` flame icon) and the primary sunset `JOGAR` / `LAUNCH` `.launch-cta`.
  - *Running Mode:* Left cluster expands into a live `PID` / `LARP_PRELOAD=1` shader compilation strip with a pulsing `#ff6bb5` dot (turning `#3ce398` on completion), tabular cyan percentage readout, and an `8px`-tall `#1f183b` progress bar filled by `.vice-progress-fill` (`#8a3fd8 → #e12d87 → #ff7a45`, `transition-all duration-300`); right cluster switches to `Live Log` (`.dusk-btn-secondary` with cyan terminal icon) and the crimson `Stop` button.
- **Panoramic Hero Stage (`DashboardPage.tsx`):** Edge-to-edge `186px`/`204px` `.vice-hero-stage` backed by a fallback sunset dusk gradient (`#120d29 → #2b1750 → #9a2a75 → #de6a4f`) and `gta6-banner.png` (`object-[78%_bottom]`) under dual horizontal/vertical twilight scrims. Left column stacks `gta6-logo.png` (`72px`/`78px`), `40px`/`44px` `Grand Theft Auto VI` display heading, and live `StatusPill` row (build/branch, `.dxil` shader count, NVIDIA Heap MiB); top-right sky pins a compact frosted readiness badge (`backdrop-blur-md`); bottom horizon carries total launches, active console profile, and the LARP layer tag.
- **Motion & Reduced-Motion Contract:** Page transitions play a single crisp entrance animation (`.dusk-stage-enter`: `dusk-stage-in` `210ms cubic-bezier(0.16, 1, 0.3, 1)` from `opacity: 0.88; translateY(5px)` to rest, keeping content immediately visible at start). Interactive micro-transitions stay tight (`140ms–150ms`), progress fills animate over `200ms–300ms`, and `animate-pulse` / `animate-spin` appear strictly for live active runtime states (`running`, `loading`, keybind capture). Under `@media (prefers-reduced-motion: reduce)`, `.dusk-stage-enter` disables its animation and a global rule clamps all `transition-duration` and `animation-duration` to `0.01ms !important`.

## Do's and Don'ts

### Do:
- **Do** keep all window grounds, panels, inputs, and borders inside the plum-indigo tonal ladder (`#080612` through `#2c2350`) with `rgba(156, 136, 218, 0.15)` hairlines (**The Zero-Charcoal Ground Rule**).
- **Do** reserve the rose-crimson-ember gradient (`#be1869 → #d42964 → #cf4726`) exclusively for Launch, primary save/fix commits, active toggle tracks, and live shader progress (**The Action-Only Ignition Rule**).
- **Do** use Biscayne Cyan (`#4ce4f2`) consistently for live hardware readouts, input preset active pills, and sync/update signals, with `JetBrains Mono Variable` and `tabular-nums` on every numeric value (**The Chromatic Telemetry Separation Rule** & **The Tabular Telemetry Rule**).
- **Do** divide stacked rows inside `.dusk-surface` cards with `1px` `--border-subtle` hairlines rather than nested boxes (**The Hairline-Over-Nesting Rule**).
- **Do** keep the `68px` `LaunchDock` and `68px` `Sidebar` footer aligned pixel-flush across all eight pages (**The Persistent Ignition Floor Rule**).
- **Do** keep bundled assets (`gta6-banner.png`, `gta6-logo.png`) and `@fontsource` typefaces local and offline-ready, preserving the unobstructed right-third Vice City skyline and car in the Play hero (**The Unobstructed Right-Third Horizon Rule**).
- **Do** route all new animated transitions through the `140ms–210ms` deceleration budget and respect the global `prefers-reduced-motion: reduce` clamp (`0.01ms !important`).

### Don't:
- **Don't** introduce neutral gray, `#000000`, or Tailwind slate/zinc card backgrounds anywhere in the shell.
- **Don't** apply drop shadows to resting `.dusk-surface` panels or nest card boxes inside `.dusk-surface` containers (**The Flat-By-Default Surface Rule**).
- **Don't** place sunset gradients, neon outer glows, or retro wireframe grid tropes onto passive cards, navigation chrome, or sidebar surfaces.
- **Don't** place text, forms, or wide badges over the right third of `.vice-hero-stage` where the Vice City palms, skyline, and streaking car sit in `gta6-banner.png`.
- **Don't** set body prose, form labels, or log output in uppercase `Barlow Condensed` (**The Condensed-Chrome Discipline Rule**).
- **Don't** load remote Google Fonts/CDN stylesheets or fabricate fake news, store prices, friends lists, or telemetry that the Rust backend does not supply.
- **Don't** add `animate-pulse` to idle or decorative UI elements; reserve pulsing indicators solely for live running processes or active input capture.
