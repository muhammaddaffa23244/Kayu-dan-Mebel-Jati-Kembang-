"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatRupiah } from "@/lib/format";

type Saran = { nama: string; slug: string; kategori: string; harga: number };

/**
 * Kotak pencarian produk dengan saran saat mengetik.
 * Tetap berupa formulir GET ke /katalog?q=..., sehingga pencarian
 * berfungsi walaupun JavaScript dimatikan.
 */
export function SearchForm({ defaultValue = "", id = "cari-global", ringkas = false }: { defaultValue?: string; id?: string; ringkas?: boolean }) {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState(defaultValue);
  const [saran, setSaran] = useState<Saran[]>([]);
  const [total, setTotal] = useState(0);
  const [buka, setBuka] = useState(false);
  const [aktif, setAktif] = useState(-1);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const kata = q.trim();
    if (kata.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/produk/saran?q=${encodeURIComponent(kata)}`, { signal: ctrl.signal });
        if (!res.ok) return;
        const data = (await res.json()) as { items: Saran[]; total: number };
        setSaran(data.items);
        setTotal(data.total);
        setAktif(-1);
        setBuka(true);
      } catch {
        /* permintaan dibatalkan / jaringan terputus: abaikan */
      }
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const tutup = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setBuka(false);
    };
    document.addEventListener("mousedown", tutup);
    return () => document.removeEventListener("mousedown", tutup);
  }, []);

  const tampil = buka && q.trim().length >= 2;

  return (
    <div ref={wrap} className="relative w-full">
      <form action="/katalog" method="get" role="search" className="flex">
        <label htmlFor={id} className="sr-only">Cari produk</label>
        <input
          id={id}
          type="search"
          name="q"
          value={q}
          autoComplete="off"
          onChange={(e) => {
            setQ(e.target.value);
            if (e.target.value.trim().length < 2) setBuka(false);
          }}
          onFocus={() => saran.length && setBuka(true)}
          onKeyDown={(e) => {
            if (!tampil || saran.length === 0) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setAktif((a) => (a + 1) % saran.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setAktif((a) => (a <= 0 ? saran.length - 1 : a - 1));
            } else if (e.key === "Escape") {
              setBuka(false);
            } else if (e.key === "Enter" && aktif >= 0) {
              e.preventDefault();
              setBuka(false);
              router.push(`/produk/${saran[aktif].slug}`);
            }
          }}
          role="combobox"
          aria-expanded={tampil}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={aktif >= 0 ? `${listId}-${aktif}` : undefined}
          placeholder="Cari kusen, pintu, lemari…"
          className={`w-full min-w-0 rounded-l-full border border-r-0 [&::-webkit-search-cancel-button]:appearance-none border-kayu-200 bg-white px-4 ${ringkas ? "py-2" : "py-2.5"} text-sm text-kayu-950 placeholder:text-stone-400 transition focus:border-madu-500 focus:outline-none focus:ring-4 focus:ring-madu-300/40`}
        />
        <button type="submit" className={`btn-accent shrink-0 rounded-l-none hover:translate-y-0 ${ringkas ? "px-3.5 py-2" : ""}`} aria-label="Cari">
          <Icon name="cari" className="h-4 w-4" />
          {!ringkas && <span className="hidden sm:inline">Cari</span>}
        </button>
      </form>

      {tampil && (
        <div id={listId} role="listbox" className={`absolute top-full z-50 mt-1 ${ringkas ? "right-0 w-96" : "inset-x-0"} panel-melayang overflow-hidden`}>
          {saran.length === 0 ? (
            <p className="px-4 py-3 text-sm text-stone-500">Tidak ada produk yang cocok dengan “{q.trim()}”.</p>
          ) : (
            <>
              {saran.map((s, i) => (
                <a
                  key={s.slug}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={aktif === i}
                  href={`/produk/${s.slug}`}
                  onMouseEnter={() => setAktif(i)}
                  className={`flex items-center justify-between gap-3 px-4 py-2.5 text-sm transition hover:bg-kayu-50 ${aktif === i ? "bg-kayu-50" : ""}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{s.nama}</span>
                    <span className="block text-xs text-stone-500">{s.kategori}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-kayu-700">{formatRupiah(s.harga)}</span>
                </a>
              ))}
              <a href={`/katalog?q=${encodeURIComponent(q.trim())}`} className="block border-t border-kayu-100 bg-kayu-50 px-4 py-2.5 text-sm font-semibold text-kayu-800 hover:bg-kayu-100">
                Lihat semua {total} hasil untuk “{q.trim()}” →
              </a>
            </>
          )}
        </div>
      )}
    </div>
  );
}
