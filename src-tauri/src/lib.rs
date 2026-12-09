// Struct-literal-with-default style is a readability choice here, not a defect.
#![allow(clippy::field_reassign_with_default)]

mod cache;
mod config;
mod crash;
mod discord;
mod hardware;
mod health;
mod ini;
mod launcher;
mod models;
mod mods;
mod saves;
mod updater;
mod util;

use std::path::{Path, PathBuf};
use std::sync::atomic::Ordering;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::util::lock;

use crate::config::{load_config, read_build_info, resolve_title_data_dir, save_config};
use crate::hardware::collect_hardware_info;
use crate::health::evaluate_health;
use crate::ini::{
    classic_pc_bindings, export_f10_bundle, import_f10_bundle, read_controls_ini,
    read_native_settings, sync_options_ini, write_controls_ini, write_native_settings,
};
use crate::launcher::{
    apply_nv_profile_elevated, launch_larp, open_in_explorer, open_url,
    open_windows_graphics_settings, run_zip_logs, stop_larp, AppState,
};
use crate::models::{
    BuildInfo, CacheOverview, ControlsConfig, CrashDiagnosis, DiscordRpcStatus, HardwareInfo,
    HealthReport, LauncherConfig, LogLineEvent, ModsOverview, NativeLarpSettings, ProcessStatus,
    ReleaseInfo, SaveBackupItem, SavesOverview,
};

fn err_str(e: anyhow::Error) -> String {
    format!("{e:#}")
}

#[tauri::command]
fn get_config(state: State<'_, AppState>) -> LauncherConfig {
    lock(&state.config).clone()
}

#[tauri::command]
fn update_config(
    state: State<'_, AppState>,
    config: LauncherConfig,
) -> Result<LauncherConfig, String> {
    let mut config = config;
    {
        // Runtime-owned fields are written by the backend at launch; a stale UI copy must not
        // roll them back.
        let live = lock(&state.config);
        config.total_launches = config.total_launches.max(live.total_launches);
        if live.last_played_at.is_some() {
            config.last_played_at = live.last_played_at.clone();
        }
        if live.last_exit_code.is_some() {
            config.last_exit_code = live.last_exit_code;
        }
    }
    save_config(&config).map_err(err_str)?;
    *lock(&state.config) = config.clone();
    let build_version = read_build_info(Path::new(config.larp_dir.trim())).version;
    state.discord.update_from_config(&config, build_version);
    Ok(config)
}

#[tauri::command]
fn get_discord_status(state: State<'_, AppState>) -> DiscordRpcStatus {
    state.discord.status()
}

#[tauri::command]
fn reconnect_discord(state: State<'_, AppState>) -> DiscordRpcStatus {
    state.discord.reconnect()
}

#[tauri::command]
fn get_build_info(state: State<'_, AppState>) -> BuildInfo {
    let cfg = lock(&state.config).clone();
    read_build_info(Path::new(cfg.larp_dir.trim()))
}

#[tauri::command]
async fn get_hardware_and_health(
    state: State<'_, AppState>,
) -> Result<(HardwareInfo, HealthReport), String> {
    let cfg = lock(&state.config).clone();
    let larp_dir = PathBuf::from(cfg.larp_dir.trim());
    let pipelines_dir = cache::resolve_pipelines_dir(&cfg);
    tokio::task::spawn_blocking(move || {
        let hw = collect_hardware_info(&larp_dir, &pipelines_dir);
        let report = evaluate_health(&cfg, &hw);
        (hw, report)
    })
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
fn get_native_settings(state: State<'_, AppState>) -> NativeLarpSettings {
    let cfg = lock(&state.config).clone();
    read_native_settings(&resolve_title_data_dir(&cfg))
}

#[tauri::command]
fn save_native_settings(
    state: State<'_, AppState>,
    settings: NativeLarpSettings,
) -> Result<(), String> {
    let cfg = lock(&state.config).clone();
    write_native_settings(&resolve_title_data_dir(&cfg), &settings).map_err(err_str)?;
    if !cfg.larp_dir.trim().is_empty() {
        let larp_dir = Path::new(cfg.larp_dir.trim());
        let is_amd_build = read_build_info(larp_dir).channel == "amd";
        let _ = sync_options_ini(
            larp_dir,
            &settings.frame_rate,
            cfg.env_options.stream_budget_mb,
            Some(&cfg.amd_options.fsr_fg_version),
            is_amd_build,
        );
    }
    Ok(())
}

#[tauri::command]
fn get_controls(state: State<'_, AppState>) -> ControlsConfig {
    let cfg = lock(&state.config).clone();
    read_controls_ini(
        Path::new(cfg.larp_dir.trim()),
        &resolve_title_data_dir(&cfg),
    )
}

#[tauri::command]
fn save_controls(
    state: State<'_, AppState>,
    controls: ControlsConfig,
) -> Result<ControlsConfig, String> {
    let cfg = lock(&state.config).clone();
    let larp_dir = Path::new(cfg.larp_dir.trim());
    let title_dir = resolve_title_data_dir(&cfg);
    write_controls_ini(larp_dir, &title_dir, &controls).map_err(err_str)?;
    Ok(read_controls_ini(larp_dir, &title_dir))
}

#[tauri::command]
fn get_controls_preset(preset: String) -> ControlsConfig {
    let mut cfg = ControlsConfig::default();
    if preset.eq_ignore_ascii_case("classic") {
        cfg.profile = "classic".into();
        cfg.keyboard_driving = true;
        cfg.bindings = classic_pc_bindings();
    } else {
        cfg.profile = "modern".into();
        cfg.keyboard_driving = false;
    }
    cfg
}

#[tauri::command]
fn export_settings_file(state: State<'_, AppState>, dest_path: String) -> Result<(), String> {
    let cfg = lock(&state.config).clone();
    let title_dir = resolve_title_data_dir(&cfg);
    let native = read_native_settings(&title_dir);
    let controls = read_controls_ini(Path::new(cfg.larp_dir.trim()), &title_dir);
    export_f10_bundle(Path::new(&dest_path), &native, &controls).map_err(err_str)
}

#[tauri::command]
fn import_settings_file(
    state: State<'_, AppState>,
    src_path: String,
) -> Result<(NativeLarpSettings, ControlsConfig, usize), String> {
    let cfg = lock(&state.config).clone();
    import_f10_bundle(
        Path::new(&src_path),
        &resolve_title_data_dir(&cfg),
        Path::new(cfg.larp_dir.trim()),
    )
    .map_err(err_str)
}

#[tauri::command]
fn start_game(
    app: AppHandle,
    state: State<'_, AppState>,
    preload_only: bool,
) -> Result<ProcessStatus, String> {
    launch_larp(&app, &state, preload_only).map_err(err_str)
}

#[tauri::command]
async fn stop_game(state: State<'_, AppState>) -> Result<(), String> {
    let runtime = std::sync::Arc::clone(&state.runtime);
    tokio::task::spawn_blocking(move || stop_larp(&runtime).map_err(err_str))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
fn get_process_status(state: State<'_, AppState>) -> ProcessStatus {
    lock(&state.runtime).snapshot()
}

#[tauri::command]
fn get_log_buffer(state: State<'_, AppState>) -> Vec<LogLineEvent> {
    lock(&state.runtime).log_lines.iter().cloned().collect()
}

#[tauri::command]
fn read_disk_play_log(state: State<'_, AppState>, max_lines: Option<usize>) -> Vec<String> {
    let cfg = lock(&state.config).clone();
    let path = Path::new(cfg.larp_dir.trim()).join("logs").join("play.log");
    let Ok(bytes) = std::fs::read(&path) else {
        return Vec::new();
    };
    let text = ini::decode_text(&bytes);
    let lines: Vec<String> = text.lines().map(str::to_owned).collect();
    let limit = max_lines.unwrap_or(500);
    if lines.len() > limit {
        lines[lines.len() - limit..].to_vec()
    } else {
        lines
    }
}

#[tauri::command]
fn get_last_crash(state: State<'_, AppState>) -> Option<CrashDiagnosis> {
    lock(&state.runtime).last_crash.clone()
}

#[tauri::command]
async fn create_zip_logs(state: State<'_, AppState>) -> Result<String, String> {
    let cfg = lock(&state.config).clone();
    tokio::task::spawn_blocking(move || run_zip_logs(&cfg).map_err(err_str))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn apply_nv_profile(
    state: State<'_, AppState>,
    mb: Option<u32>,
    remove: bool,
) -> Result<(), String> {
    let larp_dir = PathBuf::from(lock(&state.config).larp_dir.trim());
    tokio::task::spawn_blocking(move || {
        apply_nv_profile_elevated(&larp_dir, mb, remove).map_err(err_str)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn get_mods_overview(state: State<'_, AppState>) -> ModsOverview {
    let cfg = lock(&state.config).clone();
    mods::scan_mods_and_runtimes(Path::new(cfg.larp_dir.trim()))
}

#[tauri::command]
fn toggle_mod_enabled(
    state: State<'_, AppState>,
    path: String,
    enabled: bool,
) -> Result<(), String> {
    state.ensure_idle().map_err(err_str)?;
    let cfg = lock(&state.config).clone();
    mods::toggle_mod(Path::new(cfg.larp_dir.trim()), &path, enabled).map_err(err_str)
}

#[tauri::command]
fn install_mod_file(state: State<'_, AppState>, source_file: String) -> Result<(), String> {
    state.ensure_idle().map_err(err_str)?;
    let cfg = lock(&state.config).clone();
    mods::add_mod_file(Path::new(cfg.larp_dir.trim()), &source_file).map_err(err_str)
}

#[tauri::command]
fn remove_mod_file(state: State<'_, AppState>, path: String) -> Result<(), String> {
    state.ensure_idle().map_err(err_str)?;
    let cfg = lock(&state.config).clone();
    mods::delete_mod_file(Path::new(cfg.larp_dir.trim()), &path).map_err(err_str)
}

#[tauri::command]
async fn get_saves_info(state: State<'_, AppState>) -> Result<SavesOverview, String> {
    let cfg = lock(&state.config).clone();
    tokio::task::spawn_blocking(move || saves::get_saves_overview(&cfg))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn backup_saves(
    state: State<'_, AppState>,
    label: Option<String>,
) -> Result<SaveBackupItem, String> {
    let cfg = lock(&state.config).clone();
    tokio::task::spawn_blocking(move || {
        saves::create_save_backup(&cfg, label.as_deref()).map_err(err_str)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn restore_saves(state: State<'_, AppState>, zip_path: String) -> Result<(), String> {
    state.ensure_idle().map_err(err_str)?;
    let cfg = lock(&state.config).clone();
    tokio::task::spawn_blocking(move || {
        saves::restore_save_backup(&cfg, &zip_path).map_err(err_str)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn migrate_saves(state: State<'_, AppState>, source_folder: String) -> Result<(), String> {
    state.ensure_idle().map_err(err_str)?;
    let cfg = lock(&state.config).clone();
    tokio::task::spawn_blocking(move || {
        saves::migrate_saves_from(&cfg, &source_folder).map_err(err_str)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn get_cache_info(state: State<'_, AppState>) -> Result<CacheOverview, String> {
    let cfg = lock(&state.config).clone();
    tokio::task::spawn_blocking(move || cache::get_cache_overview(&cfg))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn remove_blob_folder(state: State<'_, AppState>, folder_name: String) -> Result<(), String> {
    state.ensure_idle().map_err(err_str)?;
    let cfg = lock(&state.config).clone();
    tokio::task::spawn_blocking(move || {
        cache::delete_blob_folder(&cfg, &folder_name).map_err(err_str)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn clear_cache_data(state: State<'_, AppState>, include_shaders: bool) -> Result<(), String> {
    state.ensure_idle().map_err(err_str)?;
    let cfg = lock(&state.config).clone();
    tokio::task::spawn_blocking(move || cache::clear_cache(&cfg, include_shaders).map_err(err_str))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn clear_warm_manifest(state: State<'_, AppState>) -> Result<usize, String> {
    state.ensure_idle().map_err(err_str)?;
    let cfg = lock(&state.config).clone();
    tokio::task::spawn_blocking(move || cache::clear_warm_manifest(&cfg).map_err(err_str))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn set_defender_exclusion(state: State<'_, AppState>, add: bool) -> Result<(), String> {
    let cfg = lock(&state.config).clone();
    tokio::task::spawn_blocking(move || {
        cache::toggle_defender_exclusion(&cfg, add).map_err(err_str)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn check_releases(state: State<'_, AppState>) -> Result<Vec<ReleaseInfo>, String> {
    let releases = updater::fetch_releases().await.map_err(err_str)?;
    *lock(&state.releases) = releases.clone();
    Ok(releases)
}

/// Clears the `installing` flag on every exit path of `install_release`.
struct InstallingGuard(std::sync::Arc<std::sync::atomic::AtomicBool>);
impl Drop for InstallingGuard {
    fn drop(&mut self) {
        self.0.store(false, Ordering::SeqCst);
    }
}

#[tauri::command]
async fn install_release(
    app: AppHandle,
    state: State<'_, AppState>,
    tag_name: String,
    asset_name: String,
    backup_saves_first: bool,
) -> Result<BuildInfo, String> {
    if lock(&state.runtime).running {
        return Err("Feche o jogo antes de aplicar uma atualização.".into());
    }
    if state
        .installing
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("Uma atualização já está em andamento.".into());
    }
    let _guard = InstallingGuard(std::sync::Arc::clone(&state.installing));

    let asset = {
        let releases = lock(&state.releases);
        updater::resolve_asset(&releases, &tag_name, &asset_name).map_err(err_str)?
    };
    let cfg = lock(&state.config).clone();
    if backup_saves_first {
        let cfg_b = cfg.clone();
        tokio::task::spawn_blocking(move || saves::create_save_backup(&cfg_b, Some("pre-update")))
            .await
            .map_err(|e| e.to_string())?
            .map_err(|e| format!("Backup dos saves falhou; atualização cancelada: {e:#}"))?;
    }
    let info = updater::download_and_apply_release(&app, &cfg, asset)
        .await
        .map_err(err_str)?;
    state.discord.update_from_config(&cfg, info.version.clone());
    Ok(info)
}

#[tauri::command]
fn open_path(path: String, select_file: bool) -> Result<(), String> {
    open_in_explorer(Path::new(&path), select_file).map_err(err_str)
}

#[tauri::command]
fn open_graphics_settings() -> Result<(), String> {
    open_windows_graphics_settings().map_err(err_str)
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    open_url(&url).map_err(err_str)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_cfg = load_config();
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            // A second launcher would bypass the "already running" check: focus this one instead.
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.show();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState::new(initial_cfg))
        .invoke_handler(tauri::generate_handler![
            get_config,
            update_config,
            get_discord_status,
            reconnect_discord,
            get_build_info,
            get_hardware_and_health,
            get_native_settings,
            save_native_settings,
            get_controls,
            save_controls,
            get_controls_preset,
            export_settings_file,
            import_settings_file,
            start_game,
            stop_game,
            get_process_status,
            get_log_buffer,
            read_disk_play_log,
            get_last_crash,
            create_zip_logs,
            apply_nv_profile,
            get_mods_overview,
            toggle_mod_enabled,
            install_mod_file,
            remove_mod_file,
            get_saves_info,
            backup_saves,
            restore_saves,
            migrate_saves,
            get_cache_info,
            remove_blob_folder,
            clear_cache_data,
            clear_warm_manifest,
            set_defender_exclusion,
            check_releases,
            install_release,
            open_path,
            open_graphics_settings,
            open_external_url,
        ])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let state = window.state::<AppState>();
                if state.installing.load(Ordering::SeqCst) {
                    // Closing mid-extraction could leave a half-updated install.
                    api.prevent_close();
                    let _ = window.emit("larp-close-blocked", "installing");
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building LARP Launcher")
        .run(|app_handle, event| {
            if let tauri::RunEvent::Exit = event {
                let state = app_handle.state::<AppState>();
                state.discord.shutdown();
            }
        });
}
