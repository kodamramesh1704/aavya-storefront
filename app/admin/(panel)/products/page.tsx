import Image from 'next/image';
import Link from 'next/link';
import { rest } from '@/lib/supabase';
import { categoryName } from '@/lib/catalog';
import { formatPrice, cx } from '@/lib/format';

export const metadata = { title: 'Products' };

type Row = { id: string; name: string; sku: string; category: string; price: number; compare_at_price: number | null; status: string; product_images: { url: string; position: number }[]; product_variants: { stock: number }[] };

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; deleted?: string }> }) {
  const { q = '', status = '', deleted } = await searchParams;
  let query = 'products?select=id,name,sku,category,price,compare_at_price,status,product_images(url,position),product_variants(stock)&order=updated_at.desc';
  if (q) query += `&or=(name.ilike.*${encodeURIComponent(q)}*,sku.ilike.*${encodeURIComponent(q)}*)`;
  if (status === 'active' || status === 'draft') query += `&status=eq.${status}`;
  const rows = await rest<Row[]>(query);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-display-md">Products <span className="font-sans text-base text-muted">({rows.length})</span></h1>
        <Link href="/admin/products/new" className="btn-primary h-11">Add product</Link>
      </div>
      {deleted && <p role="status" className="border border-success/40 bg-success/5 px-4 py-3 text-sm">Product deleted.</p>}
      <form className="flex flex-wrap gap-2" role="search">
        <label htmlFor="q" className="sr-only">Search products</label>
        <input id="q" name="q" defaultValue={q} placeholder="Search by name or SKU" className="input h-10 max-w-xs" />
        <label htmlFor="status" className="sr-only">Status</label>
        <select id="status" name="status" defaultValue={status} className="input h-10 w-auto"><option value="">All statuses</option><option value="active">Active</option><option value="draft">Draft</option></select>
        <button className="btn-outline h-10">Filter</button>
      </form>
      <div className="overflow-x-auto border border-line bg-surface">
        <table className="w-full min-w-[640px] text-left text-sm">
          <caption className="sr-only">Products</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wider text-muted">
            <tr><th scope="col" className="p-3">Product</th><th scope="col" className="p-3">Category</th><th scope="col" className="p-3">Price</th><th scope="col" className="p-3">Stock</th><th scope="col" className="p-3">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((p) => {
              const img = [...p.product_images].sort((a, b) => a.position - b.position)[0];
              const stock = p.product_variants.reduce((s, v) => s + v.stock, 0);
              return (
                <tr key={p.id} className="hover:bg-bg">
                  <td className="p-3">
                    <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 font-medium hover:underline">
                      <span className="relative h-14 w-11 shrink-0 bg-line/40">{img && <Image src={img.url} alt="" fill sizes="44px" className="object-cover" />}</span>
                      <span>{p.name}<span className="block text-xs font-normal text-muted">{p.sku}</span></span>
                    </Link>
                  </td>
                  <td className="p-3">{categoryName(p.category)}</td>
                  <td className="p-3">{formatPrice(p.price)}{p.compare_at_price && <s className="ml-1 text-xs text-muted">{formatPrice(p.compare_at_price)}</s>}</td>
                  <td className={cx('p-3', stock === 0 && 'font-medium text-sale')}>{stock === 0 ? 'Sold out' : stock}</td>
                  <td className="p-3"><span className={cx('rounded-full px-2.5 py-1 text-xs', p.status === 'active' ? 'bg-success/10 text-success' : 'bg-line text-muted')}>{p.status === 'active' ? 'Active' : 'Draft'}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length && <p className="p-6 text-sm text-muted">No products match.</p>}
      </div>
    </div>
  );
}
