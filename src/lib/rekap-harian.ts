import "server-only";
import { bacaCatatanHarian } from "./catatan-harian";
import { hariIniJakarta, tokenAkunGoogle } from "./data-google";
import { PENELITIAN } from "./google-inti";
import { SCOPE_DRIVE } from "./google-hubung";
import { sinkronRekapDrive, tautanFolderRekap } from "./rekap-drive";
import { batasKirim, geserHari, isiPdfRekap, type MasukanRekap } from "./rekap-inti";
import { buatPdfRekap } from "./rekap-pdf";

/*
 * [TAMBAHAN] Rekap harian penelitian SEO: satu PDF per hari di Google Drive pemilik, tanpa email.
 * Dijalankan jadwal cron cPanel "rekap-drive" setiap hari pukul 23.55 WIB, jadi tidak perlu membuka website
 * atau aplikasi apa pun. Memakai akun Google yang dihubungkan Superadmin dengan izin Drive (drive.file).
 */

export type StatusRekap =
  | { aktif: true; email: string }
  | { aktif: false; alasan: "belum_terhubung" | "izin_drive" | "gagal"; pesan: string };

export async function statusRekapDrive(): Promise<StatusRekap> {
  let akun: Awaited<ReturnType<typeof tokenAkunGoogle>>;
  try {
    akun = await tokenAkunGoogle();
  } catch (e) {
    return { aktif: false, alasan: "gagal", pesan: e instanceof Error ? e.message : "Google menolak izin akun." };
  }
  if (!akun) return { aktif: false, alasan: "belum_terhubung", pesan: "Akun Google belum dihubungkan." };
  const res = await fetch("https://oauth2.googleapis.com/tokeninfo", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ access_token: akun.token }),
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  }).catch(() => null);
  if (!res?.ok) return { aktif: false, alasan: "gagal", pesan: "Google tidak menjawab saat izin Drive diperiksa." };
  const scope = String(((await res.json()) as { scope?: string }).scope ?? "").split(" ");
  if (!scope.includes(SCOPE_DRIVE)) {
    return { aktif: false, alasan: "izin_drive", pesan: "Izin Google Drive belum diberikan. Hubungkan ulang akun Google dan centang izin Drive." };
  }
  return { aktif: true, email: akun.email };
}

export type HasilRekap =
  | { ok: true; disimpan: number; folder: string | null }
  | { ok: false; alasan: "di_luar_periode" | "belum_terhubung" | "izin_drive" | "gagal"; pesan: string };

async function masukan(hariIni: string, peringatan: string[]): Promise<MasukanRekap> {
  const { baris, terakhir } = await bacaCatatanHarian();
  return { baris, hariIni, periode: PENELITIAN, terakhir, peringatan };
}

/** PDF rekap satu tanggal (YYYY-MM-DD), untuk tombol "Unduh PDF" di Lihat per hari. */
export async function pdfRekapTanggal(tanggal: string): Promise<{ nama: string; pdf: Uint8Array }> {
  const laporan = isiPdfRekap(await masukan(geserHari(tanggal, 1), []));
  return { nama: laporan.namaFile, pdf: await buatPdfRekap(laporan) };
}

/**
 * Menyamakan Drive dengan catatan harian: PDF hari yang belum ada dibuat, yang angkanya belum final
 * diperbarui, yang sudah final dilewati. PDF hari ini (angka sementara) dibuat malam itu juga dan diperbarui
 * tiap malam sampai final. Berjalan 28 Des 2026 - 30 Jan 2027 (angka Search Console periode sesudah
 * baru lengkap 3 hari setelah 27 Jan). `peringatan` hanya masuk ke PDF hari ini.
 */
export async function simpanRekapHarian(peringatan: string[] = []): Promise<HasilRekap> {
  const hariIni = hariIniJakarta();
  if (hariIni < PENELITIAN.sebelum.dari || hariIni > batasKirim(PENELITIAN)) {
    return { ok: false, alasan: "di_luar_periode", pesan: "Di luar masa penelitian, rekap tidak disimpan." };
  }
  const status = await statusRekapDrive();
  if (!status.aktif) return { ok: false, alasan: status.alasan, pesan: status.pesan };
  const akun = await tokenAkunGoogle().catch(() => null);
  if (!akun) return { ok: false, alasan: "gagal", pesan: "Token Google tidak tersedia." };

  const m = await masukan(hariIni, []);
  const hari = m.baris.map((b) => ({
    tanggal: b.tanggal,
    nama: `Rekap SEO Jati Kembang ${b.tanggal}.pdf`,
    final: b.final,
    pdf: () => buatPdfRekap(isiPdfRekap({ ...m, hariIni: geserHari(b.tanggal, 1), peringatan: b.tanggal === hariIni ? peringatan : [] })),
  }));
  const hasil = await sinkronRekapDrive(akun.token, hari);
  if (hasil.pesan) return { ok: false, alasan: "gagal", pesan: hasil.pesan };
  return { ok: true, disimpan: hasil.disimpan, folder: tautanFolderRekap() };
}
