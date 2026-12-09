import { useEffect, useMemo, useRef, useState } from "react";
import {
  FileArchive,
  RefreshCw,
  ShieldAlert,
  Trash2,
  FolderOpen,
  Search,
  Wrench,
} from "lucide-react";
import { useI18n } from "../i18n";
import { api } from "../lib/tauri";
import type {
  CrashDiagnosis,
  HardwareInfo,
  LauncherConfig,
  LogLineEvent,
  ProcessStatus,
} from "../lib/types";
import { PageHeader, SectionCard, StatusPill, TextField, ToggleRow } from "../components/Field";
import { CrashBanner } from "../components/CrashBanner";

export function DiagnosticsPage({
  config,
  hardware,
  processStatus,
  logs,
  lastCrash,
  onUpdateConfig,
  onClearLogs,
  onReloadDiskLog,
  onZipLogs,
  onApplyNvProfile,
  onHealthAction,
  onDismissCrash,
}: {
  config: LauncherConfig;
  hardware: HardwareInfo | null;
  processStatus: ProcessStatus;
  logs: LogLineEvent[];
  lastCrash: CrashDiagnosis | null;
  onUpdateConfig: (next: LauncherConfig) => void;
  onClearLogs: () => void;
  onReloadDiskLog: () => void;
  onZipLogs: () => void;
  onApplyNvProfile: (mb: number | null, remove: boolean) => void;
  onHealthAction: (action: string) => void;
  onDismissCrash: () => void;
}) {
  const { t } = useI18n();
  const [filter, setFilter] = useState("");
  const [levelFilter, setLevelFilter] = useState<"all" | "warn" | "error">("all");
  const [autoScroll, setAutoScroll] = useState(true);
  const logContainerRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return logs.filter((l) => {
      if (levelFilter === "error" && l.level !== "error") return false;
      if (levelFilter === "warn" && l.level !== "warn" && l.level !== "error") return false;
      if (q && !l.line.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [logs, filter, levelFilter]);

  useEffect(() => {
    if (autoScroll && logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [filtered.length, autoScroll]);

  const setBisect = <K extends keyof LauncherConfig["bisectOptions"]>(
    key: K,
    val: LauncherConfig["bisectOptions"][K]
  ) => {
    onUpdateConfig({
      ...config,
      bisectOptions: { ...config.bisectOptions, [key]: val },
    });
  };

  const resetBisect = () => {
    onUpdateConfig({
      ...config,
      bisectOptions: {
        d3d12Dred: false,
        d3d12Debug: false,
        disableAgility: false,
        disableByteViews: false,
        disableShaderReplace: false,
        disablePipelineBlobs: false,
        disableSkipUntouchedLists: false,
        stacksAtKill: false,
        disableWatchdog: false,
        allowNoRt: false,
        leaveOutHashes: "",
        unimplementedZero: false,
      },
    });
  };

  const isNvidia = hardware?.primaryGpu?.vendor === "nvidia";

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("diag.title")}
        subtitle={t("diag.subtitle")}
        action={
          <>
            <button
              type="button"
              onClick={onZipLogs}
              className="dusk-btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold"
            >
              <FileArchive className="h-3.5 w-3.5" />
              {t("diag.zipLogs")}
            </button>
            {config.larpDir && (
              <button
                type="button"
                onClick={() => api.openPath(`${config.larpDir}\\logs`, false)}
                className="dusk-btn-secondary inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                logs\
              </button>
            )}
          </>
        }
      />

      {lastCrash && (
        <CrashBanner
          crash={lastCrash}
          onAction={onHealthAction}
          onZipLogs={onZipLogs}
          onDismiss={onDismissCrash}
        />
      )}

      {/* Live play.log console */}
      <SectionCard
        title={`play.log ${processStatus.running ? "(Ao vivo)" : ""}`}
        subtitle={processStatus.logPath || `${config.larpDir}\\logs\\play.log`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[#8D80B2]" />
              <input
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filtrar log..."
                className="field-control h-8 w-44 pr-2.5 pl-8 text-xs"
              />
            </div>
            <div className="flex rounded-lg border border-[var(--border-subtle)] bg-[#0A0816] p-0.5 text-[11px]">
              {(["all", "warn", "error"] as const).map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setLevelFilter(lv)}
                  className={`rounded-md px-2.5 py-1 font-mono uppercase transition ${
                    levelFilter === lv
                      ? "bg-[#241B44] text-white"
                      : "text-[#A396C6] hover:text-[#F6F2FF]"
                  }`}
                >
                  {lv}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onReloadDiskLog}
              className="dusk-btn-secondary inline-flex h-8 w-8 items-center justify-center rounded-lg"
              title={t("diag.loadDiskLog")}
              aria-label={t("diag.loadDiskLog")}
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClearLogs}
              className="dusk-btn-secondary inline-flex h-8 w-8 items-center justify-center rounded-lg"
              title={t("diag.clearView")}
              aria-label={t("diag.clearView")}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        }
      >
        <div
          ref={logContainerRef}
          className="h-72 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[#080612] p-3.5 font-mono text-[11.5px] leading-relaxed"
        >
          {filtered.length === 0 ? (
            <div className="flex h-full items-center justify-center text-[#8D80B2]">
              Sem linhas de log. Inicie o jogo ou clique em recarregar play.log do disco.
            </div>
          ) : (
            filtered.map((item, i) => {
              const cls =
                item.level === "error"
                  ? "text-[#FF859E]"
                  : item.level === "warn"
                  ? "text-[#FFD182]"
                  : item.level === "system"
                  ? "text-[#7CEEF8]"
                  : "text-[#D4CCE9]";
              return (
                <div key={i} className={`whitespace-pre-wrap break-all ${cls}`}>
                  {item.timestamp && (
                    <span className="mr-2 text-[#7B6FA0]">[{item.timestamp}]</span>
                  )}
                  {item.line}
                </div>
              );
            })
          )}
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[11.5px] text-[#A396C6]">
          <span className="tabular-nums font-mono">{filtered.length} linhas exibidas</span>
          <label className="flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              className="accent-[#E12D87]"
            />
            Auto-scroll
          </label>
        </div>
      </SectionCard>

      {/* NVIDIA Shader Heap Tool + Crash Bisect Switches */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <SectionCard
          title={t("diag.nvProfileTitle")}
          subtitle="Previne crash 0x887A0005 (Device Removed) sem precisar do NVIDIA Profile Inspector."
          className="lg:col-span-5"
        >
          <div className="space-y-3.5">
            <div className="border-b border-[var(--border-subtle)] pb-3 font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#A396C6]">Status atual:</span>
                {!isNvidia ? (
                  <StatusPill tone="neutral">GPU não-NVIDIA</StatusPill>
                ) : hardware?.nvShaderHeapMb != null ? (
                  <StatusPill tone={hardware.nvShaderHeapMb >= 1024 ? "ok" : "warn"}>
                    {hardware.nvShaderHeapMb} MiB
                  </StatusPill>
                ) : (
                  <StatusPill tone="warn">Padrão (512 MiB)</StatusPill>
                )}
              </div>
              {hardware?.nvProfileRaw && (
                <p className="mt-2 break-words text-[11px] text-[#A396C6]">
                  {hardware.nvProfileRaw}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onApplyNvProfile(1024, false)}
                className="dusk-btn-secondary flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold"
              >
                <Wrench className="h-3.5 w-3.5 text-[#4CE4F2]" />
                1024 MiB (8–10 GB)
              </button>
              <button
                type="button"
                onClick={() => onApplyNvProfile(2048, false)}
                className="dusk-btn-secondary flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold"
              >
                <Wrench className="h-3.5 w-3.5 text-[#FF8CC7]" />
                2048 MiB (12 GB+)
              </button>
            </div>
            <button
              type="button"
              onClick={() => onApplyNvProfile(null, true)}
              className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-transparent text-xs text-[#A396C6] transition hover:border-[#FF5C7C]/50 hover:text-[#FF99AE]"
            >
              Remover perfil "Larp (shader heap)" (Admin)
            </button>
          </div>
        </SectionCard>

        <SectionCard
          title={t("diag.bisectTitle")}
          subtitle="Switches oficiais para diagnosticar Device Removed (0x887A0005), hangs e shaders problemáticos."
          className="lg:col-span-7"
          action={
            <button
              type="button"
              onClick={resetBisect}
              className="dusk-btn-secondary h-8 rounded-lg px-3 text-xs font-medium"
            >
              {t("common.reset")}
            </button>
          }
        >
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <ToggleRow
              label="D3D12 DRED Breadcrumbs"
              badge="LARP_D3D12_DRED=1"
              hint="Registra o comando exato e endereço de falha em Device Removed."
              checked={config.bisectOptions.d3d12Dred}
              onChange={(v) => setBisect("d3d12Dred", v)}
            />
            <ToggleRow
              label="D3D12 Debug Layer"
              badge="LARP_D3D12_DEBUG=1"
              hint="Requer Graphics Tools do Windows (alto impacto de FPS)."
              checked={config.bisectOptions.d3d12Debug}
              onChange={(v) => setBisect("d3d12Debug", v)}
            />
            <ToggleRow
              label="Desativar Agility SDK"
              badge="LARP_AGILITY=0"
              hint="Usa D3D12 do Windows em vez de bin\D3D12\D3D12Core.dll."
              checked={config.bisectOptions.disableAgility}
              onChange={(v) => setBisect("disableAgility", v)}
            />
            <ToggleRow
              label="Desativar Byte Views"
              badge="LARP_BYTE_VIEWS=0"
              hint="Fallback para views por elemento (bisect de 0x887A0005)."
              checked={config.bisectOptions.disableByteViews}
              onChange={(v) => setBisect("disableByteViews", v)}
            />
            <ToggleRow
              label="Desativar Shader Replace"
              badge="LARP_SHADER_REPLACE=0"
              hint="Ignora bin\shader-replace\ e usa apenas shaders traduzidos."
              checked={config.bisectOptions.disableShaderReplace}
              onChange={(v) => setBisect("disableShaderReplace", v)}
            />
            <ToggleRow
              label="Desativar Blobs em Disco"
              badge="LARP_PIPELINE_BLOBS=0"
              hint="Recompila PSOs na memória sem ler blobs-* em disco."
              checked={config.bisectOptions.disablePipelineBlobs}
              onChange={(v) => setBisect("disablePipelineBlobs", v)}
            />
            <ToggleRow
              label="Não Pular Command Lists Intocadas (v1.3.0)"
              badge="LARP_OPT_SKIP_UNTOUCHED_LISTS=0"
              hint="Bisect da otimização do caminho de submit (#3986)."
              checked={config.bisectOptions.disableSkipUntouchedLists}
              onChange={(v) => setBisect("disableSkipUntouchedLists", v)}
            />
            <ToggleRow
              label="Stacks no Watchdog Kill"
              badge="LARP_STACKS_AT_KILL=1"
              hint="Imprime stack de todas as threads se travar por 30s."
              checked={config.bisectOptions.stacksAtKill}
              onChange={(v) => setBisect("stacksAtKill", v)}
            />
            <ToggleRow
              label="Desativar Watchdog 30s"
              badge="LARP_TITLE_WATCHDOG=0"
              hint="Impede encerramento após 30s de compilação pesada."
              checked={config.bisectOptions.disableWatchdog}
              onChange={(v) => setBisect("disableWatchdog", v)}
            />
            <ToggleRow
              label="Permitir GPU sem DXR (Teste)"
              badge="LARP_ALLOW_NO_RT=1"
              hint="Ignora o exit 78 em GPUs DXR tier 0.0 (espera-se travamento em cenas 3D)."
              checked={config.bisectOptions.allowNoRt}
              onChange={(v) => setBisect("allowNoRt", v)}
            />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
            <TextField
              label="Ignorar hashes de shaders"
              badge="LARP_LEAVE_OUT"
              mono
              placeholder="ex: cad3ecfdcdcf2a7d,191ecaed66eea3b1"
              value={config.bisectOptions.leaveOutHashes}
              onChange={(v) => setBisect("leaveOutHashes", v)}
            />
            <div className="flex items-end">
              <div className="w-full">
                <ToggleRow
                  label="Imports não implementados = 0"
                  badge="--unimplemented zero"
                  checked={config.bisectOptions.unimplementedZero}
                  onChange={(v) => setBisect("unimplementedZero", v)}
                />
              </div>
            </div>
          </div>

          {(config.bisectOptions.disableAgility ||
            config.bisectOptions.disableShaderReplace ||
            config.bisectOptions.d3d12Debug ||
            config.bisectOptions.allowNoRt) && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#FFBE55]/35 bg-[#FFBE55]/10 px-3 py-2 text-xs text-[#FFD182]">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[#FFBE55]" />
              Modo bisect ativo — lembre de restaurar após concluir o diagnóstico.
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
