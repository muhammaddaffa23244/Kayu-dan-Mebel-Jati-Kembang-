// Memindahkan file di folder uploads/ ke tabel `berkas` di database, agar gambar tetap tampil setelah
// website di-hosting. Hanya file yang DIPAKAI data (gambar produk, logo, bukti transfer, foto profil)
// yang dipindah; sisa file uji lama di folder dilewati. Aman diulang: file yang sudah ada dilewati.
//   npm run db:unggahan
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hubungkan } from "./pg-koneksi.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIME = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };
const db = await hubungkan();
await db.client.query(`CREATE TABLE IF NOT EXISTS berkas (
  folder VARCHAR(20) NOT NULL, nama VARCHAR(255) NOT NULL, mime VARCHAR(50) NOT NULL, data BYTEA NOT NULL,
  dibuat TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (folder, nama))`);
await db.client.query("ALTER TABLE berkas ENABLE ROW LEVEL SECURITY");
const dipakai = {
  produk: "SELECT gambar AS nama FROM produk WHERE gambar IS NOT NULL",
  logo: "SELECT logo AS nama FROM pengaturan_website WHERE logo IS NOT NULL",
  bukti: "SELECT bukti_transfer AS nama FROM pembayaran WHERE bukti_transfer IS NOT NULL",
  avatar: `SELECT foto AS nama FROM "user" WHERE foto IS NOT NULL`,
};
let baru = 0, lewat = 0, hilang = 0;
for (const [folder, sql] of Object.entries(dipakai)) {
  const dir = path.join(root, "uploads", folder);
  const { rows } = await db.q(sql);
  for (const { nama } of rows) {
    if (!fs.existsSync(path.join(dir, nama))) {
      const { rows: ada } = await db.q("SELECT 1 FROM berkas WHERE folder = ? AND nama = ?", [folder, nama]);
      if (!ada.length) {
        hilang++;
        console.warn(`! ${folder}/${nama} dipakai data tetapi filenya tidak ada di uploads/`);
      }
      continue;
    }
    const mime = MIME[path.extname(nama).slice(1).toLowerCase()];
    if (!mime) continue;
    const r = await db.q("INSERT INTO berkas (folder, nama, mime, data) VALUES (?,?,?,?) ON CONFLICT (folder, nama) DO NOTHING", [folder, nama, mime, fs.readFileSync(path.join(dir, nama))]);
    if (r.rowCount) baru++;
    else lewat++;
  }
}
const { rows } = await db.q("SELECT folder, COUNT(*)::int AS jumlah, pg_size_pretty(SUM(octet_length(data))) AS ukuran FROM berkas GROUP BY folder ORDER BY folder");
console.log(`✔ ${baru} file dipindah ke database, ${lewat} sudah ada sebelumnya${hilang ? `, ${hilang} file tidak ditemukan` : ""}`);
console.table(rows);
await db.client.end?.();
