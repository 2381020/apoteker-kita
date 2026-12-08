import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Play,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import {
  checkImportReady,
  ddinterPairKey,
  importDDInterRows,
  parseInteractionFile,
  resetDDInterData,
  type DDInterRow,
  type ImportProgress,
  type ImportResult,
} from "@/services/import.service";
import { downloadInteractionTemplate } from "@/lib/xlsx-template";
import type { InteractionSeverity } from "@/types";
import { useLanguage } from "@/lib/i18n";

const severityOrder: InteractionSeverity[] = [
  "berat",
  "sedang",
  "ringan",
  "tidak diketahui",
];

const severityLabel: Record<InteractionSeverity, string> = {
  berat: "Berat",
  sedang: "Sedang",
  ringan: "Ringan",
  "tidak diketahui": "Tidak diketahui",
};

const severityVariant: Record<
  InteractionSeverity,
  "danger" | "warning" | "success" | "outline"
> = {
  berat: "danger",
  sedang: "warning",
  ringan: "success",
  "tidak diketahui": "outline",
};

type ParseStats = {
  fileCount: number;
  totalRows: number;
  duplicates: number;
  errors: string[];
};

const emptyStats: ParseStats = {
  fileCount: 0,
  totalRows: 0,
  duplicates: 0,
  errors: [],
};

export function ImportInteractionsPage() {
  const { add } = useToast();
  const { lang, tr } = useLanguage();
  const locale = lang === "en" ? "en-US" : "id-ID";
  const inputRef = useRef<HTMLInputElement>(null);

  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<DDInterRow[]>([]);
  const [stats, setStats] = useState<ParseStats>(emptyStats);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [dragging, setDragging] = useState(false);

  const severityCounts = useMemo(() => {
    const counts: Record<InteractionSeverity, number> = {
      berat: 0,
      sedang: 0,
      ringan: 0,
      "tidak diketahui": 0,
    };

    rows.forEach((row) => {
      counts[row.severity] += 1;
    });

    return counts;
  }, [rows]);

  const progressPercent = progress
    ? Math.round((progress.processed / Math.max(progress.total, 1)) * 100)
    : 0;

  const resetState = () => {
    setRows([]);
    setStats(emptyStats);
    setProgress(null);
    setResult(null);
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const selected = Array.from(fileList).filter((file) => {
      const name = file.name.toLowerCase();
      return (
        name.endsWith(".csv") ||
        name.endsWith(".xlsx") ||
        name.endsWith(".xls")
      );
    });

    if (selected.length === 0) {
      add({
        title: tr("File tidak valid"),
        description: tr(
          "Pilih file Excel (.xlsx/.xls) atau CSV interaksi obat."
        ),
        variant: "destructive",
      });
      return;
    }

    setFiles(selected);
    setParsing(true);
    setResult(null);
    setProgress(null);

    const merged = new Map<string, DDInterRow>();
    const errors: string[] = [];
    let totalRows = 0;
    let duplicates = 0;

    for (const file of selected) {
      try {
        const parsed = await parseInteractionFile(file);
        totalRows += parsed.total;
        duplicates += parsed.duplicates;
        parsed.errors.forEach((error) =>
          errors.push(`${file.name}: ${error}`)
        );

        parsed.rows.forEach((row) => {
          const key = ddinterPairKey(row.medicationA, row.medicationB);

          if (merged.has(key)) {
            duplicates += 1;
            return;
          }

          merged.set(key, row);
        });
      } catch (error) {
        errors.push(
          `${file.name}: ${
            error instanceof Error ? error.message : tr("Gagal membaca file")
          }`
        );
      }
    }

    setRows([...merged.values()]);
    setStats({
      fileCount: selected.length,
      totalRows,
      duplicates,
      errors,
    });
    setParsing(false);
  };

  const handleImport = async () => {
    if (rows.length === 0) return;

    setImporting(true);
    setResult(null);
    setProgress({
      processed: 0,
      total: rows.length,
      inserted: 0,
      skipped: 0,
      errors: [],
    });

    try {
      const readiness = await checkImportReady();

      if (!readiness.ready) {
        setProgress(null);
        add({
          title: tr("Belum siap mengimpor"),
          description: readiness.message,
          variant: "destructive",
        });
        return;
      }

      const imported = await importDDInterRows(rows, setProgress);
      setResult(imported);
      add({
        title: tr("Import selesai"),
        description: tr(
          "{inserted} interaksi masuk, {skipped} dilewati.",
          { inserted: imported.inserted, skipped: imported.skipped },
        ),
        variant: imported.errors.length > 0 ? "warning" : "success",
      });
    } catch (error) {
      add({
        title: tr("Import gagal"),
        description:
          error instanceof Error ? error.message : tr("Terjadi kesalahan"),
        variant: "destructive",
      });
    } finally {
      setImporting(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      const removed = await resetDDInterData();
      resetState();
      add({
        title: tr("Data DDInter dihapus"),
        description: tr("{count} interaksi dihapus dari database.", {
          count: removed,
        }),
        variant: "success",
      });
    } catch (error) {
      add({
        title: tr("Gagal menghapus data"),
        description:
          error instanceof Error ? error.message : tr("Terjadi kesalahan"),
        variant: "destructive",
      });
    } finally {
      setResetting(false);
    }
  };

  const downloadErrors = (errors: string[]) => {
    const blob = new Blob([errors.join("\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "error-import-interaksi.txt";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const allErrors = [
    ...stats.errors,
    ...(result?.errors ?? []),
  ];

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title={tr("Import Interaksi")}
        description={tr(
          "Unggah file Excel/CSV interaksi obat atau dataset DDInter 2.0 (CSV).",
        )}
        icon={Upload}
      >
        <Button
          variant="outline"
          onClick={downloadInteractionTemplate}
          className="w-full sm:w-auto"
        >
          <Download className="mr-1.5 h-4 w-4" />
          {tr("Unduh Template Excel")}
        </Button>
        <Button
          variant="outline"
          onClick={() => setResetOpen(true)}
          disabled={resetting}
          className="w-full sm:w-auto"
        >
          <RotateCcw className="mr-1.5 h-4 w-4" />
          {tr("Hapus Data DDInter")}
        </Button>
      </PageHeader>

      <Card className="p-4 sm:p-6">
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void handleFiles(event.dataTransfer.files);
          }}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors sm:px-6 sm:py-10 ${
            dragging
              ? "border-primary bg-primary-soft"
              : "border-border bg-muted/30"
          }`}
        >
          <FileSpreadsheet size={40} className="text-primary" />
          <h2 className="mt-3 text-base font-semibold text-main-text">
            {tr("Tarik file Excel/CSV ke sini")}
          </h2>
          <p className="mt-1 max-w-xl text-sm text-secondary-text">
            {tr(
              "Format kolom: No, Obat A, Obat B / Makanan, Jenis Interaksi, Tingkat Keparahan, Mekanisme, Dampak Klinis, Tatalaksana / Saran, Referensi. Dataset DDInter (CSV) juga tetap didukung.",
            )}
          </p>

          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            multiple
            className="hidden"
            onChange={(event) => {
              if (event.target.files) void handleFiles(event.target.files);
              event.target.value = "";
            }}
          />

          <Button
            className="mt-4 w-full sm:w-auto"
            onClick={() => inputRef.current?.click()}
            disabled={parsing || importing}
          >
            <Upload className="mr-1.5 h-4 w-4" />
            {parsing ? tr("Membaca file...") : tr("Pilih File Excel/CSV")}
          </Button>
        </div>

        {files.length > 0 && (
          <ul className="mt-4 space-y-2">
            {files.map((file) => (
              <li
                key={`${file.name}-${file.size}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              >
                <span className="flex min-w-0 items-center gap-2 text-main-text">
                  <FileSpreadsheet size={16} className="shrink-0 text-primary" />
                  <span className="truncate">{file.name}</span>
                </span>
                <span className="shrink-0 text-xs text-secondary-text">
                  {(file.size / 1024).toFixed(0)} KB
                </span>
              </li>
            ))}
          </ul>
        )}

        {!parsing && rows.length > 0 && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-border bg-surface p-3">
              <p className="text-xs text-secondary-text">{tr("Baris terbaca")}</p>
              <p className="text-lg font-semibold text-main-text">
                {stats.totalRows.toLocaleString(locale)}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface p-3">
              <p className="text-xs text-secondary-text">{tr("Siap diimpor")}</p>
              <p className="text-lg font-semibold text-main-text">
                {rows.length.toLocaleString(locale)}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface p-3">
              <p className="text-xs text-secondary-text">{tr("Duplikat dilewati")}</p>
              <p className="text-lg font-semibold text-main-text">
                {stats.duplicates.toLocaleString(locale)}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface p-3">
              <p className="text-xs text-secondary-text">{tr("Error baca")}</p>
              <p className="text-lg font-semibold text-main-text">
                {stats.errors.length.toLocaleString(locale)}
              </p>
            </div>
          </div>
        )}

        {!parsing && rows.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {severityOrder.map((severity) => (
              <Badge key={severity} variant={severityVariant[severity]}>
                {tr(severityLabel[severity])}: {severityCounts[severity].toLocaleString(locale)}
              </Badge>
            ))}
          </div>
        )}

        {!parsing && rows.length > 0 && (
          <div className="mt-5">
            <p className="mb-2 text-xs text-secondary-text sm:hidden">
              {tr("Geser tabel ke samping untuk melihat semua kolom.")}
            </p>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[640px] text-left text-sm sm:min-w-[760px]">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-xs uppercase tracking-wider text-secondary-text">
                  <th className="px-3 py-2 font-semibold">{tr("Obat A")}</th>
                  <th className="px-3 py-2 font-semibold">{tr("Obat B / Makanan")}</th>
                  <th className="px-3 py-2 font-semibold">{tr("Jenis Interaksi")}</th>
                  <th className="px-3 py-2 font-semibold">{tr("Level")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.slice(0, 10).map((row) => (
                  <tr key={ddinterPairKey(row.medicationA, row.medicationB)}>
                    <td className="px-3 py-2 text-main-text">{row.medicationA}</td>
                    <td className="px-3 py-2 text-main-text">{row.medicationB}</td>
                    <td className="px-3 py-2 text-secondary-text">
                      {row.interactionType || "-"}
                    </td>
                    <td className="px-3 py-2">
                      <Badge variant={severityVariant[row.severity]}>
                        {tr(severityLabel[row.severity])}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length > 10 && (
              <p className="border-t border-border px-3 py-2 text-xs text-secondary-text">
                {tr("Menampilkan 10 dari {count} baris.", {
                  count: rows.length.toLocaleString(locale),
                })}
              </p>
            )}
          </div>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Button
            size="lg"
            className="flex-1"
            onClick={handleImport}
            disabled={parsing || importing || rows.length === 0}
          >
            <Play className="mr-2 h-4 w-4" />
            {importing ? tr("Mengimpor...") : tr("Mulai Import")}
          </Button>

          {rows.length > 0 && !importing && (
            <Button
              size="lg"
              variant="outline"
              onClick={() => {
                setFiles([]);
                resetState();
              }}
            >
              <X className="mr-2 h-4 w-4" />
              {tr("Bersihkan")}
            </Button>
          )}
        </div>

        {progress && (
          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-main-text">{tr("Progres import")}</span>
              <span className="text-secondary-text">
                {progress.processed.toLocaleString(locale)} /{" "}
                {progress.total.toLocaleString(locale)} ({progressPercent}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="flex flex-wrap gap-3 text-xs text-secondary-text">
              <span>{tr("Masuk:")} {progress.inserted.toLocaleString(locale)}</span>
              <span>{tr("Dilewati:")} {progress.skipped.toLocaleString(locale)}</span>
              {progress.errors.length > 0 && (
                <span className="text-destructive">
                  Error: {progress.errors.length}
                </span>
              )}
            </div>
          </div>
        )}
      </Card>

      {result && (
        <Card className="p-4 sm:p-6">
          <div className="flex items-start gap-3">
            {result.errors.length === 0 ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
            ) : (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            )}
            <div>
              <h2 className="text-base font-semibold text-main-text">
                {tr("Import selesai")}
              </h2>
              <p className="mt-1 text-sm text-secondary-text">
                {tr("{inserted} interaksi masuk, {skipped} dilewati.", {
                  inserted: result.inserted.toLocaleString(locale),
                  skipped: result.skipped.toLocaleString(locale),
                })}
              </p>
            </div>
          </div>
        </Card>
      )}

      {allErrors.length > 0 && (
        <Card className="p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-base font-semibold text-main-text">
              <AlertTriangle size={18} className="text-warning" />
              {tr("Catatan / error ({count})", { count: allErrors.length })}
            </h2>
            <Button
              size="sm"
              variant="outline"
              onClick={() => downloadErrors(allErrors)}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              {tr("Unduh Log")}
            </Button>
          </div>
          <ul className="mt-3 max-h-64 space-y-1.5 overflow-y-auto text-sm text-secondary-text">
            {allErrors.slice(0, 100).map((error, index) => (
              <li key={`${index}-${error}`} className="rounded bg-muted/50 px-2 py-1">
                {error}
              </li>
            ))}
          </ul>
          {allErrors.length > 100 && (
            <p className="mt-2 text-xs text-secondary-text">
              {tr(
                "Menampilkan 100 dari {count} catatan. Unduh log untuk melihat semuanya.",
                { count: allErrors.length },
              )}
            </p>
          )}
        </Card>
      )}

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title={tr("Hapus semua data DDInter?")}
        description={tr(
          "Semua interaksi dengan sumber DDInter 2.0 akan dihapus dari database. Data interaksi manual tidak terpengaruh.",
        )}
        confirmLabel={tr("Ya, hapus")}
        onConfirm={() => {
          void handleReset();
        }}
      />
    </div>
  );
}
