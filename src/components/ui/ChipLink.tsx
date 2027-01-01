"use client";

import Link, { useLinkStatus } from "next/link";
import type { ReactNode } from "react";

/*
 * [TAMBAHAN] Tombol filter berbentuk chip (periode data Google, status pesanan, bintang ulasan, urutan katalog).
 * Begitu diklik, chip langsung menampilkan putaran kecil sampai halaman hasil filternya tampil,
 * jadi klik tidak terasa macet walau server masih mengambil data.
 */

function TandaChip() {
  const { pending } = useLinkStatus();
  return <span aria-hidden className={`tanda-chip${pending ? " sedang" : ""}`} />;
}

export function ChipLink({
  href,
  aktif,
  className = "",
  scroll,
  children,
}: {
  href: string;
  aktif: boolean;
  className?: string;
  scroll?: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      scroll={scroll}
      prefetch={false}
      aria-current={aktif ? "true" : undefined}
      className={`chip chip-muat ${aktif ? "chip-aktif" : ""} ${className}`}
    >
      {children}
      <TandaChip />
    </Link>
  );
}
