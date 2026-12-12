// Membuat database, tabel, dan data awal.
// Pemakaian:
//   npm run db:setup          -> skema + data awal (perusahaan, kategori, akun)
//   npm run db:setup -- --demo -> + produk & layanan CONTOH dari wireframe (untuk uji coba)
//
// Data awal hanya memakai informasi yang tertulis di proposal (Bab III,
// wireframe, transkrip wawancara). Data yang belum diberikan perusahaan
// (telepon, email, logo, foto, harga asli) sengaja dikosongkan.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { hubungkan } from "./pg-koneksi.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demo = process.argv.includes("--demo");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

// Database PostgreSQL (Supabase) sudah tersedia; skrip ini membuat tabel dan data awal.
const db = await hubungkan();
const conn = { query: db.q };

await db.client.query(fs.readFileSync(path.join(__dirname, "..", "database", "schema.sql"), "utf8"));
// Tanggal (mis. filter laporan per hari) mengikuti zona waktu WIB.
const { rows: [{ nama_db }] } = await db.q("SELECT current_database() AS nama_db");
await db.client.query(`ALTER DATABASE "${nama_db.replace(/"/g, '""')}" SET timezone TO 'Asia/Jakarta'`);
console.log(`✔ Tabel dibuat di database "${nama_db}"`);

async function isEmpty(table) {
  const { rows } = await db.q(`SELECT COUNT(*) AS n FROM ${table}`);
  return rows[0].n === 0;
}

const ALAMAT = "Jl. Pilang Dana, RT.20/RW.5, Pilangbango, Kecamatan Kartoharjo, Kota Madiun, Jawa Timur";

// --- Informasi perusahaan (Wireframe P12 / A08, Subbab 3.3.1) -------------
if (await isEmpty("perusahaan")) {
  await conn.query(
    "INSERT INTO perusahaan (nama_perusahaan, profil, alamat, no_telepon, email, website) VALUES (?,?,?,?,?,?)",
    [
      "Jati Kembang",
      "Jati Kembang merupakan usaha kayu dan mebel di Kota Madiun yang menggunakan bahan utama kayu jati. " +
        "Produk meliputi gawang pintu, kusen dan jendela; juga lemari, meja serta perabot kayu lainnya. " +
        "Perusahaan menerima produk tersedia dan pesanan / job order.",
      ALAMAT,
      null,
      null,
      null,
    ],
  );
  console.log("✔ Informasi perusahaan diisi (telepon, email, website dikosongkan: belum diberikan)");
}

// --- Pengaturan website (Wireframe S05) ------------------------------------
if (await isEmpty("pengaturan_website")) {
  await conn.query(
    "INSERT INTO pengaturan_website (nama_website, logo, kontak, alamat, informasi_footer) VALUES (?,?,?,?,?)",
    ["Jati Kembang", null, null, ALAMAT, "Jati Kembang • Kayu dan mebel • Kota Madiun"],
  );
  console.log("✔ Pengaturan website diisi");
}

// --- Kategori (Wireframe P01 / A05) -----------------------------------------
if (await isEmpty("kategori")) {
  const kategori = [
    ["Gawang pintu", "gawang-pintu", "Rangka bukaan pintu berbahan kayu jati."],
    ["Kusen", "kusen", "Kusen pintu dan jendela berbahan kayu jati."],
    ["Jendela", "jendela", "Produk jendela berbahan kayu jati."],
    ["Perabot kayu", "perabot-kayu", "Lemari, meja dan perabot kayu jati lainnya."],
  ];
  for (const k of kategori) {
    await conn.query("INSERT INTO kategori (nama_kategori, slug, deskripsi) VALUES (?,?,?)", k);
  }
  console.log("✔ 4 kategori diisi");
}

// --- Akun Superadmin (Owner) dan Admin (Karyawan) ---------------------------
const akunDibuat = [];
if (await isEmpty("superadmin")) {
  const email = process.env.SEED_SUPERADMIN_EMAIL || "owner@jatikembang.local";
  const pass = process.env.SEED_SUPERADMIN_PASSWORD || crypto.randomBytes(6).toString("base64url");
  await conn.query("INSERT INTO superadmin (nama, email, password) VALUES (?,?,?)", ["Owner", email, hashPassword(pass)]);
  akunDibuat.push(["Superadmin (Owner)", "/staf/login", email, pass]);
}
if (await isEmpty("admin")) {
  const email = process.env.SEED_ADMIN_EMAIL || "admin@jatikembang.local";
  const pass = process.env.SEED_ADMIN_PASSWORD || crypto.randomBytes(6).toString("base64url");
  await conn.query("INSERT INTO admin (nama, email, password) VALUES (?,?,?)", ["Admin", email, hashPassword(pass)]);
  akunDibuat.push(["Admin (Karyawan)", "/staf/login", email, pass]);
}

// --- Data CONTOH (opsional) -------------------------------------------------
// Diambil dari Wireframe A03 (daftar produk), A10 (editor SEO) dan P07
// (layanan pengantaran). Harga & ukuran di wireframe berlabel "contoh",
// jadi data ini hanya untuk uji coba dan wajib diganti data asli.
if (demo) {
  const { rows: kat } = await conn.query("SELECT id_kategori, slug FROM kategori");
  const idKat = Object.fromEntries(kat.map((k) => [k.slug, k.id_kategori]));
  const spes = "Material utama: kayu jati. Detail konstruksi dan finishing perlu validasi perusahaan.";
  const produk = [
    ["gawang-pintu", "Gawang pintu jati", "gawang-pintu-jati", 1500000, "90 × 210 cm",
      "Rangka bukaan pintu berbahan utama kayu jati. Sesuaikan ukuran dengan kebutuhan bangunan; hubungi perusahaan untuk job order."],
    ["kusen", "Kusen pintu jati", "kusen-pintu-jati", 1200000, "90 × 210 cm",
      "Kusen pintu berbahan kayu jati. Ukuran dapat dibahas sesuai kebutuhan pesanan."],
    ["jendela", "Jendela jati", "jendela-jati", 900000, "60 × 120 cm",
      "Jendela berbahan kayu jati. Ukuran dapat dibahas sesuai kebutuhan pesanan."],
    ["kusen", "Kusen jendela jati", "kusen-jendela-jati", 800000, "60 × 120 cm",
      "Kusen jendela berbahan kayu jati. Ukuran dapat dibahas sesuai kebutuhan pesanan."],
    ["perabot-kayu", "Lemari jati", "lemari-jati", 4500000, "120 × 180 cm",
      "Lemari berbahan kayu jati. Model dan ukuran dapat dibahas sesuai kebutuhan pesanan."],
    ["perabot-kayu", "Meja jati", "meja-jati", 2000000, "120 × 70 cm",
      "Meja berbahan kayu jati. Model dan ukuran dapat dibahas sesuai kebutuhan pesanan."],
  ];
  for (const [k, nama, slug, harga, ukuran, desk] of produk) {
    await conn.query(
      `INSERT INTO produk (id_kategori, nama_produk, slug, harga, ukuran, spesifikasi, deskripsi, gambar, alt_gambar)
       VALUES (?,?,?,?,?,?,?,NULL,?) ON CONFLICT (slug) DO NOTHING`,
      [idKat[k], `${nama} (contoh)`, slug, harga, ukuran, spes, desk, `${nama} ukuran contoh ${ukuran}`],
    );
  }
  const { rows: [g] } = await conn.query("SELECT id_produk FROM produk WHERE slug='gawang-pintu-jati'");
  if (g) {
    await conn.query(
      `INSERT INTO konten_seo (id_produk, keyword, title, meta_description, heading, url, alt_image, internal_link, status)
       VALUES (?,?,?,?,?,?,?,?, 'publikasi') ON CONFLICT DO NOTHING`,
      [
        g.id_produk,
        "gawang pintu jati Madiun",
        "Gawang Pintu Jati Madiun | Jati Kembang",
        "Jelajahi gawang pintu kayu jati di Jati Kembang, Madiun. Lihat ukuran dan spesifikasi produk, lalu pilih pengantaran atau pickup sesuai kebutuhan pesanan Anda.",
        "Gawang pintu jati",
        "/produk/gawang-pintu-jati",
        "Gawang pintu kayu jati ukuran contoh 90 × 210 cm",
        "/produk/kusen-pintu-jati",
      ],
    );
  }
  if (await isEmpty("layanan_pengantaran")) {
    await conn.query(
      "INSERT INTO layanan_pengantaran (nama_layanan, biaya, estimasi, aktif) VALUES (?,?,?,1)",
      ["Pengantaran lokal (contoh)", 150000, "2–3 hari setelah siap (contoh)"],
    );
  }
  console.log("✔ Data CONTOH dimasukkan (6 produk, 1 konten SEO, 1 layanan pengantaran) — ganti dengan data asli perusahaan");
}

await db.end();

if (akunDibuat.length) {
  console.log("\nAkun awal (simpan, lalu ganti password lewat Superadmin):");
  for (const [peran, url, email, pass] of akunDibuat) {
    console.log(`  ${peran.padEnd(20)} ${url.padEnd(18)} ${email}  /  ${pass}`);
  }
}
console.log("\nSelesai.");
