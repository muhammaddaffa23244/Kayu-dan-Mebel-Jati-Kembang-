import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/Icon";
import { getLayananAktif, getPengaturan, getPerusahaan } from "@/lib/data";
import { formatRupiah } from "@/lib/format";

/*
 * Informasi penting sebelum membeli: pengantaran/pickup, pembayaran, dan apa yang terjadi
 * setelah memesan. Semua isinya diambil dari data yang sama dengan checkout (layanan
 * pengantaran aktif, alamat perusahaan, rekening transfer manual), jadi yang dijanjikan di
 * sini selalu sama dengan pilihan yang benar-benar muncul saat checkout.
 */

async function dataBelanja() {
  const [layananMentah, pengaturan, perusahaan] = await Promise.all([getLayananAktif(), getPengaturan(), getPerusahaan()]);
  const layanan = layananMentah.map((l) => ({ ...l, biaya: Number(l.biaya) }));
  const metode = ["QRIS", "Virtual Account", "E-Wallet", ...(pengaturan.info_transfer_manual ? ["transfer bank"] : [])];
  return { layanan, metode, alamat: perusahaan?.alamat ?? pengaturan.alamat };
}

function gabung(daftar: string[]) {
  return daftar.length > 1 ? `${daftar.slice(0, -1).join(", ")}, atau ${daftar.at(-1)}` : (daftar[0] ?? "");
}

function teksAntar(layanan: { biaya: number; estimasi: string | null }[]) {
  if (layanan.length === 0) return null;
  if (layanan.length === 1) {
    const l = layanan[0];
    return `Diantar ${formatRupiah(l.biaya)}${l.estimasi ? ` (${l.estimasi})` : ""}`;
  }
  return `Diantar mulai ${formatRupiah(Math.min(...layanan.map((l) => l.biaya)))}`;
}

/** Daftar singkat di kartu beli halaman produk dan ringkasan keranjang. */
export async function InfoBelanjaRingkas({ namaProduk }: { namaProduk?: string }) {
  const { layanan, metode } = await dataBelanja();
  const antar = teksAntar(layanan);
  const baris: { ikon: IconName; isi: React.ReactNode }[] = [
    {
      ikon: "truk",
      isi: antar ? (
        <>
          {antar}, atau <strong className="font-semibold text-kayu-950">ambil sendiri tanpa biaya</strong> di lokasi kami.
        </>
      ) : (
        <>Ambil sendiri di lokasi kami, tanpa biaya pengantaran.</>
      ),
    },
    { ikon: "kartu", isi: <>Bayar dengan {gabung(metode)}.</> },
    { ikon: "perisai", isi: <>Selama belum dibayar, pesanan masih bisa Anda batalkan sendiri.</> },
  ];
  if (namaProduk) {
    baris.push({
      ikon: "penggaris",
      isi: (
        <>
          Butuh ukuran lain?{" "}
          <Link href={`/tentang-kontak?kebutuhan=${encodeURIComponent(namaProduk)}#tanya`} className="link">
            Tanyakan ukuran khusus
          </Link>
        </>
      ),
    });
  }
  return (
    <ul className="space-y-2.5 text-sm text-stone-700">
      {baris.map((b) => (
        <li key={b.ikon} className="flex gap-2.5">
          <Icon name={b.ikon} className="h-5 w-5 shrink-0 text-madu-600" />
          <span>{b.isi}</span>
        </li>
      ))}
    </ul>
  );
}

const TAHAP = [
  { label: "Menunggu pembayaran", ket: "Pesanan tersimpan. Bayar dari halaman pembayaran." },
  { label: "Dibayar", ket: "Pembayaran diterima dan pesanan masuk ke admin." },
  { label: "Disiapkan", ket: "Barang disiapkan oleh tim Jati Kembang." },
  { label: "Dikirim / siap diambil", ket: "Diantar ke alamat Anda, atau siap diambil di lokasi." },
  { label: "Selesai", ket: "Barang sudah Anda terima. Ulasan bisa diberikan." },
];

/** Tiga kartu informasi: pengantaran, pembayaran, dan tahapan pesanan. */
export async function InfoBelanjaLengkap({ id = "info-belanja" }: { id?: string }) {
  const { layanan, metode, alamat } = await dataBelanja();
  return (
    <section id={id} aria-labelledby={`${id}-judul`} className="">
      <h2 id={`${id}-judul`} className="font-display text-3xl font-semibold text-kayu-950">Sebelum Anda membeli</h2>
      <p className="mt-1 max-w-2xl text-stone-600">Biaya, cara bayar, dan apa yang terjadi setelah Anda memesan.</p>
      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="card flex flex-col p-6">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-kayu-100 text-kayu-800" aria-hidden>
            <Icon name="truk" className="h-6 w-6" />
          </span>
          <h3 className="mt-4 text-lg font-semibold text-kayu-950">Pengantaran atau ambil sendiri</h3>
          <ul className="mt-3 divide-y divide-kayu-100 text-sm">
            {layanan.map((l) => (
              <li key={l.id_layanan} className="flex items-start justify-between gap-3 py-2.5">
                <span>
                  <span className="font-medium text-kayu-950">{l.nama_layanan}</span>
                  {l.estimasi && <span className="block text-xs text-stone-500">{l.estimasi}</span>}
                </span>
                <span className="shrink-0 font-semibold text-kayu-800">{formatRupiah(l.biaya)}</span>
              </li>
            ))}
            <li className="flex items-start justify-between gap-3 py-2.5">
              <span>
                <span className="font-medium text-kayu-950">Ambil sendiri (pickup)</span>
                {alamat && <span className="block text-xs text-stone-500">{alamat}</span>}
              </span>
              <span className="shrink-0 font-semibold text-green-700">Tanpa biaya</span>
            </li>
          </ul>
          <p className="mt-auto pt-3 text-xs text-stone-500">Pilihan ini muncul lagi di halaman checkout sebelum Anda membayar.</p>
        </div>

        <div className="card flex flex-col p-6">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-kayu-100 text-kayu-800" aria-hidden>
            <Icon name="kartu" className="h-6 w-6" />
          </span>
          <h3 className="mt-4 text-lg font-semibold text-kayu-950">Pembayaran</h3>
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Metode pembayaran">
            {metode.map((m) => (
              <li key={m} className="rounded-full border border-kayu-200 bg-kayu-50 px-3 py-1 text-xs font-semibold text-kayu-900">{m}</li>
            ))}
          </ul>
          <ul className="mt-4 space-y-2 text-sm text-stone-700">
            <li className="flex gap-2"><Icon name="centang" className="mt-0.5 h-4 w-4 shrink-0 text-green-700" /> Harga di katalog adalah harga per unit.</li>
            <li className="flex gap-2"><Icon name="centang" className="mt-0.5 h-4 w-4 shrink-0 text-green-700" /> Total dan biaya pengantaran tampil sebelum Anda membayar.</li>
            <li className="flex gap-2"><Icon name="centang" className="mt-0.5 h-4 w-4 shrink-0 text-green-700" /> Invoice bisa diunduh setelah pembayaran lunas.</li>
            <li className="flex gap-2"><Icon name="centang" className="mt-0.5 h-4 w-4 shrink-0 text-green-700" /> Belum dibayar? Pesanan bisa dibatalkan dari Pesanan saya.</li>
            {/* Sama dengan jsonLdKebijakanRetur() di lib/json-ld.ts (MerchantReturnNotPermitted). */}
            <li className="flex gap-2"><Icon name="perisai" className="mt-0.5 h-4 w-4 shrink-0 text-madu-600" /> Pengembalian barang: barang yang sudah dibayar tidak dapat diretur, jadi pastikan ukuran dan detailnya sebelum membayar.</li>
          </ul>
        </div>

        <div className="card flex flex-col p-6">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-kayu-100 text-kayu-800" aria-hidden>
            <Icon name="paket" className="h-6 w-6" />
          </span>
          <h3 className="mt-4 text-lg font-semibold text-kayu-950">Setelah memesan</h3>
          <ol className="mt-3 space-y-3 text-sm">
            {TAHAP.map((t, i) => (
              <li key={t.label} className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-kayu-900 text-[0.7rem] font-bold text-madu-300" aria-hidden>
                  {i + 1}
                </span>
                <span>
                  <span className="font-semibold text-kayu-950">{t.label}</span>
                  <span className="block text-stone-600">{t.ket}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-auto pt-3 text-xs text-stone-500">
            Status selalu bisa dilihat di <Link href="/pesanan-saya" className="link">Pesanan saya</Link>.
          </p>
        </div>
      </div>
    </section>
  );
}
