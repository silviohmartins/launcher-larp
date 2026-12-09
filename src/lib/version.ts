import type {
  BuildInfo,
  HardwareInfo,
  LauncherConfig,
  ReleaseAssetInfo,
  ReleaseInfo,
} from "./types";

export type Channel = "nvidia" | "amd" | "linux";

export interface ParsedVersion {
  major: number;
  minor: number;
  patch: number;
  /** Prerelease identifiers after the channel infix is removed, e.g. ["rc", 1]. Empty = stable. */
  pre: (string | number)[];
}

const CHANNEL_INFIXES = new Set(["amd", "nvidia", "linux", "windows"]);

/**
 * Parses LarpCity tags and BUILD.txt versions such as `v1.3.0`, `v1.2.4-amd`,
 * `v1.3.0-amd-rc.1`, `v1.3.0-linux-rc.1` or `v1.2.3-amd.2`. Channel words are
 * dropped wherever they appear so the same release compares equal across channels.
 */
export function parseVersion(raw: string): ParsedVersion | null {
  const m = raw.trim().toLowerCase().match(/^v?(\d+)\.(\d+)\.(\d+)(?:[-.+](.*))?$/);
  if (!m) return null;
  const rest = (m[4] ?? "")
    .split(/[-.+]/)
    .filter((part) => part && !CHANNEL_INFIXES.has(part));
  // A bare number left after a channel word (`-amd.2`) is a channel rebuild, not a prerelease.
  const hasPreWord = rest.some((p) => !/^\d+$/.test(p));
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    pre: hasPreWord ? rest.map((p) => (/^\d+$/.test(p) ? Number(p) : p)) : [],
  };
}

/** Semver-style comparison: negative if a < b, 0 if equal, positive if a > b. */
export function compareVersions(a: ParsedVersion, b: ParsedVersion): number {
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;
  if (a.patch !== b.patch) return a.patch - b.patch;
  // A stable release ranks above any prerelease of the same version.
  if (a.pre.length === 0 || b.pre.length === 0) return b.pre.length - a.pre.length;
  const n = Math.max(a.pre.length, b.pre.length);
  for (let i = 0; i < n; i++) {
    const x = a.pre[i];
    const y = b.pre[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (x === y) continue;
    if (typeof x === "number" && typeof y === "number") return x - y;
    if (typeof x === "number") return -1;
    if (typeof y === "number") return 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

export function compareVersionStrings(a: string, b: string): number | null {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa || !pb) return null;
  return compareVersions(pa, pb);
}

/** Installed build channel first; GPU vendor only when nothing is installed yet. */
export function resolveChannel(
  config: LauncherConfig | null,
  build: BuildInfo,
  hardware: HardwareInfo | null
): Channel {
  const pref = config?.updateChannel;
  if (pref === "nvidia" || pref === "amd" || pref === "linux") return pref;
  if (build.channel === "nvidia" || build.channel === "amd" || build.channel === "linux") {
    return build.channel;
  }
  return hardware?.primaryGpu?.vendor === "amd" ? "amd" : "nvidia";
}

export function visibleReleases(releases: ReleaseInfo[], includePrereleases: boolean) {
  return releases.filter((r) => includePrereleases || !r.prerelease);
}

/** Newest release (by version, not list order) that ships an asset for `channel`. */
export function latestReleaseFor(
  releases: ReleaseInfo[],
  channel: Channel,
  includePrereleases: boolean
): ReleaseInfo | undefined {
  let best: { rel: ReleaseInfo; v: ParsedVersion } | undefined;
  for (const rel of visibleReleases(releases, includePrereleases)) {
    if (!rel.assets.some((a) => a.channel === channel)) continue;
    const v = parseVersion(rel.tagName);
    if (!v) continue;
    if (!best || compareVersions(v, best.v) > 0) best = { rel, v };
  }
  return best?.rel;
}

export type ReleaseRelation = "newer" | "current" | "older" | "unknown";

export function relationToInstalled(rel: ReleaseInfo, build: BuildInfo): ReleaseRelation {
  if (!build.larpExeExists || !build.version || build.version === "local") return "unknown";
  const cmp = compareVersionStrings(rel.tagName, build.version);
  if (cmp === null) return "unknown";
  return cmp > 0 ? "newer" : cmp === 0 ? "current" : "older";
}

/**
 * FULL when nothing is installed or the channel changes (only FULL ships `bin\dlss`,
 * `binsr` and the other runtimes); UPDATE otherwise.
 */
export function recommendedAsset(
  rel: ReleaseInfo,
  build: BuildInfo,
  channel: Channel
): ReleaseAssetInfo | undefined {
  const forChannel = rel.assets.filter((a) => a.channel === channel);
  const full = forChannel.find((a) => a.kind === "full");
  const update = forChannel.find((a) => a.kind === "update");
  const needsFull = !build.larpExeExists || (build.channel !== "" && build.channel !== channel);
  return needsFull ? full ?? update : update ?? full;
}

export function hasUpdateAvailable(
  releases: ReleaseInfo[],
  build: BuildInfo,
  channel: Channel,
  includePrereleases: boolean
): boolean {
  const latest = latestReleaseFor(releases, channel, includePrereleases);
  if (!latest || !build.larpExeExists) return false;
  if (build.channel && build.channel !== channel) return true;
  return relationToInstalled(latest, build) === "newer";
}
