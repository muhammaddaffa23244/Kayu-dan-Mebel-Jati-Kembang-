"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ActionForm, FieldError, SubmitButton, useHasilForm } from "@/components/ui/ActionForm";
import { Icon, type IconName } from "@/components/ui/Icon";
import { PasswordInput } from "@/components/ui/PasswordInput";
import type { FormState } from "@/lib/form";

type Aksi = (prev: FormState, fd: FormData) => Promise<FormState>;

const inisial = (nama: string) =>
  nama
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((k) => k[0]?.toUpperCase())
    .join("") || "?";

// Hak akses nyata tiap peran (sesuai menu panel & Tabel 3.4 / 3.5).
const AKSES_ADMIN: [IconName, string][] = [
  ["struk", "Pesanan & verifikasi pembayaran"],
  ["chat", "Pertanyaan & ulasan pelanggan"],
  ["paket", "Produk & kategori"],
  ["cari", "Konten SEO"],
  ["toko", "Profil perusahaan"],
];
const AKSES_OWNER: [IconName, string][] = [
  ["grafik", "Laporan & monitoring SEO"],
  ["perisai", "Akun admin / karyawan"],
  ["grup", "Akun pelanggan"],
  ["gerigi", "Pengaturan website"],
  ["struk", "Semua menu operasional admin"],
];

const NAMA_MAKS = 100;

/** Halaman Akun saya staf: kartu identitas (pratinjau langsung), profil, dan ganti password dengan syarat yang dicentang langsung. */
export function AkunStaf({
  nama: namaAwal,
  email,
  owner,
  simpanProfil,
  ubahPassword,
  keluar,
}: {
  nama: string;
  email: string;
  owner: boolean;
  simpanProfil: Aksi;
  ubahPassword: Aksi;
  keluar: () => Promise<void>;
}) {
  const [nama, setNama] = useState(namaAwal);
  const [tersimpan, setTersimpan] = useState(namaAwal);
  const tampil = nama.trim() || tersimpan;
  const berubah = nama.trim() !== tersimpan;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      {/* Kartu identitas */}
      <aside className="card overflow-hidden lg:sticky lg:top-24" aria-label="Ringkasan akun">
        <div className="sidebar-jati relative h-24 border-r-0">
          <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-madu-100 ring-1 ring-white/15">
            <Icon name={owner ? "mahkota" : "perisai"} className="h-3.5 w-3.5" aria-hidden />
            {owner ? "Superadmin (owner)" : "Admin (karyawan)"}
          </span>
        </div>
        <div className="px-5 pb-5">
          <div
            aria-hidden
            className="relative z-10 -mt-10 grid h-20 w-20 place-items-center rounded-2xl bg-gradient-to-b from-madu-300 to-madu-500 font-display text-2xl font-semibold text-kayu-950 shadow-serat ring-4 ring-white transition-transform duration-300 ease-[var(--ease-lentur)] hover:-rotate-3 hover:scale-105"
          >
            {inisial(tampil)}
          </div>
          <p className="mt-3 truncate font-display text-xl font-semibold text-kayu-950" aria-live="polite">{tampil}</p>
          <p className="truncate text-sm text-stone-500">{email}</p>
          {berubah && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-madu-100 px-2.5 py-0.5 text-xs font-medium text-kayu-800">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-madu-500" aria-hidden />
              Pratinjau, belum disimpan
            </p>
          )}

          <h2 className="mt-5 text-xs font-semibold text-stone-500">Hak akses</h2>
          <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
            {(owner ? AKSES_OWNER : AKSES_ADMIN).map(([ikon, teks]) => (
              <li key={teks} className="flex items-center gap-2.5 text-sm text-kayu-900">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-kayu-50 text-kayu-700 ring-1 ring-kayu-100">
                  <Icon name={ikon} className="h-4 w-4" aria-hidden />
                </span>
                {teks}
              </li>
            ))}
          </ul>

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-kayu-100 pt-4">
            <p className="flex items-center gap-2 text-xs text-stone-500">
              <span className="relative flex h-2 w-2" aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
              </span>
              Masuk di perangkat ini
            </p>
            <form action={keluar}>
              <button type="submit" className="link text-xs">Keluar</button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0 space-y-6">
        {/* Profil */}
        <section className="card-pad" aria-labelledby="judul-profil">
          <div className="flex items-start gap-3">
            <span className="kpi-ikon"><Icon name="user" className="h-[18px] w-[18px]" aria-hidden /></span>
            <div>
              <h2 id="judul-profil" className="h-section">Profil</h2>
              <p className="text-xs text-stone-500">Nama ini tampil di sidebar dan bilah atas panel.</p>
            </div>
          </div>
          <ActionForm action={simpanProfil} className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            <TandaiTersimpan nama={nama} onTersimpan={setTersimpan} />
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="nama" className="label">Nama *</label>
                <span className={`text-xs tabular-nums ${nama.length > NAMA_MAKS - 10 ? "text-amber-700" : "text-stone-400"}`} aria-hidden>
                  {nama.length}/{NAMA_MAKS}
                </span>
              </div>
              <input id="nama" name="nama" value={nama} onChange={(e) => setNama(e.target.value)} maxLength={NAMA_MAKS} required autoComplete="name" className="input" />
              <FieldError name="nama" />
            </div>
            <div>
              <label htmlFor="email" className="label">Email login</label>
              <div className="relative">
                <input id="email" value={email} readOnly aria-describedby="email-ket" className="input bg-kayu-50 pr-10 text-stone-600" />
                <Icon name="kunci" className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" aria-hidden />
              </div>
              <p id="email-ket" className="hint">
                {owner ? "Email owner tidak diubah dari panel." : "Hanya owner yang dapat mengubah email karyawan."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 md:col-span-2">
              <SubmitButton className={berubah ? "btn-dark" : "btn-outline"}>Simpan nama</SubmitButton>
              {berubah ? (
                <button type="button" onClick={() => setNama(tersimpan)} className="link text-sm">Batalkan perubahan</button>
              ) : (
                <span className="flex items-center gap-1.5 text-xs text-stone-500">
                  <Icon name="centang" className="h-4 w-4 text-green-600" aria-hidden /> Tersimpan
                </span>
              )}
            </div>
          </ActionForm>
        </section>

        {/* Ganti password */}
        <GantiPassword ubahPassword={ubahPassword} owner={owner} />

        {owner && (
          <p className="flex items-center gap-2 text-sm text-stone-600">
            <Icon name="gerigi" className="h-4 w-4 text-kayu-500" aria-hidden />
            Kontak, rekening, logo, dan Google diatur di{" "}
            <Link href="/superadmin/pengaturan" className="link">Pengaturan website</Link>.
          </p>
        )}
      </div>
    </div>
  );
}

/** Setelah nama berhasil disimpan, tandai nama sekarang sebagai versi tersimpan. */
function TandaiTersimpan({ nama, onTersimpan }: { nama: string; onTersimpan: (n: string) => void }) {
  const hasil = useHasilForm();
  useEffect(() => {
    if (hasil?.ok) onTersimpan(nama.trim());
    // Hanya bereaksi pada hasil baru, bukan setiap ketikan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasil]);
  return null;
}

function GantiPassword({ ubahPassword, owner }: { ubahPassword: Aksi; owner: boolean }) {
  const [lama, setLama] = useState("");
  const [baru, setBaru] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");

  // Syarat wajib dicek juga di server (ubahPasswordStaf); saran membuat password lebih sulit ditebak.
  const syarat: { teks: string; ok: boolean; wajib: boolean }[] = [
    { teks: "Minimal 8 karakter", ok: baru.length >= 8, wajib: true },
    { teks: "Berbeda dari password lama", ok: baru.length > 0 && lama.length > 0 && baru !== lama, wajib: true },
    { teks: "Konfirmasi sama persis", ok: konfirmasi.length > 0 && konfirmasi === baru, wajib: true },
    { teks: "Huruf besar dan huruf kecil", ok: /[a-z]/.test(baru) && /[A-Z]/.test(baru), wajib: false },
    { teks: "Angka atau simbol", ok: /[\d\W_]/.test(baru), wajib: false },
  ];
  const wajib = syarat.filter((s) => s.wajib);
  const wajibOk = wajib.filter((s) => s.ok).length;
  const siap = wajibOk === wajib.length;

  return (
    <section className="card overflow-hidden" aria-labelledby="judul-password">
      <div className="flex items-start gap-3 p-5 pb-0 sm:p-6 sm:pb-0">
        <span className="kpi-ikon"><Icon name="kunci" className="h-[18px] w-[18px]" aria-hidden /></span>
        <div>
          <h2 id="judul-password" className="h-section">Ganti password</h2>
          <p className="text-xs text-stone-500">Password baru dipakai mulai login berikutnya. Sesi di perangkat ini tetap aktif.</p>
        </div>
      </div>
      <ActionForm action={ubahPassword} resetOnSuccess className="grid grid-cols-1 gap-x-6 gap-y-5 p-5 sm:p-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,17rem)]">
        <div className="min-w-0 space-y-4">
          <div>
            <label htmlFor="password_lama" className="label">Password lama *</label>
            <PasswordInput id="password_lama" name="password_lama" autoComplete="current-password" onValue={setLama} />
            <FieldError name="password_lama" />
            {!owner && <p className="hint">Lupa password lama? Minta owner mengatur ulang dari menu Admin / karyawan.</p>}
          </div>
          <div>
            <label htmlFor="password" className="label">Password baru *</label>
            <PasswordInput id="password" name="password" autoComplete="new-password" minLength={8} meter onValue={setBaru} />
            <FieldError name="password" />
          </div>
          <div>
            <label htmlFor="konfirmasi" className="label">Konfirmasi password baru *</label>
            <PasswordInput id="konfirmasi" name="konfirmasi" autoComplete="new-password" cocokDengan={baru} onValue={setKonfirmasi} />
            <FieldError name="konfirmasi" />
          </div>
        </div>

        {/* Daftar syarat yang tercentang langsung saat mengetik */}
        <div className="rounded-xl border border-kayu-100 bg-kayu-50/60 p-4 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:self-start">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-kayu-950">Syarat password</p>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums transition-colors ${siap ? "bg-green-100 text-green-800" : "bg-white text-stone-500 ring-1 ring-kayu-100"}`}
              aria-live="polite"
            >
              {siap ? "Siap disimpan" : `${wajibOk}/${wajib.length} wajib`}
            </span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-kayu-100" aria-hidden>
            <div
              className={`h-full rounded-full transition-[width,background-color] duration-500 ease-[var(--ease-lentur)] ${siap ? "bg-green-600" : "bg-madu-500"}`}
              style={{ width: `${(wajibOk / wajib.length) * 100}%` }}
            />
          </div>
          <ul className="mt-3 space-y-2">
            {syarat.map((s) => (
              <li key={s.teks} className="flex items-center gap-2.5 text-sm">
                <span
                  aria-hidden
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-full transition-all duration-300 ease-[var(--ease-lentur)] ${
                    s.ok ? "scale-100 bg-green-600 text-white" : "scale-90 bg-white text-transparent ring-1 ring-kayu-200"
                  }`}
                >
                  <Icon name="centang" className="h-3 w-3" />
                </span>
                <span className={s.ok ? "text-kayu-950" : "text-stone-500"}>
                  {s.teks}
                  {!s.wajib && <span className="ml-1 text-xs text-stone-400">(saran)</span>}
                </span>
                <span className="sr-only">{s.ok ? "terpenuhi" : "belum terpenuhi"}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-kayu-100 pt-3 text-xs leading-relaxed text-stone-500">
            Jangan memakai password yang sama dengan email atau akun lain. Password membedakan huruf besar dan kecil.
          </p>
        </div>

        {/* Di HP tombol berada setelah daftar syarat; di layar lebar tetap di bawah kolom isian. */}
        <div className="xl:col-start-1 xl:row-start-2">
          <SubmitButton className={siap ? "btn-dark" : "btn-outline"}>
            <Icon name="kunci" className="h-4 w-4" aria-hidden /> Ganti password
          </SubmitButton>
        </div>
      </ActionForm>
    </section>
  );
}
