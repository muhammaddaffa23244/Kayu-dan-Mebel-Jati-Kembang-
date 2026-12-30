import "server-only";

/*
 * [TAMBAHAN] Menyimpan PDF rekap harian ke Google Drive pemilik, satu file per hari.
 * Memakai izin "drive.file" (website hanya bisa melihat file yang ia buat sendiri, bukan isi Drive lain).
 * Tujuan: folder di GOOGLE_DRIVE_FOLDER_REKAP. Bila Google menolak folder itu, website membuat folder
 * "Rekap Harian SEO Jati Kembang" sendiri di Drive; folder itu boleh dipindah ke folder mana pun.
 * File yang sudah ada untuk tanggal yang sama diperbarui, bukan diduplikasi (angka Search Console baru final 2-3 hari kemudian).
 */

const API = "https://www.googleapis.com/drive/v3/files";
const UNGGAH = "https://www.googleapis.com/upload/drive/v3/files";
const NAMA_FOLDER = "Rekap Harian SEO Jati Kembang";
const FOLDER = "application/vnd.google-apps.folder";

type Berkas = { id: string; webViewLink?: string };

async function panggil(token: string, url: string, init: RequestInit = {}): Promise<Response | null> {
  return fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
}

async function cari(token: string, q: string): Promise<Berkas | null> {
  const url = `${API}?${new URLSearchParams({ q, fields: "files(id,webViewLink)", pageSize: "1", spaces: "drive" })}`;
  const res = await panggil(token, url);
  if (!res?.ok) return null;
  const data = (await res.json()) as { files?: Berkas[] };
  return data.files?.[0] ?? null;
}

/** Folder cadangan milik website (dibuat sekali, dikenali lewat appProperties). */
async function folderWebsite(token: string): Promise<string | null> {
  const ada = await cari(token, `mimeType='${FOLDER}' and appProperties has { key='jkRekap' and value='folder' } and trashed=false`);
  if (ada) return ada.id;
  const res = await panggil(token, `${API}?fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: NAMA_FOLDER, mimeType: FOLDER, appProperties: { jkRekap: "folder" } }),
  });
  if (!res?.ok) return null;
  return ((await res.json()) as Berkas).id;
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

async function unggah(token: string, metode: "POST" | "PATCH", id: string | null, metadata: Metadata, pdf: Uint8Array): Promise<Response | null> {
  const { body, jenis } = badanMultipart(metadata, pdf);
  const url = `${UNGGAH}${id ? `/${encodeURIComponent(id)}` : ""}?uploadType=multipart&fields=id,webViewLink`;
  return panggil(token, url, { method: metode, headers: { "Content-Type": jenis }, body });
}

const tautanBerkas = (b: Berkas) => b.webViewLink ?? `https://drive.google.com/file/d/${b.id}/view`;

/** Tautan folder tujuan pilihan pemilik (untuk ditampilkan di panel). */
export function tautanFolderRekap(): string | null {
  const id = process.env.GOOGLE_DRIVE_FOLDER_REKAP?.trim();
  return id ? `https://drive.google.com/drive/folders/${encodeURIComponent(id)}` : null;
}

/** Semua PDF rekap yang sudah dibuat website di Drive, per tanggal. */
async function daftarRekap(token: string): Promise<Map<string, { id: string; tautan: string; final: boolean }> | null> {
  const q = "appProperties has { key='jkJenis' and value='rekap' } and trashed=false";
  const url = `${API}?${new URLSearchParams({ q, fields: "files(id,webViewLink,appProperties)", pageSize: "200", spaces: "drive" })}`;
  const res = await panggil(token, url);
  if (!res?.ok) return null;
  const data = (await res.json()) as { files?: (Berkas & { appProperties?: Record<string, string> })[] };
  const peta = new Map<string, { id: string; tautan: string; final: boolean }>();
  for (const f of data.files ?? []) {
    const t = f.appProperties?.jkRekap;
    if (t) peta.set(t, { id: f.id, tautan: tautanBerkas(f), final: f.appProperties?.jkFinal === "1" });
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
  const tujuan = process.env.GOOGLE_DRIVE_FOLDER_REKAP?.trim() || null;
  let induk: string | null = null;
  let tujuanDitolak = false;
  let disimpan = 0;
  let pesan: string | null = null;
  for (const h of hari) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(h.tanggal)) continue;
    const lama = ada.get(h.tanggal);
    const aksi = rencanaSatu(lama?.final);
    if (aksi === "lewati" && lama) {
      tautan.set(h.tanggal, lama.tautan);
      continue;
    }
    const props = { jkJenis: "rekap", jkRekap: h.tanggal, jkFinal: h.final ? "1" : "0" };
    const pdf = await h.pdf();
    let res: Response | null;
    if (lama) {
      res = await unggah(token, "PATCH", lama.id, { appProperties: props }, pdf);
    } else {
      const meta = (parent: string): Metadata => ({ name: h.nama, mimeType: "application/pdf", parents: [parent], appProperties: props });
      res = null;
      if (!induk && tujuan && !tujuanDitolak) {
        res = await unggah(token, "POST", null, meta(tujuan), pdf);
        if (res?.ok) induk = tujuan;
        else tujuanDitolak = true;
      }
      if (!res?.ok) {
        // Folder pilihan tidak bisa dipakai dengan izin drive.file: simpan di folder milik website.
        induk ??= await folderWebsite(token);
        res = induk ? await unggah(token, "POST", null, meta(induk), pdf) : null;
      }
    }
    if (res?.ok) {
      const b = (await res.json()) as Berkas;
      tautan.set(h.tanggal, tautanBerkas(b));
      disimpan++;
    } else {
      pesan ??= res ? `Google Drive menolak penyimpanan PDF ${h.tanggal} (kode ${res.status}).` : "Google Drive tidak menjawab.";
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
