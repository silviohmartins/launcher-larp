import { describe, expect, test } from "bun:test";
import {
  compareVersionStrings,
  hasUpdateAvailable,
  latestReleaseFor,
  parseVersion,
  recommendedAsset,
  relationToInstalled,
} from "../src/lib/version";
import { applyConfigPatch, diffConfig, isPatchEmpty } from "../src/lib/configDraft";
import type { BuildInfo, LauncherConfig, ReleaseInfo } from "../src/lib/types";

const build = (over: Partial<BuildInfo>): BuildInfo => ({
  rawHeader: "",
  version: "",
  channel: "",
  branch: "",
  commit: "",
  sha256: "",
  builtUtc: "",
  shaderCacheImpact: "",
  larpExeExists: true,
  shaderReplaceCount: 0,
  ...over,
});

const rel = (tagName: string, prerelease = false, channels = ["nvidia", "amd", "linux"]): ReleaseInfo => ({
  tagName,
  name: tagName,
  publishedAt: "",
  prerelease,
  body: "",
  htmlUrl: "",
  source: "github",
  shaderCacheImpact: "FULL",
  assets: channels.flatMap((channel) =>
    (["update", "full"] as const).map((kind) => ({
      name: `${tagName}-${channel}-${kind}.zip`,
      downloadUrl: "",
      sizeBytes: 1,
      sha256: "A".repeat(64),
      kind,
      channel,
    }))
  ),
});

describe("parseVersion / compare", () => {
  test("drops channel infixes", () => {
    expect(compareVersionStrings("v1.2.4-amd", "v1.2.4")).toBe(0);
    expect(compareVersionStrings("v1.2.3-amd.2", "v1.2.3")).toBe(0);
    expect(parseVersion("v1.3.0-amd-rc.1")?.pre).toEqual(["rc", 1]);
  });
  test("orders stable above rc and by numbers", () => {
    expect(compareVersionStrings("v1.3.0", "v1.3.0-rc.1")!).toBeGreaterThan(0);
    expect(compareVersionStrings("v1.3.0-rc.2", "v1.3.0-rc.1")!).toBeGreaterThan(0);
    expect(compareVersionStrings("v1.10.0", "v1.9.9")!).toBeGreaterThan(0);
    expect(compareVersionStrings("local", "v1.0.0")).toBeNull();
  });
});

describe("update detection", () => {
  const releases = [rel("v1.3.1-rc.1", true), rel("v1.2.6"), rel("v1.3.0")];
  test("latest ignores list order and prereleases", () => {
    expect(latestReleaseFor(releases, "nvidia", false)?.tagName).toBe("v1.3.0");
    expect(latestReleaseFor(releases, "nvidia", true)?.tagName).toBe("v1.3.1-rc.1");
  });
  test("no false positive for AMD tag vs BUILD.txt version", () => {
    const amd = [rel("v1.2.4-amd", false, ["amd"])];
    expect(hasUpdateAvailable(amd, build({ version: "v1.2.4", channel: "amd" }), "amd", false)).toBe(false);
  });
  test("newer installed build is not an update", () => {
    expect(hasUpdateAvailable(releases, build({ version: "v1.3.0", channel: "nvidia" }), "nvidia", false)).toBe(false);
    expect(hasUpdateAvailable(releases, build({ version: "v1.2.6", channel: "nvidia" }), "nvidia", false)).toBe(true);
  });
  test("relations", () => {
    const b = build({ version: "v1.3.0", channel: "nvidia" });
    expect(relationToInstalled(rel("v1.2.6"), b)).toBe("older");
    expect(relationToInstalled(rel("v1.3.0"), b)).toBe("current");
    expect(relationToInstalled(rel("v1.3.0"), build({ version: "local" }))).toBe("unknown");
  });
  test("FULL for fresh install or channel switch, UPDATE otherwise", () => {
    const r = rel("v1.3.0");
    expect(recommendedAsset(r, build({ larpExeExists: false }), "nvidia")?.kind).toBe("full");
    expect(recommendedAsset(r, build({ version: "v1.2.6", channel: "nvidia" }), "amd")?.kind).toBe("full");
    expect(recommendedAsset(r, build({ version: "v1.2.6", channel: "nvidia" }), "nvidia")?.kind).toBe("update");
  });
});

describe("config draft patch", () => {
  const base = {
    consoleProfile: "series-x",
    totalLaunches: 1,
    envOptions: { hdr: false, noTearing: false },
    customEnv: { A: "1" },
  } as unknown as LauncherConfig;
  test("only changed fields are applied onto the latest config", () => {
    const draft = { ...base, envOptions: { ...base.envOptions, hdr: true } } as LauncherConfig;
    const patch = diffConfig(base, draft);
    expect(patch).toEqual({ envOptions: { hdr: true } } as never);
    const latest = {
      ...base,
      consoleProfile: "series-s",
      totalLaunches: 5,
      envOptions: { hdr: false, noTearing: true },
    } as unknown as LauncherConfig;
    const merged = applyConfigPatch(latest, patch);
    expect(merged.consoleProfile).toBe("series-s");
    expect(merged.totalLaunches).toBe(5);
    expect(merged.envOptions).toEqual({ hdr: true, noTearing: true } as never);
  });
  test("customEnv is replaced whole so removals stick", () => {
    const draft = { ...base, customEnv: {} } as LauncherConfig;
    expect(applyConfigPatch(base, diffConfig(base, draft)).customEnv).toEqual({});
    expect(isPatchEmpty(diffConfig(base, base))).toBe(true);
  });
});
