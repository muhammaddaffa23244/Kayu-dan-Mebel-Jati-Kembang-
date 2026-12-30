import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { batasKirim, isiPdfRekap, pengingat, susunMime, susunRekap, tahapTerjauh } from "../src/lib/rekap-inti.ts";
import { aman, buatPdfRekap } from "../src/lib/rekap-pdf.ts";

const PERIODE = { sebelum: { dari: "2026-12-28", sampai: "2027-01-13" }, sesudah: { dari: "2027-01-14", sampai: "2027-01-27" } };
const ev = (o: Partial<Record<"page_view" | "view_item" | "add_to_cart" | "begin_checkout" | "purchase", number>> = {}) => ({
  page_view: 0, view_item: 0, add_to_cart: 0, begin_checkout: 0, purchase: 0, ...o,
});
const baris = (tanggal: string, o: Record<string, unknown> = {}) => ({
  tanggal, fase: (tanggal >= "2027-01-14" ? "sesudah" : "sebelum") as "sebelum" | "sesudah",
  klik: 0, tayangan: 0, posisi: 0, pengguna: 10, sesi: 12, sesiOrganik: 0, durasi: 120, sesiAktif: 4, event: ev({ page_view: 30, view_item: 2 }), final: false, ...o,
});
const dasar = { periode: PERIODE, terakhir: new Date(), terbitSeo: null, peringatan: [], urlPanel: "https://contoh.test/superadmin/monitoring-seo" };

test("subjek memuat angka kemarin dan selisih dengan hari sebelumnya", () => {
  const r = susunRekap({ ...dasar, hariIni: "2026-12-31", baris: [baris("2026-12-29", { pengguna: 20 }), baris("2026-12-30", { pengguna: 15, sesi: 20, klik: 1 })] });
  assert.match(r.subjek, /30 Des.*15 pengguna, 20 kunjungan, 1 klik Google/);
  assert.match(r.teks, /Pengguna: 15 \(−5 dari hari sebelumnya\)/);
  assert.match(r.teks, /hari ke-3 dari 17/);
  assert.match(r.html, /Rata-rata per hari/);
});

test("data kemarin kosong memunculkan peringatan, bukan galat", () => {
  const r = susunRekap({ ...dasar, hariIni: "2027-01-02", baris: [baris("2026-12-30")] });
  assert.match(r.subjek, /data belum lengkap/);
  assert.match(r.teks, /belum tercatat/);
});

test("pengingat publikasi SEO muncul tepat sehari sebelumnya dan sesudahnya", () => {
  assert.ok(pengingat({ hariIni: "2027-01-13", periode: PERIODE, terbitSeo: null }).some((p) => p.startsWith("Besok pukul 00.00")));
  assert.ok(pengingat({ hariIni: "2027-01-14", periode: PERIODE, terbitSeo: null }).some((p) => p.includes("belum terbit")));
  assert.ok(pengingat({ hariIni: "2027-01-14", periode: PERIODE, terbitSeo: new Date("2027-01-13T17:03:00Z") }).some((p) => p.includes("pukul 00.03")));
  assert.ok(pengingat({ hariIni: "2027-01-30", periode: PERIODE, terbitSeo: null }).some((p) => p.includes("email rekap terakhir")));
  assert.equal(batasKirim(PERIODE), "2027-01-30");
});

test("tahap terjauh mengikuti event paling dalam", () => {
  assert.equal(tahapTerjauh(baris("2026-12-30", { event: ev({ view_item: 1, begin_checkout: 1 }) })), "checkout");
  assert.equal(tahapTerjauh(baris("2026-12-30", { sesi: 0, event: ev() })), "belum ada pengunjung");
});

test("MIME base64url berisi subjek UTF-8 dan kedua bagian", () => {
  const raw = susunMime({ dari: "a@contoh.test", ke: "a@contoh.test", subjek: "Rekap 30 Des: 15 pengguna", html: "<p>hai</p>", teks: "hai" });
  const isi = Buffer.from(raw, "base64url").toString("utf8");
  assert.match(isi, /^From: =\?UTF-8\?B\?/);
  assert.match(isi, /To: a@contoh\.test/);
  assert.match(isi, /text\/plain/);
  assert.match(isi, /text\/html/);
  const subjek = /Subject: =\?UTF-8\?B\?([^?]+)\?=/.exec(isi)?.[1] ?? "";
  assert.equal(Buffer.from(subjek, "base64").toString("utf8"), "Rekap 30 Des: 15 pengguna");
});

test("isi PDF memakai tanggal kemarin, 14 angka, dan angka hari sebelumnya", () => {
  const l = isiPdfRekap({ ...dasar, hariIni: "2026-12-31", baris: [baris("2026-12-29", { pengguna: 20 }), baris("2026-12-30", { pengguna: 15, tayangan: 4, klik: 1 })] });
  assert.equal(l.tanggal, "2026-12-30");
  assert.equal(l.namaFile, "Rekap SEO Jati Kembang 2026-12-30.pdf");
  assert.equal(l.semua.length, 14);
  const pengguna = l.semua.find((s) => s.label === "Pengguna");
  assert.deepEqual([pengguna?.kini, pengguna?.lalu], ["15", "20"]);
  assert.equal(l.semua.find((s) => s.label === "CTR")?.kini, "25%");
  assert.equal(l.semua.find((s) => s.label === "CTR")?.lalu, "-"); // tanpa tayangan, CTR tidak bermakna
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

test("MIME dengan lampiran PDF memakai multipart/mixed dan lampirannya utuh", () => {
  const pdf = new Uint8Array([37, 80, 68, 70, 45, 49]);
  const raw = susunMime({ dari: "a@contoh.test", ke: "a@contoh.test", subjek: "Uji", html: "<p>x</p>", teks: "x", lampiran: { nama: "r.pdf", jenis: "application/pdf", isi: pdf } });
  const mime = Buffer.from(raw, "base64url").toString("utf8");
  assert.match(mime, /multipart\/mixed/);
  assert.match(mime, /multipart\/alternative/);
  assert.match(mime, /filename="r\.pdf"/);
  const bagian = mime.split('filename="r.pdf"')[1].split("\r\n\r\n")[1].split("\r\n--")[0];
  assert.equal(Buffer.from(bagian.replace(/\r\n/g, ""), "base64").toString("ascii"), "%PDF-1");
});
