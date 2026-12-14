"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type CSSProperties, type ReactNode } from "react";
import { loginStaf } from "@/actions/auth";
import { ActionForm, FieldError, SubmitButton, useHasilForm } from "@/components/ui/ActionForm";
import { Icon, type IconName } from "@/components/ui/Icon";
import { PasswordInput } from "@/components/ui/PasswordInput";
import type { FormState } from "@/lib/form";

/**
 * Login staf (Wireframe A01 + S01): satu halaman untuk aktor Admin (karyawan) dan Superadmin (owner).
 * Pengguna memilih perannya lebih dulu; tampilan, menu yang dijelaskan, dan tombol ikut berganti.
 * Pelanggan (aktor User) memakai halaman /masuk yang terpisah. Tidak ada pendaftaran mandiri.
 */
export type PeranStaf = "admin" | "superadmin";

type Menu = { ikon: IconName; teks: string; khusus?: boolean };

const TEMA: Record<PeranStaf, { label: string; sebutan: string; ikon: IconName; ringkas: string; panel: string; menu: Menu[] }> = {
  admin: {
    label: "Admin",
    sebutan: "Karyawan",
    ikon: "paket",
    ringkas: "Untuk karyawan yang mengurus operasional toko setiap hari.",
    panel: "Panel admin",
    menu: [
      { ikon: "paket", teks: "Produk dan foto produk" },
      { ikon: "tag", teks: "Kategori produk" },
      { ikon: "struk", teks: "Pesanan dan pembayaran" },
      { ikon: "toko", teks: "Profil perusahaan" },
      { ikon: "cari", teks: "Konten SEO" },
      { ikon: "chat", teks: "Pertanyaan pesanan" },
    ],
  },
  superadmin: {
    label: "Superadmin",
    sebutan: "Owner",
    ikon: "mahkota",
    ringkas: "Untuk pemilik usaha: mengawasi seluruh website dan mengatur akun karyawan.",
    panel: "Panel superadmin",
    menu: [
      { ikon: "grup", teks: "Kelola akun karyawan", khusus: true },
      { ikon: "user", teks: "Data pelanggan", khusus: true },
      { ikon: "grafik", teks: "Laporan penjualan", khusus: true },
      { ikon: "cari", teks: "Monitoring SEO", khusus: true },
      { ikon: "gerigi", teks: "Pengaturan website", khusus: true },
      { ikon: "paket", teks: "Semua menu admin" },
    ],
  },
};

/** Peran yang benar bila server menjawab "akun ini terdaftar sebagai …". */
function peranDariHasil(hasil: FormState): PeranStaf | null {
  if (hasil?.field !== "peran" || !hasil.error) return null;
  if (hasil.error.includes("terdaftar sebagai Superadmin")) return "superadmin";
  if (hasil.error.includes("terdaftar sebagai Admin")) return "admin";
  return null;
}

export function StaffLogin({ peranAwal = "admin", pesan }: { peranAwal?: PeranStaf; pesan?: ReactNode }) {
  return (
    <div className="wood-grain relative flex min-h-dvh flex-col overflow-hidden bg-kayu-950 text-kayu-50">
      <header className="container-page relative z-10 flex h-16 items-center justify-between gap-3">
        <Link href="/" className="group flex min-w-0 items-center gap-2">
          <Image src="/brand/logo-terang.png" alt="" width={34} height={34} className="h-8 w-8 shrink-0 transition-transform duration-300 ease-lentur group-hover:-rotate-12" />
          <span className="truncate font-display text-lg font-semibold">Jati Kembang</span>
          <span className="ml-1 hidden items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-kayu-200 ring-1 ring-white/10 sm:inline-flex">
            <Icon name="kunci" className="h-3.5 w-3.5" /> Area internal
          </span>
        </Link>
        <Link href="/" className="shrink-0 rounded-full px-3 py-1.5 text-sm text-kayu-200 transition hover:bg-white/10 hover:text-white">
          Kembali ke website
        </Link>
      </header>

      <main className="container-page relative z-10 flex flex-1 items-center py-6 md:py-10">
        <ActionForm action={loginStaf} className="w-full">
          <IsiLogin peranAwal={peranAwal} pesan={pesan} />
        </ActionForm>
      </main>
    </div>
  );
}

function IsiLogin({ peranAwal, pesan }: { peranAwal: PeranStaf; pesan?: ReactNode }) {
  const [peran, setPeran] = useState<PeranStaf>(peranAwal);
  const hasil = useHasilForm();
  // Bila server memberi tahu akun ini milik peran lain, saklar langsung dipindahkan.
  const [hasilTerakhir, setHasilTerakhir] = useState(hasil);
  if (hasil !== hasilTerakhir) {
    setHasilTerakhir(hasil);
    const benar = peranDariHasil(hasil);
    if (benar) setPeran(benar);
  }

  const pilih = (p: PeranStaf) => {
    setPeran(p);
    // Simpan pilihan di alamat (tanpa memuat ulang) agar tetap sama saat halaman di-refresh.
    const url = new URL(window.location.href);
    url.searchParams.set("peran", p);
    url.searchParams.delete("keluar");
    window.history.replaceState(null, "", url);
  };

  const t = TEMA[peran];
  const owner = peran === "superadmin";

  return (
    <div className="relative mx-auto w-full max-w-5xl">
      {/* Cahaya di belakang kartu: cokelat untuk admin, keemasan untuk owner. */}
      <div aria-hidden className="pointer-events-none absolute -inset-10 -z-10">
        <div className={`absolute inset-0 rounded-full bg-kayu-500/25 blur-3xl transition-opacity duration-300 ${owner ? "opacity-0" : "opacity-100"}`} />
        <div className={`absolute inset-0 rounded-full bg-madu-500/25 blur-3xl transition-opacity duration-300 ${owner ? "opacity-100" : "opacity-0"}`} />
      </div>

      <div className="grid overflow-hidden rounded-[1.75rem] bg-white text-stone-800 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.75)] ring-1 ring-white/10 md:grid-cols-[1fr_1.05fr]">
        {/* Panel peran */}
        <section aria-live="polite" className="relative order-2 overflow-hidden p-6 text-kayu-50 sm:p-10 md:order-1">
          <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-kayu-800 via-kayu-900 to-kayu-950" />
          <div aria-hidden className={`absolute inset-0 bg-gradient-to-br from-[#3b2612] via-kayu-950 to-[#120b05] transition-opacity duration-300 ${owner ? "opacity-100" : "opacity-0"}`} />
          <div aria-hidden className={`absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl transition-colors duration-300 ${owner ? "bg-madu-400/30" : "bg-kayu-400/20"}`} />
          <div aria-hidden className="wood-grain absolute inset-0 opacity-40" />

          <div key={peran} className="relative">
            <span
              className={`lambang-peran flex h-14 w-14 items-center justify-center rounded-2xl ring-1 shadow-[inset_0_1px_0_rgb(255_255_255/0.15)] ${
                owner ? "bg-madu-400/15 text-madu-300 ring-madu-300/30" : "bg-white/10 text-kayu-100 ring-white/15"
              }`}
            >
              <Icon name={t.ikon} className="h-7 w-7" />
            </span>
            <p className="ganti-peran mt-6 text-sm text-kayu-200" style={{ "--urut": 1 } as CSSProperties}>Masuk sebagai</p>
            <h2 className="ganti-peran font-display text-4xl font-semibold leading-tight" style={{ "--urut": 1 } as CSSProperties}>
              {t.label} <span className={`text-2xl font-normal ${owner ? "text-madu-300" : "text-kayu-300"}`}>({t.sebutan})</span>
            </h2>
            <p className="ganti-peran mt-2 max-w-sm text-sm text-kayu-200" style={{ "--urut": 2 } as CSSProperties}>{t.ringkas}</p>

            <p className="ganti-peran mt-7 text-sm font-semibold text-white" style={{ "--urut": 3 } as CSSProperties}>
              Menu yang dapat dibuka
            </p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
              {t.menu.map((m, i) => (
                <li
                  key={m.teks}
                  style={{ "--urut": i + 4 } as CSSProperties}
                  className="ganti-peran flex items-center gap-2.5 rounded-xl bg-white/[0.06] px-3 py-2.5 text-sm ring-1 ring-white/10"
                >
                  <Icon name={m.ikon} className={`h-4.5 w-4.5 shrink-0 ${m.khusus ? "text-madu-300" : "text-kayu-200"}`} />
                  <span className="min-w-0">{m.teks}</span>
                </li>
              ))}
            </ul>
            {owner && (
              <p className="ganti-peran mt-3 flex items-center gap-1.5 text-xs text-kayu-200" style={{ "--urut": 10 } as CSSProperties}>
                <Icon name="mahkota" className="h-3.5 w-3.5 text-madu-300" /> Ikon emas: menu khusus owner, tidak tersedia untuk admin.
              </p>
            )}
          </div>
        </section>

        {/* Form */}
        <section className="order-1 p-6 sm:p-10 md:order-2">
          <h1 className="h-page">Login staf</h1>
          <p className="mt-1 text-sm text-stone-600">Pilih peran Anda, lalu masuk dengan akun yang diberikan.</p>
          {pesan && <div className="mt-5">{pesan}</div>}

          <fieldset className="mt-6">
            <legend className="label">Masuk sebagai</legend>
            <div className="relative grid grid-cols-2 rounded-2xl bg-kayu-50 p-1 ring-1 ring-kayu-100 shadow-[inset_0_1px_2px_rgb(43_29_18/0.08)]">
              <span
                aria-hidden
                className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-xl transition-transform duration-300 ease-lentur ${
                  owner
                    ? "translate-x-full bg-gradient-to-b from-kayu-800 to-kayu-950 shadow-[0_8px_18px_-8px_rgb(43_29_18/0.7)]"
                    : "translate-x-0 bg-white shadow-serat-sm ring-1 ring-kayu-100"
                }`}
              />
              {(Object.keys(TEMA) as PeranStaf[]).map((p) => {
                const aktif = p === peran;
                return (
                  <label
                    key={p}
                    className={`relative z-10 flex cursor-pointer select-none items-center justify-center gap-2 rounded-xl px-2 py-3 text-sm font-semibold transition-colors duration-300 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-madu-500 ${
                      aktif ? (p === "superadmin" ? "text-madu-300" : "text-kayu-950") : "text-stone-500 hover:text-kayu-900"
                    }`}
                  >
                    <input type="radio" name="peran" value={p} checked={aktif} onChange={() => pilih(p)} className="sr-only" />
                    <Icon name={TEMA[p].ikon} className="h-4.5 w-4.5" />
                    {TEMA[p].label}
                    <span className={`hidden text-xs font-normal sm:inline ${aktif ? "opacity-80" : "opacity-60"}`}>{TEMA[p].sebutan}</span>
                  </label>
                );
              })}
            </div>
            <FieldError name="peran" />
          </fieldset>

          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="email" className="label">{owner ? "Email owner" : "Email karyawan"}</label>
              <input id="email" name="email" type="email" autoComplete="username" required placeholder="nama@jatikembang.local" className="input" />
              <FieldError name="email" />
            </div>
            <div>
              <label htmlFor="password" className="label">Password</label>
              <PasswordInput id="password" name="password" autoComplete="current-password" />
              <FieldError name="password" />
            </div>
            <SubmitButton className={`${owner ? "btn-accent" : "btn-dark"} btn-lg w-full`} pendingText="Memeriksa akun…">
              Masuk sebagai {t.label}
              <Icon name="panah" className="h-4.5 w-4.5" />
            </SubmitButton>
          </div>

          <p className="mt-5 text-xs text-stone-500">
            Setelah masuk, Anda dibawa ke {t.panel.toLowerCase()}. Akun staf tidak bisa didaftarkan sendiri; akun karyawan dibuat oleh owner.
          </p>
          <p className="mt-4 border-t border-kayu-100 pt-4 text-sm text-stone-600">
            Belanja sebagai pelanggan? <Link href="/masuk" className="link">Masuk di halaman pelanggan</Link>
          </p>
        </section>
      </div>
    </div>
  );
}
