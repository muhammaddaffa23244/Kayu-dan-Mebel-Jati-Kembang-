import "server-only";
import { bacaCatatanHarian } from "./catatan-harian";
import { hariIniJakarta, tokenAkunGoogle } from "./data-google";
import { queryOne } from "./db";
import { PENELITIAN } from "./google-inti";
import { SCOPE_DRIVE, SCOPE_EMAIL } from "./google-hubung";
import { sinkronRekapDrive } from "./rekap-drive";
import { batasKirim, geserHari, isiPdfRekap, susunMime, susunRekap, type MasukanRekap } from "./rekap-inti";
import { buatPdfRekap } from "./rekap-pdf";
import { siteUrl } from "./seo";

/*
 * [TAMBAHAN] Email rekap harian penelitian SEO, dikirim dari Gmail pemilik ke alamatnya sendiri.
 * Memakai akun Google yang sudah dihubungkan Superadmin (izin "kirim email" dicentang saat menghubungkan),
 * jadi tidak perlu layanan email lain, password aplikasi, atau aplikasi Claude yang terbuka.
 * Dipanggil jadwal Vercel "rekap-email" setiap pagi dan tombol "Kirim contoh sekarang" di Monitoring SEO.
 * Rekap juga dibuat sebagai PDF: dilampirkan di email dan disimpan ke Google Drive (izin drive.file).
 */

export type StatusEmail =
  | { aktif: true; email: string; drive: boolean }
  | { aktif: false; alasan: "belum_terhubung" | "izin_email" | "gagal"; pesan: string };

export async function statusEmailRekap(): Promise<StatusEmail> {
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
  if (!res?.ok) return { aktif: false, alasan: "gagal", pesan: "Google tidak menjawab saat izin email diperiksa." };
  const scope = String(((await res.json()) as { scope?: string }).scope ?? "").split(" ");
  if (!scope.includes(SCOPE_EMAIL)) {
    return { aktif: false, alasan: "izin_email", pesan: "Izin kirim email belum diberikan. Hubungkan ulang akun Google dan centang izin Gmail." };
  }
  if (!akun.email) return { aktif: false, alasan: "gagal", pesan: "Alamat email akun Google tidak terbaca. Hubungkan ulang akun Google." };
  return { aktif: true, email: akun.email, drive: scope.includes(SCOPE_DRIVE) };
}

export type HasilKirim =
  | { ok: true; ke: string; subjek: string; drive?: string }
  | { ok: false; alasan: "di_luar_periode" | "belum_terhubung" | "izin_email" | "gagal"; pesan: string };

/** Mengirim satu email lewat Gmail API (users.messages.send) ke alamat akun yang dihubungkan. */
export async function kirimEmailPemilik(isi: { subjek: string; html: string; teks: string; lampiran?: { nama: string; jenis: string; isi: Uint8Array } }): Promise<HasilKirim> {
  const status = await statusEmailRekap();
  if (!status.aktif) return { ok: false, alasan: status.alasan, pesan: status.pesan };
  const akun = await tokenAkunGoogle().catch(() => null);
  if (!akun) return { ok: false, alasan: "gagal", pesan: "Token Google tidak tersedia." };
  const raw = susunMime({ dari: status.email, ke: status.email, ...isi });
  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${akun.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!res) return { ok: false, alasan: "gagal", pesan: "Gmail tidak menjawab. Email dicoba lagi besok pagi." };
  if (!res.ok) {
    const kode = res.status;
    return {
      ok: false,
      alasan: kode === 403 ? "izin_email" : "gagal",
      pesan:
        kode === 403
          ? "Gmail menolak: aktifkan Gmail API di Google Cloud dan pastikan izin kirim email dicentang saat menghubungkan akun."
          : `Gmail menolak pengiriman (kode ${kode}).`,
    };
  }
  return { ok: true, ke: status.email, subjek: isi.subjek };
}

async function waktuTerbitSeo(): Promise<Date | null> {
  try {
    const r = await queryOne<{ terbit: Date | null }>(
      "SELECT MIN(diperbarui_pada) AS terbit FROM konten_seo WHERE status = 'publikasi'",
    );
    return r?.terbit ?? null;
  } catch {
    return null;
  }
}

async function masukan(hariIni: string, peringatan: string[]): Promise<MasukanRekap> {
  const [{ baris, terakhir }, terbitSeo] = await Promise.all([bacaCatatanHarian(), waktuTerbitSeo()]);
  return { baris, hariIni, periode: PENELITIAN, terakhir, terbitSeo, peringatan, urlPanel: `${siteUrl()}/superadmin/monitoring-seo` };
}

/** PDF rekap satu tanggal (YYYY-MM-DD), untuk tombol "Unduh PDF" di Lihat per hari. */
export async function pdfRekapTanggal(tanggal: string): Promise<{ nama: string; pdf: Uint8Array }> {
  const laporan = isiPdfRekap(await masukan(geserHari(tanggal, 1), []));
  return { nama: laporan.namaFile, pdf: await buatPdfRekap(laporan) };
}

/**
 * Semua hari yang tercatat (mulai 28 Des) disimpan sebagai PDF di Drive: yang belum ada dibuat,
 * yang angkanya belum final diperbarui. PDF kemarin memakai file yang sama dengan lampiran email.
 */
async function simpanKeDrive(m: MasukanRekap, kemarin: { tanggal: string; pdf: Uint8Array }): Promise<{ tautan: string | null; disimpan: number; pesan: string | null }> {
  const akun = await tokenAkunGoogle().catch(() => null);
  if (!akun) return { tautan: null, disimpan: 0, pesan: "Token Google tidak tersedia." };
  const hari = m.baris.map((b) => ({
    tanggal: b.tanggal,
    nama: `Rekap SEO Jati Kembang ${b.tanggal}.pdf`,
    final: b.final,
    pdf: async () => (b.tanggal === kemarin.tanggal ? kemarin.pdf : buatPdfRekap(isiPdfRekap({ ...m, hariIni: geserHari(b.tanggal, 1), peringatan: [] }))),
  }));
  const hasil = await sinkronRekapDrive(akun.token, hari);
  return { tautan: hasil.tautan.get(kemarin.tanggal) ?? null, disimpan: hasil.disimpan, pesan: hasil.pesan };
}

/**
 * Rekap kemarin: PDF (lampiran email + salinan di Google Drive) dan email ringkas.
 * Di luar 29 Des 2026 - 30 Jan 2027 tidak mengirim apa-apa, kecuali `paksa` (tombol "Kirim contoh sekarang").
 */
export async function kirimRekapHarian(opsi: { paksa?: boolean; peringatan?: string[] } = {}): Promise<HasilKirim> {
  const hariIni = hariIniJakarta();
  if (!opsi.paksa && (hariIni <= PENELITIAN.sebelum.dari || hariIni > batasKirim(PENELITIAN))) {
    return { ok: false, alasan: "di_luar_periode", pesan: "Di luar masa penelitian, email rekap tidak dikirim." };
  }
  const m = await masukan(hariIni, [...(opsi.peringatan ?? [])]);
  const laporan = isiPdfRekap(m);
  const pdf = await buatPdfRekap(laporan);

  let tautanPdf: string | null = null;
  const status = await statusEmailRekap();
  if (status.aktif && status.drive) {
    const drive = await simpanKeDrive(m, { tanggal: laporan.tanggal, pdf });
    tautanPdf = drive.tautan;
    if (drive.pesan) m.peringatan.push(`PDF belum tersimpan di Google Drive: ${drive.pesan}`);
  } else if (status.aktif) {
    m.peringatan.push("PDF belum disimpan ke Google Drive karena izin Drive belum diberikan. Hubungkan ulang akun Google di Monitoring SEO dan centang izin Drive.");
  }

  const isi = susunRekap({ ...m, tautanPdf, lampiranPdf: true });
  const hasil = await kirimEmailPemilik({ ...isi, lampiran: { nama: laporan.namaFile, jenis: "application/pdf", isi: pdf } });
  return hasil.ok && tautanPdf ? { ...hasil, drive: tautanPdf } : hasil;
}
