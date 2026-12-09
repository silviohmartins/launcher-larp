import { useEffect, useMemo, useRef, useState } from "react";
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
  LauncherConfig,
  ProcessStatus,
  ReleaseAssetInfo,
  ReleaseInfo,
  UpdateProgressEvent,
} from "../lib/types";
import { PageHeader, SectionCard, StatusPill } from "../components/Field";
import { useConfirm } from "../components/ConfirmDialog";
import {
  latestReleaseFor,
  recommendedAsset,
  relationToInstalled,
  visibleReleases,
  type Channel,
} from "../lib/version";

const CHANNEL_LABEL: Record<Channel, string> = {
  nvidia: "Windows NVIDIA",
  amd: "Windows AMD Radeon",
  linux: "Linux / Proton",
};

export function UpdaterPage({
  config,
  build,
  processStatus,
  releases,
  updateProgress,
  isInstalling,
  channel,
  checking,
  onCheckReleases,
  onUpdateConfig,
  onInstallAsset,
}: {
  config: LauncherConfig;
  build: BuildInfo;
  processStatus: ProcessStatus;
  releases: ReleaseInfo[];
  updateProgress: UpdateProgressEvent | null;
  isInstalling: boolean;
  channel: Channel;
  checking: boolean;
  onCheckReleases: () => void;
  onUpdateConfig: (next: LauncherConfig) => Promise<unknown>;
  onInstallAsset: (rel: ReleaseInfo, asset: ReleaseAssetInfo, backupSavesFirst: boolean) => void;
}) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const includePre = config.includePrereleases;

  const matchingReleases = useMemo(
    () =>
      visibleReleases(releases, includePre).filter((r) =>
        r.assets.some((a) => a.channel === channel)
      ),
    [releases, channel, includePre]
  );
  const latest = useMemo(
    () => latestReleaseFor(releases, channel, includePre),
    [releases, channel, includePre]
  );
  const prereleaseCount = useMemo(
    () => releases.filter((r) => r.prerelease && r.assets.some((a) => a.channel === channel)).length,
    [releases, channel]
  );

  // First release's notes start open but can be collapsed like the others.
  const [expandedTag, setExpandedTag] = useState<string | null>(null);
  useEffect(() => {
    if (expandedTag === null && latest) setExpandedTag(latest.tagName);
  }, [latest, expandedTag]);

  // Check once on first visit; a failed check is not retried on every visit.
  const checkedOnce = useRef(false);
  useEffect(() => {
    if (!checkedOnce.current && releases.length === 0) {
      checkedOnce.current = true;
      onCheckReleases();
    }
  }, [releases.length, onCheckReleases]);

  const channelSwitch = build.larpExeExists && build.channel !== "" && build.channel !== channel;

  const requestInstall = async (rel: ReleaseInfo, asset: ReleaseAssetInfo) => {
    if (isInstalling || processStatus.running) return;
    const relation = relationToInstalled(rel, build);
    const lines: string[] = [
      `${build.version || t("updater.notInstalled")} → ${rel.tagName} (${CHANNEL_LABEL[channel]})`,
      `${asset.name} · ${formatBytes(asset.sizeBytes)}`,
    ];
    if (relation === "older") lines.push(t("updater.warnDowngrade"));
    if (relation === "current") lines.push(t("updater.warnReinstall"));
    if (channelSwitch && asset.kind !== "full") lines.push(t("updater.warnChannelNeedsFull"));
    if (rel.shaderCacheImpact === "FULL") lines.push(t("updater.warnFullCache"));
    if (asset.kind === "update") lines.push(t("updater.noteLaunchPs1"));
    const { ok, checked } = await confirm({
      title: t("updater.confirmTitle"),
      message: (
        <div className="space-y-1.5">
          {lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      ),
      confirmLabel: t("updater.confirmAction"),
      tone: relation === "older" || relation === "current" ? "danger" : "default",
      checkbox: { label: t("updater.backupSavesFirst"), defaultChecked: true },
    });
    if (ok) onInstallAsset(rel, asset, checked);
  };

  const busy = isInstalling || processStatus.running;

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
                {build.version || t("updater.notInstalled")}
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
          <div
            role="group"
            aria-label={t("updater.channel")}
            className="grid grid-cols-4 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[#0A0816] p-1"
          >
            {(
              [
                ["auto", "Auto"],
                ["nvidia", "NVIDIA"],
                ["amd", "AMD"],
                ["linux", "Linux"],
              ] as const
            ).map(([ch, label]) => (
              <button
                key={ch}
                type="button"
                aria-pressed={config.updateChannel === ch}
                onClick={() => void onUpdateConfig({ ...config, updateChannel: ch })}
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
              {t("updater.activeChannel")}:{" "}
              <span className="font-mono font-semibold text-[#4CE4F2]">{CHANNEL_LABEL[channel]}</span>
            </span>
            {prereleaseCount > 0 && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[11px] text-[#CBC2E3]">
                <input
                  type="checkbox"
                  checked={includePre}
                  onChange={(e) =>
                    void onUpdateConfig({ ...config, includePrereleases: e.target.checked })
                  }
                  className="accent-[#E12D87]"
                />
                {t("updater.showPrereleases")} ({prereleaseCount})
              </label>
            )}
          </div>
          {channelSwitch && (
            <p className="mt-2 text-[11px] text-[#FFD182]">{t("updater.channelSwitchHint")}</p>
          )}
        </SectionCard>
      </div>

      {/* Live download / verify / extract progress */}
      {updateProgress && (
        <SectionCard
          title={t("updater.progress")}
          subtitle={updateProgress.stage === "error" ? undefined : updateProgress.message}
        >
          <div className="space-y-2">
            <div className="tabular-nums flex items-center justify-between font-mono text-xs text-[#D6CEEC]">
              <span className="uppercase">{updateProgress.stage}</span>
              {updateProgress.stage !== "error" && (
                <span>
                  {updateProgress.totalBytes > 0
                    ? `${formatBytes(updateProgress.downloadedBytes)} / ${formatBytes(
                        updateProgress.totalBytes
                      )} · `
                    : ""}
                  {Math.round(updateProgress.percent)}%
                </span>
              )}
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
                style={{
                  width: `${
                    updateProgress.stage === "error"
                      ? 100
                      : Math.min(100, Math.max(3, updateProgress.percent))
                  }%`,
                }}
              />
            </div>
            {updateProgress.stage === "error" && (
              <p role="alert" className="text-xs leading-relaxed text-[#FF99AE]">
                {updateProgress.message}
              </p>
            )}
          </div>
        </SectionCard>
      )}

      {/* Releases list */}
      <div className="space-y-3.5">
        {matchingReleases.length === 0 && !checking && (
          <SectionCard title={t("updater.noReleases")}>
            <p className="text-xs text-[#A396C6]">{t("updater.noReleasesHint")}</p>
          </SectionCard>
        )}

        {matchingReleases.map((rel) => {
          const updateAsset = rel.assets.find((a) => a.channel === channel && a.kind === "update");
          const fullAsset = rel.assets.find((a) => a.channel === channel && a.kind === "full");
          const recommended = recommendedAsset(rel, build, channel);
          const relation = relationToInstalled(rel, build);
          const isCurrent = relation === "current" && !channelSwitch;
          const isLatest = latest?.tagName === rel.tagName;
          // UPDATE over a different channel or an empty folder leaves runtimes missing.
          const updateAllowed = !(channelSwitch || !build.larpExeExists);
          const impactTone =
            rel.shaderCacheImpact === "NONE"
              ? "ok"
              : rel.shaderCacheImpact === "PARTIAL"
              ? "info"
              : rel.shaderCacheImpact === "FULL"
              ? "warn"
              : "neutral";
          const expanded = expandedTag === rel.tagName;
          const assetButton = (asset: ReleaseAssetInfo, primary: boolean) => {
            const isRecommended = recommended?.name === asset.name && relation !== "older";
            const disabled =
              busy || !asset.sha256 || (asset.kind === "update" && !updateAllowed);
            const title = !asset.sha256
              ? t("updater.noShaRefused")
              : asset.kind === "update" && !updateAllowed
              ? t("updater.warnChannelNeedsFull")
              : undefined;
            return (
              <button
                key={asset.name}
                type="button"
                disabled={disabled}
                title={title}
                onClick={() => void requestInstall(rel, asset)}
                className={`${
                  primary || isRecommended ? "dusk-btn-primary px-3.5 font-semibold" : "dusk-btn-secondary px-3 font-medium"
                } inline-flex h-9 items-center gap-1.5 rounded-lg text-xs disabled:opacity-40`}
              >
                {asset.kind === "full" ? (
                  <Package className="h-3.5 w-3.5" />
                ) : (
                  <DownloadCloud className="h-3.5 w-3.5" />
                )}
                {asset.kind === "full" ? t("updater.installFull") : t("updater.installUpdate")} (
                {formatBytes(asset.sizeBytes)})
                {isRecommended && (
                  <span className="ml-1 rounded bg-black/25 px-1 text-[11px] uppercase">
                    {t("updater.recommended")}
                  </span>
                )}
              </button>
            );
          };

          return (
            <div key={rel.tagName} className="dusk-surface p-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-xl font-bold tracking-[0.02em] text-[#FAF7FF]">
                      {rel.name || rel.tagName}
                    </h3>
                    <StatusPill tone={isLatest ? "rose" : "neutral"}>{rel.tagName}</StatusPill>
                    {rel.prerelease && <StatusPill tone="warn">{t("updater.prerelease")}</StatusPill>}
                    {isCurrent && (
                      <StatusPill tone="ok">
                        <CheckCircle2 className="h-3 w-3" />
                        {t("updater.installed")}
                      </StatusPill>
                    )}
                    {relation === "older" && (
                      <StatusPill tone="neutral">{t("updater.olderThanInstalled")}</StatusPill>
                    )}
                    <StatusPill tone={impactTone}>
                      {t("updater.cacheImpact")}: {rel.shaderCacheImpact}
                    </StatusPill>
                    <StatusPill tone="neutral">{rel.source}</StatusPill>
                  </div>
                  <div className="tabular-nums font-mono text-[11px] text-[#A396C6]">
                    {t("updater.publishedAt")} {rel.publishedAt.replace("T", " ").replace("Z", " UTC")}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isCurrent ? (
                    <span className="text-[11px] text-[#A396C6]">{t("updater.alreadyInstalled")}</span>
                  ) : (
                    <>
                      {updateAsset && assetButton(updateAsset, false)}
                      {fullAsset && assetButton(fullAsset, false)}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => api.openExternalUrl(rel.htmlUrl).catch(() => {})}
                    className="dusk-btn-secondary flex h-9 w-9 items-center justify-center rounded-lg text-[#BFB3DE]"
                    title={t("updater.openInBrowser")}
                    aria-label={t("updater.openInBrowser")}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {rel.shaderCacheImpact === "FULL" && (
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#FFBE55]/35 bg-[#FFBE55]/10 px-3 py-2 text-xs text-[#FFD182]">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#FFBE55]" />
                  {t("updater.warnFullCache")}
                </div>
              )}

              {updateAsset?.sha256 || fullAsset?.sha256 ? (
                <div className="mt-2.5 flex items-center gap-1.5 font-mono text-[10.5px] text-[#A396C6]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#3CE398]" />
                  {t("updater.shaAvailable")}
                </div>
              ) : (
                <div className="mt-2.5 flex items-center gap-1.5 font-mono text-[10.5px] text-[#FFD182]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {t("updater.noShaRefused")}
                </div>
              )}

              <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setExpandedTag(expanded ? "" : rel.tagName)}
                  className="text-xs font-semibold text-[#4CE4F2] hover:underline"
                >
                  {expanded ? t("updater.hideNotes") : t("updater.showNotes")}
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
