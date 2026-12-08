import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { useI18n } from "../i18n";

export interface ToastMessage {
  id: number;
  tone: "ok" | "error" | "info";
  text: string;
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}) {
  const { t } = useI18n();
  if (toasts.length === 0) return null;
  return (
    <div className="pointer-events-none fixed right-6 bottom-[88px] z-50 flex max-w-md flex-col gap-2">
      {toasts.map((item) => {
        const Icon =
          item.tone === "ok" ? CheckCircle2 : item.tone === "error" ? AlertCircle : Info;
        const accent =
          item.tone === "ok"
            ? "border-[#3CE398]/45 text-[#64F0B1]"
            : item.tone === "error"
            ? "border-[#FF5C7C]/50 text-[#FF8CA3]"
            : "border-[#4CE4F2]/40 text-[#7CEEF8]";
        return (
          <div
            key={item.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-[#140F27]/95 px-3.5 py-2.5 shadow-[0_14px_32px_-8px_rgba(6,4,14,0.8)] backdrop-blur-md ${accent}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1 text-xs leading-relaxed text-[#F6F2FF]">{item.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              aria-label={t("common.close")}
              className="rounded p-0.5 text-[#A396C6] transition hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
