import Link from "next/link";
import { Suspense } from "react";
import { CatatanHarianRingkas } from "@/components/panel/CatatanHarian";
import { DataGoogleMemuat, DataGoogleRingkas } from "@/components/panel/DataGoogle";
import { GoogleLangsung } from "@/components/panel/GoogleLangsung";
import { AktivitasTerbaru } from "@/components/panel/AktivitasTerbaru";
import { GrafikPendapatan } from "@/components/panel/GrafikPendapatan";
import { PitaSapaan } from "@/components/panel/PitaSapaan";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Stars } from "@/components/ui/Ui";
import { requireSuperadmin } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { aturMaintenance } from "@/actions/superadmin";
import { TombolKonfirmasi } from "@/components/ui/ConfirmButton";
import { statusToko } from "@/lib/toko";
import { angkaDesimal, formatRupiah, rentangTanggal, toDateInput } from "@/lib/format";
import { getLaporan } from "@/lib/laporan";
import { LABEL_STATUS_PESANAN, type StatusPesanan } from "@/lib/pesanan";
import {
  aktivitasTerbaru,
  hitungStatus,
  kelengkapanWebsite,
  labelKunci,
  pendapatanBulanan,
  produkTerlaris,
  ringkasUlasan,
} from "@/lib/statistik";
import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: "Dashboard | Superadmin Jati Kembang" } };

const ALUR: StatusPesanan[] = ["menunggu_pembayaran", "dibayar", "disiapkan", "dikirim", "siap_diambil", "selesai"];

/** "naik 12% dari Nov 2026" / "turun 8% …" / "sama dengan …" — perbandingan dengan bulan sebelumnya. */
function perbandingan(kini: number, lalu: number, bulanLalu: string): { teks: string; arah: "naik" | "turun" | "sama" | "tanpa" } | null {
  if (lalu === 0) return kini > 0 ? { teks: `Belum bisa dibandingkan, ${bulanLalu} belum ada pendapatan`, arah: "tanpa" } : null;
  const persen = Math.round(((kini - lalu) / lalu) * 100);
  if (persen === 0) return { teks: `sama dengan ${bulanLalu}`, arah: "sama" };
  return { teks: `${persen > 0 ? "naik" : "turun"} ${Math.abs(persen)}% dari ${bulanLalu}`, arah: persen > 0 ? "naik" : "turun" };
}

// Wireframe S02 (Gambar 3.45) — ikhtisar manajemen: pendapatan, alur pesanan, akun, dan kesiapan website.
export default async function DashboardSuperadminPage() {
  await requireSuperadmin();
  const now = new Date();
  const sampai = toDateInput(now);
  const dari = sampai.slice(0, 8) + "01";

  const [laporan, bulanan, status, terlaris, ulasan, kelengkapan, akun, pertanyaan, aktivitas, toko] = await Promise.all([
    getLaporan(dari, sampai),
    pendapatanBulanan(6),
    hitungStatus(),
    produkTerlaris(5),
    ringkasUlasan(),
    kelengkapanWebsite(),
    queryOne<{ admin: number; user: number; google: number }>(
      `SELECT (SELECT COUNT(*) FROM admin) AS admin, (SELECT COUNT(*) FROM "user") AS "user",
              (SELECT COUNT(*) FROM "user" WHERE google_id IS NOT NULL) AS google`,
    ),
    queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM pertanyaan WHERE sudah_ditanggapi = 0"),
    aktivitasTerbaru(8),
    statusToko(),
  ]);
  const r = laporan.ringkasan;
  const kini = bulanan.at(-1);
  const lalu = bulanan.at(-2);
  const banding = kini && lalu ? perbandingan(kini.total, lalu.total, labelKunci(lalu.kunci)) : null;
  const diproses = status.per("dibayar") + status.per("disiapkan");
  const belumSiap = kelengkapan.filter((k) => !k.siap);
  const maksTerlaris = Math.max(1, ...terlaris.map((t) => t.unit));

  type Perhatian = { ikon: IconName; jumlah: number; teks: string; href: string };
  const semuaPerhatian: Perhatian[] = [
    { ikon: "kartu", jumlah: status.verifikasi, teks: "bukti transfer menunggu diperiksa", href: "/admin/pesanan?bayar=menunggu_verifikasi" },
    { ikon: "paket", jumlah: diproses, teks: "pesanan lunas perlu disiapkan", href: "/admin/pesanan?status=diproses" },
    { ikon: "chat", jumlah: pertanyaan?.n ?? 0, teks: "pesanan khusus perlu ditanggapi", href: "/admin/pertanyaan" },
    { ikon: "gerigi", jumlah: belumSiap.length, teks: "pengaturan website belum lengkap", href: "#kesiapan" },
  ];
  const perhatian = semuaPerhatian.filter((p) => p.jumlah > 0);

  return (
    <div className="space-y-8">
      <PitaSapaan
        judul="Dashboard manajemen"
        inti={
          perhatian.length
            ? `${perhatian.length} hal perlu perhatian Anda, rinciannya ada di bawah.`
            : "Semua berjalan normal. Tidak ada yang menunggu keputusan Anda."
        }
        keterangan={<>Bulan berjalan: {rentangTanggal(dari, sampai)}</>}
        aksi={
          <>
            <Link href="/admin/pesanan" className="btn-light">Kelola pesanan</Link>
            <Link href="/superadmin/laporan" className="btn-accent">
              <Icon name="grafik" className="h-4 w-4" /> Buka laporan
            </Link>
          </>
        }
      />

      {/* [TAMBAHAN] Mode maintenance: tombol cepat tutup/buka toko. Website tetap bisa dibuka, transaksi dihentikan. */}
      <section
        aria-labelledby="judul-status-toko"
        className={`flex flex-col gap-3 rounded-2xl p-4 ring-1 sm:flex-row sm:items-center sm:justify-between md:p-5 ${
          toko.tutup ? "bg-amber-50 ring-amber-300" : "bg-white ring-kayu-100"
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${toko.tutup ? "bg-amber-100 text-amber-800" : "bg-green-100 text-green-800"}`}
          >
            <Icon name={toko.tutup ? "peringatan" : "toko"} className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id="judul-status-toko" className="font-semibold text-kayu-950">
              {toko.tutup ? "Toko sedang tutup (mode maintenance)" : "Toko buka"}
            </h2>
            <p className="mt-0.5 text-sm text-stone-600">
              {toko.tutup
                ? "Semua orang tetap bisa membuka website dan panel, tetapi pelanggan tidak bisa belanja, checkout, atau membayar."
                : "Pelanggan bisa belanja dan membayar seperti biasa."}{" "}
              <Link href="/superadmin/pengaturan#maintenance" className="link">Atur pesan untuk pengunjung</Link>
            </p>
          </div>
        </div>
        <form action={aturMaintenance} className="shrink-0">
          <input type="hidden" name="aksi" value={toko.tutup ? "buka" : "tutup"} />
          <input type="hidden" name="kembali" value="/superadmin" />
          <TombolKonfirmasi
            className={toko.tutup ? "btn-primary w-full sm:w-auto" : "btn-outline w-full sm:w-auto"}
            nada={toko.tutup ? "sukses" : "bahaya"}
            judul={toko.tutup ? "Buka toko kembali?" : "Tutup toko sementara?"}
            pesan={
              toko.tutup
                ? "Pelanggan langsung bisa menambah ke keranjang, checkout, dan membayar lagi."
                : "Website tetap bisa dibuka, tetapi tambah keranjang, checkout, pembayaran, dan persetujuan penawaran pesanan khusus dihentikan sampai toko dibuka lagi."
            }
            labelYa={toko.tutup ? "Ya, buka toko" : "Ya, tutup toko"}
          >
            {toko.tutup ? "Buka toko" : "Tutup toko (maintenance)"}
          </TombolKonfirmasi>
        </form>
      </section>

      {/* Hal yang menunggu tindakan — hanya muncul bila ada. */}
      {perhatian.length > 0 ? (
        <section aria-labelledby="judul-perhatian" className="flex flex-col gap-3 rounded-2xl border border-madu-300/60 bg-madu-100/50 p-4 md:p-5 lg:flex-row lg:items-center lg:gap-6">
          <h2 id="judul-perhatian" className="shrink-0 font-semibold text-kayu-950">Perlu perhatian</h2>
          <ul className="grid flex-1 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(17rem,1fr))]">
            {perhatian.map((p) => (
              <li key={p.teks}>
                <Link
                  href={p.href}
                  className="group flex h-full items-center gap-3 rounded-xl bg-white/80 px-3 py-2.5 text-sm ring-1 ring-kayu-100 transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md hover:ring-madu-300"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-madu-100 text-kayu-900">
                    <Icon name={p.ikon} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="font-display text-lg font-semibold text-kayu-950">{p.jumlah}</span> {p.teks}
                  </span>
                  <Icon name="panah" className="h-4 w-4 shrink-0 text-kayu-700 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="flex items-center gap-2 rounded-2xl bg-green-50 px-4 py-3 text-sm text-green-900 ring-1 ring-green-600/15">
          <Icon name="centang" className="h-4 w-4" /> Tidak ada yang menunggu tindakan. Semua pesanan, pertanyaan, dan pengaturan sudah ditangani.
        </p>
      )}

      {/* Angka utama bulan berjalan */}
      <section aria-label="Ringkasan bulan berjalan" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="kpi-utama">
          <p className="text-xs text-kayu-200">Pendapatan lunas bulan ini</p>
          <p className="mt-1 font-display text-[1.7rem] font-bold leading-tight text-madu-300">{formatRupiah(r.totalDibayar)}</p>
          {banding ? (
            <p className="mt-1 flex items-center gap-1 text-xs text-kayu-100">
              {banding.arah !== "tanpa" && (
                <span aria-hidden className={banding.arah === "naik" ? "text-green-300" : banding.arah === "turun" ? "text-red-300" : ""}>
                  {banding.arah === "naik" ? "▲" : banding.arah === "turun" ? "▼" : "■"}
                </span>
              )}
              {banding.teks}
            </p>
          ) : (
            <p className="mt-1 text-xs text-kayu-200">Termasuk biaya pengantaran {formatRupiah(r.totalOngkir)}</p>
          )}
        </div>
        <div className="card-pad">
          <p className="flex items-center gap-2 text-xs text-stone-500"><span className="kpi-ikon h-7 w-7" data-nada="proses"><Icon name="paket" className="h-4 w-4" aria-hidden /></span>Pesanan lunas bulan ini</p>
          <p className="mt-1 font-display text-2xl font-bold text-kayu-950">{r.jumlahPesanan}</p>
          <p className="mt-1 text-xs text-stone-500">{r.pengantaran} diantar, {r.pickup} diambil sendiri</p>
        </div>
        <div className="card-pad">
          <p className="flex items-center gap-2 text-xs text-stone-500"><span className="kpi-ikon h-7 w-7" data-nada="info"><Icon name="grafik" className="h-4 w-4" aria-hidden /></span>Rata-rata nilai pesanan</p>
          <p className="mt-1 font-display text-2xl font-bold text-kayu-950">{r.jumlahPesanan ? formatRupiah(Math.round(r.totalDibayar / r.jumlahPesanan)) : "–"}</p>
          <p className="mt-1 text-xs text-stone-500">Penjualan produk {formatRupiah(r.penjualanProduk)}</p>
        </div>
        <Link href="/admin/ulasan" className="card-pad group block transition hover:-translate-y-0.5 hover:shadow-md">
          <p className="flex items-center gap-2 text-xs text-stone-500"><span className="kpi-ikon h-7 w-7" data-nada="peringatan"><Icon name="bintang" className="h-4 w-4" aria-hidden /></span>Kepuasan pelanggan</p>
          <p className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-kayu-950">
            {ulasan.rata ? angkaDesimal(ulasan.rata) : "–"}
            {ulasan.rata ? <Stars value={ulasan.rata} /> : null}
          </p>
          <p className="mt-1 text-xs text-stone-500 group-hover:text-kayu-800">Dari {ulasan.total} ulasan. Lihat semua</p>
        </Link>
      </section>

      <GoogleLangsung />
      <Suspense fallback={<DataGoogleMemuat />}>
        <DataGoogleRingkas hrefLengkap="/superadmin/monitoring-seo" />
      </Suspense>
      <Suspense fallback={null}>
        <CatatanHarianRingkas hrefLengkap="/superadmin/monitoring-seo" />
      </Suspense>

      <GrafikPendapatan data={bulanan} judul="Pendapatan lunas 6 bulan terakhir" keterangan="Dihitung dari tanggal pembayaran dinyatakan lunas, termasuk biaya pengantaran." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Alur pesanan: jumlah per status, urut sesuai tahapan */}
        <section aria-labelledby="judul-alur" className="card-pad">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="judul-alur" className="h-section">Alur pesanan</h2>
            <span className="text-xs text-stone-500">{status.total} pesanan seluruh waktu</span>
          </div>
          <ol className="mt-4 space-y-1">
            {ALUR.map((s, i) => {
              const n = status.per(s);
              return (
                <li key={s}>
                  <Link href={`/admin/pesanan?status=${s}`} className="group flex items-center gap-3 rounded-xl px-2 py-2 text-sm transition-colors hover:bg-kayu-50">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${n > 0 ? "bg-kayu-800 text-white" : "bg-kayu-100 text-kayu-700"}`}>
                      {i + 1}
                    </span>
                    <span className="flex-1 text-kayu-950">{LABEL_STATUS_PESANAN[s]}</span>
                    <span className="font-display text-lg font-semibold tabular-nums text-kayu-950">{n}</span>
                    <Icon name="panah" className="h-3.5 w-3.5 text-kayu-600 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </Link>
                </li>
              );
            })}
          </ol>
          {status.per("dibatalkan") > 0 && (
            <Link href="/admin/pesanan?status=dibatalkan" className="mt-2 block px-2 text-xs text-stone-500 hover:text-kayu-800 hover:underline">
              {status.per("dibatalkan")} pesanan dibatalkan
            </Link>
          )}
        </section>

        {/* Produk terlaris dan ringkasan akun ditumpuk agar tingginya seimbang dengan alur pesanan. */}
        <div className="flex flex-col gap-6">
          {/* Produk terlaris dari pesanan lunas */}
          <section aria-labelledby="judul-terlaris" className="card-pad flex-1">
            <h2 id="judul-terlaris" className="h-section">Produk terlaris</h2>
            <p className="text-xs text-stone-500">Berdasarkan unit pada pesanan yang sudah lunas</p>
            {terlaris.length === 0 ? (
              <p className="mt-4 text-sm text-stone-600">Belum ada penjualan lunas. Produk terlaris muncul setelah pembayaran pertama dinyatakan lunas.</p>
            ) : (
              <ol className="mt-4 space-y-3">
                {terlaris.map((t) => (
                  <li key={t.id_produk}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <Link href={`/produk/${t.slug}`} target="_blank" className="min-w-0 truncate font-medium text-kayu-950 hover:underline">{t.nama_produk}</Link>
                      <span className="shrink-0 tabular-nums text-stone-600">{t.unit} unit</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-kayu-100">
                        <span className="batang-datar block h-full rounded-full bg-[#a86f1d]" style={{ width: `${(t.unit / maksTerlaris) * 100}%` }} />
                      </span>
                      <span className="w-24 shrink-0 text-right text-xs tabular-nums text-stone-500">{formatRupiah(t.pendapatan)}</span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
          {/* Akun */}
          <section aria-labelledby="judul-akun" className="card-pad">
            <h2 id="judul-akun" className="h-section">Akun</h2>
            <ul className="mt-3 divide-y divide-kayu-100 text-sm">
              <li>
                <Link href="/superadmin/karyawan" className="group flex items-center gap-3 py-3 transition-colors hover:text-kayu-800">
                  <Icon name="perisai" className="h-5 w-5 text-kayu-700" />
                  <span className="flex-1">Admin / karyawan</span>
                  <span className="font-display text-lg font-semibold">{akun?.admin ?? 0}</span>
                  <Icon name="panah" className="h-3.5 w-3.5 text-kayu-600 transition group-hover:translate-x-0.5" />
                </Link>
              </li>
              <li>
                <Link href="/superadmin/pelanggan" className="group flex items-center gap-3 py-3 transition-colors hover:text-kayu-800">
                  <Icon name="grup" className="h-5 w-5 text-kayu-700" />
                  <span className="flex-1">
                    Pelanggan
                    <span className="block text-xs text-stone-500">{akun?.google ?? 0} mendaftar lewat Google</span>
                  </span>
                  <span className="font-display text-lg font-semibold">{akun?.user ?? 0}</span>
                  <Icon name="panah" className="h-3.5 w-3.5 text-kayu-600 transition group-hover:translate-x-0.5" />
                </Link>
              </li>
            </ul>
          </section>
        </div>
      </div>

      {/* Aktivitas (paling sering dibaca) lebih lebar; kesiapan website di sampingnya. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <AktivitasTerbaru data={aktivitas} />
        {/* Kesiapan website */}
        <section id="kesiapan" aria-labelledby="judul-kesiapan" className="card-pad">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="judul-kesiapan" className="h-section">Kesiapan website</h2>
            <span className="text-xs text-stone-500">{kelengkapan.length - belumSiap.length} dari {kelengkapan.length} siap</span>
          </div>
          <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-kayu-100" aria-hidden>
            <span className="batang-datar block h-full rounded-full bg-green-600" style={{ width: `${((kelengkapan.length - belumSiap.length) / kelengkapan.length) * 100}%` }} />
          </span>
          <ul className="mt-3 space-y-2 text-sm">
            {kelengkapan.map((k) => (
              <li key={k.label} className="flex items-start gap-2">
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${k.siap ? "bg-green-100 text-green-800" : "bg-stone-100 text-stone-500"}`}
                >
                  <Icon name={k.siap ? "centang" : "jam"} className="h-3 w-3" />
                </span>
                <span>
                  <span className={k.siap ? "text-kayu-950" : "font-medium text-kayu-950"}>{k.label}</span>
                  <span className="sr-only">{k.siap ? ": sudah diatur." : ": belum diatur."}</span>
                  {!k.siap && <span className="block text-xs text-stone-500">{k.keterangan}</span>}
                </span>
              </li>
            ))}
          </ul>
          {belumSiap.length > 0 && (
            <Link href="/superadmin/pengaturan" className="btn-outline btn-sm mt-4">Lengkapi pengaturan</Link>
          )}
        </section>
      </div>
    </div>
  );
}
