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

export type HasilDrive = { ok: true; id: string; tautan: string } | { ok: false; pesan: string };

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

async function buat(token: string, induk: string, nama: string, tanggal: string, pdf: Uint8Array): Promise<Response | null> {
  const { body, jenis } = badanMultipart({ name: nama, mimeType: "application/pdf", parents: [induk], appProperties: { jkRekap: tanggal } }, pdf);
  return panggil(token, `${UNGGAH}?uploadType=multipart&fields=id,webViewLink`, { method: "POST", headers: { "Content-Type": jenis }, body });
}

const tautanBerkas = (b: Berkas) => b.webViewLink ?? `https://drive.google.com/file/d/${b.id}/view`;

/** Tautan folder tujuan pilihan pemilik (untuk ditampilkan di panel). */
export function tautanFolderRekap(): string | null {
  const id = process.env.GOOGLE_DRIVE_FOLDER_REKAP?.trim();
  return id ? `https://drive.google.com/drive/folders/${encodeURIComponent(id)}` : null;
}

export async function simpanRekapKeDrive(token: string, p: { tanggal: string; nama: string; pdf: Uint8Array }): Promise<HasilDrive> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.tanggal)) return { ok: false, pesan: "Tanggal rekap tidak valid." };

  // Sudah ada untuk tanggal ini: perbarui isinya saja.
  const lama = await cari(token, `appProperties has { key='jkRekap' and value='${p.tanggal}' } and trashed=false`);
  if (lama) {
    const res = await panggil(token, `${UNGGAH}/${encodeURIComponent(lama.id)}?uploadType=media&fields=id,webViewLink`, {
      method: "PATCH",
      headers: { "Content-Type": "application/pdf" },
      body: new Uint8Array(p.pdf),
    });
    if (!res) return { ok: false, pesan: "Google Drive tidak menjawab." };
    if (!res.ok) return { ok: false, pesan: `Google Drive menolak pembaruan file (kode ${res.status}).` };
    return { ok: true, id: lama.id, tautan: tautanBerkas((await res.json()) as Berkas) };
  }

  const tujuan = process.env.GOOGLE_DRIVE_FOLDER_REKAP?.trim();
  let res = tujuan ? await buat(token, tujuan, p.nama, p.tanggal, p.pdf) : null;
  if (!res?.ok) {
    // Folder pilihan tidak bisa dipakai dengan izin drive.file: simpan di folder milik website.
    const cadangan = await folderWebsite(token);
    if (!cadangan) {
      return { ok: false, pesan: res ? `Google Drive menolak (kode ${res.status}). Pastikan Google Drive API aktif dan izin Drive dicentang.` : "Google Drive tidak menjawab." };
    }
    res = await buat(token, cadangan, p.nama, p.tanggal, p.pdf);
  }
  if (!res) return { ok: false, pesan: "Google Drive tidak menjawab." };
  if (!res.ok) return { ok: false, pesan: `Google Drive menolak penyimpanan (kode ${res.status}).` };
  const b = (await res.json()) as Berkas;
  return { ok: true, id: b.id, tautan: tautanBerkas(b) };
}
