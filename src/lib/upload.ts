import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";
import { execute, queryOne } from "./db";
import { slugify } from "./format";

/*
 * File unggahan disimpan di tabel `berkas` (database), lalu disajikan lewat route handler.
 * Dengan begitu file tetap ada saat website di-hosting (mis. Vercel, yang tidak menyimpan
 * file di folder server secara permanen). Gambar produk & logo bersifat publik (/gambar/...),
 * bukti transfer hanya dapat dibuka staf, dan foto profil hanya pemiliknya & staf.
 * Folder `uploads/` lama tetap dibaca sebagai cadangan (lihat npm run db:unggahan).
 */

export const UPLOAD_ROOT = path.join(process.cwd(), "uploads");
export type UploadFolder = "produk" | "logo" | "bukti" | "avatar";

const MAX_BYTES = 2 * 1024 * 1024;

const TYPES: { ext: string; mime: string; check: (b: Buffer) => boolean }[] = [
  { ext: "jpg", mime: "image/jpeg", check: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    ext: "png",
    mime: "image/png",
    check: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    ext: "webp",
    mime: "image/webp",
    check: (b) => b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP",
  },
  { ext: "pdf", mime: "application/pdf", check: (b) => b.subarray(0, 5).toString("ascii") === "%PDF-" },
];

export function mimeFor(fileName: string): string | null {
  const ext = path.extname(fileName).slice(1).toLowerCase();
  return TYPES.find((t) => t.ext === ext)?.mime ?? null;
}

export function isUploadedFile(v: FormDataEntryValue | null): v is File {
  return typeof v === "object" && v !== null && "arrayBuffer" in v && (v as File).size > 0;
}

/**
 * Menyimpan file unggahan. Nama file dibentuk dari `preferredName`
 * (Image SEO: nama file deskriptif, mis. "gawang-pintu-jati.jpg").
 * Mengembalikan nama file yang tersimpan, atau pesan galat.
 */
export async function saveUpload(
  file: File,
  folder: UploadFolder,
  preferredName: string,
  allowPdf = false,
): Promise<{ fileName: string } | { error: string }> {
  if (file.size > MAX_BYTES) return { error: "Ukuran file maksimal 2 MB." };
  const buf = Buffer.from(await file.arrayBuffer());
  const type = TYPES.find((t) => t.check(buf) && (allowPdf || t.ext !== "pdf"));
  if (!type) return { error: allowPdf ? "Format file harus JPG, PNG, WEBP, atau PDF." : "Format gambar harus JPG, PNG, atau WEBP." };

  let data: Buffer = buf;
  if (type.ext !== "pdf") {
    const bersih = await hapusMetadataGambar(buf, type.ext);
    if (!bersih) return { error: "Gambar tidak dapat dibaca. Coba simpan ulang fotonya, lalu unggah lagi." };
    data = bersih;
  }

  const base = slugify(preferredName.replace(/\.[a-z0-9]+$/i, "")) || "file";
  let fileName = `${base}.${type.ext}`;
  const dipakai = await queryOne<{ ada: number }>("SELECT 1 AS ada FROM berkas WHERE folder = ? AND nama = ?", [folder, fileName]);
  if (dipakai) fileName = `${base}-${crypto.randomBytes(3).toString("hex")}.${type.ext}`;
  await execute("INSERT INTO berkas (folder, nama, mime, data) VALUES (?,?,?,?)", [folder, fileName, type.mime, data]);
  return { fileName };
}

/**
 * Foto dari HP biasanya membawa EXIF: lokasi GPS, merek & tipe HP, dan waktu pemotretan.
 * Gambar disimpan ulang tanpa metadata itu (format tetap sama). Arah foto dari EXIF
 * diterapkan dulu supaya foto tidak terbalik setelah metadatanya dibuang.
 * failOn "none": foto yang sedikit rusak tetap diterima, seperti browser tetap menampilkannya.
 */
async function hapusMetadataGambar(buf: Buffer, ext: string): Promise<Buffer | null> {
  try {
    const img = sharp(buf, { failOn: "none" }).rotate();
    if (ext === "jpg") return await img.jpeg({ quality: 90, mozjpeg: true }).toBuffer();
    if (ext === "png") return await img.png({ compressionLevel: 9 }).toBuffer();
    return await img.webp({ quality: 90 }).toBuffer();
  } catch {
    return null;
  }
}

export async function deleteUpload(folder: UploadFolder, fileName: string | null | undefined) {
  if (!fileName) return;
  const safe = path.basename(fileName);
  await execute("DELETE FROM berkas WHERE folder = ? AND nama = ?", [folder, safe]);
  buangSimpanan(`${folder}/${safe}`);
  // Salinan lama di folder uploads/ (sebelum pindah ke database) ikut dihapus bila ada.
  await fs.rm(path.join(UPLOAD_ROOT, folder, safe), { force: true }).catch(() => {});
}

/** Membaca file unggahan dengan aman (tanpa path traversal). */
export async function readUpload(folder: UploadFolder, fileName: string): Promise<{ data: Buffer; mime: string } | null> {
  const safe = path.basename(fileName);
  if (safe !== fileName) return null;
  const mime = mimeFor(safe);
  if (!mime) return null;
  const row = await queryOne<{ data: Buffer; mime: string }>("SELECT data, mime FROM berkas WHERE folder = ? AND nama = ?", [folder, safe]);
  if (row) return { data: row.data, mime: row.mime };
  // Cadangan: file lama di folder uploads/ yang belum dipindah ke database.
  try {
    const data = await fs.readFile(path.join(UPLOAD_ROOT, folder, safe));
    return { data, mime };
  } catch {
    return null;
  }
}

/*
 * Simpanan sementara di memori server untuk gambar publik (foto produk & logo).
 * Tanpa ini setiap permintaan gambar membaca ulang file dari database: boros kuota Vercel
 * (Fast Origin Transfer) maupun kuota keluar (egress) Supabase, terutama saat bot mesin pencari
 * menjelajah semua foto. Dibatasi ±64 MB dan 1 jam; file yang dihapus langsung dibuang dari sini.
 */
const BATAS_SIMPANAN_BYTE = 64 * 1024 * 1024;
const UMUR_SIMPANAN_MS = 60 * 60 * 1000;
const simpananPublik = new Map<string, { data: Buffer; mime: string; etag: string; sampai: number }>();
let ukuranSimpanan = 0;

function buangSimpanan(kunci: string) {
  const lama = simpananPublik.get(kunci);
  if (!lama) return;
  ukuranSimpanan -= lama.data.length;
  simpananPublik.delete(kunci);
}

/** Gambar publik (produk/logo) lewat simpanan memori, beserta ETag untuk jawaban 304. */
export async function readUploadPublik(
  folder: "produk" | "logo",
  fileName: string,
): Promise<{ data: Buffer; mime: string; etag: string } | null> {
  const kunci = `${folder}/${fileName}`;
  const ada = simpananPublik.get(kunci);
  if (ada && ada.sampai > Date.now()) {
    // Pindah ke urutan paling baru (yang paling lama tidak dipakai dibuang lebih dulu).
    simpananPublik.delete(kunci);
    simpananPublik.set(kunci, ada);
    return ada;
  }
  buangSimpanan(kunci);
  const found = await readUpload(folder, fileName);
  if (!found) return null;
  const etag = `"${crypto.createHash("sha1").update(found.data).digest("base64url").slice(0, 16)}"`;
  const isi = { ...found, etag, sampai: Date.now() + UMUR_SIMPANAN_MS };
  if (found.data.length <= BATAS_SIMPANAN_BYTE / 8) {
    simpananPublik.set(kunci, isi);
    ukuranSimpanan += found.data.length;
    for (const k of simpananPublik.keys()) {
      if (ukuranSimpanan <= BATAS_SIMPANAN_BYTE) break;
      buangSimpanan(k);
    }
  }
  return isi;
}

