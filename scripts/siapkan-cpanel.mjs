// Menyiapkan satu file zip siap unggah untuk hosting cPanel (menu "Setup Node.js App", misalnya AnymHost).
// Pakai: npm run cpanel:siapkan
//
// Isi zip: server.js + node_modules minimal (output "standalone" Next.js), .next/static, dan public.
// Pengolah foto (sharp) diganti versi Linux karena server cPanel memakai Linux, bukan Windows.
// File .env TIDAK ikut: kunci rahasia diisi di cPanel → Setup Node.js App → Environment variables.
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const AKAR = process.cwd();
const HASIL = path.join(AKAR, "dist-cpanel");
const APP = path.join(HASIL, "jatikembang");
const ZIP = path.join(HASIL, "jatikembang-cpanel.zip");
const SITUS = process.env.SITE_URL || "https://www.jatikembang.my.id";

function jalankan(perintah, env = {}) {
  console.log(`\n> ${perintah}`);
  execSync(perintah, { stdio: "inherit", env: { ...process.env, ...env } });
}

if (!fs.existsSync(path.join(AKAR, "package.json"))) throw new Error("Jalankan dari folder proyek (tempat package.json).");

// 1. Build mode standalone (lihat output di next.config.ts).
jalankan("npx next build", { BUILD_CPANEL: "1", SITE_URL: SITUS });
const standalone = path.join(AKAR, ".next", "standalone");
if (!fs.existsSync(path.join(standalone, "server.js"))) throw new Error("server.js tidak ditemukan di .next/standalone.");

// 2. Salin ke dist-cpanel/jatikembang. Tautan (symlink/junction) Windows diikuti dan disalin sebagai file biasa.
// Hanya folder aplikasi dan zip lama yang dihapus; file lain di dist-cpanel/ (cadangan env-server.txt) tetap.
fs.rmSync(APP, { recursive: true, force: true });
fs.rmSync(ZIP, { force: true });
fs.mkdirSync(HASIL, { recursive: true });
fs.cpSync(standalone, APP, { recursive: true, dereference: true });
fs.cpSync(path.join(AKAR, ".next", "static"), path.join(APP, ".next", "static"), { recursive: true });
fs.cpSync(path.join(AKAR, "public"), path.join(APP, "public"), { recursive: true });

// 2b. Hemat thread. Akun hosting dibatasi 50 proses/thread (LVE "Number of Processes"). Node bawaan membuka
// 4 thread kerja libuv ditambah thread pengolah foto sebanyak inti CPU server. Saat restart, proses lama dan baru
// hidup bersamaan, jatah habis, dan aplikasi gagal menyala ("pthread_create: Resource temporarily unavailable").
// Batasnya dipasang di awal server.js supaya berlaku sebelum modul apa pun dimuat.
const serverJs = path.join(APP, "server.js");
const HEMAT_THREAD = [
  "// [cPanel] batas thread, lihat scripts/siapkan-cpanel.mjs",
  'process.env.UV_THREADPOOL_SIZE ||= "2";',
  'process.env.VIPS_CONCURRENCY ||= "1";',
  // Setelah restart, LiteSpeed meninggalkan proses lama tanpa mematikannya (induknya jadi PID 1). Proses yatim itu
  // menumpuk tiap deploy sampai jatah thread habis. Jadi proses keluar sendiri begitu induknya berganti.
  "{",
  "  const indukAwal = process.ppid;",
  "  setInterval(() => {",
  "    if (process.ppid === indukAwal) return;",
  '    console.error(`[cPanel] induk proses berganti (${indukAwal} -> ${process.ppid}); proses lama keluar.`);',
  "    setTimeout(() => process.exit(0), 10_000).unref();",
  '    process.kill(process.pid, "SIGTERM");',
  "  }, 30_000).unref();",
  "}",
  "",
].join("\n");
const isiServer = fs.readFileSync(serverJs, "utf8");
if (!isiServer.includes("[cPanel] batas thread")) fs.writeFileSync(serverJs, HEMAT_THREAD + isiServer);

// 3. Kunci rahasia tidak boleh ikut terunggah.
for (const f of fs.readdirSync(APP)) if (f.startsWith(".env")) fs.rmSync(path.join(APP, f), { force: true });
// Folder uploads/ lokal (bukti transfer berisi data pribadi) juga tidak ikut: file unggahan sudah disimpan
// di database, sama seperti di Vercel yang tidak pernah menerima folder ini (.vercelignore).
fs.rmSync(path.join(APP, "uploads"), { recursive: true, force: true });

// 4. Ganti sharp Windows dengan sharp Linux (x64, glibc).
const versiSharp = JSON.parse(fs.readFileSync(path.join(AKAR, "node_modules", "sharp", "package.json"), "utf8")).version;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sharp-linux-"));
jalankan(`npm install --no-save --no-audit --no-fund --ignore-scripts --os=linux --cpu=x64 --libc=glibc --prefix "${tmp}" sharp@${versiSharp}`);
const imgTujuan = path.join(APP, "node_modules", "@img");
fs.mkdirSync(imgTujuan, { recursive: true });
for (const f of fs.readdirSync(imgTujuan)) if (/win32|darwin/.test(f)) fs.rmSync(path.join(imgTujuan, f), { recursive: true, force: true });
const imgSumber = path.join(tmp, "node_modules", "@img");
const linux = fs.readdirSync(imgSumber).filter((f) => /linux-x64$/.test(f) && !/linuxmusl/.test(f));
if (linux.length < 2) throw new Error(`Paket sharp Linux tidak lengkap: ${linux.join(", ")}`);
for (const f of linux) fs.cpSync(path.join(imgSumber, f), path.join(imgTujuan, f), { recursive: true, dereference: true });
fs.rmSync(tmp, { recursive: true, force: true });

// 5. Bungkus jadi zip (tar bawaan Windows 10/11 bisa membuat zip).
// Di Windows dipakai tar.exe bawaan sistem (bsdtar), bukan tar milik Git Bash yang tidak bisa membuat zip.
const tar = process.platform === "win32" ? path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe") : "tar";
jalankan(`"${tar}" -a -c -f "${ZIP}" -C "${APP}" .`);
const mb = (fs.statSync(ZIP).size / 1024 / 1024).toFixed(1);
console.log(`\nSelesai: ${ZIP} (${mb} MB)`);
console.log(`Sharp Linux: ${linux.join(", ")}`);
console.log("Unggah zip ini ke cPanel → File Manager, ekstrak di folder aplikasi, lalu atur Setup Node.js App (startup file: server.js).");
