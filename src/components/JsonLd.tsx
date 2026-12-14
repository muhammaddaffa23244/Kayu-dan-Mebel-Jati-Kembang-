/**
 * Menyisipkan data terstruktur JSON-LD. Karakter "<" di-escape agar teks dari database
 * (mis. deskripsi produk) tidak bisa menutup tag <script> (pencegahan XSS, sesuai panduan Next.js).
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
