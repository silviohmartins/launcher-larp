import { RefreshCw } from "lucide-react";
import { useI18n } from "../../i18n";
import type { DiscordRpcStatus, LauncherConfig, NativeLarpSettings } from "../../lib/types";
import { SectionCard, SelectField, StatusPill, TextField, ToggleRow } from "../../components/Field";
import type { SetDraftCfg, SetEnv, SetNative } from "./types";

export function OverlayTab({
  draftCfg,
  draftNative,
  setN,
  setE,
  setDraftCfg,
  discordStatus,
  reconnectingDiscord,
  onReconnectDiscord,
}: {
  draftCfg: LauncherConfig;
  draftNative: NativeLarpSettings;
  setN: SetNative;
  setE: SetEnv;
  setDraftCfg: SetDraftCfg;
  discordStatus: DiscordRpcStatus | null;
  reconnectingDiscord: boolean;
  onReconnectDiscord: () => void;
}) {
  const { t } = useI18n();

  return (
    <div className="space-y-5">
      <SectionCard
        title={t("settings.overlay.panel.title")}
        subtitle={t("settings.overlay.panel.subtitle")}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SelectField
            label={t("settings.overlay.language.label")}
            badge="settings.ini"
            value={draftNative.language}
            onChange={(v) => setN("language", v)}
            options={[
              { value: "default", label: t("settings.overlay.language.auto") },
              { value: "pt-BR", label: "Português (Brasil)" },
              { value: "en", label: "English" },
              { value: "es", label: "Español" },
              { value: "de", label: "Deutsch" },
              { value: "fr", label: "Français" },
              { value: "it", label: "Italiano" },
              { value: "pl", label: "Polski" },
              { value: "ru", label: t("settings.overlay.language.ru") },
              { value: "tr", label: "Türkçe" },
              { value: "zh-CN", label: "简体中文" },
              { value: "zh-TW", label: "繁體中文" },
            ]}
          />
          <SelectField
            label={t("settings.overlay.perfOverlay.label")}
            badge="menu_style.ini"
            value={draftNative.menuPerfOverlay}
            onChange={(v) => setN("menuPerfOverlay", v)}
            options={[
              { value: "0", label: t("settings.overlay.perfOverlay.hidden") },
              { value: "mini", label: t("settings.overlay.perfOverlay.mini") },
              { value: "1", label: t("settings.overlay.perfOverlay.full") },
            ]}
          />
          <SelectField
            label={t("settings.overlay.corner.label")}
            badge="menu_style.ini"
            value={draftNative.menuPanelCorner}
            onChange={(v) => setN("menuPanelCorner", v)}
            options={[
              { value: "top-left", label: t("settings.overlay.corner.topLeft") },
              { value: "top-right", label: t("settings.overlay.corner.topRight") },
              { value: "bottom-left", label: t("settings.overlay.corner.bottomLeft") },
              { value: "bottom-right", label: t("settings.overlay.corner.bottomRight") },
            ]}
          />
          <SelectField
            label={t("settings.overlay.scale.label")}
            badge="menu_style.ini"
            value={draftNative.menuPanelScale}
            onChange={(v) => setN("menuPanelScale", v)}
            options={["50", "60", "70", "80", "90", "100", "110", "120", "130", "140", "150"].map(
              (v) => ({ value: v, label: `${v}%` })
            )}
          />
          <SelectField
            label={t("settings.overlay.opacity.label")}
            badge="menu_style.ini"
            value={draftNative.menuPanelOpacity}
            onChange={(v) => setN("menuPanelOpacity", v)}
            options={["0", "25", "50", "75", "100"].map((v) => ({ value: v, label: `${v}%` }))}
          />
          <SelectField
            label={t("settings.overlay.color.label")}
            badge="menu_style.ini"
            value={draftNative.menuPanelColor}
            onChange={(v) => setN("menuPanelColor", v)}
            options={[
              "black",
              "graphite",
              "midnight",
              "navy",
              "petrol",
              "forest",
              "plum",
              "wine",
              "violet",
              "brown",
            ].map((v) => ({ value: v, label: v }))}
          />
          <SelectField
            label={t("settings.overlay.darkTitle.label")}
            badge="LARP_DARK_TITLE"
            value={draftCfg.envOptions.darkTitle}
            onChange={(v) => setE("darkTitle", v)}
            options={[
              { value: "auto", label: t("common.auto") },
              { value: "1", label: t("settings.overlay.darkTitle.always") },
              { value: "0", label: t("settings.overlay.darkTitle.light") },
            ]}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ToggleRow
            label={t("settings.overlay.smallDetail.label")}
            badge="menu_style.ini"
            checked={draftNative.menuPanelSmallDetail === "1"}
            onChange={(v) => setN("menuPanelSmallDetail", v ? "1" : "0")}
          />
          <ToggleRow
            label={t("settings.overlay.advisor.label")}
            badge="menu_style.ini"
            hint={t("settings.overlay.advisor.hint")}
            checked={draftNative.menuAdvisor !== "0"}
            onChange={(v) => {
              setN("menuAdvisor", v ? "1" : "0");
              setE("noAdvisor", false);
            }}
          />
        </div>
      </SectionCard>

      <SectionCard
        title={t("settings.discordTitle")}
        subtitle={t("settings.discordSub")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill
              tone={
                !draftCfg.discordRpcEnabled
                  ? "neutral"
                  : discordStatus?.connected
                    ? "ok"
                    : "warn"
              }
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  !draftCfg.discordRpcEnabled
                    ? "bg-[#8D80B2]"
                    : discordStatus?.connected
                      ? "bg-[#3CE398]"
                      : "bg-[#FFBE55]"
                }`}
              />
              {!draftCfg.discordRpcEnabled
                ? t("settings.discordDisabled")
                : discordStatus?.connected
                  ? t("settings.discordConnected")
                  : t("settings.discordWaiting")}
            </StatusPill>
            {draftCfg.discordRpcEnabled && (
              <button
                type="button"
                onClick={onReconnectDiscord}
                disabled={reconnectingDiscord}
                className="dusk-btn-secondary inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold"
              >
                <RefreshCw
                  className={`h-3 w-3 text-[#4CE4F2] ${reconnectingDiscord ? "animate-spin" : ""}`}
                />
                {t("settings.discordReconnect")}
              </button>
            )}
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ToggleRow
            label={t("settings.discordEnable")}
            badge={`App ${discordStatus?.appId ?? "1580012706105266228"}`}
            hint={t("settings.discordEnableHint")}
            checked={draftCfg.discordRpcEnabled}
            onChange={(v) => setDraftCfg((p) => ({ ...p, discordRpcEnabled: v }))}
          />
          <ToggleRow
            label={t("settings.discordShowIdle")}
            badge="RPC"
            hint={t("settings.discordShowIdleHint")}
            checked={draftCfg.discordRpcShowIdle}
            disabled={!draftCfg.discordRpcEnabled}
            onChange={(v) => setDraftCfg((p) => ({ ...p, discordRpcShowIdle: v }))}
          />
        </div>

        <div className="mt-4 max-w-md">
          <TextField
            label={t("settings.discordLargeImage")}
            badge="Art Asset"
            placeholder="gta6_logo"
            hint={t("settings.discordLargeImageHint")}
            value={draftCfg.discordRpcLargeImage}
            onChange={(v) => setDraftCfg((p) => ({ ...p, discordRpcLargeImage: v }))}
          />
        </div>
      </SectionCard>
    </div>
  );
}
