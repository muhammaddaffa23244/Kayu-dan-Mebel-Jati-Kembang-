import Link from "next/link";
import { notFound } from "next/navigation";
import { balasPesananKhusus, tandaiDitindaklanjuti, ubahStatusPesananKhusus } from "@/actions/pesanan-khusus";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { PendingButton, TombolKonfirmasi } from "@/components/ui/ConfirmButton";
import { KontakCepat } from "@/components/ui/KontakCepat";
import { Icon } from "@/components/ui/Icon";
import { queryOne } from "@/lib/db";
import { formatRupiah, formatTanggal } from "@/lib/format";
import { getBalasan, getPesananKhususById, KET_ADMIN_PK, STATUS_PK, tautanStatusPK } from "@/lib/pesanan-khusus";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Detail pesanan khusus" };

// [TAMBAHAN] Detail pesanan khusus: percakapan dengan pelanggan, balasan, penawaran harga, dan status.
export default async function DetailPesananKhusus({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pk = await getPesananKhususById(Number(id));
  if (!pk) notFound();
  const [balasan, akun] = await Promise.all([
    getBalasan(pk.id_pertanyaan),
    pk.id_user ? queryOne<{ nama: string; email: string }>(`SELECT nama, email FROM "user" WHERE id_user = ?`, [pk.id_user]) : null,
  ]);
  const s = STATUS_PK[pk.status];
  const tautan = tautanStatusPK(pk);
  const pesanWa =
    pk.status === "penawaran" && pk.harga_penawaran != null
      ? `Halo ${pk.nama}, penawaran harga untuk pesanan khusus ${pk.kode} (${pk.kebutuhan}) dari Jati Kembang: ${formatRupiah(pk.harga_penawaran)}${pk.estimasi_pengerjaan ? `, estimasi ${pk.estimasi_pengerjaan}` : ""}. Detail dan persetujuan: ${tautan}`
      : `Halo ${pk.nama}, admin Jati Kembang sudah membalas pesanan khusus ${pk.kode} (${pk.kebutuhan}). Lihat balasannya di: ${tautan}`;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/pertanyaan" className="link inline-flex items-center gap-1 text-sm"><Icon name="panah" className="h-4 w-4 rotate-180" aria-hidden /> Semua pesanan khusus</Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-stone-500">{pk.kode} · dikirim {formatTanggal(pk.dikirim_pada, true)}</p>
            <h1 className="h-page">{pk.kebutuhan}</h1>
          </div>
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${s.kelas}`} data-status-pk={pk.status} data-kop-aksi>{s.label}</span>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="judul-percakapan" className="min-w-0">
          <h2 id="judul-percakapan" className="h-section">Percakapan</h2>
          <ol className="mt-3 space-y-3">
            <Pesan dariAdmin={false} nama={pk.nama} waktu={pk.dikirim_pada}>
              <p className="font-semibold">{pk.kebutuhan}</p>
              <p className="mt-1 whitespace-pre-line">{pk.detail}</p>
            </Pesan>
            {balasan.map((b) => (
              <Pesan key={b.id_balasan} dariAdmin={b.pengirim === "admin"} nama={b.pengirim === "admin" ? `${b.nama_pengirim} (admin)` : b.nama_pengirim} waktu={b.dikirim_pada}>
                <p className="whitespace-pre-line">{b.isi}</p>
              </Pesan>
            ))}
          </ol>

          {pk.status === "selesai" ? (
            <div className="card-pad mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
              <p className="text-stone-600">Pesanan khusus sudah selesai. Buka kembali bila pelanggan perlu dibalas lagi.</p>
              <form action={ubahStatusPesananKhusus}>
                <input type="hidden" name="id_pertanyaan" value={pk.id_pertanyaan} />
                <input type="hidden" name="aksi" value="buka" />
                <PendingButton className="btn-outline btn-sm">Buka kembali</PendingButton>
              </form>
            </div>
          ) : (
            <ActionForm action={balasPesananKhusus} className="card-pad mt-5 space-y-4">
              <input type="hidden" name="id_pertanyaan" value={pk.id_pertanyaan} />
              <div>
                <label htmlFor="isi" className="label">Balasan untuk {pk.nama}</label>
                <textarea id="isi" name="isi" rows={4} maxLength={2000} placeholder="Mis. ukuran 14 × 14 bisa kami buat dari kayu jati grade A…" className="input" />
                <FieldError name="isi" />
              </div>
              <details className="rounded-xl border border-kayu-100 bg-kayu-50/60 px-4 py-3" open={pk.status === "baru" || pk.status === "ditolak"}>
                <summary className="cursor-pointer text-sm font-semibold text-kayu-900">Sertakan penawaran harga (opsional)</summary>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="harga" className="label">Harga penawaran (Rp)</label>
                    <input id="harga" name="harga" inputMode="numeric" data-format="rupiah" autoComplete="off" placeholder="2.500.000" className="input" />
                    <FieldError name="harga" />
                  </div>
                  <div>
                    <label htmlFor="estimasi" className="label">Estimasi pengerjaan</label>
                    <input id="estimasi" name="estimasi" maxLength={100} placeholder="14 hari kerja" className="input" />
                    <FieldError name="estimasi" />
                  </div>
                </div>
                <p className="hint mt-2">Pelanggan dapat menyetujui atau menolak penawaran langsung di halaman statusnya.</p>
              </details>
              <SubmitButton pendingText="Mengirim…">Kirim balasan</SubmitButton>
            </ActionForm>
          )}
        </section>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <section className="card-pad space-y-3 text-sm" aria-labelledby="judul-penanya">
            <h2 id="judul-penanya" className="h-section">Penanya</h2>
            <dl className="space-y-1">
              <div className="flex gap-2"><dt className="w-16 shrink-0 text-stone-500">Nama</dt><dd>{pk.nama}</dd></div>
              <div className="flex gap-2"><dt className="w-16 shrink-0 text-stone-500">HP</dt><dd>{pk.no_hp}</dd></div>
              {pk.email && <div className="flex gap-2"><dt className="w-16 shrink-0 text-stone-500">Email</dt><dd className="break-all">{pk.email}</dd></div>}
              <div className="flex gap-2"><dt className="w-16 shrink-0 text-stone-500">Akun</dt><dd>{akun ? `Pelanggan terdaftar (${akun.email})` : "Tamu (tanpa akun)"}</dd></div>
            </dl>
            <div>
              <p className="mb-2 text-xs text-stone-500">Kabari pelanggan beserta tautan halaman statusnya:</p>
              <KontakCepat noHp={pk.no_hp} email={pk.email} subjek={`Pesanan khusus ${pk.kode} - Jati Kembang`} pesan={pesanWa} />
            </div>
            <details className="text-xs">
              <summary className="cursor-pointer text-stone-500">Tautan halaman status pelanggan</summary>
              <p className="mt-1 break-all rounded-lg bg-kayu-50 p-2 font-mono">{tautan}</p>
            </details>
          </section>

          {pk.harga_penawaran != null && (
            <section className="card-pad text-sm">
              <h2 className="h-section">Penawaran terakhir</h2>
              <p className="mt-1 font-display text-2xl text-kayu-950">{formatRupiah(pk.harga_penawaran)}</p>
              {pk.estimasi_pengerjaan && <p className="text-stone-600">Estimasi {pk.estimasi_pengerjaan}</p>}
              <p className="mt-2 text-xs text-stone-500">{KET_ADMIN_PK[pk.status]}</p>
            </section>
          )}

          <section className="card-pad space-y-2 text-sm">
            <h2 className="h-section">Tindak lanjut</h2>
            {pk.harga_penawaran == null && <p className="text-xs text-stone-500">{KET_ADMIN_PK[pk.status]}</p>}
            {pk.status !== "selesai" && (
              <form action={ubahStatusPesananKhusus}>
                <input type="hidden" name="id_pertanyaan" value={pk.id_pertanyaan} />
                <input type="hidden" name="aksi" value="selesai" />
                <TombolKonfirmasi
                  className="btn-outline btn-sm w-full"
                  nada="sukses"
                  judul="Tandai pesanan khusus ini selesai?"
                  pesan="Kolom balasan admin ditutup. Pastikan pertanyaan pelanggan sudah terjawab; bila perlu membalas lagi, tekan Buka kembali."
                  labelYa="Ya, tandai selesai"
                >
                  <Icon name="centang" className="h-4 w-4" /> Tandai selesai
                </TombolKonfirmasi>
              </form>
            )}
            <form action={tandaiDitindaklanjuti}>
              <input type="hidden" name="id_pertanyaan" value={pk.id_pertanyaan} />
              <PendingButton className="btn-outline btn-sm w-full">
                {pk.sudah_ditanggapi ? "Tandai perlu ditanggapi" : "Sudah ditindaklanjuti lewat telepon/WA"}
              </PendingButton>
            </form>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Pesan({ dariAdmin, nama, waktu, children }: { dariAdmin: boolean; nama: string; waktu: Date; children: React.ReactNode }) {
  return (
    <li className={`flex ${dariAdmin ? "justify-end" : "justify-start"}`} data-pengirim={dariAdmin ? "admin" : "pelanggan"}>
      <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm shadow-sm ${dariAdmin ? "rounded-br-md bg-kayu-800 text-kayu-50" : "rounded-bl-md border border-kayu-100 bg-white text-stone-800"}`}>
        <p className={`mb-1 text-xs ${dariAdmin ? "text-kayu-200" : "text-stone-500"}`}>{nama} · {formatTanggal(waktu, true)}</p>
        {children}
      </div>
    </li>
  );
}
