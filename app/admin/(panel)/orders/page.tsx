import { rest } from '@/lib/supabase';
import { formatPrice } from '@/lib/format';
import { ORDER_STATUSES } from '@/lib/orders';
import type { Address, CartLine } from '@/types';
import { StatusSelect } from './StatusSelect';

export const metadata = { title: 'Orders' };

type Row = { id: string; created_at: string; email: string; phone: string; address: Address; delivery: { method: string; eta: string }; payment: { method: string }; lines: CartLine[]; total: number; status: string; gift_wrap: boolean; coupon: string | null };

export default async function Orders({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status = '' } = await searchParams;
  const valid = (ORDER_STATUSES as readonly string[]).includes(status);
  const rows = await rest<Row[]>(`orders?select=*&order=created_at.desc&limit=200${valid ? `&status=eq.${encodeURIComponent(status)}` : ''}`);
  return (
    <div className="space-y-6">
      <h1 className="text-display-md">Orders <span className="font-sans text-base text-muted">({rows.length})</span></h1>
      <nav aria-label="Filter orders by status" className="flex flex-wrap gap-2 text-sm">
        {['', ...ORDER_STATUSES].map((s) => (
          <a key={s || 'all'} href={s ? `/admin/orders?status=${encodeURIComponent(s)}` : '/admin/orders'} aria-current={status === s ? 'page' : undefined}
            className={`rounded-full border px-3 py-1.5 ${status === s ? 'border-ink bg-ink text-bg' : 'border-line hover:border-ink'}`}>{s || 'All'}</a>
        ))}
      </nav>
      {rows.length ? (
        <ul className="space-y-3">
          {rows.map((o) => (
            <li key={o.id} className="border border-line bg-surface">
              <div className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="text-sm">
                  <p className="font-medium">#{o.id} <span className="font-normal text-muted">· {new Date(o.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span></p>
                  <p className="text-muted">{o.address?.name} · {o.email} · {o.phone}</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-medium">{formatPrice(o.total)}</span>
                  <StatusSelect id={o.id} status={o.status} />
                </div>
              </div>
              <details className="border-t border-line px-4 py-3 text-sm">
                <summary className="cursor-pointer text-muted">{o.lines.reduce((s, l) => s + l.qty, 0)} items · {o.payment?.method} · {o.delivery?.method} delivery</summary>
                <div className="mt-3 grid gap-4 md:grid-cols-2">
                  <ul className="space-y-1">{o.lines.map((l) => <li key={l.key}>{l.qty} × {l.name} <span className="text-muted">({l.size}, {l.color})</span> · {formatPrice(l.price * l.qty)}</li>)}</ul>
                  <p className="text-muted">{o.address?.line1}{o.address?.line2 && `, ${o.address.line2}`}<br />{o.address?.city}, {o.address?.state} {o.address?.pincode}{o.gift_wrap && <><br />Gift wrap requested</>}{o.coupon && <><br />Coupon: {o.coupon}</>}</p>
                </div>
              </details>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">No orders{valid ? ` with status “${status}”` : ''} yet.</p>}
    </div>
  );
}
