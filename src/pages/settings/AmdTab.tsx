import { useI18n } from "../../i18n";
import type { LauncherConfig, NativeLarpSettings } from "../../lib/types";
import { SectionCard, SelectField, TextField, ToggleRow } from "../../components/Field";
import type { SetAmd, SetNative } from "./types";

export function AmdTab({
  draftCfg,
  draftNative,
  setN,
  setAmd,
}: {
  draftCfg: LauncherConfig;
  draftNative: NativeLarpSettings;
  setN: SetNative;
  setAmd: SetAmd;
}) {
  const { t } = useI18n();

  return (
    <SectionCard title={t("settings.amd.title")} subtitle={t("settings.amd.subtitle")}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <TextField
          label={t("settings.amd.fsrFg.label")}
          badge="options.ini / LARP_FSR_FG_VERSION"
          placeholder={t("settings.amd.fsrFg.placeholder")}
          hint={t("settings.amd.fsrFg.hint")}
          value={draftCfg.amdOptions.fsrFgVersion}
          onChange={(v) => setAmd("fsrFgVersion", v)}
        />
        <SelectField
          label={t("settings.amd.cores.label")}
          badge="LARP_CORES"
          hint={t("settings.amd.cores.hint")}
          value={draftCfg.amdOptions.cores}
          onChange={(v) => setAmd("cores", v)}
          options={[
            { value: "fast", label: t("settings.amd.cores.fast") },
            { value: "ccd", label: t("settings.amd.cores.ccd") },
            { value: "title", label: t("settings.amd.cores.title") },
            { value: "free", label: t("settings.amd.cores.free") },
          ]}
        />
        <SelectField
          label="No Live Quads"
          badge="LARP_NO_LIVE_QUADS"
          hint={t("settings.amd.noLiveQuads.hint")}
          value={draftCfg.amdOptions.noLiveQuads}
          onChange={(v) => setAmd("noLiveQuads", v)}
          options={[
            { value: "auto", label: t("settings.amd.noLiveQuads.auto") },
            { value: "all", label: t("settings.amd.noLiveQuads.all") },
            { value: "0", label: t("settings.opt.off0") },
          ]}
        />
        <SelectField
          label="Heap First Lane Scalarization"
          badge="LARP_HEAP_FIRST_LANE"
          hint={t("settings.amd.heapFirstLane.hint")}
          value={draftCfg.amdOptions.heapFirstLane}
          onChange={(v) => setAmd("heapFirstLane", v)}
          options={[
            { value: "auto", label: t("settings.amd.heapFirstLane.auto") },
            { value: "1", label: t("settings.opt.on1") },
            { value: "0", label: t("settings.opt.off0") },
          ]}
        />
        <SelectField
          label="Loop Exit & Join Edges"
          badge="LARP_LOOP_EXIT"
          hint={t("settings.amd.loopExit.hint")}
          value={draftCfg.amdOptions.loopExit}
          onChange={(v) => {
            setAmd("loopExit", v);
            setAmd("joinEdges", v);
          }}
          options={[
            { value: "auto", label: t("settings.amd.loopExit.auto") },
            { value: "1", label: t("settings.opt.on1") },
            { value: "0", label: t("settings.opt.off0") },
          ]}
        />
        <SelectField
          label={t("settings.amd.packCopies.label")}
          badge="LARP_PACK_COPIES"
          hint={t("settings.amd.packCopies.hint")}
          value={draftCfg.amdOptions.packCopies}
          onChange={(v) => setAmd("packCopies", v)}
          options={[
            { value: "auto", label: t("settings.amd.packCopies.auto") },
            { value: "1", label: t("settings.amd.packCopies.force") },
            { value: "0", label: t("settings.amd.packCopies.off") },
          ]}
        />
        <SelectField
          label="FSR Auto Exposure Override"
          badge="LARP_FSR_AUTO_EXPOSURE"
          value={draftCfg.amdOptions.fsrAutoExposure}
          onChange={(v) => setAmd("fsrAutoExposure", v)}
          options={[
            { value: "default", label: t("settings.opt.gameDefault") },
            { value: "0", label: t("settings.amd.fsrAutoExposure.off") },
          ]}
        />
        <TextField
          label="FSR Pre-Exposure"
          badge="LARP_FSR_PRE_EXPOSURE"
          placeholder={t("settings.amd.fsrPreExposure.placeholder")}
          value={draftCfg.amdOptions.fsrPreExposure}
          onChange={(v) => setAmd("fsrPreExposure", v)}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <ToggleRow
          label="AMD Radeon Anti-Lag 2"
          badge="settings.ini"
          hint={t("settings.amd.antilag2.hint")}
          checked={
            draftNative.antilag2 === "on" ||
            (draftNative.antilag2 === "default" && draftCfg.amdOptions.antilag2)
          }
          onChange={(v) => {
            setN("antilag2", v ? "on" : "off");
            setAmd("antilag2", false);
          }}
        />
        <ToggleRow
          label={t("settings.amd.ownedSlab.label")}
          badge="LARP_OWNED_SLAB"
          hint={t("settings.amd.ownedSlab.hint")}
          checked={draftCfg.amdOptions.ownedSlab}
          onChange={(v) => setAmd("ownedSlab", v)}
        />
        <ToggleRow
          label="Compiler Guard (amdxc64 crash recovery)"
          badge="LARP_COMPILER_GUARD"
          hint={t("settings.amd.compilerGuard.hint")}
          checked={draftCfg.amdOptions.compilerGuard}
          onChange={(v) => setAmd("compilerGuard", v)}
        />
        <ToggleRow
          label={t("settings.amd.warmBad.label")}
          badge="LARP_WARM_BAD"
          checked={draftCfg.amdOptions.warmBad}
          onChange={(v) => setAmd("warmBad", v)}
        />
        <ToggleRow
          label={t("settings.amd.coherentViews.label")}
          badge="LARP_COHERENT_VIEWS"
          checked={draftCfg.amdOptions.coherentViews}
          onChange={(v) => setAmd("coherentViews", v)}
        />
        <ToggleRow
          label="Even Frame Pacing"
          badge="LARP_EVEN_PACING=1"
          checked={draftCfg.amdOptions.evenPacing}
          onChange={(v) => setAmd("evenPacing", v)}
        />
        <ToggleRow
          label="Defer Discards (RDNA 2 experimental)"
          badge="LARP_DEFER_DISCARDS=1"
          checked={draftCfg.amdOptions.deferDiscards}
          onChange={(v) => setAmd("deferDiscards", v)}
        />
        <ToggleRow
          label={t("settings.amd.glassPrepass.label")}
          badge="LARP_AMD_GLASS_PREPASS=1"
          checked={draftCfg.amdOptions.amdGlassPrepass}
          onChange={(v) => setAmd("amdGlassPrepass", v)}
        />
      </div>
    </SectionCard>
  );
}
