import "server-only";
import { PENELITIAN } from "./google-inti";

/*
 * [TAMBAHAN] Menyimpan PDF rekap harian ke Google Drive pemilik, satu file per hari.
 * Memakai izin "drive.file" (website hanya bisa melihat file yang ia buat sendiri, bukan isi Drive lain).
 * Tujuan: folder di GOOGLE_DRIVE_FOLDER_REKAP. Bila Google menolak folder itu, website membuat folder
 * "Rekap Harian SEO Jati Kembang" sendiri di Drive; folder itu boleh dipindah ke folder mana pun.
 * Di dalamnya ada dua subfolder sesuai Bab 3.8.2 skripsi (pengujian SEO sebelum dan setelah penerapan
 * SEO On-Page); tiap PDF masuk ke subfolder periodenya.
 * File yang sudah ada untuk tanggal yang sama diperbarui, bukan diduplikasi (angka Search Console baru final 2-3 hari kemudian).
 */

const API = "https://www.googleapis.com/drive/v3/files";
const UNGGAH = "https://www.googleapis.com/upload/drive/v3/files";
const NAMA_FOLDER = "Rekap Harian SEO Jati Kembang";
const FOLDER = "application/vnd.google-apps.folder";
type Fase = "sebelum" | "sesudah";
export const NAMA_SUBFOLDER: Record<Fase, string> = {
  sebelum: "1. Sebelum Penerapan SEO On-Page (28 Des 2026 - 13 Jan 2027)",
  sesudah: "2. Setelah Penerapan SEO On-Page (14 - 27 Jan 2027)",
};

/** Periode penelitian sebuah tanggal; null untuk 28-30 Jan (masa tunggu angka Search Console) atau di luar penelitian. */
export function faseTanggal(tanggal: string): Fase | null {
  if (tanggal >= PENELITIAN.sebelum.dari && tanggal <= PENELITIAN.sebelum.sampai) return "sebelum";
  if (tanggal >= PENELITIAN.sesudah.dari && tanggal <= PENELITIAN.sesudah.sampai) return "sesudah";
  return null;
}

type Berkas = { id: string; webViewLink?: string; parents?: string[] };

async function panggil(token: string, url: string, init: RequestInit = {}): Promise<Response | null> {
  return fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
}

async function cari(token: string, q: string): Promise<Berkas | null> {
  const url = `${API}?${new URLSearchParams({ q, fields: "files(id,webViewLink,parents)", pageSize: "1", spaces: "drive" })}`;
  const res = await panggil(token, url);
  if (!res?.ok) return null;
  const data = (await res.json()) as { files?: Berkas[] };
  return data.files?.[0] ?? null;
}

/** Folder milik website yang dikenali lewat appProperties jkRekap; dibuat sekali bila belum ada. */
async function folderBertanda(token: string, tanda: string, nama: string, induk: string | null): Promise<string | null> {
  const ada = await cari(token, `mimeType='${FOLDER}' and appProperties has { key='jkRekap' and value='${tanda}' } and trashed=false`);
  if (ada) return ada.id;
  const res = await panggil(token, `${API}?fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: nama, mimeType: FOLDER, ...(induk ? { parents: [induk] } : {}), appProperties: { jkRekap: tanda } }),
  });
  if (!res?.ok) return null;
  return ((await res.json()) as Berkas).id;
}

/** Folder cadangan milik website, dipakai bila folder pilihan pemilik tidak bisa diisi. */
const folderWebsite = (token: string) => folderBertanda(token, "folder", NAMA_FOLDER, null);

/**
 * Folder utama tempat subfolder periode: folder pilihan pemilik bila Google mengizinkan,
 * kalau tidak folder milik website. Ditentukan dengan mencoba membuat subfolder pertama di sana.
 */
async function subfolderFase(token: string, fase: Fase, utama: { id: string | null }): Promise<string | null> {
  const tanda = `fase-${fase}`;
  const ada = await cari(token, `mimeType='${FOLDER}' and appProperties has { key='jkRekap' and value='${tanda}' } and trashed=false`);
  if (ada) {
    utama.id ??= ada.parents?.[0] ?? null;
    return ada.id;
  }
  const tujuan = process.env.GOOGLE_DRIVE_FOLDER_REKAP?.trim() || null;
  if (!utama.id && tujuan) {
    const id = await folderBertanda(token, tanda, NAMA_SUBFOLDER[fase], tujuan);
    if (id) {
      utama.id = tujuan;
      return id;
    }
  }
  utama.id ??= await folderWebsite(token);
  return utama.id ? folderBertanda(token, tanda, NAMA_SUBFOLDER[fase], utama.id) : null;
}

function badanMultipart(metadata: object, pdf: Uint8Array): { body: Uint8Array<ArrayBuffer>; jenis: string } {
  const batas = `jk-${Math.random().toString(36).slice(2)}`;
  const body = Buffer.concat([
    Buffer.from(`--${batas}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${batas}\r\nContent-Type: application/pdf\r\n\r\n`, "utf8"),
    Buffer.from(pdf),
    Buffer.from(`\r\n--${batas}--\r\n`, "utf8"),
  ]);
  return { body: new Uint8Array(body), jenis: `multipart/related; boundary=${batas}` };
}

type Metadata = { name?: string; mimeType?: string; parents?: string[]; appProperties: Record<string, string> };
type Pindah = { tambah: string; buang: string[] } | null;

const paramPindah = (p: Pindah) => (p ? `&addParents=${encodeURIComponent(p.tambah)}${p.buang.length ? `&removeParents=${encodeURIComponent(p.buang.join(","))}` : ""}` : "");

async function unggah(token: string, metode: "POST" | "PATCH", id: string | null, metadata: Metadata, pdf: Uint8Array, pindah: Pindah = null): Promise<Response | null> {
  const { body, jenis } = badanMultipart(metadata, pdf);
  const url = `${UNGGAH}${id ? `/${encodeURIComponent(id)}` : ""}?uploadType=multipart&fields=id,webViewLink${paramPindah(pindah)}`;
  return panggil(token, url, { method: metode, headers: { "Content-Type": jenis }, body });
}

/** Memindah file ke folder lain tanpa mengubah isinya (untuk PDF final yang masih di folder lama). */
async function pindahkan(token: string, id: string, pindah: NonNullable<Pindah>): Promise<boolean> {
  const url = `${API}/${encodeURIComponent(id)}?fields=id${paramPindah(pindah)}`;
  const res = await panggil(token, url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
  return Boolean(res?.ok);
}

const tautanBerkas = (b: Berkas) => b.webViewLink ?? `https://drive.google.com/file/d/${b.id}/view`;

/** Tautan folder tujuan pilihan pemilik (untuk ditampilkan di panel). */
export function tautanFolderRekap(): string | null {
  const id = process.env.GOOGLE_DRIVE_FOLDER_REKAP?.trim();
  return id ? `https://drive.google.com/drive/folders/${encodeURIComponent(id)}` : null;
}

/** Semua PDF rekap yang sudah dibuat website di Drive, per tanggal. */
type RekapDiDrive = { id: string; tautan: string; final: boolean; induk: string[] };

async function daftarRekap(token: string): Promise<Map<string, RekapDiDrive> | null> {
  const q = "appProperties has { key='jkJenis' and value='rekap' } and trashed=false";
  const url = `${API}?${new URLSearchParams({ q, fields: "files(id,webViewLink,parents,appProperties)", pageSize: "200", spaces: "drive" })}`;
  const res = await panggil(token, url);
  if (!res?.ok) return null;
  const data = (await res.json()) as { files?: (Berkas & { parents?: string[]; appProperties?: Record<string, string> })[] };
  const peta = new Map<string, RekapDiDrive>();
  for (const f of data.files ?? []) {
    const t = f.appProperties?.jkRekap;
    if (t) peta.set(t, { id: f.id, tautan: tautanBerkas(f), final: f.appProperties?.jkFinal === "1", induk: f.parents ?? [] });
  }
  return peta;
}

export type HariDrive = { tanggal: string; nama: string; final: boolean; pdf: () => Promise<Uint8Array> };
export type HasilSinkron = { tautan: Map<string, string>; disimpan: number; pesan: string | null };

/**
 * Menyamakan isi Drive dengan catatan harian: hari yang belum ada dibuat, hari yang angkanya
 * belum final diperbarui, hari yang sudah final di Drive dilewati. Jadi hari yang terlewat (mis. 28 Des)
 * ikut tersimpan pada rekap berikutnya.
 */
export async function sinkronRekapDrive(token: string, hari: HariDrive[]): Promise<HasilSinkron> {
  const tautan = new Map<string, string>();
  const ada = await daftarRekap(token);
  if (!ada) return { tautan, disimpan: 0, pesan: "Google Drive tidak bisa dibaca. Pastikan Google Drive API aktif dan izin Drive dicentang." };
  const utama = { id: null as string | null };
  const cacheFase = new Map<Fase, string | null>();
  const folderUntuk = async (tanggal: string): Promise<string | null> => {
    const fase = faseTanggal(tanggal) ?? "sebelum";
    if (!cacheFase.has(fase)) cacheFase.set(fase, await subfolderFase(token, fase, utama));
    // 28-30 Jan (masa tunggu angka final) disimpan langsung di folder utama, di luar dua subfolder periode.
    return faseTanggal(tanggal) ? (cacheFase.get(fase) ?? null) : utama.id;
  };
  let disimpan = 0;
  let pesan: string | null = null;
  for (const h of hari) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(h.tanggal)) continue;
    const lama = ada.get(h.tanggal);
    const target = await folderUntuk(h.tanggal);
    const pindah = lama && target && !lama.induk.includes(target) ? { tambah: target, buang: lama.induk } : null;
    if (rencanaSatu(lama?.final) === "lewati" && lama) {
      if (pindah && !(await pindahkan(token, lama.id, pindah))) pesan ??= `PDF ${h.tanggal} belum bisa dipindah ke folder periodenya.`;
      tautan.set(h.tanggal, lama.tautan);
      continue;
    }
    const props = { jkJenis: "rekap", jkRekap: h.tanggal, jkFinal: h.final ? "1" : "0" };
    const pdf = await h.pdf();
    const res = lama
      ? await unggah(token, "PATCH", lama.id, { appProperties: props }, pdf, pindah)
      : target
        ? await unggah(token, "POST", null, { name: h.nama, mimeType: "application/pdf", parents: [target], appProperties: props }, pdf)
        : null;
    if (res?.ok) {
      const b = (await res.json()) as Berkas;
      tautan.set(h.tanggal, tautanBerkas(b));
      disimpan++;
    } else {
      pesan ??= res
        ? `Google Drive menolak penyimpanan PDF ${h.tanggal} (kode ${res.status}).`
        : target ? "Google Drive tidak menjawab." : "Folder rekap di Google Drive tidak bisa dibuat.";
      if (lama) tautan.set(h.tanggal, lama.tautan);
    }
  }
  return { tautan, disimpan, pesan };
}

/** buat = belum ada di Drive; perbarui = ada tapi angkanya belum final; lewati = sudah final di Drive. */
export function rencanaSatu(finalDiDrive: boolean | undefined): "buat" | "perbarui" | "lewati" {
  if (finalDiDrive === undefined) return "buat";
  if (finalDiDrive) return "lewati";
  return "perbarui";
}
