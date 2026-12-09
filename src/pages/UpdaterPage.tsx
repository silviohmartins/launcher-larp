import { useEffect, useMemo, useState } from "react";
import {
  DownloadCloud,
  RefreshCw,
  ShieldCheck,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Package,
} from "lucide-react";
import { useI18n } from "../i18n";
import { api, formatBytes } from "../lib/tauri";
import type {
  BuildInfo,
  HardwareInfo,
  LauncherConfig,
  ProcessStatus,
  ReleaseAssetInfo,
  ReleaseInfo,
  UpdateProgressEvent,
} from "../lib/types";
import { PageHeader, SectionCard, StatusPill } from "../components/Field";

export function UpdaterPage({
  config,
  build,
  hardware,
  processStatus,
  releases,
  updateProgress,
  checking,
  onCheckReleases,
  onUpdateConfig,
  onInstallAsset,
}: {
  config: LauncherConfig;
  build: BuildInfo;
  hardware: HardwareInfo | null;
  processStatus: ProcessStatus;
  releases: ReleaseInfo[];
  updateProgress: UpdateProgressEvent | null;
  checking: boolean;
  onCheckReleases: () => void;
  onUpdateConfig: (next: LauncherConfig) => void;
  onInstallAsset: (asset: ReleaseAssetInfo) => void;
}) {
  const { t } = useI18n();
  const [expandedTag, setExpandedTag] = useState<string | null>(null);
  const [showPrereleases, setShowPrereleases] = useState(false);

  useEffect(() => {
    if (releases.length === 0) {
      onCheckReleases();
    }
  }, []);

  const effectiveChannel: "nvidia" | "amd" = useMemo(() => {
    if (config.updateChannel === "amd") return "amd";
    if (config.updateChannel === "nvidia") return "nvidia";
    return hardware?.primaryGpu?.vendor === "amd" ? "amd" : "nvidia";
  }, [config.updateChannel, hardware]);

  const matchingReleases = useMemo(() => {
    const forChannel = releases.filter((r) => r.assets.some((a) => a.channel === effectiveChannel));
    if (showPrereleases) return forChannel;
    const stables = forChannel.filter((r) => !r.prerelease);
    return stables.length > 0 ? stables : forChannel;
  }, [releases, effectiveChannel, showPrereleases]);

  const prereleaseCount = useMemo(() => {
    return releases.filter(
      (r) => r.prerelease && r.assets.some((a) => a.channel === effectiveChannel)
    ).length;
  }, [releases, effectiveChannel]);

  const isInstalling =
    updateProgress !== null &&
    (updateProgress.stage === "downloading" ||
      updateProgress.stage === "verifying" ||
      updateProgress.stage === "extracting");

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("updater.title")}
        subtitle={t("updater.subtitle")}
        action={
          <button
            type="button"
            onClick={onCheckReleases}
            disabled={checking}
            className="dusk-btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} />
            {t("updater.checkNow")}
          </button>
        }
      />

      {/* Current build + Channel picker */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <SectionCard title={t("updater.current")} className="lg:col-span-7">
          <div className="space-y-2.5 font-mono text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill tone={build.larpExeExists ? "ok" : "error"}>
                {build.version || "Não instalado"}
              </StatusPill>
              <StatusPill tone="neutral">branch: {build.branch || build.channel || "—"}</StatusPill>
              {build.builtUtc && <StatusPill tone="neutral">{build.builtUtc}</StatusPill>}
            </div>
            {build.commit && (
              <div className="text-[11px] text-[#A396C6]">
                Commit: <span className="text-[#E6DFF8]">{build.commit.slice(0, 12)}</span>
              </div>
            )}
            {build.sha256 && (
              <div className="truncate text-[11px] text-[#A396C6]" title={build.sha256}>
                larp.exe SHA-256: <span className="text-[#E6DFF8]">{build.sha256}</span>
              </div>
            )}
          </div>
        </SectionCard>

        <SectionCard title={t("updater.channel")} className="lg:col-span-5">
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[#0A0816] p-1">
            {(
              [
                ["auto", "Auto"],
                ["nvidia", "NVIDIA"],
                ["amd", "AMD"],
              ] as const
            ).map(([ch, label]) => (
              <button
                key={ch}
                type="button"
                onClick={() => onUpdateConfig({ ...config, updateChannel: ch })}
                className={`rounded-md border py-1.5 font-mono text-[11px] font-semibold transition ${
                  config.updateChannel === ch
                    ? "border-[#4CE4F2]/55 bg-[#1B2242] text-[#E6FDFF]"
                    : "border-transparent text-[#A396C6] hover:text-[#F6F2FF]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#A396C6]">
            <span>
              Canal ativo agora:{" "}
              <span className="font-mono font-semibold text-[#4CE4F2]">
                {effectiveChannel === "amd" ? "Windows AMD Radeon" : "Windows NVIDIA"}
              </span>
            </span>
            {prereleaseCount > 0 && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[11px] text-[#CBC2E3]">
                <input
                  type="checkbox"
                  checked={showPrereleases}
                  onChange={(e) => setShowPrereleases(e.target.checked)}
                  className="accent-[#E12D87]"
                />
                Mostrar RCs ({prereleaseCount})
              </label>
            )}
          </div>
        </SectionCard>
      </div>

      {/* Live download / verify / extract progress */}
      {updateProgress && (
        <SectionCard title="Progresso da Atualização" subtitle={updateProgress.message}>
          <div className="space-y-2">
            <div className="tabular-nums flex items-center justify-between font-mono text-xs text-[#D6CEEC]">
              <span className="uppercase">{updateProgress.stage}</span>
              <span>
                {updateProgress.totalBytes > 0
                  ? `${formatBytes(updateProgress.downloadedBytes)} / ${formatBytes(
                      updateProgress.totalBytes
                    )} · `
                  : ""}
                {Math.round(updateProgress.percent)}%
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[#221A40]">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  updateProgress.stage === "done"
                    ? "bg-[#3CE398]"
                    : updateProgress.stage === "error"
                    ? "bg-[#FF5C7C]"
                    : "vice-progress-fill"
                }`}
                style={{ width: `${Math.min(100, Math.max(3, updateProgress.percent))}%` }}
              />
            </div>
          </div>
        </SectionCard>
      )}

      {/* Releases list */}
      <div className="space-y-3.5">
        {matchingReleases.length === 0 && !checking && (
          <SectionCard title="Nenhuma release listada">
            <p className="text-xs text-[#A396C6]">
              Clique em "Verificar Releases" para consultar o GitHub (com fallback automático no
              Codeberg).
            </p>
          </SectionCard>
        )}

        {matchingReleases.map((rel, idx) => {
          const updateAsset = rel.assets.find(
            (a) => a.channel === effectiveChannel && a.kind === "update"
          );
          const fullAsset = rel.assets.find(
            (a) => a.channel === effectiveChannel && a.kind === "full"
          );
          const normVer = (v: string) =>
            v
              .trim()
              .toLowerCase()
              .replace(/^v/, "")
              .replace(/-(amd|nvidia|linux)$/, "");
          const isCurrent = Boolean(
            build.version &&
              build.channel === effectiveChannel &&
              normVer(rel.tagName) === normVer(build.version)
          );
          const impactTone =
            rel.shaderCacheImpact === "NONE"
              ? "ok"
              : rel.shaderCacheImpact === "PARTIAL"
              ? "info"
              : rel.shaderCacheImpact === "FULL"
              ? "warn"
              : "neutral";
          const expanded = expandedTag === rel.tagName || idx === 0;

          return (
            <div key={rel.tagName} className="dusk-surface p-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-xl font-bold tracking-[0.02em] text-[#FAF7FF]">
                      {rel.name || rel.tagName}
                    </h3>
                    <StatusPill tone={idx === 0 ? "rose" : "neutral"}>{rel.tagName}</StatusPill>
                    {rel.prerelease && <StatusPill tone="warn">Pre-release</StatusPill>}
                    {isCurrent && (
                      <StatusPill tone="ok">
                        <CheckCircle2 className="h-3 w-3" />
                        Instalada
                      </StatusPill>
                    )}
                    <StatusPill tone={impactTone}>Cache: {rel.shaderCacheImpact}</StatusPill>
                    <StatusPill tone="neutral">{rel.source}</StatusPill>
                  </div>
                  <div className="tabular-nums font-mono text-[11px] text-[#A396C6]">
                    Publicado em {rel.publishedAt.replace("T", " ").replace("Z", " UTC")}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {updateAsset && (
                    <button
                      type="button"
                      disabled={isInstalling || processStatus.running}
                      onClick={() => onInstallAsset(updateAsset)}
                      className="dusk-btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold"
                    >
                      <DownloadCloud className="h-3.5 w-3.5" />
                      {t("updater.installUpdate")} ({formatBytes(updateAsset.sizeBytes)})
                    </button>
                  )}
                  {fullAsset && (
                    <button
                      type="button"
                      disabled={isInstalling || processStatus.running}
                      onClick={() => onInstallAsset(fullAsset)}
                      className="dusk-btn-secondary inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
                    >
                      <Package className="h-3.5 w-3.5 text-[#4CE4F2]" />
                      FULL ({formatBytes(fullAsset.sizeBytes)})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => api.openExternalUrl(rel.htmlUrl)}
                    className="dusk-btn-secondary flex h-9 w-9 items-center justify-center rounded-lg text-[#BFB3DE]"
                    title="Abrir release no navegador"
                    aria-label="Abrir release no navegador"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {rel.shaderCacheImpact === "FULL" && (
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#FFBE55]/35 bg-[#FFBE55]/10 px-3 py-2 text-xs text-[#FFD182]">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#FFBE55]" />
                  Shader Cache Impact: FULL — a primeira execução após atualizar (ex.: vindo da
                  v1.2.x) recompila os shaders uma vez (seus saves permanecem seguros; atualizações
                  futuras usam cache com escopo).
                </div>
              )}

              {(updateAsset?.sha256 || fullAsset?.sha256) && (
                <div className="mt-2.5 flex items-center gap-1.5 font-mono text-[10.5px] text-[#A396C6]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#3CE398]" />
                  Verificação automática de SHA-256 disponível para este pacote.
                </div>
              )}

              <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
                <button
                  type="button"
                  onClick={() => setExpandedTag(expanded ? null : rel.tagName)}
                  className="text-xs font-semibold text-[#4CE4F2] hover:underline"
                >
                  {expanded ? "Ocultar notas da versão" : "Ver notas da versão"}
                </button>
                {expanded && (
                  <pre className="mt-2 max-h-60 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[var(--border-subtle)] bg-[#0C0919] p-3 font-sans text-xs leading-relaxed text-[#D6CEEC]">
                    {rel.body}
                  </pre>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
