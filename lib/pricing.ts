// Pure pricing logic shared by the browser (cart/checkout) and the server (order API).
import { brand } from '@/brand.config';
import type { CartLine } from '@/types';

export const GIFT_WRAP_FEE = 99;

export const cartSubtotal = (lines: CartLine[]) => lines.reduce((s, l) => s + l.price * l.qty, 0);
export const cartMrp = (lines: CartLine[]) => lines.reduce((s, l) => s + (l.compareAtPrice ?? l.price) * l.qty, 0);
export const cartCount = (lines: CartLine[]) => lines.reduce((s, l) => s + l.qty, 0);

export function computeTotals(lines: CartLine[], coupon: string | null, giftWrap: boolean, shippingFee?: number, paymentFee = 0) {
  const subtotal = cartSubtotal(lines);
  const c = coupon ? brand.coupons[coupon] : null;
  const couponValid = c && (!c.min || subtotal >= c.min);
  const discount = couponValid ? (c!.type === 'percent' ? Math.round((subtotal * c!.value) / 100) : c!.value) : 0;
  const afterDiscount = subtotal - discount;
  const shipping = shippingFee ?? (afterDiscount >= brand.shipping.freeThreshold || lines.length === 0 ? 0 : brand.shipping.standardFee);
  const gift = giftWrap ? GIFT_WRAP_FEE : 0;
  const total = afterDiscount + shipping + gift + paymentFee;
  // Prices are GST-inclusive; show the embedded GST for transparency (assumes 12% apparel slab for display only).
  const gst = Math.round(total - total / 1.12);
  return { subtotal, mrp: cartMrp(lines), discount, couponApplied: couponValid ? coupon : null, shipping, gift, paymentFee, total, gst };
}
