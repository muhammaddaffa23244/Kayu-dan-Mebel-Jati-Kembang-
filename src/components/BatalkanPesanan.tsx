import { batalkanPesananSaya } from "@/actions/pesanan";
import { TombolKonfirmasi } from "@/components/ui/ConfirmButton";
import { paymentMode } from "@/lib/payment";

type Pesanan = { kode_pesanan: string; status_pesanan: string; status_pembayaran: string; referensi_trx: string | null };

/** Pesanan boleh dibatalkan pelanggan selama belum dibayar (aturan sama dengan actions/pesanan.ts). */
export function bisaDibatalkan(p: Pesanan): boolean {
  const belumBayar = p.status_pesanan === "menunggu_pembayaran" && (p.status_pembayaran === "menunggu" || p.status_pembayaran === "gagal");
  const midtransTerbuka = paymentMode() === "midtrans" && Boolean(p.referensi_trx) && p.status_pembayaran === "menunggu";
  return belumBayar && !midtransTerbuka;
}

/** Tombol "Batalkan pesanan" dengan dialog konfirmasi merah. */
export function BatalkanPesanan({ p, className }: { p: Pesanan; className?: string }) {
  if (!bisaDibatalkan(p)) return null;
  return (
    <form action={batalkanPesananSaya}>
      <input type="hidden" name="kode" value={p.kode_pesanan} />
      <TombolKonfirmasi
        className={className ?? "btn-outline btn-sm border-red-200! text-red-700! hover:bg-red-50!"}
        judul={`Batalkan pesanan ${p.kode_pesanan}?`}
        pesan="Pesanan yang dibatalkan tidak akan diproses dan tidak dapat dibayar lagi. Produknya bisa Anda pesan kembali kapan saja."
        labelYa="Ya, batalkan pesanan"
        labelTidak="Tidak, kembali"
      >
        Batalkan pesanan
      </TombolKonfirmasi>
    </form>
  );
}
