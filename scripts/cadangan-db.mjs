// Mencadangkan seluruh isi database (Supabase) ke laptop, tanpa mengubah data apa pun.
//   npm run db:cadangan
// Hasil: cadangan/<tanggal-jam>/
//   <tabel>.json        isi setiap tabel
//   berkas/<folder>/…   file unggahan (gambar produk, logo, bukti transfer, foto profil)
//   RINGKASAN.txt       jumlah baris per tabel
// Folder cadangan/ tidak ikut ke GitHub (berisi email pelanggan & hash password).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hubungkan } from "./pg-koneksi.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const cap = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" }).replace(" ", "_").replace(/:/g, "-").slice(0, 16);
const keluar = path.join(root, "cadangan", cap);
fs.mkdirSync(path.join(keluar, "berkas"), { recursive: true });

const db = await hubungkan();
const { rows: tabel } = await db.q(
  "SELECT table_name AS nama FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name",
);

const ringkasan = [`Cadangan database Jati Kembang — ${cap} WIB`, ""];
for (const { nama } of tabel) {
  if (nama === "berkas") {
    const { rows } = await db.q("SELECT folder, nama, mime, data, dibuat FROM berkas ORDER BY folder, nama");
    for (const r of rows) {
      const dir = path.join(keluar, "berkas", path.basename(r.folder));
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, path.basename(r.nama)), r.data);
    }
    fs.writeFileSync(
      path.join(keluar, "berkas.json"),
      JSON.stringify(rows.map(({ data, ...r }) => ({ ...r, ukuran_byte: data.length })), null, 2),
    );
    ringkasan.push(`${nama.padEnd(22)} ${String(rows.length).padStart(5)} file (disimpan di folder berkas/)`);
    continue;
  }
  const { rows } = await db.q(`SELECT * FROM "${nama}"`);
  fs.writeFileSync(path.join(keluar, `${nama}.json`), JSON.stringify(rows, null, 2));
  ringkasan.push(`${nama.padEnd(22)} ${String(rows.length).padStart(5)} baris`);
}
fs.copyFileSync(path.join(root, "database", "schema.sql"), path.join(keluar, "schema.sql"));
ringkasan.push("", "Struktur tabel: schema.sql (salinan database/schema.sql).");
fs.writeFileSync(path.join(keluar, "RINGKASAN.txt"), ringkasan.join("\n") + "\n");

console.log(ringkasan.join("\n"));
console.log(`\n✔ Cadangan tersimpan di ${keluar}`);
await db.client.end();
