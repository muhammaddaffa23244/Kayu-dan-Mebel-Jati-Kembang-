import { LANGKAH_PK, posisiLangkahPK, type StatusPK } from "@/lib/pesanan-khusus";

/**
 * Tahapan pesanan khusus (Terkirim → Dibalas admin → Penawaran harga → Disetujui → Selesai).
 * `garis`: lima batang tipis untuk kartu di daftar. `tegak`: daftar bertitik untuk panel samping halaman status.
 */
export function ProgresPK({ status, bentuk = "garis" }: { status: StatusPK; bentuk?: "garis" | "tegak" }) {
  const posisi = posisiLangkahPK(status);
  const keadaan = (i: number) => (i < posisi || (i === posisi && status === "selesai") ? "lewat" : i === posisi ? "kini" : "nanti");

  if (bentuk === "garis") {
    return (
      <ol className="grid grid-cols-5 gap-1" aria-label={`Tahap ${posisi + 1} dari ${LANGKAH_PK.length}: ${LANGKAH_PK[posisi]?.label}`}>
        {LANGKAH_PK.map((l, i) => (
          <li key={l.label} className={`h-1.5 rounded-full ${keadaan(i) === "lewat" ? "bg-kayu-700" : keadaan(i) === "kini" ? "bg-madu-400" : "bg-kayu-100"}`}>
            <span className="sr-only">{l.label}</span>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <ol className="relative space-y-4" aria-label="Tahapan pesanan khusus">
      {LANGKAH_PK.map((l, i) => {
        const k = keadaan(i);
        return (
          <li key={l.label} className="relative flex items-center gap-3" aria-current={i === posisi ? "step" : undefined}>
            {i < LANGKAH_PK.length - 1 && (
              <span aria-hidden className={`absolute left-[9px] top-5 h-4 w-0.5 ${i < posisi ? "bg-kayu-700" : "bg-kayu-100"}`} />
            )}
            <span
              aria-hidden
              className={`relative grid h-5 w-5 shrink-0 place-items-center rounded-full ${
                k === "lewat" ? "bg-kayu-700 text-white" : k === "kini" ? "bg-madu-400 ring-4 ring-madu-100" : "border-2 border-kayu-200 bg-white"
              }`}
            >
              {k === "lewat" && (
                <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.5 6.2 5 8.5l4.5-5" />
                </svg>
              )}
            </span>
            <span className={`text-sm ${k === "kini" ? "font-semibold text-kayu-950" : k === "lewat" ? "text-kayu-800" : "text-stone-500"}`}>
              {i === posisi && status === "ditolak" ? "Penawaran ditolak" : l.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
