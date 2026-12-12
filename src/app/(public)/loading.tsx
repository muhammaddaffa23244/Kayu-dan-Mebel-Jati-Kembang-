/**
 * Kerangka halaman yang langsung tampil saat tautan diklik, selagi data diambil dari database.
 * Tanpa ini layar terlihat diam ±0,5–1 detik sehingga klik terasa tidak terbaca.
 * Kilau hanya memakai transform (ringan untuk GPU) dan mati bila "kurangi gerakan" aktif.
 */
export default function Memuat() {
  return (
    <div className="container-page py-10" role="status" aria-live="polite">
      <span className="sr-only">Memuat halaman…</span>
      <div className="kerangka h-4 w-40 rounded-full" />
      <div className="kerangka mt-4 h-9 w-72 max-w-full rounded-xl" />
      <div className="kerangka mt-3 h-4 w-96 max-w-full rounded-full" />
      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="card p-2">
            <div className="kerangka aspect-[4/3] rounded-xl" />
            <div className="kerangka mt-3 h-4 w-3/4 rounded-full" />
            <div className="kerangka mt-2 h-3 w-1/2 rounded-full" />
            <div className="kerangka mt-4 h-5 w-2/5 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
