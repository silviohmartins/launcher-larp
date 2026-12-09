import { Play, Square, Flame, Terminal, FastForward } from "lucide-react";
import { useI18n } from "../i18n";
import { useAsk } from "./ConfirmDialog";
import type { HealthReport, LauncherConfig, PageId, ProcessStatus } from "../lib/types";

export function LaunchDock({
  config,
  health,
  processStatus,
  isInstalling,
  onUpdateConfig,
  onLaunch,
  onStop,
  onNavigate,
}: {
  config: LauncherConfig;
  health: HealthReport | null;
  processStatus: ProcessStatus;
  isInstalling: boolean;
  onUpdateConfig: (next: LauncherConfig) => Promise<unknown> | void;
  onLaunch: (preload: boolean) => void;
  onStop: () => void;
  onNavigate: (page: PageId) => void;
}) {
  const { t } = useI18n();
  const ask = useAsk();
  // Never start the game while an update is replacing files in the Larp folder.
  const ready = Boolean(health?.readyToLaunch) && !isInstalling;

  const requestStop = async () => {
    const ok = await ask({
      title: t("dock.confirmStopTitle"),
      message: t("dock.confirmStopMessage"),
      confirmLabel: t("dock.confirmStopAction"),
      tone: "danger",
    });
    if (ok) onStop();
  };

  return (
    <footer className="flex h-[68px] shrink-0 items-center border-t border-[var(--border-subtle)] bg-[var(--bg-dock)] px-5 lg:px-7">
      <div className="mx-auto flex w-full max-w-[1220px] items-center justify-between gap-3">
        {/* Left side: Quick Launch Controls (Idle) OR Live Shader Compilation Strip (Running) */}
        {processStatus.running ? (
          <div className="flex min-w-[280px] flex-1 flex-col gap-1.5 pr-4">
            <div className="flex items-center justify-between gap-3 font-mono text-[11.5px]">
              <span className="flex items-center gap-2 font-semibold text-[#FAF7FF]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    processStatus.shaderDone
                      ? "bg-[#3CE398]"
                      : "animate-pulse bg-[#FF6BB5]"
                  }`}
                />
                {processStatus.mode === "preloading"
                  ? "LARP_PRELOAD=1"
                  : `PID ${processStatus.pid}`}
                <span className="hidden font-sans font-normal text-[#B9AED6] sm:inline">
                  — {processStatus.statusLine || t("dash.shadersCompiling")}
                </span>
              </span>
              <span className="tabular-nums font-semibold text-[#4CE4F2]">
                {processStatus.shaderDone
                  ? "100%"
                  : processStatus.shaderPercent !== null
                  ? `${Math.round(processStatus.shaderPercent)}%`
                  : "..."}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#1F183B]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  processStatus.shaderDone ? "bg-[#3CE398]" : "vice-progress-fill"
                }`}
                style={{
                  width: `${Math.max(4, Math.min(100, processStatus.shaderPercent ?? 8))}%`,
                }}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Target Console segmented selector */}
            <div
              role="group"
              aria-label={t("dash.consoleProfile")}
              className="flex items-center rounded-lg border border-[var(--border-subtle)] bg-[#0A0816] p-0.5"
            >
              {(
                [
                  ["series-x", "Series X · 4K"],
                  ["series-s", "Series S · 1080p"],
                ] as const
              ).map(([mode, label]) => {
                const active = config.consoleProfile === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateConfig({ ...config, consoleProfile: mode })}
                    className={`rounded-md px-2.5 py-1.5 font-mono text-[11px] font-semibold transition ${
                      active
                        ? "border border-[#E12D87]/60 bg-[#251A48] text-white"
                        : "border border-transparent text-[#A396C6] hover:text-[#F6F2FF]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Input Profile segmented selector */}
            <div
              role="group"
              aria-label={t("dash.inputPreset")}
              className="flex items-center rounded-lg border border-[var(--border-subtle)] bg-[#0A0816] p-0.5"
            >
              {(
                [
                  ["auto", "Auto"],
                  ["kbm", "KB+M"],
                  ["xbox", "Xbox"],
                  ["playstation", "PS5"],
                ] as const
              ).map(([id, label]) => {
                const active = config.inputPreset === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateConfig({ ...config, inputPreset: id })}
                    className={`rounded-md px-2.5 py-1.5 font-mono text-[11px] font-semibold transition ${
                      active
                        ? "border border-[#4CE4F2]/55 bg-[#1B2242] text-[#E6FDFF]"
                        : "border border-transparent text-[#A396C6] hover:text-[#F6F2FF]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Skip Intro pill toggle */}
            <button
              type="button"
              aria-pressed={config.skipIntroArg}
              aria-label={t("dash.skipIntro")}
              onClick={() =>
                onUpdateConfig({ ...config, skipIntroArg: !config.skipIntroArg })
              }
              title={t("dash.skipIntro")}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition ${
                config.skipIntroArg
                  ? "border-[#4CE4F2]/45 bg-[#4CE4F2]/12 text-[#8CF1FA]"
                  : "border-[var(--border-subtle)] bg-[#0A0816] text-[#A396C6] hover:text-[#F6F2FF]"
              }`}
            >
              <FastForward className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden min-[1100px]:inline">{t("dash.skipIntroShort")}</span>
            </button>
          </div>
        )}

        {/* Right side: Primary Launch & Preload / Stop actions */}
        <div className="flex items-center gap-2.5">
          {!processStatus.running ? (
            <>
              <button
                type="button"
                disabled={!ready}
                onClick={() => onLaunch(true)}
                title={t("dash.preloadHint")}
                className="dusk-btn-secondary inline-flex h-11 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap"
              >
                <Flame className="h-4 w-4 text-[#FFBE55]" />
                <span>{t("dash.preload")}</span>
              </button>
              <button
                type="button"
                disabled={!ready}
                onClick={() => onLaunch(false)}
                title={ready ? t("dash.idleReady") : t("dash.idleBlocked")}
                className="launch-cta inline-flex h-11 items-center gap-2.5 rounded-lg px-7 font-display text-[19px] font-extrabold tracking-[0.09em] uppercase"
              >
                <Play className="h-4 w-4 fill-current" />
                {t("dash.launch")}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onNavigate("diagnostics")}
                className="dusk-btn-secondary inline-flex h-11 items-center gap-2 rounded-lg px-4 text-xs font-semibold"
              >
                <Terminal className="h-4 w-4 text-[#4CE4F2]" />
                {t("dash.liveLog")}
              </button>
              <button
                type="button"
                onClick={() => void requestStop()}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#FF5C7C]/50 bg-[#3B1224] px-5 text-xs font-semibold text-[#FFD5DE] transition hover:bg-[#521832]"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                {t("dash.stop")}
              </button>
            </>
          )}
        </div>
      </div>
    </footer>
  );
}
