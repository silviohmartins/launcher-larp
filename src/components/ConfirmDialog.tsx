import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertTriangle, HelpCircle } from "lucide-react";
import { useI18n } from "../i18n";

export interface ConfirmOptions {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  /** Optional checkbox shown above the buttons (e.g. "back up saves first"). */
  checkbox?: { label: string; defaultChecked?: boolean };
}

export interface ConfirmResult {
  ok: boolean;
  checked: boolean;
}

type ConfirmFn = (opts: ConfirmOptions) => Promise<ConfirmResult>;

const ConfirmContext = createContext<ConfirmFn>(async () => ({ ok: false, checked: false }));

interface Pending {
  opts: ConfirmOptions;
  resolve: (r: ConfirmResult) => void;
}

/** Promise-based confirmation dialog for destructive or irreversible actions. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [checked, setChecked] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const { t } = useI18n();

  const confirm = useCallback<ConfirmFn>(
    (opts) =>
      new Promise<ConfirmResult>((resolve) => {
        setChecked(opts.checkbox?.defaultChecked ?? false);
        setPending({ opts, resolve });
      }),
    []
  );

  const close = useCallback(
    (ok: boolean) => {
      if (!pending) return;
      pending.resolve({ ok, checked });
      setPending(null);
    },
    [pending, checked]
  );

  useEffect(() => {
    if (!pending) return;
    // Focus "Cancel" by default so Enter never confirms a destructive action by accident.
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, close]);

  const danger = pending?.opts.tone === "danger";
  const Icon = danger ? AlertTriangle : HelpCircle;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#06040E]/75 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close(false);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-message"
            className={`w-full max-w-md rounded-xl border bg-[#140F27] p-5 shadow-[0_24px_48px_-12px_rgba(6,4,14,0.9)] ${
              danger ? "border-[#FF5C7C]/50" : "border-[#4CE4F2]/40"
            }`}
          >
            <div className="flex items-start gap-3">
              <Icon
                className={`mt-0.5 h-5 w-5 shrink-0 ${danger ? "text-[#FF7A96]" : "text-[#7CEEF8]"}`}
              />
              <div className="min-w-0 flex-1 space-y-2">
                <h2
                  id="confirm-title"
                  className="font-display text-lg font-bold tracking-[0.03em] text-[#F6F2FF] uppercase"
                >
                  {pending.opts.title}
                </h2>
                <div id="confirm-message" className="text-xs leading-relaxed text-[#CFC5EA]">
                  {pending.opts.message}
                </div>
                {pending.opts.checkbox && (
                  <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-[#F6F2FF]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => setChecked(e.target.checked)}
                      className="h-4 w-4 accent-[#4CE4F2]"
                    />
                    {pending.opts.checkbox.label}
                  </label>
                )}
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                ref={cancelRef}
                type="button"
                onClick={() => close(false)}
                className="rounded-lg border border-[#2C2350] px-3.5 py-2 text-xs font-semibold text-[#CFC5EA] transition hover:border-[#4A3D80] hover:text-white"
              >
                {pending.opts.cancelLabel ?? t("common.cancel")}
              </button>
              <button
                type="button"
                onClick={() => close(true)}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  danger
                    ? "bg-[#FF5C7C] text-[#1A0710] hover:bg-[#FF7A96]"
                    : "bg-[#4CE4F2] text-[#06141A] hover:bg-[#7CEEF8]"
                }`}
              >
                {pending.opts.confirmLabel ?? t("common.confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

/** Returns `confirm(opts) -> Promise<{ ok, checked }>`. */
export function useConfirm(): ConfirmFn {
  return useContext(ConfirmContext);
}

/** Convenience: resolves to `true` only when the user confirmed. */
export function useAsk() {
  const confirm = useConfirm();
  return useCallback(async (opts: ConfirmOptions) => (await confirm(opts)).ok, [confirm]);
}
