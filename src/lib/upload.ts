import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { slugify } from "./format";

/*
 * File unggahan disimpan di folder `uploads/` (di luar `public/`), lalu
 * disajikan lewat route handler. Gambar produk & logo bersifat publik
 * (/gambar/...), sedangkan bukti transfer hanya dapat dibuka staf.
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

  const dir = path.join(UPLOAD_ROOT, folder);
  await fs.mkdir(dir, { recursive: true });

  const base = slugify(preferredName.replace(/\.[a-z0-9]+$/i, "")) || "file";
  let fileName = `${base}.${type.ext}`;
  try {
    await fs.access(path.join(dir, fileName));
    fileName = `${base}-${crypto.randomBytes(3).toString("hex")}.${type.ext}`;
  } catch {
    // nama belum dipakai
  }
  await fs.writeFile(path.join(dir, fileName), buf);
  return { fileName };
}

export async function deleteUpload(folder: UploadFolder, fileName: string | null | undefined) {
  if (!fileName) return;
  const safe = path.basename(fileName);
  await fs.rm(path.join(UPLOAD_ROOT, folder, safe), { force: true });
}

/** Membaca file unggahan dengan aman (tanpa path traversal). */
export async function readUpload(folder: UploadFolder, fileName: string): Promise<{ data: Buffer; mime: string } | null> {
  const safe = path.basename(fileName);
  if (safe !== fileName) return null;
  const mime = mimeFor(safe);
  if (!mime) return null;
  try {
    const data = await fs.readFile(path.join(UPLOAD_ROOT, folder, safe));
    return { data, mime };
  } catch {
    return null;
  }
}
