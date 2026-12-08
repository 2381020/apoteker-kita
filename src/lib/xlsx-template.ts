import * as XLSX from "xlsx";

const MEDICATION_HEADERS = [
  "Nama",
  "Nama Generik",
  "Merk",
  "Kategori",
  "Deskripsi",
  "Kegunaan",
  "Bentuk Sediaan",
  "Kekuatan",
  "Efek Samping",
  "Kontraindikasi",
  "Penyimpanan",
  "Obat Keras",
];

const MEDICATION_EXAMPLE = [
  "Paracetamol",
  "Paracetamol",
  "Panadol",
  "Analgesik",
  "Obat pereda nyeri dan penurun demam.",
  "Meredakan nyeri ringan; Menurunkan demam",
  "Tablet",
  "500 mg",
  "Mual; Ruam kulit",
  "Gagal hati berat",
  "Suhu kamar di bawah 30°C",
  "Tidak",
];

const INTERACTION_HEADERS = [
  "No",
  "Obat A",
  "Obat B / Makanan",
  "Jenis Interaksi",
  "Tingkat Keparahan",
  "Mekanisme",
  "Dampak Klinis",
  "Tatalaksana / Saran",
  "Referensi",
];

const INTERACTION_EXAMPLE = [
  1,
  "Warfarin",
  "Asam Asetilsalisilat",
  "Farmakodinamik",
  "Berat",
  "Keduanya memengaruhi hemostasis: warfarin menurunkan sintesis faktor pembekuan, sedangkan asam asetilsalisilat menghambat agregasi trombosit.",
  "Risiko perdarahan meningkat secara bermakna, termasuk perdarahan gastrointestinal dan intrakranial.",
  "Hindari kombinasi bila tidak ada indikasi jelas. Jika harus digunakan bersama, pantau INR dan tanda perdarahan secara ketat.",
  "Stockley's Drug Interactions, 2023",
];

const PHARMACY_HEADERS = [
  "Nama",
  "Alamat",
  "Kota",
  "Telepon",
  "Jarak",
  "Rating",
  "Buka",
  "Layanan",
];

const PHARMACY_EXAMPLE = [
  "Apotek Sehat Jaya",
  "Jl. Kesehatan No. 10",
  "Jakarta Selatan",
  "021-123456",
  "1,2 km",
  4.5,
  "Ya",
  "Antar obat; Konsultasi apoteker",
];

type SheetSpec = {
  name: string;
  rows: (string | number)[][];
  widths?: number[];
};

function buildWorkbook(sheets: SheetSpec[]): XLSX.WorkBook {
  const workbook = XLSX.utils.book_new();

  for (const sheet of sheets) {
    const worksheet = XLSX.utils.aoa_to_sheet(sheet.rows);
    const columnCount = Math.max(...sheet.rows.map((row) => row.length));

    worksheet["!cols"] = Array.from({ length: columnCount }, (_, index) => ({
      wch: sheet.widths?.[index] ?? 18,
    }));

    XLSX.utils.book_append_sheet(workbook, worksheet, sheet.name);
  }

  return workbook;
}

export function downloadInteractionTemplate() {
  const guideline: (string | number)[][] = [
    ["PETUNJUK PENGISIAN TEMPLATE INTERAKSI OBAT"],
    [],
    ["1.", "Isi data pada sheet \"Data\". Jangan mengubah nama kolom pada baris pertama."],
    ["2.", "Satu baris mewakili satu pasangan interaksi. Jangan memasukkan pasangan yang sama dua kali (A + B dan B + A dianggap sama)."],
    ["3.", "Kolom No hanya nomor urut dan tidak wajib diisi."],
    ["4.", "Kolom Obat B / Makanan dapat berisi nama obat atau nama makanan."],
    ["5.", "Kolom Tingkat Keparahan: isi \"Ringan\", \"Sedang\", \"Berat\", atau \"Tidak diketahui\"."],
    ["6.", "Kolom Referensi: tulis sumber data, misalnya nama buku, jurnal, atau situs resmi."],
    ["7.", "Baris contoh di bawah hanya ilustrasi. Jangan menyalin baris contoh ke sheet Data."],
    [],
    ["CONTOH PENGISIAN"],
    INTERACTION_HEADERS,
    INTERACTION_EXAMPLE,
  ];

  const workbook = buildWorkbook([
    {
      name: "Petunjuk",
      rows: guideline,
      widths: [5, 70, 18, 18, 20, 40, 40, 44, 32],
    },
    {
      name: "Data",
      rows: [INTERACTION_HEADERS],
      widths: [6, 22, 24, 20, 18, 44, 44, 48, 34],
    },
  ]);

  XLSX.writeFile(workbook, "template-interaksi-obat.xlsx");
}

export function downloadMedicationTemplate() {
  const guideline: (string | number)[][] = [
    ["PETUNJUK PENGISIAN TEMPLATE OBAT"],
    [],
    ["1.", "Isi data pada sheet \"Data\". Jangan mengubah nama kolom pada baris pertama."],
    ["2.", "Kolom Kegunaan, Efek Samping, dan Kontraindikasi: pisahkan setiap item dengan titik koma (;)."],
    ["3.", "Kolom Obat Keras: isi \"Ya\" atau \"Tidak\"."],
    ["4.", "Baris contoh di bawah hanya ilustrasi. Jangan menyalin baris contoh ke sheet Data."],
    [],
    ["CONTOH PENGISIAN"],
    MEDICATION_HEADERS,
    MEDICATION_EXAMPLE,
  ];

  const workbook = buildWorkbook([
    {
      name: "Petunjuk",
      rows: guideline,
      widths: [5, 70, 18, 18, 30, 30, 16, 12, 20, 20, 26, 12],
    },
    {
      name: "Data",
      rows: [MEDICATION_HEADERS],
      widths: [18, 18, 16, 16, 32, 30, 16, 12, 22, 22, 26, 12],
    },
  ]);

  XLSX.writeFile(workbook, "template-obat.xlsx");
}

export function downloadPharmacyTemplate() {
  const guideline: (string | number)[][] = [
    ["PETUNJUK PENGISIAN TEMPLATE APOTEK"],
    [],
    ["1.", "Isi data pada sheet \"Data\". Jangan mengubah nama kolom pada baris pertama."],
    ["2.", "Kolom Layanan: pisahkan setiap layanan dengan titik koma (;)."],
    ["3.", "Kolom Buka: isi \"Ya\" atau \"Tidak\"."],
    ["4.", "Kolom Rating: isi angka 0 sampai 5 (contoh: 4.5)."],
    ["5.", "Baris contoh di bawah hanya ilustrasi. Jangan menyalin baris contoh ke sheet Data."],
    [],
    ["CONTOH PENGISIAN"],
    PHARMACY_HEADERS,
    PHARMACY_EXAMPLE,
  ];

  const workbook = buildWorkbook([
    {
      name: "Petunjuk",
      rows: guideline,
      widths: [5, 68, 18, 18, 16, 10, 10, 34],
    },
    {
      name: "Data",
      rows: [PHARMACY_HEADERS],
      widths: [22, 32, 18, 16, 12, 10, 10, 34],
    },
  ]);

  XLSX.writeFile(workbook, "template-apotek.xlsx");
}
