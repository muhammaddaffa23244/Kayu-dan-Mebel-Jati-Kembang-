// Mencadangkan website ke laptop, tanpa mengubah data apa pun di database.
//   npm run db:cadangan                    → ke folder tujuan di package.json (--ke …)
//   node --env-file=.env scripts/cadangan-db.mjs --ke <folder>
// Hasil: <folder>/<tanggal-jam>/
//   database/<tabel>.json        isi setiap tabel (Supabase)
//   database/berkas/<folder>/…   file unggahan (gambar produk, logo, bukti transfer, foto profil)
//   database/schema.sql          struktur tabel
//   kode-<commit>.zip            kode website dari commit git terakhir (tanpa .env & node_modules)
//   RINGKASAN.txt                jumlah baris per tabel
// Tanpa --ke, hasil masuk ke cadangan/ di folder proyek. Cadangan tidak ikut ke GitHub
// (berisi email pelanggan & hash password).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { hubungkan } from "./pg-koneksi.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const cap = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" }).replace(" ", "_").replace(/:/g, "-").slice(0, 16);
const iKe = process.argv.indexOf("--ke");
const tujuan = iKe > -1 && process.argv[iKe + 1] ? path.resolve(root, process.argv[iKe + 1]) : path.join(root, "cadangan");
const akar = path.join(tujuan, cap);
const keluar = path.join(akar, "database");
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
ringkasan.push("", "Struktur tabel: database/schema.sql.");

// Kode website dari commit terakhir (git archive hanya memuat file yang dilacak git,
// jadi .env, node_modules, dan uploads/ tidak ikut).
try {
  const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: root }).toString().trim();
  const zip = path.join(akar, `kode-${commit}.zip`);
  execFileSync("git", ["archive", "--format=zip", "-o", zip, "HEAD"], { cwd: root });
  ringkasan.push(`Kode website: kode-${commit}.zip (commit ${commit}).`);
} catch (e) {
  ringkasan.push(`Kode website tidak tercadangkan: ${e.message}`);
}
fs.writeFileSync(path.join(akar, "RINGKASAN.txt"), ringkasan.join("\n") + "\n");

console.log(ringkasan.join("\n"));
console.log(`\n✔ Cadangan tersimpan di ${akar}`);
await db.client.end();
