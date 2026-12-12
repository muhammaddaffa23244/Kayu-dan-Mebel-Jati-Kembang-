// Memeriksa koneksi ke PostgreSQL (Supabase) dan menampilkan jumlah data per tabel.
// Pemakaian: npm run db:cek
import { hubungkan } from "./pg-koneksi.mjs";

const TABEL = ["superadmin", "admin", '"user"', "kategori", "produk", "konten_seo", "pesanan", "ulasan", "layanan_pengantaran"];
let db;
try {
  db = await hubungkan();
} catch (err) {
  console.error("✘ Gagal terhubung ke database:", err.message);
  console.error("  Periksa DATABASE_URL di .env (Supabase → Connect → Session pooler, password database benar).");
  process.exit(1);
}
const { rows: [info] } = await db.q("SELECT version() AS versi, current_setting('timezone') AS zona");
console.log(`✔ Terhubung: ${info.versi.split(" on ")[0]} (zona waktu ${info.zona})`);
for (const t of TABEL) {
  const { rows: [r] } = await db.q(`SELECT COUNT(*) AS n FROM ${t}`);
  console.log(`  ${t.replace(/"/g, "").padEnd(20)} ${r.n}`);
}
await db.end();
