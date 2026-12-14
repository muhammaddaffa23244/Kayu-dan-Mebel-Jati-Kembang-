import Link from "next/link";
import type { Metadata } from "next";
import { lacakPesananKhusus } from "@/actions/pesanan-khusus";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { Breadcrumb, EmptyState } from "@/components/ui/Ui";
import { getSession } from "@/lib/auth";
import { formatRupiah, formatTanggal } from "@/lib/format";
import { getPesananKhususUser, STATUS_PK } from "@/lib/pesanan-khusus";

// [TAMBAHAN] Daftar pesanan khusus milik pelanggan yang login + pencarian dengan kode & nomor HP untuk tamu.
export const metadata: Metadata = { title: "Pesanan khusus saya", robots: { index: false, follow: false } };

export default async function PesananKhususPage() {
  const user = await getSession("user");
  const daftar = user ? await getPesananKhususUser(user.id) : [];

  return (
    <div className="container-page max-w-4xl py-8">
      <Breadcrumb items={[{ label: "Beranda", href: "/" }, { label: user ? "Pesanan khusus saya" : "Pesanan khusus" }]} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-page">{user ? "Pesanan khusus saya" : "Lacak pesanan khusus"}</h1>
          <p className="mt-1 text-sm text-stone-600">Pesanan dengan ukuran atau model sesuai kebutuhan (job order): balasan, penawaran harga, dan status.</p>
        </div>
        <Link href="/tentang-kontak#tanya" className="btn-primary btn-sm">Kirim pesanan khusus baru</Link>
      </div>

      {user && (
        <section className="mt-6" aria-label="Daftar pesanan khusus">
          {daftar.length === 0 ? (
            <EmptyState title="Belum ada pesanan khusus." icon="penggaris">
              Butuh ukuran yang tidak ada di katalog? <Link href="/tentang-kontak#tanya" className="link">Kirim ukuran dan kebutuhan Anda</Link>.
            </EmptyState>
          ) : (
            <ul className="space-y-3">
              {daftar.map((pk) => {
                const s = STATUS_PK[pk.status];
                return (
                  <li key={pk.id_pertanyaan}>
                    <Link
                      href={`/pesanan-khusus/${encodeURIComponent(pk.kode)}`}
                      className="card-pad flex flex-wrap items-center justify-between gap-3 transition hover:-translate-y-0.5 hover:shadow-md"
                      data-kode-pk={pk.kode}
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-stone-500">{pk.kode} · diperbarui {formatTanggal(pk.diperbarui_pada, true)}</p>
                        <p className="truncate font-semibold text-kayu-950">{pk.kebutuhan}</p>
                        {pk.harga_penawaran != null && <p className="text-sm text-stone-600">Penawaran {formatRupiah(pk.harga_penawaran)}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        {pk.belum_dibaca_pelanggan === 1 && (
                          <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">Balasan baru</span>
                        )}
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.kelas}`}>{s.label}</span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <section className={`card-pad ${user ? "mt-10" : "mt-6"} max-w-xl`} aria-labelledby="judul-lacak">
        <h2 id="judul-lacak" className="h-section">{user ? "Cari pesanan khusus lain" : "Cari dengan kode pesanan khusus"}</h2>
        <p className="mt-1 text-sm text-stone-600">
          Masukkan kode (contoh: PK-7F3K9Q) dan nomor HP yang Anda isi saat mengirim pesanan khusus.
          {!user && (
            <>
              {" "}Punya akun? <Link href="/masuk?next=/pesanan-khusus" className="link">Masuk</Link> agar pesanan khusus berikutnya tersimpan otomatis.
            </>
          )}
        </p>
        <ActionForm action={lacakPesananKhusus} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor="l-kode" className="label">Kode</label>
            <input id="l-kode" name="kode" required placeholder="PK-…" autoCapitalize="characters" className="input uppercase" />
            <FieldError name="kode" />
          </div>
          <div>
            <label htmlFor="l-hp" className="label">Nomor HP</label>
            <input id="l-hp" name="no_hp" type="tel" required className="input" />
            <FieldError name="no_hp" />
          </div>
          <SubmitButton pendingText="Mencari…">Cari</SubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}
