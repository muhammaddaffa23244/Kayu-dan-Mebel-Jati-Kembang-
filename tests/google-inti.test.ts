import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createVerify } from "node:crypto";
import { bacaAkunLayanan, buatJwt, rentangPeriode, uraiGsc, uraiGa4, rentangPencatatan, faseTanggal, susunHarian, ringkasFase } from "../src/lib/google-inti.ts";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64");

test("bacaAkunLayanan menerima service_account dan menolak yang lain", () => {
  assert.equal(bacaAkunLayanan(undefined), null);
  assert.equal(bacaAkunLayanan("bukan-base64-json"), null);
  assert.equal(bacaAkunLayanan(b64({ type: "user", client_email: "a@b", private_key: pem })), null);
  assert.equal(
    bacaAkunLayanan(b64({ type: "service_account", client_email: "sa@x.iam.gserviceaccount.com", private_key: pem }))?.client_email,
    "sa@x.iam.gserviceaccount.com",
  );
});

test("buatJwt bertanda tangan RS256 yang valid, juga bila private_key memakai \\n literal", () => {
  const sa = { client_email: "sa@x", private_key: pem.replace(/\n/g, "\\n") };
  const jwt = buatJwt(sa, "scope-a", 1_000);
  const [h, k, s] = jwt.split(".");
  assert.deepEqual(JSON.parse(Buffer.from(h, "base64url").toString()), { alg: "RS256", typ: "JWT" });
  assert.deepEqual(JSON.parse(Buffer.from(k, "base64url").toString()), {
    iss: "sa@x",
    scope: "scope-a",
    aud: "https://oauth2.googleapis.com/token",
    iat: 1000,
    exp: 4600,
  });
  assert.ok(createVerify("RSA-SHA256").update(`${h}.${k}`).verify(publicKey, Buffer.from(s, "base64url")));
});

test("rentangPeriode", () => {
  assert.deepEqual(rentangPeriode("7h", "2027-01-07"), { kunci: "7h", dari: "2027-01-01", sampai: "2027-01-07", label: "7 hari terakhir", belumMulai: false });
  assert.equal(rentangPeriode("28h", "2027-01-07").dari, "2026-12-11");
  assert.equal(rentangPeriode("ngawur", "2027-01-07").kunci, "28h");
  assert.equal(rentangPeriode(undefined, "2027-01-07").kunci, "28h");
  assert.deepEqual(rentangPeriode("sebelum", "2027-01-07"), {
    kunci: "sebelum",
    dari: "2026-12-28",
    sampai: "2027-01-07",
    label: "Periode sebelum SEO",
    belumMulai: false,
  });
  assert.equal(rentangPeriode("sebelum", "2027-03-01").sampai, "2027-01-13");
  assert.equal(rentangPeriode("sesudah", "2027-01-07").belumMulai, true);
  assert.deepEqual(rentangPeriode("sebelum", "2026-12-27"), { kunci: "sebelum", dari: "2026-12-28", sampai: "2027-01-13", label: "Periode sebelum SEO", belumMulai: true });
  assert.equal(rentangPeriode("sesudah", "2027-02-01").sampai, "2027-01-27");
});

test("uraiGsc tanpa rows menjadi nol, dengan rows dijumlah", () => {
  assert.deepEqual(uraiGsc({}, {}, {}, {}), { klik: 0, tayangan: 0, ctr: 0, posisi: 0, harian: [], kueri: [], halaman: [] });
  const r = uraiGsc(
    { rows: [{ clicks: 2, impressions: 40, position: 12.5 }] },
    { rows: [{ keys: ["2027-01-01"], clicks: 2, impressions: 40 }] },
    { rows: [{ keys: ["kusen jati madiun"], clicks: 1, impressions: 9, position: 4.2 }] },
    { rows: [{ keys: ["https://www.jatikembang.my.id/"], clicks: 2, impressions: 30, position: 8 }] },
  );
  assert.equal(r.klik, 2);
  assert.equal(r.tayangan, 40);
  assert.equal(r.ctr, 0.05);
  assert.equal(r.posisi, 12.5);
  assert.deepEqual(r.harian, [{ tanggal: "2027-01-01", klik: 2, tayangan: 40 }]);
  assert.deepEqual(r.kueri[0], { kunci: "kusen jati madiun", klik: 1, tayangan: 9, posisi: 4.2 });
  assert.equal(r.halaman[0].kunci, "https://www.jatikembang.my.id/");
});

test("uraiGa4 membaca metrik dan event, yang hilang jadi nol", () => {
  const r = uraiGa4(
    { rows: [{ metricValues: [{ value: "9" }, { value: "14" }] }] },
    { rows: [{ metricValues: [{ value: "2" }] }] },
    {
      rows: [
        { dimensionValues: [{ value: "page_view" }], metricValues: [{ value: "31" }] },
        { dimensionValues: [{ value: "scroll" }], metricValues: [{ value: "5" }] },
      ],
    },
  );
  assert.deepEqual(r, { pengguna: 9, sesi: 14, sesiOrganik: 2, event: { page_view: 31, view_item: 0, add_to_cart: 0, begin_checkout: 0, purchase: 0 } });
  assert.equal(uraiGa4({}, {}, {}).event.purchase, 0);
  assert.equal(uraiGa4(null, null, null).pengguna, 0);
});

test("rentangPencatatan: mulai 28 Des, sampai kemarin, berhenti 27 Jan", () => {
  assert.equal(rentangPencatatan("2026-12-27"), null);
  assert.equal(rentangPencatatan("2026-12-28"), null);
  assert.deepEqual(rentangPencatatan("2026-12-29"), { dari: "2026-12-28", sampai: "2026-12-28" });
  assert.deepEqual(rentangPencatatan("2027-01-07"), { dari: "2026-12-28", sampai: "2027-01-06" });
  assert.deepEqual(rentangPencatatan("2027-03-01"), { dari: "2026-12-28", sampai: "2027-01-27" });
  // rekap 23.59 WIB ikut mencatat hari ini
  assert.deepEqual(rentangPencatatan("2026-12-28", true), { dari: "2026-12-28", sampai: "2026-12-28" });
  assert.deepEqual(rentangPencatatan("2026-12-31", true), { dari: "2026-12-28", sampai: "2026-12-31" });
  assert.deepEqual(rentangPencatatan("2027-01-29", true), { dari: "2026-12-28", sampai: "2027-01-27" });
});

test("faseTanggal membagi periode sebelum dan sesudah", () => {
  assert.equal(faseTanggal("2026-12-27"), null);
  assert.equal(faseTanggal("2026-12-28"), "sebelum");
  assert.equal(faseTanggal("2027-01-13"), "sebelum");
  assert.equal(faseTanggal("2027-01-14"), "sesudah");
  assert.equal(faseTanggal("2027-01-27"), "sesudah");
  assert.equal(faseTanggal("2027-01-28"), null);
});

test("susunHarian menggabungkan GSC dan GA4 per tanggal, tanggal kosong jadi 0", () => {
  const gsc = { rows: [{ keys: ["2026-12-29"], clicks: 2, impressions: 40, position: 12.5 }] };
  const umum = { rows: [{ dimensionValues: [{ value: "20261229" }], metricValues: [{ value: "5" }, { value: "7" }, { value: "420.6" }, { value: "4" }] },
                        { dimensionValues: [{ value: "20261230" }], metricValues: [{ value: "3" }, { value: "3" }] }] };
  const organik = { rows: [{ dimensionValues: [{ value: "20261229" }], metricValues: [{ value: "2" }] }] };
  const event = { rows: [{ dimensionValues: [{ value: "20261230" }, { value: "view_item" }], metricValues: [{ value: "4" }] },
                         { dimensionValues: [{ value: "20261230" }, { value: "lain" }], metricValues: [{ value: "9" }] }] };
  const b = susunHarian(gsc, umum, organik, event, "2026-12-29", "2026-12-31", "2027-01-01");
  assert.equal(b.length, 3);
  assert.deepEqual(b[0], { tanggal: "2026-12-29", fase: "sebelum", klik: 2, tayangan: 40, posisi: 12.5, pengguna: 5, sesi: 7, sesiOrganik: 2, durasi: 421, sesiAktif: 4,
    event: { page_view: 0, view_item: 0, add_to_cart: 0, begin_checkout: 0, purchase: 0 }, final: true });
  assert.equal(b[1].event.view_item, 4);
  assert.equal(b[1].klik, 0);
  assert.equal(b[1].final, false);
  assert.equal(b[2].pengguna, 0);
  assert.equal(b[1].durasi, 0, "GA4 tanpa kolom durasi tetap 0");
  assert.equal(susunHarian(null, null, null, null, "2026-12-29", "2026-12-29", "2027-01-05")[0].tayangan, 0);
});

test("ringkasFase menjumlahkan dan menimbang posisi dengan tayangan", () => {
  const dasar = { pengguna: 1, sesi: 2, sesiOrganik: 1, durasi: 90, sesiAktif: 1, event: { page_view: 1, view_item: 0, add_to_cart: 0, begin_checkout: 0, purchase: 1 }, final: true };
  const baris = [
    { ...dasar, tanggal: "2026-12-29", fase: "sebelum" as const, klik: 1, tayangan: 10, posisi: 10 },
    { ...dasar, tanggal: "2026-12-30", fase: "sebelum" as const, klik: 1, tayangan: 30, posisi: 20 },
    { ...dasar, tanggal: "2027-01-12", fase: "sesudah" as const, klik: 5, tayangan: 50, posisi: 4 },
  ];
  const r = ringkasFase(baris, "sebelum");
  assert.equal(r.hari, 2);
  assert.equal(r.klik, 2);
  assert.equal(r.tayangan, 40);
  assert.equal(r.ctr, 0.05);
  assert.equal(r.posisi, 17.5);
  assert.equal(r.sesi, 4);
  assert.equal(r.durasi, 180);
  assert.equal(r.sesiAktif, 2);
  assert.equal(r.event.purchase, 2);
  assert.equal(ringkasFase([], "sesudah").posisi, 0);
});
