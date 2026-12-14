import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { getLayananAktif, getPengaturan, getPerusahaan } from "@/lib/data";
import { formatRupiah } from "@/lib/format";

/*
 * Pertanyaan yang sering ditanyakan pembeli. Jawaban hanya berisi aturan yang memang berjalan
 * di website (checkout, pembayaran, pembatalan, pesanan khusus, ulasan) dan data dari database
 * (layanan pengantaran, alamat, rekening transfer). Tidak memakai schema FAQPage karena Google
 * tidak lagi menampilkan hasil kaya FAQ; isinya tetap terbaca mesin pencari sebagai teks halaman.
 */
export async function TanyaJawab({ id = "tanya-jawab", className = "" }: { id?: string; className?: string }) {
  const [layananMentah, pengaturan, perusahaan] = await Promise.all([getLayananAktif(), getPengaturan(), getPerusahaan()]);
  const layanan = layananMentah.map((l) => ({ ...l, biaya: Number(l.biaya) }));
  const alamat = perusahaan?.alamat ?? pengaturan.alamat;
  const metode = ["QRIS", "Virtual Account", "E-Wallet", ...(pengaturan.info_transfer_manual ? ["transfer bank (unggah bukti transfer)"] : [])];

  const daftar: { t: string; j: React.ReactNode }[] = [
    {
      t: "Apakah harga sudah termasuk ongkos kirim?",
      j: (
        <>
          Belum. Harga di katalog adalah harga per unit. Biaya pengantaran ditambahkan saat checkout sesuai layanan yang Anda pilih
          {layanan.length > 0 && (
            <> ({layanan.map((l) => `${l.nama_layanan}: ${formatRupiah(l.biaya)}`).join("; ")})</>
          )}
          . Bila Anda mengambil sendiri di lokasi kami, tidak ada biaya pengantaran.
        </>
      ),
    },
    {
      t: "Metode pembayaran apa saja yang tersedia?",
      j: <>{metode.join(", ")}. Metode dipilih di halaman pembayaran setelah pesanan dibuat.</>,
    },
    {
      t: "Ukuran yang saya butuhkan tidak ada di katalog. Bisa dipesan?",
      j: (
        <>
          Bisa. Isi <Link href="/tentang-kontak#tanya" className="link">formulir pesanan khusus</Link> dengan ukuran, jumlah, dan
          modelnya. Admin membalas dengan penawaran harga di halaman pesanan khusus Anda; DP dan jadwal pengerjaan dikonfirmasi
          langsung oleh perusahaan. Formulir ini bisa dikirim tanpa akun.
        </>
      ),
    },
    {
      t: "Apakah saya harus punya akun untuk membeli?",
      j: (
        <>
          Ya, untuk checkout Anda perlu <Link href="/daftar" className="link">mendaftar</Link> atau masuk, termasuk lewat akun
          Google. Akun dipakai untuk menyimpan alamat pengantaran dan riwayat pesanan Anda.
        </>
      ),
    },
    {
      t: "Bagaimana saya tahu pesanan sudah sampai mana?",
      j: (
        <>
          Buka <Link href="/pesanan-saya" className="link">Pesanan saya</Link>. Statusnya berurutan: menunggu pembayaran, dibayar,
          disiapkan, dikirim atau siap diambil, lalu selesai. Setiap perubahan dari admin langsung terlihat di sana.
        </>
      ),
    },
    {
      t: "Bisakah pesanan dibatalkan?",
      j: (
        <>
          Bisa, selama pesanan belum dibayar. Tombol batalkan ada di detail pesanan pada halaman Pesanan saya. Pesanan yang sudah
          dibayar atau bukti transfernya sedang diperiksa tidak bisa dibatalkan dari website.
        </>
      ),
    },
    {
      t: "Di mana lokasi pengambilan barang?",
      j: (
        <>
          {alamat || "Alamat tercantum di halaman Tentang kami"}. Barang bisa diambil setelah status pesanan berubah menjadi
          “Siap diambil”. <Link href="/tentang-kontak" className="link">Lihat peta lokasi</Link>
        </>
      ),
    },
    {
      t: "Kapan saya bisa memberi ulasan?",
      j: <>Setelah pesanan berstatus selesai. Ulasan Anda tampil di halaman produk dan membantu pembeli lain memilih.</>,
    },
  ];

  return (
    <section id={id} aria-labelledby={`${id}-judul`} className={`scroll-mt-32 ${className}`}>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)]">
        <div>
          <h2 id={`${id}-judul`} className="font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Pertanyaan yang sering ditanyakan</h2>
          <p className="mt-2 max-w-sm text-stone-600">Belum menemukan jawabannya? Tanyakan langsung lewat formulir, admin akan membalas.</p>
          <Link href="/tentang-kontak#tanya" className="btn-outline mt-5">
            <Icon name="chat" className="h-4 w-4" /> Kirim pertanyaan
          </Link>
        </div>
        <div className="divide-y divide-kayu-100 rounded-2xl border border-kayu-100 bg-white shadow-serat-sm">
          {daftar.map((d) => (
            <details key={d.t} className="group tanya-jawab">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-semibold text-kayu-950 transition-colors hover:bg-kayu-50 [&::-webkit-details-marker]:hidden">
                {d.t}
                <span
                  aria-hidden
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-kayu-100 text-kayu-800 transition-transform duration-300 group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <div className="px-5 pb-5 text-sm leading-relaxed text-stone-700">{d.j}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
