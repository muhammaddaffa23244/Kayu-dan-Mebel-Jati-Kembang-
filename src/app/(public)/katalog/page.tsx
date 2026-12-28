import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { bacaFilter, CatalogView } from "@/components/CatalogView";
import { JsonLd } from "@/components/JsonLd";
import { SeoInternalLink } from "@/components/SeoInternalLink";
import { Breadcrumb } from "@/components/ui/Ui";
import { getKategoriList } from "@/lib/data";
import { jsonLdBreadcrumb } from "@/lib/json-ld";
import { buildMetadata, getSeoByUrl } from "@/lib/seo";

const JEJAK = [{ label: "Beranda", href: "/" }, { label: "Katalog & pencarian" }];

type Props = { searchParams: Promise<{ q?: string; kategori?: string; urut?: string; halaman?: string; min?: string; max?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = await searchParams;
  const seo = await getSeoByUrl("/katalog");
  const meta = buildMetadata({
    path: "/katalog",
    title: seo?.title ?? "Katalog Kusen, Pintu, Jendela & Mebel Jati | Jati Kembang",
    description:
      seo?.meta_description ??
      "Daftar produk kayu jati Jati Kembang Madiun: kusen, pintu, jendela, kursi, meja, dipan, rak, dan lemari. Lihat ukuran, spesifikasi, dan harga.",
    keyword: seo?.keyword,
  });
  // Halaman hasil pencarian tidak perlu diindeks (menghindari konten duplikat).
  return q ? { ...meta, robots: { index: false, follow: true } } : meta;
}

export default async function KatalogPage({ searchParams }: Props) {
  const sp = await searchParams;
  // Filter kategori diarahkan ke URL kategori yang ramah SEO (/kategori/<slug>).
  if (sp.kategori) {
    const valid = (await getKategoriList()).some((k) => k.slug === sp.kategori);
    if (valid) {
      const qs = new URLSearchParams();
      if (sp.q) qs.set("q", sp.q);
      if (sp.min) qs.set("min", sp.min);
      if (sp.max) qs.set("max", sp.max);
      if (sp.urut) qs.set("urut", sp.urut);
      redirect(`/kategori/${sp.kategori}${qs.size ? `?${qs}` : ""}`);
    }
  }
  const seo = await getSeoByUrl("/katalog");
  const filter = bacaFilter(sp);

  return (
    <div className="container-page py-8">
      <Breadcrumb items={JEJAK} />
      <JsonLd data={jsonLdBreadcrumb(JEJAK)} />
      <h1 className="h-page">{filter.q ? <>Hasil pencarian “{filter.q}”</> : (seo?.heading ?? "Katalog & pencarian")}</h1>
      <p className="mt-1 text-stone-600">Kusen, pintu, jendela, dan mebel berbahan kayu jati.</p>
      {!filter.q && <SeoInternalLink href={seo?.internal_link} />}
      <div className="mt-6">
        <CatalogView filter={filter} kategori={null} basePath="/katalog" />
      </div>
    </div>
  );
}
