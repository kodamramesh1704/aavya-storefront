import Link from 'next/link';
import { notFound } from 'next/navigation';
import { rest } from '@/lib/supabase';
import type { ProductInput } from '../../../actions';
import { ProductForm } from '../ProductForm';

export const metadata = { title: 'Edit product' };

type Row = {
  id: string; slug: string; name: string; sku: string; category: string; sub_brand: string; collections: string[]; occasion: string[];
  fabric: string; technique: string; price: number; compare_at_price: number | null; colors: { name: string; hex: string }[];
  description: string; details: string[]; care: string[]; tags: string[]; status: 'active' | 'draft';
  product_images: { url: string; path: string | null; alt: string; position: number }[];
  product_variants: { size: string; stock: number; position: number }[];
};

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { id } = await params;
  const { created } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [r] = await rest<Row[]>(`products?select=*,product_images(url,path,alt,position),product_variants(size,stock,position)&id=eq.${id}`);
  if (!r) notFound();
  const initial: ProductInput = {
    id: r.id, name: r.name, slug: r.slug, sku: r.sku, category: r.category, subBrand: r.sub_brand, collections: r.collections, occasion: r.occasion,
    fabric: r.fabric, technique: r.technique, price: r.price, compareAtPrice: r.compare_at_price, colors: r.colors.length ? r.colors : [{ name: '', hex: '#8A6A22' }],
    description: r.description, details: r.details, care: r.care, tags: r.tags, status: r.status,
    variants: [...r.product_variants].sort((a, b) => a.position - b.position).map(({ size, stock }) => ({ size, stock })),
    images: [...r.product_images].sort((a, b) => a.position - b.position).map(({ url, path, alt }) => ({ url, path, alt })),
  };
  return (
    <div className="space-y-6">
      <p className="text-sm"><Link href="/admin/products" className="link">← Products</Link></p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-display-md">{r.name}</h1>
        {r.status === 'active' && <a href={`/products/${r.slug}`} target="_blank" rel="noopener noreferrer" className="link text-sm">View on store ↗</a>}
      </div>
      {created && <p role="status" className="border border-success/40 bg-success/5 px-4 py-3 text-sm text-success">Product created.</p>}
      <ProductForm key={r.id} initial={initial} />
    </div>
  );
}
