import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { brand } from '@/brand.config';
import type { CartLine, Order } from '@/types';
import { computeTotals } from '@/lib/pricing';
import { sendOrderConfirmation } from '@/lib/email';
import { rest, sbEnabled } from '@/lib/supabase';

/**
 * Order intake. With Supabase connected:
 *  - prices are re-read from the database (the browser's cart is never trusted),
 *  - stock is checked and decremented,
 *  - totals are recomputed server-side and the order is stored.
 * Without Supabase (demo mode) the order is only acknowledged.
 */
export async function POST(req: Request) {
  const order = (await req.json()) as Order;
  if (!order?.id || !/^AV\d{6,}$/.test(order.id) || !order.lines?.length || !order.email) {
    return NextResponse.json({ ok: false, error: 'Invalid order.' }, { status: 400 });
  }
  if (!sbEnabled) {
    await sendOrderConfirmation(order);
    return NextResponse.json({ ok: true, id: order.id, mode: 'demo' });
  }

  try {
    const ids = [...new Set(order.lines.map((l) => l.productId))];
    const rows = await rest<{ id: string; name: string; price: number; compare_at_price: number | null; status: string; product_variants: { size: string; stock: number }[] }[]>(
      `products?select=id,name,price,compare_at_price,status,product_variants(size,stock)&id=in.(${ids.map(encodeURIComponent).join(',')})`,
    );
    const byId = new Map(rows.map((r) => [r.id, r]));
    const lines: CartLine[] = [];
    for (const l of order.lines) {
      const p = byId.get(l.productId);
      const v = p?.product_variants.find((x) => x.size === l.size);
      if (!p || p.status !== 'active' || !v) return NextResponse.json({ ok: false, error: `${l.name} is no longer available.` }, { status: 409 });
      if (v.stock < l.qty) return NextResponse.json({ ok: false, error: v.stock ? `Only ${v.stock} left of ${p.name} in size ${l.size}. Please update your bag.` : `${p.name} in size ${l.size} just sold out.` }, { status: 409 });
      lines.push({ ...l, name: p.name, price: p.price, compareAtPrice: p.compare_at_price });
    }

    const isCod = order.payment?.method === 'Cash on Delivery';
    const preview = computeTotals(lines, order.coupon, order.giftWrap);
    const standard = preview.subtotal - preview.discount >= brand.shipping.freeThreshold ? 0 : brand.shipping.standardFee;
    const shipFee = order.delivery?.method === 'express' ? brand.shipping.expressFee : standard;
    const t = computeTotals(lines, order.coupon, order.giftWrap, shipFee, isCod ? brand.shipping.codFee : 0);

    const stored: Order = { ...order, lines, subtotal: t.subtotal, discount: t.discount, coupon: t.couponApplied, total: t.total, status: 'Placed' };
    await rest('orders', {
      method: 'POST',
      body: {
        id: stored.id, email: stored.email, phone: stored.phone, address: stored.address,
        delivery: { ...stored.delivery, fee: shipFee }, payment: { ...stored.payment, fee: isCod ? brand.shipping.codFee : 0 },
        lines, subtotal: t.subtotal, discount: t.discount, coupon: t.couponApplied, gift_wrap: !!stored.giftWrap, total: t.total, status: 'Placed',
      },
    });
    await Promise.all(lines.map((l) => rest('rpc/decrement_stock', { method: 'POST', body: { p_product: l.productId, p_size: l.size, p_qty: l.qty } })));
    revalidateTag('products');
    await sendOrderConfirmation(stored);
    return NextResponse.json({ ok: true, id: stored.id, total: t.total });
  } catch (e) {
    console.error('[orders]', (e as Error).message);
    return NextResponse.json({ ok: false, error: 'We could not place your order. Please try again.' }, { status: 500 });
  }
}
