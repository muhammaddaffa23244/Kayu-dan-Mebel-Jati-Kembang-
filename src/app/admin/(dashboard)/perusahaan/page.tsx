import { simpanPerusahaan } from "@/actions/admin";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/Icon";
import { getPerusahaan } from "@/lib/data";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Informasi perusahaan" };

/* Tempat data perusahaan dipakai di website pembeli, agar admin tahu dampak setiap isian. */
const DIPAKAI: { ikon: IconName; tempat: string; isi: string; href: string }[] = [
  { ikon: "toko", tempat: "Beranda, bagian Datang ke tempat kami", isi: "Profil, alamat, nomor telepon", href: "/#judul-profil" },
  { ikon: "chat", tempat: "Tombol WhatsApp di semua halaman pembeli", isi: "Nomor telepon", href: "/" },
  { ikon: "lokasi", tempat: "Tentang & kontak, peta dan alamat pickup", isi: "Nama, profil, alamat", href: "/tentang-kontak" },
  { ikon: "struk", tempat: "Invoice pesanan", isi: "Nama dan alamat perusahaan", href: "/admin/pesanan" },
];

// Wireframe A08 (Gambar 3.41) — atribut class Perusahaan.
export default async function PerusahaanAdminPage() {
  const p = await getPerusahaan();
  return (
    <div>
      <h1 className="h-page">Informasi perusahaan</h1>
      <p className="mt-1 text-sm text-stone-500">Ditampilkan pada halaman Tentang &amp; kontak dan Beranda. Kosongkan field yang datanya belum tersedia.</p>
      <div className="tata-kerja mt-6">
      <ActionForm action={simpanPerusahaan} className="card-pad space-y-4">
        <h2 className="h-section">Profil publik</h2>
        <div>
          <label htmlFor="nama_perusahaan" className="label">Nama perusahaan *</label>
          <input id="nama_perusahaan" name="nama_perusahaan" defaultValue={p?.nama_perusahaan} required className="input" />
          <FieldError name="nama_perusahaan" />
        </div>
        <div>
          <label htmlFor="profil" className="label">Profil *</label>
          <textarea id="profil" name="profil" rows={6} defaultValue={p?.profil} required className="input" />
          <FieldError name="profil" />
        </div>
        <div>
          <label htmlFor="alamat" className="label">Alamat *</label>
          <textarea id="alamat" name="alamat" rows={2} defaultValue={p?.alamat} required className="input" />
          <FieldError name="alamat" />
        </div>
        <div role="group" aria-labelledby="judul-kontak" className="border-t border-kayu-100 pt-4">
          <h3 id="judul-kontak" className="text-sm font-semibold text-kayu-950">Kontak</h3>
          <div className="mt-3 grid gap-4 md:grid-cols-3">
            <div>
              <label htmlFor="no_telepon" className="label">Nomor telepon</label>
              <input id="no_telepon" name="no_telepon" type="tel" defaultValue={p?.no_telepon ?? ""} placeholder="Belum diberikan" className="input" />
              <p className="hint mt-1">Juga dipakai untuk tombol WhatsApp di website.</p>
              <FieldError name="no_telepon" />
            </div>
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" name="email" type="email" defaultValue={p?.email ?? ""} placeholder="Belum diberikan" className="input" />
              <FieldError name="email" />
            </div>
            <div>
              <label htmlFor="website" className="label">Website</label>
              <input id="website" name="website" defaultValue={p?.website ?? ""} placeholder="https://…" className="input" />
              <FieldError name="website" />
            </div>
          </div>
        </div>
        <div className="flex justify-end border-t border-kayu-100 pt-4">
          <SubmitButton className="btn-dark">Simpan informasi</SubmitButton>
        </div>
      </ActionForm>
      <aside className="card-pad kartu-samping">
        <div className="mb-4 flex items-start gap-3">
            <span className="kpi-ikon"><Icon name="mata" className="h-[18px] w-[18px]" aria-hidden /></span>
            <div className="min-w-0">
              <h2 className="h-section">Tampil di mana saja</h2>
              <p className="text-xs text-stone-500">Klik untuk membuka halamannya.</p>
            </div>
          </div>
        <ul className="space-y-3">
          {DIPAKAI.map((d) => (
            <li key={d.tempat}>
              <Link href={d.href} target={d.href.startsWith("/admin") ? undefined : "_blank"} className="group flex gap-3 rounded-xl p-2 -m-2 transition-colors hover:bg-kayu-50">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-kayu-50 text-kayu-700 group-hover:bg-white">
                  <Icon name={d.ikon} className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0 text-sm">
                  <span className="block font-semibold text-kayu-950">{d.tempat}</span>
                  <span className="block text-stone-500">{d.isi}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="hint mt-5 border-t border-kayu-100 pt-4">Logo, kontak footer, dan nama website diatur Superadmin pada menu Pengaturan website.</p>
      </aside>
      </div>
    </div>
  );
}
