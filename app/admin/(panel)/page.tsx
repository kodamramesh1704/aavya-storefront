import Link from 'next/link';
import { rest } from '@/lib/supabase';
import { formatPrice } from '@/lib/format';

export const metadata = { title: 'Dashboard' };

type OrderRow = { id: string; created_at: string; email: string; total: number; status: string };

export default async function Dashboard() {
  const [products, lowStock, orders] = await Promise.all([
    rest<{ id: string; status: string }[]>('products?select=id,status'),
    rest<{ size: string; stock: number; products: { id: string; name: string } }[]>('product_variants?select=size,stock,products(id,name)&stock=lte.2&order=stock.asc&limit=8'),
    rest<OrderRow[]>('orders?select=id,created_at,email,total,status&order=created_at.desc&limit=200'),
  ]);
  const open = orders.filter((o) => !['Delivered', 'Cancelled'].includes(o.status));
  const revenue = orders.filter((o) => o.status !== 'Cancelled').reduce((s, o) => s + o.total, 0);
  const stats = [
    { label: 'Active products', value: products.filter((p) => p.status === 'active').length, href: '/admin/products' },
    { label: 'Drafts', value: products.filter((p) => p.status === 'draft').length, href: '/admin/products?status=draft' },
    { label: 'Open orders', value: open.length, href: '/admin/orders' },
    { label: 'Revenue (last 200 orders)', value: formatPrice(revenue), href: '/admin/orders' },
  ];
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-display-md">Dashboard</h1>
        <Link href="/admin/products/new" className="btn-primary h-11">Add product</Link>
      </div>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <li key={s.label}><Link href={s.href} className="block border border-line bg-surface p-5 hover:border-ink"><span className="block text-sm text-muted">{s.label}</span><span className="mt-1 block font-display text-3xl">{s.value}</span></Link></li>
        ))}
      </ul>
      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="ro-h" className="border border-line bg-surface p-5">
          <div className="mb-4 flex items-center justify-between"><h2 id="ro-h" className="text-2xl">Recent orders</h2><Link href="/admin/orders" className="link text-sm">All orders</Link></div>
          {orders.length ? (
            <ul className="divide-y divide-line text-sm">
              {orders.slice(0, 6).map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-3">
                  <span><span className="font-medium">#{o.id}</span><span className="block text-muted">{o.email}</span></span>
                  <span className="text-right">{formatPrice(o.total)}<span className="block text-xs text-muted">{o.status}</span></span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">No orders yet. Orders placed on the store appear here.</p>}
        </section>
        <section aria-labelledby="ls-h" className="border border-line bg-surface p-5">
          <h2 id="ls-h" className="mb-4 text-2xl">Low stock</h2>
          {lowStock.length ? (
            <ul className="divide-y divide-line text-sm">
              {lowStock.map((v) => (
                <li key={v.products.id + v.size} className="flex items-center justify-between gap-3 py-3">
                  <Link href={`/admin/products/${v.products.id}`} className="hover:underline">{v.products.name} <span className="text-muted">· {v.size}</span></Link>
                  <span className={v.stock === 0 ? 'font-medium text-sale' : 'font-medium'}>{v.stock === 0 ? 'Sold out' : `${v.stock} left`}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">All sizes have 3 or more in stock.</p>}
        </section>
      </div>
    </div>
  );
}
