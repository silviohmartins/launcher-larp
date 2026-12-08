import { useEffect, useState } from "react";
import {
  Archive,
  RotateCcw,
  FolderOpen,
  RefreshCw,
  ArrowRightLeft,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { useI18n } from "../i18n";
import { api, formatBytes } from "../lib/tauri";
import type { SavesOverview } from "../lib/types";
import { PageHeader, SectionCard, StatusPill } from "../components/Field";

export function SavesPage({
  onNotify,
}: {
  onNotify: (tone: "ok" | "error" | "info", text: string) => void;
}) {
  const { t } = useI18n();
  const [data, setData] = useState<SavesOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setData(await api.getSavesInfo());
    } catch (e) {
      onNotify("error", String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleBackup = async () => {
    setBusy(true);
    try {
      const item = await api.backupSaves(label.trim() || undefined);
      setLabel("");
      await load();
      onNotify("ok", `Backup criado: ${item.fileName}`);
    } catch (e) {
      onNotify("error", String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (zipPath: string, name: string) => {
    setBusy(true);
    try {
      await api.restoreSaves(zipPath);
      await load();
      onNotify("ok", `Backup restaurado: ${name} (cópia de segurança pré-restauração criada).`);
    } catch (e) {
      onNotify("error", String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleMigrate = async (srcDir: string, name: string) => {
    setBusy(true);
    try {
      await api.migrateSaves(srcDir);
      await load();
      onNotify("ok", `Saves migrados com segurança de ${name} (saves\\ + storage\\).`);
    } catch (e) {
      onNotify("error", String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleManualMigrate = async () => {
    const folder = await api.pickFolder(
      "Selecione a pasta contendo saves\\ e storage\\ (ex: 7952987A)"
    );
    if (!folder) return;
    await handleMigrate(folder, folder);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("saves.title")}
        subtitle={t("saves.subtitle")}
        action={
          <>
            {data && (
              <button
                type="button"
                onClick={() => api.openPath(data.dataDir, false)}
                className="dusk-btn-secondary inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                {data.titleId}\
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

      {/* Safety notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#4CE4F2]/30 bg-[#102330]/75 px-4 py-3 text-xs text-[#D3F7FB]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#4CE4F2]" />
        <span>{t("saves.warningPair")}</span>
      </div>

      {/* Current save state + Migration */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <SectionCard
          title={`Perfil Atual (${data?.titleId ?? "7952987A"})`}
          subtitle={data?.dataDir}
          className="lg:col-span-7"
        >
          <div className="grid grid-cols-3 divide-x divide-[var(--border-subtle)] border-b border-[var(--border-subtle)] pb-4">
            <div className="pr-3">
              <div className="text-[11px] text-[#A396C6]">Pasta saves\</div>
              <div className="mt-1.5">
                <StatusPill tone={data?.hasSaves ? "ok" : "warn"}>
                  {data?.hasSaves ? `${data.savesFileCount} arquivos` : "Vazia"}
                </StatusPill>
              </div>
            </div>
            <div className="px-3">
              <div className="text-[11px] text-[#A396C6]">Pasta storage\</div>
              <div className="mt-1.5">
                <StatusPill tone={data?.hasStorage ? "ok" : "warn"}>
                  {data?.hasStorage ? `${data.storageFileCount} arquivos` : "Vazia"}
                </StatusPill>
              </div>
            </div>
            <div className="pl-3">
              <div className="text-[11px] text-[#A396C6]">Tamanho / Atualizado</div>
              <div className="tabular-nums mt-1 font-mono text-sm font-semibold text-[#FAF7FF]">
                {formatBytes(data?.totalSizeBytes ?? 0)}
              </div>
              <div className="tabular-nums font-mono text-[10.5px] text-[#A396C6]">
                {data?.lastModified ?? "—"}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Rótulo opcional (ex: antes-missao-5)"
              className="field-control h-9 flex-1 px-3 text-xs"
            />
            <button
              type="button"
              disabled={busy || (!data?.hasSaves && !data?.hasStorage)}
              onClick={handleBackup}
              className="dusk-btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold"
            >
              <Archive className="h-3.5 w-3.5" />
              {t("saves.createBackup")}
            </button>
          </div>
        </SectionCard>

        <SectionCard
          title="Migrar de Darner / VIctory / FoxHound"
          subtitle="Auto-detecta perfis em %LOCALAPPDATA% ou permite escolher manualmente."
          className="lg:col-span-5"
        >
          <div className="space-y-3">
            {data && data.migrationSources.length > 0 ? (
              <div className="divide-y divide-[var(--border-subtle)]">
                {data.migrationSources.map((src) => (
                  <div
                    key={src.path}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#FAF7FF]">{src.name}</div>
                      <div className="truncate font-mono text-[10.5px] text-[#A396C6]">
                        {src.path}
                      </div>
                      <div className="mt-1.5 flex gap-1.5">
                        <StatusPill tone={src.hasSaves && src.hasStorage ? "ok" : "warn"}>
                          {src.hasSaves && src.hasStorage ? "saves + storage OK" : "Incompleto"}
                        </StatusPill>
                        <StatusPill tone="neutral">{formatBytes(src.sizeBytes)}</StatusPill>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy || !(src.hasSaves && src.hasStorage)}
                      onClick={() => handleMigrate(src.path, src.name)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#4CE4F2]/40 bg-[#4CE4F2]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#7CEEF8] transition hover:bg-[#4CE4F2]/20 disabled:opacity-40"
                    >
                      <ArrowRightLeft className="h-3.5 w-3.5" />
                      Migrar
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[#A396C6]">
                Nenhum perfil Darner / VIctory detectado automaticamente em %LOCALAPPDATA%.
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={handleManualMigrate}
              className="dusk-btn-secondary h-9 w-full rounded-lg text-xs font-semibold"
            >
              {t("saves.migrateManual")}
            </button>
          </div>
        </SectionCard>
      </div>

      {/* Backups history */}
      <SectionCard title="Histórico de Backups ZIP">
        {!data || data.backups.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#A396C6]">Nenhum backup criado ainda.</div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {data.backups.map((b) => (
              <div
                key={b.path}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="truncate font-mono text-xs font-semibold text-[#FAF7FF]">
                    {b.fileName}
                  </div>
                  <div className="tabular-nums mt-0.5 font-mono text-[11px] text-[#A396C6]">
                    {b.createdAt} · {formatBytes(b.sizeBytes)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRestore(b.path, b.fileName)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#FFBE55]/40 bg-[#FFBE55]/12 px-3 text-xs font-semibold text-[#FFD182] transition hover:bg-[#FFBE55]/20"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t("saves.restoreBackup")}
                  </button>
                  <button
                    type="button"
                    onClick={() => api.openPath(b.path, true)}
                    className="dusk-btn-secondary flex h-8 w-8 items-center justify-center rounded-lg text-[#BFB3DE]"
                    title="Mostrar no Explorer"
                    aria-label={`Mostrar ${b.fileName} no Explorer`}
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="mt-4 flex items-center gap-1.5 border-t border-[var(--border-subtle)] pt-3 text-[11.5px] text-[#A396C6]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#FFBE55]" />
          Sempre feche o jogo completamente antes de restaurar ou migrar saves.
        </p>
      </SectionCard>
    </div>
  );
}
