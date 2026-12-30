import { putuskanGoogle } from "@/actions/superadmin";
import { Icon } from "@/components/ui/Icon";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { bacaAkunTerhubung } from "@/lib/google-hubung";

/*
 * [TAMBAHAN] Status "Hubungkan akun Google" di Monitoring SEO (Superadmin).
 * Satu kali hubungkan dengan akun pemilik Search Console & GA4; setelah itu panel dan catatan harian berjalan sendiri.
 */
export async function KoneksiAkunGoogle() {
  const akun = await bacaAkunTerhubung();
  if (!akun) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-madu-300/60 bg-madu-100/50 p-4 sm:flex-row sm:items-center sm:justify-between md:p-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="kpi-ikon"><Icon name="kunci" className="h-5 w-5" /></span>
          <div className="min-w-0">
            <p className="font-semibold text-kayu-950">Hubungkan akun Google sekali</p>
            <p className="mt-0.5 text-sm text-stone-700">
              Pilih akun pemilik Search Console dan Google Analytics, lalu centang semua izin. Website hanya <b>membaca</b> data Google,
              dan memakai izin Drive untuk menyimpan PDF rekap harian ke Google Drive Anda.
            </p>
          </div>
        </div>
        <a href="/superadmin/hubungkan-google" className="btn-dark shrink-0">Hubungkan akun Google</a>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-green-200 bg-green-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex min-w-0 items-center gap-2 text-sm text-green-900">
        <Icon name="centang" className="h-4 w-4 shrink-0" />
        <span className="min-w-0 break-words">
          Data Google dibaca dengan akun <b>{akun.email || "Google"}</b>. Website tidak bisa mengubah data Google Anda.
        </span>
      </p>
      <form action={putuskanGoogle} className="shrink-0">
        <ConfirmButton
          message="Putuskan akun Google? Catatan harian dan PDF rekap di Google Drive berhenti sampai akun dihubungkan lagi."
          labelYa="Ya, putuskan"
          className="btn-outline btn-sm"
        >
          Putuskan
        </ConfirmButton>
      </form>
    </div>
  );
}
