import { useEffect, useState } from "react";
import {
  Flame,
  Trash2,
  Shield,
  FolderOpen,
  RefreshCw,
  HardDrive,
  Save,
} from "lucide-react";
import { useI18n } from "../i18n";
import { api, formatBytes } from "../lib/tauri";
import type { CacheOverview, LauncherConfig, ProcessStatus } from "../lib/types";
import { PageHeader, PathField, SectionCard, SelectField, StatusPill } from "../components/Field";
import { useAsk } from "../components/ConfirmDialog";

export function CachePage({
  config,
  processStatus,
  onUpdateConfig,
  onPreloadShaders,
  onNotify,
}: {
  config: LauncherConfig;
  processStatus: ProcessStatus;
  onUpdateConfig: (next: LauncherConfig) => Promise<unknown>;
  onPreloadShaders: () => void;
  onNotify: (tone: "ok" | "error" | "info", text: string) => void;
}) {
  const { t } = useI18n();
  const [data, setData] = useState<CacheOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [customPipelinesDir, setCustomPipelinesDir] = useState(config.pipelineCacheDir);
  const [busy, setBusy] = useState(false);
  const ask = useAsk();
  const locked = processStatus.running || busy;

  /** Runs one destructive cache operation at a time (double clicks are ignored). */
  const runExclusive = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      onNotify("error", String(e));
    } finally {
      setBusy(false);
    }
  };

  const load = async () => {
    setLoading(true);
    try {
      setData(await api.getCacheInfo());
    } catch (e) {
      onNotify("error", String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setCustomPipelinesDir(config.pipelineCacheDir);
  }, [config.pipelineCacheDir]);

  useEffect(() => {
    load();
  }, [config.larpDir, config.pipelineCacheDir]);

  const handleClearWarmManifest = async () => {
    if (processStatus.running) {
      onNotify("error", t("cache.closeGameFirstWarm"));
      return;
    }
    try {
      const removed = await api.clearWarmManifest();
      await load();
      onNotify(
        "ok",
        removed > 0
          ? `${removed} ${t("cache.warmRemoved")}`
          : t("cache.warmNone")
      );
    } catch (e) {
      onNotify("error", String(e));
    }
  };

  const handleDeleteBlob = async (folderName: string, isCurrent: boolean, size: number) => {
    if (processStatus.running) {
      onNotify("error", t("cache.closeGameFirst"));
      return;
    }
    const ok = await ask({
      title: t("cache.confirmDeleteBlobTitle"),
      message: `${folderName} (${formatBytes(size)}). ${
        isCurrent ? t("cache.confirmDeleteBlobCurrent") : t("cache.confirmDeleteBlobOld")
      }`,
      confirmLabel: t("cache.deleteAction"),
      tone: "danger",
    });
    if (!ok) return;
    await runExclusive(async () => {
      await api.removeBlobFolder(folderName);
      await load();
      onNotify("ok", `${t("cache.blobRemoved")}: ${folderName}`);
    });
  };

  const handleClear = async (includeShaders: boolean) => {
    if (processStatus.running) {
      onNotify("error", t("cache.closeGameFirst"));
      return;
    }
    const ok = await ask({
      title: includeShaders ? t("cache.confirmClearAllTitle") : t("cache.confirmClearPipelinesTitle"),
      message: includeShaders
        ? t("cache.confirmClearAllMessage")
        : t("cache.confirmClearPipelinesMessage"),
      confirmLabel: t("cache.deleteAction"),
      tone: "danger",
    });
    if (!ok) return;
    await runExclusive(async () => {
      await api.clearCacheData(includeShaders);
      await load();
      onNotify(
        "ok",
        includeShaders
          ? t("cache.clearedAll")
          : t("cache.clearedPipelines")
      );
    });
  };

  const handleDefender = async (add: boolean) => {
    try {
      await api.setDefenderExclusion(add);
      await load();
      onNotify(
        "ok",
        add
          ? t("cache.defenderAddedToast")
          : t("cache.defenderRemovedToast")
      );
    } catch (e) {
      onNotify("error", String(e));
    }
  };

  const saveCustomPipelinesDir = async () => {
    try {
      await onUpdateConfig({ ...config, pipelineCacheDir: customPipelinesDir.trim() });
      onNotify(
        "ok",
        t("cache.customDirSaved")
      );
    } catch (e) {
      onNotify("error", String(e));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("cache.title")}
        subtitle={t("cache.subtitle")}
        action={
          <>
            <button
              type="button"
              disabled={processStatus.running}
              onClick={onPreloadShaders}
              className="dusk-btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold"
            >
              <Flame className="h-3.5 w-3.5" />
              {t("cache.preloadBtn")}
            </button>
            <button
              type="button"
              onClick={load}
              aria-label={t("common.refresh")}
              className="dusk-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-lg"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </>
        }
      />

      {/* Unified hairline-divided storage strip (single surface, no 5 micro-boxes) */}
      <section className="dusk-surface grid grid-cols-2 divide-y divide-[var(--border-subtle)] lg:grid-cols-5 lg:divide-x lg:divide-y-0">
        {[
          [t("cache.statTotal"), formatBytes(data?.totalSizeBytes ?? 0), "#FF8CC7"],
          [t("cache.statPipelines"), formatBytes(data?.pipelinesSizeBytes ?? 0), "#4CE4F2"],
          [t("cache.statShaders"), formatBytes(data?.shadersSizeBytes ?? 0), "#FFBE55"],
          [
            t("cache.statImages"),
            formatBytes((data?.imagesSizeBytes ?? 0) + (data?.dstorageSizeBytes ?? 0)),
            "#CBC2E3",
          ],
          [
            t("cache.statDrawn"),
            data?.hasDrawnPipelines
              ? `${data.drawnPipelinesCount.toLocaleString()} PSOs`
              : t("cache.notGenerated"),
            "#3CE398",
          ],
        ].map(([label, val, color]) => (
          <div key={label} className="px-4 py-3.5">
            <div className="text-[11px] font-medium text-[#A396C6]">{label}</div>
            <div className="tabular-nums mt-1 font-mono text-[15px] font-bold" style={{ color }}>
              {val}
            </div>
          </div>
        ))}
      </section>

      {/* Custom pipeline cache dir + Defender exclusion */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <SectionCard
          title={t("cache.customDir")}
          subtitle={t("cache.customDirSub")}
          className="lg:col-span-7"
        >
          <div className="space-y-3">
            <PathField
              label={t("cache.customDirLabel")}
              value={customPipelinesDir}
              placeholder={t("cache.customDirPlaceholder")}
              onChange={setCustomPipelinesDir}
              onPick={async () => {
                const dir = await api.pickFolder(t("cache.pickCustomDir"));
                if (dir) setCustomPipelinesDir(dir);
              }}
              onOpen={() => api.openPath(data?.pipelinesDir || customPipelinesDir, false)}
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={saveCustomPipelinesDir}
                className="dusk-btn-secondary inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold"
              >
                <Save className="h-3.5 w-3.5 text-[#FF8CC7]" />
                {t("cache.applyDir")}
              </button>
              {data && (
                <button
                  type="button"
                  onClick={() => api.openPath(data.cacheDir, false)}
                  className="dusk-btn-secondary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-[#4CE4F2]" />
                  {t("cache.openCacheDir")}
                </button>
              )}
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title={t("cache.defenderTitle")}
          subtitle={t("cache.defenderSub")}
          className="lg:col-span-5"
        >
          <div className="space-y-3.5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <span className="flex items-center gap-2 text-xs font-medium text-[#D6CEEC]">
                <Shield className="h-4 w-4 text-[#4CE4F2]" />
                {t("cache.defenderStatus")}
              </span>
              {data?.defenderExcluded === true ? (
                <StatusPill tone="ok">{t("cache.defenderExcluded")}</StatusPill>
              ) : data?.defenderExcluded === false ? (
                <StatusPill tone="warn">{t("cache.defenderNotExcluded")}</StatusPill>
              ) : (
                <StatusPill tone="neutral">{t("cache.defenderUnknown")}</StatusPill>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleDefender(true)}
                className="h-9 rounded-lg border border-[#3CE398]/40 bg-[#3CE398]/12 text-xs font-semibold text-[#64F0B1] transition hover:bg-[#3CE398]/20"
              >
                {t("cache.defenderAddShort")}
              </button>
              <button
                type="button"
                onClick={() => handleDefender(false)}
                className="dusk-btn-secondary h-9 rounded-lg text-xs font-medium"
              >
                {t("cache.defenderRemoveShort")}
              </button>
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Warm Manifest (v1.2.4) */}
      <SectionCard
        title={t("cache.warmTitle")}
        subtitle={t("cache.warmSub")}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-1 flex-wrap items-end gap-3">
            <div className="min-w-[240px] flex-1">
              <SelectField
                label={t("cache.warmMode")}
                badge="LARP_WARM_MANIFEST"
                value={config.envOptions.warmManifest}
                onChange={(v) =>
                  onUpdateConfig({
                    ...config,
                    envOptions: { ...config.envOptions, warmManifest: v },
                  })
                }
                options={[
                  { value: "on", label: t("cache.warmOn") },
                  { value: "verify", label: t("cache.warmVerify") },
                  { value: "0", label: t("cache.warmOff") },
                ]}
              />
            </div>
            <div className="tabular-nums flex h-9 items-center font-mono text-xs text-[#CBC2E3]">
              {data && data.warmManifestCount > 0
                ? `${data.warmManifestCount} ${t("cache.warmFiles")} · ${formatBytes(data.warmManifestBytes)}`
                : t("cache.notGenerated")}
            </div>
          </div>
          <button
            type="button"
            disabled={processStatus.running || !data || data.warmManifestCount === 0}
            onClick={handleClearWarmManifest}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#FFBE55]/40 bg-[#FFBE55]/12 px-3.5 text-xs font-semibold text-[#FFD182] transition hover:bg-[#FFBE55]/20 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t("cache.warmReset")}
          </button>
        </div>
      </SectionCard>

      {/* Per-driver blob folders */}
      <SectionCard
        title={t("cache.driverBlobs")}
        subtitle={t("cache.blobsSub")}
        action={
          <div className="flex gap-2">
            <button
              type="button"
              disabled={locked}
              onClick={() => handleClear(false)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#FFBE55]/40 bg-[#FFBE55]/12 px-3 text-xs font-semibold text-[#FFD182] transition hover:bg-[#FFBE55]/20 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t("cache.clearPipelines")}
            </button>
            <button
              type="button"
              disabled={locked}
              onClick={() => handleClear(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#FF5C7C]/45 bg-[#FF5C7C]/12 px-3 text-xs font-semibold text-[#FF99AE] transition hover:bg-[#FF5C7C]/20 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t("cache.clearAll")}
            </button>
          </div>
        }
      >
        {!data || data.blobFolders.length === 0 ? (
          <div className="flex flex-col items-center py-6 text-center text-xs text-[#A396C6]">
            <HardDrive className="mb-2 h-6 w-6 text-[#7E70A8]" />
            {t("cache.noBlobs")}
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {data.blobFolders.map((bf, idx) => {
              // Folders are sorted newest first; the most recently written non-legacy one
              // belongs to the driver in use now.
              const isCurrent = idx === data.blobFolders.findIndex((x) => !x.isLegacy);
              return (
              <div
                key={bf.name}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-mono text-xs font-semibold text-[#FAF7FF]">
                      {bf.name}
                    </span>
                    {bf.isLegacy && <StatusPill tone="warn">{t("cache.legacy")}</StatusPill>}
                    {isCurrent && <StatusPill tone="ok">{t("cache.currentDriver")}</StatusPill>}
                  </div>
                  <div className="tabular-nums mt-0.5 font-mono text-[11px] text-[#A396C6]">
                    {formatBytes(bf.sizeBytes)} · {bf.fileCount.toLocaleString()} {t("cache.files")} ·{" "}
                    {bf.modifiedAt}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => handleDeleteBlob(bf.name, isCurrent, bf.sizeBytes)}
                  className="dusk-btn-secondary inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium hover:border-[#FF5C7C]/50 hover:text-[#FF99AE] disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t("cache.deleteAction")}
                </button>
              </div>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
