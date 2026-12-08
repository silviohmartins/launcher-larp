import {
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  Cpu,
  Monitor,
  MemoryStick,
  Sparkles,
  Keyboard,
  Sliders,
} from "lucide-react";
import gtaBanner from "../assets/gta6-banner.png";
import gtaLogo from "../assets/gta6-logo.png";
import { useI18n } from "../i18n";
import { api } from "../lib/tauri";
import type {
  BuildInfo,
  CrashDiagnosis,
  HardwareInfo,
  HealthCheckItem,
  HealthReport,
  LauncherConfig,
  PageId,
  ProcessStatus,
} from "../lib/types";
import { PathField, SectionCard, StatusPill } from "../components/Field";
import { CrashBanner } from "../components/CrashBanner";

const HEALTH_SEVERITY_ORDER: Record<HealthCheckItem["status"], number> = {
  error: 0,
  warn: 1,
  info: 2,
  ok: 3,
};

export function DashboardPage({
  config,
  build,
  hardware,
  health,
  processStatus,
  lastCrash,
  loadingHealth,
  onUpdateConfig,
  onRefreshHealth,
  onHealthAction,
  onApplyRecommended,
  onZipLogs,
  onDismissCrash,
  onNavigate,
}: {
  config: LauncherConfig;
  build: BuildInfo;
  hardware: HardwareInfo | null;
  health: HealthReport | null;
  processStatus: ProcessStatus;
  lastCrash: CrashDiagnosis | null;
  loadingHealth: boolean;
  onUpdateConfig: (next: LauncherConfig) => void;
  onRefreshHealth: () => void;
  onHealthAction: (action: string) => void;
  onApplyRecommended: () => void;
  onZipLogs: () => void;
  onDismissCrash: () => void;
  onNavigate: (page: PageId) => void;
}) {
  const { t } = useI18n();

  const pickLarpDir = async () => {
    const dir = await api.pickFolder(t("dash.larpFolder"));
    if (dir) onUpdateConfig({ ...config, larpDir: dir });
  };

  const pickGameDir = async () => {
    const dir = await api.pickFolder(t("dash.gameFolder"));
    if (dir) onUpdateConfig({ ...config, gameDir: dir });
  };

  const primaryGpu = hardware?.primaryGpu;
  const vramGb = primaryGpu && primaryGpu.vramMb > 0 ? (primaryGpu.vramMb / 1024).toFixed(1) : "?";
  const ramGb = hardware ? (hardware.totalRamMb / 1024).toFixed(0) : "?";
  const okCount = health?.items.filter((i) => i.status === "ok").length ?? 0;
  const totalChecks = health?.items.length ?? 0;

  // Surface errors and actionable warnings at the top of Pre-Flight Health Check
  const sortedHealthItems = health
    ? [...health.items].sort(
        (a, b) => HEALTH_SEVERITY_ORDER[a.status] - HEALTH_SEVERITY_ORDER[b.status]
      )
    : [];

  return (
    <div>
      {/* Panoramic Ocean Drive Dusk Hero Stage (gta6-banner.png unobstructed on right) */}
      <section className="vice-hero-stage h-[186px] border-b border-[var(--border-subtle)] xl:h-[204px]">
        <img
          src={gtaBanner}
          alt="Vice City twilight coastal skyline"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[78%_bottom] select-none"
        />
        <div className="vice-hero-scrim-h pointer-events-none absolute inset-0" />
        <div className="vice-hero-scrim-v pointer-events-none absolute inset-0" />

        <div className="relative z-10 mx-auto flex h-full max-w-[1220px] flex-col justify-between px-5 py-4 lg:px-7">
          {/* Top bar over sky: official emblem + title on left, readiness pill on top-right */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <img
                src={gtaLogo}
                alt="Grand Theft Auto VI logo"
                className="pointer-events-none h-[72px] w-auto shrink-0 object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.75)] select-none xl:h-[78px]"
              />
              <div className="min-w-0">
                <h1 className="font-display text-[40px] leading-[0.94] font-extrabold tracking-[0.02em] text-white uppercase drop-shadow-[0_4px_14px_rgba(0,0,0,0.7)] xl:text-[44px]">
                  {t("app.name")}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <StatusPill tone={build.larpExeExists ? "info" : "error"}>
                    {build.version || "NO BUILD"} · {build.branch || build.channel || "—"}
                  </StatusPill>
                  {build.shaderReplaceCount > 0 && (
                    <StatusPill tone="neutral">{build.shaderReplaceCount} .dxil</StatusPill>
                  )}
                  {hardware?.nvShaderHeapMb != null && primaryGpu?.vendor === "nvidia" && (
                    <StatusPill tone={hardware.nvShaderHeapMb >= 1024 ? "ok" : "warn"}>
                      Heap {hardware.nvShaderHeapMb} MiB
                    </StatusPill>
                  )}
                </div>
              </div>
            </div>

            {/* Floating readiness badge pinned to top-right sky so skyline & car stay clear below */}
            <div className="hidden shrink-0 items-center gap-2 rounded-full border border-white/15 bg-[#0D0A1B]/80 px-3.5 py-1.5 backdrop-blur-md sm:inline-flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  processStatus.running
                    ? "animate-pulse bg-[#FF6BB5]"
                    : health?.readyToLaunch
                    ? "bg-[#3CE398]"
                    : "bg-[#FF5C7C]"
                }`}
              />
              <span className="font-mono text-[11px] font-semibold text-[#F6F2FF]">
                {processStatus.running
                  ? processStatus.shaderDone
                    ? t("dash.shadersReady")
                    : t("dash.launching")
                  : health?.readyToLaunch
                  ? t("dash.idleReady")
                  : t("dash.idleBlocked")}
              </span>
            </div>
          </div>

          {/* Bottom horizon telemetry caption */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#DDD4F5]">
            <p className="truncate drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
              {processStatus.running
                ? processStatus.statusLine || t("dash.shadersCompiling")
                : `${t("dash.totalLaunches")}: ${config.totalLaunches}${
                    config.lastPlayedAt ? ` · ${t("dash.lastPlayed")}: ${config.lastPlayedAt}` : ""
                  } · ${
                    config.consoleProfile === "series-x"
                      ? "Series X (4K)"
                      : "Series S (1080p)"
                  }`}
            </p>
            <span className="hidden font-mono text-[11px] text-[#E6DCF8]/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] md:inline">
              {t("app.layerTag")}
            </span>
          </div>
        </div>
      </section>

      {/* Main 2-column operational workspace */}
      <div className="mx-auto max-w-[1220px] space-y-4 px-5 py-4 lg:px-7">
        {lastCrash && (
          <CrashBanner
            crash={lastCrash}
            onAction={onHealthAction}
            onZipLogs={onZipLogs}
            onDismiss={onDismissCrash}
          />
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Paths + Severity-sorted Pre-Flight Health Check */}
          <div className="space-y-4 lg:col-span-7">
            <SectionCard title={t("dash.paths")} subtitle={t("dash.pathsSub")} compact>
              <div className="space-y-2.5">
                <PathField
                  label={t("dash.larpFolder")}
                  value={config.larpDir}
                  placeholder="D:\...\Larp"
                  browseLabel={t("common.browse")}
                  openLabel={t("common.openExplorer")}
                  onChange={(val) => onUpdateConfig({ ...config, larpDir: val })}
                  onPick={pickLarpDir}
                  onOpen={() => api.openPath(config.larpDir, false)}
                />
                <PathField
                  label={t("dash.gameFolder")}
                  value={config.gameDir}
                  placeholder={t("dash.gamePlaceholder")}
                  browseLabel={t("common.browse")}
                  openLabel={t("common.openExplorer")}
                  onChange={(val) => onUpdateConfig({ ...config, gameDir: val })}
                  onPick={pickGameDir}
                  onOpen={() => api.openPath(config.gameDir, false)}
                />
              </div>
            </SectionCard>

            <SectionCard
              title={t("dash.healthTitle")}
              compact
              action={
                <div className="flex items-center gap-2">
                  {totalChecks > 0 && (
                    <span className="tabular-nums font-mono text-[11px] text-[#A396C6]">
                      {okCount}/{totalChecks} OK
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={onRefreshHealth}
                    disabled={loadingHealth}
                    className="dusk-btn-secondary inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingHealth ? "animate-spin" : ""}`} />
                    {t("common.refresh")}
                  </button>
                </div>
              }
            >
              {!health ? (
                <div className="py-5 text-center text-xs text-[#A396C6]">{t("common.loading")}</div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {sortedHealthItems.map((item) => {
                    const Icon =
                      item.status === "ok"
                        ? CheckCircle2
                        : item.status === "error"
                        ? XCircle
                        : item.status === "warn"
                        ? AlertTriangle
                        : Info;
                    const iconColor =
                      item.status === "ok"
                        ? "text-[#3CE398]"
                        : item.status === "error"
                        ? "text-[#FF5C7C]"
                        : item.status === "warn"
                        ? "text-[#FFBE55]"
                        : "text-[#4CE4F2]";
                    return (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0"
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-semibold text-[#F6F2FF]">
                              {t(item.titleKey)}
                            </div>
                            <div className="mt-0.5 break-words text-[11px] text-[#A396C6]">
                              {item.detail}
                            </div>
                          </div>
                        </div>
                        {item.action && (
                          <button
                            type="button"
                            onClick={() => onHealthAction(item.action!)}
                            className="dusk-btn-secondary shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold"
                          >
                            {t("common.apply")}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </SectionCard>
          </div>

          {/* Right: Hairline Hardware Telemetry Ledger + In-Game Hotkeys */}
          <div className="space-y-4 lg:col-span-5">
            <SectionCard
              title={t("dash.hardwareTitle")}
              compact
              action={
                health && (
                  <button
                    type="button"
                    onClick={onApplyRecommended}
                    title={t("dash.applyRecommendedHint")}
                    className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-[#4CE4F2]/40 bg-[#4CE4F2]/12 px-2.5 text-[11px] font-semibold whitespace-nowrap text-[#7CEEF8] transition hover:bg-[#4CE4F2]/20"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {t("dash.applyRecommended")}
                  </button>
                )
              }
            >
              <div className="divide-y divide-[var(--border-subtle)]">
                <div className="flex items-center justify-between gap-3 pb-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Monitor className="h-4 w-4 shrink-0 text-[#FF8CC7]" />
                    <div className="min-w-0">
                      <div className="text-[11px] text-[#A396C6]">{t("dash.gpuLabel")}</div>
                      <div className="truncate font-mono text-xs font-semibold text-[#F6F2FF]">
                        {primaryGpu ? primaryGpu.name : t("common.detecting")}
                      </div>
                    </div>
                  </div>
                  {primaryGpu && (
                    <div className="tabular-nums shrink-0 text-right font-mono text-[11px] text-[#CBC2E3]">
                      <div className="font-semibold text-[#4CE4F2]">{vramGb} GB</div>
                      <div className="text-[#A396C6]">drv {primaryGpu.driverVersion || "—"}</div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Cpu className="h-4 w-4 shrink-0 text-[#4CE4F2]" />
                    <div className="min-w-0">
                      <div className="text-[11px] text-[#A396C6]">{t("dash.cpuLabel")}</div>
                      <div className="truncate text-xs font-medium text-[#F6F2FF]">
                        {hardware?.cpuName || t("common.detecting")}
                      </div>
                    </div>
                  </div>
                  <span className="tabular-nums shrink-0 font-mono text-xs font-semibold text-[#CBC2E3]">
                    {hardware ? `${hardware.logicalCores}T` : "—"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <MemoryStick className="h-4 w-4 shrink-0 text-[#FFBE55]" />
                    <div>
                      <div className="text-[11px] text-[#A396C6]">{t("dash.ramLabel")}</div>
                      <div className="font-mono text-xs font-semibold text-[#F6F2FF]">
                        {ramGb} GB RAM
                      </div>
                    </div>
                  </div>
                  <span className="tabular-nums shrink-0 font-mono text-xs text-[#A396C6]">
                    Swap {hardware ? `${(hardware.pagefileTotalMb / 1024).toFixed(0)} GB` : "—"}
                  </span>
                </div>

                {health && (
                  <div className="pt-2.5 font-mono text-[11px] text-[#B9AED6]">
                    <span className="text-[#A396C6]">{t("dash.recommendedLabel")}: </span>
                    <span className="font-semibold text-[#FAF7FF]">{health.recommendedConsole}</span>
                    {" · "}stream_budget:{" "}
                    <span className="font-semibold text-[#4CE4F2]">
                      {health.recommendedStreamBudget
                        ? `${health.recommendedStreamBudget} MB`
                        : "default"}
                    </span>
                    {primaryGpu?.vendor === "nvidia" && (
                      <>
                        {" · "}heap:{" "}
                        <span className="font-semibold text-[#FFBE55]">
                          {health.recommendedNvHeap} MiB
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </SectionCard>

            <SectionCard title={t("dash.quickShortcuts")} compact>
              <div className="divide-y divide-[var(--border-subtle)]">
                {[
                  ["F10", t("dash.key.f10")],
                  ["F9", t("dash.key.f9")],
                  ["F7", t("dash.key.f7")],
                  ["Alt + Enter", t("dash.key.altEnter")],
                  [t("dash.key.lmbCap"), t("dash.key.lmb")],
                  ["Enter / Start", t("dash.key.enter")],
                ].map(([key, desc]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 py-1.5 first:pt-0 last:pb-0"
                  >
                    <span className="text-xs text-[#CBC2E3]">{desc}</span>
                    <kbd className="rounded-md border border-[#3E316E] bg-[#0D0A1B] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#FF8CC7]">
                      {key}
                    </kbd>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex gap-2 border-t border-[var(--border-subtle)] pt-3">
                <button
                  type="button"
                  onClick={() => onNavigate("controls")}
                  className="dusk-btn-secondary flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold"
                >
                  <Keyboard className="h-3.5 w-3.5 text-[#4CE4F2]" />
                  {t("dash.editControls")}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("settings")}
                  className="dusk-btn-secondary flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold"
                >
                  <Sliders className="h-3.5 w-3.5 text-[#FFBE55]" />
                  {t("dash.videoSettings")}
                </button>
              </div>
            </SectionCard>
          </div>
        </div>
      </div>
    </div>
  );
}
