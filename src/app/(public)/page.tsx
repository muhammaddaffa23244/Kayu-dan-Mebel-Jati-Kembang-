import type React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { KategoriBerfoto } from "@/components/KategoriBerfoto";
import { LingkarTahun } from "@/components/LingkarTahun";
import { ProductCard, ProductImage } from "@/components/ProductCard";
import { Stars } from "@/components/ui/Ui";
import { cariProduk, getEtalaseKategori, getLayananAktif, getPengaturan, getPerusahaan } from "@/lib/data";
import { query, queryOne } from "@/lib/db";
import { formatRupiah, namaSingkat, rentangHarga, truncate } from "@/lib/format";
import { jsonLdToko } from "@/lib/json-ld";
import { PERJALANAN, TAHUN_MULAI, lamaUsaha } from "@/lib/sejarah";
import { TanyaJawab } from "@/components/TanyaJawab";
import { buildMetadata, getSeoByUrl } from "@/lib/seo";

/*
 * Wireframe P01 (Gambar 3.24) — halaman utama.
 * Seluruh angka (jumlah model, kategori, rentang harga, ulasan) dihitung langsung dari database,
 * sehingga ikut berubah ketika admin memasukkan data katalog asli. Tidak ada klaim yang tidak berdasar data.
 * Urutan section: inti toko di hero (apa, di mana, sejak kapan, harga mulai) → kategori berfoto
 * → produk terbaru → cerita singkat sejak 2004 → cara belanja → ulasan → pesanan khusus → lokasi.
 */

/*
 * Foto hero dipilih dari katalog asli: yang tajam dan bernuansa hangat (meja makan kaki lengkung, pintu panel,
 * jendela krepyak), bukan foto bengkel. Bila salah satunya dihapus/tanpa foto, posisinya diisi otomatis
 * oleh foto pertama dari kategori lain.
 */
const FOTO_HERO = ["meja-jati-model-05", "pintu-jati-model-06", "jendela-jati-model-06"];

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

export default async function BerandaPage() {
  const [seo, { items: produk, total }, perusahaan, layanan, etalase, { berfoto, termurah }, ringkasUlasan, ulasan, pengaturan] = await Promise.all([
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
        if (pilihan.length >= 3) break;
        if (p.gambar && !kategoriTerpakai.has(p.id_kategori)) {
          pilihan.push(p);
          kategoriTerpakai.add(p.id_kategori);
        }
      }
      const termurah = r.items.reduce<(typeof r.items)[number] | null>((m, p) => (m === null || Number(p.harga) < Number(m.harga) ? p : m), null);
      return { berfoto: pilihan.slice(0, 3), termurah };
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

  const fakta = [
    { nilai: String(total), label: "model produk" },
    { nilai: String(barisHarga.length), label: "kategori" },
    ...(termurah ? [{ nilai: formatRupiah(termurah.harga), label: "harga mulai" }] : []),
    ...(jumlahUlasan > 0 ? [{ nilai: `${rataUlasan.toFixed(1)}/5`, label: `dari ${jumlahUlasan} ulasan` }] : []),
  ];

  const langkah = [
    { judul: "Pilih model", isi: "Buka katalog per kategori, cek ukuran, spesifikasi, dan harga tiap produk." },
    { judul: "Masukkan keranjang", isi: "Atur jumlah, lalu lanjut ke checkout. Data alamat cukup diisi sekali di akun Anda." },
    {
      judul: "Diantar atau ambil sendiri",
      isi: layanan.length
        ? `Pengantaran (${layanan.map((l) => l.nama_layanan).join(", ")}) dengan biaya tampil saat checkout, atau pickup tanpa biaya kirim.`
        : "Pilih pengantaran ke alamat Anda atau pickup di lokasi kami tanpa biaya kirim.",
    },
    { judul: "Bayar dan pantau", isi: "Bayar lewat QRIS, Virtual Account, atau E-Wallet. Status pesanan dan invoice ada di Pesanan saya." },
  ];

  return (
    <>
      {perusahaan && <JsonLd data={jsonLdToko(perusahaan, pengaturan)} />}
      {/* 1. Tagline + fakta toko */}
      <section className="hero-cahaya relative overflow-hidden bg-kayu-900 text-kayu-50">
        <div className="container-page grid grid-cols-1 items-center gap-12 py-14 sm:py-16 lg:grid-cols-[1.1fr_1fr] lg:py-24">
          <div>
            <p className="muncul inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3.5 py-1.5 text-sm font-medium text-madu-300 ring-1 ring-white/10">
              {nama}, Kota Madiun, sejak {TAHUN_MULAI}
            </p>
            <h1
              className="muncul-geser mt-5 max-w-xl text-balance font-display text-[2.5rem] font-semibold leading-[1.08] text-white sm:text-6xl lg:text-[4.1rem]"
              style={{ "--urut": 1 } as React.CSSProperties}
            >
              {seo?.heading ?? "Dari kusen sampai lemari, semua dari kayu jati."}
            </h1>
            <p className="muncul mt-6 max-w-lg text-lg leading-relaxed text-kayu-200" style={{ "--urut": 2 } as React.CSSProperties}>
              Kami membuat {daftarKategori}. Beli model yang ada di katalog, atau pesan dengan ukuran rumah Anda sendiri.
            </p>
            <div className="muncul mt-9 flex flex-wrap gap-3" style={{ "--urut": 3 } as React.CSSProperties}>
              <Link href="/katalog" className="btn-accent btn-lg">Lihat katalog</Link>
              <Link href="/tentang-kontak#tanya" className="btn-light btn-lg">Pesan ukuran khusus</Link>
            </div>
            {total > 0 && (
              <dl className="muncul mt-12 grid max-w-lg grid-cols-2 gap-x-8 gap-y-5 border-t border-white/10 pt-6 sm:grid-cols-4" style={{ "--urut": 4 } as React.CSSProperties}>
                {fakta.map((f) => (
                  <div key={f.label}>
                    <dt className="sr-only">{f.label}</dt>
                    <dd className="font-display text-3xl font-semibold tabular-nums text-white">{f.nilai}</dd>
                    <dd className="text-sm text-kayu-300">{f.label}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          {adaFoto ? (
            <div>
            <div className="muncul-geser grid grid-cols-2 gap-3 sm:gap-4" aria-label="Foto produk">
              {berfoto.map((p, i) => (
                <Link
                  key={p.id_produk}
                  href={`/produk/${p.slug}`}
                  className={`group relative overflow-hidden rounded-2xl shadow-[0_24px_50px_-20px_rgb(0_0_0/0.7)] ring-1 ring-white/10 transition-[translate] duration-200 ease-out hover:-translate-y-1 ${i === 0 ? "col-span-2" : ""}`}
                >
                  <ProductImage produk={p} className="foto-halus w-full group-hover:scale-[1.04]" eager={i === 0} />
                  <span
                    className={`absolute bottom-2 left-2 right-2 flex flex-wrap items-baseline justify-between gap-x-3 rounded-xl bg-kayu-950/80 font-semibold text-white ring-1 ring-white/10 ${
                      i === 0 ? "px-3 py-2 text-sm" : "px-2.5 py-1.5 text-xs"
                    }`}
                  >
                    {p.nama_produk} <span className="font-medium text-madu-300">{formatRupiah(p.harga)}</span>
                  </span>
                </Link>
              ))}
              </div>
            </div>
          ) : (
            barisHarga.length > 0 && <PapanHarga baris={barisHarga} judul="Daftar harga" />
          )}
        </div>
      </section>

      <div className="container-page space-y-20 py-16">
        {/* Bila foto produk sudah ada, kategori tampil berfoto dengan rentang harganya */}
        {adaFoto && etalase.length > 0 && (
          <section aria-labelledby="judul-kategori">
            <div className="tampil flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 id="judul-kategori" className="font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Pilih dari {etalase.length} kategori</h2>
                <p className="mt-1 text-stone-600">Rentang harga per unit, dari model termurah sampai termahal.</p>
              </div>
              <Link href="/katalog" className="btn-outline">Buka katalog</Link>
            </div>
            <div className="mt-8">
              <KategoriBerfoto kategori={etalase} />
            </div>
          </section>
        )}

        {/* 2. Katalog */}
        <section aria-labelledby="judul-produk">
          <div className="tampil flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="judul-produk" className="font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Produk terbaru</h2>
              <p className="mt-1 text-stone-600">Harga per unit. Ukuran tercantum di setiap produk.</p>
            </div>
            <Link href="/katalog" className="btn-outline">Semua {total} produk</Link>
          </div>
          {produk.length ? (
            <div className="tampil-grid mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {produk.map((p) => (
                <div key={p.id_produk} className="tampil flex">
                  <ProductCard produk={p} lihatCepat />
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-6 text-stone-600">Produk belum ditambahkan.</p>
          )}
        </section>

        {/* 3. Cerita singkat: sejak 2004 (lengkapnya di halaman Tentang kami) */}
        <section
          aria-labelledby="judul-cerita"
          className="tampil hero-cahaya grid grid-cols-1 items-center gap-10 overflow-hidden rounded-[2rem] bg-kayu-900 px-6 py-10 text-kayu-50 sm:px-10 sm:py-12 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:px-14"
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

        {/* 4. Cara belanja — urutan nyata, jadi diberi nomor */}
        <section id="cara-belanja" aria-labelledby="judul-cara" className="scroll-mt-24">
          <h2 id="judul-cara" className="tampil font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Cara belanja</h2>
          <ol className="tampil-grid mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {langkah.map((l, i) => (
              <li key={l.judul} className="tampil angkat group card-pad">
                <p className="font-display text-5xl font-semibold leading-none tabular-nums text-madu-500 transition-transform duration-200 ease-out group-hover:-translate-y-0.5">{i + 1}</p>
                <h3 className="mt-2 text-lg font-bold text-kayu-950">{l.judul}</h3>
                <p className="mt-1 text-stone-600">{l.isi}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* 5. Ulasan — hanya tampil bila ada ulasan asli */}
        {ulasan.length > 0 && (
          <section aria-labelledby="judul-ulasan">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 id="judul-ulasan" className="font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Kata pelanggan</h2>
                <p className="mt-1 flex items-center gap-2 text-stone-600">
                  <Stars value={rataUlasan} /> {rataUlasan.toFixed(1)} dari {jumlahUlasan} ulasan pesanan selesai
                </p>
              </div>
              <Link href="/ulasan" className="btn-outline">Semua ulasan</Link>
            </div>
            <ul className="tampil-grid mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
              {ulasan.map((u) => (
                <li key={u.id_ulasan} className="tampil angkat card-pad">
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

        {/* 6. Tanya jawab: jawaban atas keraguan umum sebelum membeli */}
        <TanyaJawab />

        {/* 7. Pesanan khusus (job order) */}
        <section className="tampil rounded-[2rem] bg-madu-300 px-6 py-10 text-kayu-950 ring-1 ring-madu-400/60 sm:px-8 sm:py-12 md:px-14">
          <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[minmax(0,1fr)_auto]">
            <div>
              <h2 className="font-display text-3xl leading-tight font-semibold sm:text-4xl">Ukuran rumah Anda tidak ada di katalog?</h2>
              <p className="mt-2 max-w-2xl text-lg text-kayu-900">
                {nama} menerima pesanan sesuai ukuran (job order). Kirim ukuran dan kebutuhan Anda, lalu admin membalas
                dengan penawaran harga yang bisa Anda setujui langsung di website.
              </p>
            </div>
            <Link href="/tentang-kontak#tanya" className="btn-dark btn-lg">Kirim ukuran</Link>
          </div>
        </section>

        {/* 8. Lokasi & kontak */}
        {perusahaan && (
          <section className="tampil grid grid-cols-1 gap-8 border-t border-kayu-200 pt-12 md:grid-cols-[minmax(0,1fr)_1.4fr]" aria-labelledby="judul-profil">
            <h2 id="judul-profil" className="font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Datang ke tempat kami</h2>
            <div>
              <p className="leading-relaxed text-stone-700">{perusahaan.profil}</p>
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
              <Link href="/tentang-kontak" className="btn-outline mt-6">Tentang kami</Link>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
