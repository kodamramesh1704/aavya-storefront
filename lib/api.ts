/**
 * DATA ACCESS LAYER: the only module that knows where data comes from.
 * Source: Supabase when SUPABASE_URL + SUPABASE_SECRET_KEY are set (see lib/supabase.ts),
 * otherwise the bundled demo catalogue in data/products.json.
 * Storefront reads are cached for 60s and tagged 'products'; the admin
 * revalidates that tag on every save so changes appear immediately.
 */
import raw from '@/data/products.json';
import type { Product } from '@/types';
import { getCollectionMeta } from './catalog';
import { sort } from './product-utils';
import { keyProblem, rest, sbEnabled } from './supabase';
export { discountPct, sort, applyFilters } from './product-utils';
export { checkPincode, lookupPincode, type PincodeResult } from './pincode';

const demo = raw as unknown as Product[];

type Row = {
  id: string; slug: string; name: string; sku: string; category: string; sub_brand: string; collections: string[]; occasion: string[];
  fabric: string; technique: string; price: number; compare_at_price: number | null; colors: { name: string; hex: string }[];
  description: string; details: string[]; care: string[]; tags: string[]; popularity: number; created_at: string;
  product_images: { url: string; alt: string; position: number }[];
  product_variants: { size: string; stock: number; position: number }[];
};
export const PRODUCT_SELECT = '*,product_images(url,alt,position),product_variants(size,stock,position)';

export function rowToProduct(r: Row): Product {
  const variants = [...r.product_variants].sort((a, b) => a.position - b.position);
  const images = [...r.product_images].sort((a, b) => a.position - b.position).map(({ url, alt }) => ({ src: url, alt }));
  return {
    id: r.id, slug: r.slug, name: r.name, sku: r.sku, category: r.category, subBrand: r.sub_brand, collections: r.collections,
    occasion: r.occasion, fabric: r.fabric, technique: r.technique, price: r.price, compareAtPrice: r.compare_at_price,
    colors: r.colors?.length ? r.colors : [{ name: 'Default', hex: '#CCCCCC' }],
    sizes: variants.map((v) => v.size), stock: Object.fromEntries(variants.map((v) => [v.size, v.stock])),
    images: images.length ? images : [{ src: '/placeholder/size-guide.webp', alt: r.name }],
    description: r.description, details: r.details, care: r.care, tags: r.tags, createdAt: r.created_at, popularity: r.popularity,
  };
}

async function load(): Promise<Product[]> {
  if (!sbEnabled) return demo;
  const problem = keyProblem();
  if (problem) {
    console.error('[api] ' + problem + ' Serving the demo catalogue until it is fixed.');
    return demo;
  }
  try {
    const rows = await rest<Row[]>(`products?select=${PRODUCT_SELECT}&status=eq.active&order=created_at.desc`, { revalidate: 60, tags: ['products'] });
    if (!rows.length) console.warn('[api] Supabase returned 0 active products. If the store should have products, check that SUPABASE_SECRET_KEY is the service_role/secret key (anon keys are blocked by RLS).');
    return rows.map(rowToProduct);
  } catch (e) {
    console.error('[api] Supabase read failed, serving demo catalogue:', (e as Error).message);
    return demo;
  }
}

export async function getAllProducts(): Promise<Product[]> {
  return load();
}
export async function getProductBySlug(slug: string): Promise<Product | undefined> {
  const products = await load();
  return products.find((p) => p.slug === slug);
}
export async function getProductsByIds(ids: string[]): Promise<Product[]> {
  const products = await load();
  return ids.map((id) => products.find((p) => p.id === id)).filter(Boolean) as Product[];
}
export async function getNewArrivals(subBrand?: string, limit = 8) {
  const products = await load();
  return sort(products.filter((p) => p.tags.includes('new') && (!subBrand || p.subBrand === subBrand)), 'new').slice(0, limit);
}
export async function getBestsellers(limit = 8) {
  const products = await load();
  return sort(products.filter((p) => p.tags.includes('bestseller')), 'bestselling').slice(0, limit);
}
/** Complementary categories for "Complete the look" */
const PAIRS: Record<string, string[]> = {
  kurtas: ['accessories', 'co-ords'], 'suit-sets': ['accessories'], sarees: ['accessories'], lehengas: ['accessories', 'sarees'],
  dresses: ['accessories'], 'co-ords': ['accessories', 'kurtas'], accessories: ['kurtas', 'suit-sets'], 'home-living': ['home-living'],
};
export async function getCompleteTheLook(p: Product, limit = 4) {
  const products = await load();
  return products.filter((x) => x.id !== p.id && PAIRS[p.category]?.includes(x.category)).sort((a, b) => b.popularity - a.popularity).slice(0, limit);
}
export async function getRelated(p: Product, limit = 8) {
  const products = await load();
  return products
    .filter((x) => x.id !== p.id && x.category === p.category)
    .concat(products.filter((x) => x.id !== p.id && x.category !== p.category && x.occasion.some((o) => p.occasion.includes(o))))
    .slice(0, limit);
}
export async function searchProducts(q: string, limit = 6) {
  const products = await load();
  const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return products
    .filter((p) => terms.every((t) => [p.name, p.category, p.fabric, p.technique, ...p.occasion, ...p.colors.map((c) => c.name)].join(' ').toLowerCase().includes(t)))
    .slice(0, limit);
}

// ---------- Collections / PLP ----------
export async function getCollection(slug: string, subBrand?: string) {
  const products = await load();
  const meta = getCollectionMeta(slug);
  if (!meta) return null;
  const items = products.filter((p) => meta.filter(p) && (!subBrand || p.subBrand === subBrand));
  const { filter, ...rest } = meta;
  return { meta: rest, products: items };
}

