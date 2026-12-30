import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { batasKirim, isiPdfRekap, tahapTerjauh } from "../src/lib/rekap-inti.ts";
import { aman, buatPdfRekap } from "../src/lib/rekap-pdf.ts";

const PERIODE = { sebelum: { dari: "2026-12-28", sampai: "2027-01-13" }, sesudah: { dari: "2027-01-14", sampai: "2027-01-27" } };
const ev = (o: Partial<Record<"page_view" | "view_item" | "add_to_cart" | "begin_checkout" | "purchase", number>> = {}) => ({
  page_view: 0, view_item: 0, add_to_cart: 0, begin_checkout: 0, purchase: 0, ...o,
});
const baris = (tanggal: string, o: Record<string, unknown> = {}) => ({
  tanggal, fase: (tanggal >= "2027-01-14" ? "sesudah" : "sebelum") as "sebelum" | "sesudah",
  klik: 0, tayangan: 0, posisi: 0, pengguna: 10, sesi: 12, sesiOrganik: 0, durasi: 120, sesiAktif: 4, event: ev({ page_view: 30, view_item: 2 }), final: false, ...o,
});
const dasar = { periode: PERIODE, terakhir: new Date(), peringatan: [] };

test("batas rekap terakhir tiga hari setelah periode sesudah", () => {
  assert.equal(batasKirim(PERIODE), "2027-01-30");
});

test("tahap terjauh mengikuti event paling dalam", () => {
  assert.equal(tahapTerjauh(baris("2026-12-30", { event: ev({ view_item: 1, begin_checkout: 1 }) })), "checkout");
  assert.equal(tahapTerjauh(baris("2026-12-30", { sesi: 0, event: ev() })), "belum ada pengunjung");
});

test("isi PDF memakai tanggal kemarin, 14 angka, dan angka hari sebelumnya", () => {
  const l = isiPdfRekap({ ...dasar, hariIni: "2026-12-31", baris: [baris("2026-12-29", { pengguna: 20 }), baris("2026-12-30", { pengguna: 15, tayangan: 4, klik: 1 })] });
  assert.equal(l.tanggal, "2026-12-30");
  assert.equal(l.namaFile, "Rekap SEO Jati Kembang 2026-12-30.pdf");
  assert.equal(l.semua.length, 14);
  const pengguna = l.semua.find((s) => s.label.startsWith("Pengguna"));
  assert.deepEqual([pengguna?.kini, pengguna?.lalu], ["15", "20"]);
  const ctr = l.semua.find((s) => s.label.startsWith("CTR"));
  assert.equal(ctr?.kini, "25%");
  assert.equal(ctr?.lalu, "-"); // tanpa tayangan, CTR tidak bermakna
  assert.equal(ctr?.sumber, "Google Search Console");
  // istilah indikator mengikuti skripsi (impressions, clicks, CTR, average position)
  assert.deepEqual(l.semua.slice(0, 4).map((s) => s.label.split(" (")[0]), ["Impressions", "Clicks", "CTR", "Average position"]);
  assert.match(l.keterangan, /sebelum penerapan SEO On-Page, hari ke-3 dari 17/);
  assert.match(l.status, /sementara/);
  assert.equal(l.tujuh.baris.length, 2);
});

test("PDF rekap terbentuk, bisa dibuka ulang, dan muat banyak hari", async () => {
  const hari = Array.from({ length: 16 }, (_, i) => baris(new Date(Date.UTC(2026, 11, 28 + i)).toISOString().slice(0, 10)));
  const l = isiPdfRekap({ ...dasar, hariIni: "2027-01-13", peringatan: ["Pengambilan data pagi ini gagal: contoh − tanda “khusus”"], baris: hari });
  assert.equal(l.tujuh.baris.length, 7);
  const bytes = await buatPdfRekap(l);
  assert.equal(Buffer.from(bytes.subarray(0, 5)).toString("ascii"), "%PDF-");
  const doc = await PDFDocument.load(bytes);
  assert.ok(doc.getPageCount() >= 1);
  assert.equal(doc.getTitle(), "Rekap SEO Jati Kembang 2027-01-12");
});

test("teks PDF dibersihkan dari tanda di luar Latin-1", () => {
  assert.equal(aman("−3 · “ok” – 5 ✓"), "-3 · \"ok\" - 5 ");
});
