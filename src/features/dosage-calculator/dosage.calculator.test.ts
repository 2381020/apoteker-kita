import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateDose,
  calculateDosePerAdministration,
  calculateDailyDose,
  convertMgToMl,
  determineAgeGroup,
  validateConcentration,
  validateDosage,
  validateMaximumDose,
  validatePatientData,
} from "./dosage.calculator.ts";

// Catatan: seluruh angka pada pengujian ini adalah data simulasi matematis,
// bukan rekomendasi dosis klinis.

test("mg/kgBB/dosis menghitung dosis per pemberian dan total harian", () => {
  const result = calculateDose(20, 10, "mg/kgBB/dosis", 3);

  assert.equal(result.perDose, 200);
  assert.equal(result.dailyDose, 600);
  assert.equal(result.frequency, 3);
  assert.equal(result.intervalHours, 8);
});

test("mg/kgBB/hari membagi total harian dengan frekuensi", () => {
  const result = calculateDose(20, 15, "mg/kgBB/hari", 3);

  assert.equal(result.dailyDose, 300);
  assert.equal(result.perDose, 100);
});

test("mg/dosis memakai nilai dosis langsung", () => {
  const result = calculateDose(40, 250, "mg/dosis", 3);

  assert.equal(result.perDose, 250);
  assert.equal(result.dailyDose, 750);
});

test("mg/hari membagi dosis harian dengan frekuensi", () => {
  const result = calculateDose(40, 900, "mg/hari", 3);

  assert.equal(result.dailyDose, 900);
  assert.equal(result.perDose, 300);
});

test("konversi mg ke mL menangani konsentrasi 125 mg/5 mL", () => {
  assert.equal(convertMgToMl(150, 125, 5), 6);
  assert.equal(convertMgToMl(250, 500, 5), 2.5);
  assert.equal(convertMgToMl(100, 0, 5), 0);
});

test("validasi dosis maksimal mendeteksi batas per pemberian dan harian", () => {
  const result = validateMaximumDose(250, 750, 200, 700);

  assert.equal(result.exceedsSingleDose, true);
  assert.equal(result.exceedsDailyDose, true);
  assert.equal(result.messages.length, 2);
});

test("validasi pasien menolak input kosong, nol, dan negatif", () => {
  const empty = validatePatientData({
    weightKg: Number.NaN,
    ageValue: Number.NaN,
    ageUnit: "tahun",
    frequency: Number.NaN,
  });
  const zero = validatePatientData({
    weightKg: 0,
    ageValue: 0,
    ageUnit: "tahun",
    frequency: 0,
  });
  const negative = validatePatientData({
    weightKg: -10,
    ageValue: -1,
    ageUnit: "bulan",
    frequency: -3,
  });

  assert.equal(empty.valid, false);
  assert.equal(zero.valid, false);
  assert.equal(negative.valid, false);
});

test("frekuensi harus bilangan bulat positif", () => {
  const decimal = validateDosage({
    doseValue: 10,
    doseUnit: "mg/kgBB/dosis",
    frequency: 2.5,
  });
  const zero = validateDosage({
    doseValue: 10,
    doseUnit: "mg/kgBB/dosis",
    frequency: 0,
  });

  assert.equal(decimal.valid, false);
  assert.equal(zero.valid, false);
});

test("konsentrasi obat harus valid", () => {
  assert.equal(validateConcentration(0, 5).valid, false);
  assert.equal(validateConcentration(125, 0).valid, false);
  assert.equal(validateConcentration(-1, 5).valid, false);
  assert.equal(validateConcentration(125, 5).valid, true);
});

test("nilai dosis negatif atau nol ditolak", () => {
  assert.equal(
    validateDosage({
      doseValue: 0,
      doseUnit: "mg/dosis",
      frequency: 3,
    }).valid,
    false,
  );
  assert.equal(
    validateDosage({
      doseValue: -5,
      doseUnit: "mg/dosis",
      frequency: 3,
    }).valid,
    false,
  );
});

test("pembagian dosis memakai pembulatan dua desimal", () => {
  assert.equal(calculateDosePerAdministration(10, 5, "mg/kgBB/hari", 3), 16.67);
  assert.equal(calculateDailyDose(10, 5, "mg/kgBB/hari", 3), 50);
});

test("kelompok usia ditentukan dari umur dalam hari", () => {
  assert.equal(determineAgeGroup(10).group, "neonatus");
  assert.equal(determineAgeGroup(100).group, "bayi");
  assert.equal(determineAgeGroup(3650).group, "anak");
  assert.equal(determineAgeGroup(12000).group, "dewasa");
  assert.equal(determineAgeGroup(30000).group, "lansia");
});
