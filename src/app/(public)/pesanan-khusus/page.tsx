import Link from "next/link";
import type { Metadata } from "next";
import { lacakPesananKhusus } from "@/actions/pesanan-khusus";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { Icon } from "@/components/ui/Icon";
import { Breadcrumb } from "@/components/ui/Ui";
import { ProgresPK } from "@/components/ProgresPK";
import { getSession } from "@/lib/auth";
import { formatRupiah, formatTanggal } from "@/lib/format";
import { getPesananKhususUser, LANGKAH_PK, posisiLangkahPK, STATUS_PK } from "@/lib/pesanan-khusus";

// [TAMBAHAN] Daftar pesanan khusus milik pelanggan yang login + pencarian dengan kode & nomor HP untuk tamu.
// Tata letak: daftar di kiri, panel "cara kerja" dan pencarian kode di kanan (di HP tersusun ke bawah).
export const metadata: Metadata = { title: "Pesanan khusus saya", robots: { index: false, follow: false } };

const CARA_KERJA = [
  { judul: "Kirim ukuran dan kebutuhan", isi: "Tulis ukuran, jumlah, dan model yang Anda inginkan." },
  { judul: "Admin membalas", isi: "Admin bertanya bila ada yang kurang jelas, lewat percakapan di halaman pesanan." },
  { judul: "Terima penawaran harga", isi: "Harga dan perkiraan lama pengerjaan dikirim ke halaman pesanan Anda." },
  { judul: "Setujui, lalu dikerjakan", isi: "Setelah Anda setuju, admin menghubungi Anda untuk DP dan jadwal." },
];

export default async function PesananKhususPage() {
  const user = await getSession("user");
  const daftar = user ? await getPesananKhususUser(user.id) : [];
  const adaBalasanBaru = daftar.filter((pk) => pk.belum_dibaca_pelanggan === 1).length;

  return (
    <div className="container-page py-8">
      <Breadcrumb items={[{ label: "Beranda", href: "/" }, { label: user ? "Pesanan khusus saya" : "Pesanan khusus" }]} />

      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-kayu-100 pb-6">
        <div className="max-w-2xl">
          <h1 className="h-page">{user ? "Pesanan khusus saya" : "Lacak pesanan khusus"}</h1>
          <p className="mt-2 text-stone-600">
            Pesanan dengan ukuran atau model sesuai kebutuhan Anda. Balasan admin, penawaran harga, dan statusnya ada di sini.
          </p>
        </div>
        <Link href="/tentang-kontak#tanya" className="btn-accent">
          <Icon name="penggaris" className="h-4 w-4" /> Kirim pesanan khusus baru
        </Link>
      </header>

      <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          {user ? (
            <section aria-labelledby="judul-daftar">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="judul-daftar" className="h-section">
                  {daftar.length > 0 ? `${daftar.length} pesanan khusus` : "Belum ada pesanan khusus"}
                </h2>
                {adaBalasanBaru > 0 && (
                  <p className="text-sm font-semibold text-red-700">{adaBalasanBaru} punya balasan baru dari admin</p>
                )}
              </div>

              {daftar.length === 0 ? (
                <div className="mt-4 rounded-[1.5rem] bg-madu-100/70 px-6 py-10 text-center sm:px-10">
                  <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-kayu-700 shadow-serat-sm">
                    <Icon name="penggaris" className="h-6 w-6" />
                  </span>
                  <p className="mt-4 font-display text-2xl font-semibold text-kayu-950">Butuh ukuran yang tidak ada di katalog?</p>
                  <p className="mx-auto mt-2 max-w-md text-stone-700">
                    Kirim ukuran dan kebutuhan Anda. Balasan dan penawaran harga dari admin akan muncul di halaman ini.
                  </p>
                  <Link href="/tentang-kontak#tanya" className="btn-dark mt-6">Kirim ukuran</Link>
                </div>
              ) : (
                <ul className="mt-4 space-y-3">
                  {daftar.map((pk) => {
                    const s = STATUS_PK[pk.status];
                    const tahap = LANGKAH_PK[posisiLangkahPK(pk.status)];
                    const baru = pk.belum_dibaca_pelanggan === 1;
                    return (
                      <li key={pk.id_pertanyaan}>
                        <Link
                          href={`/pesanan-khusus/${encodeURIComponent(pk.kode)}`}
                          className={`group block rounded-[1.25rem] border bg-white p-5 transition-[border-color,box-shadow] duration-200 hover:shadow-serat-sm sm:p-6 ${
                            baru ? "border-madu-400" : "border-kayu-100 hover:border-kayu-300"
                          }`}
                          data-kode-pk={pk.kode}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-stone-500">
                                <span className="font-semibold text-kayu-800">{pk.kode}</span>, diperbarui {formatTanggal(pk.diperbarui_pada, true)}
                              </p>
                              <p className="mt-1 truncate font-display text-xl font-semibold text-kayu-950 group-hover:text-kayu-700">{pk.kebutuhan}</p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              {baru && <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-semibold text-white">Balasan baru</span>}
                              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.kelas}`}>{s.label}</span>
                            </div>
                          </div>

                          <div className="mt-4 grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                            <div>
                              <ProgresPK status={pk.status} />
                              <p className="mt-2 text-xs text-stone-500">Tahap sekarang: {tahap?.label}</p>
                            </div>
                            {pk.harga_penawaran != null && (
                              <p className="text-right">
                                <span className="block text-xs text-stone-500">Penawaran</span>
                                <span className="font-display text-xl font-semibold tabular-nums text-kayu-900">{formatRupiah(pk.harga_penawaran)}</span>
                              </p>
                            )}
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ) : (
            <section className="rounded-[1.5rem] border border-kayu-100 bg-white p-6 sm:p-8" aria-labelledby="judul-lacak">
              <h2 id="judul-lacak" className="h-section">Cari dengan kode pesanan khusus</h2>
              <p className="mt-1 text-stone-600">Masukkan kode dan nomor HP yang Anda isi saat mengirim pesanan khusus.</p>
              <FormLacak />
              <p className="mt-5 border-t border-kayu-100 pt-4 text-sm text-stone-600">
                Punya akun? <Link href="/masuk?next=/pesanan-khusus" className="link">Masuk</Link> agar pesanan khusus berikutnya tersimpan otomatis.
              </p>
            </section>
          )}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24">
          <section className="rounded-[1.5rem] bg-kayu-900 p-6 text-kayu-50" aria-labelledby="judul-cara-pk">
            <h2 id="judul-cara-pk" className="font-display text-xl font-semibold text-white">Cara kerja pesanan khusus</h2>
            <ol className="mt-4 space-y-4">
              {CARA_KERJA.map((c, i) => (
                <li key={c.judul} className="flex gap-3">
                  <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-madu-400 text-xs font-semibold tabular-nums text-kayu-950">
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{c.judul}</p>
                    <p className="mt-0.5 text-sm text-kayu-200">{c.isi}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {user && (
            <section className="rounded-[1.5rem] border border-kayu-100 bg-white p-6" aria-labelledby="judul-lacak">
              <h2 id="judul-lacak" className="font-display text-lg font-semibold text-kayu-950">Cari pesanan khusus lain</h2>
              <p className="mt-1 text-sm text-stone-600">Untuk pesanan yang dikirim tanpa masuk akun.</p>
              <FormLacak ringkas />
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

/** Pencarian pesanan khusus dengan kode + nomor HP. `ringkas`: kolom bertumpuk untuk panel samping. */
function FormLacak({ ringkas = false }: { ringkas?: boolean }) {
  return (
    <ActionForm action={lacakPesananKhusus} className={`mt-4 grid gap-3 ${ringkas ? "" : "sm:grid-cols-[1fr_1fr_auto] sm:items-end"}`}>
      <div>
        <label htmlFor="l-kode" className="label">Kode</label>
        <input id="l-kode" name="kode" required placeholder="PK-7F3K9Q" autoCapitalize="characters" className="input uppercase" />
        <FieldError name="kode" />
      </div>
      <div>
        <label htmlFor="l-hp" className="label">Nomor HP</label>
        <input id="l-hp" name="no_hp" type="tel" required className="input" />
        <FieldError name="no_hp" />
      </div>
      <SubmitButton pendingText="Mencari…">Cari</SubmitButton>
    </ActionForm>
  );
}
