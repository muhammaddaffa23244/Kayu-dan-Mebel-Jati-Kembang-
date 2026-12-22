import Link from "next/link";
import type { Metadata } from "next";
import { hapusAdmin, simpanAdmin } from "@/actions/superadmin";
import { PasswordBaru } from "@/app/(public)/daftar/PasswordBaru";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Icon } from "@/components/ui/Icon";
import { EmptyState } from "@/components/ui/Ui";
import { query } from "@/lib/db";

export const metadata: Metadata = { title: "Kelola admin" };

type Props = { searchParams: Promise<{ q?: string; ubah?: string }> };

const HAK_AKSES = ["Produk & kategori", "Pesanan & pembayaran", "Informasi perusahaan", "Konten SEO", "Pertanyaan & ulasan"];

function inisial(nama: string): string {
  return nama.split(/\s+/).filter(Boolean).slice(0, 2).map((k) => k[0]?.toUpperCase()).join("") || "?";
}

// Wireframe S03 (Gambar 3.46) — atribut class Admin: nama, email, password.
export default async function KelolaKaryawanPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const admin = await query<{ id_admin: number; nama: string; email: string }>(
    `SELECT id_admin, nama, email FROM admin ${q ? "WHERE nama ILIKE ? OR email ILIKE ?" : ""} ORDER BY nama`,
    q ? [`%${q}%`, `%${q}%`] : [],
  );
  const diubah = sp.ubah ? admin.find((a) => a.id_admin === Number(sp.ubah)) ?? null : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h-page">Kelola admin / karyawan</h1>
        <p className="mt-1 text-sm text-stone-500">Karyawan masuk lewat Login staf (peran Admin) dan mengelola operasional harian.</p>
      </div>

      <div className="tata-kerja">
        <div className="min-w-0 space-y-4">
          <form method="get" className="card flex items-end gap-2 p-4">
            <div className="flex-1">
              <label htmlFor="q" className="label">Cari nama / email admin</label>
              <input id="q" name="q" type="search" defaultValue={q} placeholder="Nama atau email" className="input" />
            </div>
            <button type="submit" className="btn-outline">Cari</button>
          </form>

          {admin.length === 0 ? (
            <EmptyState icon="perisai" title={q ? "Tidak ada admin yang cocok." : "Belum ada akun admin."}>
              {q ? <Link href="/superadmin/karyawan" className="link">Tampilkan semua admin</Link> : "Tambahkan karyawan lewat formulir di samping."}
            </EmptyState>
          ) : (
            <ul className="space-y-3">
              {admin.map((a) => (
                <li key={a.id_admin} className={`card-pad flex flex-wrap items-center gap-4 transition hover:shadow-md ${diubah?.id_admin === a.id_admin ? "ring-2 ring-madu-400" : ""}`}>
                  <div className="flex min-w-48 flex-1 items-center gap-3">
                    <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-kayu-700 to-kayu-900 font-display text-base font-semibold text-white">
                      {inisial(a.nama)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-kayu-950">{a.nama}</p>
                      <p className="truncate text-sm text-stone-600">{a.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link href={`/superadmin/karyawan?ubah=${a.id_admin}#form`} className="btn-outline btn-sm">Ubah</Link>
                    <form action={hapusAdmin}>
                      <input type="hidden" name="id_admin" value={a.id_admin} />
                      <ConfirmButton message={`Hapus akun admin "${a.nama}"? Akun ini tidak dapat lagi masuk ke panel admin.`} labelYa="Ya, hapus">Hapus</ConfirmButton>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <section className="card-pad text-sm">
            <h2 className="h-section">Hak akses admin</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {HAK_AKSES.map((h) => (
                <li key={h} className="flex items-center gap-1.5 rounded-full bg-kayu-50 px-3 py-1 text-xs font-medium text-kayu-900 ring-1 ring-kayu-100">
                  <Icon name="centang" className="h-3 w-3 text-green-700" /> {h}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-stone-500">Kelola akun, pengaturan website, laporan, dan monitoring SEO hanya untuk Superadmin.</p>
          </section>
        </div>

        <section id="form" className="card-pad kartu-samping">
          <div className="mb-4 flex items-start gap-3">
            <span className="kpi-ikon"><Icon name="perisai" className="h-[18px] w-[18px]" aria-hidden /></span>
            <div className="min-w-0">
              <h2 className="h-section">{diubah ? `Ubah ${diubah.nama}` : "Tambah admin"}</h2>
              <p className="text-xs text-stone-500">{diubah ? "Kosongkan password bila tidak diganti." : "Berikan email dan password ini kepada karyawan."}</p>
            </div>
          </div>
          <ActionForm key={diubah?.id_admin ?? "baru"} action={simpanAdmin} className="space-y-3">
            {diubah && <input type="hidden" name="id_admin" value={diubah.id_admin} />}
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
            <PasswordBaru wajib={!diubah} bantuan={diubah ? "Kosongkan bila password tidak diganti." : undefined} />
            <div className="flex gap-2 pt-1">
              <SubmitButton className="btn-dark flex-1">{diubah ? "Simpan perubahan" : "Tambah admin"}</SubmitButton>
              {diubah && <Link href="/superadmin/karyawan" className="btn-outline">Batal</Link>}
            </div>
          </ActionForm>
        </section>
      </div>
    </div>
  );
}
