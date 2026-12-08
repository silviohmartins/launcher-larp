# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

PC gamers on Windows (x64, NVIDIA RTX and AMD Radeon GPUs) launching and configuring Grand Theft Auto VI via the open-source LARP D3D12 Xbox Series compatibility layer (`larpcity/larp`). Users open the desktop app frequently for one-click play and shader precompilation, and return to tune graphics/upscaling, controls/DualSense, mods, saves, pipeline caches, updates, and live crash diagnostics.

## Product Purpose

Provide a fast, reliable Windows desktop launcher and control center for running Grand Theft Auto VI through the LARP runtime. Success means a player can immediately verify pre-flight readiness, switch console/input profiles, launch or precompile shaders from any screen, and manage `settings.ini`, `menu_style.ini`, `controls.ini`, mods, saves, shader caches, GitHub/Codeberg releases, and live `play.log` diagnostics without editing INI files or CLI flags by hand.

## Positioning

Unlike bare batch scripts or generic wrappers, this Tauri + Rust launcher maintains Smart Hybrid F10 Sync (writing native options to `settings.ini` and `menu_style.ini` so the in-game F10 overlay stays live-editable while reserving `LARP_*` env vars for paths and runtime switches), deep pre-flight hardware/file validation (`ttdb_graphics.ttpf`, NVIDIA Shader Heap via UAC, Defender exclusion, controller conflicts), safe atomic save backups/migration (`saves\` + `storage\` paired), SHA-256 verified release updates, and real-time post-crash diagnosis with Bisect switches.

## Operating Context

- Desktop Windows 10/11 application built with Tauri v2 (Rust backend + React 19 / TypeScript / Tailwind CSS v4 frontend), default window size 1240×800 (min 1024×680), resizable.
- Frameless window with custom desktop titlebar (drag region, minimize, maximize/restore, close).
- Always-accessible Play / Launch action dock visible across the workspace (showing live process/shader compilation status, Launch / Precompile / Stop actions).
- Eight functional pages: Play (Dashboard), Settings (5 sub-tabs: Video & Upscaling, Performance & Memory, F9 Overlay & Language, AMD Radeon, F10 Import/Export), Controls (Mouse, DualSense, Switch Pro, interactive `controls.ini` keybind capture), Mods & DLLs, Saves (backup/restore + Darner/VIctory/FoxHound migration), Cache & Shaders (metrics, per-driver blobs, warm-manifest, Defender), Updates (GitHub/Codeberg channel releases + SHA-256 progress), Diagnostics & Logs (live `play.log` console, NVIDIA Shader Heap tool, Crash Bisect switches, `zip-logs`).
- Bilingual interface (`PT-BR` and `EN-US`), switchable at runtime.
- Portable mode support (`larp-launcher.json` next to executable).

## Capabilities and Constraints

- All 8 existing pages, bilingual i18n (`pt-BR.ts` and `en.ts`), and all Tauri IPC commands in `src/lib/tauri.ts` and `src-tauri/src/` must remain intact and functional.
- Only minimal Tauri window configuration/permissions changes are in scope (enabling frameless window decorations and window minimize/toggleMaximize/close/startDragging permissions).
- Must clearly present live runtime states: idle ready, idle blocked (pre-flight errors), running / compiling shaders (`0–100%` progress), preload mode (`LARP_PRELOAD=1`), post-crash diagnosis banner, and release download/extraction progress.
- Offline-friendly desktop app: fonts and visual assets must be bundled locally (no external CDN dependencies required for rendering).

## Brand Commitments

- Explicit Grand Theft Auto VI theming with title **"Grand Theft Auto VI"** and subtitle **"LARP Launcher"**.
- Binding user-provided assets from `D:\GAMES\gta6\Larp-Launcher-140`:
  - Panoramic Vice City twilight/sunset coastal background banner: `assets\gta6-banner.png` (created by the user).
  - Grand Theft Auto VI emblem/logo: `icon.png`.
- Reference launcher for functional/operational inspiration: `D:\GAMES\gta6\Larp-Launcher-140\launcher.ps1`.

## Evidence on Hand

- User-created panoramic hero/background asset: `D:\GAMES\gta6\Larp-Launcher-140\assets\gta6-banner.png`.
- Game logo asset: `D:\GAMES\gta6\Larp-Launcher-140\icon.png`.
- Live hardware telemetry, build metadata (`BUILD.txt`), pre-flight health checks, native INI sync, live `play.log` streaming, and release feed provided directly by the Rust backend.
- Do not fabricate fake news articles, store prices, friends lists, achievements, or server statuses that the backend does not supply.

## Product Principles

1. **Launch-first readiness**: Launching, precompiling shaders, and seeing run/health status must never be more than one click away from any screen.
2. **Operational honesty**: Surface real hardware telemetry, real file/heap health statuses, real INI targets (`settings.ini`, `menu_style.ini`, `controls.ini`), and exact crash codes without hiding technical clarity behind fluff.
3. **Dense control without clutter**: Keep hundreds of power-user switches scannable, well-grouped, and keyboard-accessible across all 8 sections.
4. **Atmospheric immersion without legibility tax**: Showcase the GTA VI / Leonida identity prominently while keeping dense forms, keybind matrices, and live logs crisp and fatigue-free.
