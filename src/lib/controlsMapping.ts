export interface BindingDef {
  /** Exact key name written to `controls.ini`. */
  iniKey: string;
  /** i18n key describing the real in-game action (Default Xbox layout). */
  labelKey: string;
  /** Xbox button / axis sent by larp for this `controls.ini` key. */
  xboxButton: string;
  /**
   * True when larp assigns a built-in default if the key is omitted from `controls.ini`.
   * Clearing these keys writes `none` instead of removing the line so larp does not revert to its default.
   */
  hasBuiltinDefault: boolean;
  /** Optional i18n key with extra context (vehicle-only, NumLock, Alt+Enter, etc.). */
  noteKey?: string;
}

export interface BindingGroup {
  title: string;
  items: BindingDef[];
}

/**
 * Grouped by real in-game action rather than legacy `controls.ini` key names.
 * In larp (`mouse.rs` / `controls-and-input.md`), keys map to Xbox buttons whose
 * Default-layout actions differ from the legacy key names:
 * - `crouch` -> LS (L3) = Run / Sprint (on foot), Horn (vehicle)
 * - `sprint` -> A = Jump / Confirm / Handbrake
 * - `reload` -> B = Crouch / Back
 * - `jump`   -> X = Melee
 * - `map`    -> Menu (Start) = Pause
 * - `view`   -> View = Camera / Map
 */
export const BINDING_GROUPS: BindingGroup[] = [
  {
    title: "controls.group.movement",
    items: [
      { iniKey: "move_up", labelKey: "controls.bind.move_up", xboxButton: "Left Stick ↑", hasBuiltinDefault: true },
      { iniKey: "move_down", labelKey: "controls.bind.move_down", xboxButton: "Left Stick ↓", hasBuiltinDefault: true },
      { iniKey: "move_left", labelKey: "controls.bind.move_left", xboxButton: "Left Stick ←", hasBuiltinDefault: true },
      { iniKey: "move_right", labelKey: "controls.bind.move_right", xboxButton: "Left Stick →", hasBuiltinDefault: true },
      { iniKey: "crouch", labelKey: "controls.bind.crouch", xboxButton: "LS (L3)", hasBuiltinDefault: true },
      { iniKey: "sprint", labelKey: "controls.bind.sprint", xboxButton: "A", hasBuiltinDefault: true },
      { iniKey: "reload", labelKey: "controls.bind.reload", xboxButton: "B", hasBuiltinDefault: true },
      { iniKey: "walk", labelKey: "controls.bind.walk", xboxButton: "Left Stick (walk)", hasBuiltinDefault: false, noteKey: "controls.note.walkAlt" },
      { iniKey: "enter_vehicle", labelKey: "controls.bind.enter_vehicle", xboxButton: "Y", hasBuiltinDefault: true },
      { iniKey: "interact", labelKey: "controls.bind.interact", xboxButton: "D-Pad →", hasBuiltinDefault: true },
      { iniKey: "cover", labelKey: "controls.bind.cover", xboxButton: "RB", hasBuiltinDefault: true },
      { iniKey: "look_behind", labelKey: "controls.bind.look_behind", xboxButton: "RS (R3)", hasBuiltinDefault: true },
      { iniKey: "focus", labelKey: "controls.bind.focus", xboxButton: "LS+RS", hasBuiltinDefault: true },
      { iniKey: "view", labelKey: "controls.bind.view", xboxButton: "View", hasBuiltinDefault: true },
    ],
  },
  {
    title: "controls.group.combat",
    items: [
      { iniKey: "shoot_key", labelKey: "controls.bind.shoot_key", xboxButton: "RT", hasBuiltinDefault: true },
      { iniKey: "aim_key", labelKey: "controls.bind.aim_key", xboxButton: "LT", hasBuiltinDefault: true },
      { iniKey: "jump", labelKey: "controls.bind.jump", xboxButton: "X", hasBuiltinDefault: true },
      { iniKey: "melee", labelKey: "controls.bind.melee", xboxButton: "X", hasBuiltinDefault: false },
      { iniKey: "weapon_wheel", labelKey: "controls.bind.weapon_wheel", xboxButton: "LB", hasBuiltinDefault: true },
      { iniKey: "confirm", labelKey: "controls.bind.confirm", xboxButton: "A", hasBuiltinDefault: true },
      { iniKey: "cancel", labelKey: "controls.bind.cancel", xboxButton: "B", hasBuiltinDefault: true },
      { iniKey: "menu", labelKey: "controls.bind.menu", xboxButton: "Menu (Start)", hasBuiltinDefault: true },
      { iniKey: "pause", labelKey: "controls.bind.pause", xboxButton: "Menu (Start)", hasBuiltinDefault: true },
      { iniKey: "map", labelKey: "controls.bind.map", xboxButton: "Menu (Start)", hasBuiltinDefault: true, noteKey: "controls.note.mapStart" },
      { iniKey: "dpad_up", labelKey: "controls.bind.dpad_up", xboxButton: "D-Pad ↑", hasBuiltinDefault: true },
      { iniKey: "dpad_down", labelKey: "controls.bind.dpad_down", xboxButton: "D-Pad ↓", hasBuiltinDefault: true },
      { iniKey: "dpad_left", labelKey: "controls.bind.dpad_left", xboxButton: "D-Pad ←", hasBuiltinDefault: true },
      { iniKey: "dpad_right", labelKey: "controls.bind.dpad_right", xboxButton: "D-Pad →", hasBuiltinDefault: true },
    ],
  },
  {
    title: "controls.group.vehicles",
    items: [
      { iniKey: "handbrake", labelKey: "controls.bind.handbrake", xboxButton: "A (vehicle)", hasBuiltinDefault: true },
      { iniKey: "right_stick_mouse", labelKey: "controls.bind.right_stick_mouse", xboxButton: "Right Stick (mouse)", hasBuiltinDefault: true, noteKey: "controls.note.rightStickMouse" },
      { iniKey: "horn", labelKey: "controls.bind.horn", xboxButton: "LS (vehicle)", hasBuiltinDefault: false, noteKey: "controls.note.vehicleOnly" },
      { iniKey: "radio_wheel", labelKey: "controls.bind.radio_wheel", xboxButton: "D-Pad ← (vehicle)", hasBuiltinDefault: false, noteKey: "controls.note.vehicleOnly" },
      { iniKey: "headlights", labelKey: "controls.bind.headlights", xboxButton: "B (vehicle)", hasBuiltinDefault: false, noteKey: "controls.note.vehicleOnly" },
      { iniKey: "left_stick_drag", labelKey: "controls.bind.left_stick_drag", xboxButton: "Left Stick drag", hasBuiltinDefault: false, noteKey: "controls.note.numlock" },
      { iniKey: "right_stick_drag", labelKey: "controls.bind.right_stick_drag", xboxButton: "Right Stick drag", hasBuiltinDefault: false, noteKey: "controls.note.numlock" },
      { iniKey: "flight_throttle_up", labelKey: "controls.bind.flight_throttle_up", xboxButton: "RT (flight)", hasBuiltinDefault: false, noteKey: "controls.note.numlock" },
      { iniKey: "flight_throttle_down", labelKey: "controls.bind.flight_throttle_down", xboxButton: "LT (flight)", hasBuiltinDefault: false, noteKey: "controls.note.numlock" },
      { iniKey: "flight_pitch_down", labelKey: "controls.bind.flight_pitch_down", xboxButton: "Left Stick ↑ (flight)", hasBuiltinDefault: false, noteKey: "controls.note.numlock" },
      { iniKey: "flight_pitch_up", labelKey: "controls.bind.flight_pitch_up", xboxButton: "Left Stick ↓ (flight)", hasBuiltinDefault: false, noteKey: "controls.note.numlock" },
      { iniKey: "flight_roll_left", labelKey: "controls.bind.flight_roll_left", xboxButton: "Left Stick ← (flight)", hasBuiltinDefault: false, noteKey: "controls.note.numlock" },
      { iniKey: "flight_roll_right", labelKey: "controls.bind.flight_roll_right", xboxButton: "Left Stick → (flight)", hasBuiltinDefault: false, noteKey: "controls.note.numlock" },
      { iniKey: "flight_yaw_left", labelKey: "controls.bind.flight_yaw_left", xboxButton: "X (flight)", hasBuiltinDefault: false, noteKey: "controls.note.numlock" },
      { iniKey: "flight_yaw_right", labelKey: "controls.bind.flight_yaw_right", xboxButton: "B (flight)", hasBuiltinDefault: false, noteKey: "controls.note.numlock" },
      { iniKey: "flight_fire", labelKey: "controls.bind.flight_fire", xboxButton: "RB (flight)", hasBuiltinDefault: false, noteKey: "controls.note.numlock" },
      { iniKey: "flight_gear", labelKey: "controls.bind.flight_gear", xboxButton: "LS (flight)", hasBuiltinDefault: false },
    ],
  },
];

export const BINDING_BY_KEY: Record<string, BindingDef> = Object.fromEntries(
  BINDING_GROUPS.flatMap((g) => g.items.map((item) => [item.iniKey, item]))
);

/** Fallback Windows VK codes by physical `KeyboardEvent.code` when `keyCode` is unavailable (e.g. dead key IME = 229). */
const OEM_CODE_TO_VK: Record<string, number> = {
  Semicolon: 0xba,
  Equal: 0xbb,
  Comma: 0xbc,
  Minus: 0xbd,
  Period: 0xbe,
  Slash: 0xbf,
  Backquote: 0xc0,
  IntlRo: 0xc1,
  BracketLeft: 0xdb,
  Backslash: 0xdc,
  BracketRight: 0xdd,
  Quote: 0xde,
  IntlBackslash: 0xe2,
};

const NAMED_CODES: Record<string, string> = {
  ShiftLeft: "SHIFT",
  ShiftRight: "SHIFT",
  ControlLeft: "CTRL",
  ControlRight: "CTRL",
  AltLeft: "ALT",
  AltRight: "ALT",
  Space: "SPACE",
  Enter: "ENTER",
  NumpadEnter: "ENTER",
  Backspace: "BACKSPACE",
  Tab: "TAB",
  CapsLock: "CAPSLOCK",
  ArrowUp: "UP",
  ArrowDown: "DOWN",
  ArrowLeft: "LEFT",
  ArrowRight: "RIGHT",
  Insert: "INSERT",
  Delete: "DELETE",
  Home: "HOME",
  End: "END",
  PageUp: "PAGEUP",
  PageDown: "PAGEDOWN",
  NumpadAdd: "NUMADD",
  NumpadSubtract: "NUMSUBTRACT",
  NumpadMultiply: "NUMMULTIPLY",
  NumpadDivide: "NUMDIVIDE",
  NumpadDecimal: "NUMDECIMAL",
};

export interface KeyEventLike {
  code: string;
  key: string;
  keyCode?: number;
}

function formatHexVk(vk: number): string {
  return `0x${vk.toString(16).toUpperCase().padStart(2, "0")}`;
}

/**
 * Converts a DOM `KeyboardEvent` into a larp `controls.ini` key token.
 * Layout-independent keys emit readable names (`SHIFT`, `W`, `NUM4`, `F5`), while
 * OEM / punctuation / ABNT2 keys emit their real Windows Virtual-Key hex code
 * (e.g. `0xDC` for ABNT2 `]`) so larp does not misinterpret them with US VK mappings.
 */
export function keyEventToLarpName(e: KeyEventLike): string | null {
  if (e.code === "Escape") return null;
  if (NAMED_CODES[e.code]) return NAMED_CODES[e.code];
  if (/^Numpad[0-9]$/.test(e.code)) return "NUM" + e.code.slice(6);
  if (/^Key[A-Z]$/.test(e.code)) return e.code.slice(3);
  if (/^Digit[0-9]$/.test(e.code)) return e.code.slice(5);
  if (/^F([1-9]|1[0-2])$/.test(e.code)) return e.code;

  // OEM / punctuation / ABNT2 keys: prefer the real Windows VK code from keyCode (excluding 0xE5 VK_PROCESSKEY).
  const vk = typeof e.keyCode === "number" ? e.keyCode : 0;
  const isOemVk = (vk >= 0xba && vk <= 0xdf) || vk === 0xe2;
  if (isOemVk) {
    return formatHexVk(vk);
  }
  if (OEM_CODE_TO_VK[e.code] !== undefined) {
    return formatHexVk(OEM_CODE_TO_VK[e.code]);
  }
  if (vk > 0 && vk <= 0xfe && vk !== 0xe5) {
    return formatHexVk(vk);
  }

  return e.key.length === 1 ? e.key.toUpperCase() : e.code.toUpperCase();
}

export function mouseButtonToLarpName(btn: number): string | null {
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

export function isBindingUnbound(val: string | undefined): boolean {
  const trimmed = (val ?? "").trim().toLowerCase();
  return trimmed === "" || trimmed === "none";
}

/**
 * Value to write when clearing a binding:
 * - `"none"` for keys with a built-in larp default (so larp disables it instead of falling back).
 * - `""` for optional keys (removed from `controls.ini`).
 */
export function clearedBindingValue(iniKey: string): string {
  return BINDING_BY_KEY[iniKey]?.hasBuiltinDefault ? "none" : "";
}

/**
 * Normalizes manual user input (single key, comma-separated keys, hex VK like `0xdc`, or `none`).
 */
export function normalizeManualBinding(raw: string, iniKey: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return clearedBindingValue(iniKey);
  if (trimmed.toLowerCase() === "none") return "none";

  const parts = trimmed
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((token) => {
      if (token.toLowerCase() === "none") return "none";
      const hex = /^0x([0-9a-f]{1,2})$/i.exec(token);
      if (hex) return `0x${hex[1].toUpperCase().padStart(2, "0")}`;
      return token.toUpperCase();
    });

  if (parts.length === 0) return clearedBindingValue(iniKey);
  if (parts.length === 1 && parts[0] === "none") return "none";

  const deduped: string[] = [];
  for (const p of parts) {
    if (p === "none") continue;
    if (!deduped.some((x) => x.toUpperCase() === p.toUpperCase())) {
      deduped.push(p);
    }
  }
  return deduped.length > 0 ? deduped.join(", ") : clearedBindingValue(iniKey);
}

/**
 * Punctuation / symbol tokens that larp resolves using US virtual-key codes,
 * which mismatch ABNT2 and other non-US keyboard layouts (e.g. `]` -> `0xDD`, which is `[` on ABNT2).
 */
const LAYOUT_AMBIGUOUS_TOKENS = new Set([
  "[",
  "]",
  "\\",
  ";",
  "'",
  "`",
  "/",
  "-",
  "=",
  ",",
  ".",
  "~",
  "´",
  "Ç",
]);

export function hasLayoutAmbiguousKey(val: string | undefined): boolean {
  if (!val) return false;
  return val
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .some((token) => LAYOUT_AMBIGUOUS_TOKENS.has(token));
}
