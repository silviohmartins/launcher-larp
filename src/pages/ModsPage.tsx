import { useEffect, useState } from "react";
import {
  Plus,
  Trash2,
  FolderOpen,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Puzzle,
  Save,
} from "lucide-react";
import { useI18n } from "../i18n";
import { api, formatBytes } from "../lib/tauri";
import type { LauncherConfig, ModsOverview } from "../lib/types";
import { PageHeader, SectionCard, StatusPill, TextField, ToggleRow } from "../components/Field";

export function ModsPage({
  config,
  onUpdateConfig,
  onNotify,
}: {
  config: LauncherConfig;
  onUpdateConfig: (next: LauncherConfig) => Promise<void>;
  onNotify: (tone: "ok" | "error" | "info", text: string) => void;
}) {
  const { t } = useI18n();
  const [data, setData] = useState<ModsOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [draftEnv, setDraftEnv] = useState(config.envOptions);

  const load = async () => {
    setLoading(true);
    try {
      setData(await api.getModsOverview());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setDraftEnv(config.envOptions);
  }, [config.envOptions]);

  useEffect(() => {
    load();
  }, [config.larpDir]);

  const handleToggle = async (path: string, enabled: boolean) => {
    try {
      await api.toggleModEnabled(path, enabled);
      await load();
      onNotify("ok", enabled ? "Mod ativado." : "Mod desativado (.disabled).");
    } catch (e) {
      onNotify("error", String(e));
    }
  };

  const handleAdd = async () => {
    const file = await api.pickFile("Selecionar Mod (.dll / .asi)", [
      { name: "Mods LARP", extensions: ["dll", "asi"] },
    ]);
    if (!file) return;
    try {
      await api.installModFile(file);
      await load();
      onNotify("ok", "Mod instalado em Larp\\mods\\.");
    } catch (e) {
      onNotify("error", String(e));
    }
  };

  const handleDelete = async (path: string, name: string) => {
    try {
      await api.removeModFile(path);
      await load();
      onNotify("info", `Mod removido: ${name}`);
    } catch (e) {
      onNotify("error", String(e));
    }
  };

  const saveLoaderFlags = async () => {
    try {
      await onUpdateConfig({ ...config, envOptions: draftEnv });
      onNotify("ok", "Opções do carregador de mods salvas.");
    } catch (e) {
      onNotify("error", String(e));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("mods.title")}
        subtitle={t("mods.subtitle")}
        action={
          <>
            <button
              type="button"
              onClick={handleAdd}
              className="dusk-btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              {t("mods.addMod")}
            </button>
            {data?.modsDir && (
              <button
                type="button"
                onClick={() => api.openPath(data.modsDir, false)}
                className="dusk-btn-secondary inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                mods\
              </button>
            )}
            <button
              type="button"
              onClick={load}
              aria-label={t("common.refresh")}
              className="dusk-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-lg"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </>
        }
      />

      {/* Installed Mods list (hairline-divided, zero nested cards) */}
      <SectionCard title="Mods & Trainers Instalados (.dll / .asi)">
        {!data || data.mods.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border-subtle)] py-8 text-center">
            <Puzzle className="mb-2 h-7 w-7 text-[#7E70A8]" />
            <p className="text-xs text-[#B9AED6]">{t("mods.empty")}</p>
            <p className="mt-1 text-[11px] text-[#9587BA]">
              Exemplos suportados: WorldSmith, Z-ROX, Kerosene e trainers .asi/.dll.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {data.mods.map((mod) => (
              <div
                key={mod.path}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono text-xs font-semibold ${
                        mod.enabled ? "text-[#FAF7FF]" : "text-[#8D80B2] line-through"
                      }`}
                    >
                      {mod.name}.{mod.extension}
                    </span>
                    <StatusPill tone={mod.enabled ? "ok" : "neutral"}>
                      {mod.enabled ? "Ativo" : "Desativado"}
                    </StatusPill>
                    {mod.delegatedToHost && (
                      <span
                        title={`Na v1.3.0+, o larp.exe deixa arquivos .asi nesta pasta para o ${mod.delegatedToHost} carregar, evitando carregamento duplo.`}
                      >
                        <StatusPill tone="info">via {mod.delegatedToHost}</StatusPill>
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#A396C6]">
                    {mod.sourceDir} · {formatBytes(mod.sizeBytes)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggle(mod.path, !mod.enabled)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      mod.enabled
                        ? "border-[var(--border-subtle)] bg-[#1D1736] text-[#DCD4F2] hover:bg-[#271F48]"
                        : "border-[#3CE398]/40 bg-[#3CE398]/12 text-[#64F0B1] hover:bg-[#3CE398]/20"
                    }`}
                  >
                    {mod.enabled ? "Desativar" : "Ativar"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(mod.path, mod.fileName)}
                    className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[#A396C6] transition hover:border-[#FF5C7C]/50 hover:text-[#FF8CA3]"
                    title="Remover arquivo"
                    aria-label={`Remover ${mod.fileName}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* Loader flags */}
      <SectionCard
        title={t("mods.loaderFlags")}
        action={
          <button
            type="button"
            onClick={saveLoaderFlags}
            className="dusk-btn-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
          >
            <Save className="h-3.5 w-3.5" />
            {t("common.save")}
          </button>
        }
      >
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ToggleRow
            label="Z-ROX Controller Hold (Página Compartilhada)"
            badge="LARP_TRAINER=1"
            hint="Pausa D-Pad / A / B / LB / RB no jogo ao navegar menus do trainer Z-ROX."
            checked={draftEnv.trainer}
            onChange={(v) => setDraftEnv((p) => ({ ...p, trainer: v }))}
          />
          <ToggleRow
            label="Boot Limpo (Ignorar todos os Mods)"
            badge="LARP_NO_MODS=1"
            hint="Desativa temporariamente o carregamento de Larp\mods\."
            checked={draftEnv.noMods}
            onChange={(v) => setDraftEnv((p) => ({ ...p, noMods: v }))}
          />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            label="Nome de Processo Simulado para Mods"
            badge="LARP_HOST_NAME"
            mono
            placeholder="ex: host.exe (opcional)"
            hint="Para mods que verificam GetModuleFileNameW no DllMain."
            value={draftEnv.hostName}
            onChange={(v) => setDraftEnv((p) => ({ ...p, hostName: v }))}
          />
          <TextField
            label="DLL Externa do MFG Unlocker (opcional)"
            badge="LARP_MFG_UNLOCKER_DLL"
            mono
            placeholder="vazio = busca automática em mfg\"
            value={draftEnv.mfgUnlockerDll}
            onChange={(v) => setDraftEnv((p) => ({ ...p, mfgUnlockerDll: v }))}
          />
        </div>
      </SectionCard>

      {/* Runtime components */}
      <SectionCard title={t("mods.runtimesTitle")}>
        <div className="grid grid-cols-1 gap-x-6 divide-y divide-[var(--border-subtle)] md:grid-cols-2 md:divide-y-0">
          {data?.runtimes.map((rt) => (
            <div
              key={rt.id}
              className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] py-3 last:border-b-0"
            >
              <div className="flex min-w-0 items-start gap-2.5">
                {rt.installed ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#3CE398]" />
                ) : (
                  <XCircle
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      rt.required ? "text-[#FF5C7C]" : "text-[#8D80B2]"
                    }`}
                  />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F6F2FF]">{rt.name}</div>
                  <div className="mt-0.5 text-[11px] text-[#A396C6]">{rt.details}</div>
                </div>
              </div>
              <StatusPill tone={rt.installed ? "ok" : rt.required ? "error" : "neutral"}>
                {rt.installed
                  ? t("common.installed")
                  : rt.required
                  ? t("common.required")
                  : t("common.optional")}
              </StatusPill>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
