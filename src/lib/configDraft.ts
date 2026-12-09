import type { LauncherConfig } from "./types";

/**
 * Only the fields a page actually edited. Nested option groups (`envOptions`,
 * `amdOptions`, `bisectOptions`) carry only their changed keys.
 */
export type ConfigPatch = {
  [K in keyof LauncherConfig]?: LauncherConfig[K] extends Record<string, unknown>
    ? Partial<LauncherConfig[K]>
    : LauncherConfig[K];
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Fields of `draft` that differ from `base` (the config the page started editing from). */
export function diffConfig(base: LauncherConfig, draft: LauncherConfig): ConfigPatch {
  const patch: Record<string, unknown> = {};
  for (const key of Object.keys(draft) as (keyof LauncherConfig)[]) {
    const b = base[key];
    const d = draft[key];
    if (same(b, d)) continue;
    // customEnv is a whole map: replace it as one value so removed keys stay removed.
    if (key !== "customEnv" && isPlainObject(b) && isPlainObject(d)) {
      const sub: Record<string, unknown> = {};
      for (const k of Object.keys(d)) {
        if (!same(b[k], d[k])) sub[k] = d[k];
      }
      patch[key] = sub;
    } else {
      patch[key] = d;
    }
  }
  return patch as ConfigPatch;
}

/** Applies a patch onto the latest config, merging nested option groups key by key. */
export function applyConfigPatch(latest: LauncherConfig, patch: ConfigPatch): LauncherConfig {
  const out: Record<string, unknown> = { ...latest };
  for (const [key, value] of Object.entries(patch)) {
    const cur = out[key];
    if (key !== "customEnv" && isPlainObject(cur) && isPlainObject(value)) {
      out[key] = { ...cur, ...value };
    } else {
      out[key] = value;
    }
  }
  return out as unknown as LauncherConfig;
}

export function isPatchEmpty(patch: ConfigPatch): boolean {
  return Object.values(patch).every(
    (v) => isPlainObject(v) && Object.keys(v).length === 0
  );
}
