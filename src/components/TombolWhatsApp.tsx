import { getPerusahaan } from "@/lib/data";
import { tautanWhatsApp } from "@/lib/format";

/**
 * Tombol WhatsApp melayang di pojok kanan bawah halaman pembeli. Banyak pembeli mebel ingin bertanya harga
 * atau ukuran dulu sebelum checkout; tombol ini membuka chat dengan pesan pembuka yang sudah terisi.
 * Nomornya diambil dari profil perusahaan (bisa diubah admin), jadi tombol hilang bila nomor belum diisi.
 * Tanpa JavaScript: hanya tautan biasa.
 */
export async function TombolWhatsApp() {
  const perusahaan = await getPerusahaan();
  const nama = perusahaan?.nama_perusahaan ?? "Jati Kembang";
  const url = tautanWhatsApp(perusahaan?.no_telepon, `Halo ${nama}, saya mau tanya tentang produk di website.`);
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener" className="tombol-wa no-print" aria-label={`Tanya ${nama} lewat WhatsApp`}>
      <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="currentColor" aria-hidden>
        <path d="M12 2a10 10 0 0 0-8.66 15l-1.3 4.76 4.88-1.28A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.18-1.14l-.3-.18-2.9.76.78-2.83-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.14c-.25-.12-1.46-.72-1.69-.8-.23-.08-.39-.12-.56.12-.16.25-.64.8-.78.96-.14.17-.29.19-.54.06a6.7 6.7 0 0 1-3.32-2.9c-.25-.43.25-.4.72-1.33.08-.16.04-.3-.02-.43-.06-.12-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.42h-.48a.92.92 0 0 0-.67.31 2.8 2.8 0 0 0-.87 2.08 4.86 4.86 0 0 0 1.02 2.58 11.1 11.1 0 0 0 4.25 3.75c1.58.68 2.2.74 2.99.62.48-.07 1.46-.6 1.67-1.18.2-.58.2-1.07.14-1.18-.06-.1-.22-.16-.47-.28Z" />
      </svg>
      <span className="hidden sm:inline">Tanya lewat WhatsApp</span>
    </a>
  );
}
