use anyhow::{Context, Result};
use chrono::Local;
use regex::Regex;
use std::collections::VecDeque;
use std::ffi::{OsStr, OsString};
use std::fs::{self, File};
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, LazyLock, Mutex};
use std::time::Duration;
use tauri::{AppHandle, Emitter};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

use crate::config::{
    read_build_info, resolve_cache_dir, resolve_data_dir, resolve_title_data_dir, save_config,
};
use crate::crash::diagnose_exit;
use crate::discord::DiscordManager;
use crate::hardware::CREATE_NO_WINDOW;
use crate::ini::{
    read_native_settings, resolve_controls_ini_path, sync_options_ini, write_native_settings,
};
use crate::models::{CrashDiagnosis, LauncherConfig, LogLineEvent, ProcessStatus, ReleaseInfo};
use crate::util::{lock, ps_encode, ps_quote};

const MAX_LOG_BUFFER: usize = 600;
const SWITCH_PRO_SDL_MAPPING: &str = "0500b7e67e0500000920000000006803,Nintendo Switch Pro Controller,a:b1,b:b0,back:b4,dpdown:h0.4,dpleft:h0.8,dpright:h0.2,dpup:h0.1,guide:b5,leftshoulder:b9,leftstick:b7,lefttrigger:a4,leftx:a0,lefty:a1,rightshoulder:b10,rightstick:b8,righttrigger:a5,rightx:a2,righty:a3,start:b6,x:b3,y:b2,misc1:b11,\n0300b7e67e0500000920000000006803,Nintendo Switch Pro Controller,a:b1,b:b0,back:b4,dpdown:h0.4,dpleft:h0.8,dpright:h0.2,dpup:h0.1,guide:b5,leftshoulder:b9,leftstick:b7,lefttrigger:a4,leftx:a0,lefty:a1,rightshoulder:b10,rightstick:b8,righttrigger:a5,rightx:a2,righty:a3,start:b6,x:b3,y:b2,misc1:b11,";

pub struct LauncherRuntimeState {
    pub running: bool,
    pub pid: Option<u32>,
    pub mode: String,
    pub started_at: Option<String>,
    pub shader_percent: Option<f32>,
    pub shader_done: bool,
    pub status_line: String,
    pub last_exit_code: Option<i32>,
    pub log_path: String,
    pub log_lines: VecDeque<LogLineEvent>,
    pub last_crash: Option<CrashDiagnosis>,
    /// Set when the launcher itself stops the game, so the exit is not reported as a crash.
    pub stop_requested: bool,
}

impl Default for LauncherRuntimeState {
    fn default() -> Self {
        Self {
            running: false,
            pid: None,
            mode: "idle".into(),
            started_at: None,
            shader_percent: None,
            shader_done: false,
            status_line: String::new(),
            last_exit_code: None,
            log_path: String::new(),
            log_lines: VecDeque::with_capacity(MAX_LOG_BUFFER),
            last_crash: None,
            stop_requested: false,
        }
    }
}

impl LauncherRuntimeState {
    pub fn snapshot(&self) -> ProcessStatus {
        ProcessStatus {
            running: self.running,
            pid: self.pid,
            mode: self.mode.clone(),
            started_at: self.started_at.clone(),
            shader_percent: self.shader_percent,
            shader_done: self.shader_done,
            status_line: self.status_line.clone(),
            last_exit_code: self.last_exit_code,
            log_path: self.log_path.clone(),
        }
    }
}

pub struct AppState {
    pub config: Mutex<LauncherConfig>,
    pub runtime: Arc<Mutex<LauncherRuntimeState>>,
    pub discord: Arc<DiscordManager>,
    /// Set while an update is being downloaded/applied; blocks launch and file operations.
    pub installing: Arc<AtomicBool>,
    /// Releases from the last `check_releases`; installs resolve assets from here only.
    pub releases: Mutex<Vec<ReleaseInfo>>,
}

impl AppState {
    /// Refuses file operations on the Larp install while the game runs or an update is applied.
    pub fn ensure_idle(&self) -> Result<()> {
        if self.installing.load(Ordering::SeqCst) {
            anyhow::bail!("Aguarde a atualização terminar antes desta operação.");
        }
        if lock(&self.runtime).running {
            anyhow::bail!("Feche o jogo antes desta operação.");
        }
        Ok(())
    }

    pub fn new(config: LauncherConfig) -> Self {
        let build_version = read_build_info(Path::new(config.larp_dir.trim())).version;
        let discord = Arc::new(DiscordManager::new(&config, build_version));
        Self {
            config: Mutex::new(config),
            runtime: Arc::new(Mutex::new(LauncherRuntimeState::default())),
            discord,
            installing: Arc::new(AtomicBool::new(false)),
            releases: Mutex::new(Vec::new()),
        }
    }
}

fn classify_log_level(line: &str) -> &'static str {
    let u = line.to_ascii_uppercase();
    if u.contains("ERROR")
        || u.contains("PANIC")
        || u.contains("EXCEPTION")
        || u.contains("DEVICE REMOVED")
    {
        "error"
    } else if u.contains("WARN") || u.contains("ADVISOR") || u.contains("MISSING") {
        "warn"
    } else {
        "info"
    }
}

static RE_PCT: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(\d{1,3}(?:\.\d+)?)\s*%").expect("valid regex"));
static RE_FRAC: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)\b(\d[\d,]*)\s*(?:/|of)\s*(\d[\d,]*)\s*(?:pipelines?|shaders?|programs?)?\b")
        .expect("valid regex")
});

fn parse_shader_progress(line: &str) -> (Option<f32>, bool) {
    let lower = line.to_ascii_lowercase();
    if lower.contains("every queued one is made") || lower.contains("title gets its input") {
        return (Some(100.0), true);
    }
    if lower.contains("pipeline") || lower.contains("shader") || lower.contains("warm") {
        if let Some(cap) = RE_PCT.captures(line) {
            if let Ok(v) = cap[1].parse::<f32>() {
                if (0.0..=100.0).contains(&v) {
                    return (Some(v), v >= 100.0);
                }
            }
        }
        if let Some(cap) = RE_FRAC.captures(line) {
            let num = |s: &str| s.replace(',', "").parse::<f32>().ok();
            if let (Some(cur), Some(tot)) = (num(&cap[1]), num(&cap[2])) {
                // Ignore small fractions (dates, "1/2", version-like values).
                if tot >= 100.0 && cur <= tot {
                    let pct = (cur / tot * 100.0).min(100.0);
                    return (Some(pct), cur >= tot);
                }
            }
        }
    }
    (None, false)
}

/// Environment variables and CLI arguments for one `larp.exe run`, built without side effects
/// so it can be unit-tested.
#[derive(Debug, Default)]
pub struct LaunchPlan {
    pub env: Vec<(OsString, OsString)>,
    pub args: Vec<OsString>,
}

impl LaunchPlan {
    fn env(&mut self, k: impl AsRef<OsStr>, v: impl AsRef<OsStr>) {
        self.env
            .push((k.as_ref().to_owned(), v.as_ref().to_owned()));
    }
    fn arg(&mut self, a: impl AsRef<OsStr>) {
        self.args.push(a.as_ref().to_owned());
    }
    #[cfg(test)]
    pub fn get(&self, k: &str) -> Option<String> {
        self.env
            .iter()
            .rev()
            .find(|(key, _)| key == k)
            .map(|(_, v)| v.to_string_lossy().into_owned())
    }
}

pub struct LaunchInputs<'a> {
    pub cfg: &'a LauncherConfig,
    pub larp_dir: &'a Path,
    pub game_dir: &'a Path,
    pub game_exe: &'a Path,
    pub cache_dir: &'a Path,
    pub data_dir: &'a Path,
    pub title_data_dir: &'a Path,
    pub native_antilag2: &'a str,
    pub is_amd_build: bool,
    pub preload_only: bool,
}

pub fn build_launch_plan(inp: &LaunchInputs<'_>) -> LaunchPlan {
    let cfg = inp.cfg;
    let larp_dir = inp.larp_dir;
    let game_dir = inp.game_dir;
    let game_exe = inp.game_exe;
    let cache_dir = inp.cache_dir;
    let data_dir = inp.data_dir;
    let title_data_dir = inp.title_data_dir;
    let preload_only = inp.preload_only;
    let mut plan = LaunchPlan::default();

    let bin_dir = larp_dir.join("bin");
    // Mandatory path variables
    plan.env("LARP_GAME_DIR", game_dir);
    plan.env("LARP_CACHE_DIR", cache_dir);
    plan.env("LARP_DATA_DIR", data_dir);
    let dlss_dir = bin_dir.join("dlss");
    if dlss_dir.is_dir() {
        plan.env("LARP_DLSS_PATH", &dlss_dir);
    }
    let fsr_dir = bin_dir.join("fsr");
    if fsr_dir.is_dir() {
        plan.env("LARP_FSR_PATH", &fsr_dir);
    }
    let shader_replace = bin_dir.join("shader-replace");
    if cfg.bisect_options.disable_shader_replace {
        plan.env("LARP_SHADER_REPLACE", "0");
    } else if shader_replace.is_dir() {
        plan.env("LARP_SHADER_REPLACE", &shader_replace);
    }
    let controls_ini = resolve_controls_ini_path(larp_dir, title_data_dir);
    if controls_ini.is_file() {
        plan.env("LARP_CONTROLS_INI", &controls_ini);
    }
    if !cfg.pipeline_cache_dir.trim().is_empty() {
        plan.env("LARP_PIPELINE_CACHE_DIR", cfg.pipeline_cache_dir.trim());
    }

    // Env-only options (do NOT override settings.ini / menu_style.ini unless env-only!)
    let env = &cfg.env_options;
    if env.skip_intro_bink {
        plan.env("LARP_SKIP_INTRO", "1");
    }
    if env.skip_bink != "0" && !env.skip_bink.is_empty() {
        plan.env("LARP_SKIP_BINK", &env.skip_bink);
    }
    if env.dark_title != "auto" && !env.dark_title.is_empty() {
        plan.env("LARP_DARK_TITLE", &env.dark_title);
    }
    if env.no_tearing {
        plan.env("LARP_NO_TEARING", "1");
    }
    if env.hdr {
        plan.env("LARP_HDR", "1");
        if let Some(nits) = env.hdr_max_nits {
            plan.env("LARP_HDR_MAX_NITS", nits.to_string());
        }
        if let Some(pw) = env.hdr_paper_white {
            plan.env("LARP_HDR_PAPER_WHITE", pw.to_string());
        }
    }
    if !env.fg_hudless {
        plan.env("LARP_FG_HUDLESS", "0");
    }
    if !env.fg_pace_made {
        plan.env("LARP_FG_PACE_MADE", "0");
    }
    if env.slfg_no_camera {
        plan.env("LARP_SLFG_NO_CAMERA", "1");
    }
    let dlss_preset = env.dlss_preset.trim();
    if !dlss_preset.is_empty() && !dlss_preset.eq_ignore_ascii_case("default") {
        plan.env("LARP_DLSS_PRESET", dlss_preset);
    }
    if !env.reflex_sleep {
        plan.env("LARP_REFLEX_SLEEP", "0");
    }
    if !env.mfg_unlocker_dll.trim().is_empty() {
        plan.env("LARP_MFG_UNLOCKER_DLL", env.mfg_unlocker_dll.trim());
    }
    if !env.streamline_dir.trim().is_empty() {
        plan.env("LARP_STREAMLINE_DIR", env.streamline_dir.trim());
    }
    if !env.dittosr_dir.trim().is_empty() {
        plan.env("LARP_DITTOSR_PATH", env.dittosr_dir.trim());
    }
    if env.dlss_log {
        plan.env("LARP_DLSS_LOG", "1");
    }

    // Input & DualSense env-only
    if env.mouse_camera == "stick" {
        plan.env("LARP_MOUSE_CAMERA", "stick");
    } else if cfg.input_preset == "kbm" {
        plan.env("LARP_MOUSE_CAMERA", "direct");
    }
    if !env.mouse_camera_sens.trim().is_empty() {
        plan.env("LARP_MOUSE_CAMERA_SENS", env.mouse_camera_sens.trim());
    }
    match env.map_mouse.as_str() {
        "0" => {
            plan.env("LARP_MAP_MOUSE", "0");
        }
        "wheel" => {
            plan.env("LARP_MAP_MOUSE", "wheel");
        }
        _ => {}
    }
    if env.map_wheel_invert {
        plan.env("LARP_MAP_WHEEL_INVERT", "1");
    }
    // DualSense named lightbar, haptics, gain, and trigger strength are kept in menu_style.ini
    // so F10 stays live-editable. Only custom #RRGGBB hex lightbar overrides use LARP_DS_LIGHTBAR.
    let lightbar_hex = env.ds_lightbar.trim();
    if lightbar_hex.starts_with('#') && lightbar_hex.len() == 7 {
        plan.env("LARP_DS_LIGHTBAR", lightbar_hex);
    }
    if env.ds_trigger_rumble == "wall" {
        plan.env("LARP_DS_TRIGGER_RUMBLE", "wall");
    }
    if matches!(env.ds_touchpad.as_str(), "0" | "map" | "split") {
        plan.env("LARP_DS_TOUCHPAD", &env.ds_touchpad);
    }
    if env.sdl_switch_pro_nintendo_layout {
        plan.env("SDL_GAMECONTROLLERCONFIG", SWITCH_PRO_SDL_MAPPING);
    }

    // Performance & Memory env-only
    if env.preload_threads != "auto" && !env.preload_threads.trim().is_empty() {
        plan.env("LARP_PRELOAD_THREADS", env.preload_threads.trim());
    }
    if env.pipeline_hold_priority == "normal" {
        plan.env("LARP_PIPELINE_HOLD_PRIORITY", "normal");
    }
    if !env.keep_drawn_pipelines {
        plan.env("LARP_KEEP_DRAWN_PIPELINES", "0");
    }
    if env.keep_world_load {
        plan.env("LARP_KEEP_WORLD_LOAD", "1");
    }
    if env.quad_prewarm {
        plan.env("LARP_QUAD_PREWARM", "1");
    }
    if matches!(env.warm_manifest.as_str(), "0" | "verify") {
        plan.env("LARP_WARM_MANIFEST", &env.warm_manifest);
    }
    if let Some(ms) = env.pipeline_wait_ms.filter(|&v| v > 0) {
        plan.env("LARP_PIPELINE_WAIT_MS", ms.to_string());
    }
    if let Some(mb) = env.kept_mips_mb {
        plan.env("LARP_KEPT_MIPS_MB", mb.to_string());
    }
    if env.descriptor_stripes == "1" || env.descriptor_stripes == "2" {
        plan.env("LARP_DESCRIPTOR_STRIPES", &env.descriptor_stripes);
    }
    if env.inline_small_copies {
        plan.env("LARP_INLINE_SMALL_COPIES", "1");
    }
    if matches!(env.nvidia_shadow_replace.as_str(), "o3" | "od" | "0") {
        plan.env("LARP_NVIDIA_SHADOW_REPLACE", &env.nvidia_shadow_replace);
    }
    let host_float = env.host_float.trim();
    if !host_float.is_empty() && host_float != "0" && !host_float.eq_ignore_ascii_case("off") {
        plan.env("LARP_HOST_FLOAT", host_float);
    }
    if env.audio_lock {
        plan.env("LARP_AUDIO_LOCK", "1");
    }
    if !env.dsp_reverb {
        plan.env("LARP_DSP_REVERB", "0");
    }
    if env.texture_at_cache {
        plan.env("LARP_TEXTURE_AT_CACHE", "1");
    }
    if env.copy_memo {
        plan.env("LARP_COPY_MEMO", "1");
    }
    if let Some(w) = env.dstorage_workers.filter(|&v| v > 0) {
        plan.env("LARP_DSTORAGE_WORKERS", w.to_string());
    }
    if let Some(mb) = env.dstorage_staging_mb.filter(|&v| v >= 16) {
        plan.env("LARP_DSTORAGE_STAGING_MB", mb.to_string());
    }
    if let Some(mb) = env.host_ram_floor_mb {
        plan.env("LARP_HOST_RAM_FLOOR_MB", mb.to_string());
    }
    if let Some(n) = env.ownerless_views {
        plan.env("LARP_OWNERLESS_VIEWS", n.to_string());
    }
    if env.quad_variant_wait {
        plan.env("LARP_QUAD_VARIANT_WAIT", "1");
    }

    // Mods & Trainer
    if env.trainer {
        plan.env("LARP_TRAINER", "1");
    }
    if env.no_mods {
        plan.env("LARP_NO_MODS", "1");
    }
    if !env.host_name.trim().is_empty() {
        plan.env("LARP_HOST_NAME", env.host_name.trim());
    }
    if !env.log_filter.trim().is_empty() {
        plan.env("LARP_LOG", env.log_filter.trim());
    }
    // Advisor toggle lives in menu_style.ini (`advisor = 0`) so F10 stays unlocked.

    // AMD-specific options
    // These switches exist only in the AMD build of larp.exe (absent from the NVIDIA v1.3.0 binary).
    if inp.is_amd_build {
        let amd = &cfg.amd_options;
        // Anti-Lag 2 is live-editable via settings.ini (`antilag2`) in v1.2.4-amd; only fall back
        // to LARP_ANTILAG2=1 if an older config had the legacy boolean without a settings.ini value.
        if amd.antilag2 && inp.native_antilag2 == "default" {
            plan.env("LARP_ANTILAG2", "1");
        }
        let fg_ver = amd.fsr_fg_version.trim();
        if !fg_ver.is_empty() && !fg_ver.eq_ignore_ascii_case("default") {
            plan.env("LARP_FSR_FG_VERSION", fg_ver);
        }
        if matches!(amd.cores.as_str(), "ccd" | "title" | "free") {
            plan.env("LARP_CORES", &amd.cores);
        }
        if amd.no_live_quads != "auto" && !amd.no_live_quads.trim().is_empty() {
            plan.env("LARP_NO_LIVE_QUADS", amd.no_live_quads.trim());
        }
        if amd.heap_first_lane == "0" || amd.heap_first_lane == "1" {
            plan.env("LARP_HEAP_FIRST_LANE", &amd.heap_first_lane);
        }
        if !amd.compiler_guard {
            plan.env("LARP_COMPILER_GUARD", "0");
        }
        if !amd.warm_bad {
            plan.env("LARP_WARM_BAD", "0");
        }
        if !amd.coherent_views {
            plan.env("LARP_COHERENT_VIEWS", "0");
        }
        if amd.loop_exit == "0" || amd.loop_exit == "1" {
            plan.env("LARP_LOOP_EXIT", &amd.loop_exit);
        }
        if amd.join_edges == "0" || amd.join_edges == "1" {
            plan.env("LARP_JOIN_EDGES", &amd.join_edges);
        }
        if amd.even_pacing {
            plan.env("LARP_EVEN_PACING", "1");
        }
        if amd.defer_discards {
            plan.env("LARP_DEFER_DISCARDS", "1");
        }
        if amd.amd_glass_prepass {
            plan.env("LARP_AMD_GLASS_PREPASS", "1");
        }
        if amd.pack_copies == "0" || amd.pack_copies == "1" {
            plan.env("LARP_PACK_COPIES", &amd.pack_copies);
        }
        if !amd.owned_slab {
            plan.env("LARP_OWNED_SLAB", "0");
        }
        if amd.fsr_auto_exposure == "0" {
            plan.env("LARP_FSR_AUTO_EXPOSURE", "0");
        }
        if !amd.fsr_pre_exposure.trim().is_empty() {
            plan.env("LARP_FSR_PRE_EXPOSURE", amd.fsr_pre_exposure.trim());
        }
    }

    // Bisect / Diagnostics options
    let b = &cfg.bisect_options;
    if b.d3d12_dred {
        plan.env("LARP_D3D12_DRED", "1");
    }
    if b.d3d12_debug {
        plan.env("LARP_D3D12_DEBUG", "1");
    }
    if b.disable_agility {
        plan.env("LARP_AGILITY", "0");
    }
    if b.disable_byte_views {
        plan.env("LARP_BYTE_VIEWS", "0");
    }
    if b.disable_pipeline_blobs {
        plan.env("LARP_PIPELINE_BLOBS", "0");
    }
    if b.disable_skip_untouched_lists {
        plan.env("LARP_OPT_SKIP_UNTOUCHED_LISTS", "0");
    }
    if b.stacks_at_kill {
        plan.env("LARP_STACKS_AT_KILL", "1");
    }
    if b.disable_watchdog {
        plan.env("LARP_TITLE_WATCHDOG", "0");
    }
    if b.allow_no_rt {
        plan.env("LARP_ALLOW_NO_RT", "1");
    }
    if !b.leave_out_hashes.trim().is_empty() {
        plan.env("LARP_LEAVE_OUT", b.leave_out_hashes.trim());
    }

    // Preload shaders mode (`LARP_PRELOAD=1`)
    if preload_only {
        plan.env("LARP_PRELOAD", "1");
    }

    // User custom env vars
    for (k, v) in &cfg.custom_env {
        if !k.trim().is_empty() {
            plan.env(k.trim(), v.trim());
        }
    }

    // CLI arguments
    plan.arg("run");
    plan.arg(game_exe);
    plan.arg("--execute");
    if env.lock_console_cli {
        plan.arg("--console");
        plan.arg(if cfg.console_profile == "series-s" {
            "series-s"
        } else {
            "series-x"
        });
    }
    if let Some(sb) = env.stream_budget_mb.filter(|&v| v > 0) {
        plan.arg("--stream-budget");
        plan.arg(sb.to_string());
    }
    if let Some(cb) = env.card_budget_mb.filter(|&v| v > 0) {
        plan.arg("--card-budget");
        plan.arg(cb.to_string());
    }
    if b.unimplemented_zero {
        plan.arg("--unimplemented");
        plan.arg("zero");
    }
    if cfg.skip_intro_arg {
        plan.arg("--");
        plan.arg("-skipToIIS");
    }

    plan
}

/// Launches `larp.exe` using the **Hybrid Smart** strategy:
/// - Keeps F10 settings editable by syncing native INI files (`settings.ini`, `menu_style.ini`)
/// - Only sets `LARP_*` env vars for paths, env-only switches, AMD/Bisect flags, and explicit overrides
pub fn launch_larp(app: &AppHandle, state: &AppState, preload_only: bool) -> Result<ProcessStatus> {
    if state.installing.load(Ordering::SeqCst) {
        anyhow::bail!("Aguarde a atualização terminar antes de iniciar o jogo.");
    }
    {
        let rt = lock(&state.runtime);
        if rt.running {
            anyhow::bail!("larp.exe já está em execução (PID {:?}).", rt.pid);
        }
    }

    let mut cfg = lock(&state.config).clone();
    let larp_dir = PathBuf::from(cfg.larp_dir.trim());
    let game_dir = PathBuf::from(cfg.game_dir.trim());
    let larp_exe = larp_dir.join("bin").join("larp.exe");
    let game_exe = game_dir.join("game_scarlett_master.exe");

    if !larp_exe.is_file() {
        anyhow::bail!("larp.exe não encontrado em {}", larp_exe.display());
    }
    if !game_exe.is_file() {
        anyhow::bail!(
            "game_scarlett_master.exe não encontrado em {}",
            game_exe.display()
        );
    }

    let cache_dir = resolve_cache_dir(&cfg);
    let data_dir = resolve_data_dir(&cfg);
    let title_data_dir = resolve_title_data_dir(&cfg);
    let logs_dir = larp_dir.join("logs");
    let mods_dir = larp_dir.join("mods");

    fs::create_dir_all(&cache_dir)?;
    fs::create_dir_all(&data_dir)?;
    fs::create_dir_all(&title_data_dir)?;
    fs::create_dir_all(&logs_dir)?;
    let _ = fs::create_dir_all(&mods_dir);

    // Hybrid sync: apply input preset into menu_style.ini (so F10 remains live-editable!)
    let mut native = read_native_settings(&title_data_dir);
    match cfg.input_preset.as_str() {
        "kbm" => {
            native.menu_controls = "mnk".into();
            native.menu_prompts = "keys".into();
        }
        "xbox" => {
            native.menu_controls = "pad".into();
            native.menu_prompts = "xbox".into();
        }
        "playstation" => {
            native.menu_controls = "pad".into();
            native.menu_prompts = "playstation".into();
            native.menu_ds_triggers = "1".into();
        }
        _ => {} // "auto" leaves user's F10 settings untouched
    }
    if !cfg.pipeline_cache_dir.trim().is_empty() {
        native.pipeline_cache_dir = cfg.pipeline_cache_dir.trim().to_owned();
    }
    let _ = write_native_settings(&title_data_dir, &native);
    let is_amd_build = read_build_info(&larp_dir).channel == "amd";
    let _ = sync_options_ini(
        &larp_dir,
        &native.frame_rate,
        cfg.env_options.stream_budget_mb,
        Some(&cfg.amd_options.fsr_fg_version),
        is_amd_build,
    );

    let plan = build_launch_plan(&LaunchInputs {
        cfg: &cfg,
        larp_dir: &larp_dir,
        game_dir: &game_dir,
        game_exe: &game_exe,
        cache_dir: &cache_dir,
        data_dir: &data_dir,
        title_data_dir: &title_data_dir,
        native_antilag2: &native.antilag2,
        is_amd_build,
        preload_only,
    });

    // Build clean command (strip any stale inherited LARP_* variables just like launch.ps1)
    let mut cmd = Command::new(&larp_exe);
    cmd.current_dir(&larp_dir);
    cmd.env_clear();
    for (k, v) in std::env::vars_os() {
        let key_str = k.to_string_lossy();
        if !key_str.to_ascii_uppercase().starts_with("LARP_") {
            cmd.env(k, v);
        }
    }
    for (k, v) in &plan.env {
        cmd.env(k, v);
    }
    cmd.args(&plan.args);

    // Like launch.ps1: stdout/stderr go straight to logs\play.log. The game never writes into a
    // pipe owned by the launcher, so closing the launcher cannot break the game's output.
    let log_path = logs_dir.join("play.log");
    let log_file =
        File::create(&log_path).with_context(|| format!("criando {}", log_path.display()))?;
    let log_err = log_file.try_clone()?;
    cmd.stdin(Stdio::null()).stdout(log_file).stderr(log_err);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let mut child = cmd
        .spawn()
        .with_context(|| format!("falha ao iniciar {}", larp_exe.display()))?;
    let pid = child.id();

    let started_at = Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
    let mode = if preload_only {
        "preloading".to_owned()
    } else {
        "playing".to_owned()
    };

    // Update config launch counter
    {
        let mut live = lock(&state.config);
        live.total_launches = live.total_launches.saturating_add(1);
        live.last_played_at = Some(started_at.clone());
        cfg.total_launches = live.total_launches;
        cfg.last_played_at = live.last_played_at.clone();
        let _ = save_config(&live);
    }

    let status_snapshot = {
        let mut rt = lock(&state.runtime);
        rt.running = true;
        rt.pid = Some(pid);
        rt.mode = mode;
        rt.started_at = Some(started_at);
        rt.shader_percent = Some(0.0);
        rt.shader_done = false;
        rt.status_line = format!("PID {pid} iniciado ({})", cfg.console_profile);
        rt.last_exit_code = None;
        rt.log_path = log_path.display().to_string();
        rt.log_lines.clear();
        rt.last_crash = None;
        rt.stop_requested = false;
        rt.snapshot()
    };
    let _ = app.emit("larp-process-status", &status_snapshot);
    state.discord.update_from_process(&status_snapshot, true);

    let exited = Arc::new(AtomicBool::new(false));
    spawn_log_tail(
        log_path.clone(),
        Arc::clone(&exited),
        Arc::clone(&state.runtime),
        app.clone(),
        Arc::clone(&state.discord),
    );

    // Waiter thread: monitors exit code and triggers crash diagnosis
    let runtime_arc = Arc::clone(&state.runtime);
    let discord_arc = Arc::clone(&state.discord);
    let app_clone = app.clone();
    let title_data_clone = title_data_dir.clone();
    let log_path_clone = log_path.clone();
    let cfg_for_zip = cfg.clone();
    std::thread::spawn(move || {
        let exit_code = match child.wait() {
            Ok(status) => status.code().unwrap_or(-1),
            Err(_) => -1,
        };
        exited.store(true, Ordering::SeqCst);
        let stop_requested = lock(&runtime_arc).stop_requested;
        let diagnosis = if stop_requested {
            None
        } else {
            diagnose_exit(
                exit_code,
                &title_data_clone,
                &log_path_clone,
                &cfg_for_zip.ui_language,
            )
        };

        let snap = {
            let mut rt = lock(&runtime_arc);
            rt.running = false;
            rt.pid = None;
            rt.mode = "idle".into();
            rt.last_exit_code = Some(exit_code);
            rt.status_line = if stop_requested {
                "Sessão encerrada pelo launcher".into()
            } else if exit_code == 0 {
                "Sessão encerrada normalmente (exit 0)".into()
            } else {
                format!("Encerrado com código {exit_code}")
            };
            rt.last_crash = diagnosis.clone();
            rt.snapshot()
        };
        let _ = app_clone.emit("larp-process-status", &snap);
        discord_arc.update_from_process(&snap, true);
        if let Some(diag) = diagnosis {
            let _ = app_clone.emit("larp-crash-diagnosis", &diag);
            // v1.3.0 `.bat` launchers make the log zip after a crash; do the same.
            if cfg_for_zip.auto_zip_logs_on_crash {
                let payload = match run_zip_logs(&cfg_for_zip) {
                    Ok(path) => ZipLogsEvent {
                        path: Some(path),
                        error: None,
                    },
                    Err(e) => ZipLogsEvent {
                        path: None,
                        error: Some(format!("{e:#}")),
                    },
                };
                let _ = app_clone.emit("larp-zip-logs", &payload);
            }
        }
    });

    Ok(status_snapshot)
}

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct ZipLogsEvent {
    path: Option<String>,
    error: Option<String>,
}

/// Follows `logs\play.log` while larp.exe runs: feeds the in-memory buffer, the UI
/// log view, shader progress and Discord presence. Stops after the final drain.
fn spawn_log_tail(
    log_path: PathBuf,
    exited: Arc<AtomicBool>,
    runtime: Arc<Mutex<LauncherRuntimeState>>,
    app_handle: AppHandle,
    discord: Arc<DiscordManager>,
) {
    std::thread::spawn(move || {
        let Ok(file) = File::open(&log_path) else {
            return;
        };
        let mut reader = BufReader::new(file);
        let mut pending: Vec<u8> = Vec::new();
        loop {
            let done_after_this = exited.load(Ordering::SeqCst);
            let mut got_any = false;
            loop {
                let mut chunk = Vec::new();
                match reader.read_until(b'\n', &mut chunk) {
                    Ok(0) => break,
                    Ok(_) => {
                        got_any = true;
                        pending.extend_from_slice(&chunk);
                        if pending.last() == Some(&b'\n') {
                            let line = String::from_utf8_lossy(&pending)
                                .trim_end_matches(['\r', '\n'])
                                .to_owned();
                            pending.clear();
                            handle_log_line(line, &runtime, &app_handle, &discord);
                        }
                    }
                    Err(_) => break,
                }
            }
            if done_after_this {
                if !pending.is_empty() {
                    let line = String::from_utf8_lossy(&pending).trim_end().to_owned();
                    handle_log_line(line, &runtime, &app_handle, &discord);
                }
                return;
            }
            if !got_any {
                std::thread::sleep(Duration::from_millis(150));
            }
        }
    });
}

fn handle_log_line(
    line: String,
    runtime: &Arc<Mutex<LauncherRuntimeState>>,
    app_handle: &AppHandle,
    discord: &Arc<DiscordManager>,
) {
    let level = classify_log_level(&line).to_owned();
    let ts = Local::now().format("%H:%M:%S").to_string();
    let (pct, done) = parse_shader_progress(&line);
    let ev = LogLineEvent {
        line,
        level,
        timestamp: ts,
    };
    let mut status_to_emit = None;
    {
        let mut rt = lock(runtime);
        if rt.log_lines.len() >= MAX_LOG_BUFFER {
            rt.log_lines.pop_front();
        }
        rt.log_lines.push_back(ev.clone());
        if pct.is_some() || done {
            if let Some(p) = pct {
                // Never move the bar backwards on an unrelated "x/y" line.
                if p >= rt.shader_percent.unwrap_or(0.0) {
                    rt.shader_percent = Some(p);
                }
            }
            if done {
                rt.shader_done = true;
                rt.shader_percent = Some(100.0);
                rt.status_line = "Shaders prontos — entrada liberada".into();
            }
            status_to_emit = Some(rt.snapshot());
        }
    }
    let _ = app_handle.emit("larp-log-line", &ev);
    if let Some(st) = status_to_emit {
        let _ = app_handle.emit("larp-process-status", &st);
        discord.update_from_process(&st, st.shader_done);
    }
}

/// Stops the active `larp.exe`: first a normal close request (`taskkill` without `/F`,
/// which lets the game shut down), then a forced tree kill after a grace period.
/// Blocking: call it from a worker thread.
pub fn stop_larp(runtime: &Arc<Mutex<LauncherRuntimeState>>) -> Result<()> {
    let pid = {
        let mut rt = lock(runtime);
        if rt.pid.is_some() {
            rt.stop_requested = true;
        }
        rt.pid
    };
    let Some(pid) = pid else {
        return Ok(());
    };
    let run_taskkill = |force: bool| {
        let mut cmd = Command::new("taskkill");
        cmd.args(["/PID", &pid.to_string(), "/T"]);
        if force {
            cmd.arg("/F");
        }
        #[cfg(windows)]
        cmd.creation_flags(CREATE_NO_WINDOW);
        let _ = cmd.status();
    };
    run_taskkill(false);
    for _ in 0..40 {
        std::thread::sleep(Duration::from_millis(200));
        if !lock(runtime).running {
            return Ok(());
        }
    }
    run_taskkill(true);
    Ok(())
}

/// Runs `larp.exe zip-logs` and returns the generated zip path.
pub fn run_zip_logs(cfg: &LauncherConfig) -> Result<String> {
    let larp_dir = Path::new(cfg.larp_dir.trim());
    let exe = larp_dir.join("bin").join("larp.exe");
    if !exe.is_file() {
        anyhow::bail!("larp.exe não encontrado em {}", exe.display());
    }
    let mut cmd = Command::new(&exe);
    cmd.arg("zip-logs");
    cmd.current_dir(larp_dir);
    cmd.env("LARP_DATA_DIR", resolve_data_dir(cfg));
    cmd.env("LARP_CACHE_DIR", resolve_cache_dir(cfg));
    if !cfg.pipeline_cache_dir.trim().is_empty() {
        cmd.env("LARP_PIPELINE_CACHE_DIR", cfg.pipeline_cache_dir.trim());
    }
    let title_data_dir = resolve_title_data_dir(cfg);
    let controls_ini = resolve_controls_ini_path(larp_dir, &title_data_dir);
    if controls_ini.is_file() {
        cmd.env("LARP_CONTROLS_INI", &controls_ini);
    }
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let out = cmd.output().context("executando larp.exe zip-logs")?;
    let text = format!(
        "{}\n{}",
        String::from_utf8_lossy(&out.stdout),
        String::from_utf8_lossy(&out.stderr)
    );
    if !out.status.success() {
        anyhow::bail!("zip-logs falhou: {text}");
    }
    // Extract path to `larp-logs-<timestamp>[-<suffix>].zip`
    let re = Regex::new(r"([A-Za-z]:\\[^\r\n]+larp-logs-\d+(?:-\d+)?\.zip)").ok();
    if let Some(path) = re
        .and_then(|r| r.captures(&text))
        .map(|c| c[1].trim().to_owned())
    {
        return Ok(path);
    }
    // Fallback: latest zip in Larp\logs
    let logs = larp_dir.join("logs");
    if let Ok(rd) = fs::read_dir(&logs) {
        let mut zips: Vec<PathBuf> = rd
            .flatten()
            .map(|e| e.path())
            .filter(|p| {
                p.file_name()
                    .and_then(|n| n.to_str())
                    .is_some_and(|n| n.starts_with("larp-logs-") && n.ends_with(".zip"))
            })
            .collect();
        zips.sort();
        if let Some(last) = zips.pop() {
            return Ok(last.display().to_string());
        }
    }
    Ok(text.trim().to_owned())
}

/// Runs `larp.exe nv-profile --mb <1024|2048>` (or `--remove`) with UAC elevation.
pub fn apply_nv_profile_elevated(larp_dir: &Path, mb: Option<u32>, remove: bool) -> Result<()> {
    let exe = larp_dir.join("bin").join("larp.exe");
    if !exe.is_file() {
        anyhow::bail!("larp.exe não encontrado em {}", exe.display());
    }
    let args = if remove {
        "'nv-profile','--remove'".to_owned()
    } else {
        let val = match mb {
            Some(1024) => 1024,
            _ => 2048,
        };
        format!("'nv-profile','--mb','{val}'")
    };
    let ps = format!(
        "$p = Start-Process -FilePath {} -ArgumentList @({}) -Verb RunAs -PassThru -Wait; exit $p.ExitCode",
        ps_quote(&exe.display().to_string()),
        args
    );
    let mut cmd = Command::new("powershell.exe");
    cmd.args([
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-EncodedCommand",
        &ps_encode(&ps),
    ]);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    let status = cmd
        .status()
        .context("solicitando elevação UAC para nv-profile")?;
    if !status.success() {
        anyhow::bail!(
            "Operação nv-profile cancelada ou falhou (código {:?})",
            status.code()
        );
    }
    Ok(())
}

/// Opens a folder, or selects a file, in Windows Explorer. Files are never opened
/// directly (that would run executables), only highlighted with `/select`.
pub fn open_in_explorer(path: &Path, _select_file: bool) -> Result<()> {
    let mut cmd = Command::new("explorer.exe");
    if path.is_dir() {
        cmd.arg(path);
    } else if path.is_file() {
        #[cfg(windows)]
        cmd.raw_arg(format!("/select,\"{}\"", path.display()));
        #[cfg(not(windows))]
        cmd.arg(path);
    } else if let Some(parent) = path.parent().filter(|p| p.is_dir()) {
        cmd.arg(parent);
    } else {
        anyhow::bail!("Caminho não encontrado: {}", path.display());
    }
    cmd.spawn().context("abrindo Explorer")?;
    Ok(())
}

/// Opens Windows Settings -> Graphics Settings (`ms-settings:display-advancedgraphics`).
pub fn open_windows_graphics_settings() -> Result<()> {
    shell_open("ms-settings:display-advancedgraphics")
        .context("abrindo configurações gráficas do Windows")
}

/// Opens an external `https://` URL in the default browser. The URL is parsed and
/// re-serialized and handed to the shell without `cmd.exe`, so `&`, `|` or quotes
/// cannot inject commands.
pub fn open_url(url: &str) -> Result<()> {
    let parsed = reqwest::Url::parse(url.trim()).context("URL inválida")?;
    if parsed.scheme() != "https" {
        anyhow::bail!("Apenas links https:// podem ser abertos.");
    }
    shell_open(parsed.as_str()).context("abrindo navegador")
}

fn shell_open(target: &str) -> Result<()> {
    let mut cmd = Command::new("rundll32.exe");
    cmd.args(["url.dll,FileProtocolHandler", target]);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd.spawn()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn plan_for(cfg: &LauncherConfig, is_amd_build: bool) -> LaunchPlan {
        let base = std::env::temp_dir().join("larp-plan-test");
        let game = base.join("game");
        build_launch_plan(&LaunchInputs {
            cfg,
            larp_dir: &base,
            game_dir: &game,
            game_exe: &game.join("game_scarlett_master.exe"),
            cache_dir: &base.join("cache"),
            data_dir: &base.join("data"),
            title_data_dir: &base.join("data").join("7952987A"),
            native_antilag2: "default",
            is_amd_build,
            preload_only: false,
        })
    }

    #[test]
    fn amd_only_switches_are_not_sent_to_nvidia_builds() {
        let mut cfg = LauncherConfig::default();
        cfg.amd_options.pack_copies = "0".into();
        cfg.amd_options.owned_slab = false;
        let nv = plan_for(&cfg, false);
        assert_eq!(nv.get("LARP_PACK_COPIES"), None);
        assert_eq!(nv.get("LARP_OWNED_SLAB"), None);
        let amd = plan_for(&cfg, true);
        assert_eq!(amd.get("LARP_PACK_COPIES").as_deref(), Some("0"));
        assert_eq!(amd.get("LARP_OWNED_SLAB").as_deref(), Some("0"));
    }

    #[test]
    fn plan_has_mandatory_paths_and_run_args() {
        let cfg = LauncherConfig::default();
        let plan = plan_for(&cfg, false);
        assert!(plan.get("LARP_GAME_DIR").is_some());
        assert!(plan.get("LARP_CACHE_DIR").is_some());
        assert!(plan.get("LARP_DATA_DIR").is_some());
        assert_eq!(plan.args[0], OsString::from("run"));
        assert!(plan.args.iter().any(|a| a == "--execute"));
        assert_eq!(plan.get("LARP_PRELOAD"), None);
    }

    #[test]
    fn shader_progress_parser_ignores_noise() {
        assert_eq!(
            parse_shader_progress("pipelines: 45% ready"),
            (Some(45.0), false)
        );
        assert_eq!(
            parse_shader_progress("pipelines: every queued one is made, the title gets its input"),
            (Some(100.0), true)
        );
        let (p, done) = parse_shader_progress("pipelines: 52,000 of 104,000 made");
        assert_eq!(p, Some(50.0));
        assert!(!done);
        // Small fractions (dates, ratios) are not progress.
        assert_eq!(
            parse_shader_progress("shader 1/2 lanes on 2026/12"),
            (None, false)
        );
        assert_eq!(parse_shader_progress("audio buffer 10/20"), (None, false));
    }
}
