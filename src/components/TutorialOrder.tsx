"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";

type Langkah = {
  ikon: IconName;
  judul: string;
  ringkas: string;
  isi: string;
  /** Yang Anda lakukan di langkah ini, berurutan. */
  lakukan: ReactNode[];
  catatan?: { nada: "info" | "awas"; teks: ReactNode };
  tautan: { href: string; label: string }[];
  gambar: ReactNode;
  /** Gambaran layar bisa diklik dan membuka halaman aslinya. */
  gambarKe: { href: string; nama: string };
};

/** Nama tombol dan menu ditulis sama persis dengan yang tampil di website. */
const Tombol = ({ children }: { children: ReactNode }) => <strong className="font-semibold text-kayu-950">{children}</strong>;

/**
 * Tutorial cara order di beranda. Semua langkah sudah ada di HTML (tetap terbaca Google);
 * yang tidak dipilih disembunyikan. Tautan #langkah-3 dari menu langsung membuka langkah itu.
 * Keyboard: panah atas/bawah/kiri/kanan, Home, End (pola tab WAI-ARIA).
 */
export function TutorialOrder({ layanan, adaTransfer, sudahMasuk = false }: { layanan: string[]; adaTransfer: boolean; sudahMasuk?: boolean }) {
  const [aktif, setAktif] = useState(0);
  const tombol = useRef<(HTMLButtonElement | null)[]>([]);
  const bagian = useRef<HTMLDivElement>(null);

  const langkah: Langkah[] = [
    {
      ikon: "user",
      judul: "Daftar atau masuk",
      ringkas: "Akun untuk keranjang dan alamat",
      isi: "Keranjang, checkout, dan riwayat pesanan tersimpan di akun Anda. Daftar cukup sekali.",
      lakukan: [
        <>Tekan <Tombol>Daftar</Tombol> di kanan atas, atau pilih masuk dengan Google.</>,
        "Isi nama, email, nomor HP, alamat lengkap, dan kode pos.",
        <>Sudah punya akun? Tekan <Tombol>Masuk</Tombol>.</>,
      ],
      catatan: { nada: "info", teks: <>Masuk dengan Google? Lengkapi nomor HP dan alamat di <Tombol>Akun saya</Tombol> sebelum checkout.</> },
      // Pelanggan yang sudah masuk tidak perlu daftar lagi: tombolnya langsung ke Akun saya dan katalog.
      tautan: sudahMasuk
        ? [
            { href: "/akun", label: "Buka Akun saya" },
            { href: "/katalog", label: "Lanjut pilih produk" },
          ]
        : [
            { href: "/daftar", label: "Buat akun" },
            { href: "/masuk", label: "Masuk" },
          ],
      gambar: <GambarDaftar />,
      gambarKe: sudahMasuk ? { href: "/akun", nama: "Akun saya" } : { href: "/daftar", nama: "halaman Daftar" },
    },
    {
      ikon: "cari",
      judul: "Pilih produk",
      ringkas: "Cek ukuran, spesifikasi, harga",
      isi: "Buka menu Produk, lalu pilih kategori seperti kusen, pintu, atau lemari. Di beranda Anda juga bisa mencari per ruangan atau per budget.",
      lakukan: [
        "Tekan nama produk untuk melihat spesifikasinya sekilas, atau buka halaman produk untuk foto dan ulasan.",
        <>Atur jumlah dengan tombol <Tombol>−</Tombol> dan <Tombol>+</Tombol>. Harga yang tertulis adalah harga per unit.</>,
        <>Tekan <Tombol>Tambah ke keranjang</Tombol>, atau <Tombol>Beli sekarang</Tombol> untuk langsung ke checkout.</>,
      ],
      catatan: { nada: "info", teks: <>Ukuran yang Anda butuhkan tidak ada? Kirim lewat <Tombol>Pesan ukuran khusus</Tombol>, admin membalas dengan penawaran harga.</> },
      tautan: [
        { href: "/katalog", label: "Buka katalog" },
        { href: "/tentang-kontak#tanya", label: "Pesan ukuran khusus" },
      ],
      gambar: <GambarProduk />,
      gambarKe: { href: "/katalog", nama: "katalog" },
    },
    {
      ikon: "keranjang",
      judul: "Periksa keranjang",
      ringkas: "Ubah jumlah, lihat subtotal",
      isi: "Ikon keranjang di kanan atas menunjukkan jumlah barang. Di halaman keranjang Anda bisa mengubah atau menghapus produk sebelum membayar.",
      lakukan: [
        "Periksa nama produk, ukuran, dan jumlahnya.",
        "Ubah jumlah atau hapus produk yang tidak jadi dibeli. Subtotal ikut berubah.",
        <>Tekan <Tombol>Lanjut checkout</Tombol>.</>,
      ],
      tautan: [{ href: "/keranjang", label: "Lihat keranjang" }],
      gambar: <GambarKeranjang />,
      gambarKe: { href: "/keranjang", nama: "Keranjang" },
    },
    {
      ikon: "truk",
      judul: "Pilih pengantaran",
      ringkas: "Diantar atau ambil sendiri",
      isi: layanan.length
        ? `Di halaman checkout, pilih Pengantaran atau Pickup di lokasi. Layanan pengantaran yang tersedia: ${layanan.join(", ")}. Biayanya tampil sebelum Anda membayar.`
        : "Di halaman checkout, pilih Pengantaran atau Pickup di lokasi. Biaya pengantaran tampil sebelum Anda membayar.",
      lakukan: [
        <><Tombol>Pengantaran</Tombol>: pilih layanan, lalu periksa nama, nomor HP, dan alamat penerima.</>,
        <><Tombol>Pickup di lokasi</Tombol>: tanpa biaya pengantaran. Barang diambil setelah statusnya Siap diambil.</>,
        <>Periksa ringkasan total, lalu tekan <Tombol>Lanjut pembayaran</Tombol>.</>,
      ],
      catatan: { nada: "awas", teks: "Isi pesanan tidak bisa diubah setelah dibuat. Periksa produk, jumlah, dan alamat sebelum lanjut." },
      tautan: [{ href: "/tentang-kontak#lokasi", label: "Lihat lokasi pickup" }],
      gambar: <GambarCheckout />,
      gambarKe: { href: "/keranjang", nama: "Keranjang, lalu tekan Lanjut checkout" },
    },
    {
      ikon: "qr",
      judul: "Bayar pesanan",
      ringkas: adaTransfer ? "QRIS, VA, E-Wallet, transfer" : "QRIS, Virtual Account, E-Wallet",
      isi: "Pilih metode bayar di halaman pembayaran. Status pesanan berubah menjadi Lunas begitu pembayaran diterima.",
      lakukan: [
        <>Pilih <Tombol>QRIS</Tombol>, <Tombol>Virtual Account</Tombol>, atau <Tombol>E-Wallet</Tombol>{adaTransfer && <>, atau <Tombol>Transfer manual</Tombol></>}.</>,
        <>Tekan <Tombol>Lanjut ke instruksi pembayaran</Tombol>, lalu bayar dari aplikasi bank atau dompet digital Anda.</>,
        adaTransfer
          ? "Untuk transfer manual, kirim sesuai total tagihan lalu unggah foto bukti transfer. Admin memeriksanya."
          : "Tagihan berlaku 1 hari. Lewat dari itu, buat tagihan baru dari halaman yang sama.",
      ],
      catatan: { nada: "info", teks: "Berubah pikiran? Pesanan bisa dibatalkan selama belum dibayar." },
      tautan: [{ href: "/pesanan-saya", label: "Buka Pesanan saya" }],
      gambar: <GambarBayar adaTransfer={adaTransfer} />,
      gambarKe: { href: "/pesanan-saya", nama: "Pesanan saya" },
    },
    {
      ikon: "paket",
      judul: "Pantau dan terima",
      ringkas: "Status, invoice, ulasan",
      isi: "Menu Pesanan saya menampilkan posisi pesanan Anda, dari dibayar sampai selesai.",
      lakukan: [
        "Diantar: Dibayar, Disiapkan, Dikirim, Diterima, lalu Selesai. Pickup: Dibayar, Disiapkan, Siap diambil, Diambil, lalu Selesai.",
        <>Invoice bisa dibuka lewat <Tombol>Lihat invoice</Tombol> setelah pembayaran lunas.</>,
        <>Barang sudah sampai dan sudah Anda periksa? Tekan <Tombol>Pesanan sudah diterima</Tombol>, lalu beri ulasan.</>,
      ],
      tautan: [
        { href: "/pesanan-saya", label: "Buka Pesanan saya" },
        { href: "/ulasan", label: "Baca ulasan pembeli" },
      ],
      gambar: <GambarStatus />,
      gambarKe: { href: "/pesanan-saya", nama: "Pesanan saya" },
    },
  ];
  const n = langkah.length;

  // #langkah-4 (dari menu atau tautan lain) langsung membuka langkah ke-4.
  // Tautan di halaman yang sama (mis. dari menu) tidak memicu hashchange, jadi klik tautannya ikut dibaca.
  useEffect(() => {
    const buka = (hash: string) => {
      const m = /#langkah-(\d+)$/.exec(hash);
      if (!m) return;
      const i = Number(m[1]) - 1;
      if (i < 0 || i >= n) return;
      setAktif(i);
      // Ditunda sedikit: browser atau Next.js lebih dulu menggulir ke tombol langkahnya, lalu kita rapikan ke awal tutorial.
      window.setTimeout(() => bagian.current?.scrollIntoView({ block: "start" }), 80);
    };
    const dariAlamat = () => buka(window.location.hash);
    const dariKlik = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href*='#langkah-']");
      const href = a?.getAttribute("href");
      if (href && (href.startsWith("#") || href.startsWith("/#"))) buka(href);
    };
    dariAlamat();
    window.addEventListener("hashchange", dariAlamat);
    document.addEventListener("click", dariKlik);
    return () => {
      window.removeEventListener("hashchange", dariAlamat);
      document.removeEventListener("click", dariKlik);
    };
  }, [n]);

  // Pindah langkah. Fokus tidak boleh menggeser halaman sendiri; yang digeser hanya deret tombol langkah
  // (di HP deretnya mendatar). Dari tombol Berikutnya/Sebelumnya/titik, awal tutorial dijaga tetap terlihat
  // di bawah menu atas agar judul langkah baru tidak tertutup.
  const pindah = (i: number, fokus = true, jagaAwal = false) => {
    setAktif(i);
    const el = tombol.current[i];
    if (fokus) el?.focus({ preventScroll: true });
    const deret = el?.parentElement;
    if (el && deret && deret.scrollWidth > deret.clientWidth) {
      const kiri = el.offsetLeft - deret.offsetLeft;
      if (kiri < deret.scrollLeft || kiri + el.offsetWidth > deret.scrollLeft + deret.clientWidth) deret.scrollTo({ left: kiri - 4, behavior: "smooth" });
    }
    if (jagaAwal) {
      requestAnimationFrame(() => {
        const atas = bagian.current?.getBoundingClientRect().top ?? 0;
        const batas = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 88;
        if (atas < batas) bagian.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      });
    }
  };
  const tekan = (e: KeyboardEvent, i: number) => {
    const maju = e.key === "ArrowDown" || e.key === "ArrowRight";
    const mundur = e.key === "ArrowUp" || e.key === "ArrowLeft";
    const ke = maju ? (i + 1) % n : mundur ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (ke < 0) return;
    e.preventDefault();
    pindah(ke);
  };

  return (
    <div ref={bagian} className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] lg:gap-6">
      <div role="tablist" aria-label="Langkah cara order" aria-orientation="vertical" className="baris-tab -mx-1 flex gap-2 overflow-x-auto px-1 pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
        {langkah.map((l, i) => (
          <button
            key={l.judul}
            ref={(el) => {
              tombol.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`langkah-${i + 1}`}
            aria-selected={i === aktif}
            aria-controls={`langkah-${i + 1}-isi`}
            tabIndex={i === aktif ? 0 : -1}
            onClick={() => pindah(i, false)}
            onKeyDown={(e) => tekan(e, i)}
            className="tab-langkah group"
          >
            <span className="tab-langkah-nomor" aria-hidden>{i + 1}</span>
            <span className="min-w-0">
              <span className="block font-semibold">{l.judul}</span>
              <span className="block text-xs leading-snug lg:truncate">{l.ringkas}</span>
            </span>
          </button>
        ))}
      </div>

      {langkah.map((l, i) => (
        <div
          key={l.judul}
          role="tabpanel"
          id={`langkah-${i + 1}-isi`}
          aria-labelledby={`langkah-${i + 1}`}
          hidden={i !== aktif}
          className="panel-ruang overflow-hidden rounded-[1.5rem] border border-kayu-100 bg-white shadow-serat-sm"
        >
          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]">
            <div className="p-5 sm:p-7">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-kayu-900 text-madu-300 ring-4 ring-madu-100">
                  <Icon name={l.ikon} className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-madu-700 tabular-nums">Langkah {i + 1} dari {n}</p>
                  <h3 className="font-display text-2xl font-semibold leading-tight text-kayu-950">{l.judul}</h3>
                </div>
              </div>
              <p className="mt-4 leading-relaxed text-stone-600">{l.isi}</p>
              <ol className="mt-4 space-y-2.5">
                {l.lakukan.map((teks, j) => (
                  <li key={j} className="flex gap-3 text-sm leading-relaxed text-stone-700">
                    <Icon name="centang" className="mt-0.5 h-4 w-4 shrink-0 text-madu-600" aria-hidden />
                    <span>{teks}</span>
                  </li>
                ))}
              </ol>
              {l.catatan && (
                <p
                  className={`mt-5 flex gap-2.5 rounded-xl px-3.5 py-3 text-sm leading-relaxed ${
                    l.catatan.nada === "awas" ? "bg-amber-50 text-amber-900 ring-1 ring-amber-200" : "bg-kayu-50 text-kayu-900 ring-1 ring-kayu-100"
                  }`}
                >
                  <Icon name={l.catatan.nada === "awas" ? "perisai" : "chat"} className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span>{l.catatan.teks}</span>
                </p>
              )}
              <div className="mt-6 flex flex-wrap items-center gap-2">
                {l.tautan.map((t, j) => (
                  <Link key={t.href + t.label} href={t.href} className={j === 0 ? "btn-dark btn-sm" : "btn-outline btn-sm"}>
                    {t.label}
                  </Link>
                ))}
              </div>
              <div className="mt-6 flex items-center justify-between gap-3 border-t border-kayu-100 pt-4 text-sm">
                <button type="button" onClick={() => pindah(i - 1, true, true)} disabled={i === 0} className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap font-semibold text-kayu-800 transition-colors hover:text-madu-700 disabled:invisible">
                  <Icon name="panah" className="h-4 w-4 rotate-180" aria-hidden /> Sebelumnya
                </button>
                {/* Titik penanda langkah bisa diklik; area ketuknya 24 px walau titiknya kecil. */}
                <span className="hidden items-center min-[400px]:flex">
                  {langkah.map((lj, j) => (
                    <button
                      key={j}
                      type="button"
                      onClick={() => pindah(j, true, true)}
                      aria-label={`Langkah ${j + 1}: ${lj.judul}`}
                      aria-current={j === i ? "step" : undefined}
                      tabIndex={-1}
                      className="group/titik grid h-6 min-w-6 place-items-center"
                    >
                      <span className={`block h-1.5 rounded-full transition-[width,background-color] duration-300 ${j === i ? "w-5 bg-madu-500" : "w-1.5 bg-kayu-200 group-hover/titik:bg-kayu-400"}`} />
                    </button>
                  ))}
                </span>
                {i < n - 1 ? (
                  <button type="button" onClick={() => pindah(i + 1, true, true)} className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap font-semibold text-kayu-800 transition-colors hover:text-madu-700">
                    Berikutnya <Icon name="panah" className="h-4 w-4" aria-hidden />
                  </button>
                ) : (
                  <Link href="/katalog" className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap font-semibold text-madu-700 hover:text-madu-800">
                    Mulai belanja <Icon name="panah" className="h-4 w-4" aria-hidden />
                  </Link>
                )}
              </div>
            </div>
            {/* Gambaran layar bisa diklik dan membuka halaman aslinya. Tombol yang sama sudah ada di kiri,
                jadi tautan ini dilewati pembaca layar dan tombol Tab. */}
            <Link
              href={l.gambarKe.href}
              aria-hidden
              tabIndex={-1}
              className="tutorial-gambar group/gambar flex flex-col items-center justify-center gap-3 border-t border-kayu-100 p-6 md:border-l md:border-t-0"
            >
              <span className="w-full max-w-[16rem] transition-transform duration-200 group-hover/gambar:-translate-y-0.5">{l.gambar}</span>
              <span className="inline-flex items-center gap-1 text-xs text-stone-500 transition-colors group-hover/gambar:text-kayu-900">
                Contoh layar. Klik untuk membuka {l.gambarKe.nama}
                <Icon name="panah" className="h-3.5 w-3.5 shrink-0" aria-hidden />
              </span>
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Gambaran layar per langkah (hiasan, disembunyikan dari pembaca layar) ---------- */

const Bingkai = ({ children, judul }: { children: ReactNode; judul: string }) => (
  <div className="w-full max-w-[16rem] rounded-2xl bg-white p-3 shadow-serat ring-1 ring-kayu-100">
    <div className="mb-2.5 flex items-center gap-1.5 border-b border-kayu-100 pb-2">
      <span className="h-2 w-2 rounded-full bg-kayu-200" />
      <span className="h-2 w-2 rounded-full bg-kayu-200" />
      <span className="ml-1 truncate text-[11px] font-semibold text-stone-500">{judul}</span>
    </div>
    {children}
  </div>
);
const Isian = ({ label, lebar = "w-full" }: { label: string; lebar?: string }) => (
  <div className={lebar}>
    <p className="text-[11px] font-semibold text-kayu-900">{label}</p>
    <div className="mt-1 h-6 rounded-lg border border-kayu-200 bg-kayu-50/40" />
  </div>
);
const Sorot = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`tutorial-sorot rounded-full px-3 py-1.5 text-center text-[11px] font-semibold ${className}`}>{children}</div>
);

function GambarDaftar() {
  return (
    <Bingkai judul="Daftar">
      <div className="space-y-2">
        <Isian label="Nama" />
        <Isian label="Email" />
        <div className="flex gap-2">
          <Isian label="Nomor HP" lebar="w-3/5" />
          <Isian label="Kode pos" lebar="w-2/5" />
        </div>
        <Isian label="Alamat" />
        <Sorot className="bg-madu-500 text-kayu-950">Daftar</Sorot>
      </div>
    </Bingkai>
  );
}

function GambarProduk() {
  return (
    <Bingkai judul="Halaman produk">
      <div className="aspect-[4/3] rounded-xl bg-gradient-to-br from-kayu-200 via-kayu-300 to-kayu-500" />
      <p className="mt-2 font-display text-sm font-semibold text-kayu-950">Pintu jati panel</p>
      <p className="penggaris mt-1 text-[10px]">Ukuran 90 × 210 cm</p>
      <div className="mt-2 flex items-center gap-2">
        <div className="flex items-center rounded-full border border-kayu-200 text-[11px] font-semibold text-kayu-900">
          <span className="px-2">−</span>
          <span className="border-x border-kayu-200 px-2 tabular-nums">1</span>
          <span className="px-2">+</span>
        </div>
        <span className="text-[11px] text-stone-500">per unit</span>
      </div>
      <Sorot className="mt-2.5 bg-kayu-900 text-white">Tambah ke keranjang</Sorot>
    </Bingkai>
  );
}

function GambarKeranjang() {
  return (
    <Bingkai judul="Keranjang">
      {["Kusen jati", "Pintu jati panel"].map((nama, i) => (
        <div key={nama} className="flex items-center gap-2 border-b border-kayu-100 py-2 first:pt-0">
          <span className={`h-9 w-9 shrink-0 rounded-lg ${i ? "bg-kayu-400" : "bg-kayu-300"}`} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-semibold text-kayu-950">{nama}</p>
            <div className="mt-1 h-1.5 w-12 rounded-full bg-kayu-100" />
          </div>
          <span className="rounded-full border border-kayu-200 px-1.5 text-[10px] tabular-nums text-kayu-900">× {i + 1}</span>
        </div>
      ))}
      <div className="mt-2 flex items-center justify-between text-[11px]">
        <span className="text-stone-500">Subtotal</span>
        <span className="h-2 w-14 rounded-full bg-kayu-300" />
      </div>
      <Sorot className="mt-2.5 bg-madu-500 text-kayu-950">Lanjut checkout</Sorot>
    </Bingkai>
  );
}

function GambarCheckout() {
  return (
    <Bingkai judul="Checkout">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border-2 border-kayu-900 bg-kayu-50 p-2">
          <p className="text-[11px] font-semibold text-kayu-950">Pengantaran</p>
          <p className="text-[10px] leading-tight text-stone-500">Diantar ke alamat Anda</p>
        </div>
        <div className="rounded-xl border border-kayu-200 p-2">
          <p className="text-[11px] font-semibold text-kayu-950">Pickup di lokasi</p>
          <p className="text-[10px] leading-tight text-stone-500">Ambil sendiri</p>
        </div>
      </div>
      <div className="mt-2.5 space-y-2">
        <Isian label="Nama penerima" />
        <Isian label="Alamat" />
      </div>
      <Sorot className="mt-2.5 bg-madu-500 text-kayu-950">Lanjut pembayaran</Sorot>
    </Bingkai>
  );
}

function GambarBayar({ adaTransfer }: { adaTransfer: boolean }) {
  const metode = ["QRIS", "Virtual Account", "E-Wallet", ...(adaTransfer ? ["Transfer manual"] : [])];
  return (
    <Bingkai judul="Pembayaran">
      <div className="space-y-1.5">
        {metode.map((m, i) => (
          <div key={m} className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-[11px] font-semibold ${i === 0 ? "border-2 border-kayu-900 bg-kayu-50 text-kayu-950" : "border border-kayu-200 text-kayu-900"}`}>
            <span className={`grid h-3.5 w-3.5 place-items-center rounded-full border ${i === 0 ? "border-kayu-900" : "border-kayu-300"}`}>
              {i === 0 && <span className="h-1.5 w-1.5 rounded-full bg-kayu-900" />}
            </span>
            {m}
          </div>
        ))}
      </div>
      <Sorot className="mt-2.5 bg-kayu-900 text-white">Lanjut ke instruksi pembayaran</Sorot>
    </Bingkai>
  );
}

function GambarStatus() {
  const tahap = ["Dibayar", "Disiapkan", "Dikirim", "Diterima", "Selesai"];
  return (
    <Bingkai judul="Pesanan saya">
      <ol>
        {tahap.map((t, i) => (
          <li key={t} className="relative flex items-center gap-2.5 pb-2.5 last:pb-0">
            {i < tahap.length - 1 && <span className={`absolute left-[7px] top-4 h-[calc(100%-0.5rem)] w-0.5 ${i < 2 ? "bg-madu-400" : "bg-kayu-200"}`} />}
            <span className={`relative grid h-4 w-4 shrink-0 place-items-center rounded-full ${i < 3 ? "bg-madu-500" : "border border-kayu-300 bg-white"}`}>
              {i < 3 && <span className="h-1.5 w-1.5 rounded-full bg-kayu-950" />}
            </span>
            <span className={`text-[11px] ${i < 3 ? "font-semibold text-kayu-950" : "text-stone-500"}`}>{t}</span>
          </li>
        ))}
      </ol>
      <Sorot className="mt-2.5 bg-madu-500 text-kayu-950">Pesanan sudah diterima</Sorot>
    </Bingkai>
  );
}
