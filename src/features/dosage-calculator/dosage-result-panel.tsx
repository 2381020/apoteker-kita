import { AlertTriangle, Calculator, CheckCircle2, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { MedicalDisclaimer } from "@/components/shared/medical-disclaimer";
import { useLanguage } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type DosageResultStatus =
  | "matematis"
  | "terverifikasi"
  | "perlu_tinjauan"
  | "melebihi_batas"
  | "referensi_tidak_tersedia";

export interface DosageResultReference {
  sourceName: string;
  sourceUrl?: string;
  publicationYear?: number;
  reviewedBy?: string;
}

export interface DosageResultView {
  mode: "manual" | "database" | "konversi";
  perDose?: number;
  dailyDose?: number;
  frequency?: number;
  intervalHours?: number;
  volumeMl?: number;
  status: DosageResultStatus;
  messages: string[];
  warnings: string[];
  formula: string;
  medicationName?: string;
  medicationMeta?: string;
  ruleLabel?: string;
  indicationName?: string;
  formLabel?: string;
  reference?: DosageResultReference;
  verificationNote?: string;
}

interface DosageResultPanelProps {
  result: DosageResultView | null;
}

const STATUS_CONFIG: Record<
  DosageResultStatus,
  {
    title: string;
    badge: "success" | "warning" | "danger" | "outline" | "secondary";
    icon: typeof CheckCircle2;
    className: string;
  }
> = {
  terverifikasi: {
    title: "Terverifikasi referensi",
    badge: "success",
    icon: CheckCircle2,
    className: "border-success/30 bg-success/10",
  },
  matematis: {
    title: "Hasil matematis — belum tervalidasi referensi",
    badge: "warning",
    icon: Calculator,
    className: "border-warning/30 bg-warning/10",
  },
  perlu_tinjauan: {
    title: "Aturan dosis perlu tinjauan",
    badge: "warning",
    icon: AlertTriangle,
    className: "border-warning/30 bg-warning/10",
  },
  melebihi_batas: {
    title: "Melebihi batas dosis referensi",
    badge: "danger",
    icon: AlertTriangle,
    className: "border-destructive/30 bg-destructive/10",
  },
  referensi_tidak_tersedia: {
    title: "Referensi dosis tidak tersedia",
    badge: "outline",
    icon: Info,
    className: "border-border bg-muted",
  },
};

export function DosageResultPanel({ result }: DosageResultPanelProps) {
  const { lang, tr } = useLanguage();
  const locale = lang === "en" ? "en-US" : "id-ID";

  const format = (value: number) =>
    value.toLocaleString(locale, { maximumFractionDigits: 2 });

  if (!result) {
    return (
      <Card className="h-full p-4 sm:p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-main-text">
          {tr("Hasil Perhitungan")}
        </h2>
        <div className="mt-6 flex h-64 flex-col items-center justify-center gap-3 px-3 text-center text-secondary-text">
          <Calculator className="h-12 w-12 opacity-50" />
          <p>
            {tr(
              "Masukkan data terlebih dahulu, lalu klik tombol hitung untuk melihat hasil.",
            )}
          </p>
        </div>
      </Card>
    );
  }

  const status = STATUS_CONFIG[result.status];
  const StatusIcon = status.icon;

  return (
    <Card className="h-full space-y-4 p-4 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-main-text">
          {tr("Hasil Perhitungan")}
        </h2>
        <Badge variant={status.badge}>{tr(status.title)}</Badge>
      </div>

      {result.medicationName && (
        <div className="rounded-xl bg-muted p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-secondary-text">
            {tr("Obat")}
          </p>
          <p className="mt-1 font-medium text-main-text">{result.medicationName}</p>
          {result.medicationMeta && (
            <p className="text-xs text-secondary-text">{result.medicationMeta}</p>
          )}
          {(result.indicationName || result.formLabel) && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {result.indicationName && (
                <Badge variant="secondary">
                  {tr("Indikasi")}: {result.indicationName}
                </Badge>
              )}
              {result.formLabel && (
                <Badge variant="outline">
                  {tr("Sediaan")}: {result.formLabel}
                </Badge>
              )}
            </div>
          )}
        </div>
      )}

      {result.ruleLabel && (
        <p className="text-xs text-secondary-text">
          {tr("Aturan dosis")}: <span className="font-medium">{result.ruleLabel}</span>
        </p>
      )}

      {result.mode === "konversi" ? (
        <div className="rounded-xl bg-primary-soft/60 p-5 text-center">
          <p className="text-xs font-medium uppercase tracking-wide text-secondary-text">
            {tr("Volume pemberian")}
          </p>
          <p className="mt-2 text-3xl font-bold text-main-text">
            {format(result.volumeMl ?? 0)} mL
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-primary-soft/60 p-5 text-center">
            <p className="text-xs font-medium uppercase tracking-wide text-secondary-text">
              {tr("Dosis per pemberian")}
            </p>
            <p className="mt-2 text-3xl font-bold text-main-text">
              {format(result.perDose ?? 0)} mg
            </p>
          </div>
          <div className="rounded-xl border border-border p-5 text-center">
            <p className="text-xs font-medium uppercase tracking-wide text-secondary-text">
              {tr("Total per hari")}
            </p>
            <p className="mt-1 text-2xl font-bold text-main-text">
              {format(result.dailyDose ?? 0)} {lang === "en" ? "mg/day" : "mg/hari"}
            </p>
          </div>
          <div className="rounded-xl border border-border p-4 text-center">
            <p className="text-xs font-medium uppercase tracking-wide text-secondary-text">
              {tr("Frekuensi")}
            </p>
            <p className="mt-1 text-lg font-semibold text-main-text">
              {result.frequency ?? 0}×/{tr("hari")}
            </p>
          </div>
          <div className="rounded-xl border border-border p-4 text-center">
            <p className="text-xs font-medium uppercase tracking-wide text-secondary-text">
              {tr("Interval")}
            </p>
            <p className="mt-1 text-lg font-semibold text-main-text">
              {result.intervalHours !== undefined
                ? `${format(result.intervalHours)} ${tr("jam")}`
                : "-"}
            </p>
          </div>
        </div>
      )}

      {result.volumeMl !== undefined && result.mode !== "konversi" && (
        <div className="rounded-xl bg-muted p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-secondary-text">
            {tr("Volume pemberian")}
          </p>
          <p className="mt-1 text-sm text-main-text">
            {format(result.volumeMl)} mL
          </p>
        </div>
      )}

      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-secondary-text">
          {tr("Rincian perhitungan")}
        </p>
        <code className="mt-1 block whitespace-pre-wrap rounded bg-muted p-2 text-xs">
          {result.formula}
        </code>
      </div>

      <div className={cn("flex items-start gap-3 rounded-xl border p-4", status.className)}>
        <StatusIcon className="mt-0.5 h-5 w-5 flex-shrink-0" />
        <div className="space-y-1 text-sm">
          <p className="font-semibold text-main-text">{tr(status.title)}</p>
          {result.verificationNote && (
            <p className="text-secondary-text">{tr(result.verificationNote)}</p>
          )}
          {result.messages.map((message) => (
            <p key={message} className="text-secondary-text">
              {tr(message)}
            </p>
          ))}
        </div>
      </div>

      {result.warnings.length > 0 && (
        <div className="rounded-xl border border-warning/30 bg-warning/10 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-main-text">
            <AlertTriangle className="h-4 w-4" />
            {tr("Peringatan")}
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-secondary-text">
            {result.warnings.map((warning) => (
              <li key={warning}>{tr(warning)}</li>
            ))}
          </ul>
        </div>
      )}

      {result.reference && (
        <div className="rounded-xl border border-border p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-secondary-text">
            {tr("Sumber referensi")}
          </p>
          <p className="mt-1 text-sm font-medium text-main-text">
            {result.reference.sourceName}
          </p>
          <p className="text-xs text-secondary-text">
            {[
              result.reference.publicationYear,
              result.reference.reviewedBy
                ? `${tr("Ditinjau oleh")}: ${result.reference.reviewedBy}`
                : undefined,
            ]
              .filter(Boolean)
              .join(" • ")}
          </p>
          {result.reference.sourceUrl && (
            <a
              href={result.reference.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-block text-xs font-medium text-primary underline"
            >
              {result.reference.sourceUrl}
            </a>
          )}
        </div>
      )}

      <MedicalDisclaimer />
    </Card>
  );
}
