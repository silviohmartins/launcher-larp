import {
  Play,
  Sliders,
  Gamepad2,
  Puzzle,
  HardDrive,
  Flame,
  DownloadCloud,
  Terminal,
  ExternalLink,
  Globe,
  Cpu,
} from "lucide-react";
import { useI18n } from "../i18n";
import type {
  BuildInfo,
  HardwareInfo,
  HealthReport,
  PageId,
  ProcessStatus,
} from "../lib/types";
import { api } from "../lib/tauri";

const NAV_ITEMS: { id: PageId; labelKey: string; icon: typeof Play }[] = [
  { id: "dashboard", labelKey: "nav.dashboard", icon: Play },
  { id: "settings", labelKey: "nav.settings", icon: Sliders },
  { id: "controls", labelKey: "nav.controls", icon: Gamepad2 },
  { id: "mods", labelKey: "nav.mods", icon: Puzzle },
  { id: "saves", labelKey: "nav.saves", icon: HardDrive },
  { id: "cache", labelKey: "nav.cache", icon: Flame },
  { id: "updater", labelKey: "nav.updater", icon: DownloadCloud },
  { id: "diagnostics", labelKey: "nav.diagnostics", icon: Terminal },
];

export function Sidebar({
  active,
  onSelect,
  build,
  hardware,
  health,
  processStatus,
  hasUpdate,
  healthErrors,
}: {
  active: PageId;
  onSelect: (p: PageId) => void;
  build: BuildInfo;
  hardware: HardwareInfo | null;
  health: HealthReport | null;
  processStatus: ProcessStatus;
  hasUpdate: boolean;
  healthErrors: number;
}) {
  const { t, lang, setLang } = useI18n();
  const primaryGpu = hardware?.primaryGpu;
  const vramLabel =
    primaryGpu && primaryGpu.vramMb > 0
      ? `${(primaryGpu.vramMb / 1024).toFixed(0)} GB`
      : "—";

  return (
    <aside className="flex h-full w-[232px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-rail)] select-none">
      {/* Primary navigation rail */}
      <nav aria-label="Primary" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={`group flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-[13.5px] font-medium transition ${
                isActive
                  ? "border-[#5D4299] bg-[#21193F] text-[#FFFFFF] shadow-[0_6px_16px_-10px_rgba(225,45,135,0.45)]"
                  : "border-transparent text-[#B1A4D1] hover:bg-[#191330] hover:text-[#F6F2FF]"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  isActive
                    ? "text-[#FF8CC7]"
                    : "text-[#8A7CB0] group-hover:text-[#D5CBEF]"
                }`}
              />
              <span className="flex-1 truncate">{t(item.labelKey)}</span>

              {item.id === "dashboard" && healthErrors > 0 && (
                <span className="tabular-nums flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF5C7C]/20 px-1.5 font-mono text-[10.5px] font-semibold text-[#FF8BA2]">
                  {healthErrors}
                </span>
              )}
              {item.id === "updater" && hasUpdate && (
                <span
                  className="h-2 w-2 rounded-full bg-[#4CE4F2]"
                  title="Atualização disponível"
                />
              )}
              {item.id === "diagnostics" && processStatus.running && (
                <span
                  className="h-2 w-2 animate-pulse rounded-full bg-[#FF6BB5]"
                  title="Processo ativo"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Compact Hardware & Runtime Telemetry Strip (hairline-separated, no nested box) */}
      <div className="border-t border-[var(--border-subtle)] px-4 py-3.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#C8BEE3]">
          <span className="inline-flex items-center gap-1.5">
            <Cpu className="h-3.5 w-3.5 text-[#4CE4F2]" />
            {primaryGpu ? primaryGpu.vendor.toUpperCase() : "GPU"}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 font-mono text-[10.5px] ${
              health?.readyToLaunch ? "text-[#3CE398]" : "text-[#FFBE55]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                health?.readyToLaunch ? "bg-[#3CE398]" : "bg-[#FFBE55]"
              }`}
            />
            {health?.readyToLaunch
              ? lang === "pt-BR"
                ? "Pronto"
                : "Ready"
              : lang === "pt-BR"
              ? "Atenção"
              : "Check"}
          </span>
        </div>

        <div
          className="mt-1.5 truncate font-mono text-[11.5px] font-medium text-[#F4EFFF]"
          title={primaryGpu?.name}
        >
          {primaryGpu ? primaryGpu.name : t("common.loading")}
        </div>

        <div className="mt-1.5 flex items-center justify-between font-mono text-[10.5px] text-[#A396C6]">
          <span className="tabular-nums">VRAM {vramLabel}</span>
          <span className="tabular-nums text-[#4CE4F2]">
            {primaryGpu?.vendor === "nvidia" && hardware?.nvShaderHeapMb != null
              ? `Heap ${hardware.nvShaderHeapMb}M`
              : build.version || "—"}
          </span>
        </div>
      </div>

      {/* Footer utility controls — locked to h-[68px] to align seamlessly with LaunchDock */}
      <div className="flex h-[68px] shrink-0 items-center gap-2 border-t border-[var(--border-subtle)] px-3">
        <button
          type="button"
          onClick={() => setLang(lang === "pt-BR" ? "en" : "pt-BR")}
          className="dusk-btn-secondary flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg font-mono text-[11px] font-medium"
          title="Switch language / Trocar idioma"
        >
          <Globe className="h-3.5 w-3.5 text-[#4CE4F2]" />
          {lang === "pt-BR" ? "PT-BR" : "EN-US"}
        </button>
        <button
          type="button"
          onClick={() => api.openExternalUrl("https://github.com/larpcity/larp")}
          className="dusk-btn-secondary flex h-8 items-center justify-center gap-1.5 rounded-lg px-2.5 font-mono text-[11px] font-medium"
          title="GitHub: larpcity/larp"
        >
          GitHub
          <ExternalLink className="h-3 w-3 text-[#A396C6]" />
        </button>
      </div>
    </aside>
  );
}
