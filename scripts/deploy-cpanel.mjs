// Deploy sekali jalan ke hosting cPanel (Hosting Murah, menu "Setup Node.js App").
// Pakai: npm run cpanel:deploy                    (build + unggah + ganti versi + restart + cek)
//        npm run cpanel:deploy -- --tanpa-build   (pakai zip yang sudah ada di dist-cpanel/)
//
// Butuh file .env.deploy.local (tidak ikut git) berisi:
//   CPANEL_HOST=semeru.hostingmurah.co.id
//   CPANEL_USER=jatikemb
//   CPANEL_TOKEN=<token dari cPanel → Security → Manage API Tokens>
//
// Alur di server (folder aplikasi /home/<user>/jatikembang, startup file web/server.js):
//   1. zip diunggah lalu diekstrak ke web-baru/
//   2. .env lama disalin ke web-baru/ (kunci rahasia tidak pernah ikut zip)
//   3. web/ → web-lama/, web-baru/ → web/, lalu aplikasi di-restart
//   4. situs dicek sampai menampilkan BUILD_ID baru; kalau gagal, versi lama dipulihkan
//   5. web-lama/ dan zip dihapus supaya disk tidak menumpuk
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const AKAR = process.cwd();
const ZIP = path.join(AKAR, "dist-cpanel", "jatikembang-cpanel.zip");
const BUILD_ID = path.join(AKAR, "dist-cpanel", "jatikembang", ".next", "BUILD_ID");
const SITUS = process.env.SITE_URL || "https://www.jatikembang.my.id";

function bacaEnv(file) {
  if (!fs.existsSync(file)) {
    throw new Error(
      `File ${path.basename(file)} belum ada. Buat file itu di folder proyek dengan isi:\n` +
        "CPANEL_HOST=semeru.hostingmurah.co.id\nCPANEL_USER=jatikemb\nCPANEL_TOKEN=<token API cPanel>",
    );
  }
  const env = {};
  for (const baris of fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const m = baris.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  for (const k of ["CPANEL_HOST", "CPANEL_USER", "CPANEL_TOKEN"]) if (!env[k]) throw new Error(`${k} kosong di ${path.basename(file)}.`);
  return env;
}

let env;
try {
  env = bacaEnv(path.join(AKAR, ".env.deploy.local"));
} catch (e) {
  console.error(`\n✖ ${e.message}`);
  process.exit(1);
}
const HOST = `https://${env.CPANEL_HOST}:2083`;
const AUTH = { Authorization: `cpanel ${env.CPANEL_USER}:${env.CPANEL_TOKEN}` };
const APP = `/home/${env.CPANEL_USER}/jatikembang`;
const jeda = (ms) => new Promise((r) => setTimeout(r, ms));
const langkah = (t) => console.log(`\n▶ ${t}`);

/** "fetch failed" dari Node menyembunyikan penyebab aslinya (mis. ECONNRESET, timeout); tampilkan juga. */
const alasan = (e) => [e?.message, e?.cause?.code, e?.cause?.message].filter(Boolean).join(" · ");
const gangguanJaringan = (e) => e instanceof TypeError || /fetch failed|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|socket|UND_ERR/i.test(alasan(e));

/** Ulangi `kerja` bila koneksi putus (internet laptop tidak stabil). Galat lain (token ditolak, dsb.) langsung dilempar. */
async function cobaUlang(label, kerja, kali = 4) {
  for (let ke = 1; ; ke++) {
    try {
      return await kerja();
    } catch (e) {
      if (!gangguanJaringan(e) || ke >= kali) {
        if (gangguanJaringan(e)) throw new Error(`${label} gagal ${kali}x karena koneksi internet putus (${alasan(e)}). Website tetap memakai versi lama. Cek internet lalu jalankan lagi.`);
        throw e;
      }
      const tunggu = 10 * ke;
      console.log(`  Koneksi putus (${alasan(e)}). Mencoba lagi dalam ${tunggu} detik (${ke + 1}/${kali})...`);
      await jeda(tunggu * 1000);
    }
  }
}

async function uapi(modul, fungsi, param = {}, body) {
  const url = `${HOST}/execute/${modul}/${fungsi}?${new URLSearchParams(param)}`;
  // Permintaan baca aman diulang; unggahan diulang sendiri oleh pemanggilnya (cobaUlang).
  const kirim = () => fetch(url, { method: body ? "POST" : "GET", headers: AUTH, body });
  const res = body ? await kirim() : await cobaUlang(`${modul}::${fungsi}`, kirim);
  if (res.status === 401 || res.status === 403) throw new Error("Token cPanel ditolak. Periksa CPANEL_TOKEN di .env.deploy.local.");
  const j = await res.json();
  if (!j.status) throw new Error(`${modul}::${fungsi} gagal: ${(j.errors || []).join("; ")}`);
  return j.data;
}

// Ekstrak, salin, ganti nama, hapus, dan buat folder hanya ada di API2 Fileman.
async function api2(fungsi, param) {
  const url = `${HOST}/json-api/cpanel?${new URLSearchParams({
    cpanel_jsonapi_user: env.CPANEL_USER, cpanel_jsonapi_apiversion: "2",
    cpanel_jsonapi_module: "Fileman", cpanel_jsonapi_func: fungsi, ...param,
  })}`;
  const j = await (await fetch(url, { headers: AUTH })).json();
  const hasil = j.cpanelresult?.data || [];
  const gagal = j.cpanelresult?.error || hasil.find((d) => d && d.result === 0)?.reason;
  if (gagal) throw new Error(`Fileman::${fungsi} ${param.op ?? ""} gagal: ${gagal}`);
  return hasil;
}
const fileop = (op, param) => api2("fileop", { op, ...param });

const daftar = async (dir) => (await uapi("Fileman", "list_files", { dir, show_hidden: 1 }).catch(() => [])).map((f) => f.file);
const ada = async (dir, nama) => (await daftar(dir)).includes(nama);

async function restart() {
  // Passenger memulai ulang aplikasi saat tmp/restart.txt berubah.
  const fd = new FormData();
  fd.append("dir", `${APP}/tmp`);
  fd.append("file", "restart.txt");
  fd.append("content", String(Date.now()));
  await uapi("Fileman", "save_file_content", {}, fd);
}

/** Jatah proses/thread akun (LVE "Number of Processes"); habis = aplikasi tidak bisa menyala (503). */
async function jatahProses() {
  const data = await uapi("ResourceUsage", "get_usages").catch(() => []);
  const p = data.find((u) => u.id === "lvenproc");
  return p ? { pakai: Number(p.usage), batas: Number(p.maximum) } : null;
}

/** Baris terakhir stderr.log aplikasi, untuk menjelaskan kenapa versi baru gagal menyala. */
async function ekorLog(n = 6) {
  const r = await uapi("Fileman", "get_file_content", { dir: APP, file: "stderr.log" }).catch(() => null);
  const baris = (r?.content ?? "").split("\n").map((b) => b.trim()).filter(Boolean);
  return baris.slice(-n);
}

const SARAN_PROSES =
  "Proses Node lama masih hidup dan memakai jatah thread hosting. Buka cPanel → Setup Node.js App → pada aplikasi " +
  "jatikembang klik STOP APP, tunggu 30 detik, klik START APP, lalu jalankan npm run cpanel:deploy lagi.";

async function cekSitus(buildId, batasDetik = 180) {
  const akhir = Date.now() + batasDetik * 1000;
  while (Date.now() < akhir) {
    try {
      const res = await fetch(`${SITUS}/?cek-deploy=${Date.now()}`, { cache: "no-store" });
      if (res.ok && (await res.text()).includes(buildId)) return true;
    } catch { /* aplikasi masih menyala */ }
    await jeda(5000);
  }
  return false;
}

async function main() {
  const t0 = Date.now();
  if (!process.argv.includes("--tanpa-build")) {
    langkah("Build paket cPanel (scripts/siapkan-cpanel.mjs)");
    execSync("node scripts/siapkan-cpanel.mjs", { stdio: "inherit" });
  }
  if (!fs.existsSync(ZIP) || !fs.existsSync(BUILD_ID)) throw new Error("Paket belum ada. Jalankan tanpa --tanpa-build.");
  const buildId = fs.readFileSync(BUILD_ID, "utf8").trim();
  const mb = (fs.statSync(ZIP).size / 1024 / 1024).toFixed(1);

  langkah("Cek akses cPanel");
  const kuota = await uapi("Quota", "get_quota_info");
  console.log(`  Disk terpakai ${kuota.megabytes_used} MB dari ${kuota.megabyte_limit} MB`);
  if (kuota.megabytes_remain < 200) throw new Error("Sisa disk kurang dari 200 MB; bersihkan dulu sebelum deploy.");
  if (!(await ada(`${APP}/web`, ".env"))) throw new Error(`${APP}/web/.env tidak ditemukan; deploy dihentikan supaya kunci tidak hilang.`);
  const proses = await jatahProses();
  if (proses) {
    console.log(`  Proses/thread terpakai ${proses.pakai} dari ${proses.batas}`);
    // Saat restart, proses lama dan baru sempat hidup bersamaan; perlu ruang kosong cukup.
    if (proses.pakai > proses.batas - 15) throw new Error(`Jatah proses hosting hampir habis (${proses.pakai}/${proses.batas}). ${SARAN_PROSES}`);
  }

  langkah("Bersihkan sisa deploy sebelumnya (jika ada)");
  const isi = await daftar(APP);
  const sisa = ["web-baru", "web-lama", "web-gagal", "rilis.zip"].filter((f) => isi.includes(f));
  if (sisa.length) await fileop("unlink", { sourcefiles: sisa.map((f) => `${APP}/${f}`).join(",") });

  langkah(`Unggah ${path.basename(ZIP)} (${mb} MB)`);
  const isiZip = fs.readFileSync(ZIP);
  const mulaiUnggah = Date.now();
  // Tanda masih berjalan: unggahan 15 MB bisa beberapa menit bila internet lambat.
  const detak = setInterval(() => console.log(`  ...masih mengunggah (${Math.round((Date.now() - mulaiUnggah) / 1000)} detik)`), 30_000);
  try {
    await cobaUlang("Unggah zip", () => {
      const fd = new FormData();
      fd.append("dir", APP);
      fd.append("overwrite", "1"); // aman diulang: file yang sama ditimpa
      fd.append("file-1", new Blob([isiZip]), "rilis.zip");
      return uapi("Fileman", "upload_files", {}, fd);
    });
  } finally {
    clearInterval(detak);
  }
  console.log(`  Terunggah dalam ${Math.round((Date.now() - mulaiUnggah) / 1000)} detik`);

  langkah("Ekstrak ke web-baru/");
  await api2("mkdir", { path: APP, name: "web-baru" });
  await fileop("extract", { sourcefiles: `${APP}/rilis.zip`, destfiles: `${APP}/web-baru`, doubledecode: "0" });
  if (!(await ada(`${APP}/web-baru`, "server.js"))) throw new Error("Ekstrak gagal: server.js tidak ada di web-baru/.");

  langkah("Salin .env lama ke versi baru");
  await fileop("copy", { sourcefiles: `${APP}/web/.env`, destfiles: `${APP}/web-baru` });
  await fileop("chmod", { sourcefiles: `${APP}/web-baru/.env`, metadata: "0600" });
  if (!(await ada(`${APP}/web-baru`, ".env"))) throw new Error(".env gagal disalin; deploy dihentikan.");

  langkah("Ganti versi dan restart aplikasi");
  await fileop("rename", { sourcefiles: `${APP}/web`, destfiles: `${APP}/web-lama` });
  await fileop("rename", { sourcefiles: `${APP}/web-baru`, destfiles: `${APP}/web` });
  await restart();

  langkah(`Cek ${SITUS} menampilkan build ${buildId}`);
  if (!(await cekSitus(buildId))) {
    console.error("  Versi baru tidak menjawab dalam 3 menit. Memulihkan versi lama...");
    await fileop("rename", { sourcefiles: `${APP}/web`, destfiles: `${APP}/web-gagal` });
    await fileop("rename", { sourcefiles: `${APP}/web-lama`, destfiles: `${APP}/web` });
    await restart();
    // Zip tidak dibutuhkan lagi; hapus supaya disk tetap longgar.
    await fileop("unlink", { sourcefiles: `${APP}/rilis.zip` }).catch(() => {});
    const log = await ekorLog();
    if (log.length) console.error("  Catatan error aplikasi (stderr.log):\n    " + log.join("\n    "));
    const p = await jatahProses();
    const kehabisan = log.some((b) => /pthread_create|Resource temporarily unavailable|EAGAIN/.test(b)) || (p && p.pakai >= p.batas - 2);
    if (p) console.error(`  Proses/thread terpakai ${p.pakai} dari ${p.batas}`);
    throw new Error(
      `Deploy dibatalkan, versi lama dipulihkan. Versi gagal disimpan di ${APP}/web-gagal.` + (kehabisan ? ` Penyebab: jatah thread hosting habis. ${SARAN_PROSES}` : ""),
    );
  }

  langkah("Hapus versi lama dan zip");
  await fileop("unlink", { sourcefiles: `${APP}/web-lama,${APP}/rilis.zip` });
  const akhir = await uapi("Quota", "get_quota_info");
  console.log(`\n✔ Deploy selesai dalam ${Math.round((Date.now() - t0) / 1000)} detik. Build ${buildId} sudah live di ${SITUS}`);
  console.log(`  Disk terpakai ${akhir.megabytes_used} MB dari ${akhir.megabyte_limit} MB`);
}

main().catch((e) => {
  console.error(`\n✖ ${alasan(e)}`);
  process.exit(1);
});
