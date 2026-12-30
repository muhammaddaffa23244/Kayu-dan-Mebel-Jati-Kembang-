import { test } from "node:test";
import assert from "node:assert/strict";
import { batasKirim, pengingat, susunMime, susunRekap, tahapTerjauh } from "../src/lib/rekap-inti.ts";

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
