import "server-only";
import crypto from "node:crypto";
import { execute, query, queryOne } from "./db";
import { siteUrl } from "./seo";

/*
 * [TAMBAHAN] Pesanan khusus (job order) dari formulir "Tanyakan produk / pesanan khusus".
 * Alur: pelanggan mengirim kebutuhan → admin membalas / mengirim penawaran harga →
 * pelanggan menyetujui atau menolak di website → admin menindaklanjuti sampai selesai.
 * Pelanggan tamu membuka halaman statusnya lewat tautan berisi token rahasia; pelanggan
 * yang login juga bisa membukanya dari menu "Pesanan khusus saya".
 */

export type StatusPK = "baru" | "dibalas" | "penawaran" | "disetujui" | "ditolak" | "selesai";

export const STATUS_PK: Record<StatusPK, { label: string; kelas: string; ket: string }> = {
  baru: { label: "Menunggu balasan", kelas: "bg-madu-100 text-kayu-900", ket: "Kebutuhan Anda sudah diterima dan akan segera dibalas admin." },
  dibalas: { label: "Dibalas admin", kelas: "bg-sky-100 text-sky-900", ket: "Admin sudah membalas. Baca balasannya dan tanggapi bila perlu." },
  penawaran: { label: "Penawaran harga", kelas: "bg-violet-100 text-violet-900", ket: "Admin mengirim penawaran harga. Setujui atau tolak penawaran di bawah." },
  disetujui: { label: "Penawaran disetujui", kelas: "bg-green-100 text-green-900", ket: "Penawaran disetujui. Admin akan menghubungi Anda untuk DP, jadwal pengerjaan, dan pengambilan/pengantaran." },
  ditolak: { label: "Penawaran ditolak", kelas: "bg-stone-200 text-stone-800", ket: "Penawaran ditolak. Anda masih bisa mengirim pesan bila ingin menyesuaikan kebutuhan." },
  selesai: { label: "Selesai", kelas: "bg-stone-200 text-stone-700", ket: "Pesanan khusus ini sudah ditutup oleh admin." },
};

/** Tahapan pesanan khusus yang dilihat pelanggan, berurutan. */
export const LANGKAH_PK: { label: string; status: StatusPK[] }[] = [
  { label: "Terkirim", status: ["baru"] },
  { label: "Dibalas admin", status: ["dibalas"] },
  { label: "Penawaran harga", status: ["penawaran", "ditolak"] },
  { label: "Disetujui", status: ["disetujui"] },
  { label: "Selesai", status: ["selesai"] },
];

/** Posisi status di LANGKAH_PK (0–4). */
export function posisiLangkahPK(status: StatusPK): number {
  return LANGKAH_PK.findIndex((l) => l.status.includes(status));
}

/** Keterangan status dari sudut pandang admin (panel). */
export const KET_ADMIN_PK: Record<StatusPK, string> = {
  baru: "Pelanggan menunggu balasan pertama.",
  dibalas: "Sudah dibalas. Kirim penawaran harga bila kebutuhan sudah jelas.",
  penawaran: "Menunggu pelanggan menyetujui atau menolak penawaran di halaman statusnya.",
  disetujui: "Pelanggan setuju. Hubungi pelanggan untuk DP, jadwal pengerjaan, dan pengambilan/pengantaran.",
  ditolak: "Pelanggan menolak. Kirim penawaran revisi atau tandai selesai.",
  selesai: "Pesanan khusus sudah ditutup.",
};

export type PesananKhusus = {
  id_pertanyaan: number;
  kode: string;
  token: string;
  id_user: number | null;
  nama: string;
  email: string | null;
  no_hp: string;
  kebutuhan: string;
  detail: string;
  status: StatusPK;
  harga_penawaran: number | null;
  estimasi_pengerjaan: string | null;
  sudah_ditanggapi: number;
  belum_dibaca_pelanggan: number;
  dikirim_pada: Date;
  diperbarui_pada: Date;
};

export type BalasanPK = {
  id_balasan: number;
  pengirim: "pelanggan" | "admin";
  nama_pengirim: string;
  isi: string;
  dikirim_pada: Date;
};

const KOLOM = `id_pertanyaan, kode, token, id_user, nama, email, no_hp, kebutuhan, detail, status, harga_penawaran,
  estimasi_pengerjaan, sudah_ditanggapi, belum_dibaca_pelanggan, dikirim_pada, diperbarui_pada`;

/** Kode tiket mudah dibaca (tanpa huruf/angka yang mirip seperti O/0, I/1). */
export function buatKodePK(): string {
  const huruf = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = crypto.randomBytes(6);
  return "PK-" + [...b].map((x) => huruf[x % huruf.length]).join("");
}

export function buatTokenPK(): string {
  return crypto.randomBytes(24).toString("hex");
}

/** Perbandingan token yang tidak membocorkan informasi lewat waktu proses. */
function tokenCocok(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/** Hanya angka, dengan awalan 62 diubah menjadi 0, untuk mencocokkan nomor HP. */
export function normalHp(hp: string): string {
  const d = hp.replace(/\D/g, "");
  return d.startsWith("62") ? "0" + d.slice(2) : d;
}

export async function getPesananKhusus(kode: string): Promise<PesananKhusus | null> {
  return queryOne<PesananKhusus>(`SELECT ${KOLOM} FROM pertanyaan WHERE kode = ?`, [kode.trim().toUpperCase()]);
}

export async function getPesananKhususById(id: number): Promise<PesananKhusus | null> {
  if (!Number.isFinite(id)) return null;
  return queryOne<PesananKhusus>(`SELECT ${KOLOM} FROM pertanyaan WHERE id_pertanyaan = ?`, [id]);
}

/** Pelanggan boleh membuka pesanan khusus bila memegang token tautannya atau pemilik akunnya. */
export function bolehAkses(pk: PesananKhusus, token: string | null | undefined, idUser: number | null | undefined): boolean {
  return tokenCocok(pk.token, token) || (pk.id_user != null && pk.id_user === idUser);
}

export async function getBalasan(idPertanyaan: number): Promise<BalasanPK[]> {
  return query<BalasanPK>(
    "SELECT id_balasan, pengirim, nama_pengirim, isi, dikirim_pada FROM balasan_pertanyaan WHERE id_pertanyaan = ? ORDER BY dikirim_pada, id_balasan",
    [idPertanyaan],
  );
}

export async function getPesananKhususUser(idUser: number): Promise<PesananKhusus[]> {
  return query<PesananKhusus>(`SELECT ${KOLOM} FROM pertanyaan WHERE id_user = ? ORDER BY diperbarui_pada DESC LIMIT 100`, [idUser]);
}

/** Jumlah pesanan khusus pelanggan yang punya balasan admin belum dibaca (untuk badge menu akun). */
export async function getJumlahBalasanBaru(idUser: number): Promise<number> {
  const r = await queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM pertanyaan WHERE id_user = ? AND belum_dibaca_pelanggan = 1", [idUser]);
  return Number(r?.n ?? 0);
}

/** Tautan halaman status untuk pelanggan (dipakai di pesan WhatsApp/email dari admin). */
export function tautanStatusPK(pk: Pick<PesananKhusus, "kode" | "token">, absolut = true): string {
  const path = `/pesanan-khusus/${encodeURIComponent(pk.kode)}?t=${pk.token}`;
  return absolut ? `${siteUrl()}${path}` : path;
}

/** Pelanggan membuka halaman statusnya → balasan admin dianggap sudah dibaca (badge menu akun hilang). */
export async function tandaiDibacaPelanggan(idPertanyaan: number): Promise<void> {
  await execute("UPDATE pertanyaan SET belum_dibaca_pelanggan = 0 WHERE id_pertanyaan = ? AND belum_dibaca_pelanggan = 1", [idPertanyaan]);
}
