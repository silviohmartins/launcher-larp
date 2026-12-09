import { describe, expect, test } from "bun:test";
import {
  BINDING_BY_KEY,
  BINDING_GROUPS,
  clearedBindingValue,
  hasLayoutAmbiguousKey,
  isBindingUnbound,
  keyEventToLarpName,
  normalizeManualBinding,
} from "../src/lib/controlsMapping";
import { ptBR_controls } from "../src/i18n/pt-BR.controls";
import { en_controls } from "../src/i18n/en.controls";

describe("controls mapping metadata and i18n", () => {
  test("maps legacy controls.ini keys to real larp Xbox buttons and labels", () => {
    expect(BINDING_BY_KEY.crouch.xboxButton).toBe("LS (L3)");
    expect(ptBR_controls[BINDING_BY_KEY.crouch.labelKey]).toContain("Correr");
    expect(en_controls[BINDING_BY_KEY.crouch.labelKey]).toContain("Run");

    expect(BINDING_BY_KEY.sprint.xboxButton).toBe("A");
    expect(ptBR_controls[BINDING_BY_KEY.sprint.labelKey]).toContain("Pular");
    expect(en_controls[BINDING_BY_KEY.sprint.labelKey]).toContain("Jump");

    expect(BINDING_BY_KEY.reload.xboxButton).toBe("B");
    expect(ptBR_controls[BINDING_BY_KEY.reload.labelKey]).toContain("Agachar");
    expect(en_controls[BINDING_BY_KEY.reload.labelKey]).toContain("Crouch");

    expect(BINDING_BY_KEY.jump.xboxButton).toBe("X");
    expect(ptBR_controls[BINDING_BY_KEY.jump.labelKey]).toContain("Melee");
    expect(en_controls[BINDING_BY_KEY.jump.labelKey]).toContain("Melee");

    expect(BINDING_BY_KEY.map.xboxButton).toBe("Menu (Start)");
    expect(ptBR_controls[BINDING_BY_KEY.map.labelKey]).toContain("Pausa");
    expect(en_controls[BINDING_BY_KEY.map.labelKey]).toContain("Pause");

    expect(BINDING_BY_KEY.view.xboxButton).toBe("View");
    expect(ptBR_controls[BINDING_BY_KEY.view.labelKey]).toContain("Mapa");
    expect(en_controls[BINDING_BY_KEY.view.labelKey]).toContain("Map");
  });

  test("covers all 45 controls.ini bindings with translations in pt-BR and en", () => {
    const allItems = BINDING_GROUPS.flatMap((g) => g.items);
    expect(allItems.length).toBe(45);
    for (const item of allItems) {
      expect(ptBR_controls[item.labelKey]).toBeTruthy();
      expect(en_controls[item.labelKey]).toBeTruthy();
      if (item.noteKey) {
        expect(ptBR_controls[item.noteKey]).toBeTruthy();
        expect(en_controls[item.noteKey]).toBeTruthy();
      }
    }
  });
});

describe("keyEventToLarpName (ABNT2 & standard keys)", () => {
  test("maps standard layout-independent keys to named larp tokens", () => {
    expect(keyEventToLarpName({ code: "Escape", key: "Escape", keyCode: 27 })).toBeNull();
    expect(keyEventToLarpName({ code: "ShiftLeft", key: "Shift", keyCode: 16 })).toBe("SHIFT");
    expect(keyEventToLarpName({ code: "ControlRight", key: "Control", keyCode: 17 })).toBe("CTRL");
    expect(keyEventToLarpName({ code: "Space", key: " ", keyCode: 32 })).toBe("SPACE");
    expect(keyEventToLarpName({ code: "KeyQ", key: "q", keyCode: 81 })).toBe("Q");
    expect(keyEventToLarpName({ code: "Numpad4", key: "4", keyCode: 100 })).toBe("NUM4");
    expect(keyEventToLarpName({ code: "NumpadAdd", key: "+", keyCode: 107 })).toBe("NUMADD");
  });

  test("captures ABNT2 punctuation keys using real Windows VK hex codes", () => {
    // ABNT2 ']' (next to Enter) -> Backslash physical key, Windows VK_OEM_5 = 0xDC (220)
    expect(keyEventToLarpName({ code: "Backslash", key: "]", keyCode: 220 })).toBe("0xDC");
    // ABNT2 '[' -> BracketRight physical key, Windows VK_OEM_6 = 0xDD (221)
    expect(keyEventToLarpName({ code: "BracketRight", key: "[", keyCode: 221 })).toBe("0xDD");
    // ABNT2 'ç' -> Semicolon physical key, Windows VK_OEM_1 = 0xBA (186)
    expect(keyEventToLarpName({ code: "Semicolon", key: "ç", keyCode: 186 })).toBe("0xBA");
    // ABNT2 '/' -> IntlRo physical key, Windows VK_ABNT_C1 = 0xC1 (193)
    expect(keyEventToLarpName({ code: "IntlRo", key: "/", keyCode: 193 })).toBe("0xC1");
    // Dead key reporting VK_PROCESSKEY (229) falls back to OEM code map
    expect(keyEventToLarpName({ code: "BracketLeft", key: "Dead", keyCode: 229 })).toBe("0xDB");
  });
});

describe("manual editing, clearing and ABNT2 warning", () => {
  test("writes none when clearing built-in default keys and empty string for optional keys", () => {
    expect(clearedBindingValue("map")).toBe("none");
    expect(clearedBindingValue("interact")).toBe("none");
    expect(clearedBindingValue("radio_wheel")).toBe("");
    expect(clearedBindingValue("walk")).toBe("");
    expect(isBindingUnbound("none")).toBe(true);
    expect(isBindingUnbound("")).toBe(true);
    expect(isBindingUnbound("0xDC")).toBe(false);
  });

  test("normalizes hex VK codes, multi-key lists and none", () => {
    expect(normalizeManualBinding("0xdc", "radio_wheel")).toBe("0xDC");
    expect(normalizeManualBinding("v, m, V", "view")).toBe("V, M");
    expect(normalizeManualBinding("NONE", "map")).toBe("none");
    expect(normalizeManualBinding("   ", "map")).toBe("none");
    expect(normalizeManualBinding("   ", "radio_wheel")).toBe("");
  });

  test("flags layout-ambiguous raw punctuation tokens but accepts hex VK codes", () => {
    expect(hasLayoutAmbiguousKey("]")).toBe(true);
    expect(hasLayoutAmbiguousKey("Q, [")).toBe(true);
    expect(hasLayoutAmbiguousKey("0xDC")).toBe(false);
    expect(hasLayoutAmbiguousKey("V, M")).toBe(false);
    expect(hasLayoutAmbiguousKey("none")).toBe(false);
  });
});
