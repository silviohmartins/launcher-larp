import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { I18nProvider, useI18n, type UiLang } from "./i18n";
import { api } from "./lib/tauri";
import type {
  BuildInfo,
  ControlsConfig,
  CrashDiagnosis,
  HardwareInfo,
  HealthReport,
  LauncherConfig,
  LogLineEvent,
  NativeLarpSettings,
  PageId,
  ProcessStatus,
  ReleaseAssetInfo,
  ReleaseInfo,
  ZipLogsEvent,
  UpdateProgressEvent,
} from "./lib/types";
import { TitleBar } from "./components/TitleBar";
import { Sidebar } from "./components/Sidebar";
import { LaunchDock } from "./components/LaunchDock";
import { ToastStack, type ToastMessage } from "./components/Toast";
import { DashboardPage } from "./pages/DashboardPage";
import { SettingsPage } from "./pages/SettingsPage";
import { ControlsPage } from "./pages/ControlsPage";
import { ModsPage } from "./pages/ModsPage";
import { SavesPage } from "./pages/SavesPage";
import { CachePage } from "./pages/CachePage";
import { UpdaterPage } from "./pages/UpdaterPage";
import { DiagnosticsPage } from "./pages/DiagnosticsPage";
import {
  ConfirmProvider,
  useConfirm,
  type ConfirmOptions,
  type ConfirmResult,
} from "./components/ConfirmDialog";
import { hasUpdateAvailable, resolveChannel } from "./lib/version";
import { applyConfigPatch, type ConfigPatch } from "./lib/configDraft";

type TFn = (key: string) => string;
type ConfirmFn = (opts: ConfirmOptions) => Promise<ConfirmResult>;

/** Hands the provider-scoped `confirm` and `t` up to App, which renders above the providers. */
function ProviderBridge({
  confirmRef,
  tRef,
}: {
  confirmRef: MutableRefObject<ConfirmFn | null>;
  tRef: MutableRefObject<TFn>;
}) {
  const confirm = useConfirm();
  const { t } = useI18n();
  confirmRef.current = confirm;
  tRef.current = t;
  return null;
}

const INITIAL_STATUS: ProcessStatus = {
  running: false,
  pid: null,
  mode: "idle",
  startedAt: null,
  shaderPercent: null,
  shaderDone: false,
  statusLine: "",
  lastExitCode: null,
  logPath: "",
};

const INITIAL_BUILD: BuildInfo = {
  rawHeader: "",
  version: "",
  channel: "",
  branch: "",
  commit: "",
  sha256: "",
  builtUtc: "",
  shaderCacheImpact: "",
  larpExeExists: false,
  shaderReplaceCount: 0,
};

export function App() {
  const [page, setPage] = useState<PageId>("dashboard");
  const [config, setConfig] = useState<LauncherConfig | null>(null);
  const [nativeSettings, setNativeSettings] = useState<NativeLarpSettings | null>(null);
  const [controls, setControls] = useState<ControlsConfig | null>(null);
  const [build, setBuild] = useState<BuildInfo>(INITIAL_BUILD);
  const [hardware, setHardware] = useState<HardwareInfo | null>(null);
  const [health, setHealth] = useState<HealthReport | null>(null);
  const [loadingHealth, setLoadingHealth] = useState(false);

  const [processStatus, setProcessStatus] = useState<ProcessStatus>(INITIAL_STATUS);
  const [logs, setLogs] = useState<LogLineEvent[]>([]);
  const [lastCrash, setLastCrash] = useState<CrashDiagnosis | null>(null);

  const [releases, setReleases] = useState<ReleaseInfo[]>([]);
  const [checkingReleases, setCheckingReleases] = useState(false);
  const [updateProgress, setUpdateProgress] = useState<UpdateProgressEvent | null>(null);
  const [isInstalling, setIsInstalling] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [syncRevision, setSyncRevision] = useState(0);
  const toastIdRef = useRef(1);
  const wasRunningRef = useRef(false);
  const mainScrollRef = useRef<HTMLElement>(null);
  const configRef = useRef<LauncherConfig | null>(null);
  const draftDirtyRef = useRef(false);
  const confirmRef = useRef<ConfirmFn | null>(null);
  const tRef = useRef<TFn>((k) => k);
  const t = (key: string) => tRef.current(key);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0 });
  }, [page]);

  const notify = useCallback((tone: "ok" | "error" | "info", text: string) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, 5500);
  }, []);

  const refreshHealthAndBuild = useCallback(async () => {
    setLoadingHealth(true);
    try {
      const [b, [hw, rep]] = await Promise.all([
        api.getBuildInfo(),
        api.getHardwareAndHealth(),
      ]);
      setBuild(b);
      setHardware(hw);
      setHealth(rep);
    } catch (e) {
      notify("error", String(e));
    } finally {
      setLoadingHealth(false);
    }
  }, [notify]);

  const reloadNativeAndControls = useCallback(async () => {
    try {
      const [ns, ctrl] = await Promise.all([api.getNativeSettings(), api.getControls()]);
      setNativeSettings(ns);
      setControls(ctrl);
      if (draftDirtyRef.current) {
        // Do not remount Settings/Controls and wipe an unsaved draft.
        notify("info", tRef.current("app.syncSkippedDirty"));
      } else {
        setSyncRevision((n) => n + 1);
      }
    } catch (e) {
      notify("error", String(e));
    }
  }, [notify]);

  const refreshConfig = useCallback(async () => {
    try {
      setConfig(await api.getConfig());
    } catch {
      /* keep current copy */
    }
  }, []);

  // Initial bootstrap
  useEffect(() => {
    (async () => {
      try {
        const cfg = await api.getConfig();
        setConfig(cfg);
        const [ns, ctrl, st, buf, crash] = await Promise.all([
          api.getNativeSettings(),
          api.getControls(),
          api.getProcessStatus(),
          api.getLogBuffer(),
          api.getLastCrash(),
        ]);
        setNativeSettings(ns);
        setControls(ctrl);
        setProcessStatus(st);
        wasRunningRef.current = st.running;
        if (buf.length > 0) {
          setLogs(buf);
        } else {
          const disk = await api.readDiskPlayLog(300);
          setLogs(disk.map((line) => ({ line, level: "info", timestamp: "" })));
        }
        setLastCrash(crash);
        await refreshHealthAndBuild();
      } catch (e) {
        notify("error", `${tRef.current("app.initFailed")}: ${String(e)}`);
      }
    })();
  }, [notify, refreshHealthAndBuild]);

  // Live Tauri events (guarded for browser dev preview)
  useEffect(() => {
    if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) return;
    let active = true;
    const unlisteners: UnlistenFn[] = [];
    // If the effect is cleaned up before a listen() promise resolves (StrictMode
    // double-mount, dependency change), unlisten immediately instead of leaking it.
    const track = async <T,>(name: string, handler: (payload: T) => void) => {
      const u = await listen<T>(name, (ev) => {
        if (active) handler(ev.payload);
      });
      if (active) unlisteners.push(u);
      else u();
    };

    void track<LogLineEvent>("larp-log-line", (payload) => {
      setLogs((prev) => {
        const next = prev.length > 900 ? prev.slice(prev.length - 800) : prev;
        return [...next, payload];
      });
    });
    void track<ProcessStatus>("larp-process-status", (payload) => {
      const wasRunning = wasRunningRef.current;
      wasRunningRef.current = payload.running;
      setProcessStatus(payload);
      // Sync settings.ini / menu_style.ini / controls.ini edited in-game via F10 or Alt+Enter (#1422)
      if (wasRunning && !payload.running) {
        void reloadNativeAndControls();
        void refreshConfig();
      }
    });
    void track<CrashDiagnosis>("larp-crash-diagnosis", (payload) => {
      setLastCrash(payload);
      notify("error", `${tRef.current("app.crashed")} (${payload.hexCode}).`);
    });
    void track<UpdateProgressEvent>("larp-update-progress", (payload) => {
      setUpdateProgress(payload);
    });
    void track<ZipLogsEvent>("larp-zip-logs", (payload) => {
      if (payload.path) {
        notify("info", `${tRef.current("app.autoZipDone")}: ${payload.path}`);
      } else if (payload.error) {
        notify("error", `${tRef.current("app.autoZipFailed")}: ${payload.error}`);
      }
    });
    void track<string>("larp-close-blocked", () => {
      notify("info", tRef.current("app.closeBlockedInstalling"));
    });

    return () => {
      active = false;
      unlisteners.forEach((u) => u());
    };
  }, [notify, reloadNativeAndControls, refreshConfig]);

  /** Saves config; failures are reported as a toast and resolve to `null` (never reject). */
  const handleUpdateConfig = async (next: LauncherConfig): Promise<LauncherConfig | null> => {
    const prev = configRef.current;
    let saved: LauncherConfig;
    try {
      saved = await api.updateConfig(next);
    } catch (e) {
      notify("error", String(e));
      return null;
    }
    setConfig(saved);
    configRef.current = saved;
    if (saved.larpDir !== prev?.larpDir || saved.gameDir !== prev?.gameDir) {
      await Promise.all([refreshHealthAndBuild(), reloadNativeAndControls()]);
    } else if (
      saved.consoleProfile !== prev?.consoleProfile ||
      saved.envOptions.streamBudgetMb !== prev?.envOptions.streamBudgetMb
    ) {
      await refreshHealthAndBuild();
    }
    return saved;
  };

  const handleSetLang = async (lang: UiLang) => {
    if (!config) return;
    await handleUpdateConfig({ ...config, uiLanguage: lang });
  };

  /**
   * Pages send only the fields they changed (a patch against the config they started from),
   * applied onto the latest config so edits made elsewhere meanwhile are not rolled back.
   */
  const saveConfigPatch = async (patch: ConfigPatch): Promise<LauncherConfig> => {
    const latest = configRef.current ?? (await api.getConfig());
    const savedCfg = await api.updateConfig(applyConfigPatch(latest, patch));
    setConfig(savedCfg);
    configRef.current = savedCfg;
    return savedCfg;
  };

  const handleSaveSettingsAll = async (
    patch: ConfigPatch,
    nextNative: NativeLarpSettings
  ): Promise<LauncherConfig> => {
    const savedCfg = await saveConfigPatch(patch);
    await api.saveNativeSettings(nextNative);
    setNativeSettings(nextNative);
    await refreshHealthAndBuild();
    return savedCfg;
  };

  const handleSaveControlsAll = async (
    patch: ConfigPatch,
    nextNative: NativeLarpSettings,
    nextControls: ControlsConfig
  ): Promise<{ config: LauncherConfig; controls: ControlsConfig }> => {
    const savedCfg = await saveConfigPatch(patch);
    await api.saveNativeSettings(nextNative);
    setNativeSettings(nextNative);
    const savedCtrl = await api.saveControls(nextControls);
    setControls(savedCtrl);
    return { config: savedCfg, controls: savedCtrl };
  };

  const handleDraftDirty = useCallback((dirty: boolean) => {
    draftDirtyRef.current = dirty;
  }, []);

  /** Page navigation that asks before discarding an unsaved Settings/Controls draft. */
  const navigate = async (next: PageId) => {
    if (next === page) return;
    if (draftDirtyRef.current && confirmRef.current) {
      const { ok } = await confirmRef.current({
        title: t("app.unsavedTitle"),
        message: t("app.unsavedMessage"),
        confirmLabel: t("app.unsavedDiscard"),
        tone: "danger",
      });
      if (!ok) return;
    }
    draftDirtyRef.current = false;
    setPage(next);
  };

  const handleLaunch = async (preloadOnly: boolean) => {
    try {
      setLastCrash(null);
      setLogs([]);
      const st = await api.startGame(preloadOnly);
      wasRunningRef.current = st.running;
      setProcessStatus(st);
      // The backend updated launch counters; never write a stale copy back later.
      void refreshConfig();
      notify("info", preloadOnly ? t("app.preloadStarted") : t("app.launchStarted"));
    } catch (e) {
      notify("error", String(e));
    }
  };

  const handleStop = async () => {
    // Keep `running` until the backend reports the exit; only show that a stop is in progress.
    setProcessStatus((prev) => ({ ...prev, statusLine: t("app.stopping") }));
    try {
      await api.stopGame();
    } catch (e) {
      notify("error", String(e));
    }
  };

  const handleZipLogs = async () => {
    try {
      const zipPath = await api.createZipLogs();
      notify("ok", `${t("app.zipDone")}: ${zipPath}`);
      if (zipPath.toLowerCase().endsWith(".zip")) {
        await api.openPath(zipPath, true);
      }
    } catch (e) {
      notify("error", String(e));
    }
  };

  const handleApplyNvProfile = async (mb: number | null, remove: boolean) => {
    try {
      await api.applyNvProfile(mb, remove);
      await refreshHealthAndBuild();
      notify(
        "ok",
        remove ? t("app.nvProfileRemoved") : `${t("app.nvProfileApplied")} ${mb} MiB`
      );
    } catch (e) {
      notify("error", String(e));
    }
  };

  const handleApplyRecommended = async () => {
    if (!config || !health) return;
    const next: LauncherConfig = {
      ...config,
      consoleProfile: health.recommendedConsole,
      envOptions: {
        ...config.envOptions,
        streamBudgetMb: health.recommendedStreamBudget,
      },
    };
    if (!(await handleUpdateConfig(next))) return;
    notify(
      "ok",
      `${t("app.presetApplied")}: ${health.recommendedConsole} · stream_budget ${
        health.recommendedStreamBudget ? `${health.recommendedStreamBudget} MB` : "default"
      }.`
    );
  };

  const handleHealthAction = async (action: string) => {
    if (!config) return;
    if (action === "select_game") {
      const dir = await api.pickFolder(t("app.pickGameDir"));
      if (dir) await handleUpdateConfig({ ...config, gameDir: dir });
    } else if (action === "select_larp") {
      const dir = await api.pickFolder(t("app.pickLarpDir"));
      if (dir) await handleUpdateConfig({ ...config, larpDir: dir });
    } else if (action === "fix_nv_profile_1024") {
      await handleApplyNvProfile(1024, false);
    } else if (action === "fix_nv_profile_2048" || action === "fix_nv_profile") {
      await handleApplyNvProfile(health?.recommendedNvHeap ?? 2048, false);
    } else if (action === "add_defender") {
      try {
        await api.setDefenderExclusion(true);
        await refreshHealthAndBuild();
        notify("ok", t("app.defenderAdded"));
      } catch (e) {
        notify("error", String(e));
      }
    } else if (action === "open_graphics_settings") {
      try {
        await api.openGraphicsSettings();
      } catch (e) {
        notify("error", String(e));
      }
    } else if (action === "apply_vram_preset") {
      await handleApplyRecommended();
    } else if (action === "open_updater") {
      void navigate("updater");
    } else if (action === "open_settings") {
      void navigate("settings");
    } else if (action === "open_cache") {
      void navigate("cache");
    } else if (action === "preload_shaders") {
      await handleLaunch(true);
    } else if (action === "enable_dred") {
      const saved = await handleUpdateConfig({
        ...config,
        bisectOptions: { ...config.bisectOptions, d3d12Dred: true },
      });
      if (!saved) return;
      void navigate("diagnostics");
      notify("info", t("app.dredEnabled"));
    }
  };

  const handleCheckReleases = async () => {
    setCheckingReleases(true);
    try {
      const list = await api.checkReleases();
      setReleases(list);
    } catch (e) {
      notify("error", `${t("app.releasesFailed")}: ${String(e)}`);
    } finally {
      setCheckingReleases(false);
    }
  };

  const handleInstallAsset = async (
    rel: ReleaseInfo,
    asset: ReleaseAssetInfo,
    backupSavesFirst: boolean
  ) => {
    if (isInstalling) return;
    setIsInstalling(true);
    setUpdateProgress({
      stage: "downloading",
      percent: 0,
      downloadedBytes: 0,
      totalBytes: asset.sizeBytes,
      message: asset.name,
    });
    try {
      const nextBuild = await api.installRelease(rel.tagName, asset.name, backupSavesFirst);
      setBuild(nextBuild);
      await refreshHealthAndBuild();
      notify("ok", `${t("app.updateApplied")}: ${nextBuild.version}`);
    } catch (e) {
      // Keep the progress card visible with the reason instead of hiding it.
      setUpdateProgress((prev) => ({
        stage: "error",
        percent: 0,
        downloadedBytes: prev?.downloadedBytes ?? 0,
        totalBytes: prev?.totalBytes ?? asset.sizeBytes,
        message: String(e),
      }));
      notify("error", String(e));
    } finally {
      setIsInstalling(false);
    }
  };

  const handleReloadDiskLog = async () => {
    try {
      const lines = await api.readDiskPlayLog(500);
      setLogs(lines.map((line) => ({ line, level: "info", timestamp: "" })));
    } catch (e) {
      notify("error", String(e));
    }
  };

  const effectiveChannel = resolveChannel(config, build, hardware);
  const hasUpdate = hasUpdateAvailable(
    releases,
    build,
    effectiveChannel,
    config?.includePrereleases ?? false
  );
  const healthErrors = health?.items.filter((i) => i.status === "error").length ?? 0;

  if (!config || !nativeSettings || !controls) {
    return (
      <div className="flex h-screen flex-col bg-[#0A0816] text-[#F6F2FF]">
        <div className="vice-rim" />
        <div className="flex flex-1 items-center justify-center font-mono text-xs text-[#A396C6]">
          {config?.uiLanguage === "en"
            ? "Starting Grand Theft Auto VI · LARP Launcher..."
            : "Inicializando Grand Theft Auto VI · LARP Launcher..."}
        </div>
      </div>
    );
  }

  return (
    <I18nProvider lang={config.uiLanguage} setLang={handleSetLang}>
      <ConfirmProvider>
      <ProviderBridge confirmRef={confirmRef} tRef={tRef} />
      <div className="flex h-screen w-screen flex-col overflow-hidden border border-[#2C2350] bg-[#0A0816] text-[#F6F2FF]">
        <TitleBar build={build} processStatus={processStatus} isInstalling={isInstalling} />

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <Sidebar
            active={page}
            onSelect={(p) => void navigate(p)}
            build={build}
            hardware={hardware}
            health={health}
            processStatus={processStatus}
            hasUpdate={hasUpdate}
            healthErrors={healthErrors}
          />

          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <main ref={mainScrollRef} className="flex-1 overflow-y-auto">
              <div key={page} className="dusk-stage-enter">
                {page === "dashboard" ? (
                  <DashboardPage
                    config={config}
                    build={build}
                    hardware={hardware}
                    health={health}
                    processStatus={processStatus}
                    lastCrash={lastCrash}
                    loadingHealth={loadingHealth}
                    onUpdateConfig={handleUpdateConfig}
                    onRefreshHealth={refreshHealthAndBuild}
                    onHealthAction={handleHealthAction}
                    onApplyRecommended={handleApplyRecommended}
                    onZipLogs={handleZipLogs}
                    onDismissCrash={() => setLastCrash(null)}
                    onNavigate={(p) => void navigate(p)}
                  />
                ) : (
                  <div className="mx-auto max-w-[1220px] px-5 py-6 lg:px-7">
                    {page === "settings" && (
                      <SettingsPage
                        key={`${config.larpDir}-${syncRevision}`}
                        config={config}
                        native={nativeSettings}
                        build={build}
                        onSaveAll={handleSaveSettingsAll}
                        onImportComplete={reloadNativeAndControls}
                        onDirtyChange={handleDraftDirty}
                        onNotify={notify}
                      />
                    )}

                    {page === "controls" && (
                      <ControlsPage
                        key={`${config.larpDir}-${syncRevision}`}
                        config={config}
                        native={nativeSettings}
                        controls={controls}
                        onSaveControlsAll={handleSaveControlsAll}
                        onDirtyChange={handleDraftDirty}
                        onNotify={notify}
                      />
                    )}

                    {page === "mods" && (
                      <ModsPage
                        config={config}
                        processStatus={processStatus}
                        onUpdateConfig={handleUpdateConfig}
                        onNotify={notify}
                      />
                    )}

                    {page === "saves" && (
                      <SavesPage
                        processStatus={processStatus}
                        isInstalling={isInstalling}
                        onNotify={notify}
                      />
                    )}

                    {page === "cache" && (
                      <CachePage
                        config={config}
                        processStatus={processStatus}
                        onUpdateConfig={handleUpdateConfig}
                        onPreloadShaders={() => handleLaunch(true)}
                        onNotify={notify}
                      />
                    )}

                    {page === "updater" && (
                      <UpdaterPage
                        config={config}
                        build={build}
                        processStatus={processStatus}
                        releases={releases}
                        updateProgress={updateProgress}
                        isInstalling={isInstalling}
                        channel={effectiveChannel}
                        checking={checkingReleases}
                        onCheckReleases={handleCheckReleases}
                        onUpdateConfig={handleUpdateConfig}
                        onInstallAsset={handleInstallAsset}
                      />
                    )}

                    {page === "diagnostics" && (
                      <DiagnosticsPage
                        config={config}
                        hardware={hardware}
                        processStatus={processStatus}
                        logs={logs}
                        lastCrash={lastCrash}
                        onUpdateConfig={handleUpdateConfig}
                        onClearLogs={() => setLogs([])}
                        onReloadDiskLog={handleReloadDiskLog}
                        onZipLogs={handleZipLogs}
                        onApplyNvProfile={handleApplyNvProfile}
                        onHealthAction={handleHealthAction}
                        onDismissCrash={() => setLastCrash(null)}
                      />
                    )}
                  </div>
                )}
              </div>
            </main>

            <LaunchDock
              config={config}
              health={health}
              processStatus={processStatus}
              isInstalling={isInstalling}
              onUpdateConfig={handleUpdateConfig}
              onLaunch={handleLaunch}
              onStop={handleStop}
              onNavigate={(p) => void navigate(p)}
            />
          </div>
        </div>

        <ToastStack
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((x) => x.id !== id))}
        />
      </div>
      </ConfirmProvider>
    </I18nProvider>
  );
}
