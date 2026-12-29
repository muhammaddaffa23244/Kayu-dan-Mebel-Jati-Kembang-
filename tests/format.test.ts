import { test } from "node:test";
import assert from "node:assert/strict";
import { angkaDesimal, hariTanggal, rentangTanggal } from "../src/lib/format.ts";

test("hariTanggal memakai nama hari dan tanggal WIB tanpa nol di depan", () => {
  assert.equal(hariTanggal(new Date("2026-12-29T14:00:00Z")), "Selasa, 29 Desember 2026");
  // 1 Jan 00.30 WIB masih 31 Des di UTC
  assert.equal(hariTanggal(new Date("2026-12-31T17:30:00Z")), "Jumat, 1 Januari 2027");
});

test("rentangTanggal meringkas bulan dan tahun yang sama", () => {
  const wib = (s: string) => new Date(`${s}T12:00:00+07:00`);
  assert.equal(rentangTanggal(wib("2026-12-01"), wib("2026-12-29")), "1–29 Desember 2026");
  assert.equal(rentangTanggal(wib("2026-11-28"), wib("2026-12-29")), "28 November – 29 Desember 2026");
  assert.equal(rentangTanggal(wib("2026-12-29"), wib("2027-01-11")), "29 Desember 2026 – 11 Januari 2027");
  assert.equal(rentangTanggal(wib("2026-12-29"), wib("2026-12-29")), "29 Desember 2026");
  // teks yyyy-mm-dd dari input tanggal dibaca sebagai tanggal WIB
  assert.equal(rentangTanggal("2026-12-01", "2026-12-29"), "1–29 Desember 2026");
});

test("angkaDesimal memakai koma dan satu angka di belakang koma", () => {
  assert.equal(angkaDesimal(4.5), "4,5");
  assert.equal(angkaDesimal(5), "5,0");
  assert.equal(angkaDesimal(4.25), "4,3");
});
