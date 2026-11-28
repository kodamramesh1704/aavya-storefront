'use server';
import { randomUUID } from 'node:crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import sharp from 'sharp';
import { endSession, isAdminEmail, requireAdmin, startSession } from '@/lib/admin-auth';
import { normaliseSize, ORDER_STATUSES } from '@/lib/orders';
import { removeImages, rest, sbEnabled, SupabaseError, uploadImage, verifyPassword } from '@/lib/supabase';

// ---------------- Auth ----------------
export async function loginAction(_: unknown, form: FormData): Promise<{ error?: string }> {
  if (!sbEnabled) return { error: 'The admin is not connected to a database yet. Add SUPABASE_URL and SUPABASE_SECRET_KEY.' };
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const password = String(form.get('password') ?? '');
  if (!email || !password) return { error: 'Enter your email and password.' };
  const verified = await verifyPassword(email, password);
  // Same message for every failure so the form doesn't reveal which emails exist.
  if (!verified || !(await isAdminEmail(verified))) return { error: 'Email or password is incorrect, or this account is not an admin.' };
  await startSession(verified);
  redirect('/admin');
}

export async function logoutAction() {
  await endSession();
  redirect('/admin/login');
}

// ---------------- Products ----------------
export type ImageInput = { url: string; path: string | null; alt: string };
export type ProductInput = {
  id?: string;
  name: string; slug: string; sku: string; category: string; subBrand: string;
  collections: string[]; occasion: string[]; fabric: string; technique: string;
  price: number; compareAtPrice: number | null;
  colors: { name: string; hex: string }[];
  description: string; details: string[]; care: string[]; tags: string[];
  status: 'active' | 'draft';
  variants: { size: string; stock: number }[];
  images: ImageInput[];
};
export type SaveResult = { ok: true; id: string } | { ok: false; error: string; field?: string };

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function validate(p: ProductInput): { error: string; field?: string } | null {
  if (p.name.trim().length < 3) return { error: 'Product name must be at least 3 characters.', field: 'name' };
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug)) return { error: 'URL slug can only use lowercase letters, numbers and hyphens.', field: 'slug' };
  if (!p.sku.trim()) return { error: 'SKU is required.', field: 'sku' };
  if (!Number.isInteger(p.price) || p.price <= 0) return { error: 'Price must be a whole number of rupees greater than 0.', field: 'price' };
  if (p.compareAtPrice !== null && (!Number.isInteger(p.compareAtPrice) || p.compareAtPrice <= p.price))
    return { error: 'MRP (compare-at price) must be higher than the selling price, or left empty.', field: 'compareAtPrice' };
  if (!p.variants.length) return { error: 'Add at least one size.', field: 'variants' };
  const sizes = p.variants.map((v) => normaliseSize(v.size).toLowerCase());
  if (sizes.some((s) => !s)) return { error: 'Every size needs a name.', field: 'variants' };
  if (new Set(sizes).size !== sizes.length) return { error: 'Each size can only be listed once.', field: 'variants' };
  if (p.variants.some((v) => !Number.isInteger(v.stock) || v.stock < 0)) return { error: 'Stock must be 0 or more.', field: 'variants' };
  if (!p.images.length && p.status === 'active') return { error: 'Add at least one image before publishing.', field: 'images' };
  const missingAlt = p.images.findIndex((i) => !i.alt.trim());
  if (missingAlt >= 0) return { error: `Image ${missingAlt + 1} needs alt text (describe what the photo shows).`, field: 'images' };
  if (p.colors.some((c) => !c.name.trim() || !/^#[0-9a-f]{6}$/i.test(c.hex))) return { error: 'Every colour needs a name and a valid colour.', field: 'colors' };
  return null;
}

function refreshStorefront(slug?: string) {
  revalidateTag('products');
  revalidatePath('/', 'layout');
  if (slug) revalidatePath(`/products/${slug}`);
}

export async function saveProduct(input: ProductInput): Promise<SaveResult> {
  await requireAdmin();
  const p = { ...input, slug: slugify(input.slug || input.name), sku: input.sku.trim().toUpperCase() };
  const invalid = validate(p);
  if (invalid) return { ok: false, ...invalid };

  const row = {
    slug: p.slug, name: p.name.trim(), sku: p.sku, category: p.category, sub_brand: p.subBrand,
    collections: p.collections, occasion: p.occasion, fabric: p.fabric.trim(), technique: p.technique.trim(),
    price: p.price, compare_at_price: p.compareAtPrice, colors: p.colors,
    description: p.description.trim(), details: p.details.filter(Boolean), care: p.care.filter(Boolean),
    tags: p.tags, status: p.status, updated_at: new Date().toISOString(),
  };

  try {
    let id = p.id;
    let previousImages: { path: string | null }[] = [];
    if (id) {
      previousImages = await rest(`product_images?select=path&product_id=eq.${id}`);
      await rest(`products?id=eq.${id}`, { method: 'PATCH', body: row });
    } else {
      const [created] = await rest<{ id: string }[]>('products', { method: 'POST', body: row, prefer: 'return=representation' });
      id = created.id;
    }
    // Replace variants and images wholesale: simple and always consistent with the form.
    await rest(`product_variants?product_id=eq.${id}`, { method: 'DELETE' });
    await rest('product_variants', { method: 'POST', body: p.variants.map((v, i) => ({ product_id: id, size: normaliseSize(v.size), stock: v.stock, position: i })) });
    await rest(`product_images?product_id=eq.${id}`, { method: 'DELETE' });
    if (p.images.length) await rest('product_images', { method: 'POST', body: p.images.map((img, i) => ({ product_id: id, url: img.url, path: img.path, alt: img.alt.trim(), position: i })) });

    // Delete storage files for images that were removed in this edit.
    const kept = new Set(p.images.map((i) => i.path).filter(Boolean));
    await removeImages(previousImages.map((i) => i.path).filter((x): x is string => !!x && !kept.has(x))).catch(() => {});

    refreshStorefront(p.slug);
    return { ok: true, id: id! };
  } catch (e) {
    const msg = (e as Error).message;
    if (e instanceof SupabaseError && e.status === 409) {
      return msg.includes('sku') ? { ok: false, error: 'Another product already uses this SKU.', field: 'sku' } : { ok: false, error: 'Another product already uses this URL slug.', field: 'slug' };
    }
    return { ok: false, error: `Could not save: ${msg}` };
  }
}

export async function deleteProduct(id: string) {
  await requireAdmin();
  const imgs = await rest<{ path: string | null }[]>(`product_images?select=path&product_id=eq.${id}`);
  await rest(`products?id=eq.${id}`, { method: 'DELETE' });
  await removeImages(imgs.map((i) => i.path).filter((x): x is string => !!x)).catch(() => {});
  refreshStorefront();
  redirect('/admin/products?deleted=1');
}

/** Uploads one image: resized to max 1600px, converted to WebP, stored in Supabase Storage. */
export async function uploadProductImage(form: FormData): Promise<{ ok: true; url: string; path: string } | { ok: false; error: string }> {
  await requireAdmin();
  const file = form.get('file');
  if (!(file instanceof File)) return { ok: false, error: 'No file received.' };
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) return { ok: false, error: `${file.name}: use a JPG, PNG, WebP or AVIF image.` };
  if (file.size > 4 * 1024 * 1024) return { ok: false, error: `${file.name} is larger than 4 MB. Export a smaller version and try again.` };
  try {
    const webp = await sharp(Buffer.from(await file.arrayBuffer())).rotate().resize({ width: 1600, height: 2133, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    const path = `products/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.webp`;
    const url = await uploadImage(path, webp, 'image/webp');
    return { ok: true, url, path };
  } catch (e) {
    return { ok: false, error: `Upload failed: ${(e as Error).message}` };
  }
}

// ---------------- Orders ----------------
export async function updateOrderStatus(id: string, status: string): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  if (!(ORDER_STATUSES as readonly string[]).includes(status)) return { ok: false, error: 'Unknown status.' };
  try {
    await rest(`orders?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: { status, updated_at: new Date().toISOString() } });
    revalidatePath('/admin/orders');
    revalidatePath('/admin');
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
