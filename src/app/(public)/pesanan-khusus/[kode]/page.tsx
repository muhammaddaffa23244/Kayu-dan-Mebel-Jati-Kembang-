import Link from "next/link";
import type { Metadata } from "next";
import { kirimPesanPelanggan, tanggapiPenawaran } from "@/actions/pesanan-khusus";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { TombolKonfirmasi } from "@/components/ui/ConfirmButton";
import { Icon } from "@/components/ui/Icon";
import { Breadcrumb } from "@/components/ui/Ui";
import { ProgresPK } from "@/components/ProgresPK";
import { getSession } from "@/lib/auth";
import { getPerusahaan } from "@/lib/data";
import { formatRupiah, formatTanggal, tautanWhatsApp } from "@/lib/format";
import {
  bolehAkses,
  getBalasan,
  getPesananKhusus,
  STATUS_PK,
  tandaiDibacaPelanggan,
} from "@/lib/pesanan-khusus";

// [TAMBAHAN] Halaman status pesanan khusus: percakapan dengan admin, penawaran harga, dan persetujuan pelanggan.
export const metadata: Metadata = { title: "Status pesanan khusus", robots: { index: false, follow: false } };

export default async function StatusPesananKhusus({
  params,
  searchParams,
}: {
  params: Promise<{ kode: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const [{ kode }, { t }] = await Promise.all([params, searchParams]);
  const [pk, user] = await Promise.all([getPesananKhusus(decodeURIComponent(kode)), getSession("user")]);

  if (!pk || !bolehAkses(pk, t, user?.id)) {
    return (
      <div className="container-page max-w-xl py-14">
        <div className="card-pad text-center">
          <Icon name="chat" className="mx-auto h-10 w-10 text-kayu-500" />
          <h1 className="h-page mt-3">Pesanan khusus tidak ditemukan</h1>
          <p className="mt-2 text-sm text-stone-600">
            Tautan tidak lengkap atau sudah tidak berlaku. Cari pesanan khusus Anda dengan kode dan nomor HP yang dipakai saat mengirim.
          </p>
          <Link href="/pesanan-khusus" className="btn-primary mt-5 inline-flex">Lacak pesanan khusus</Link>
        </div>
      </div>
    );
  }

  const [balasan, perusahaan] = await Promise.all([getBalasan(pk.id_pertanyaan), getPerusahaan()]);
  if (pk.belum_dibaca_pelanggan) await tandaiDibacaPelanggan(pk.id_pertanyaan);

  const info = STATUS_PK[pk.status];
  const token = t ?? "";
  const waPerusahaan = tautanWhatsApp(perusahaan?.no_telepon, `Halo Jati Kembang, saya ingin menanyakan pesanan khusus ${pk.kode} (${pk.kebutuhan}).`);
  const tertutup = pk.status === "selesai";

  return (
    <div className="container-page py-8">
      <Breadcrumb
        items={[
          { label: "Beranda", href: "/" },
          { label: user ? "Pesanan khusus saya" : "Pesanan khusus", href: "/pesanan-khusus" },
          { label: pk.kode },
        ]}
      />

      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-kayu-100 pb-6">
        <div className="min-w-0 max-w-3xl">
          <p className="text-sm font-semibold text-kayu-700">Pesanan khusus {pk.kode}</p>
          <h1 className="h-page mt-1">{pk.kebutuhan}</h1>
          <p className="mt-2 text-sm text-stone-600">Dikirim {formatTanggal(pk.dikirim_pada, true)} oleh {pk.nama}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${info.kelas}`} data-status-pk={pk.status}>{info.label}</span>
      </header>

      <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        {/* Panel samping: tahapan, penawaran harga, kontak. Di HP tampil lebih dulu karena berisi tindakan penting. */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:order-last">
          <section className="rounded-[1.5rem] border border-kayu-100 bg-white p-6" aria-labelledby="judul-tahap">
            <h2 id="judul-tahap" className="font-display text-lg font-semibold text-kayu-950">Tahapan</h2>
            <div className="mt-4">
              <ProgresPK status={pk.status} bentuk="tegak" />
            </div>
            <p className="mt-5 rounded-xl bg-kayu-50 px-4 py-3 text-sm text-kayu-900">{info.ket}</p>
          </section>

          {pk.harga_penawaran != null && (
            <section className="overflow-hidden rounded-[1.5rem] bg-kayu-900 text-kayu-50" aria-labelledby="judul-penawaran" id="penawaran">
              <div className="px-6 pb-5 pt-6">
                <h2 id="judul-penawaran" className="text-sm font-semibold text-madu-300">Penawaran harga dari Jati Kembang</h2>
                <p className="mt-1 font-display text-3xl font-semibold tabular-nums text-white" data-harga-penawaran>{formatRupiah(pk.harga_penawaran)}</p>
                {pk.estimasi_pengerjaan && <p className="mt-1 text-sm text-kayu-200">Perkiraan pengerjaan: {pk.estimasi_pengerjaan}</p>}
              </div>
              {pk.status === "penawaran" ? (
                <div className="space-y-3 border-t border-white/10 bg-kayu-950/40 px-6 py-5">
                  <form action={tanggapiPenawaran}>
                    <input type="hidden" name="kode" value={pk.kode} />
                    <input type="hidden" name="t" value={token} />
                    <input type="hidden" name="keputusan" value="setuju" />
                    <TombolKonfirmasi
                      className="btn-accent w-full"
                      nada="sukses"
                      judul={`Setujui penawaran ${formatRupiah(pk.harga_penawaran)}?`}
                      pesan="Admin akan menghubungi Anda untuk DP dan pelunasan. Setelah disetujui, penawaran tidak bisa ditolak lagi dari halaman ini."
                      labelYa="Ya, setujui"
                    >
                      Setujui penawaran
                    </TombolKonfirmasi>
                  </form>
                  <details className="group">
                    <summary className="btn-light w-full cursor-pointer list-none">Tolak penawaran</summary>
                    <form action={tanggapiPenawaran} className="mt-3 space-y-2">
                      <input type="hidden" name="kode" value={pk.kode} />
                      <input type="hidden" name="t" value={token} />
                      <input type="hidden" name="keputusan" value="tolak" />
                      <label htmlFor="alasan" className="text-sm font-semibold text-kayu-100">Alasan (opsional)</label>
                      <textarea id="alasan" name="alasan" rows={2} maxLength={500} placeholder="Mis. harga di atas anggaran, ingin ukuran lain…" className="input" />
                      <TombolKonfirmasi
                        className="btn-danger-halus btn-sm"
                        judul="Tolak penawaran ini?"
                        pesan="Alasan Anda dikirim ke admin. Penawaran yang sudah ditolak tidak bisa disetujui lagi dari halaman ini."
                        labelYa="Ya, tolak penawaran"
                      >
                        Kirim penolakan
                      </TombolKonfirmasi>
                    </form>
                  </details>
                  <p className="text-xs text-kayu-300">DP dan pelunasan dibicarakan langsung dengan admin setelah penawaran disetujui.</p>
                </div>
              ) : (
                <p className="border-t border-white/10 px-6 py-4 text-sm text-kayu-200">
                  {pk.status === "disetujui" ? "Anda sudah menyetujui penawaran ini." : pk.status === "ditolak" ? "Anda menolak penawaran ini." : "Penawaran terakhir."}
                </p>
              )}
            </section>
          )}

          {waPerusahaan && (
            <a href={waPerusahaan} target="_blank" rel="noopener noreferrer" className="btn-outline w-full gap-1.5">
              <Icon name="chat" className="h-4 w-4 text-green-700" /> Tanya lewat WhatsApp toko
            </a>
          )}

          {!user && (
            <p className="text-xs leading-relaxed text-stone-500">
              Simpan tautan halaman ini (bookmark) untuk membuka balasan admin. Anda juga bisa mencarinya kembali di{" "}
              <Link href="/pesanan-khusus" className="link">Lacak pesanan khusus</Link> dengan kode <strong>{pk.kode}</strong> dan nomor HP Anda.
            </p>
          )}
        </aside>

        <section className="min-w-0" aria-labelledby="judul-percakapan">
          <h2 id="judul-percakapan" className="h-section">Percakapan dengan admin</h2>
          <ol className="mt-5 space-y-4 rounded-[1.5rem] bg-stone-100/80 p-4 sm:p-6">
            <Gelembung dariPelanggan nama={pk.nama} waktu={pk.dikirim_pada}>
              <p className="font-semibold">{pk.kebutuhan}</p>
              <p className="mt-1 whitespace-pre-line">{pk.detail}</p>
            </Gelembung>
            {balasan.map((b) => (
              <Gelembung key={b.id_balasan} dariPelanggan={b.pengirim === "pelanggan"} nama={b.pengirim === "admin" ? `Admin Jati Kembang (${b.nama_pengirim})` : b.nama_pengirim} waktu={b.dikirim_pada}>
                <p className="whitespace-pre-line">{b.isi}</p>
              </Gelembung>
            ))}
            {balasan.every((b) => b.pengirim !== "admin") && (
              <li className="rounded-xl border border-dashed border-kayu-300 bg-white/60 px-4 py-3 text-sm text-stone-600">
                Belum ada balasan admin. Biasanya dibalas pada jam kerja; admin juga dapat menghubungi nomor {pk.no_hp}.
              </li>
            )}
          </ol>

          {tertutup ? (
            <p className="mt-6 text-sm text-stone-600">
              Percakapan sudah ditutup. Ada kebutuhan lain? <Link href="/tentang-kontak#tanya" className="link">Kirim pesanan khusus baru</Link>.
            </p>
          ) : (
            <ActionForm action={kirimPesanPelanggan} className="mt-4 space-y-3 rounded-[1.5rem] border border-kayu-100 bg-white p-5 sm:p-6" resetOnSuccess>
              <input type="hidden" name="kode" value={pk.kode} />
              <input type="hidden" name="t" value={token} />
              <label htmlFor="isi" className="label">Kirim pesan ke admin</label>
              <textarea id="isi" name="isi" rows={3} maxLength={2000} required placeholder="Mis. ukuran berubah menjadi 14 × 14 cm, jumlah 6 buah…" className="input" />
              <FieldError name="isi" />
              <SubmitButton pendingText="Mengirim…">Kirim pesan</SubmitButton>
            </ActionForm>
          )}
        </section>
      </div>
    </div>
  );
}

function Gelembung({ dariPelanggan, nama, waktu, children }: { dariPelanggan: boolean; nama: string; waktu: Date; children: React.ReactNode }) {
  return (
    <li className={`flex ${dariPelanggan ? "justify-end" : "justify-start"}`} data-pengirim={dariPelanggan ? "pelanggan" : "admin"}>
      <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm shadow-sm sm:max-w-[75%] ${dariPelanggan ? "rounded-br-md bg-kayu-800 text-kayu-50" : "rounded-bl-md border border-kayu-100 bg-white text-stone-800"}`}>
        <p className={`mb-1 text-xs ${dariPelanggan ? "text-kayu-200" : "text-stone-500"}`}>
          {nama} · {formatTanggal(waktu, true)}
        </p>
        {children}
      </div>
    </li>
  );
}
