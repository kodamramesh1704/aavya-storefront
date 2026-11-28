export const ORDER_STATUSES = ['Placed', 'Packed', 'Shipped', 'Out for delivery', 'Delivered', 'Cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
/** Letter sizes are upper-cased (s → S); anything else ("Free Size", "32") is kept as typed. */
export const normaliseSize = (s: string) => (/^(x{0,3}[sml]|x{0,3}l)$/i.test(s.trim()) ? s.trim().toUpperCase() : s.trim());
