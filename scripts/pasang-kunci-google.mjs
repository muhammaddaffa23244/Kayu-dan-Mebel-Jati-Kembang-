/*
 * [TAMBAHAN] Memasang kunci akun layanan Google (file JSON dari Google Cloud) agar panel Admin/Superadmin
 * bisa membaca data Search Console & Google Analytics 4.
 *
 *   node scripts/pasang-kunci-google.mjs "C:\Users\...\Downloads\kunci.json"            -> hanya .env (lokal)
 *   node scripts/pasang-kunci-google.mjs "C:\Users\...\Downloads\kunci.json" --vercel   -> .env + Vercel (production)
 *
 * Nilai kunci tidak pernah dicetak ke layar. .env lama dicadangkan dulu ke .env.bak-<waktu>.
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const [, , jalurJson, ...opsi] = process.argv;
const keVercel = opsi.includes("--vercel");
const fileEnv = process.env.ENV_FILE || ".env";

function berhenti(pesan) {
  console.error(`Gagal: ${pesan}`);
  process.exit(1);
}

if (!jalurJson) berhenti('tulis lokasi file JSON, mis. node scripts/pasang-kunci-google.mjs "C:\\Users\\Anda\\Downloads\\kunci.json"');
if (!existsSync(jalurJson)) berhenti(`file tidak ditemukan: ${jalurJson}`);

let akun;
try {
  akun = JSON.parse(readFileSync(jalurJson, "utf8").replace(/^\uFEFF/, ""));
} catch {
  berhenti("file bukan JSON yang valid.");
}
if (akun?.type !== "service_account" || !akun.client_email || !akun.private_key) {
  berhenti('ini bukan kunci akun layanan (harus berisi "type": "service_account").');
}

const nilai = {
  GOOGLE_SA_JSON_B64: Buffer.from(JSON.stringify(akun)).toString("base64"),
  GA4_PROPERTY_ID: "569459823",
  GSC_PROPERTY: "sc-domain:jatikembang.my.id",
};

// 1) .env lokal
const mentah = existsSync(fileEnv) ? readFileSync(fileEnv) : Buffer.alloc(0);
const bom = mentah.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]));
let isi = mentah.toString("utf8").replace(/^\uFEFF/, "");
const baris = isi.includes("\r\n") ? "\r\n" : "\n";
if (existsSync(fileEnv)) {
  const cap = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
  copyFileSync(fileEnv, `${fileEnv}.bak-${cap}`);
  console.log(`Cadangan .env dibuat: ${fileEnv}.bak-${cap}`);
}
for (const [k, v] of Object.entries(nilai)) {
  const re = new RegExp(`^${k}=.*$`, "m");
  const barisBaru = `${k}="${v}"`;
  if (re.test(isi)) {
    // Properti yang sudah diisi tangan tidak ditimpa; kunci selalu diganti.
    if (k !== "GOOGLE_SA_JSON_B64") continue;
    isi = isi.replace(re, barisBaru);
  } else {
    if (isi && !isi.endsWith(baris)) isi += baris;
    isi += barisBaru + baris;
  }
}
writeFileSync(fileEnv, Buffer.concat([bom ? Buffer.from([0xef, 0xbb, 0xbf]) : Buffer.alloc(0), Buffer.from(isi, "utf8")]));
console.log(`.env diperbarui (GOOGLE_SA_JSON_B64, GA4_PROPERTY_ID, GSC_PROPERTY).`);

// 2) Vercel production (nilai dikirim lewat stdin, tidak lewat argumen perintah)
if (keVercel) {
  for (const [k, v] of Object.entries(nilai)) {
    spawnSync("npx", ["vercel", "env", "rm", k, "production", "--yes"], { shell: true, stdio: "ignore" });
    const r = spawnSync("npx", ["vercel", "env", "add", k, "production"], { shell: true, input: v, stdio: ["pipe", "ignore", "pipe"] });
    console.log(`Vercel ${k}: ${r.status === 0 ? "berhasil" : `gagal (${(r.stderr?.toString() || "").split("\n").find((l) => l.trim()) ?? "tanpa pesan"})`}`);
  }
  console.log("Setelah ini jalankan deploy ulang agar website live memakai kunci baru.");
}

console.log(`\nEmail akun layanan: ${akun.client_email}`);
console.log("Pastikan email ini sudah ditambahkan di Search Console (izin Terbatas) dan Google Analytics (peran Pelihat).");
