// Imports the demo catalogue (data/products.json + public/placeholder/products/*)
// into Supabase so a new client's admin starts with working products.
//
// Usage:
//   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SECRET_KEY=sb_secret_… node scripts/import-to-supabase.mjs
// Options: --replace   delete existing products first
// Run supabase/schema.sql once before this.
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const URL_ = process.env.SUPABASE_URL?.replace(/\/$/, '');
const KEY = process.env.SUPABASE_SECRET_KEY;
if (!URL_ || !KEY) { console.error('Set SUPABASE_URL and SUPABASE_SECRET_KEY.'); process.exit(1); }
const BUCKET = 'product-images';

async function api(p, { method = 'GET', body, headers = {}, raw } = {}) {
  const res = await fetch(`${URL_}${p}`, {
    method,
    headers: { apikey: KEY, ...(KEY.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}), ...(raw ? {} : { 'content-type': 'application/json' }), ...headers },
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${p} → ${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

async function main() {
  const products = JSON.parse(await fs.readFile(path.join(ROOT, 'data/products.json'), 'utf8'));
  if (process.argv.includes('--replace')) {
    await api('/rest/v1/products?id=not.is.null', { method: 'DELETE' });
    console.log('Deleted existing products.');
  }
  const existing = new Set((await api('/rest/v1/products?select=slug')).map((r) => r.slug));
  let done = 0;
  for (const p of products) {
    if (existing.has(p.slug)) continue;
    const [row] = await api('/rest/v1/products', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: {
        slug: p.slug, name: p.name, sku: p.sku, category: p.category, sub_brand: p.subBrand, collections: p.collections, occasion: p.occasion,
        fabric: p.fabric, technique: p.technique, price: p.price, compare_at_price: p.compareAtPrice, colors: p.colors,
        description: p.description, details: p.details, care: p.care, tags: p.tags, popularity: p.popularity, status: 'active', created_at: p.createdAt,
      },
    });
    const images = [];
    for (const [i, img] of p.images.entries()) {
      const file = path.join(ROOT, 'public', img.src);
      const objectPath = `products/demo/${path.basename(img.src)}`;
      await api(`/storage/v1/object/${BUCKET}/${objectPath}`, { method: 'POST', raw: await fs.readFile(file), headers: { 'content-type': 'image/webp', 'x-upsert': 'true', 'cache-control': 'max-age=31536000' } });
      images.push({ product_id: row.id, url: `${URL_}/storage/v1/object/public/${BUCKET}/${objectPath}`, path: objectPath, alt: img.alt, position: i });
    }
    await api('/rest/v1/product_images', { method: 'POST', body: images });
    await api('/rest/v1/product_variants', { method: 'POST', body: p.sizes.map((size, i) => ({ product_id: row.id, size, stock: p.stock[size] ?? 0, position: i })) });
    done++;
    process.stdout.write(`\rImported ${done} products`);
  }
  console.log(`\nDone. ${done} new, ${existing.size} already present.`);
}
main().catch((e) => { console.error('\n' + e.message); process.exit(1); });
