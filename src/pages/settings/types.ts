import type { Dispatch, SetStateAction } from "react";
import type { LauncherConfig, NativeLarpSettings } from "../../lib/types";

export type SetNative = <K extends keyof NativeLarpSettings>(
  key: K,
  val: NativeLarpSettings[K]
) => void;

export type SetEnv = <K extends keyof LauncherConfig["envOptions"]>(
  key: K,
  val: LauncherConfig["envOptions"][K]
) => void;

export type SetAmd = <K extends keyof LauncherConfig["amdOptions"]>(
  key: K,
  val: LauncherConfig["amdOptions"][K]
) => void;

export type SetDraftCfg = Dispatch<SetStateAction<LauncherConfig>>;
export type SetDraftNative = Dispatch<SetStateAction<NativeLarpSettings>>;

export type Notify = (tone: "ok" | "error" | "info", text: string) => void;
