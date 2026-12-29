import { test } from "node:test";
import assert from "node:assert/strict";
import { MULAI_TOMBOL_BARU_PUBLIK, tombolBaruPublikAktif } from "../src/lib/tampilan.ts";

test("tombol baru pelanggan mulai 12 Jan 2027 00.00 WIB", () => {
  delete process.env.PRATINJAU_TOMBOL;
  assert.equal(new Date(MULAI_TOMBOL_BARU_PUBLIK).toISOString(), "2027-01-11T17:00:00.000Z");
  assert.equal(tombolBaruPublikAktif(Date.parse("2027-01-11T23:59:59+07:00")), false);
  assert.equal(tombolBaruPublikAktif(Date.parse("2027-01-12T00:00:00+07:00")), true);
  assert.equal(tombolBaruPublikAktif(Date.parse("2026-12-29T10:00:00+07:00")), false);
});

test("pratinjau lokal menyalakan tombol baru lebih awal", () => {
  process.env.PRATINJAU_TOMBOL = "1";
  assert.equal(tombolBaruPublikAktif(Date.parse("2026-12-29T10:00:00+07:00")), true);
  delete process.env.PRATINJAU_TOMBOL;
});
