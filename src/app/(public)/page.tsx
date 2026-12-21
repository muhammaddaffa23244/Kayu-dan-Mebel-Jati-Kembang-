import type React from "react";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { LihatCepat } from "@/components/LihatCepat";
import { LingkarTahun } from "@/components/LingkarTahun";
import { ProductCard, ProductImage, keDataLihatCepat } from "@/components/ProductCard";
import { Stars } from "@/components/ui/Ui";
import { Icon, type IconName } from "@/components/ui/Icon";
import { cariProduk, getEtalaseKategori, getLayananAktif, getPengaturan, getPerusahaan, type Produk } from "@/lib/data";
import { query, queryOne } from "@/lib/db";
import { formatRupiah, namaSingkat, rentangHarga, truncate } from "@/lib/format";
import { jsonLdToko } from "@/lib/json-ld";
import { PERJALANAN, TAHUN_MULAI, lamaUsaha } from "@/lib/sejarah";
import { TanyaJawab } from "@/components/TanyaJawab";
import { TabBelanja } from "@/components/TabBelanja";
import { HeroTumpuk } from "@/components/HeroTumpuk";
import { buildMetadata, getSeoByUrl } from "@/lib/seo";

/*
 * Wireframe P01 (Gambar 3.24) — halaman utama.
 * Seluruh angka (jumlah model, kategori, rentang harga, ulasan) dihitung langsung dari database,
 * sehingga ikut berubah ketika admin memasukkan data katalog asli. Tidak ada klaim yang tidak berdasar data.
 * Gaya ruang pamer: latar putih lega, foto besar, satu panel gelap (cerita sejak 2004).
 * Urutan section: hero (satu foto besar + label harga gantung) → kategori → model pilihan (blok asimetris,
 * termasuk ajakan pesanan khusus) → produk terbaru → cerita sejak 2004 → cara belanja → ulasan → tanya jawab → lokasi.
 * Tidak ada animasi saat menggulir; hanya hero yang bergerak sekali ketika halaman dibuka.
 */

/*
 * Foto hero (urutan pertama) dan tiga model pilihan, dipilih dari katalog asli (katalog Canva UD Jati Kembang).
 * Syaratnya: foto sumber minimal ~640 px dan tidak terlalu terkompres, agar tetap tajam (tidak pecah) pada ukuran
 * tampilnya, serta belum dipakai di bagian kategori agar beranda tidak mengulang foto. Foto tegak sempit
 * (mis. lemari/pintu 667 px) sengaja tidak dipakai di sini karena harus dipotong mendatar lalu diperbesar.
 * Bila salah satunya dihapus/tanpa foto, posisinya diisi otomatis oleh foto pertama dari kategori lain.
 */
const FOTO_HERO = ["jendela-jati-model-06", "dipan-jati-model-02", "meja-jati-model-02", "kursi-jati-model-06"];

/*
 * Tumpukan foto di hero: enam model yang dipilih pemilik dari katalog Canva, satu per kategori.
 * Versi tajamnya (960 px, sudah dipertajam) disimpan di public/hero/<slug>.webp dan hanya dipakai selama
 * produk itu masih memakai foto aslinya. Kalau admin mengganti foto atau menghapus produk, foto database yang dipakai.
 */
const HERO_DEK = [
  "jendela-jati-model-06",
  "lemari-jati-model-06",
  "meja-jati-model-05",
  "dipan-jati-model-03",
  "kursi-jati-model-02",
  "rak-jati-model-01",
];

/*
 * Belanja per ruangan: pembeli mebel biasanya berpikir "butuh untuk kamar", bukan "butuh kategori dipan".
 * Setiap ruangan memetakan slug kategori yang ada di database; ruangan tanpa produk otomatis tidak tampil.
 */
const RUANGAN = [
  { id: "ruang-tamu", label: "Ruang tamu & makan", kategori: ["kursi", "meja", "rak"] },
  { id: "kamar-tidur", label: "Kamar tidur", kategori: ["dipan", "lemari"] },
  { id: "rumah", label: "Pintu & jendela rumah", kategori: ["kusen", "pintu", "jendela"] },
];

/* Rentang budget (harga per unit). Batasnya juga dipakai untuk tautan katalog bertapis harga. */
const BUDGET = [
  { id: "hemat", label: "Di bawah Rp500 rb", min: 0, max: 499_999 },
  { id: "sedang", label: "Rp500 rb – Rp2 jt", min: 500_000, max: 2_000_000 },
  { id: "atas", label: "Di atas Rp2 jt", min: 2_000_001, max: Infinity },
];

/** Ambil produk bergantian per kategori agar satu tab tidak penuh oleh satu jenis barang saja. */
function selangSeling(daftar: Produk[], batas: number): Produk[] {
  const perKategori = new Map<number, Produk[]>();
  for (const p of daftar) perKategori.set(p.id_kategori, [...(perKategori.get(p.id_kategori) ?? []), p]);
  const antrean = [...perKategori.values()];
  const hasil: Produk[] = [];
  for (let i = 0; hasil.length < batas && antrean.some((a) => a.length > i); i++) {
    for (const a of antrean) if (a[i] && hasil.length < batas) hasil.push(a[i]);
  }
  return hasil;
}

function GridProduk({ daftar }: { daftar: Produk[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
      {daftar.map((p) => (
        <div key={p.id_produk} className="flex">
          <ProductCard produk={p} />
        </div>
      ))}
    </div>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const [seo, pengaturan, perusahaan] = await Promise.all([getSeoByUrl("/"), getPengaturan(), getPerusahaan()]);
  return buildMetadata({
    path: "/",
    title: seo?.title ?? `${pengaturan.nama_website} | Kusen, Pintu, Jendela & Mebel Jati Madiun`,
    description:
      seo?.meta_description ??
      truncate(perusahaan?.profil ?? "Kusen, pintu, jendela, dan mebel kayu jati dari Kota Madiun.", 160),
    keyword: seo?.keyword,
  });
}

type BarisHarga = { nama_kategori: string; slug: string; jumlah: number; termurah: number | null; termahal: number | null };

/** Papan harga gelap: dipakai di hero bila katalog belum punya foto produk sama sekali. */
function PapanHarga({ baris, judul }: { baris: BarisHarga[]; judul: string }) {
  return (
    <div className="hero-cahaya rounded-[1.75rem] bg-kayu-950 p-2 shadow-serat-lg ring-1 ring-black/40">
      <div className="rounded-[1.35rem] border border-madu-500/30 px-5 py-5 shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] sm:px-7">
        <div className="flex items-baseline justify-between gap-4 border-b border-madu-500/40 pb-3">
          <h2 className="font-display text-2xl font-semibold text-madu-300">{judul}</h2>
          <p className="text-xs text-kayu-300">harga per unit</p>
        </div>
        <ul className="mt-1">
          {baris.map((b) => (
            <li key={b.slug}>
              <Link
                href={`/kategori/${b.slug}`}
                className="group flex items-baseline gap-3 rounded-lg px-2 py-2.5 text-kayu-50 transition duration-300 ease-lentur hover:translate-x-1 hover:bg-white/[0.04] focus-visible:outline-offset-2 -mx-2"
              >
                <span className="whitespace-nowrap font-display text-lg transition-colors group-hover:text-madu-300">
                  {b.nama_kategori}
                </span>
                <span className="hidden whitespace-nowrap text-xs text-kayu-400 sm:inline">{b.jumlah} model</span>
                <span aria-hidden className="min-w-4 flex-1 translate-y-[-4px] border-b border-dotted border-kayu-600 transition-colors duration-300 group-hover:border-madu-500" />
                <span className="whitespace-nowrap text-right tabular-nums text-madu-300">
                  {b.termurah !== null && b.termahal !== null ? rentangHarga(b.termurah, b.termahal) : "segera hadir"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/**
 * Gambar kerja kusen pintu dengan garis ukur (lebar × tinggi), seperti sketsa tukang sebelum memotong kayu.
 * Hiasan dari kode (bukan foto), jadi ringan dan tidak mengklaim produk tertentu.
 */
function GambarUkur() {
  return (
    <svg viewBox="0 0 200 270" className="mx-auto hidden h-60 w-auto text-kayu-900 sm:block" aria-hidden fill="none" overflow="visible" stroke="currentColor">
      {/* garis ukur lebar */}
      <path d="M30 14h110M30 8v12M140 8v12" strokeWidth="1.5" opacity="0.7" />
      <text x="85" y="4" textAnchor="middle" fontSize="14" fill="currentColor" stroke="none" opacity="0.9">90 cm</text>
      {/* garis ukur tinggi */}
      <path d="M162 30v222M156 30h12M156 252h12" strokeWidth="1.5" opacity="0.7" />
      <text x="178" y="145" fontSize="14" fill="currentColor" stroke="none" opacity="0.9" transform="rotate(90 178 145)" textAnchor="middle">210 cm</text>
      {/* kusen */}
      <path d="M30 252V30h110v222" strokeWidth="9" strokeLinejoin="round" className="text-kayu-800" />
      {/* daun pintu dan panel */}
      <rect x="42" y="42" width="86" height="210" strokeWidth="2" opacity="0.8" />
      <rect x="52" y="54" width="66" height="70" rx="2" strokeWidth="1.5" opacity="0.55" />
      <rect x="52" y="138" width="66" height="100" rx="2" strokeWidth="1.5" opacity="0.55" />
      <path d="M118 150v14" strokeWidth="3" strokeLinecap="round" />
      {/* lantai */}
      <path d="M14 252h140" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.6" />
    </svg>
  );
}

/**
 * Satu blok "Model pilihan". Blok lebar: teks di kiri, foto di kanan. Klik nama membuka pop-up detail produk;
 * tautan diregangkan menutupi seluruh blok.
 */
function BlokPilihan({ produk, lebar }: { produk: Produk; lebar: boolean }) {
  return (
    <article
      className={`group relative isolate overflow-hidden rounded-[1.75rem] bg-stone-100 ${
        lebar ? "grid sm:col-span-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]" : "flex flex-col"
      }`}
    >
      <div className={lebar ? "sm:order-last" : "relative min-h-60 flex-1 overflow-hidden [&>*]:absolute [&>*]:inset-0"}>
        <ProductImage produk={produk} className="foto-halus h-full w-full object-cover group-hover:scale-[1.03]" width={800} height={lebar ? 640 : 600} quality={90} sizes={lebar ? "(min-width: 1024px) 37vw, (min-width: 640px) 55vw, 100vw" : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"} />
      </div>
      <div className={`flex flex-col p-6 sm:p-7 ${lebar ? "lg:p-10" : ""}`}>
        <p className="text-sm text-stone-600">{produk.nama_kategori}</p>
        <h3 className={`mt-1 font-display font-semibold leading-tight text-kayu-950 ${lebar ? "text-3xl sm:text-4xl" : "text-2xl"}`}>
          <LihatCepat className="after:absolute after:inset-0 after:z-10 group-hover:text-kayu-700" produk={keDataLihatCepat(produk)}>
            {produk.nama_produk}
          </LihatCepat>
        </h3>
        <p className="mt-1 text-sm text-stone-500">Ukuran {produk.ukuran}</p>
        {lebar && produk.deskripsi && <p className="mt-4 max-w-sm text-sm leading-relaxed text-stone-600">{truncate(produk.deskripsi, 150)}</p>}
        <p className={`mt-auto pt-5 font-semibold tabular-nums text-kayu-900 ${lebar ? "text-xl" : "text-lg"}`}>{formatRupiah(produk.harga)}</p>
      </div>
    </article>
  );
}

export default async function BerandaPage() {
  const [seo, { items: produk, total }, perusahaan, layanan, etalase, { berfoto, termurah, semua }, ringkasUlasan, ulasan, pengaturan] = await Promise.all([
    getSeoByUrl("/"),
    cariProduk({ urut: "terbaru", limit: 8 }),
    getPerusahaan(),
    getLayananAktif(),
    getEtalaseKategori(),
    // Foto hero: pilihan FOTO_HERO dulu, sisanya satu foto per kategori lain agar tetap beragam.
    // Sekaligus mencari produk termurah untuk angka "harga mulai".
    cariProduk({ urut: "terbaru", limit: 200 }).then((r) => {
      const pilihan = FOTO_HERO.map((slug) => r.items.find((p) => p.slug === slug && p.gambar)).filter((p) => p !== undefined);
      const kategoriTerpakai = new Set(pilihan.map((p) => p.id_kategori));
      for (const p of [...r.items].reverse()) {
        if (pilihan.length >= 4) break;
        if (p.gambar && !kategoriTerpakai.has(p.id_kategori)) {
          pilihan.push(p);
          kategoriTerpakai.add(p.id_kategori);
        }
      }
      const termurah = r.items.reduce<(typeof r.items)[number] | null>((m, p) => (m === null || Number(p.harga) < Number(m.harga) ? p : m), null);
      return { berfoto: pilihan.slice(0, 4), termurah, semua: r.items };
    }),
    queryOne<{ rata: number | null; jumlah: number }>("SELECT AVG(rating) AS rata, COUNT(*) AS jumlah FROM ulasan"),
    query<{ id_ulasan: number; rating: number; komentar: string; nama: string; nama_produk: string; slug: string }>(
      `SELECT u.id_ulasan, u.rating, u.komentar, us.nama, p.nama_produk, p.slug
       FROM ulasan u JOIN "user" us ON us.id_user = u.id_user JOIN produk p ON p.id_produk = u.id_produk
       ORDER BY u.tanggal_ulasan DESC LIMIT 3`,
    ),
    getPengaturan(),
  ]);

  const nama = perusahaan?.nama_perusahaan ?? "Jati Kembang";
  const barisHarga: BarisHarga[] = etalase;
  const lama = lamaUsaha();
  const tahunIni = new Date().getFullYear();
  const namaKategori = barisHarga.map((b) => b.nama_kategori.toLowerCase());
  const daftarKategori =
    namaKategori.length > 1 ? `${namaKategori.slice(0, -1).join(", ")}, dan ${namaKategori.at(-1)}` : (namaKategori[0] ?? "mebel");
  const jumlahUlasan = Number(ringkasUlasan?.jumlah ?? 0);
  const rataUlasan = ringkasUlasan?.rata ? Number(ringkasUlasan.rata) : 0;
  const adaFoto = berfoto.length > 0;
  const tabRuangan = [
    { id: "terbaru", label: "Terbaru", keterangan: "Model yang baru masuk", daftar: produk },
    ...RUANGAN.map((r) => {
      const isi = semua.filter((p) => r.kategori.includes(p.slug_kategori));
      const nama = r.kategori.map((k) => isi.find((p) => p.slug_kategori === k)?.nama_kategori).filter(Boolean);
      return { id: r.id, label: r.label, keterangan: nama.join(", "), daftar: selangSeling(isi, 8) };
    }),
  ].filter((t) => t.daftar.length > 0);
  const tabBudget = BUDGET.map((b) => {
    const isi = semua.filter((p) => Number(p.harga) >= b.min && Number(p.harga) <= b.max).sort((a, c) => Number(a.harga) - Number(c.harga));
    const qs = new URLSearchParams({ urut: "harga-naik" });
    if (b.min > 0) qs.set("min", String(b.min));
    if (Number.isFinite(b.max)) qs.set("max", String(b.max));
    return { ...b, jumlah: isi.length, daftar: selangSeling(isi, 4), href: `/katalog?${qs}` };
  }).filter((b) => b.jumlah > 0);
  const [fotoHero, ...pilihan] = berfoto;
  // Tumpukan hero: model pilihan HERO_DEK lebih dulu; bila ada yang hilang, dilengkapi satu model berfoto per kategori lain sampai jumlahnya sama.
  const dek: Produk[] = HERO_DEK.map((slug) => semua.find((p) => p.slug === slug && p.gambar)).filter((p) => p !== undefined);
  if (dek.length === 0 && fotoHero) dek.push(fotoHero);
  for (const p of semua) {
    if (dek.length >= HERO_DEK.length) break;
    if (p.gambar && !dek.some((d) => d.id_kategori === p.id_kategori)) dek.push(p);
  }

  const langkah = [
    { ikon: "cari" as IconName, href: "/katalog", aksi: "Buka katalog", judul: "Pilih model", isi: "Buka katalog per kategori, cek ukuran, spesifikasi, dan harga tiap produk." },
    { ikon: "keranjang" as IconName, href: "/keranjang", aksi: "Lihat keranjang", judul: "Masukkan keranjang", isi: "Atur jumlah, lalu lanjut ke checkout. Data alamat cukup diisi sekali di akun Anda." },
    {
      ikon: "truk" as IconName,
      href: "/tentang-kontak#lokasi",
      aksi: "Lihat lokasi kami",
      judul: "Diantar atau ambil sendiri",
      isi: layanan.length
        ? `Diantar lewat ${layanan.map((l) => l.nama_layanan).join(" atau ")}, biayanya tampil saat checkout. Bisa juga ambil sendiri di lokasi kami tanpa biaya kirim.`
        : "Pilih diantar ke alamat Anda, atau ambil sendiri di lokasi kami tanpa biaya kirim.",
    },
    { ikon: "qr" as IconName, href: "/pesanan-saya", aksi: "Buka Pesanan saya", judul: "Bayar dan pantau", isi: "Bayar lewat QRIS, Virtual Account, atau E-Wallet. Status pesanan dan invoice ada di Pesanan saya." },
  ];

  return (
    <>
      {perusahaan && <JsonLd data={jsonLdToko(perusahaan, pengaturan)} />}
      <div className="-mb-16 bg-white pb-16">
        {/* 1. Hero: latar cokelat bergradasi, satu foto besar dengan label harga gantung, teks di sisi kiri */}
        <section className="hero-gradasi overflow-x-clip text-kayu-50">
        <div className="container-page grid grid-cols-1 items-center gap-8 pb-20 pt-6 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-16 lg:pb-28 lg:pt-14">
          <div>
            <p className="muncul text-sm font-semibold text-madu-300">
              {nama}, Kota Madiun, sejak {TAHUN_MULAI}
            </p>
            <h1
              className="muncul-geser mt-3 text-balance font-display text-[2.4rem] font-bold leading-[1.05] text-white sm:text-[3.4rem] lg:text-[3.9rem]"
              style={{ "--urut": 1 } as React.CSSProperties}
            >
              {seo?.heading ?? "Dari kusen sampai lemari, semua dari kayu jati."}
            </h1>
            <p className="muncul mt-5 max-w-md text-lg font-normal leading-relaxed text-kayu-200" style={{ "--urut": 2 } as React.CSSProperties}>
              Kami membuat {daftarKategori}. Beli model yang ada di katalog, atau pesan dengan ukuran rumah Anda sendiri.
            </p>
            <div className="muncul mt-8 flex flex-wrap gap-3" style={{ "--urut": 3 } as React.CSSProperties}>
              <Link href="/katalog" className="btn-accent btn-lg">Lihat katalog</Link>
              <Link href="/tentang-kontak#tanya" className="btn-light btn-lg">Pesan ukuran khusus</Link>
            </div>
            {total > 0 && (
              <p className="muncul mt-8 border-t border-white/10 pt-5 text-sm font-normal leading-relaxed text-kayu-300 tabular-nums" style={{ "--urut": 4 } as React.CSSProperties}>
                {total} model dalam {barisHarga.length} kategori
                {termurah && <>, harga mulai {formatRupiah(termurah.harga)} per unit</>}
                {jumlahUlasan > 0 && <>. Nilai pembeli {rataUlasan.toFixed(1).replace(".", ",")} dari {jumlahUlasan} ulasan</>}.
              </p>
            )}
          </div>

          {fotoHero ? (
            <div className="muncul-geser mx-auto w-full max-w-[30rem]">
              <HeroTumpuk
                produk={dek.map(keDataLihatCepat)}
                foto={dek.map((p, i) =>
                  HERO_DEK.includes(p.slug) && p.gambar === `${p.slug}.jpg` ? (
                    <Image
                      key={p.id_produk}
                      src={`/hero/${p.slug}.webp`}
                      alt={p.alt_gambar || p.nama_produk}
                      width={960}
                      height={960}
                      quality={90}
                      sizes="(min-width: 512px) 480px, 90vw"
                      // Semua kartu dimuat langsung: kartu belakang terlihat mengintip, jangan sampai kosong abu-abu.
                      loading="eager"
                      fetchPriority={i === 0 ? "high" : undefined}
                      className="h-full w-full bg-stone-100 object-cover"
                    />
                  ) : (
                    <ProductImage
                      key={p.id_produk}
                      produk={p}
                      className="h-full w-full"
                      width={736}
                      height={736}
                      eager
                      quality={90}
                      sizes="(min-width: 1024px) 480px, (min-width: 512px) 480px, 90vw"
                    />
                  ),
                )}
              />
            </div>
          ) : (
            barisHarga.length > 0 && <PapanHarga baris={barisHarga} judul="Daftar harga" />
          )}
        </div>
        </section>

        {/* Pita fakta: semuanya dari data nyata (tahun mulai, jumlah model, metode bayar, opsi ambil sendiri) */}
        <div className="container-page relative z-10 -mt-8 sm:-mt-10">
          <ul className="pita-fakta grid grid-cols-2 gap-px overflow-hidden rounded-[1.5rem] border border-kayu-100 bg-kayu-100 shadow-serat lg:grid-cols-4">
            {[
              { ikon: "pohon" as IconName, judul: `Sejak ${TAHUN_MULAI}`, ket: "Usaha kayu jati di Kota Madiun" },
              { ikon: "tag" as IconName, judul: `${total} model`, ket: `${barisHarga.length} kategori, harga per unit` },
              { ikon: "penggaris" as IconName, judul: "Ukuran khusus", ket: "Pesan sesuai ukuran rumah Anda" },
              { ikon: "qr" as IconName, judul: "QRIS, VA, e-wallet", ket: "Atau ambil sendiri tanpa ongkir" },
            ].map((f) => (
              <li key={f.judul} className="flex items-center gap-3 bg-white px-4 py-4 sm:px-6 sm:py-5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-madu-100 text-kayu-800">
                  <Icon name={f.ikon} className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-display text-base font-semibold text-kayu-950 tabular-nums sm:text-lg">{f.judul}</span>
                  <span className="block text-xs leading-snug text-stone-500 sm:text-sm">{f.ket}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="container-page space-y-24 pb-24 pt-16 lg:space-y-32 lg:pt-20">
          {/* 2. Kategori: dua baris berisi empat (di HP dua kolom), foto besar dengan nama, jumlah model, dan rentang harga */}
          {adaFoto && etalase.length > 0 && (
            <section aria-labelledby="judul-kategori">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 id="judul-kategori" className="font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Belanja per kategori</h2>
                  <p className="mt-1 text-stone-600">Rentang harga per unit, dari model termurah sampai termahal.</p>
                </div>
                <Link href="/katalog" className="link text-sm font-semibold">Buka katalog</Link>
              </div>
              <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
                {etalase.map((k) => (
                  <li key={k.id_kategori} className="flex">
                    <Link
                      href={`/kategori/${k.slug}`}
                      className="group flex w-full flex-col rounded-[1.5rem] bg-stone-100 p-2 transition-colors duration-200 hover:bg-madu-100 sm:p-2.5"
                    >
                      <div className="overflow-hidden rounded-[1.1rem] bg-white">
                        <ProductImage
                          produk={{ gambar: k.foto?.gambar ?? null, nama_produk: k.nama_kategori, alt_gambar: k.foto?.alt_gambar ?? null, slug_kategori: k.slug }}
                          alt={k.foto ? `${k.foto.alt_gambar || k.foto.nama_produk}, contoh kategori ${k.nama_kategori}` : null}
                          className="foto-halus w-full group-hover:scale-[1.04]"
                          width={600}
                          height={480}
                        />
                      </div>
                      <div className="flex flex-1 flex-col px-2 pb-2 pt-3 sm:px-3 sm:pt-4">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="font-display text-xl font-semibold leading-tight text-kayu-950 sm:text-2xl">{k.nama_kategori}</h3>
                          <span className="shrink-0 text-xs tabular-nums text-stone-500">{k.jumlah} model</span>
                        </div>
                        <p className="mt-1 text-sm tabular-nums text-kayu-700">
                          {k.termurah !== null && k.termahal !== null ? rentangHarga(k.termurah, k.termahal) : "Segera hadir"}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 3. Model pilihan: blok asimetris, ditutup ajakan pesanan khusus */}
          {pilihan.length > 0 && (
            <section aria-labelledby="judul-pilihan">
              <h2 id="judul-pilihan" className="font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Model pilihan</h2>
              <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {pilihan.map((p, i) => (
                  <BlokPilihan key={p.id_produk} produk={p} lebar={i === 0} />
                ))}
                <div
                  className={`grid items-center gap-6 overflow-hidden rounded-[1.75rem] bg-madu-300 p-7 text-kayu-950 sm:grid-cols-[minmax(0,1fr)_11rem] sm:p-9 ${
                    pilihan.length === 3 ? "sm:col-span-2 lg:col-span-2" : "sm:col-span-2 lg:col-span-1"
                  }`}
                >
                  <div className="flex h-full flex-col gap-6">
                    <div>
                      <h3 className="max-w-md font-display text-2xl leading-tight font-semibold sm:text-3xl">Ukuran rumah Anda tidak ada di katalog?</h3>
                      <p className="mt-3 max-w-lg text-kayu-900">{nama} menerima pesanan sesuai ukuran kusen, pintu, jendela, atau mebel Anda.</p>
                    </div>
                    {/* Urutan nyata alur pesanan khusus (sama dengan tahapan di halaman status pesanan khusus). */}
                    <ol className="grid gap-3 sm:grid-cols-3">
                      {[
                        ["Kirim ukuran", "Isi ukuran dan kebutuhan lewat formulir."],
                        ["Terima penawaran", "Admin membalas dengan harga di website."],
                        ["Setujui", "Setujui penawaran, pesanan mulai dikerjakan."],
                      ].map(([judul, isi], i) => (
                        <li key={judul} className="rounded-2xl bg-white/45 p-4">
                          <span className="grid h-7 w-7 place-items-center rounded-full bg-kayu-900 text-sm font-semibold text-madu-100">{i + 1}</span>
                          <span className="mt-2 block font-semibold">{judul}</span>
                          <span className="mt-0.5 block text-sm text-kayu-900">{isi}</span>
                        </li>
                      ))}
                    </ol>
                    <Link href="/tentang-kontak#tanya" className="btn-dark mt-auto self-start">Kirim ukuran</Link>
                  </div>
                  <GambarUkur />
                </div>
              </div>
            </section>
          )}

          {/* 4. Belanja per ruangan: tab langsung berganti tanpa memuat ulang halaman */}
          <section aria-labelledby="judul-produk">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 id="judul-produk" className="font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Cari untuk ruangan Anda</h2>
                <p className="mt-1 text-stone-600">Pilih ruangannya, produk yang cocok langsung tampil. Harga per unit.</p>
              </div>
              <Link href="/katalog" className="link text-sm font-semibold">Semua {total} produk</Link>
            </div>
            {tabRuangan.length ? (
              <TabBelanja
                label="Pilih ruangan"
                tabs={tabRuangan.map((t) => ({ id: t.id, label: t.label, keterangan: t.keterangan, panel: <GridProduk daftar={t.daftar} /> }))}
              />
            ) : (
              <p className="mt-6 text-stone-600">Produk belum ditambahkan.</p>
            )}
          </section>

          {/* 4b. Sesuai budget: rentang harga dari data asli, dengan tautan ke katalog bertapis harga */}
          {tabBudget.length > 1 && (
            <section aria-labelledby="judul-budget" className="rounded-[1.75rem] bg-kayu-100 px-4 py-8 sm:px-8 sm:py-10">
              <h2 id="judul-budget" className="font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Sesuaikan dengan budget</h2>
              <p className="mt-1 text-stone-700">Mulai dari yang paling terjangkau di setiap rentang harga.</p>
              <TabBelanja
                label="Pilih rentang budget"
                tabs={tabBudget.map((b) => ({
                  id: b.id,
                  label: b.label,
                  keterangan: `${b.jumlah} model`,
                  panel: (
                    <>
                      <GridProduk daftar={b.daftar} />
                      <Link href={b.href} className="btn-dark mt-6 inline-flex">Lihat semua {b.jumlah} model</Link>
                    </>
                  ),
                }))}
              />
            </section>
          )}

          {/* 5. Cerita singkat sejak 2004: satu-satunya panel gelap di beranda */}
          <section
            aria-labelledby="judul-cerita"
            className="hero-cahaya grid grid-cols-1 items-center gap-10 overflow-hidden rounded-[2rem] bg-kayu-900 px-6 py-10 text-kayu-50 sm:px-10 sm:py-12 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:px-14"
          >
            <div>
              <p className="text-sm font-semibold text-madu-300">{lama} tahun mengurus kayu jati</p>
              <h2 id="judul-cerita" className="mt-2 max-w-lg text-balance font-display text-3xl font-semibold leading-tight text-white sm:text-4xl">
                Dari kulakan kayu menjadi perusahaan mebel jati
              </h2>
              <ol className="mt-8 space-y-5 border-l border-white/15 pl-6">
                {PERJALANAN.map((b) => (
                  <li key={b.tahun} className="relative">
                    <span aria-hidden className="absolute -left-[calc(1.5rem+5px)] top-2 h-2.5 w-2.5 rounded-full bg-madu-400" />
                    <p className="font-display text-xl font-semibold tabular-nums text-madu-300">{b.tahun}</p>
                    <p className="mt-0.5 text-kayu-100">{b.isi}</p>
                  </li>
                ))}
              </ol>
              <Link href="/tentang-kontak" className="btn-light mt-8">Baca cerita kami</Link>
            </div>
            <LingkarTahun tahunIni={tahunIni} className="mx-auto w-full max-w-sm" />
          </section>

          {/* 6. Cara belanja: urutan nyata, jadi diberi nomor; tiap langkah punya ikon dan tautan ke halamannya */}
          <section id="cara-belanja" aria-labelledby="judul-cara" className="scroll-mt-24">
            <div className="max-w-2xl">
              <h2 id="judul-cara" className="font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Cara belanja</h2>
              <p className="mt-1 text-stone-600">Empat langkah dari memilih model sampai barang di tangan Anda.</p>
            </div>
            <ol className="langkah-belanja mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
              {langkah.map((l, i) => (
                <li key={l.judul} className="langkah-kartu group relative flex flex-col rounded-[1.5rem] border border-kayu-100 bg-white p-6 shadow-serat-sm transition-[transform,box-shadow,border-color] duration-300 ease-lentur hover:-translate-y-1 hover:border-madu-300 hover:shadow-serat">
                  <div className="flex items-center justify-between">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-kayu-900 text-madu-300 ring-4 ring-madu-100 transition-colors duration-300 group-hover:bg-madu-500 group-hover:text-kayu-950">
                      <Icon name={l.ikon} className="h-6 w-6" />
                    </span>
                    <span className="font-display text-4xl leading-none tabular-nums text-kayu-100 transition-colors duration-300 group-hover:text-madu-300" aria-hidden>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <p className="mt-5 text-xs font-semibold text-madu-600">Langkah {i + 1}</p>
                  <h3 className="mt-1 text-lg font-semibold text-kayu-950">{l.judul}</h3>
                  <p className="mt-1.5 flex-1 leading-relaxed text-stone-600">{l.isi}</p>
                  <Link href={l.href} className="link mt-5 inline-flex w-fit items-center gap-1.5 text-sm font-semibold">
                    {l.aksi}
                    <Icon name="panah" className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                  </Link>
                </li>
              ))}
            </ol>
          </section>

          {/* 7. Ulasan: hanya tampil bila ada ulasan asli */}
          {ulasan.length > 0 && (
            <section aria-labelledby="judul-ulasan">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 id="judul-ulasan" className="font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Kata pelanggan</h2>
                  <p className="mt-1 flex items-center gap-2 text-stone-600">
                    <Stars value={rataUlasan} /> {rataUlasan.toFixed(1)} dari {jumlahUlasan} ulasan pesanan selesai
                  </p>
                </div>
                <Link href="/ulasan" className="link text-sm font-semibold">Semua ulasan</Link>
              </div>
              <ul className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
                {ulasan.map((u) => (
                  <li key={u.id_ulasan} className="rounded-[1.5rem] bg-stone-100 p-6">
                    <Stars value={u.rating} />
                    <blockquote className="mt-3 font-display text-lg leading-snug text-kayu-900">“{truncate(u.komentar, 180)}”</blockquote>
                    <p className="mt-3 text-sm text-stone-500">
                      {namaSingkat(u.nama)} tentang{" "}
                      <Link href={`/produk/${u.slug}`} className="link">{u.nama_produk}</Link>
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 8. Tanya jawab: jawaban atas keraguan umum sebelum membeli */}
          <TanyaJawab />

          {/* 9. Lokasi & kontak */}
          {perusahaan && (
            <section className="grid grid-cols-1 items-stretch gap-8 border-t border-kayu-200 pt-12 md:grid-cols-2 lg:gap-12" aria-labelledby="judul-profil">
              <div className="flex flex-col">
                <h2 id="judul-profil" className="font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Datang ke tempat kami</h2>
                <p className="mt-4 leading-relaxed text-stone-700">{perusahaan.profil}</p>
                <dl className="mt-5 grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold text-kayu-950">Alamat</dt>
                    <dd className="text-stone-600">{perusahaan.alamat}</dd>
                  </div>
                  {perusahaan.no_telepon && (
                    <div>
                      <dt className="font-semibold text-kayu-950">Telepon / WhatsApp</dt>
                      <dd className="text-stone-600">
                        <a href={`tel:${perusahaan.no_telepon.replace(/[^\d+]/g, "")}`} className="link">{perusahaan.no_telepon}</a>
                      </dd>
                    </div>
                  )}
                </dl>
                <div className="mt-6 flex flex-wrap gap-2">
                  {perusahaan.alamat && (
                    <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(perusahaan.alamat)}`} target="_blank" rel="noopener noreferrer" className="btn-dark">
                      Petunjuk arah
                    </a>
                  )}
                  <Link href="/tentang-kontak" className="btn-outline">Tentang kami</Link>
                </div>
              </div>
              {perusahaan.alamat && (
                <div className="min-h-72 overflow-hidden rounded-[1.75rem] bg-kayu-100 ring-1 ring-kayu-200">
                  <iframe
                    title={`Peta lokasi ${nama}`}
                    src={`https://www.google.com/maps?q=${encodeURIComponent(`${nama}, ${perusahaan.alamat}`)}&output=embed`}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-full min-h-72 w-full border-0"
                  />
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
