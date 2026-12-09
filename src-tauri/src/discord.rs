use chrono::Utc;
use discord_rich_presence::{
    activity::{Activity, ActivityType, Assets, Timestamps},
    DiscordIpc, DiscordIpcClient,
};
use std::sync::{
    mpsc::{self, RecvTimeoutError},
    Arc, Mutex,
};
use std::time::{Duration, Instant};

use crate::models::{DiscordRpcStatus, LauncherConfig, ProcessStatus};

pub const DISCORD_APP_ID: &str = "1580012706105266228";
const RETRY_INTERVAL: Duration = Duration::from_secs(15);
const SHADER_UPDATE_MIN_INTERVAL: Duration = Duration::from_secs(5);

#[derive(Debug, Clone)]
struct PresenceSnapshot {
    enabled: bool,
    show_idle: bool,
    large_image: String,
    ui_language: String,
    console_profile: String,
    build_version: String,
    running: bool,
    mode: String, // "idle" | "playing" | "preloading"
    shader_percent: Option<f32>,
    shader_done: bool,
    session_started_unix: i64,
}

impl PresenceSnapshot {
    fn from_config(cfg: &LauncherConfig, build_version: String) -> Self {
        Self {
            enabled: cfg.discord_rpc_enabled,
            show_idle: cfg.discord_rpc_show_idle,
            large_image: cfg.discord_rpc_large_image.trim().to_owned(),
            ui_language: cfg.ui_language.clone(),
            console_profile: cfg.console_profile.clone(),
            build_version,
            running: false,
            mode: "idle".to_owned(),
            shader_percent: None,
            shader_done: false,
            session_started_unix: Utc::now().timestamp(),
        }
    }

    fn should_show_activity(&self) -> bool {
        self.enabled && (self.running || self.show_idle)
    }

    fn is_pt(&self) -> bool {
        self.ui_language.eq_ignore_ascii_case("pt-br")
    }

    fn build_texts(&self) -> (String, String) {
        let pt = self.is_pt();
        let console = if self.console_profile == "series-s" {
            "Xbox Series S"
        } else {
            "Xbox Series X"
        };
        let state = if self.build_version.trim().is_empty() {
            format!("{console} · LARP D3D12")
        } else {
            format!("{console} · LARP {}", self.build_version.trim())
        };

        let details = if !self.running {
            if pt {
                "No LARP Launcher".to_owned()
            } else {
                "In LARP Launcher".to_owned()
            }
        } else if self.mode == "preloading" {
            match self.shader_percent {
                Some(p) if p > 0.0 && !self.shader_done => {
                    let pct = p.round().clamp(0.0, 100.0) as u32;
                    if pt {
                        format!("Pré-compilando shaders ({pct}%)")
                    } else {
                        format!("Precompiling shaders ({pct}%)")
                    }
                }
                _ => {
                    if pt {
                        "Pré-compilando shaders".to_owned()
                    } else {
                        "Precompiling shaders".to_owned()
                    }
                }
            }
        } else if !self.shader_done {
            match self.shader_percent {
                Some(p) if p > 0.0 => {
                    let pct = p.round().clamp(0.0, 100.0) as u32;
                    if pt {
                        format!("Compilando shaders ({pct}%)")
                    } else {
                        format!("Compiling shaders ({pct}%)")
                    }
                }
                _ => {
                    if pt {
                        "Iniciando jogo".to_owned()
                    } else {
                        "Launching game".to_owned()
                    }
                }
            }
        } else if pt {
            "Em jogo".to_owned()
        } else {
            "In-Game".to_owned()
        };

        (details, state)
    }

    fn render_key(&self) -> String {
        let (details, state) = self.build_texts();
        format!(
            "{}|{}|{}|{}|{}|{}",
            self.enabled,
            self.show_idle,
            details,
            state,
            self.large_image,
            self.session_started_unix
        )
    }
}

enum DiscordCommand {
    Sync { force: bool },
    Reconnect,
    Shutdown,
}

pub struct DiscordManager {
    tx: Mutex<mpsc::Sender<DiscordCommand>>,
    snapshot: Arc<Mutex<PresenceSnapshot>>,
    status: Arc<Mutex<DiscordRpcStatus>>,
}

impl DiscordManager {
    pub fn new(initial_cfg: &LauncherConfig, build_version: String) -> Self {
        let (tx, rx) = mpsc::channel::<DiscordCommand>();
        let snapshot = Arc::new(Mutex::new(PresenceSnapshot::from_config(
            initial_cfg,
            build_version,
        )));
        let status = Arc::new(Mutex::new(DiscordRpcStatus {
            enabled: initial_cfg.discord_rpc_enabled,
            connected: false,
            app_id: DISCORD_APP_ID.to_owned(),
            last_error: None,
        }));

        let snap_worker = Arc::clone(&snapshot);
        let status_worker = Arc::clone(&status);
        let _ = std::thread::Builder::new()
            .name("discord-rpc-worker".into())
            .spawn(move || worker_loop(rx, snap_worker, status_worker));

        let mgr = Self {
            tx: Mutex::new(tx),
            snapshot,
            status,
        };
        mgr.send(DiscordCommand::Sync { force: true });
        mgr
    }

    fn send(&self, cmd: DiscordCommand) {
        if let Ok(tx) = self.tx.lock() {
            let _ = tx.send(cmd);
        }
    }

    pub fn update_from_config(&self, cfg: &LauncherConfig, build_version: String) {
        {
            let mut snap = crate::util::lock(&self.snapshot);
            let was_enabled = snap.enabled;
            snap.enabled = cfg.discord_rpc_enabled;
            snap.show_idle = cfg.discord_rpc_show_idle;
            snap.large_image = cfg.discord_rpc_large_image.trim().to_owned();
            snap.ui_language = cfg.ui_language.clone();
            snap.console_profile = cfg.console_profile.clone();
            snap.build_version = build_version;
            if !was_enabled && snap.enabled && !snap.running {
                snap.session_started_unix = Utc::now().timestamp();
            }
        }
        {
            let mut st = crate::util::lock(&self.status);
            st.enabled = cfg.discord_rpc_enabled;
            if !cfg.discord_rpc_enabled {
                st.connected = false;
                st.last_error = None;
            }
        }
        self.send(DiscordCommand::Sync { force: true });
    }

    pub fn update_from_process(&self, proc_status: &ProcessStatus, force: bool) {
        let transition_occurred = {
            let mut snap = crate::util::lock(&self.snapshot);
            let state_changed = snap.running != proc_status.running
                || snap.mode != proc_status.mode
                || snap.shader_done != proc_status.shader_done;

            if snap.running != proc_status.running || snap.mode != proc_status.mode {
                snap.session_started_unix = Utc::now().timestamp();
            }
            snap.running = proc_status.running;
            snap.mode = proc_status.mode.clone();
            snap.shader_percent = proc_status.shader_percent;
            snap.shader_done = proc_status.shader_done;
            state_changed
        };
        self.send(DiscordCommand::Sync {
            force: force || transition_occurred,
        });
    }

    pub fn reconnect(&self) -> DiscordRpcStatus {
        self.send(DiscordCommand::Reconnect);
        // Give the worker a brief moment to complete local named-pipe handshake
        std::thread::sleep(Duration::from_millis(120));
        self.status()
    }

    pub fn status(&self) -> DiscordRpcStatus {
        crate::util::lock(&self.status).clone()
    }

    pub fn shutdown(&self) {
        self.send(DiscordCommand::Shutdown);
        std::thread::sleep(Duration::from_millis(80));
    }
}

fn disconnect_client(client: &mut Option<DiscordIpcClient>) {
    if let Some(mut c) = client.take() {
        let _ = c.clear_activity();
        let _ = c.close();
    }
}

fn push_activity(
    client: &mut Option<DiscordIpcClient>,
    snap: &PresenceSnapshot,
    status: &Arc<Mutex<DiscordRpcStatus>>,
) -> bool {
    if !snap.enabled {
        disconnect_client(client);
        let mut st = crate::util::lock(status);
        st.enabled = false;
        st.connected = false;
        st.last_error = None;
        return true;
    }

    if client.is_none() {
        let mut c = DiscordIpcClient::new(DISCORD_APP_ID);
        match c.connect() {
            Ok(()) => {
                *client = Some(c);
                let mut st = crate::util::lock(status);
                st.enabled = true;
                st.connected = true;
                st.last_error = None;
            }
            Err(e) => {
                let mut st = crate::util::lock(status);
                st.enabled = true;
                st.connected = false;
                st.last_error = Some(e.to_string());
                return false;
            }
        }
    }

    if !snap.should_show_activity() {
        if let Some(c) = client.as_mut() {
            if let Err(e) = c.clear_activity() {
                *client = None;
                let mut st = crate::util::lock(status);
                st.connected = false;
                st.last_error = Some(e.to_string());
                return false;
            }
        }
        return true;
    }

    let (details, state) = snap.build_texts();
    let large_image = snap.large_image.trim();

    let send_once = |c: &mut DiscordIpcClient| {
        let mut act = Activity::new()
            .activity_type(ActivityType::Playing)
            .details(details.as_str())
            .state(state.as_str())
            .timestamps(Timestamps::new().start(snap.session_started_unix));

        if !large_image.is_empty() {
            act = act.assets(
                Assets::new()
                    .large_image(large_image)
                    .large_text("Grand Theft Auto VI · LARP Launcher"),
            );
        }
        c.set_activity(act)
    };

    if let Some(c) = client.as_mut() {
        if send_once(c).is_ok() {
            let mut st = crate::util::lock(status);
            st.enabled = true;
            st.connected = true;
            st.last_error = None;
            return true;
        }
    }

    // Broken pipe (e.g. Discord restarted): drop & retry once cleanly
    *client = None;
    let mut fresh = DiscordIpcClient::new(DISCORD_APP_ID);
    match fresh.connect().and_then(|()| send_once(&mut fresh)) {
        Ok(()) => {
            *client = Some(fresh);
            let mut st = crate::util::lock(status);
            st.enabled = true;
            st.connected = true;
            st.last_error = None;
            true
        }
        Err(e) => {
            let mut st = crate::util::lock(status);
            st.enabled = true;
            st.connected = false;
            st.last_error = Some(e.to_string());
            false
        }
    }
}

fn worker_loop(
    rx: mpsc::Receiver<DiscordCommand>,
    snapshot: Arc<Mutex<PresenceSnapshot>>,
    status: Arc<Mutex<DiscordRpcStatus>>,
) {
    let mut client: Option<DiscordIpcClient> = None;
    let mut last_key: Option<String> = None;
    let mut last_push_at: Option<Instant> = None;

    loop {
        match rx.recv_timeout(RETRY_INTERVAL) {
            Ok(DiscordCommand::Shutdown) => {
                disconnect_client(&mut client);
                break;
            }
            Ok(DiscordCommand::Reconnect) => {
                disconnect_client(&mut client);
                last_key = None;
                let snap = crate::util::lock(&snapshot).clone();
                if push_activity(&mut client, &snap, &status) {
                    last_key = Some(snap.render_key());
                    last_push_at = Some(Instant::now());
                }
            }
            Ok(DiscordCommand::Sync { force }) => {
                let snap = crate::util::lock(&snapshot).clone();
                let key = snap.render_key();

                if !force {
                    if last_key.as_deref() == Some(key.as_str()) {
                        continue;
                    }
                    if let Some(prev) = last_push_at {
                        if prev.elapsed() < SHADER_UPDATE_MIN_INTERVAL {
                            continue;
                        }
                    }
                }

                if push_activity(&mut client, &snap, &status) {
                    last_key = Some(key);
                    last_push_at = Some(Instant::now());
                } else {
                    last_key = None;
                }
            }
            Err(RecvTimeoutError::Timeout) => {
                let snap = crate::util::lock(&snapshot).clone();
                if !snap.enabled {
                    if client.is_some() {
                        disconnect_client(&mut client);
                        last_key = None;
                    }
                    continue;
                }
                let key = snap.render_key();
                if (client.is_none() || last_key.as_deref() != Some(key.as_str()))
                    && push_activity(&mut client, &snap, &status)
                {
                    last_key = Some(key);
                    last_push_at = Some(Instant::now());
                }
            }
            Err(RecvTimeoutError::Disconnected) => {
                disconnect_client(&mut client);
                break;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_presence_states_bilingually() {
        let mut cfg = LauncherConfig::default();
        cfg.ui_language = "pt-BR".into();
        cfg.console_profile = "series-x".into();

        let mut snap = PresenceSnapshot::from_config(&cfg, "v1.2.4".into());
        assert_eq!(
            snap.build_texts(),
            (
                "No LARP Launcher".into(),
                "Xbox Series X · LARP v1.2.4".into()
            )
        );

        snap.running = true;
        snap.mode = "playing".into();
        snap.shader_percent = Some(42.4);
        assert_eq!(
            snap.build_texts(),
            (
                "Compilando shaders (42%)".into(),
                "Xbox Series X · LARP v1.2.4".into()
            )
        );

        snap.shader_done = true;
        assert_eq!(
            snap.build_texts(),
            ("Em jogo".into(), "Xbox Series X · LARP v1.2.4".into())
        );

        snap.ui_language = "en".into();
        snap.console_profile = "series-s".into();
        assert_eq!(
            snap.build_texts(),
            ("In-Game".into(), "Xbox Series S · LARP v1.2.4".into())
        );

        snap.mode = "preloading".into();
        snap.shader_done = false;
        snap.shader_percent = Some(67.8);
        assert_eq!(
            snap.build_texts(),
            (
                "Precompiling shaders (68%)".into(),
                "Xbox Series S · LARP v1.2.4".into()
            )
        );
    }
}
