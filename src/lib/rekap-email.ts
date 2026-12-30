import "server-only";
import { bacaCatatanHarian } from "./catatan-harian";
import { hariIniJakarta, tokenAkunGoogle } from "./data-google";
import { queryOne } from "./db";
import { PENELITIAN } from "./google-inti";
import { SCOPE_EMAIL } from "./google-hubung";
import { batasKirim, susunMime, susunRekap } from "./rekap-inti";
import { siteUrl } from "./seo";

/*
 * [TAMBAHAN] Email rekap harian penelitian SEO, dikirim dari Gmail pemilik ke alamatnya sendiri.
 * Memakai akun Google yang sudah dihubungkan Superadmin (izin "kirim email" dicentang saat menghubungkan),
 * jadi tidak perlu layanan email lain, password aplikasi, atau aplikasi Claude yang terbuka.
 * Dipanggil jadwal Vercel "rekap-email" setiap pagi dan tombol "Kirim contoh sekarang" di Monitoring SEO.
 */

export type StatusEmail =
  | { aktif: true; email: string }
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
  return { aktif: true, email: akun.email };
}

export type HasilKirim =
  | { ok: true; ke: string; subjek: string }
  | { ok: false; alasan: "di_luar_periode" | "belum_terhubung" | "izin_email" | "gagal"; pesan: string };

/** Mengirim satu email lewat Gmail API (users.messages.send) ke alamat akun yang dihubungkan. */
export async function kirimEmailPemilik(isi: { subjek: string; html: string; teks: string }): Promise<HasilKirim> {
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

/**
 * Rekap kemarin. Di luar 29 Des 2026 – 30 Jan 2027 tidak mengirim apa-apa, kecuali `paksa`
 * (tombol "Kirim contoh sekarang" di panel).
 */
export async function kirimRekapHarian(opsi: { paksa?: boolean; peringatan?: string[] } = {}): Promise<HasilKirim> {
  const hariIni = hariIniJakarta();
  if (!opsi.paksa && (hariIni <= PENELITIAN.sebelum.dari || hariIni > batasKirim(PENELITIAN))) {
    return { ok: false, alasan: "di_luar_periode", pesan: "Di luar masa penelitian, email rekap tidak dikirim." };
  }
  const [{ baris, terakhir }, terbitSeo] = await Promise.all([bacaCatatanHarian(), waktuTerbitSeo()]);
  const isi = susunRekap({
    baris,
    hariIni,
    periode: PENELITIAN,
    terakhir,
    terbitSeo,
    peringatan: opsi.peringatan ?? [],
    urlPanel: `${siteUrl()}/superadmin/monitoring-seo`,
  });
  return kirimEmailPemilik(isi);
}
