import Link from "next/link";
import type { ReactNode } from "react";
import { nadaStatus } from "@/lib/pesanan";
import { Icon, type IconName } from "./Icon";

const NADA = {
  netral: "bg-stone-100 text-stone-700 border-stone-200",
  peringatan: "bg-amber-50 text-amber-800 border-amber-200",
  sukses: "bg-green-50 text-green-800 border-green-200",
  bahaya: "bg-red-50 text-red-800 border-red-200",
  info: "bg-sky-50 text-sky-800 border-sky-200",
  proses: "bg-madu-100/60 text-kayu-800 border-madu-300/70",
};

/** Warna titik di depan label status: memberi isyarat cepat tanpa harus membaca teksnya. */
const TITIK = {
  netral: "bg-stone-400",
  peringatan: "bg-amber-500",
  sukses: "bg-green-600",
  bahaya: "bg-red-500",
  info: "bg-sky-500",
  proses: "bg-madu-500",
};

export function Badge({ status, children }: { status: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border py-0.5 pl-2 pr-2.5 text-xs font-semibold ${NADA[nadaStatus(status)]}`}>
      <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${TITIK[nadaStatus(status)]}`} />
      {children}
    </span>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "sukses" | "bahaya" | "peringatan"; children: ReactNode }) {
  const map = {
    info: "border-kayu-200 bg-white text-kayu-900",
    sukses: "border-green-200 bg-green-50 text-green-800",
    bahaya: "border-red-200 bg-red-50 text-red-800",
    peringatan: "border-amber-200 bg-amber-50 text-amber-900",
  };
  return <div className={`rounded-xl border px-4 py-3 text-sm shadow-serat-sm ${map[tone]}`}>{children}</div>;
}

/** Pesan singkat setelah aksi yang mengalihkan halaman (?pesan=... / ?galat=...). */
export function FlashMessage({ pesan, galat }: { pesan?: string; galat?: string }) {
  if (!pesan && !galat) return null;
  return (
    <div className="mb-5" role={galat ? "alert" : "status"}>
      <Notice tone={galat ? "bahaya" : "sukses"}>{galat || pesan}</Notice>
    </div>
  );
}

/** Breadcrumb sebagai internal link dan petunjuk struktur halaman (SEO On-Page). */
export function Breadcrumb({ items, gelap = false }: { items: { label: string; href?: string }[]; gelap?: boolean }) {
  return (
    <nav aria-label="Breadcrumb" className={`mb-4 text-xs ${gelap ? "text-kayu-300" : "text-stone-500"}`}>
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <span aria-hidden>/</span>}
            {item.href ? (
              <Link href={item.href} className="hover:underline">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className={gelap ? "text-kayu-100" : "text-stone-700"}>
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function EmptyState({ title, children, icon }: { title: string; children?: ReactNode; icon?: IconName }) {
  return (
    <div className="rounded-2xl border border-dashed border-kayu-300 bg-white/70 px-6 py-14 text-center">
      {icon && (
        <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-b from-kayu-50 to-kayu-100 text-kayu-700 shadow-serat-sm ring-1 ring-kayu-200/70">
          <Icon name={icon} className="h-7 w-7" />
        </span>
      )}
      <p className="font-display text-2xl text-kayu-950">{title}</p>
      {children && <div className="mt-2 text-sm text-stone-600">{children}</div>}
    </div>
  );
}

export function Stars({ value, className = "" }: { value: number; className?: string }) {
  const full = Math.round(value);
  return (
    <span role="img" aria-label={`${value.toFixed(1)} dari 5 bintang`} className={`inline-flex gap-0.5 align-[-2px] ${className}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} viewBox="0 0 24 24" aria-hidden className={`h-4 w-4 ${n <= full ? "fill-madu-500 text-madu-500" : "fill-kayu-100 text-kayu-200"}`} stroke="currentColor" strokeWidth={1.5}>
          <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
        </svg>
      ))}
    </span>
  );
}

const LANGKAH = ["Keranjang", "Pengiriman", "Pembayaran", "Selesai"] as const;

/** Penunjuk langkah belanja: 1 Keranjang, 2 Pengiriman, 3 Pembayaran, 4 Selesai. */
export function LangkahBelanja({ aktif }: { aktif: 1 | 2 | 3 | 4 }) {
  return (
    <ol aria-label="Langkah belanja" className="mt-4 flex items-center gap-2 text-xs sm:text-sm">
      {LANGKAH.map((l, i) => {
        const n = i + 1;
        const selesai = n < aktif || aktif === 4;
        const sekarang = n === aktif;
        return (
          <li key={l} className="flex flex-1 items-center gap-2" aria-current={sekarang ? "step" : undefined}>
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                selesai ? "border-green-600 bg-green-600 text-white" : sekarang ? "border-kayu-900 bg-kayu-900 text-kayu-50" : "border-kayu-200 bg-white text-stone-400"
              }`}
            >
              {selesai ? <Icon name="centang" className="h-4 w-4" /> : n}
            </span>
            <span className={`hidden whitespace-nowrap sm:inline ${sekarang ? "font-semibold text-kayu-950" : selesai ? "text-green-700" : "text-stone-500"}`}>{l}</span>
            {n < LANGKAH.length && <span aria-hidden className={`h-px flex-1 ${selesai ? "bg-green-600" : "bg-kayu-200"}`} />}
          </li>
        );
      })}
    </ol>
  );
}
