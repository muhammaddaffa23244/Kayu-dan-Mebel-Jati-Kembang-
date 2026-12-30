import { kirimRekapSekarang } from "@/actions/superadmin";
import { SubmitButton } from "@/components/ui/ActionForm";
import { Icon } from "@/components/ui/Icon";
import { tautanFolderRekap } from "@/lib/rekap-drive";
import { statusEmailRekap } from "@/lib/rekap-email";

/*
 * [TAMBAHAN] Status email rekap harian di Monitoring SEO (Superadmin).
 * Email dikirim server setiap pagi pukul 07.00 WIB lewat jadwal Vercel "rekap-email", tanpa perlu
 * membuka website atau aplikasi apa pun. Tombol di sini hanya untuk mengirim contoh sekarang.
 * Setiap email membawa PDF rekap; bila izin Drive diberikan, PDF yang sama disimpan ke Google Drive.
 */
export async function EmailRekap() {
  const s = await statusEmailRekap();
  const folder = tautanFolderRekap();
  if (!s.aktif && s.alasan === "belum_terhubung") return null; // kartu "Hubungkan akun Google" di atas sudah menjelaskan

  if (s.aktif) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-kayu-200 bg-white/80 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="kpi-ikon"><Icon name="surat" className="h-5 w-5" /></span>
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-kayu-950">Email rekap harian aktif</p>
            <p className="mt-0.5 break-words text-stone-700">
              Setiap pagi pukul 07.00 WIB ke <b>{s.email}</b>: angka kemarin, alur pengunjung, 7 hari terakhir, dan rata-rata sebelum/sesudah SEO,
              dengan lampiran PDF. Berjalan sendiri sampai 30 Januari 2027.
            </p>
            {s.drive ? (
              <p className="mt-1 text-stone-700">
                PDF tiap hari juga disimpan ke Google Drive{folder && (
                  <>
                    {" "}(<a href={folder} target="_blank" rel="noreferrer" className="link">buka folder</a>)
                  </>
                )}.
              </p>
            ) : (
              <p className="mt-1 text-amber-800">
                PDF belum masuk Google Drive: izin Drive belum diberikan.{" "}
                <a href="/superadmin/hubungkan-google" className="link">Hubungkan ulang akun Google</a> dan centang izin Drive.
              </p>
            )}
          </div>
        </div>
        <form action={kirimRekapSekarang} className="shrink-0">
          <SubmitButton className="btn-outline btn-sm">Kirim contoh sekarang</SubmitButton>
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-madu-300/60 bg-madu-100/50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="kpi-ikon"><Icon name="surat" className="h-5 w-5" /></span>
        <div className="min-w-0 text-sm">
          <p className="font-semibold text-kayu-950">Email rekap harian belum aktif</p>
          <p className="mt-0.5 text-stone-700">{s.pesan}</p>
        </div>
      </div>
      <a href="/superadmin/hubungkan-google" className="btn-dark btn-sm shrink-0">Hubungkan ulang akun Google</a>
    </div>
  );
}
