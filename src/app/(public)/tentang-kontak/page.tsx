import type React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { kirimPertanyaan } from "@/actions/pesanan-khusus";
import { JsonLd } from "@/components/JsonLd";
import { KategoriBerfoto } from "@/components/KategoriBerfoto";
import { LingkarTahun } from "@/components/LingkarTahun";
import { SeoInternalLink } from "@/components/SeoInternalLink";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { Icon } from "@/components/ui/Icon";
import { Breadcrumb } from "@/components/ui/Ui";
import { getSession } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { getEtalaseKategori, getPerusahaan } from "@/lib/data";
import { jsonLdBreadcrumb } from "@/lib/json-ld";
import { PERJALANAN, TAHUN_BERDIRI, TAHUN_MULAI, lamaUsaha } from "@/lib/sejarah";
import { buildMetadata, getSeoByUrl } from "@/lib/seo";

/*
 * Wireframe P12 (Gambar 3.25) — profil perusahaan, alamat & kontak, pertanyaan pesanan khusus.
 * Profil dibuka dengan riwayat usaha (2004 kulakan kayu → 2007/2008 berdiri sebagai Jati Kembang),
 * dilanjutkan kategori produk, cara memesan, lalu alamat & formulir pertanyaan.
 * Angka produk & kategori dihitung dari database; riwayat dari src/lib/sejarah.ts.
 */

const JEJAK = [{ label: "Beranda", href: "/" }, { label: "Tentang & kontak" }];

export async function generateMetadata(): Promise<Metadata> {
  const [seo, perusahaan] = await Promise.all([getSeoByUrl("/tentang-kontak"), getPerusahaan()]);
  const nama = perusahaan?.nama_perusahaan ?? "Jati Kembang";
  return buildMetadata({
    path: "/tentang-kontak",
    title: seo?.title ?? `Tentang ${nama} | Kayu & Mebel Jati Kota Madiun Sejak ${TAHUN_MULAI}`,
    description:
      seo?.meta_description ??
      `Berawal dari kulakan kayu jati pada ${TAHUN_MULAI}, ${nama} berdiri di Kota Madiun pada ${TAHUN_BERDIRI}. Lihat produk, alamat, dan kirim pesanan ukuran khusus.`,
    keyword: seo?.keyword,
  });
}

export default async function TentangKontakPage({ searchParams }: { searchParams: Promise<{ kebutuhan?: string }> }) {
  const { kebutuhan } = await searchParams;
  const [seo, perusahaan, etalase, sesi] = await Promise.all([
    getSeoByUrl("/tentang-kontak"),
    getPerusahaan(),
    getEtalaseKategori(),
    getSession("user"),
  ]);
  // Pelanggan yang login: data diri terisi otomatis dan pesanan khusus tersimpan di akunnya.
  const pelanggan = sesi
    ? await queryOne<{ nama: string; email: string; no_hp: string }>(`SELECT nama, email, no_hp FROM "user" WHERE id_user = ?`, [sesi.id])
    : null;
  const nama = perusahaan?.nama_perusahaan ?? "Jati Kembang";
  const mapsUrl = perusahaan?.alamat
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(perusahaan.alamat)}`
    : null;
  const kontak = [
    ["Telepon", perusahaan?.no_telepon],
    ["Email", perusahaan?.email],
    ["Website", perusahaan?.website],
  ].filter(([, v]) => v) as [string, string][];

  const tahunIni = new Date().getFullYear();
  const lama = lamaUsaha();
  const totalModel = etalase.reduce((n, k) => n + k.jumlah, 0);
  const namaKategori = etalase.filter((k) => k.jumlah > 0).map((k) => k.nama_kategori.toLowerCase());
  const daftarKategori =
    namaKategori.length > 1 ? `${namaKategori.slice(0, -1).join(", ")}, dan ${namaKategori.at(-1)}` : (namaKategori[0] ?? "mebel kayu jati");

  const babak = [
    ...PERJALANAN,
    {
      tahun: "Sekarang",
      judul: "Katalog dan pesanan lewat website",
      isi:
        totalModel > 0
          ? `${totalModel} model dalam ${etalase.length} kategori bisa dilihat, dipesan, dan dibayar di website ini. Ukuran khusus tetap bisa dipesan lewat job order.`
          : "Produk bisa dilihat, dipesan, dan dibayar di website ini. Ukuran khusus tetap bisa dipesan lewat job order.",
    },
  ];

  const fakta = [
    { nilai: `${lama} tahun`, label: `mengurus kayu jati sejak ${TAHUN_MULAI}` },
    ...(totalModel > 0 ? [{ nilai: String(totalModel), label: "model di katalog" }] : []),
    ...(etalase.length > 0 ? [{ nilai: String(etalase.length), label: "kategori produk" }] : []),
  ];

  return (
    <>
      <JsonLd data={jsonLdBreadcrumb(JEJAK)} />

      {/* 1. Pembuka: cerita singkat + penampang lingkar tahun */}
      <section className="hero-cahaya relative overflow-hidden bg-kayu-900 text-kayu-50" aria-labelledby="judul-tentang">
        <div className="container-page grid grid-cols-1 items-center gap-12 py-10 sm:py-14 lg:grid-cols-[1.1fr_1fr] lg:py-20">
          <div>
            <Breadcrumb items={JEJAK} gelap />
            <h1
              id="judul-tentang"
              className="muncul-geser mt-4 max-w-xl text-balance font-display text-[2.35rem] font-semibold leading-[1.1] text-white sm:text-5xl lg:text-[3.6rem]"
            >
              {seo?.heading ?? `Berawal dari kulakan kayu jati pada ${TAHUN_MULAI}`}
            </h1>
            <p className="muncul mt-6 max-w-lg text-lg leading-relaxed text-kayu-200" style={{ "--urut": 1 } as React.CSSProperties}>
              Pada {TAHUN_BERDIRI} usaha itu berdiri sebagai Kayu dan Mebel {nama} di Kota Madiun. Sekarang kami membuat{" "}
              {daftarKategori} dari kayu jati.
            </p>
            <div className="muncul mt-8 flex flex-wrap gap-3" style={{ "--urut": 2 } as React.CSSProperties}>
              <Link href="/katalog" className="btn-accent btn-lg">Lihat katalog</Link>
              <a href="#tanya" className="btn-light btn-lg">Tanya pesanan khusus</a>
            </div>
            <dl
              className="muncul mt-10 grid max-w-lg grid-cols-2 gap-x-8 gap-y-5 border-t border-white/10 pt-6 sm:grid-cols-3"
              style={{ "--urut": 3 } as React.CSSProperties}
            >
              {fakta.map((f) => (
                <div key={f.label}>
                  <dt className="sr-only">{f.label}</dt>
                  <dd className="font-display text-3xl font-semibold tabular-nums text-white">{f.nilai}</dd>
                  <dd className="text-sm text-kayu-300">{f.label}</dd>
                </div>
              ))}
            </dl>
          </div>
          <LingkarTahun tahunIni={tahunIni} className="mx-auto w-full max-w-md" />
        </div>
      </section>

      <div className="container-page space-y-20 py-16">
        {/* 2. Perjalanan — urutan waktu nyata, jadi disusun sebagai garis waktu */}
        <section aria-labelledby="judul-perjalanan" className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_1.6fr]">
          <div className="tampil lg:sticky lg:top-28 lg:self-start">
            <h2 id="judul-perjalanan" className="font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Perjalanan {nama}</h2>
            <p className="mt-2 max-w-sm text-stone-600">Dari kayu dagangan sampai mebel yang bisa dipesan lewat website.</p>
          </div>
          <ol className="relative border-l-2 border-kayu-200 pl-8 sm:pl-10">
            {babak.map((b, i) => (
              <li key={b.tahun} className={`tampil group relative ${i > 0 ? "mt-10" : ""}`}>
                <span
                  aria-hidden
                  className={`absolute top-1.5 -left-[calc(2rem+7px)] h-3 w-3 rounded-full ring-4 ring-kayu-50 transition-transform duration-200 ease-out group-hover:scale-125 sm:-left-[calc(2.5rem+7px)] ${
                    i === babak.length - 1 ? "bg-madu-500" : "bg-kayu-700"
                  }`}
                />
                <p className="font-display text-2xl font-semibold tabular-nums text-madu-600 sm:text-3xl">{b.tahun}</p>
                <h3 className="mt-1 text-lg font-bold text-kayu-950">{b.judul}</h3>
                <p className="mt-1 max-w-xl leading-relaxed text-stone-700">{b.isi}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* 3. Yang dikerjakan — profil dari database + kategori berfoto */}
        <section aria-labelledby="judul-profil">
          <div className="tampil grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_1.6fr] md:items-end">
            <h2 id="judul-profil" className="font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Yang kami kerjakan</h2>
            {perusahaan?.profil && <p className="whitespace-pre-line leading-relaxed text-stone-700">{perusahaan.profil}</p>}
          </div>
          {etalase.length > 0 && (
            <div className="mt-8">
              <KategoriBerfoto kategori={etalase} />
            </div>
          )}
          <SeoInternalLink href={seo?.internal_link} />
        </section>

        {/* 4. Dua cara memesan */}
        <section aria-labelledby="judul-cara-pesan">
          <h2 id="judul-cara-pesan" className="tampil font-display text-3xl font-semibold text-kayu-950 sm:text-4xl">Dua cara memesan</h2>
          <div className="tampil-grid mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="tampil angkat card flex flex-col p-6 sm:p-8">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-kayu-100 text-kayu-800" aria-hidden>
                <Icon name="keranjang" className="h-6 w-6" />
              </span>
              <h3 className="mt-5 font-display text-2xl font-semibold text-kayu-950">Beli dari katalog</h3>
              <p className="mt-2 flex-1 leading-relaxed text-stone-700">
                Harga per unit dan ukuran tercantum di setiap produk. Masukkan ke keranjang, bayar online, lalu pilih diantar
                atau ambil sendiri di alamat kami.
              </p>
              <Link href="/katalog" className="btn-dark mt-6 self-start">Buka katalog</Link>
            </div>
            <div className="tampil angkat card flex flex-col border-madu-300 bg-madu-100/60 p-6 sm:p-8">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-madu-300 text-kayu-900" aria-hidden>
                <Icon name="penggaris" className="h-6 w-6" />
              </span>
              <h3 className="mt-5 font-display text-2xl font-semibold text-kayu-950">Pesan dengan ukuran sendiri</h3>
              <p className="mt-2 flex-1 leading-relaxed text-stone-700">
                Kirim ukuran dan kebutuhan Anda lewat formulir di bawah. Admin membalas dengan penawaran harga di halaman pesanan
                khusus Anda; DP dan jadwal pengerjaan dikonfirmasi langsung oleh perusahaan.
              </p>
              <a href="#tanya" className="btn-outline mt-6 self-start">Isi formulir</a>
            </div>
          </div>
        </section>

        {/* 5. Alamat & kontak + formulir pertanyaan / pesanan khusus, satu panel dengan tinggi kolom yang sama */}
        <div className="tampil grid overflow-hidden rounded-[2rem] border border-kayu-100 bg-white shadow-serat lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <section id="lokasi" className="hero-cahaya scroll-mt-24 flex flex-col bg-kayu-900 p-6 text-kayu-50 sm:p-10" aria-labelledby="judul-alamat">
            <h2 id="judul-alamat" className="font-display text-2xl font-semibold text-white sm:text-3xl">Alamat &amp; kontak</h2>
            <p className="mt-5 flex items-center gap-2 font-semibold text-white">
              <Icon name="lokasi" className="h-5 w-5 shrink-0 text-madu-300" />
              {nama}
            </p>
            <address className="mt-1 pl-7 not-italic leading-relaxed text-kayu-200">{perusahaan?.alamat}</address>
            {kontak.length > 0 ? (
              <dl className="mt-4 space-y-1 pl-7 text-sm">
                {kontak.map(([label, v]) => (
                  <div key={label} className="flex gap-2">
                    <dt className="w-20 shrink-0 text-kayu-300">{label}</dt>
                    <dd className="text-kayu-50">{v}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-4 pl-7 text-sm text-kayu-300">Untuk pertanyaan produk dan ukuran khusus, isi formulir pertanyaan di halaman ini.</p>
            )}
            {perusahaan?.alamat && (
              <div className="mt-6 min-h-56 flex-1 overflow-hidden rounded-2xl ring-1 ring-white/15">
                <iframe
                  title={`Peta lokasi ${nama}`}
                  src={`https://www.google.com/maps?q=${encodeURIComponent(`${nama}, ${perusahaan.alamat}`)}&output=embed`}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="h-full min-h-56 w-full border-0 grayscale-[0.25] sepia-[0.15]"
                />
              </div>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
              {mapsUrl && (
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="btn-light btn-sm">
                  Buka di Google Maps ↗
                </a>
              )}
              <p className="text-xs text-kayu-300">Pickup dilakukan di alamat ini setelah status pesanan “Siap diambil”.</p>
            </div>
          </section>

          <section id="tanya" className="scroll-mt-32 p-6 sm:p-10" aria-labelledby="judul-tanya">
            <h2 id="judul-tanya" className="font-display text-2xl font-semibold text-kayu-950 sm:text-3xl">Tanyakan produk / pesanan khusus</h2>
            <p className="mt-2 max-w-prose text-sm leading-relaxed text-stone-600">
              Jelaskan ukuran, jumlah, dan model yang Anda butuhkan. Balasan dan penawaran harga dari admin tampil di halaman
              status pesanan khusus Anda.
            </p>
            <ActionForm action={kirimPertanyaan} className="mt-6 space-y-4" resetOnSuccess>
              <div>
                <label htmlFor="t-nama" className="label">Nama *</label>
                <input id="t-nama" name="nama" required maxLength={100} defaultValue={pelanggan?.nama ?? ""} autoComplete="name" className="input" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="t-email" className="label">Email</label>
                  <input id="t-email" name="email" type="email" defaultValue={pelanggan?.email ?? ""} autoComplete="email" className="input" />
                </div>
                <div>
                  <label htmlFor="t-hp" className="label">Nomor HP *</label>
                  <input id="t-hp" name="no_hp" type="tel" required defaultValue={pelanggan?.no_hp ?? ""} autoComplete="tel" className="input" />
                </div>
              </div>
              <div>
                <label htmlFor="t-kebutuhan" className="label">Produk / kebutuhan *</label>
                <input
                  id="t-kebutuhan"
                  name="kebutuhan"
                  list="daftar-kebutuhan"
                  defaultValue={kebutuhan?.slice(0, 150) ?? ""}
                  placeholder="Kusen / pintu / jendela / lemari / lainnya"
                  required
                  className="input"
                />
                <datalist id="daftar-kebutuhan">
                  {etalase.map((k) => (
                    <option key={k.id_kategori} value={k.nama_kategori} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="t-detail" className="label">Ukuran &amp; spesifikasi kebutuhan *</label>
                <textarea id="t-detail" name="detail" rows={5} required placeholder="Contoh: kusen pintu 2 buah, ukuran 90 × 210 cm, model panel" className="input" />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-kayu-100 pt-4">
                <SubmitButton pendingText="Mengirim…">Kirim pertanyaan</SubmitButton>
                <p className="text-xs text-stone-500">
                  DP dan jadwal pengerjaan dikonfirmasi langsung oleh perusahaan.{" "}
                  <Link href="/pesanan-khusus" className="link">{pelanggan ? "Pesanan khusus saya" : "Lacak pesanan khusus"}</Link>
                </p>
              </div>
            </ActionForm>
          </section>
        </div>
      </div>
    </>
  );
}
