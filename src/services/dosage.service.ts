import { supabase } from "@/lib/supabase";
import type { Medication } from "@/types";
import type { AgeUnit, DoseUnit } from "@/features/dosage-calculator/dosage.calculator";
import type { Database } from "@/lib/database.types";
import { listMedications } from "@/services/medications.service";

export type DosageVerificationStatus =
  | "terverifikasi"
  | "perlu_tinjauan"
  | "referensi_tidak_tersedia";

export interface MedicationFormRecord {
  id: string;
  medicationId: string;
  dosageForm: string;
  route: string;
  concentrationValue?: number;
  concentrationUnit?: string;
  concentrationVolume?: number;
}

export interface MedicationIndicationRecord {
  id: string;
  medicationId: string;
  indicationName: string;
  description: string;
}

export interface MedicationReferenceRecord {
  id: string;
  sourceName: string;
  sourceUrl?: string;
  publicationYear?: number;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface MedicationDosageRecord {
  id: string;
  medicationId: string;
  indicationId?: string;
  ageMin?: number;
  ageMax?: number;
  ageUnit?: AgeUnit;
  doseValue: number;
  doseUnit: DoseUnit;
  frequency: number;
  maxSingleDose?: number;
  maxDailyDose?: number;
  specialInstructions: string;
  verificationStatus: DosageVerificationStatus;
  referenceId?: string;
}

export interface MedicationWarningRecord {
  id: string;
  medicationId: string;
  warningType: string;
  description: string;
}

export interface MedicationDosageProfile {
  medication: Medication;
  forms: MedicationFormRecord[];
  indications: MedicationIndicationRecord[];
  dosages: MedicationDosageRecord[];
  warnings: MedicationWarningRecord[];
  references: MedicationReferenceRecord[];
}

const DOSE_UNITS: DoseUnit[] = [
  "mg/kgBB/dosis",
  "mg/kgBB/hari",
  "mg/dosis",
  "mg/hari",
];

const AGE_UNITS: AgeUnit[] = ["hari", "bulan", "tahun"];

function asNumber(value: number | null): number | undefined {
  return value === null ? undefined : value;
}

function asDoseUnit(value: string): DoseUnit {
  return DOSE_UNITS.includes(value as DoseUnit) ? (value as DoseUnit) : "mg/kgBB/dosis";
}

function asAgeUnit(value: string | null): AgeUnit | undefined {
  return value && AGE_UNITS.includes(value as AgeUnit)
    ? (value as AgeUnit)
    : undefined;
}

function asVerificationStatus(value: string): DosageVerificationStatus {
  if (value === "terverifikasi" || value === "referensi_tidak_tersedia") {
    return value;
  }
  return "perlu_tinjauan";
}

export async function listDosageMedications(): Promise<Medication[]> {
  return listMedications();
}

export async function getMedicationDosageProfile(
  medicationId: string,
): Promise<MedicationDosageProfile> {
  const [medicationResult, formsResult, indicationsResult, dosagesResult, warningsResult, referencesResult] =
    await Promise.all([
      supabase.from("medications").select("*").eq("id", medicationId).single(),
      supabase
        .from("medication_forms")
        .select("*")
        .eq("medication_id", medicationId)
        .order("dosage_form"),
      supabase
        .from("medication_indications")
        .select("*")
        .eq("medication_id", medicationId)
        .order("indication_name"),
      supabase
        .from("medication_dosages")
        .select("*")
        .eq("medication_id", medicationId)
        .order("created_at"),
      supabase
        .from("medication_warnings")
        .select("*")
        .eq("medication_id", medicationId)
        .order("created_at"),
      supabase.from("medication_references").select("*").order("source_name"),
    ]);

  if (medicationResult.error) throw medicationResult.error;
  if (formsResult.error) throw formsResult.error;
  if (indicationsResult.error) throw indicationsResult.error;
  if (dosagesResult.error) throw dosagesResult.error;
  if (warningsResult.error) throw warningsResult.error;
  if (referencesResult.error) throw referencesResult.error;

  const row = medicationResult.data;
  const medication: Medication = {
    id: row.id,
    name: row.name,
    genericName: row.generic_name,
    activeIngredient: row.active_ingredient,
    drugClass: row.drug_class,
    brand: row.brand,
    category: row.category,
    description: row.description,
    uses: row.uses ?? [],
    dosageForm: row.dosage_form,
    strength: row.strength,
    sideEffects: row.side_effects ?? [],
    contraindications: row.contraindications ?? [],
    storage: row.storage,
    imageUrl: row.image_url ?? undefined,
    isPrescription: row.is_prescription,
    createdAt: row.created_at,
  };

  return {
    medication,
    forms: (formsResult.data ?? []).map((form) => ({
      id: form.id,
      medicationId: form.medication_id,
      dosageForm: form.dosage_form,
      route: form.route,
      concentrationValue: asNumber(form.concentration_value),
      concentrationUnit: form.concentration_unit ?? undefined,
      concentrationVolume: asNumber(form.concentration_volume),
    })),
    indications: (indicationsResult.data ?? []).map((indication) => ({
      id: indication.id,
      medicationId: indication.medication_id,
      indicationName: indication.indication_name,
      description: indication.description,
    })),
    dosages: (dosagesResult.data ?? []).map((dosage) => ({
      id: dosage.id,
      medicationId: dosage.medication_id,
      indicationId: dosage.indication_id ?? undefined,
      ageMin: asNumber(dosage.age_min),
      ageMax: asNumber(dosage.age_max),
      ageUnit: asAgeUnit(dosage.age_unit),
      doseValue: dosage.dose_value,
      doseUnit: asDoseUnit(dosage.dose_unit),
      frequency: dosage.frequency,
      maxSingleDose: asNumber(dosage.max_single_dose),
      maxDailyDose: asNumber(dosage.max_daily_dose),
      specialInstructions: dosage.special_instructions,
      verificationStatus: asVerificationStatus(dosage.verification_status),
      referenceId: dosage.reference_id ?? undefined,
    })),
    warnings: (warningsResult.data ?? []).map((warning) => ({
      id: warning.id,
      medicationId: warning.medication_id,
      warningType: warning.warning_type,
      description: warning.description,
    })),
    references: (referencesResult.data ?? []).map((reference) => ({
      id: reference.id,
      sourceName: reference.source_name,
      sourceUrl: reference.source_url ?? undefined,
      publicationYear: reference.publication_year ?? undefined,
      reviewedAt: reference.reviewed_at ?? undefined,
      reviewedBy: reference.reviewed_by ?? undefined,
    })),
  };
}
