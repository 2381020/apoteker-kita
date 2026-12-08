export type AgeUnit = "hari" | "bulan" | "tahun";

export type DoseUnit =
  | "mg/kgBB/dosis"
  | "mg/kgBB/hari"
  | "mg/dosis"
  | "mg/hari";

export type AgeGroup =
  | "neonatus"
  | "bayi"
  | "anak"
  | "remaja"
  | "dewasa"
  | "lansia";

export interface PatientData {
  weightKg: number;
  ageValue: number;
  ageUnit: AgeUnit;
  frequency: number;
}

export interface DoseRule {
  doseValue: number;
  doseUnit: DoseUnit;
  frequency: number;
  maxSingleDose?: number;
  maxDailyDose?: number;
}

export interface ValidationIssue {
  field: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: string[];
}

export interface DoseCalculation {
  perDose: number;
  dailyDose: number;
  frequency: number;
  intervalHours?: number;
}

export interface MaximumDoseValidation {
  exceedsSingleDose: boolean;
  exceedsDailyDose: boolean;
  messages: string[];
}

export const DOSE_UNITS: DoseUnit[] = [
  "mg/kgBB/dosis",
  "mg/kgBB/hari",
  "mg/dosis",
  "mg/hari",
];

export const AGE_UNITS: AgeUnit[] = ["hari", "bulan", "tahun"];

export const DOSE_UNIT_LABELS: Record<DoseUnit, string> = {
  "mg/kgBB/dosis": "mg/kgBB/dosis",
  "mg/kgBB/hari": "mg/kgBB/hari",
  "mg/dosis": "mg/dosis",
  "mg/hari": "mg/hari",
};

const AGE_GROUP_RANGES: {
  group: AgeGroup;
  min: number;
  max: number;
  note?: string;
}[] = [
  { group: "neonatus", min: 0, max: 29, note: "Dosis harus diverifikasi dokter" },
  { group: "bayi", min: 29, max: 366 },
  { group: "anak", min: 366, max: 4381 },
  { group: "remaja", min: 4381, max: 6571 },
  { group: "dewasa", min: 6571, max: 23726 },
  {
    group: "lansia",
    min: 23726,
    max: Number.POSITIVE_INFINITY,
    note: "Periksa fungsi ginjal/hati",
  },
];

export function roundTo(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function isPositiveFinite(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

export function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

export function ageToDays(age: number, unit: AgeUnit): number {
  if (!Number.isFinite(age) || age < 0) return Number.NaN;
  if (unit === "hari") return age;
  if (unit === "bulan") return age * 30.4375;
  return age * 365.25;
}

export function determineAgeGroup(ageInDays: number): {
  group: AgeGroup;
  ageInDays: number;
  note?: string;
} {
  const info = AGE_GROUP_RANGES.find(
    (item) => ageInDays >= item.min && ageInDays < item.max,
  );

  if (!info) {
    return { group: "dewasa", ageInDays };
  }

  return { group: info.group, ageInDays, note: info.note };
}

export function validatePatientData(patient: PatientData): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: string[] = [];

  if (!isPositiveFinite(patient.weightKg)) {
    errors.push({
      field: "weightKg",
      message: "Berat badan harus berupa angka lebih dari 0",
    });
  }

  if (!isPositiveFinite(patient.ageValue)) {
    errors.push({
      field: "ageValue",
      message: "Usia harus berupa angka lebih dari 0",
    });
  }

  if (!isPositiveInteger(patient.frequency) || patient.frequency > 365) {
    errors.push({
      field: "frequency",
      message: "Frekuensi harus bilangan bulat 1-365 kali/hari",
    });
  }

  if (isPositiveFinite(patient.ageValue)) {
    const group = determineAgeGroup(
      ageToDays(patient.ageValue, patient.ageUnit),
    ).group;

    if (group === "neonatus") {
      warnings.push(
        "Neonatus memerlukan penilaian klinis khusus. Hasil bukan rekomendasi dosis tervalidasi.",
      );
    } else if (group === "bayi") {
      warnings.push(
        "Bayi dapat memerlukan penyesuaian dosis berdasarkan usia gestasi dan fungsi organ.",
      );
    } else if (group === "lansia") {
      warnings.push(
        "Lansia berisiko akumulasi obat. Periksa fungsi ginjal dan hati.",
      );
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validateDosage(rule: DoseRule): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: string[] = [];

  if (!isPositiveFinite(rule.doseValue)) {
    errors.push({
      field: "doseValue",
      message: "Nilai dosis harus berupa angka lebih dari 0",
    });
  }

  if (!isPositiveInteger(rule.frequency) || rule.frequency > 365) {
    errors.push({
      field: "frequency",
      message: "Frekuensi harus bilangan bulat 1-365 kali/hari",
    });
  }

  if (!DOSE_UNITS.includes(rule.doseUnit)) {
    errors.push({
      field: "doseUnit",
      message: "Satuan dosis tidak dikenali",
    });
  }

  if (
    rule.maxSingleDose !== undefined &&
    (!Number.isFinite(rule.maxSingleDose) || rule.maxSingleDose < 0)
  ) {
    errors.push({
      field: "maxSingleDose",
      message: "Dosis maksimal per pemberian tidak valid",
    });
  }

  if (
    rule.maxDailyDose !== undefined &&
    (!Number.isFinite(rule.maxDailyDose) || rule.maxDailyDose < 0)
  ) {
    errors.push({
      field: "maxDailyDose",
      message: "Dosis maksimal harian tidak valid",
    });
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function calculateDosePerAdministration(
  weightKg: number,
  doseValue: number,
  doseUnit: DoseUnit,
  frequency: number,
): number {
  if (!isPositiveFinite(weightKg) || !isPositiveFinite(doseValue)) return 0;
  if (!isPositiveInteger(frequency)) return 0;

  switch (doseUnit) {
    case "mg/kgBB/dosis":
      return roundTo(weightKg * doseValue);
    case "mg/kgBB/hari":
      return roundTo((weightKg * doseValue) / frequency);
    case "mg/dosis":
      return roundTo(doseValue);
    case "mg/hari":
      return roundTo(doseValue / frequency);
    default:
      return 0;
  }
}

export function calculateDailyDose(
  weightKg: number,
  doseValue: number,
  doseUnit: DoseUnit,
  frequency: number,
): number {
  if (!isPositiveFinite(weightKg) || !isPositiveFinite(doseValue)) return 0;
  if (!isPositiveInteger(frequency)) return 0;

  switch (doseUnit) {
    case "mg/kgBB/dosis":
      return roundTo(weightKg * doseValue * frequency);
    case "mg/kgBB/hari":
      return roundTo(weightKg * doseValue);
    case "mg/dosis":
      return roundTo(doseValue * frequency);
    case "mg/hari":
      return roundTo(doseValue);
    default:
      return 0;
  }
}

export function calculateDose(
  weightKg: number,
  doseValue: number,
  doseUnit: DoseUnit,
  frequency: number,
): DoseCalculation {
  const perDose = calculateDosePerAdministration(
    weightKg,
    doseValue,
    doseUnit,
    frequency,
  );
  const dailyDose = calculateDailyDose(
    weightKg,
    doseValue,
    doseUnit,
    frequency,
  );

  return {
    perDose,
    dailyDose,
    frequency,
    intervalHours: frequency > 0 ? roundTo(24 / frequency, 2) : undefined,
  };
}

export function convertMgToMl(
  doseMg: number,
  concentrationValue: number,
  concentrationVolumeMl: number,
): number {
  if (
    !isPositiveFinite(doseMg) ||
    !isPositiveFinite(concentrationValue) ||
    !isPositiveFinite(concentrationVolumeMl)
  ) {
    return 0;
  }

  const concentrationPerMl = concentrationValue / concentrationVolumeMl;
  return roundTo(doseMg / concentrationPerMl);
}

export function validateConcentration(
  concentrationValue: number,
  concentrationVolumeMl: number,
): ValidationResult {
  const errors: ValidationIssue[] = [];

  if (!isPositiveFinite(concentrationValue)) {
    errors.push({
      field: "concentrationValue",
      message: "Konsentrasi obat harus berupa angka lebih dari 0",
    });
  }

  if (!isPositiveFinite(concentrationVolumeMl)) {
    errors.push({
      field: "concentrationVolumeMl",
      message: "Volume konsentrasi harus berupa angka lebih dari 0",
    });
  }

  return { valid: errors.length === 0, errors, warnings: [] };
}

export function validateMaximumDose(
  perDose: number,
  dailyDose: number,
  maxSingleDose?: number,
  maxDailyDose?: number,
): MaximumDoseValidation {
  const messages: string[] = [];
  const exceedsSingleDose =
    maxSingleDose !== undefined &&
    isPositiveFinite(maxSingleDose) &&
    perDose > maxSingleDose;
  const exceedsDailyDose =
    maxDailyDose !== undefined &&
    isPositiveFinite(maxDailyDose) &&
    dailyDose > maxDailyDose;

  if (exceedsSingleDose) {
    messages.push("Dosis per pemberian melebihi batas maksimum referensi");
  }

  if (exceedsDailyDose) {
    messages.push("Total dosis harian melebihi batas maksimum referensi");
  }

  return { exceedsSingleDose, exceedsDailyDose, messages };
}
