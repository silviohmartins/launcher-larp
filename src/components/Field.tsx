import React, { useEffect, useId, useState } from "react";
import { FolderOpen } from "lucide-react";
import { useI18n } from "../i18n";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
      <div className="min-w-0 max-w-[70ch]">
        <h2 className="font-display text-[28px] leading-none font-bold tracking-[0.03em] text-[#FAF7FF] uppercase">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#A396C6]">{subtitle}</p>
        )}
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className = "",
  compact = false,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <section className={`dusk-surface ${compact ? "p-4" : "p-5"} ${className}`}>
      <div
        className={`flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] ${
          compact ? "mb-3 pb-2.5" : "mb-4 pb-3"
        }`}
      >
        <div className="min-w-0">
          <h3 className="font-display text-[18px] leading-tight font-bold tracking-[0.04em] text-[#FAF7FF] uppercase">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 max-w-[68ch] text-xs leading-relaxed text-[#A396C6]">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}

export function ToggleRow({
  label,
  hint,
  badge,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  hint?: string;
  badge?: string;
  checked: boolean;
  onChange: (val: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      className={`flex items-start justify-between gap-4 rounded-lg px-2.5 py-2.5 transition hover:bg-[#1E1838]/70 ${
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
      }`}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-medium text-[#F6F2FF]">{label}</span>
          {badge && (
            <span className="rounded bg-[#211A3D] px-1.5 py-0.5 font-mono text-[10px] text-[#BFB3DE]">
              {badge}
            </span>
          )}
        </div>
        {hint && <p className="mt-0.5 text-[11.5px] leading-snug text-[#A396C6]">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={`relative mt-0.5 h-[22px] w-10 shrink-0 rounded-full border transition-all ${
          checked
            ? "vice-toggle-on border-[#FF8CC7]/50"
            : "border-[var(--border-subtle)] bg-[#251E42]"
        }`}
      >
        <span
          className={`block h-4 w-4 rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.4)] transition-transform ${
            checked ? "translate-x-[20px]" : "translate-x-[2px]"
          }`}
        />
      </button>
    </label>
  );
}

export function SelectField({
  label,
  hint,
  badge,
  value,
  options,
  onChange,
}: {
  label: string;
  hint?: string;
  badge?: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (val: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex h-full flex-col justify-between gap-1.5">
      <div className="flex items-start justify-between gap-2">
        <label htmlFor={id} className="text-xs leading-snug font-medium text-[#D6CEEC]">
          {label}
        </label>
        {badge && (
          <span className="shrink-0 rounded bg-[#211A3D] px-1.5 py-0.5 font-mono text-[10px] text-[#BFB3DE]">
            {badge}
          </span>
        )}
      </div>
      <div className="space-y-1">
        <select
          id={id}
          aria-describedby={hint ? `${id}-hint` : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="field-control field-select h-9 w-full pr-8 pl-2.5 text-[13px]"
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-[#151128] text-[#F6F2FF]">
              {opt.label}
            </option>
          ))}
        </select>
        {hint && (
          <p id={`${id}-hint`} className="text-[11px] leading-snug text-[#A396C6]">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}

export function TextField({
  label,
  hint,
  badge,
  value,
  placeholder,
  type = "text",
  mono = false,
  onChange,
}: {
  label: string;
  hint?: string;
  badge?: string;
  value: string;
  placeholder?: string;
  type?: "text" | "number";
  mono?: boolean;
  onChange: (val: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex h-full flex-col justify-between gap-1.5">
      <div className="flex items-start justify-between gap-2">
        <label htmlFor={id} className="text-xs leading-snug font-medium text-[#D6CEEC]">
          {label}
        </label>
        {badge && (
          <span className="shrink-0 rounded bg-[#211A3D] px-1.5 py-0.5 font-mono text-[10px] text-[#BFB3DE]">
            {badge}
          </span>
        )}
      </div>
      <div className="space-y-1">
        <input
          id={id}
          aria-describedby={hint ? `${id}-hint` : undefined}
          type={type}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={`field-control h-9 w-full px-3 text-[13px] ${mono ? "font-mono text-xs" : ""}`}
        />
        {hint && (
          <p id={`${id}-hint`} className="text-[11px] leading-snug text-[#A396C6]">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}

export function PathField({
  label,
  value,
  placeholder,
  onChange,
  onPick,
  onOpen,
  browseLabel,
  openLabel,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (val: string) => void;
  onPick: () => void;
  onOpen?: () => void;
  browseLabel?: string;
  openLabel?: string;
}) {
  const { t } = useI18n();
  const browseText = browseLabel ?? t("common.browse");
  const openText = openLabel ?? t("common.openExplorer");
  const id = useId();
  // Typing edits a local draft; `onChange` fires once on blur or Enter, so a path is not
  // saved (and the whole launcher re-scanned) on every keystroke.
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    if (draft !== value) onChange(draft);
  };
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-[#D6CEEC]">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") setDraft(value);
          }}
          className="field-control h-9 flex-1 px-3 font-mono text-xs"
        />
        <button
          type="button"
          onClick={onPick}
          className="dusk-btn-secondary h-9 shrink-0 rounded-lg px-3.5 text-xs font-semibold"
        >
          {browseText}
        </button>
        {onOpen && value.trim() && (
          <button
            type="button"
            onClick={onOpen}
            title={openText}
            aria-label={openText}
            className="dusk-btn-secondary flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#BFB3DE]"
          >
            <FolderOpen className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

export function StatusPill({
  tone,
  children,
}: {
  tone: "ok" | "warn" | "error" | "info" | "rose" | "neutral";
  children: React.ReactNode;
}) {
  const cls = {
    ok: "border-[#3CE398]/35 bg-[#3CE398]/12 text-[#64F0B1]",
    warn: "border-[#FFBE55]/35 bg-[#FFBE55]/12 text-[#FFD182]",
    error: "border-[#FF5C7C]/40 bg-[#FF5C7C]/14 text-[#FF8CA3]",
    info: "border-[#4CE4F2]/35 bg-[#4CE4F2]/12 text-[#7CEEF8]",
    rose: "border-[#E12D87]/40 bg-[#E12D87]/14 text-[#FF9BCE]",
    neutral: "border-[var(--border-subtle)] bg-[#1C1636]/90 text-[#CBC2E3]",
  }[tone];
  return (
    <span
      className={`tabular-nums inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${cls}`}
    >
      {children}
    </span>
  );
}
