"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Menu lipat berbasis <details> (tetap berfungsi tanpa JavaScript).
 * Dengan JavaScript, menu tertutup otomatis saat tautan di dalamnya diklik, pindah halaman,
 * klik di luar menu, atau menekan Escape.
 */
export function Disclosure({
  summary,
  summaryClassName,
  className,
  children,
  label,
  fokusInput = false,
}: {
  summary: ReactNode;
  summaryClassName?: string;
  className?: string;
  children: ReactNode;
  label: string;
  /** Fokuskan kolom isian pertama saat menu dibuka (mis. panel cari). */
  fokusInput?: boolean;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && ref.current?.open) ref.current.open = false;
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details
      ref={ref}
      data-lipat=""
      className={`group relative ${className ?? ""}`}
      onToggle={(e) => {
        if (fokusInput && e.currentTarget.open) e.currentTarget.querySelector("input")?.focus();
      }}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a") && ref.current) ref.current.open = false;
      }}
    >
      <summary aria-label={label} className={`cursor-pointer list-none [&::-webkit-details-marker]:hidden ${summaryClassName ?? ""}`}>
        {summary}
      </summary>
      {children}
    </details>
  );
}
