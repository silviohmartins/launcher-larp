import { Sun } from "lucide-react";
import { useI18n } from "../../i18n";
import type { LauncherConfig, NativeLarpSettings } from "../../lib/types";
import { SectionCard, SelectField, TextField, ToggleRow } from "../../components/Field";
import type { Notify, SetDraftNative, SetEnv, SetNative } from "./types";

export function VideoTab({
  draftCfg,
  draftNative,
  setN,
  setE,
  setDraftNative,
  onNotify,
}: {
  draftCfg: LauncherConfig;
  draftNative: NativeLarpSettings;
  setN: SetNative;
  setE: SetEnv;
  setDraftNative: SetDraftNative;
  onNotify: Notify;
}) {
  const { t } = useI18n();

  const applyNvidiaShadowFix = () => {
    setDraftNative((p) => ({
      ...p,
      directionalScreenSpaceShadowQuality: "0",
      rtDirectionalShadows: "low",
      rtLocalShadows: "low",
      shadowSoftShadows: "low",
    }));
    onNotify("info", t("settings.toast.nvidiaShadowFix"));
  };

  return (
    <div className="space-y-5">
      <SectionCard
        title={t("settings.video.output.title")}
        subtitle={t("settings.video.output.subtitle")}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SelectField
            label={t("settings.video.resolution.label")}
            badge="settings.ini"
            value={draftNative.resolution}
            onChange={(v) => setN("resolution", v)}
            options={[
              { value: "default", label: t("settings.video.resolution.default") },
              { value: "3840x2160", label: "3840x2160 (4K)" },
              { value: "2560x1440", label: "2560x1440 (1440p)" },
              { value: "1920x1080", label: "1920x1080 (1080p)" },
              { value: "1664x936", label: "1664x936 (936p)" },
              { value: "1280x720", label: "1280x720 (720p)" },
              { value: "3440x1440", label: "3440x1440 (21:9 Ultrawide)" },
              { value: "5120x1440", label: "5120x1440 (32:9 Super Ultrawide)" },
            ]}
          />
          <SelectField
            label={t("settings.video.windowMode.label")}
            badge="menu_style.ini"
            value={draftNative.menuDisplayMode}
            onChange={(v) => setN("menuDisplayMode", v)}
            options={[
              { value: "borderless", label: t("settings.video.windowMode.borderless") },
              { value: "windowed", label: t("settings.video.windowMode.windowed") },
            ]}
          />
          <SelectField
            label={t("settings.video.fps.label")}
            badge="settings.ini"
            value={draftNative.frameRate}
            onChange={(v) => setN("frameRate", v)}
            options={[
              { value: "default", label: t("settings.video.fps.default") },
              { value: "30", label: "30 FPS" },
              { value: "40", label: "40 FPS" },
              { value: "60", label: "60 FPS" },
              { value: "120", label: t("settings.video.fps.amdBuild").replace("{fps}", "120") },
              { value: "240", label: t("settings.video.fps.amdBuild").replace("{fps}", "240") },
            ]}
          />
          <SelectField
            label="Upscaler"
            badge="settings.ini"
            value={draftNative.upscaler}
            onChange={(v) => setN("upscaler", v)}
            options={[
              { value: "default", label: t("settings.video.autoDlssFsr") },
              { value: "dlss", label: "NVIDIA DLSS" },
              { value: "fsr", label: "AMD FSR (3.1 / 4)" },
              { value: "dittosr", label: "DittoSR" },
              { value: "off", label: t("settings.video.upscaler.off") },
            ]}
          />
          <SelectField
            label={t("settings.video.upscalerMode.label")}
            badge="settings.ini"
            value={draftNative.upscalerMode}
            onChange={(v) => setN("upscalerMode", v)}
            options={[
              { value: "default", label: t("settings.video.upscalerMode.default") },
              { value: "native", label: t("settings.video.upscalerMode.native") },
              { value: "ultra quality", label: "Ultra Quality (0.77x)" },
              { value: "quality", label: "Quality (0.67x)" },
              { value: "balanced", label: "Balanced (0.58x)" },
              { value: "performance", label: "Performance (0.50x)" },
              { value: "ultra performance", label: "Ultra Performance (0.33x)" },
            ]}
          />
          <SelectField
            label={t("settings.video.sharpening.label")}
            badge="settings.ini"
            value={draftNative.upscalerSharpening}
            onChange={(v) => setN("upscalerSharpening", v)}
            options={[
              { value: "default", label: t("settings.video.defaultOff") },
              { value: "off", label: t("settings.opt.off") },
              ...["0.1", "0.2", "0.3", "0.4", "0.5", "0.6", "0.7", "0.8", "0.9", "1"].map(
                (v) => ({ value: v, label: v })
              ),
            ]}
          />
          <SelectField
            label="Frame Generation"
            badge="settings.ini"
            value={draftNative.frameGeneration}
            onChange={(v) => setN("frameGeneration", v)}
            options={[
              { value: "default", label: t("settings.video.defaultOff") },
              { value: "off", label: t("settings.opt.off") },
              { value: "2x", label: "2x" },
              { value: "3x", label: "3x (MFG / MVFG)" },
              { value: "4x", label: "4x (MFG / MVFG)" },
              { value: "5x", label: "5x (MFG / MVFG)" },
              { value: "6x", label: "6x (MFG / MVFG)" },
            ]}
          />
          <SelectField
            label={t("settings.video.frameGenerator.label")}
            badge="settings.ini"
            value={draftNative.frameGenerator}
            onChange={(v) => setN("frameGenerator", v)}
            options={[
              { value: "default", label: t("settings.video.autoDlssFsr") },
              { value: "dlss", label: "NVIDIA DLSS-G" },
              { value: "fsr", label: "AMD FSR FG" },
              { value: "mvfg", label: t("settings.video.frameGenerator.mvfg") },
              { value: "ditto", label: "DittoSR FG" },
            ]}
          />
          <SelectField
            label={t("settings.video.dlssPreset.label")}
            badge="LARP_DLSS_PRESET"
            value={draftCfg.envOptions.dlssPreset}
            onChange={(v) => setE("dlssPreset", v)}
            options={[
              { value: "default", label: t("settings.video.dlssPreset.default") },
              { value: "M", label: t("settings.video.dlssPreset.m") },
              { value: "L", label: "Preset L (Transformer)" },
              { value: "K", label: "Preset K (Transformer)" },
              { value: "J", label: "Preset J (Transformer)" },
              { value: "0", label: t("settings.video.dlssPreset.ngx") },
            ]}
          />
          <SelectField
            label={t("settings.video.fgBackend.label")}
            badge="menu_style.ini"
            value={draftNative.menuFgBackend}
            onChange={(v) => setN("menuFgBackend", v)}
            options={[
              { value: "ngx", label: t("settings.video.fgBackend.ngx") },
              { value: "streamline", label: t("settings.video.fgBackend.streamline") },
            ]}
          />
          <SelectField
            label="NVIDIA Reflex"
            badge="settings.ini"
            value={draftNative.reflex}
            onChange={(v) => setN("reflex", v)}
            options={[
              { value: "default", label: t("settings.video.reflex.default") },
              { value: "off", label: t("settings.opt.off") },
              { value: "on", label: t("common.on") },
              { value: "boost", label: t("settings.video.reflex.boost") },
            ]}
          />
          <SelectField
            label={t("settings.video.texture.label")}
            badge="settings.ini"
            value={draftNative.textureDetail}
            onChange={(v) => setN("textureDetail", v)}
            options={[
              { value: "default", label: t("settings.video.texture.default") },
              { value: "full", label: t("settings.video.texture.full") },
              { value: "1 level down", label: t("settings.video.texture.down1") },
              { value: "2 levels down", label: t("settings.video.texture.down2") },
            ]}
          />
          <SelectField
            label={t("settings.video.exposure.label")}
            badge="settings.ini"
            value={draftNative.exposure}
            onChange={(v) => setN("exposure", v)}
            options={[
              { value: "default", label: t("settings.video.exposure.default") },
              ...[
                "-2.0",
                "-1.5",
                "-1.0",
                "-0.75",
                "-0.5",
                "-0.25",
                "0.0",
                "+0.25",
                "+0.5",
                "+0.75",
                "+1.0",
                "+1.5",
                "+2.0",
              ].map((v) => ({ value: v, label: `${v} EV` })),
            ]}
          />
          <SelectField
            label="Motion Blur"
            badge="settings.ini"
            value={draftNative.motionBlur}
            onChange={(v) => setN("motionBlur", v)}
            options={[
              { value: "default", label: t("settings.opt.gameDefault") },
              { value: "off", label: t("settings.opt.off") },
              { value: "on", label: t("common.on") },
            ]}
          />
          <SelectField
            label={t("settings.video.hudPlacement.label")}
            badge="settings.ini"
            value={draftNative.hudPlacement}
            onChange={(v) => setN("hudPlacement", v)}
            options={[
              { value: "default", label: t("settings.video.hudPlacement.default") },
              { value: "centered", label: t("settings.video.hudPlacement.centered") },
              { value: "screen edges", label: t("settings.video.hudPlacement.edges") },
            ]}
          />
          <SelectField
            label={t("settings.video.hudScale.label")}
            badge="settings.ini"
            value={draftNative.hudScale}
            onChange={(v) => setN("hudScale", v)}
            options={[
              { value: "default", label: t("settings.video.hudScale.default") },
              { value: "50%", label: "50%" },
              { value: "75%", label: "75%" },
              { value: "100%", label: "100%" },
              { value: "125%", label: "125%" },
              { value: "150%", label: "150%" },
            ]}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ToggleRow
            label="MFG Unlocker (2x–6x)"
            badge="menu_style.ini"
            hint={t("settings.video.mfgUnlocker.hint")}
            checked={draftNative.menuMfgUnlocker === "1"}
            onChange={(v) => setN("menuMfgUnlocker", v ? "1" : "0")}
          />
          <ToggleRow
            label={t("settings.video.fgHudless.label")}
            badge="LARP_FG_HUDLESS"
            hint={t("settings.video.fgHudless.hint")}
            checked={draftCfg.envOptions.fgHudless}
            onChange={(v) => setE("fgHudless", v)}
          />
          <ToggleRow
            label={t("settings.video.fgPace.label")}
            badge="LARP_FG_PACE_MADE"
            hint={t("settings.video.fgPace.hint")}
            checked={draftCfg.envOptions.fgPaceMade}
            onChange={(v) => setE("fgPaceMade", v)}
          />
          <ToggleRow
            label={t("settings.video.slfgNoCamera.label")}
            badge="LARP_SLFG_NO_CAMERA=1"
            hint={t("settings.video.slfgNoCamera.hint")}
            checked={draftCfg.envOptions.slfgNoCamera}
            onChange={(v) => setE("slfgNoCamera", v)}
          />
          <ToggleRow
            label={t("settings.video.firstPerson.label")}
            badge="settings.ini"
            checked={draftNative.firstPerson === "on"}
            onChange={(v) => setN("firstPerson", v ? "on" : "off")}
          />
          <ToggleRow
            label={t("settings.video.stretch.label")}
            badge="menu_style.ini"
            hint={t("settings.video.stretch.hint")}
            checked={draftNative.menuStretch === "1"}
            onChange={(v) => setN("menuStretch", v ? "1" : "0")}
          />
          <ToggleRow
            label={t("settings.video.noTearing.label")}
            badge="LARP_NO_TEARING=1"
            hint={t("settings.video.noTearing.hint")}
            checked={draftCfg.envOptions.noTearing}
            onChange={(v) => setE("noTearing", v)}
          />
        </div>
      </SectionCard>

      {/* HDR10 + Intro/Bink + NVIDIA Shadow Fix */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <SectionCard title={t("settings.video.hdr.title")}>
          <div className="space-y-3">
            <ToggleRow
              label={t("settings.video.hdr.label")}
              badge="LARP_HDR=1"
              hint={t("settings.video.hdr.hint")}
              checked={draftCfg.envOptions.hdr}
              onChange={(v) => setE("hdr", v)}
            />
            {draftCfg.envOptions.hdr && (
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  label={t("settings.video.hdr.maxNits")}
                  badge="LARP_HDR_MAX_NITS"
                  type="number"
                  placeholder="EDID (200-10000)"
                  value={draftCfg.envOptions.hdrMaxNits?.toString() ?? ""}
                  onChange={(v) => setE("hdrMaxNits", v ? Number(v) : null)}
                />
                <TextField
                  label={t("settings.video.hdr.paperWhite")}
                  badge="LARP_HDR_PAPER_WHITE"
                  type="number"
                  placeholder="150 (80-500)"
                  value={draftCfg.envOptions.hdrPaperWhite?.toString() ?? ""}
                  onChange={(v) => setE("hdrPaperWhite", v ? Number(v) : null)}
                />
              </div>
            )}
            <ToggleRow
              label={t("settings.video.skipIntro.label")}
              badge="LARP_SKIP_INTRO=1"
              checked={draftCfg.envOptions.skipIntroBink}
              onChange={(v) => setE("skipIntroBink", v)}
            />
            <SelectField
              label={t("settings.video.skipBink.label")}
              badge="LARP_SKIP_BINK"
              value={draftCfg.envOptions.skipBink}
              onChange={(v) => setE("skipBink", v)}
              options={[
                { value: "0", label: t("settings.video.skipBink.none") },
                { value: "1", label: t("settings.video.skipBink.logos") },
                { value: "all", label: t("settings.video.skipBink.all") },
              ]}
            />
          </div>
        </SectionCard>

        <SectionCard
          title={t("settings.video.shadow.title")}
          subtitle={t("settings.video.shadow.subtitle")}
          action={
            <button
              type="button"
              onClick={applyNvidiaShadowFix}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#FFBE55]/40 bg-[#FFBE55]/12 px-2.5 text-[11px] font-semibold text-[#FFD182] transition hover:bg-[#FFBE55]/20"
            >
              <Sun className="h-3.5 w-3.5" />
              {t("settings.nvidiaShadowFix")}
            </button>
          }
        >
          <div className="grid grid-cols-2 gap-3">
            <SelectField
              label="Sun Screen-Space Shadows"
              value={draftNative.directionalScreenSpaceShadowQuality}
              onChange={(v) => setN("directionalScreenSpaceShadowQuality", v)}
              options={[
                { value: "default", label: "default" },
                { value: "0", label: "0 (off)" },
                { value: "1", label: "1" },
                { value: "2", label: "2" },
                { value: "3", label: "3" },
              ]}
            />
            <SelectField
              label="RT Directional Shadows"
              value={draftNative.rtDirectionalShadows}
              onChange={(v) => setN("rtDirectionalShadows", v)}
              options={[
                { value: "default", label: "default" },
                { value: "low", label: "low" },
                { value: "medium", label: "medium" },
                { value: "high", label: "high" },
                { value: "ultra", label: "ultra" },
              ]}
            />
            <SelectField
              label="RT Local Shadows"
              value={draftNative.rtLocalShadows}
              onChange={(v) => setN("rtLocalShadows", v)}
              options={[
                { value: "default", label: "default" },
                { value: "low", label: "low" },
                { value: "medium", label: "medium" },
                { value: "high", label: "high" },
                { value: "ultra", label: "ultra" },
              ]}
            />
            <SelectField
              label="Soft Shadows"
              value={draftNative.shadowSoftShadows}
              onChange={(v) => setN("shadowSoftShadows", v)}
              options={[
                { value: "default", label: "default" },
                { value: "low", label: "low" },
                { value: "medium", label: "medium" },
                { value: "high", label: "high" },
                { value: "ultra", label: "ultra" },
              ]}
            />
            <div className="col-span-2">
              <SelectField
                label={t("settings.video.shadowReplace.label")}
                badge="LARP_NVIDIA_SHADOW_REPLACE"
                hint={t("settings.video.shadowReplace.hint")}
                value={draftCfg.envOptions.nvidiaShadowReplace}
                onChange={(v) => setE("nvidiaShadowReplace", v)}
                options={[
                  { value: "auto", label: t("settings.opt.autoRecommended") },
                  { value: "o3", label: t("settings.video.shadowReplace.o3") },
                  { value: "od", label: t("settings.video.shadowReplace.od") },
                  { value: "0", label: t("settings.video.shadowReplace.off") },
                ]}
              />
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
