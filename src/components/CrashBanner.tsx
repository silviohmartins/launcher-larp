import { AlertTriangle, FileArchive, Wrench, X } from "lucide-react";
import type { CrashDiagnosis } from "../lib/types";
import { useI18n } from "../i18n";

export function CrashBanner({
  crash,
  onAction,
  onZipLogs,
  onDismiss,
}: {
  crash: CrashDiagnosis;
  onAction: (action: string) => void;
  onZipLogs: () => void;
  onDismiss: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="rounded-xl border border-[#FF5C7C]/45 bg-[#2A1123] p-4 shadow-[0_12px_28px_-12px_rgba(255,92,124,0.35)]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF7A96]" />
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-display text-lg font-bold tracking-[0.03em] text-[#FFF4F7] uppercase">
                {t("diag.crashDetected")}
              </h4>
              <span className="tabular-nums rounded bg-[#FF5C7C]/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#FFA3B7]">
                exit {crash.exitCode} ({crash.hexCode})
              </span>
              {crash.offset && (
                <span className="tabular-nums rounded bg-[#FFBE55]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#FFD182]">
                  {crash.offset}
                </span>
              )}
            </div>
            <p className="text-sm font-semibold text-[#FFD9E2]">{t(crash.titleKey)}</p>
            <p className="max-w-[68ch] text-[13px] text-[#F9E6EE]">{crash.cause}</p>
            <ul className="list-disc space-y-1 pl-4 text-xs text-[#DFC4D4]">
              {crash.fixes.map((fix, i) => (
                <li key={i}>{fix}</li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2 pt-1">
              {crash.suggestedAction && crash.suggestedAction !== "zip_logs" && (
                <button
                  type="button"
                  onClick={() => onAction(crash.suggestedAction!)}
                  className="dusk-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  {t("diag.applyFix")}
                </button>
              )}
              <button
                type="button"
                onClick={onZipLogs}
                className="dusk-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
              >
                <FileArchive className="h-3.5 w-3.5 text-[#4CE4F2]" />
                {t("diag.zipLogs")}
              </button>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t("common.close")}
          className="rounded-lg p-1 text-[#CFA8BE] transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
