import { Icon } from "@/components/ui/Icon";
import { type MetodePengiriman, type StatusPesanan, tahapIndex, timeline } from "@/lib/pesanan";

/** Timeline tahapan pesanan (Wireframe P11). Tampilan yang sama dipakai pelanggan dan admin. */
export function TahapanPesanan({ metode, status, className = "mt-6" }: { metode: MetodePengiriman; status: StatusPesanan; className?: string }) {
  if (status === "menunggu_pembayaran" || status === "dibatalkan") return null;
  const idx = tahapIndex(metode, status);
  return (
    <ol className={`grid grid-cols-5 gap-1 sm:gap-2 ${className}`} aria-label="Tahapan pesanan">
      {timeline(metode).map((t, i, arr) => {
        const aktif = i <= idx;
        return (
          <li key={t.key} className="relative flex flex-col items-center text-center" aria-current={i === idx ? "step" : undefined}>
            {i < arr.length - 1 && <span aria-hidden className={`absolute left-1/2 top-4 h-0.5 w-full ${i < idx ? "bg-green-600" : "bg-kayu-200"}`} />}
            <span className={`relative flex h-8 w-8 items-center justify-center rounded-full border-2 ${aktif ? "border-green-600 bg-green-600 text-white" : "border-kayu-200 bg-white text-stone-400"} ${i === idx && idx < arr.length - 1 ? "tahap-kini" : ""}`}>
              {aktif ? <Icon name="centang" className="h-4 w-4" /> : <span className="text-xs font-bold">{i + 1}</span>}
            </span>
            <span className={`mt-2 text-xs ${aktif ? "font-semibold text-green-800" : "text-stone-500"}`}>
              {t.label}
              {aktif && <span className="sr-only"> (sudah)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
