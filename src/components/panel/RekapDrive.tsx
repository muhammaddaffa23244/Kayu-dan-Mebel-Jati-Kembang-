import { Icon } from "@/components/ui/Icon";
import { NAMA_SUBFOLDER, tautanFolderRekap } from "@/lib/rekap-drive";
import { ingat } from "@/lib/ingatan";
import { statusRekapDrive } from "@/lib/rekap-harian";

/*
 * [TAMBAHAN] Status rekap harian di Monitoring SEO (Superadmin).
 * Server menyimpan PDF rekap hari itu ke Google Drive setiap hari pukul 23.55 WIB lewat jadwal cron cPanel
 * "rekap-drive", tanpa email dan tanpa perlu membuka website. Kartu ini hanya menampilkan statusnya.
 */
export async function RekapDrive() {
  // Memeriksa izin Drive ke Google butuh 1–2 detik; hasil yang aktif diingat 5 menit agar panel tetap cepat.
  const s = await ingat("rekap-drive", 300, statusRekapDrive, (v) => v.aktif);
  const folder = tautanFolderRekap();
  if (!s.aktif && s.alasan === "belum_terhubung") return null; // kartu "Hubungkan akun Google" di atas sudah menjelaskan

  if (s.aktif) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-kayu-200 bg-white/80 p-4">
        <span className="kpi-ikon"><Icon name="struk" className="h-5 w-5" /></span>
        <div className="min-w-0 text-sm">
          <p className="font-semibold text-kayu-950">Rekap harian otomatis ke Google Drive</p>
          <p className="mt-0.5 break-words text-stone-700">
            Setiap hari pukul 23.55 WIB, PDF rekap hari itu (indikator Search Console dan Google Analytics 4) disimpan ke Google Drive
            {s.email ? <> akun <b>{s.email}</b></> : null}. Angka yang masih sementara diperbarui otomatis di malam berikutnya. Berjalan sendiri sampai 30 Januari 2027.
          </p>
          <p className="mt-1 text-stone-700">
            PDF dipisah per periode: <i>{NAMA_SUBFOLDER.sebelum}</i> dan <i>{NAMA_SUBFOLDER.sesudah}</i>.
            {folder && (
              <>
                {" "}<a href={folder} target="_blank" rel="noreferrer" className="link">Buka folder</a>
              </>
            )}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-madu-300/60 bg-madu-100/50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="kpi-ikon"><Icon name="struk" className="h-5 w-5" /></span>
        <div className="min-w-0 text-sm">
          <p className="font-semibold text-kayu-950">Rekap harian ke Google Drive belum aktif</p>
          <p className="mt-0.5 text-stone-700">{s.pesan}</p>
        </div>
      </div>
      <a href="/superadmin/hubungkan-google" className="btn-dark btn-sm shrink-0">Hubungkan ulang akun Google</a>
    </div>
  );
}
