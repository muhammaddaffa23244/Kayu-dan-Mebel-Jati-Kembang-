import { tandaiPertanyaan } from "@/actions/admin";
import { PendingButton } from "@/components/ui/ConfirmButton";
import { KontakCepat } from "@/components/ui/KontakCepat";
import { EmptyState, FlashMessage } from "@/components/ui/Ui";
import { query } from "@/lib/db";
import { formatTanggal } from "@/lib/format";

// Pertanyaan produk / pesanan khusus (job order) dari halaman Tentang & kontak (Wireframe P12).
export default async function PertanyaanPage({ searchParams }: { searchParams: Promise<{ pesan?: string }> }) {
  const sp = await searchParams;
  const data = await query<{
    id_pertanyaan: number;
    nama: string;
    email: string | null;
    no_hp: string;
    kebutuhan: string;
    detail: string;
    dikirim_pada: Date;
    sudah_ditanggapi: number;
  }>("SELECT * FROM pertanyaan ORDER BY sudah_ditanggapi, id_pertanyaan DESC LIMIT 200");

  return (
    <div>
      <h1 className="h-page">Pertanyaan pesanan khusus</h1>
      <p className="mt-1 text-sm text-stone-500">Hubungi penanya melalui nomor HP / email, lalu tandai sudah ditanggapi.</p>
      <div className="mt-4"><FlashMessage pesan={sp.pesan} /></div>
      {data.length === 0 ? (
        <EmptyState title="Belum ada pertanyaan masuk." />
      ) : (
        <ul className="space-y-3">
          {data.map((d) => (
            <li key={d.id_pertanyaan} className={`card-pad ${d.sudah_ditanggapi ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="text-sm">
                  <p className="font-semibold">{d.kebutuhan}</p>
                  <p className="text-stone-600">{d.nama} • {d.no_hp}{d.email ? ` • ${d.email}` : ""} • {formatTanggal(d.dikirim_pada, true)}</p>
                  <p className="mt-2 whitespace-pre-line">{d.detail}</p>
                  <div className="mt-3">
                    <KontakCepat
                      noHp={d.no_hp}
                      email={d.email}
                      subjek={`Pertanyaan: ${d.kebutuhan} - Jati Kembang`}
                      pesan={`Halo ${d.nama}, terima kasih sudah bertanya tentang "${d.kebutuhan}" di website Jati Kembang.`}
                    />
                  </div>
                </div>
                <form action={tandaiPertanyaan}>
                  <input type="hidden" name="id_pertanyaan" value={d.id_pertanyaan} />
                  <PendingButton className="btn-outline btn-sm">{d.sudah_ditanggapi ? "Tandai belum ditanggapi" : "Tandai sudah ditanggapi"}</PendingButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
