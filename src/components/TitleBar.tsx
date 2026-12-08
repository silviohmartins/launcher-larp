import { useEffect, useState } from "react";
import { Minus, Square, Copy, X } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import gtaLogo from "../assets/gta6-logo.png";
import { useI18n } from "../i18n";
import type { BuildInfo, ProcessStatus } from "../lib/types";

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function TitleBar({
  build,
  processStatus,
}: {
  build: BuildInfo;
  processStatus: ProcessStatus;
}) {
  const { t } = useI18n();
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;
    const win = getCurrentWindow();

    win
      .isMaximized()
      .then(setMaximized)
      .catch(() => {});

    win
      .onResized(async () => {
        try {
          setMaximized(await win.isMaximized());
        } catch {
          // ignore outside native window
        }
      })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  const handleMinimize = () => {
    if (!isTauriRuntime()) return;
    void getCurrentWindow().minimize();
  };

  const handleToggleMaximize = async () => {
    if (!isTauriRuntime()) return;
    const win = getCurrentWindow();
    await win.toggleMaximize();
    setMaximized(await win.isMaximized());
  };

  const handleClose = () => {
    if (!isTauriRuntime()) return;
    void getCurrentWindow().close();
  };

  return (
    <header className="shrink-0 select-none bg-[#0D0A1B]">
      {/* Signature 2px Vice Sunset spectrum crown */}
      <div className="vice-rim" />

      <div
        data-tauri-drag-region
        onDoubleClick={handleToggleMaximize}
        className="flex h-[38px] items-center justify-between border-b border-[var(--border-subtle)] pl-3.5"
      >
        <div
          data-tauri-drag-region
          className="flex min-w-0 items-center gap-2.5"
        >
          <img
            src={gtaLogo}
            alt="Grand Theft Auto VI"
            className="pointer-events-none h-5 w-auto object-contain"
          />
          <span
            data-tauri-drag-region
            className="font-display text-[15px] font-bold tracking-[0.06em] text-[#FAF7FF] uppercase"
          >
            {t("app.name")}
          </span>
          <span className="text-[#594B80]" aria-hidden="true">
            /
          </span>
          <span
            data-tauri-drag-region
            className="truncate text-xs font-medium text-[#B3A6D4]"
          >
            {t("app.subtitle")}
          </span>
          {build.version && (
            <span className="hidden rounded bg-[#1A1432] px-1.5 py-0.5 font-mono text-[10.5px] text-[#C8BEE3] sm:inline-block">
              {build.version}
              {build.channel ? ` · ${build.channel}` : ""}
            </span>
          )}
          {import.meta.env.DEV && !isTauriRuntime() && (
            <span
              className="rounded border border-[#FFBE55]/45 bg-[#FFBE55]/14 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#FFD182]"
              title="Dados sintéticos de pré-visualização fora do runtime Tauri"
            >
              DEV PREVIEW
            </span>
          )}
          {processStatus.running && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E12D87]/45 bg-[#E12D87]/15 px-2 py-0.5 font-mono text-[10.5px] text-[#FF8CC7]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#FF6BB5]" />
              {processStatus.mode === "preloading"
                ? "PRELOAD"
                : `PID ${processStatus.pid}`}
            </span>
          )}
        </div>

        {/* Native-feel custom Windows caption buttons */}
        <div className="flex h-full items-stretch">
          <button
            type="button"
            onClick={handleMinimize}
            aria-label={t("dash.winMinimize")}
            title={t("dash.winMinimize")}
            className="flex w-11 items-center justify-center text-[#B3A6D4] transition hover:bg-[#1E1738] hover:text-white"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleToggleMaximize}
            aria-label={t("dash.winMaximize")}
            title={t("dash.winMaximize")}
            className="flex w-11 items-center justify-center text-[#B3A6D4] transition hover:bg-[#1E1738] hover:text-white"
          >
            {maximized ? (
              <Copy className="h-3.5 w-3.5" />
            ) : (
              <Square className="h-3 w-3" />
            )}
          </button>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t("dash.winClose")}
            title={t("dash.winClose")}
            className="flex w-11 items-center justify-center text-[#B3A6D4] transition hover:bg-[#D92D4E] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
