import Link from "next/link";
import type { Metadata } from "next";
import { kirimPesanPelanggan, tanggapiPenawaran } from "@/actions/pesanan-khusus";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { PendingButton } from "@/components/ui/ConfirmButton";
import { Icon } from "@/components/ui/Icon";
import { Breadcrumb } from "@/components/ui/Ui";
import { getSession } from "@/lib/auth";
import { getPerusahaan } from "@/lib/data";
import { formatRupiah, formatTanggal, tautanWhatsApp } from "@/lib/format";
import {
  bolehAkses,
  getBalasan,
  getPesananKhusus,
  STATUS_PK,
  type StatusPK,
  tandaiDibacaPelanggan,
} from "@/lib/pesanan-khusus";

// [TAMBAHAN] Halaman status pesanan khusus: percakapan dengan admin, penawaran harga, dan persetujuan pelanggan.
export const metadata: Metadata = { title: "Status pesanan khusus", robots: { index: false, follow: false } };

const LANGKAH: { label: string; status: StatusPK[] }[] = [
  { label: "Terkirim", status: ["baru"] },
  { label: "Dibalas admin", status: ["dibalas"] },
  { label: "Penawaran harga", status: ["penawaran", "ditolak"] },
  { label: "Disetujui", status: ["disetujui"] },
  { label: "Selesai", status: ["selesai"] },
];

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
  const posisi = LANGKAH.findIndex((l) => l.status.includes(pk.status));
  const token = t ?? "";
  const waPerusahaan = tautanWhatsApp(perusahaan?.no_telepon, `Halo Jati Kembang, saya ingin menanyakan pesanan khusus ${pk.kode} (${pk.kebutuhan}).`);
  const tertutup = pk.status === "selesai";

  return (
    <div className="container-page max-w-4xl py-8">
      <Breadcrumb
        items={[
          { label: "Beranda", href: "/" },
          { label: user ? "Pesanan khusus saya" : "Pesanan khusus", href: "/pesanan-khusus" },
          { label: pk.kode },
        ]}
      />

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-stone-500">Pesanan khusus {pk.kode}</p>
          <h1 className="h-page">{pk.kebutuhan}</h1>
          <p className="mt-1 text-sm text-stone-600">Dikirim {formatTanggal(pk.dikirim_pada, true)} oleh {pk.nama}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${info.kelas}`} data-status-pk={pk.status}>{info.label}</span>
      </header>

      <ol className="mt-6 grid grid-cols-5 gap-1" aria-label="Tahapan pesanan khusus">
        {LANGKAH.map((l, i) => {
          const lewat = i < posisi || (i === posisi && pk.status !== "ditolak");
          return (
            <li key={l.label} className="min-w-0" aria-current={i === posisi ? "step" : undefined}>
              <div className={`h-1.5 rounded-full ${lewat ? "bg-kayu-700" : i === posisi ? "bg-madu-400" : "bg-kayu-100"}`} />
              <p className={`mt-1.5 truncate text-[11px] sm:text-xs ${i === posisi ? "font-semibold text-kayu-950" : "text-stone-500"}`}>{l.label}</p>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 rounded-xl bg-kayu-50 px-4 py-3 text-sm text-kayu-900">{info.ket}</p>

      {!user && (
        <p className="mt-3 text-xs text-stone-500">
          Simpan tautan halaman ini (bookmark) untuk membuka balasan admin. Anda juga bisa mencarinya kembali di{" "}
          <Link href="/pesanan-khusus" className="link">Lacak pesanan khusus</Link> dengan kode <strong>{pk.kode}</strong> dan nomor HP Anda.
        </p>
      )}

      {pk.harga_penawaran != null && (
        <section className="card mt-6 overflow-hidden" aria-labelledby="judul-penawaran" id="penawaran">
          <div className="sidebar-jati px-5 py-4 text-kayu-50">
            <h2 id="judul-penawaran" className="text-sm font-semibold text-madu-300">Penawaran harga dari Jati Kembang</h2>
            <p className="mt-1 font-display text-3xl" data-harga-penawaran>{formatRupiah(pk.harga_penawaran)}</p>
            {pk.estimasi_pengerjaan && <p className="mt-1 text-sm text-kayu-100">Estimasi pengerjaan: {pk.estimasi_pengerjaan}</p>}
          </div>
          {pk.status === "penawaran" ? (
            <div className="flex flex-wrap items-start gap-3 px-5 py-4">
              <form action={tanggapiPenawaran}>
                <input type="hidden" name="kode" value={pk.kode} />
                <input type="hidden" name="t" value={token} />
                <input type="hidden" name="keputusan" value="setuju" />
                <PendingButton className="btn-primary">Setujui penawaran</PendingButton>
              </form>
              <details className="group">
                <summary className="btn-outline cursor-pointer list-none">Tolak penawaran</summary>
                <form action={tanggapiPenawaran} className="mt-3 w-full max-w-sm space-y-2">
                  <input type="hidden" name="kode" value={pk.kode} />
                  <input type="hidden" name="t" value={token} />
                  <input type="hidden" name="keputusan" value="tolak" />
                  <label htmlFor="alasan" className="label">Alasan (opsional)</label>
                  <textarea id="alasan" name="alasan" rows={2} maxLength={500} placeholder="Mis. harga di atas anggaran, ingin ukuran lain…" className="input" />
                  <PendingButton className="btn-danger-halus btn-sm">Kirim penolakan</PendingButton>
                </form>
              </details>
              <p className="w-full text-xs text-stone-500">
                Pembayaran (DP/pelunasan) pesanan khusus dibicarakan langsung dengan admin setelah penawaran disetujui.
              </p>
            </div>
          ) : (
            <p className="px-5 py-3 text-sm text-stone-600">
              {pk.status === "disetujui" ? "Anda sudah menyetujui penawaran ini." : pk.status === "ditolak" ? "Anda menolak penawaran ini." : "Penawaran terakhir."}
            </p>
          )}
        </section>
      )}

      <section className="mt-8" aria-labelledby="judul-percakapan">
        <h2 id="judul-percakapan" className="h-section">Percakapan</h2>
        <ol className="mt-4 space-y-4">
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
            <li className="rounded-xl border border-dashed border-kayu-200 px-4 py-3 text-sm text-stone-500">
              Belum ada balasan admin. Biasanya dibalas pada jam kerja; admin juga dapat menghubungi nomor {pk.no_hp}.
            </li>
          )}
        </ol>

        {tertutup ? (
          <p className="mt-6 text-sm text-stone-600">
            Percakapan sudah ditutup. Ada kebutuhan lain? <Link href="/tentang-kontak#tanya" className="link">Kirim pesanan khusus baru</Link>.
          </p>
        ) : (
          <ActionForm action={kirimPesanPelanggan} className="card-pad mt-6 space-y-3" resetOnSuccess>
            <input type="hidden" name="kode" value={pk.kode} />
            <input type="hidden" name="t" value={token} />
            <label htmlFor="isi" className="label">Kirim pesan ke admin</label>
            <textarea id="isi" name="isi" rows={3} maxLength={2000} required placeholder="Mis. ukuran berubah menjadi 14 × 14 cm, jumlah 6 buah…" className="input" />
            <FieldError name="isi" />
            <div className="flex flex-wrap items-center gap-3">
              <SubmitButton pendingText="Mengirim…">Kirim pesan</SubmitButton>
              {waPerusahaan && (
                <a href={waPerusahaan} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm gap-1.5">
                  <Icon name="chat" className="h-4 w-4 text-green-700" /> Chat WhatsApp toko
                </a>
              )}
            </div>
          </ActionForm>
        )}
      </section>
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
