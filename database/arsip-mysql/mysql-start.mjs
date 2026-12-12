// Menjalankan server MySQL lokal untuk pengembangan, tanpa perlu Windows Service.
// Pemakaian: npm run db:start   (biarkan terminal ini tetap terbuka)
//
// - Saat pertama kali, folder data dibuat di %LOCALAPPDATA%\JatiKembangMySQL dengan akun root TANPA password
//   (sesuai DATABASE_URL="mysql://root:@localhost:3306/...").
// - Server hanya menerima koneksi dari komputer ini (127.0.0.1).
// - Lokasi mysqld.exe dapat diubah lewat variabel MYSQLD_PATH.
//
// Jika Anda sudah memakai XAMPP / Laragon / MySQL Service, skrip ini tidak diperlukan:
// cukup nyalakan MySQL dari aplikasi tersebut.

import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Folder data diletakkan di path TANPA spasi: MySQL 8 di Windows gagal start
// ("Can't create UNDO tablespace ... already exists") bila datadir mengandung spasi,
// seperti folder proyek "Kuliah Unesa\Semester 7\...".
const dataDir =
  process.env.MYSQL_DATADIR ||
  path.join(process.env.LOCALAPPDATA || path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), "JatiKembangMySQL");
if (/\s/.test(dataDir)) {
  console.error(`Folder data MySQL tidak boleh mengandung spasi: ${dataDir}\nIsi MYSQL_DATADIR dengan path tanpa spasi, mis. C:\\mysql-data`);
  process.exit(1);
}
const port = Number(process.env.MYSQL_PORT || 3306);

const kandidat = [
  process.env.MYSQLD_PATH,
  "C:\\Program Files\\MySQL\\MySQL Server 8.4\\bin\\mysqld.exe",
  "C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysqld.exe",
  "C:\\xampp\\mysql\\bin\\mysqld.exe",
].filter(Boolean);
const mysqld = kandidat.find((p) => fs.existsSync(p));
if (!mysqld) {
  console.error("mysqld.exe tidak ditemukan. Isi MYSQLD_PATH dengan lokasi mysqld.exe.");
  process.exit(1);
}

const terpakai = await new Promise((resolve) => {
  const s = net.connect({ port, host: "127.0.0.1" }, () => {
    s.end();
    resolve(true);
  });
  s.on("error", () => resolve(false));
});
if (terpakai) {
  console.log(`Port ${port} sudah dipakai — kemungkinan MySQL sudah berjalan. Tidak ada yang perlu dilakukan.`);
  process.exit(0);
}

if (!fs.existsSync(path.join(dataDir, "mysql"))) {
  console.log(`Menyiapkan folder data MySQL di ${dataDir} (sekali saja)…`);
  const init = spawnSync(mysqld, ["--initialize-insecure", `--datadir=${dataDir}`, "--console"], { stdio: "inherit" });
  if (init.status !== 0) {
    console.error("Gagal menyiapkan folder data MySQL.");
    process.exit(1);
  }
}

console.log(`Menjalankan MySQL di 127.0.0.1:${port} (tekan Ctrl+C untuk berhenti)…`);
const server = spawn(
  mysqld,
  [`--datadir=${dataDir}`, `--port=${port}`, "--bind-address=127.0.0.1", "--mysqlx=OFF", "--console"],
  { stdio: "inherit" },
);
server.on("exit", (code) => process.exit(code ?? 0));
process.on("SIGINT", () => server.kill());
