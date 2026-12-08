---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/index.css","src/components/Sidebar.tsx","src/pages/DashboardPage.tsx"]
---

# Surface Brief — LARP Launcher (Desktop Shell & Play Workspace)

- **Scope:** Full desktop Tauri launcher shell (`src/App.tsx`, custom frameless titlebar, sidebar rail, persistent launch dock, global tokens in `src/index.css`, shared fields/toast/crash banner, and all 8 operational views led by `DashboardPage.tsx`).
- **Visitor Mode:** Operate
- **Audience & Task:** Windows PC gamers running Grand Theft Auto VI through LARP D3D12 who want instant pre-flight verification, one-click launch or shader precompilation from any screen, and dense ergonomic control over INI video/upscaling, DualSense/controls, mods, saves, shader caches, updates, and live `play.log` diagnostics.
- **Constraints:** Preserve all 8 pages, PT-BR/EN-US i18n, and all existing Rust IPC commands; bundle `gta6-banner.png` and `gta6-logo.png` locally with provenance; self-host fonts offline; frameless Tauri window with custom minimize/maximize/close and drag region.

## Direction contract

- **THESIS:** Replace the generic dark-slate dev-tool wrapper with a twilight Leonida desktop command center ("Ocean Drive Dusk") where the panoramic Vice City coastal banner and official GTA VI mark lead the first viewport while every launch control stays pinned and operational across all eight technical views, refusing generic charcoal cards-in-cards and retro synthwave neon clichés.
- **OWN-WORLD:** Deep twilight plum-indigo shell (`#0A0816` ground, `#100C20` rail, `#16112A` flat hairline-divided surfaces, `#2A214A` amethyst seams), crowned by a 2px Vice Sunset spectrum rim (`#2D6BE4 → #8A3FD8 → #E12D87 → #FF7A45 → #FFBE55`), warm sunset rose-coral ignition reserved for primary actions (`#BE1869 → #D42964 → #CF4726`), Biscayne cyan (`#4CE4F2`) for telemetry and active sync, emerald (`#3CE398`) for verified states, sunset gold (`#FFBE55`) for warnings, `Barlow Condensed` display titles, `Figtree` body UI, and tabular `JetBrains Mono` data.
- **STORY:** On opening, the player immediately recognizes Grand Theft Auto VI, reads pre-flight readiness, build version, GPU/VRAM and NVIDIA Shader Heap health at a glance, toggles Series X/S or input profile, and clicks Launch or Precompile from the persistent bottom dock—or drills cleanly into any of the eight configuration screens without losing launch status or shader compilation progress.
- **FIRST VIEWPORT:** At 1240×800 and 1440×900: 2px Vice Sunset top rim, 38px frameless draggable titlebar with GTA VI emblem and window controls; 236px left plum navigation rail with all 8 views, live compact GPU/Heap hardware telemetry footer, and PT-BR/EN-US + GitHub actions; main column opening with a panoramic 224px Ocean Drive hero showcasing `gta6-banner.png` under a left-anchored twilight scrim (keeping palms, skyline, and streaking car unobstructed on the right) with `gta6-logo.png`, condensed display title, and live status pills; below it a crisp 2-column operational workspace (Paths + hairline-divided Pre-Flight Health Check on the left, System Telemetry + In-Game Hotkeys on the right); anchored at the bottom by a persistent 72px Twilight Ignition Dock holding Series X/S & Input switches, live shader compilation progress when running, Precompile Shaders, and the signature sunset JOGAR / STOP button.
- **FORM:** Ocean Drive Dusk (candidate #1 of grounded list, user-selected pick), seed:2577b3d878d6f79c.
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
