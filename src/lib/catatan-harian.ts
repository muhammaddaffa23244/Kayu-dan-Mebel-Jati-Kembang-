import "server-only";
import { query, transaction } from "./db";
import { ambilHarianDariGoogle } from "./data-google";
import { EVENT_GA4, type BarisHarian, type EventGa4 } from "./google-inti";

/*
 * [TAMBAHAN] Catatan harian otomatis untuk pengujian SEO (sebelum vs sesudah).
 * Setiap pengambilan menulis ulang semua tanggal sejak 28 Des 2026, sehingga tanggal yang terlewat
 * (mis. kunci Google baru dipasang belakangan) ikut terisi dan angka yang masih "sementara" diperbarui.
 */

export type HasilSimpan =
  | { ok: true; jumlah: number; sampai: string }
  | { ok: false; alasan: "belum_mulai" | "belum_terhubung" | "gagal"; pesan: string };

export async function simpanCatatanHarian(opsi: { sampaiHariIni?: boolean } = {}): Promise<HasilSimpan> {
  const hasil = await ambilHarianDariGoogle(opsi);
  if (hasil.status === "belum_mulai") return { ok: false, alasan: "belum_mulai", pesan: "Periode pencatatan dimulai 28 Desember 2026; hari pertama tercatat pada 29 Desember." };
  if (hasil.status === "belum_terhubung") return { ok: false, alasan: "belum_terhubung", pesan: "Akun Google belum dihubungkan. Superadmin perlu menekan Hubungkan akun Google di Monitoring SEO." };
  if (hasil.status === "gagal") return { ok: false, alasan: "gagal", pesan: hasil.pesan };

  await transaction(async (tx) => {
    for (const b of hasil.baris) {
      await tx.execute(
        `INSERT INTO catatan_google_harian (tanggal, fase, klik, tayangan, posisi, pengguna, sesi, sesi_organik, durasi, sesi_aktif, event, final, diambil_pada)
         VALUES (?,?,?,?,?,?,?,?,?,?,?::jsonb,?, now())
         ON CONFLICT (tanggal) DO UPDATE SET fase = EXCLUDED.fase, klik = EXCLUDED.klik, tayangan = EXCLUDED.tayangan,
           posisi = EXCLUDED.posisi, pengguna = EXCLUDED.pengguna, sesi = EXCLUDED.sesi, sesi_organik = EXCLUDED.sesi_organik,
           durasi = EXCLUDED.durasi, sesi_aktif = EXCLUDED.sesi_aktif,
           event = EXCLUDED.event, final = EXCLUDED.final, diambil_pada = now()`,
        [b.tanggal, b.fase, b.klik, b.tayangan, Math.round(b.posisi * 100) / 100, b.pengguna, b.sesi, b.sesiOrganik, b.durasi, b.sesiAktif, JSON.stringify(b.event), b.final],
      );
    }
  });
  return { ok: true, jumlah: hasil.baris.length, sampai: hasil.sampai };
}

type BarisDb = {
  tanggal: string; fase: "sebelum" | "sesudah"; klik: number; tayangan: number; posisi: number;
  pengguna: number; sesi: number; sesi_organik: number; durasi: number; sesi_aktif: number; event: Record<string, unknown> | null; final: boolean; diambil_pada: Date;
};

export async function bacaCatatanHarian(): Promise<{ baris: BarisHarian[]; terakhir: Date | null }> {
  let rows: BarisDb[];
  try {
    rows = await query<BarisDb>(
      `SELECT to_char(tanggal, 'YYYY-MM-DD') AS tanggal, fase, klik, tayangan, posisi, pengguna, sesi, sesi_organik, durasi, sesi_aktif, event, final, diambil_pada
       FROM catatan_google_harian ORDER BY tanggal`,
    );
  } catch {
    // Tabel belum dibuat (database lama): tampilkan kosong, jangan merusak halaman.
    return { baris: [], terakhir: null };
  }
  const baris = rows.map((r) => ({
    tanggal: r.tanggal,
    fase: r.fase,
    klik: r.klik,
    tayangan: r.tayangan,
    posisi: Number(r.posisi),
    pengguna: r.pengguna,
    sesi: r.sesi,
    sesiOrganik: r.sesi_organik,
    durasi: r.durasi,
    sesiAktif: r.sesi_aktif,
    event: Object.fromEntries(EVENT_GA4.map((e) => [e, Number(r.event?.[e] ?? 0) || 0])) as Record<EventGa4, number>,
    final: r.final,
  }));
  const terakhir = rows.reduce<Date | null>((m, r) => (!m || r.diambil_pada > m ? r.diambil_pada : m), null);
  return { baris, terakhir };
}

