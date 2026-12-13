/*
 * Impor katalog produk asli UD. Jati Kembang ke database.
 *
 *   npm run db:katalog                 → tambah kategori & produk katalog (aman diulang, tidak menggandakan)
 *   npm run db:katalog -- --hapus-contoh  → sekaligus hapus produk "(contoh)" yang belum pernah dipesan,
 *                                           lalu kategori contoh yang menjadi kosong
 *
 * Sumber data: database/katalog/katalog.json dan foto di database/katalog/foto/,
 * diambil dari katalog Canva perusahaan "CATALOG- UD.JATI KEMBANG" (18 halaman, 8 kategori × 6 model).
 * Katalog hanya mencantumkan foto dan harga perkiraan (+/-), sehingga:
 *   - nama produk memakai pola "<Kategori> jati model NN" (silakan diganti di panel admin),
 *   - ukuran diisi "sesuai pesanan",
 *   - deskripsi menyebut bahwa harga mengacu pada katalog (perkiraan).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hubungkan } from "./pg-koneksi.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const hapusContoh = process.argv.includes("--hapus-contoh");

const dirKatalog = path.join(root, "database", "katalog");
const katalog = JSON.parse(fs.readFileSync(path.join(dirKatalog, "katalog.json"), "utf8"));

const db = await hubungkan();
const q = db.q;
try {
  // 1. Kategori (tidak menimpa kategori yang sudah ada)
  const idKat = {};
  let katBaru = 0;
  for (const k of katalog.kategori) {
    const r = await q("INSERT INTO kategori (nama_kategori, slug, deskripsi) VALUES (?,?,?) ON CONFLICT (slug) DO NOTHING", [k.nama, k.slug, k.deskripsi]);
    katBaru += r.rowCount;
    const { rows: [row] } = await q("SELECT id_kategori FROM kategori WHERE slug = ?", [k.slug]);
    idKat[k.slug] = row.id_kategori;
  }

  // 2. Produk — urut model 01..06 lintas kategori, agar "Produk terbaru" menampilkan ragam kategori
  const namaKat = Object.fromEntries(katalog.kategori.map((k) => [k.slug, k.nama]));
  const urut = [...katalog.produk].sort((a, b) => Number(a.model) - Number(b.model) || katalog.kategori.findIndex((k) => k.slug === a.kategori) - katalog.kategori.findIndex((k) => k.slug === b.kategori));
  let produkBaru = 0;
  for (const p of urut) {
    const nama = `${namaKat[p.kategori]} jati model ${p.model}`;
    const slug = `${p.kategori}-jati-model-${p.model}`;
    const { rows: [ada] } = await q("SELECT id_produk FROM produk WHERE slug = ?", [slug]);
    if (ada) continue;
    const file = `${slug}.jpg`;
    // Foto disimpan di tabel berkas (database) agar ikut tersedia saat website di-hosting.
    await q("INSERT INTO berkas (folder, nama, mime, data) VALUES (?,?,?,?) ON CONFLICT (folder, nama) DO NOTHING", [
      "produk",
      file,
      "image/jpeg",
      fs.readFileSync(path.join(dirKatalog, "foto", p.foto)),
    ]);
    await q(
      `INSERT INTO produk (id_kategori, nama_produk, slug, harga, ukuran, spesifikasi, deskripsi, gambar, alt_gambar)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [
        idKat[p.kategori],
        nama,
        slug,
        p.harga,
        "sesuai pesanan",
        "Bahan utama: kayu jati.\nUkuran dan finishing dapat disesuaikan; konfirmasi kepada penjual sebelum memesan.",
        `${namaKat[p.kategori]} kayu jati dari katalog UD. Jati Kembang (model ${p.model}). Harga mengacu pada katalog perusahaan dan dapat berbeda sesuai ukuran serta finishing yang dipesan.`,
        file,
        `${nama} dari UD. Jati Kembang, Kota Madiun`,
      ],
    );
    produkBaru++;
  }
  console.log(`✔ Katalog: ${katBaru} kategori baru, ${produkBaru} produk baru (total di katalog: ${katalog.produk.length})`);

  // 3. Opsional: bersihkan data contoh
  if (hapusContoh) {
    const { rows: contoh } = await q(
      `SELECT p.id_produk, p.nama_produk FROM produk p
       WHERE p.nama_produk LIKE '%(contoh)%'
         AND NOT EXISTS (SELECT 1 FROM detail_pesanan d WHERE d.id_produk = p.id_produk)`,
    );
    for (const c of contoh) await q("DELETE FROM produk WHERE id_produk = ?", [c.id_produk]);
    const kosong = await q(
      `DELETE FROM kategori WHERE slug IN ('gawang-pintu','perabot-kayu')
       AND NOT EXISTS (SELECT 1 FROM produk p WHERE p.id_kategori = kategori.id_kategori)`,
    );
    const { rows: [sisa] } = await q("SELECT COUNT(*) AS n FROM produk WHERE nama_produk LIKE '%(contoh)%'");
    console.log(`✔ ${contoh.length} produk contoh dihapus, ${kosong.rowCount} kategori contoh kosong dihapus` + (sisa.n ? ` (${sisa.n} produk contoh tetap ada karena sudah pernah dipesan)` : ""));
  }
} finally {
  await db.end();
}
