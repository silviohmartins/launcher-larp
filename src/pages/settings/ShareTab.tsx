import { Download, Upload } from "lucide-react";
import { useI18n } from "../../i18n";
import { SectionCard } from "../../components/Field";

export function ShareTab({
  onExport,
  onImport,
}: {
  onExport: () => void;
  onImport: () => void;
}) {
  const { t } = useI18n();

  return (
    <SectionCard title={t("settings.share.title")} subtitle={t("settings.share.subtitle")}>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onExport}
          className="dusk-btn-primary inline-flex h-10 items-center gap-2 rounded-lg px-5 text-xs font-semibold"
        >
          <Download className="h-4 w-4" />
          {t("settings.exportF10")}
        </button>
        <button
          type="button"
          onClick={onImport}
          className="dusk-btn-secondary inline-flex h-10 items-center gap-2 rounded-lg px-5 text-xs font-semibold"
        >
          <Upload className="h-4 w-4 text-[#4CE4F2]" />
          {t("settings.importF10")}
        </button>
      </div>
    </SectionCard>
  );
}
