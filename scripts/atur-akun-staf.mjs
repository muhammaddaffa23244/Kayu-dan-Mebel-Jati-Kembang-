// Mengatur (ulang) password akun Superadmin (owner) dan Admin (karyawan) dari isian .env:
//   SEED_SUPERADMIN_EMAIL, SEED_SUPERADMIN_PASSWORD, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD
// Pemakaian: npm run db:akun-staf
// Password disimpan di database sebagai hash scrypt (format sama dengan src/lib/auth.ts),
// jadi password asli hanya ada di .env Anda dan tidak pernah tersimpan di database.
import crypto from "node:crypto";
import { hubungkan } from "./pg-koneksi.mjs";

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  return `scrypt$${salt}$${crypto.scryptSync(password, salt, 64).toString("hex")}`;
}

const AKUN = [
  { tabel: "superadmin", id: "id_superadmin", nama: "Owner", label: "Superadmin (owner)", email: "SEED_SUPERADMIN_EMAIL", pass: "SEED_SUPERADMIN_PASSWORD" },
  { tabel: "admin", id: "id_admin", nama: "Admin", label: "Admin (karyawan)", email: "SEED_ADMIN_EMAIL", pass: "SEED_ADMIN_PASSWORD" },
];

const db = await hubungkan();
// --izinkan-pendek: izinkan password demo 4–7 karakter (mis. untuk presentasi). Tetap ada peringatan.
const IZINKAN_PENDEK = process.argv.includes("--izinkan-pendek");
let berubah = 0;
for (const a of AKUN) {
  const email = (process.env[a.email] || "").trim().toLowerCase();
  const pass = process.env[a.pass] || "";
  if (!email || !pass) {
    console.log(`- ${a.label}: dilewati (${a.email} / ${a.pass} belum diisi di .env)`);
    continue;
  }
  if (pass.length < 8 && !(IZINKAN_PENDEK && pass.length >= 4)) {
    console.log(`✖ ${a.label}: password minimal 8 karakter, tidak diubah${pass.length >= 4 ? " (tambahkan --izinkan-pendek untuk password demo)" : ""}`);
    continue;
  }
  if (pass.length < 8) console.log(`⚠ ${a.label}: password pendek (${pass.length} karakter) hanya untuk demo lokal; ganti sebelum website dipublikasikan`);
  const { rows: ada } = await db.q(`SELECT ${a.id} AS id FROM ${a.tabel} WHERE email = ?`, [email]);
  if (ada.length) {
    await db.q(`UPDATE ${a.tabel} SET password = ? WHERE ${a.id} = ?`, [hashPassword(pass), ada[0].id]);
    console.log(`✔ ${a.label}: password ${email} diperbarui`);
  } else {
    await db.q(`INSERT INTO ${a.tabel} (nama, email, password) VALUES (?,?,?)`, [a.nama, email, hashPassword(pass)]);
    console.log(`✔ ${a.label}: akun ${email} dibuat`);
  }
  berubah++;
}
await db.end();
console.log(berubah ? "\nSelesai. Login di /staf/login dengan email & password dari .env." : "\nTidak ada yang diubah.");
