import { useEffect, useRef, useState } from "react";
import { Save, Gamepad2, Keyboard, Sparkles, Plus, X } from "lucide-react";
import { useI18n } from "../i18n";
import { api } from "../lib/tauri";
import type { ControlsConfig, LauncherConfig, NativeLarpSettings } from "../lib/types";
import { diffConfig, isPatchEmpty, type ConfigPatch } from "../lib/configDraft";
import { PageHeader, SectionCard, SelectField, TextField, ToggleRow } from "../components/Field";

const BINDING_GROUPS: { title: string; keys: [string, string][] }[] = [
  {
    title: "controls.group.movement",
    keys: [
      ["move_up", "controls.bind.move_up"],
      ["move_down", "controls.bind.move_down"],
      ["move_left", "controls.bind.move_left"],
      ["move_right", "controls.bind.move_right"],
      ["sprint", "controls.bind.sprint"],
      ["jump", "controls.bind.jump"],
      ["crouch", "controls.bind.crouch"],
      ["walk", "controls.bind.walk"],
      ["enter_vehicle", "controls.bind.enter_vehicle"],
      ["interact", "controls.bind.interact"],
      ["cover", "controls.bind.cover"],
      ["look_behind", "controls.bind.look_behind"],
      ["focus", "controls.bind.focus"],
      ["view", "controls.bind.view"],
    ],
  },
  {
    title: "controls.group.combat",
    keys: [
      ["shoot_key", "controls.bind.shoot_key"],
      ["aim_key", "controls.bind.aim_key"],
      ["reload", "controls.bind.reload"],
      ["melee", "controls.bind.melee"],
      ["weapon_wheel", "controls.bind.weapon_wheel"],
      ["confirm", "controls.bind.confirm"],
      ["cancel", "controls.bind.cancel"],
      ["menu", "controls.bind.menu"],
      ["pause", "controls.bind.pause"],
      ["map", "controls.bind.map"],
      ["dpad_up", "controls.bind.dpad_up"],
      ["dpad_down", "controls.bind.dpad_down"],
      ["dpad_left", "controls.bind.dpad_left"],
      ["dpad_right", "controls.bind.dpad_right"],
    ],
  },
  {
    title: "controls.group.vehicles",
    keys: [
      ["handbrake", "controls.bind.handbrake"],
      ["right_stick_mouse", "controls.bind.right_stick_mouse"],
      ["horn", "controls.bind.horn"],
      ["radio_wheel", "controls.bind.radio_wheel"],
      ["headlights", "controls.bind.headlights"],
      ["left_stick_drag", "controls.bind.left_stick_drag"],
      ["right_stick_drag", "controls.bind.right_stick_drag"],
      ["flight_throttle_up", "controls.bind.flight_throttle_up"],
      ["flight_throttle_down", "controls.bind.flight_throttle_down"],
      ["flight_pitch_down", "controls.bind.flight_pitch_down"],
      ["flight_pitch_up", "controls.bind.flight_pitch_up"],
      ["flight_roll_left", "controls.bind.flight_roll_left"],
      ["flight_roll_right", "controls.bind.flight_roll_right"],
      ["flight_yaw_left", "controls.bind.flight_yaw_left"],
      ["flight_yaw_right", "controls.bind.flight_yaw_right"],
      ["flight_fire", "controls.bind.flight_fire"],
      ["flight_gear", "controls.bind.flight_gear"],
    ],
  },
];

function keyEventToLarpName(e: KeyboardEvent): string | null {
  if (e.code === "Escape") return null;
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") return "SHIFT";
  if (e.code === "ControlLeft" || e.code === "ControlRight") return "CTRL";
  if (e.code === "AltLeft" || e.code === "AltRight") return "ALT";
  if (e.code === "Space") return "SPACE";
  if (e.code === "Enter") return "ENTER";
  if (e.code === "Backspace") return "BACKSPACE";
  if (e.code === "Tab") return "TAB";
  if (e.code === "CapsLock") return "CAPSLOCK";
  if (e.code === "ArrowUp") return "UP";
  if (e.code === "ArrowDown") return "DOWN";
  if (e.code === "ArrowLeft") return "LEFT";
  if (e.code === "ArrowRight") return "RIGHT";
  if (e.code === "NumpadAdd") return "NUMADD";
  if (e.code === "NumpadSubtract") return "NUMSUBTRACT";
  if (e.code.startsWith("Numpad") && e.code.length === 7) return "NUM" + e.code.slice(6);
  if (e.code.startsWith("Key")) return e.code.slice(3).toUpperCase();
  if (e.code.startsWith("Digit")) return e.code.slice(5);
  if (e.code.startsWith("F") && /^F\d{1,2}$/.test(e.code)) return e.code;
  return e.key.length === 1 ? e.key.toUpperCase() : e.code.toUpperCase();
}

function mouseButtonToLarpName(btn: number): string | null {
  switch (btn) {
    case 0:
      return "MOUSE1";
    case 2:
      return "MOUSE2";
    case 1:
      return "MOUSE3";
    case 3:
      return "MOUSE4";
    case 4:
      return "MOUSE5";
    default:
      return null;
  }
}

export function ControlsPage({
  config,
  native,
  controls,
  onSaveControlsAll,
  onDirtyChange,
  onNotify,
}: {
  config: LauncherConfig;
  native: NativeLarpSettings;
  controls: ControlsConfig;
  onSaveControlsAll: (
    patch: ConfigPatch,
    nextNative: NativeLarpSettings,
    nextControls: ControlsConfig
  ) => Promise<LauncherConfig>;
  onDirtyChange: (dirty: boolean) => void;
  onNotify: (tone: "ok" | "error" | "info", text: string) => void;
}) {
  const { t } = useI18n();
  const [draftCfg, setDraftCfg] = useState(config);
  const [draftNative, setDraftNative] = useState(native);
  const [draftCtrl, setDraftCtrl] = useState(controls);
  // Snapshot this page started editing from; saving sends only the difference.
  const baseRef = useRef({ cfg: config, native, ctrl: controls });
  const dirty =
    !isPatchEmpty(diffConfig(baseRef.current.cfg, draftCfg)) ||
    JSON.stringify(baseRef.current.native) !== JSON.stringify(draftNative) ||
    JSON.stringify(baseRef.current.ctrl) !== JSON.stringify(draftCtrl);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);
  const [capturing, setCapturing] = useState<{ key: string; append: boolean } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!capturing) return;
    const applyMapped = (mapped: string) => {
      setDraftCtrl((p) => {
        const current = (p.bindings[capturing.key] ?? "").trim();
        let nextVal = mapped;
        if (capturing.append && current && current.toLowerCase() !== "none") {
          const parts = current
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
          if (!parts.some((x) => x.toUpperCase() === mapped.toUpperCase())) {
            parts.push(mapped);
          }
          nextVal = parts.join(", ");
        }
        return {
          ...p,
          profile: "custom",
          bindings: { ...p.bindings, [capturing.key]: nextVal },
        };
      });
    };
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const mapped = keyEventToLarpName(e);
      if (mapped) applyMapped(mapped);
      setCapturing(null);
    };
    const onMouse = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const mapped = mouseButtonToLarpName(e.button);
      if (mapped) applyMapped(mapped);
      setCapturing(null);
    };
    const onContext = (e: MouseEvent) => e.preventDefault();

    window.addEventListener("keydown", onKey, true);
    window.addEventListener("mousedown", onMouse, true);
    window.addEventListener("contextmenu", onContext, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("mousedown", onMouse, true);
      window.removeEventListener("contextmenu", onContext, true);
    };
  }, [capturing]);

  const loadPreset = async (preset: "modern" | "classic") => {
    const p = await api.getControlsPreset(preset);
    setDraftCtrl((cur) => ({
      ...cur,
      profile: p.profile,
      keyboardDriving: p.keyboardDriving,
      bindings: p.bindings,
    }));
    onNotify(
      "info",
      t("controls.presetApplied").replace("{name}", preset === "classic" ? "Classic PC" : "Modern PC")
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await onSaveControlsAll(
        diffConfig(baseRef.current.cfg, draftCfg),
        draftNative,
        draftCtrl
      );
      baseRef.current = { cfg: saved, native: draftNative, ctrl: draftCtrl };
      setDraftCfg(saved);
      onNotify("ok", t("controls.saved"));
    } catch (e) {
      onNotify("error", String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("controls.title")}
        subtitle={t("controls.subtitle")}
        action={
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="dusk-btn-primary inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "..." : t("common.save")}
          </button>
        }
      />

      {/* Mode & Prompts + DualSense — stacked full-width sections with wide 3-column fields so zero option labels truncate */}
      <div className="space-y-5">
        <SectionCard
          title={t("controls.mouseSection")}
          subtitle={t("controls.mouseSectionHint")}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label={t("controls.inputMode")}
              badge="menu_style.ini"
              value={draftNative.menuControls}
              onChange={(v) => setDraftNative((p) => ({ ...p, menuControls: v }))}
              options={[
                { value: "auto", label: t("controls.opt.inputAuto") },
                { value: "mnk", label: t("controls.opt.inputMnk") },
                { value: "pad", label: t("controls.opt.inputPad") },
              ]}
            />
            <SelectField
              label={t("controls.prompts")}
              badge="menu_style.ini"
              value={draftNative.menuPrompts}
              onChange={(v) => setDraftNative((p) => ({ ...p, menuPrompts: v }))}
              options={[
                { value: "auto", label: t("common.auto") },
                { value: "keys", label: t("controls.opt.promptsKeys") },
                { value: "xbox", label: "Xbox (A/B/X/Y)" },
                { value: "playstation", label: "PlayStation (× ○ □ △)" },
              ]}
            />
            <SelectField
              label={t("controls.mouseCamera")}
              badge="LARP_MOUSE_CAMERA"
              value={draftCfg.envOptions.mouseCamera}
              onChange={(v) =>
                setDraftCfg((p) => ({ ...p, envOptions: { ...p.envOptions, mouseCamera: v } }))
              }
              options={[
                { value: "direct", label: t("controls.opt.cameraDirect") },
                { value: "stick", label: t("controls.opt.cameraStick") },
              ]}
            />
            <SelectField
              label={t("controls.vehicleAutoCenter")}
              badge="controls.ini"
              value={draftCtrl.vehicleAutoCenter}
              onChange={(v) => setDraftCtrl((p) => ({ ...p, vehicleAutoCenter: v }))}
              options={[
                { value: "1", label: t("controls.opt.autoCenterOn") },
                { value: "auto", label: t("controls.opt.autoCenterAuto") },
                { value: "0", label: t("controls.opt.autoCenterOff") },
              ]}
            />
            <SelectField
              label={t("controls.mapMouse")}
              badge="LARP_MAP_MOUSE"
              value={draftCfg.envOptions.mapMouse}
              onChange={(v) =>
                setDraftCfg((p) => ({ ...p, envOptions: { ...p.envOptions, mapMouse: v } }))
              }
              options={[
                { value: "on", label: t("controls.opt.mapMouseOn") },
                { value: "wheel", label: t("controls.opt.mapMouseWheel") },
                { value: "0", label: t("controls.opt.offZero") },
              ]}
            />
            <TextField
              label={t("controls.sensitivity")}
              badge="controls.ini"
              value={draftCtrl.sensitivity}
              placeholder="1.0"
              onChange={(v) => setDraftCtrl((p) => ({ ...p, sensitivity: v }))}
            />
            <TextField
              label={t("controls.adsSensitivity")}
              badge="controls.ini"
              value={draftCtrl.adsSensitivity}
              placeholder="1.0 (0.1–2.0)"
              onChange={(v) => setDraftCtrl((p) => ({ ...p, adsSensitivity: v }))}
            />
          </div>
          <div className="mt-4 grid grid-cols-1 gap-1.5 border-t border-[var(--border-subtle)] pt-3.5 md:grid-cols-2">
            <ToggleRow
              label={t("controls.keyboardDriving")}
              badge="keyboard_driving"
              hint={t("controls.keyboardDrivingHint")}
              checked={draftCtrl.keyboardDriving}
              onChange={(v) => setDraftCtrl((p) => ({ ...p, keyboardDriving: v }))}
            />
            <ToggleRow
              label={t("controls.mapWheelInvert")}
              badge="LARP_MAP_WHEEL_INVERT"
              checked={draftCfg.envOptions.mapWheelInvert}
              onChange={(v) =>
                setDraftCfg((p) => ({
                  ...p,
                  envOptions: { ...p.envOptions, mapWheelInvert: v },
                }))
              }
            />
            <ToggleRow
              label={t("controls.invertY")}
              checked={draftCtrl.invertY}
              onChange={(v) => setDraftCtrl((p) => ({ ...p, invertY: v }))}
            />
            <ToggleRow
              label={t("controls.wheelInvert")}
              checked={draftCtrl.wheelInvert}
              onChange={(v) => setDraftCtrl((p) => ({ ...p, wheelInvert: v }))}
            />
            <ToggleRow
              label={t("controls.lmbMelee")}
              badge="lmb_melee"
              checked={draftCtrl.lmbMelee}
              onChange={(v) => setDraftCtrl((p) => ({ ...p, lmbMelee: v }))}
            />
            <ToggleRow
              label={t("controls.flightMouse")}
              badge="flight_mouse"
              checked={draftCtrl.flightMouse}
              onChange={(v) => setDraftCtrl((p) => ({ ...p, flightMouse: v }))}
            />
          </div>
        </SectionCard>

        <SectionCard
          title={t("controls.dualsenseSection")}
          subtitle={t("controls.dualsenseSectionHint")}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SelectField
                label={t("controls.dsTriggers")}
                badge="menu_style.ini"
                value={draftNative.menuDsTriggers}
                onChange={(v) => setDraftNative((p) => ({ ...p, menuDsTriggers: v }))}
                options={[
                  { value: "auto", label: t("controls.opt.dsTriggersAuto") },
                  { value: "1", label: t("controls.opt.forceOn1") },
                  { value: "0", label: t("controls.opt.disabled0") },
                ]}
              />
              <SelectField
                label={t("controls.dsTriggerStrength")}
                badge="menu_style.ini"
                value={draftNative.menuDsTriggerStrength}
                onChange={(v) => setDraftNative((p) => ({ ...p, menuDsTriggerStrength: v }))}
                options={[
                  { value: "strong", label: t("controls.opt.strengthStrong") },
                  { value: "medium", label: t("controls.opt.strengthMedium") },
                  { value: "weak", label: t("controls.opt.strengthWeak") },
                  { value: "off", label: t("controls.opt.strengthOff") },
                ]}
              />
              <SelectField
                label={t("controls.dsHaptics")}
                badge="menu_style.ini"
                value={draftNative.menuDsHaptics}
                onChange={(v) => setDraftNative((p) => ({ ...p, menuDsHaptics: v }))}
                options={[
                  { value: "auto", label: t("controls.opt.hapticsAuto") },
                  { value: "1", label: t("controls.opt.enabled1") },
                  { value: "0", label: t("controls.opt.disabled0") },
                ]}
              />
              <SelectField
                label={t("controls.hapticsGain")}
                badge="menu_style.ini"
                value={draftNative.menuHapticsGain}
                onChange={(v) => setDraftNative((p) => ({ ...p, menuHapticsGain: v }))}
                options={[
                  { value: "0", label: "0 dB" },
                  { value: "4", label: "+4 dB" },
                  { value: "6", label: "+6 dB" },
                  { value: "8", label: t("controls.opt.gain8Default") },
                  { value: "10", label: "+10 dB" },
                  { value: "12", label: "+12 dB" },
                  { value: "14", label: "+14 dB" },
                ]}
              />
              <SelectField
                label={t("controls.dsTouchpad")}
                badge="LARP_DS_TOUCHPAD"
                value={draftCfg.envOptions.dsTouchpad}
                onChange={(v) =>
                  setDraftCfg((p) => ({ ...p, envOptions: { ...p.envOptions, dsTouchpad: v } }))
                }
                options={[
                  { value: "auto", label: t("controls.opt.touchpadAuto") },
                  { value: "map", label: t("controls.opt.touchpadMap") },
                  { value: "split", label: t("controls.opt.touchpadSplit") },
                  { value: "0", label: t("controls.opt.disabled0") },
                ]}
              />
              <SelectField
                label={t("controls.dsTriggerRumble")}
                badge="LARP_DS_TRIGGER_RUMBLE"
                value={draftCfg.envOptions.dsTriggerRumble}
                onChange={(v) =>
                  setDraftCfg((p) => ({
                    ...p,
                    envOptions: { ...p.envOptions, dsTriggerRumble: v },
                  }))
                }
                options={[
                  { value: "dynamic", label: t("controls.opt.rumbleDynamic") },
                  { value: "wall", label: t("controls.opt.rumbleWall") },
                ]}
              />
              <div className="space-y-1.5">
                <span className="flex items-center justify-between text-xs font-medium text-[#D6CEEC]">
                  <span>{t("controls.lightbar")}</span>
                  <span className="rounded bg-[#211A3D] px-1.5 py-0.5 font-mono text-[10px] text-[#BFB3DE]">
                    menu_style.ini
                  </span>
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(["dynamic", "off", "blue", "red", "amber", "magenta", "white"] as const).map(
                    (preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setDraftNative((p) => ({ ...p, menuDsLightbar: preset }));
                          setDraftCfg((p) => ({
                            ...p,
                            envOptions: { ...p.envOptions, dsLightbar: "" },
                          }));
                        }}
                        className={`rounded-md border px-2 py-1.5 font-mono text-[10.5px] transition ${
                          !draftCfg.envOptions.dsLightbar && draftNative.menuDsLightbar === preset
                            ? "border-[#E12D87] bg-[#E12D87]/20 text-white"
                            : "border-[var(--border-subtle)] bg-[#0C0919] text-[#A396C6] hover:text-white"
                        }`}
                      >
                        {preset === "dynamic" ? "dyn" : preset}
                      </button>
                    )
                  )}
                </div>
              </div>
              <TextField
                label={t("controls.dsLightbarHex")}
                badge="LARP_DS_LIGHTBAR"
                placeholder={t("controls.dsLightbarHexPlaceholder")}
                value={draftCfg.envOptions.dsLightbar}
                onChange={(v) =>
                  setDraftCfg((p) => ({ ...p, envOptions: { ...p.envOptions, dsLightbar: v } }))
                }
              />
          </div>
        </SectionCard>

        <SectionCard
          title={t("controls.switchProSection")}
          subtitle={t("controls.switchProSectionHint")}
        >
          <ToggleRow
            label={t("controls.switchProLayout")}
            badge="SDL_GAMECONTROLLERCONFIG"
            hint={t("controls.switchProLayoutHint")}
            checked={draftCfg.envOptions.sdlSwitchProNintendoLayout}
            onChange={(v) =>
              setDraftCfg((p) => ({
                ...p,
                envOptions: { ...p.envOptions, sdlSwitchProNintendoLayout: v },
              }))
            }
          />
        </SectionCard>
      </div>

      {/* Visual controls.ini keybind editor */}
      <SectionCard
        title={t("controls.bindingsSection")}
        subtitle={t("controls.bindingsHint")
          .replace("{path}", draftCtrl.path || "Larp\\controls.ini")
          .replace("{profile}", draftCtrl.profile.toUpperCase())}
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => loadPreset("modern")}
              className="dusk-btn-secondary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
            >
              <Keyboard className="h-3.5 w-3.5 text-[#4CE4F2]" />
              {t("controls.presetModern")}
            </button>
            <button
              type="button"
              onClick={() => loadPreset("classic")}
              className="dusk-btn-secondary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#FFBE55]" />
              {t("controls.presetClassic")}
            </button>
          </div>
        }
      >
        {capturing && (
          <div className="mb-4 flex items-center justify-between rounded-lg border border-[#E12D87]/60 bg-[#E12D87]/15 px-4 py-3 text-xs font-semibold text-white">
            <span className="flex items-center gap-2">
              <Gamepad2 className="h-4 w-4 animate-pulse text-[#FF8CC7]" />
              {t("controls.capturePrompt")} ({capturing.key}
              {capturing.append ? ` + ${t("controls.alternative")}` : ""})
            </span>
            <button
              type="button"
              onClick={() => setCapturing(null)}
              aria-label={t("controls.cancelCapture")}
              className="rounded p-0.5 text-[#FFC5E3] hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="space-y-6">
          {BINDING_GROUPS.map((group) => (
            <div key={group.title}>
              <h4 className="mb-2.5 font-display text-sm font-bold tracking-[0.06em] text-[#CBC2E3] uppercase">
                {t(group.title)}
              </h4>
              <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                {group.keys.map(([key, labelKey]) => {
                  const val = draftCtrl.bindings[key] ?? "";
                  const active = capturing?.key === key;
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] py-2"
                    >
                      <span className="truncate text-xs text-[#D6CEEC]" title={key}>
                        {t(labelKey)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setCapturing({ key, append: false })}
                          className={`min-w-[82px] rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                            active
                              ? "border-[#E12D87] bg-[#E12D87]/25 text-white"
                              : val
                              ? "border-[#3C306B] bg-[#0D0A1B] text-[#FAF7FF] hover:border-[#E12D87]/60"
                              : "border-dashed border-[var(--border-subtle)] bg-transparent text-[#8D80B2] hover:text-[#CBC2E3]"
                          }`}
                        >
                          {active ? "..." : val || t("controls.unbound")}
                        </button>
                        {val && val.toLowerCase() !== "none" && (
                          <button
                            type="button"
                            onClick={() => setCapturing({ key, append: true })}
                            title={t("controls.addAltKey")}
                            className="rounded p-1 text-[#8D80B2] transition hover:text-[#4CE4F2]"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        )}
                        {val && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftCtrl((p) => ({
                                ...p,
                                profile: "custom",
                                bindings: { ...p.bindings, [key]: "" },
                              }))
                            }
                            title={t("controls.clearKey")}
                            className="rounded p-1 text-[#8D80B2] transition hover:text-[#FF5C7C]"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
