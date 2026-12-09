import { useEffect, useRef, useState } from "react";
import { Save, Info } from "lucide-react";
import { useI18n } from "../i18n";
import { api } from "../lib/tauri";
import type {
  BuildInfo,
  DiscordRpcStatus,
  LauncherConfig,
  NativeLarpSettings,
} from "../lib/types";
import { diffConfig, isPatchEmpty, type ConfigPatch } from "../lib/configDraft";
import { useAsk } from "../components/ConfirmDialog";
import { PageHeader } from "../components/Field";
import { VideoTab } from "./settings/VideoTab";
import { PerfTab } from "./settings/PerfTab";
import { OverlayTab } from "./settings/OverlayTab";
import { AmdTab } from "./settings/AmdTab";
import { ShareTab } from "./settings/ShareTab";

type SubTab = "video" | "perf" | "overlay" | "amd" | "share";

export function SettingsPage({
  config,
  native,
  build,
  onSaveAll,
  onImportComplete,
  onDirtyChange,
  onNotify,
}: {
  config: LauncherConfig;
  native: NativeLarpSettings;
  build: BuildInfo;
  onSaveAll: (patch: ConfigPatch, nextNative: NativeLarpSettings) => Promise<LauncherConfig>;
  onImportComplete: () => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
  onNotify: (tone: "ok" | "error" | "info", text: string) => void;
}) {
  const { t } = useI18n();
  const ask = useAsk();
  const [tab, setTab] = useState<SubTab>("video");
  const [draftCfg, setDraftCfg] = useState<LauncherConfig>(config);
  const [draftNative, setDraftNative] = useState<NativeLarpSettings>(native);
  // Snapshot this page started editing from; saving sends only the difference.
  const baseCfgRef = useRef<LauncherConfig>(config);
  const baseNativeRef = useRef<NativeLarpSettings>(native);
  const dirty =
    !isPatchEmpty(diffConfig(baseCfgRef.current, draftCfg)) ||
    JSON.stringify(baseNativeRef.current) !== JSON.stringify(draftNative);
  // AMD-only switches do nothing on NVIDIA/Linux builds of larp.exe.
  const showAmdTab = build.channel === "amd" || !build.larpExeExists;

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);
  const [saving, setSaving] = useState(false);
  const [newEnvKey, setNewEnvKey] = useState("");
  const [newEnvVal, setNewEnvVal] = useState("");
  const [discordStatus, setDiscordStatus] = useState<DiscordRpcStatus | null>(null);
  const [reconnectingDiscord, setReconnectingDiscord] = useState(false);

  useEffect(() => {
    if (tab !== "overlay") return;
    let active = true;
    const poll = () => {
      api
        .getDiscordStatus()
        .then((st) => {
          if (active) setDiscordStatus(st);
        })
        .catch(() => {});
    };
    poll();
    const timer = window.setInterval(poll, 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [tab]);

  const setN = <K extends keyof NativeLarpSettings>(key: K, val: NativeLarpSettings[K]) =>
    setDraftNative((prev) => ({ ...prev, [key]: val }));

  const setE = <K extends keyof LauncherConfig["envOptions"]>(
    key: K,
    val: LauncherConfig["envOptions"][K]
  ) =>
    setDraftCfg((prev) => ({
      ...prev,
      envOptions: { ...prev.envOptions, [key]: val },
    }));

  const setAmd = <K extends keyof LauncherConfig["amdOptions"]>(
    key: K,
    val: LauncherConfig["amdOptions"][K]
  ) =>
    setDraftCfg((prev) => ({
      ...prev,
      amdOptions: { ...prev.amdOptions, [key]: val },
    }));

  const saveDraft = async () => {
    const saved = await onSaveAll(diffConfig(baseCfgRef.current, draftCfg), draftNative);
    baseCfgRef.current = saved;
    baseNativeRef.current = draftNative;
    setDraftCfg(saved);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveDraft();
      api
        .getDiscordStatus()
        .then(setDiscordStatus)
        .catch(() => {});
      onNotify("ok", t("settings.toast.saved"));
    } catch (e) {
      onNotify("error", String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleReconnectDiscord = async () => {
    setReconnectingDiscord(true);
    try {
      const st = await api.reconnectDiscord();
      setDiscordStatus(st);
      onNotify(
        st.connected ? "ok" : "info",
        st.connected
          ? t("settings.toast.discordConnected")
          : t("settings.toast.discordNotDetected")
      );
    } catch (e) {
      onNotify("error", String(e));
    } finally {
      setReconnectingDiscord(false);
    }
  };

  const handleExport = async () => {
    try {
      // Export writes what is saved on disk; offer to save the draft first instead of doing it silently.
      if (
        dirty &&
        (await ask({
          title: t("settings.exportDirtyTitle"),
          message: t("settings.exportDirtyMessage"),
          confirmLabel: t("common.save"),
          cancelLabel: t("settings.exportWithoutSaving"),
        }))
      ) {
        await saveDraft();
      }
      const dest = await api.saveFile(t("settings.exportDialog"), "larp-settings-export.ini", [
        { name: "INI", extensions: ["ini"] },
      ]);
      if (!dest) return;
      await api.exportSettingsFile(dest);
      onNotify("ok", t("settings.toast.exported").replace("{path}", () => dest));
    } catch (e) {
      onNotify("error", String(e));
    }
  };

  const handleImport = async () => {
    try {
      const src = await api.pickFile(t("settings.importDialog"), [
        { name: "INI", extensions: ["ini"] },
      ]);
      if (!src) return;
      const [newNative, , count] = await api.importSettingsFile(src);
      setDraftNative(newNative);
      await onImportComplete();
      onNotify("ok", t("settings.toast.imported").replace("{count}", String(count)));
    } catch (e) {
      onNotify("error", String(e));
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Save button */}
      <PageHeader
        title={t("settings.title")}
        subtitle={
          <span className="inline-flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 shrink-0 text-[#4CE4F2]" />
            {t("settings.hybridNote")}
          </span>
        }
        action={
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="dusk-btn-primary inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "..." : t("common.save")}
          </button>
        }
      />

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-2.5">
        {(
          [
            ["video", "settings.tab.video"],
            ["perf", "settings.tab.perf"],
            ["overlay", "settings.tab.overlay"],
            ["amd", "settings.tab.amd"],
            ["share", "settings.tab.share"],
          ] as [SubTab, string][]
        )
          .filter(([id]) => id !== "amd" || showAmdTab)
          .map(([id, key]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === id
                ? "border-[#E12D87]/60 bg-[#251A48] text-[#FFFFFF]"
                : "border-transparent text-[#A396C6] hover:bg-[#1A1432] hover:text-[#F6F2FF]"
            }`}
          >
            {t(key)}
          </button>
        ))}
      </div>

      {tab === "video" && (
        <VideoTab
          draftCfg={draftCfg}
          draftNative={draftNative}
          setN={setN}
          setE={setE}
          setDraftNative={setDraftNative}
          onNotify={onNotify}
        />
      )}

      {tab === "perf" && (
        <PerfTab
          draftCfg={draftCfg}
          draftNative={draftNative}
          setN={setN}
          setE={setE}
          setDraftCfg={setDraftCfg}
          setDraftNative={setDraftNative}
          onNotify={onNotify}
          newEnvKey={newEnvKey}
          setNewEnvKey={setNewEnvKey}
          newEnvVal={newEnvVal}
          setNewEnvVal={setNewEnvVal}
        />
      )}

      {tab === "overlay" && (
        <OverlayTab
          draftCfg={draftCfg}
          draftNative={draftNative}
          setN={setN}
          setE={setE}
          setDraftCfg={setDraftCfg}
          discordStatus={discordStatus}
          reconnectingDiscord={reconnectingDiscord}
          onReconnectDiscord={handleReconnectDiscord}
        />
      )}

      {tab === "amd" && showAmdTab && (
        <AmdTab draftCfg={draftCfg} draftNative={draftNative} setN={setN} setAmd={setAmd} />
      )}

      {tab === "share" && <ShareTab onExport={handleExport} onImport={handleImport} />}
    </div>
  );
}
