import { supabase } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";
import type { InteractionSeverity } from "@/types";

type Insert = Database["public"]["Tables"]["interactions"]["Insert"];

const BATCH_SIZE = 500;

const severityMap: Record<string, InteractionSeverity> = {
  major: "berat",
  mayor: "berat",
  severe: "berat",
  high: "berat",
  tinggi: "berat",
  berat: "berat",
  moderate: "sedang",
  moderat: "sedang",
  medium: "sedang",
  menengah: "sedang",
  sedang: "sedang",
  minor: "ringan",
  mild: "ringan",
  low: "ringan",
  rendah: "ringan",
  ringan: "ringan",
  unknown: "tidak diketahui",
  "tidak diketahui": "tidak diketahui",
};

const recommendationBySeverity: Record<InteractionSeverity, string> = {
  berat:
    "Hindari kombinasi ini bila memungkinkan. Konsultasikan segera dengan dokter atau apoteker.",
  sedang:
    "Gunakan dengan hati-hati. Konsultasikan dengan dokter atau apoteker sebelum dikombinasikan.",
  ringan:
    "Pantau efek samping. Konsultasikan dengan dokter atau apoteker bila diperlukan.",
  "tidak diketahui":
    "Informasi tingkat keparahan belum tersedia. Konsultasikan dengan dokter atau apoteker.",
};

const HEADER_ALIASES = {
  medicationA: ["obata", "obat1", "druga"],
  medicationB: ["obatbmakanan", "obatb", "obat2", "drugb"],
  interactionType: ["jenisinteraksi", "jenis", "tipeinteraksi", "interactiontype"],
  severity: ["tingkatkeparahan", "keparahan", "severity", "level"],
  mechanism: ["mekanisme", "mechanism"],
  clinicalEffect: ["dampakklinis", "dampak", "clinicaleffect", "clinicalimpact"],
  recommendation: [
    "tatalaksanasaran",
    "tatalaksana",
    "saran",
    "management",
    "recommendation",
  ],
  reference: ["referensi", "reference", "sumber", "source"],
  idA: ["ddinterida", "iddruga", "drugida"],
  idB: ["ddinteridb", "iddrugb", "drugidb"],
};

export type InteractionImportRow = {
  medicationA: string;
  medicationB: string;
  severity: InteractionSeverity;
  originalSeverity: string;
  ddinterId: string | null;
  interactionType?: string;
  mechanism?: string;
  clinicalEffect?: string;
  recommendation?: string;
  reference?: string;
};

export type DDInterRow = InteractionImportRow;

export type ParseResult = {
  rows: InteractionImportRow[];
  total: number;
  duplicates: number;
  errors: string[];
};

export type ImportProgress = {
  processed: number;
  total: number;
  inserted: number;
  skipped: number;
  errors: string[];
};

export type ImportResult = {
  total: number;
  inserted: number;
  skipped: number;
  errors: string[];
};

function normalizeHeader(header: string): string {
  return header.replace(/^\ufeff/, "").trim();
}

function normalizeKey(header: string): string {
  return normalizeHeader(header).toLowerCase().replace(/[^a-z0-9]/g, "");
}

function readCell(
  row: Record<string, unknown>,
  aliases: string[]
): string {
  for (const [key, value] of Object.entries(row)) {
    if (!aliases.includes(normalizeKey(key))) continue;
    if (value === null || value === undefined) return "";
    return String(value).trim();
  }

  return "";
}

export function ddinterPairKey(a: string, b: string): string {
  const left = a.toLowerCase();
  const right = b.toLowerCase();
  return left <= right ? `${left}|${right}` : `${right}|${left}`;
}

function toSeverity(level: string): InteractionSeverity {
  return severityMap[level.trim().toLowerCase()] ?? "tidak diketahui";
}

function hasHeader(keys: string[], aliases: string[]): boolean {
  return aliases.some((alias) => keys.includes(alias));
}

export async function parseInteractionFile(file: File): Promise<ParseResult> {
  const { parseSpreadsheetFile } = await import("@/lib/parse-spreadsheet");

  let data: Record<string, unknown>[];

  try {
    data = await parseSpreadsheetFile<Record<string, unknown>>(file);
  } catch (error) {
    throw new Error(
      `Gagal membaca file: ${
        error instanceof Error ? error.message : "format tidak dikenali"
      }`
    );
  }

  if (data.length === 0) {
    throw new Error(
      'File tidak memiliki baris data. Isi sheet "Data" terlebih dahulu.'
    );
  }

  const keys = Object.keys(data[0] ?? {}).map(normalizeKey);
  const hasMedicationA = hasHeader(keys, HEADER_ALIASES.medicationA);
  const hasMedicationB = hasHeader(keys, HEADER_ALIASES.medicationB);

  if (!hasMedicationA || !hasMedicationB) {
    throw new Error(
      'Header file tidak sesuai. Kolom wajib: "Obat A" dan "Obat B / Makanan" (atau format DDInter: Drug_A dan Drug_B).'
    );
  }

  const isLegacyFormat = !hasHeader(keys, ["obata", "obat1"]);

  const rows: InteractionImportRow[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  let duplicates = 0;

  data.forEach((raw, index) => {
    const line = index + 2;
    const isEmpty = Object.values(raw).every(
      (value) => String(value ?? "").trim() === ""
    );

    if (isEmpty) return;

    const medicationA = readCell(raw, HEADER_ALIASES.medicationA);
    const medicationB = readCell(raw, HEADER_ALIASES.medicationB);
    const rawSeverity = readCell(raw, HEADER_ALIASES.severity);

    if (!medicationA || !medicationB) {
      errors.push(
        `Baris ${line}: kolom Obat A atau Obat B / Makanan kosong, dilewati.`
      );
      return;
    }

    if (medicationA.toLowerCase() === medicationB.toLowerCase()) {
      errors.push(`Baris ${line}: obat A dan B sama, dilewati.`);
      return;
    }

    const key = ddinterPairKey(medicationA, medicationB);

    if (seen.has(key)) {
      duplicates += 1;
      return;
    }

    seen.add(key);

    const idA = readCell(raw, HEADER_ALIASES.idA);
    const idB = readCell(raw, HEADER_ALIASES.idB);

    const row: InteractionImportRow = {
      medicationA,
      medicationB,
      severity: toSeverity(rawSeverity),
      originalSeverity: rawSeverity || "Unknown",
      ddinterId: isLegacyFormat
        ? idA && idB
          ? `${idA}-${idB}`
          : `${medicationA}-${medicationB}`
        : null,
    };

    if (!isLegacyFormat) {
      row.interactionType = readCell(raw, HEADER_ALIASES.interactionType);
      row.mechanism = readCell(raw, HEADER_ALIASES.mechanism);
      row.clinicalEffect = readCell(raw, HEADER_ALIASES.clinicalEffect);
      row.recommendation = readCell(raw, HEADER_ALIASES.recommendation);
      row.reference = readCell(raw, HEADER_ALIASES.reference);
    }

    rows.push(row);
  });

  return {
    rows,
    total: data.length,
    duplicates,
    errors,
  };
}

function buildDescription(row: InteractionImportRow): string {
  const sections: string[] = [];

  if (row.interactionType) {
    sections.push(`Jenis interaksi: ${row.interactionType}`);
  }

  if (row.mechanism) {
    sections.push(`Mekanisme: ${row.mechanism}`);
  }

  if (row.clinicalEffect) {
    sections.push(`Dampak klinis: ${row.clinicalEffect}`);
  }

  if (sections.length > 0) {
    return sections.join("\n");
  }

  if (row.ddinterId) {
    return `[DDInter 2.0] Interaksi antara ${row.medicationA} dan ${row.medicationB} (level: ${row.originalSeverity}).`;
  }

  return `Interaksi antara ${row.medicationA} dan ${row.medicationB}.`;
}

function toInsert(row: InteractionImportRow): Insert {
  const isDataset = Boolean(row.ddinterId);
  const reference = row.reference?.trim();

  return {
    medication_a: row.medicationA,
    medication_b: row.medicationB,
    severity: row.severity,
    description: buildDescription(row),
    recommendation: isDataset
      ? `[DDInter 2.0] ${recommendationBySeverity[row.severity]}`
      : row.recommendation?.trim() || recommendationBySeverity[row.severity],
    source: reference || (isDataset ? "DDInter 2.0" : "Import Excel"),
    ddinter_id: row.ddinterId,
    original_severity: row.originalSeverity,
  };
}

export async function checkImportReady(): Promise<{
  ready: boolean;
  message?: string;
}> {
  const { error } = await supabase
    .from("interactions")
    .select("pair_key")
    .limit(1);

  if (error) {
    return {
      ready: false,
      message:
        "Skema impor belum tersedia. Jalankan migrasi database terlebih dahulu.",
    };
  }

  return { ready: true };
}

export async function importDDInterRows(
  rows: InteractionImportRow[],
  onProgress?: (progress: ImportProgress) => void
): Promise<ImportResult> {
  let inserted = 0;
  let skipped = 0;
  let processed = 0;
  const errors: string[] = [];

  for (let start = 0; start < rows.length; start += BATCH_SIZE) {
    const chunk = rows.slice(start, start + BATCH_SIZE);

    const { data, error } = await supabase
      .from("interactions")
      .upsert(chunk.map(toInsert), {
        onConflict: "pair_key",
        ignoreDuplicates: true,
      })
      .select("id");

    if (error) {
      errors.push(
        `Batch ${Math.floor(start / BATCH_SIZE) + 1}: ${error.message}`
      );
      processed += chunk.length;
      skipped += chunk.length;
    } else {
      const insertedNow = data?.length ?? 0;
      inserted += insertedNow;
      skipped += chunk.length - insertedNow;
      processed += chunk.length;
    }

    onProgress?.({
      processed,
      total: rows.length,
      inserted,
      skipped,
      errors,
    });
  }

  return {
    total: rows.length,
    inserted,
    skipped,
    errors,
  };
}

export async function resetDDInterData(): Promise<number> {
  const { data, error } = await supabase.rpc("reset_ddinter_interactions");
  if (error) throw error;
  return typeof data === "number" ? data : 0;
}
