import { Plus, Sparkles, Trash2 } from "lucide-react";
import { useI18n } from "../../i18n";
import type { LauncherConfig, NativeLarpSettings } from "../../lib/types";
import { SectionCard, SelectField, TextField, ToggleRow } from "../../components/Field";
import type { Notify, SetDraftCfg, SetDraftNative, SetEnv, SetNative } from "./types";

export function PerfTab({
  draftCfg,
  draftNative,
  setN,
  setE,
  setDraftCfg,
  setDraftNative,
  onNotify,
  newEnvKey,
  setNewEnvKey,
  newEnvVal,
  setNewEnvVal,
}: {
  draftCfg: LauncherConfig;
  draftNative: NativeLarpSettings;
  setN: SetNative;
  setE: SetEnv;
  setDraftCfg: SetDraftCfg;
  setDraftNative: SetDraftNative;
  onNotify: Notify;
  newEnvKey: string;
  setNewEnvKey: (v: string) => void;
  newEnvVal: string;
  setNewEnvVal: (v: string) => void;
}) {
  const { t } = useI18n();

  const applyVramPreset = (tier: "6gb" | "8gb" | "12gb" | "16gb") => {
    if (tier === "6gb") {
      setDraftCfg((p) => ({
        ...p,
        consoleProfile: "series-s",
        envOptions: { ...p.envOptions, streamBudgetMb: 1500, keptMipsMb: 256 },
      }));
      setDraftNative((p) => ({
        ...p,
        upscalerMode: "performance",
        textureDetail: "2 levels down",
      }));
    } else if (tier === "8gb") {
      setDraftCfg((p) => ({
        ...p,
        consoleProfile: "series-s",
        envOptions: { ...p.envOptions, streamBudgetMb: 2500, keptMipsMb: 512 },
      }));
      setDraftNative((p) => ({
        ...p,
        upscalerMode: "quality",
        textureDetail: "default",
      }));
    } else if (tier === "12gb") {
      setDraftCfg((p) => ({
        ...p,
        consoleProfile: "series-s",
        envOptions: { ...p.envOptions, streamBudgetMb: 3000, keptMipsMb: 512 },
      }));
      setDraftNative((p) => ({
        ...p,
        upscalerMode: "quality",
        textureDetail: "full",
      }));
    } else {
      setDraftCfg((p) => ({
        ...p,
        consoleProfile: "series-x",
        envOptions: { ...p.envOptions, streamBudgetMb: null, keptMipsMb: null },
      }));
      setDraftNative((p) => ({
        ...p,
        upscalerMode: "quality",
        textureDetail: "full",
      }));
    }
    onNotify("info", t("settings.toast.vramPreset").replace("{tier}", tier.toUpperCase()));
  };

  const addCustomEnv = () => {
    const k = newEnvKey.trim();
    if (!k) return;
    setDraftCfg((p) => ({
      ...p,
      customEnv: { ...p.customEnv, [k]: newEnvVal.trim() },
    }));
    setNewEnvKey("");
    setNewEnvVal("");
  };

  const removeCustomEnv = (k: string) => {
    setDraftCfg((p) => {
      const next = { ...p.customEnv };
      delete next[k];
      return { ...p, customEnv: next };
    });
  };

  return (
    <div className="space-y-5">
      <SectionCard title={t("settings.vramPresetHint")} subtitle={t("settings.perf.vram.subtitle")}>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {(
            [
              ["6gb", "6 GB VRAM", "Series S · 1500 MB"],
              ["8gb", "8–10 GB VRAM", "Series S · 2500 MB"],
              ["12gb", "12 GB VRAM", "Series S · 3000 MB"],
              ["16gb", "16–32 GB VRAM", "Series X · Default"],
            ] as const
          ).map(([tier, title, sub]) => (
            <button
              key={tier}
              type="button"
              onClick={() => applyVramPreset(tier)}
              className="flex flex-col items-start rounded-lg border border-[var(--border-subtle)] bg-[#0E0B1E] p-3 text-left transition hover:border-[#4CE4F2]/55 hover:bg-[#1C1636]"
            >
              <span className="flex items-center gap-1.5 font-display text-sm font-bold tracking-[0.03em] text-[#FAF7FF] uppercase">
                <Sparkles className="h-3.5 w-3.5 text-[#4CE4F2]" />
                {title}
              </span>
              <span className="mt-0.5 font-mono text-[11px] text-[#A396C6]">{sub}</span>
            </button>
          ))}
        </div>
      </SectionCard>

      <SectionCard title={t("settings.perf.memory.title")}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <TextField
            label="Stream Budget (MB)"
            badge="--stream-budget"
            type="number"
            placeholder={t("settings.perf.streamBudget.placeholder")}
            hint={t("settings.perf.streamBudget.hint")}
            value={draftCfg.envOptions.streamBudgetMb?.toString() ?? ""}
            onChange={(v) => setE("streamBudgetMb", v ? Number(v) : null)}
          />
          <TextField
            label="Card Memory Budget (MB)"
            badge="--card-budget"
            type="number"
            placeholder={t("settings.perf.cardBudget.placeholder")}
            hint={t("settings.perf.cardBudget.hint")}
            value={draftCfg.envOptions.cardBudgetMb?.toString() ?? ""}
            onChange={(v) => setE("cardBudgetMb", v ? Number(v) : null)}
          />
          <SelectField
            label={t("settings.perf.threads.label")}
            badge="LARP_PRELOAD_THREADS"
            value={draftCfg.envOptions.preloadThreads}
            onChange={(v) => setE("preloadThreads", v)}
            options={[
              { value: "auto", label: t("settings.perf.threads.auto") },
              { value: "low", label: "Low (25% cores)" },
              { value: "medium", label: "Medium (50% cores)" },
              { value: "high", label: "High (75% cores)" },
              { value: "max", label: "Max (100% cores)" },
              { value: "4", label: "4 workers" },
              { value: "8", label: "8 workers" },
              { value: "12", label: "12 workers" },
              { value: "16", label: "16 workers" },
            ]}
          />
          <TextField
            label={t("settings.perf.pipelineWait.label")}
            badge="LARP_PIPELINE_WAIT_MS"
            type="number"
            placeholder={t("settings.perf.pipelineWait.placeholder")}
            hint={t("settings.perf.pipelineWait.hint")}
            value={draftCfg.envOptions.pipelineWaitMs?.toString() ?? ""}
            onChange={(v) => setE("pipelineWaitMs", v ? Number(v) : null)}
          />
          <TextField
            label={t("settings.perf.keptMips.label")}
            badge="LARP_KEPT_MIPS_MB"
            type="number"
            placeholder={t("settings.perf.keptMips.placeholder")}
            hint={t("settings.perf.keptMips.hint")}
            value={draftCfg.envOptions.keptMipsMb?.toString() ?? ""}
            onChange={(v) => setE("keptMipsMb", v ? Number(v) : null)}
          />
          <SelectField
            label={t("settings.perf.holdPriority.label")}
            badge="LARP_PIPELINE_HOLD_PRIORITY"
            value={draftCfg.envOptions.pipelineHoldPriority}
            onChange={(v) => setE("pipelineHoldPriority", v)}
            options={[
              { value: "below", label: t("settings.perf.holdPriority.below") },
              { value: "normal", label: t("settings.perf.holdPriority.normal") },
            ]}
          />
          <TextField
            label="DirectStorage Workers"
            badge="LARP_DSTORAGE_WORKERS"
            type="number"
            placeholder="auto"
            value={draftCfg.envOptions.dstorageWorkers?.toString() ?? ""}
            onChange={(v) => setE("dstorageWorkers", v ? Number(v) : null)}
          />
          <TextField
            label="DirectStorage Staging (MiB)"
            badge="LARP_DSTORAGE_STAGING_MB"
            type="number"
            placeholder="32 (16–512)"
            value={draftCfg.envOptions.dstorageStagingMb?.toString() ?? ""}
            onChange={(v) => setE("dstorageStagingMb", v ? Number(v) : null)}
          />
          <TextField
            label={t("settings.perf.ramFloor.label")}
            badge="LARP_HOST_RAM_FLOOR_MB"
            type="number"
            placeholder="768"
            value={draftCfg.envOptions.hostRamFloorMb?.toString() ?? ""}
            onChange={(v) => setE("hostRamFloorMb", v ? Number(v) : null)}
          />
          <SelectField
            label={t("settings.perf.stripes.label")}
            badge="LARP_DESCRIPTOR_STRIPES"
            hint={t("settings.perf.stripes.hint")}
            value={draftCfg.envOptions.descriptorStripes}
            onChange={(v) => setE("descriptorStripes", v)}
            options={[
              { value: "0", label: t("settings.perf.stripes.0") },
              { value: "1", label: t("settings.perf.stripes.1") },
              { value: "2", label: t("settings.perf.stripes.2") },
            ]}
          />
          <SelectField
            label={t("settings.perf.hostFloat.label")}
            badge="LARP_HOST_FLOAT"
            hint={t("settings.perf.hostFloat.hint")}
            value={draftCfg.envOptions.hostFloat}
            onChange={(v) => setE("hostFloat", v)}
            options={[
              { value: "0", label: t("settings.perf.hostFloat.0") },
              { value: "1", label: t("settings.perf.hostFloat.1") },
              { value: "3", label: "FMax/FMin + legacy_mul (3)" },
              { value: "5", label: "FMax/FMin + med3 (5)" },
            ]}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ToggleRow
            label={t("settings.perf.keepDrawn.label")}
            badge="LARP_KEEP_DRAWN_PIPELINES"
            hint={t("settings.perf.keepDrawn.hint")}
            checked={draftCfg.envOptions.keepDrawnPipelines}
            onChange={(v) => setE("keepDrawnPipelines", v)}
          />
          <ToggleRow
            label={t("settings.perf.keepWorldLoad.label")}
            badge="LARP_KEEP_WORLD_LOAD=1"
            hint={t("settings.perf.keepWorldLoad.hint")}
            checked={draftCfg.envOptions.keepWorldLoad}
            onChange={(v) => setE("keepWorldLoad", v)}
          />
          <ToggleRow
            label={t("settings.perf.quadPrewarm.label")}
            badge="LARP_QUAD_PREWARM=1"
            hint={t("settings.perf.quadPrewarm.hint")}
            checked={draftCfg.envOptions.quadPrewarm}
            onChange={(v) => setE("quadPrewarm", v)}
          />
          <ToggleRow
            label={t("settings.perf.inlineCopies.label")}
            badge="LARP_INLINE_SMALL_COPIES=1"
            hint={t("settings.perf.inlineCopies.hint")}
            checked={draftCfg.envOptions.inlineSmallCopies}
            onChange={(v) => setE("inlineSmallCopies", v)}
          />
          <ToggleRow
            label={t("settings.perf.keepGraphics.label")}
            badge="64 GB+ RAM"
            hint={t("settings.perf.keepGraphics.hint")}
            checked={draftNative.keepGraphicsPipelines === "on"}
            onChange={(v) => setN("keepGraphicsPipelines", v ? "on" : "off")}
          />
          <ToggleRow
            label="NVAPI CPU-Visible VRAM (CVV)"
            badge="settings.ini"
            hint={t("settings.perf.cvv.hint")}
            checked={draftNative.nvapiCvv === "on"}
            onChange={(v) => setN("nvapiCvv", v ? "on" : "off")}
          />
          <ToggleRow
            label={t("settings.perf.audioLock.label")}
            badge="LARP_AUDIO_LOCK=1"
            hint={t("settings.perf.audioLock.hint")}
            checked={draftCfg.envOptions.audioLock}
            onChange={(v) => setE("audioLock", v)}
          />
          <ToggleRow
            label={t("settings.perf.dspReverb.label")}
            badge="LARP_DSP_REVERB"
            hint={t("settings.perf.dspReverb.hint")}
            checked={draftCfg.envOptions.dspReverb}
            onChange={(v) => setE("dspReverb", v)}
          />
          <ToggleRow
            label={t("settings.perf.textureAt.label")}
            badge="LARP_TEXTURE_AT_CACHE"
            hint={t("settings.perf.textureAt.hint")}
            checked={draftCfg.envOptions.textureAtCache}
            onChange={(v) => setE("textureAtCache", v)}
          />
          <ToggleRow
            label={t("settings.perf.copyMemo.label")}
            badge="LARP_COPY_MEMO"
            hint={t("settings.perf.copyMemo.hint")}
            checked={draftCfg.envOptions.copyMemo}
            onChange={(v) => setE("copyMemo", v)}
          />
          <ToggleRow
            label="Reflex Pre-Tick CPU Sleep"
            badge="LARP_REFLEX_SLEEP"
            hint={t("settings.perf.reflexSleep.hint")}
            checked={draftCfg.envOptions.reflexSleep}
            onChange={(v) => setE("reflexSleep", v)}
          />
          <ToggleRow
            label={t("settings.perf.lockConsole.label")}
            badge="--console"
            hint={t("settings.perf.lockConsole.hint")}
            checked={draftCfg.envOptions.lockConsoleCli}
            onChange={(v) => setE("lockConsoleCli", v)}
          />
        </div>
      </SectionCard>

      {/* Custom Env Vars */}
      <SectionCard
        title={t("settings.perf.customEnv.title")}
        subtitle={t("settings.perf.customEnv.subtitle")}
      >
        <div className="space-y-2">
          {Object.entries(draftCfg.customEnv).map(([k, v]) => (
            <div
              key={k}
              className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] py-2 font-mono text-xs last:border-b-0"
            >
              <span>
                <span className="text-[#4CE4F2]">{k}</span>
                <span className="text-[#8D80B2]"> = </span>
                <span className="text-[#F6F2FF]">{v}</span>
              </span>
              <button
                type="button"
                onClick={() => removeCustomEnv(k)}
                className="rounded p-1 text-[#A396C6] transition hover:text-[#FF5C7C]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2 pt-1">
            <input
              type="text"
              placeholder={t("settings.perf.customEnv.keyPlaceholder")}
              value={newEnvKey}
              onChange={(e) => setNewEnvKey(e.target.value)}
              className="field-control h-9 flex-1 px-3 font-mono text-xs"
            />
            <input
              type="text"
              placeholder={t("settings.perf.customEnv.valuePlaceholder")}
              value={newEnvVal}
              onChange={(e) => setNewEnvVal(e.target.value)}
              className="field-control h-9 flex-1 px-3 font-mono text-xs"
            />
            <button
              type="button"
              onClick={addCustomEnv}
              className="dusk-btn-secondary inline-flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              {t("settings.perf.customEnv.add")}
            </button>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
