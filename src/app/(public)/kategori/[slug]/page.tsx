import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { bacaFilter, CatalogView } from "@/components/CatalogView";
import { JsonLd } from "@/components/JsonLd";
import { SeoInternalLink } from "@/components/SeoInternalLink";
import { Breadcrumb } from "@/components/ui/Ui";
import { getKategoriList } from "@/lib/data";
import { jsonLdBreadcrumb } from "@/lib/json-ld";
import { buildMetadata, getSeoByUrl } from "@/lib/seo";

// Halaman kategori — salah satu halaman sasaran SEO On-Page (Subbab 1.1).

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; urut?: string; halaman?: string; min?: string; max?: string }>;
};

async function getKategori(slug: string) {
  return (await getKategoriList()).find((k) => k.slug === slug) ?? null;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { q } = await searchParams;
  const kategori = await getKategori(slug);
  if (!kategori) return { title: "Kategori tidak ditemukan" };
  const seo = await getSeoByUrl(`/kategori/${slug}`);
  const meta = buildMetadata({
    path: `/kategori/${slug}`,
    title: seo?.title ?? `${kategori.nama_kategori} Kayu Jati Madiun | Jati Kembang`,
    description: seo?.meta_description ?? `${kategori.deskripsi} Lihat ukuran, spesifikasi, dan harga ${kategori.nama_kategori.toLowerCase()} di Jati Kembang, Kota Madiun.`,
    keyword: seo?.keyword,
  });
  return q ? { ...meta, robots: { index: false, follow: true } } : meta;
}

export default async function KategoriPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const kategori = await getKategori(slug);
  if (!kategori) notFound();
  const seo = await getSeoByUrl(`/kategori/${slug}`);

  const jejak = [{ label: "Beranda", href: "/" }, { label: "Katalog", href: "/katalog" }, { label: kategori.nama_kategori }];
  return (
    <div className="container-page py-8">
      <Breadcrumb items={jejak} />
      <JsonLd data={jsonLdBreadcrumb(jejak)} />
      <h1 className="h-page">{seo?.heading ?? kategori.nama_kategori}</h1>
      <p className="mt-2 max-w-3xl whitespace-pre-line text-stone-600">{seo?.deskripsi || kategori.deskripsi}</p>
      <SeoInternalLink href={seo?.internal_link} />
      <div className="mt-6">
        <CatalogView filter={bacaFilter(sp)} kategori={kategori} basePath={`/kategori/${slug}`} />
      </div>
    </div>
  );
}
