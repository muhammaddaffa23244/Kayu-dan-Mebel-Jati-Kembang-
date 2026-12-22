import Link from "next/link";
import type { Metadata } from "next";
import { hapusUser, simpanUser } from "@/actions/superadmin";
import { PasswordBaru } from "@/app/(public)/daftar/PasswordBaru";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Icon } from "@/components/ui/Icon";
import { EmptyState } from "@/components/ui/Ui";
import { query, queryOne } from "@/lib/db";
import { formatRupiah } from "@/lib/format";

export const metadata: Metadata = { title: "Kelola pelanggan" };

type Props = { searchParams: Promise<{ q?: string; ubah?: string; tampil?: string }> };

type Baris = {
  id_user: number;
  nama: string;
  email: string;
  no_hp: string;
  alamat: string;
  kode_pos: string;
  google: boolean;
  pesanan: number;
  belanja: number;
};

function inisial(nama: string): string {
  return nama.split(/\s+/).filter(Boolean).slice(0, 2).map((k) => k[0]?.toUpperCase()).join("") || "?";
}

// Wireframe S04 (Gambar 3.47) — atribut class User: nama, email, password, no_hp, alamat, kode_pos.
export default async function KelolaPelangganPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const tampil = sp.tampil === "google" || sp.tampil === "pembeli" ? sp.tampil : "";
  const where: string[] = [];
  const params: string[] = [];
  if (q) {
    where.push("(u.nama ILIKE ? OR u.email ILIKE ? OR u.no_hp ILIKE ?)");
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (tampil === "google") where.push("u.google_id IS NOT NULL");
  if (tampil === "pembeli") where.push("EXISTS (SELECT 1 FROM pesanan p WHERE p.id_user = u.id_user)");

  const [users, ringkas] = await Promise.all([
    query<Baris>(
      `SELECT u.id_user, u.nama, u.email, u.no_hp, u.alamat, u.kode_pos, (u.google_id IS NOT NULL) AS google,
              (SELECT COUNT(*) FROM pesanan p WHERE p.id_user = u.id_user) AS pesanan,
              (SELECT COALESCE(SUM(p.total_harga), 0) FROM pesanan p JOIN pembayaran pb ON pb.id_pesanan = p.id_pesanan
                WHERE p.id_user = u.id_user AND pb.status_pembayaran = 'lunas') AS belanja
       FROM "user" u ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY u.id_user DESC LIMIT 200`,
      params,
    ),
    queryOne<{ total: number; google: number; pembeli: number }>(
      `SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE google_id IS NOT NULL) AS google,
              COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM pesanan p WHERE p.id_user = u.id_user)) AS pembeli
       FROM "user" u`,
    ),
  ]);
  const diubah = sp.ubah
    ? users.find((u) => u.id_user === Number(sp.ubah)) ??
      (await queryOne<Baris>(
        `SELECT id_user, nama, email, no_hp, alamat, kode_pos, (google_id IS NOT NULL) AS google, 0 AS pesanan, 0 AS belanja FROM "user" WHERE id_user = ?`,
        [Number(sp.ubah)],
      ))
    : null;
  const qs = (t: string) => `/superadmin/pelanggan?${new URLSearchParams({ ...(q ? { q } : {}), ...(t ? { tampil: t } : {}) })}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h-page">Kelola user / pelanggan</h1>
        <p className="mt-1 text-sm text-stone-500">Akun yang dipakai pelanggan untuk berbelanja. Password tidak pernah ditampilkan.</p>
      </div>

      {/* Ringkasan sekaligus filter cepat */}
      <nav aria-label="Saring pelanggan" className="flex flex-wrap gap-2">
        {[
          ["", "Semua", ringkas?.total ?? 0],
          ["pembeli", "Pernah memesan", ringkas?.pembeli ?? 0],
          ["google", "Daftar lewat Google", ringkas?.google ?? 0],
        ].map(([t, label, n]) => (
          <Link
            key={String(t)}
            href={qs(String(t))}
            aria-current={tampil === t ? "page" : undefined}
            className={`chip gap-2 px-3 py-1.5 text-sm ${tampil === t ? "chip-aktif" : ""}`}
          >
            {label}
            <span className={`min-w-6 rounded-full px-1.5 text-center text-xs font-bold tabular-nums ${tampil === t ? "bg-white/20 text-white" : "bg-kayu-100 text-kayu-800"}`}>{n}</span>
          </Link>
        ))}
      </nav>

      <div className="tata-kerja">
        <div className="min-w-0 space-y-4">
          <form method="get" className="card flex items-end gap-2 p-4">
            {tampil && <input type="hidden" name="tampil" value={tampil} />}
            <div className="flex-1">
              <label htmlFor="q" className="label">Cari pelanggan</label>
              <input id="q" name="q" type="search" defaultValue={q} placeholder="Nama, email, atau nomor HP" className="input" />
            </div>
            <button type="submit" className="btn-outline">Cari</button>
          </form>

          {users.length === 0 ? (
            <EmptyState icon="grup" title={q || tampil ? "Tidak ada pelanggan yang cocok." : "Belum ada pelanggan."}>
              {q || tampil ? <Link href="/superadmin/pelanggan" className="link">Tampilkan semua pelanggan</Link> : "Pelanggan muncul setelah mendaftar di halaman Daftar atau lewat Google."}
            </EmptyState>
          ) : (
            <ul className="@container space-y-3">
              {users.map((u) => (
                <li
                  key={u.id_user}
                  className={`card-pad grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 transition hover:shadow-md @2xl:grid-cols-[auto_minmax(0,1fr)_8.5rem_15rem] ${diubah?.id_user === u.id_user ? "ring-2 ring-madu-400" : ""}`}
                >
                  <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-kayu-100 font-display text-base font-semibold text-kayu-800">
                    {inisial(u.nama)}
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-kayu-950">
                      {u.nama}
                      {u.google && <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800 ring-1 ring-sky-700/15">Google</span>}
                    </p>
                    <p className="truncate text-sm text-stone-600">{u.email}</p>
                    {/* Akun Google bisa belum punya nomor HP/alamat: tampilkan yang ada saja, tanpa titik pemisah yatim. */}
                    {[u.no_hp, [u.alamat, u.kode_pos].filter(Boolean).join(" ")].some((x) => x?.trim()) ? (
                      <p className="truncate text-xs text-stone-500">{[u.no_hp, [u.alamat, u.kode_pos].filter(Boolean).join(" ")].filter((x) => x?.trim()).join(" • ")}</p>
                    ) : (
                      <p className="text-xs text-stone-400">Nomor HP dan alamat belum dilengkapi</p>
                    )}
                  </div>
                  {/* Kolom ringkasan & tombol berlebar tetap supaya sejajar antar-baris. */}
                  <div className="col-start-2 text-sm @2xl:col-start-auto @2xl:text-right">
                    {u.pesanan > 0 ? (
                      <Link href={`/admin/pesanan?q=${encodeURIComponent(u.email)}`} className="link">{u.pesanan} pesanan</Link>
                    ) : (
                      <span className="text-stone-500">Belum memesan</span>
                    )}
                    {u.belanja > 0 ? (
                      <p className="text-xs tabular-nums text-stone-500">{formatRupiah(u.belanja)} lunas</p>
                    ) : (
                      u.pesanan > 0 && <p className="text-xs text-stone-500">Belum ada yang lunas</p>
                    )}
                  </div>
                  {/* Ubah selalu di posisi yang sama; slot kedua berlebar tetap untuk Hapus atau keterangan terkunci. */}
                  <div className="col-start-2 flex items-center gap-2 @2xl:col-start-auto @2xl:justify-end">
                    <Link href={`/superadmin/pelanggan?ubah=${u.id_user}#form`} className="btn-outline btn-sm">Ubah</Link>
                    <div className="flex w-[10.5rem]">
                    {u.pesanan > 0 ? (
                      <span
                        className="btn-sm inline-flex w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-full bg-stone-50 text-xs font-medium text-stone-500 ring-1 ring-stone-200"
                        title="Pelanggan dengan riwayat pesanan tidak dapat dihapus agar laporan tetap utuh."
                      >
                        <Icon name="kunci" className="h-3.5 w-3.5" aria-hidden /> Tidak dapat dihapus
                      </span>
                    ) : (
                      <form action={hapusUser}>
                        <input type="hidden" name="id_user" value={u.id_user} />
                        <ConfirmButton message={`Hapus akun "${u.nama}"? Pelanggan tidak dapat masuk lagi dengan akun ini.`} labelYa="Ya, hapus">Hapus</ConfirmButton>
                      </form>
                    )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <section id="form" className="card-pad kartu-samping">
          <div className="mb-4 flex items-start gap-3">
            <span className="kpi-ikon"><Icon name="grup" className="h-[18px] w-[18px]" aria-hidden /></span>
            <div className="min-w-0">
              <h2 className="h-section">{diubah ? `Ubah ${diubah.nama}` : "Tambah pelanggan"}</h2>
              <p className="text-xs text-stone-500">{diubah ? "Perubahan langsung berlaku saat pelanggan masuk berikutnya." : "Pelanggan dapat langsung masuk dengan email dan password ini."}</p>
            </div>
          </div>
          <ActionForm key={diubah?.id_user ?? "baru"} action={simpanUser} className="grid gap-3">
            {diubah && <input type="hidden" name="id_user" value={diubah.id_user} />}
            <div>
              <label htmlFor="nama" className="label">Nama *</label>
              <input id="nama" name="nama" defaultValue={diubah?.nama} required className="input" />
              <FieldError name="nama" />
            </div>
            <div>
              <label htmlFor="email" className="label">Email *</label>
              <input id="email" name="email" type="email" defaultValue={diubah?.email} required className="input" />
              <FieldError name="email" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="no_hp" className="label">Nomor HP *</label>
                <input id="no_hp" name="no_hp" type="tel" inputMode="tel" defaultValue={diubah?.no_hp} required className="input" />
                <FieldError name="no_hp" />
              </div>
              <div>
                <label htmlFor="kode_pos" className="label">Kode pos *</label>
                <input id="kode_pos" name="kode_pos" inputMode="numeric" defaultValue={diubah?.kode_pos} maxLength={5} required className="input" />
                <FieldError name="kode_pos" />
              </div>
            </div>
            <div>
              <label htmlFor="alamat" className="label">Alamat *</label>
              <textarea id="alamat" name="alamat" rows={2} defaultValue={diubah?.alamat} required className="input" />
              <FieldError name="alamat" />
            </div>
            {diubah?.google && (
              <p className="rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-900">Akun ini mendaftar lewat Google dan tetap bisa masuk dengan tombol Google.</p>
            )}
            <PasswordBaru wajib={!diubah} bantuan={diubah ? "Kosongkan bila password tidak diganti." : undefined} />
            <div className="flex gap-2 pt-1">
              <SubmitButton className="btn-dark flex-1">{diubah ? "Simpan perubahan" : "Tambah pelanggan"}</SubmitButton>
              {diubah && <Link href="/superadmin/pelanggan" className="btn-outline">Batal</Link>}
            </div>
          </ActionForm>
        </section>
      </div>
    </div>
  );
}
