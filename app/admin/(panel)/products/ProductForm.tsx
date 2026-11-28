'use client';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { brand } from '@/brand.config';
import { CATEGORIES, OCCASIONS } from '@/lib/catalog';
import { deleteProduct, saveProduct, uploadProductImage, type ProductInput } from '../../actions';
import { cx } from '@/lib/format';

import { SIZE_PRESETS as PRESETS } from '@/lib/admin-defaults';
const COLLECTIONS = [{ slug: 'festive', name: 'The Festive Edit' }, { slug: 'summer-linen', name: 'Summer Linen' }];


function Section({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
  return (
    <fieldset className="space-y-4 border border-line bg-surface p-5">
      <legend className="-ml-1 px-1 text-lg font-medium">{title}</legend>
      {hint && <p className="-mt-2 text-sm text-muted">{hint}</p>}
      {children}
    </fieldset>
  );
}

export function ProductForm({ initial }: { initial: ProductInput }) {
  const [p, setP] = useState<ProductInput>(initial);
  const [error, setError] = useState<{ error: string; field?: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [uploadErr, setUploadErr] = useState('');
  const [pending, start] = useTransition();
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const fileRef = useRef<HTMLInputElement>(null);
  const errRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const set = <K extends keyof ProductInput>(k: K, v: ProductInput[K]) => { setP((x) => ({ ...x, [k]: v })); setSaved(false); };
  const toggle = (k: 'collections' | 'occasion' | 'tags', v: string) => set(k, p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v]);
  const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const invalid = (f: string) => error?.field === f;

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploadErr('');
    for (const file of Array.from(files)) {
      if (file.size > 4 * 1024 * 1024) { setUploadErr(`${file.name} is larger than 4 MB.`); continue; }
      setUploading((n) => n + 1);
      const fd = new FormData();
      fd.append('file', file);
      const r = await uploadProductImage(fd);
      setUploading((n) => n - 1);
      if (r.ok) setP((x) => ({ ...x, images: [...x.images, { url: r.url, path: r.path, alt: '' }] }));
      else setUploadErr(r.error);
    }
    if (fileRef.current) fileRef.current.value = '';
    setSaved(false);
  };
  const moveImage = (i: number, d: -1 | 1) => {
    const imgs = [...p.images];
    const j = i + d;
    if (j < 0 || j >= imgs.length) return;
    [imgs[i], imgs[j]] = [imgs[j], imgs[i]];
    set('images', imgs);
  };

  const submit = (status?: 'active' | 'draft') => {
    const payload = { ...p, status: status ?? p.status };
    start(async () => {
      const r = await saveProduct(payload);
      if (r.ok) {
        setError(null); setSaved(true); setP(payload);
        if (!p.id) router.replace(`/admin/products/${r.id}?created=1`);
        else router.refresh();
      } else {
        setError(r); setSaved(false);
        setTimeout(() => errRef.current?.focus(), 0);
      }
    });
  };

  const totalStock = p.variants.reduce((s, v) => s + (v.stock || 0), 0);

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate className="space-y-6 pb-24">
      <div ref={errRef} tabIndex={-1} aria-live="assertive" className="focus:outline-none">
        {error && <p role="alert" className="border border-sale/40 bg-sale/5 px-4 py-3 text-sm text-sale">{error.error}</p>}
        {saved && <p role="status" className="border border-success/40 bg-success/5 px-4 py-3 text-sm text-success">Saved. Changes appear on the store within a few seconds.</p>}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Section title="Basics">
            <div>
              <label htmlFor="name" className="label">Product name</label>
              <input id="name" className="input" value={p.name} aria-invalid={invalid('name')}
                onChange={(e) => { const name = e.target.value; setP((x) => ({ ...x, name, slug: slugTouched ? x.slug : slugify(name) })); setSaved(false); }} />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="slug" className="label">URL slug</label>
                <input id="slug" className="input" value={p.slug} aria-invalid={invalid('slug')} aria-describedby="slug-hint" onChange={(e) => { setSlugTouched(true); set('slug', slugify(e.target.value)); }} />
                <p id="slug-hint" className="mt-1 truncate text-xs text-muted">/products/{p.slug || '…'}</p>
              </div>
              <div><label htmlFor="sku" className="label">SKU</label><input id="sku" className="input uppercase" value={p.sku} aria-invalid={invalid('sku')} onChange={(e) => set('sku', e.target.value.toUpperCase())} /></div>
            </div>
            <div>
              <label htmlFor="description" className="label">Description</label>
              <textarea id="description" rows={4} className="input h-auto py-3" value={p.description} onChange={(e) => set('description', e.target.value)} />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div><label htmlFor="details" className="label">Product details <span className="font-normal text-muted">(one per line)</span></label><textarea id="details" rows={4} className="input h-auto py-3" value={p.details.join('\n')} onChange={(e) => set('details', e.target.value.split('\n'))} /></div>
              <div><label htmlFor="care" className="label">Care instructions <span className="font-normal text-muted">(one per line)</span></label><textarea id="care" rows={4} className="input h-auto py-3" value={p.care.join('\n')} onChange={(e) => set('care', e.target.value.split('\n'))} /></div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div><label htmlFor="fabric" className="label">Fabric</label><input id="fabric" className="input" value={p.fabric} onChange={(e) => set('fabric', e.target.value)} placeholder="e.g. Chanderi" /></div>
              <div><label htmlFor="technique" className="label">Craft technique</label><input id="technique" className="input" value={p.technique} onChange={(e) => set('technique', e.target.value)} placeholder="e.g. Block-Printed" /></div>
            </div>
          </Section>

          <Section title="Images" hint="First image is the main photo; the second appears on hover. JPG/PNG/WebP up to 4 MB. Images are resized and converted to WebP automatically.">
            {p.images.length > 0 && (
              <ol className="space-y-3">
                {p.images.map((img, i) => (
                  <li key={img.url} className={cx('flex gap-3 border p-3', invalid('images') && !img.alt.trim() ? 'border-sale' : 'border-line')}>
                    <span className="relative h-28 w-20 shrink-0 bg-line/40"><Image src={img.url} alt="" fill sizes="80px" className="object-cover" /></span>
                    <div className="flex-1 space-y-2">
                      <label htmlFor={`alt-${i}`} className="label">Alt text {i === 0 && <span className="font-normal text-muted">(main image)</span>} <span className="text-sale" aria-hidden="true">*</span></label>
                      <input id={`alt-${i}`} required className="input h-10" value={img.alt} aria-invalid={invalid('images') && !img.alt.trim()}
                        placeholder="e.g. Model wearing the rust kurta, front view"
                        onChange={(e) => set('images', p.images.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} />
                      <div className="flex gap-3 text-sm">
                        <button type="button" onClick={() => moveImage(i, -1)} disabled={i === 0} className="underline disabled:no-underline disabled:opacity-40">Move up<span className="sr-only"> image {i + 1}</span></button>
                        <button type="button" onClick={() => moveImage(i, 1)} disabled={i === p.images.length - 1} className="underline disabled:no-underline disabled:opacity-40">Move down<span className="sr-only"> image {i + 1}</span></button>
                        <button type="button" onClick={() => set('images', p.images.filter((_, j) => j !== i))} className="text-sale underline">Remove<span className="sr-only"> image {i + 1}</span></button>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            <div>
              <label htmlFor="files" className="btn-outline h-11 cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-primary">
                {uploading ? `Uploading ${uploading}…` : 'Upload images'}
                <input ref={fileRef} id="files" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="sr-only" onChange={(e) => onFiles(e.target.files)} disabled={uploading > 0} />
              </label>
              <p aria-live="polite" className="mt-2 text-sm text-sale">{uploadErr}</p>
            </div>
          </Section>

          <Section title="Sizes & stock" hint={`Total in stock: ${totalStock}. Sizes with 0 stock show as sold out on the store.`}>
            <div className="flex flex-wrap gap-2 text-sm">
              <span className="text-muted">Quick set:</span>
              {Object.entries(PRESETS).map(([k, sizes]) => (
                <button key={k} type="button" className="rounded-full border border-line px-3 py-1 hover:border-ink" onClick={() => set('variants', sizes.map((size) => ({ size, stock: p.variants.find((v) => v.size === size)?.stock ?? 0 })))}>{k}</button>
              ))}
            </div>
            <table className={cx('w-full text-sm', invalid('variants') && 'outline outline-1 outline-sale')}>
              <caption className="sr-only">Sizes and stock</caption>
              <thead><tr className="text-left text-xs uppercase tracking-wider text-muted"><th scope="col" className="pb-2">Size</th><th scope="col" className="pb-2">Stock</th><th scope="col" className="sr-only">Remove</th></tr></thead>
              <tbody>
                {p.variants.map((v, i) => (
                  <tr key={i}>
                    <td className="py-1 pr-3"><label htmlFor={`size-${i}`} className="sr-only">Size {i + 1}</label><input id={`size-${i}`} className="input h-10" value={v.size} onChange={(e) => set('variants', p.variants.map((x, j) => (j === i ? { ...x, size: e.target.value } : x)))} /></td>
                    <td className="py-1 pr-3"><label htmlFor={`stock-${i}`} className="sr-only">Stock for {v.size || `size ${i + 1}`}</label><input id={`stock-${i}`} type="number" min={0} inputMode="numeric" className="input h-10" value={Number.isFinite(v.stock) ? v.stock : ''} onChange={(e) => set('variants', p.variants.map((x, j) => (j === i ? { ...x, stock: Math.max(0, parseInt(e.target.value || '0', 10)) } : x)))} /></td>
                    <td className="py-1 text-right"><button type="button" onClick={() => set('variants', p.variants.filter((_, j) => j !== i))} className="text-sale underline">Remove<span className="sr-only"> size {v.size}</span></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button type="button" onClick={() => set('variants', [...p.variants, { size: '', stock: 0 }])} className="text-sm underline">+ Add size</button>
          </Section>

          <Section title="Colours" hint="Shown as swatches on the product page and in the colour filter.">
            <ul className={cx('space-y-2', invalid('colors') && 'outline outline-1 outline-sale')}>
              {p.colors.map((c, i) => (
                <li key={i} className="flex items-center gap-3">
                  <label htmlFor={`hex-${i}`} className="sr-only">Colour {i + 1} swatch</label>
                  <input id={`hex-${i}`} type="color" value={c.hex} onChange={(e) => set('colors', p.colors.map((x, j) => (j === i ? { ...x, hex: e.target.value } : x)))} className="h-10 w-12 cursor-pointer border border-line bg-surface" />
                  <label htmlFor={`cname-${i}`} className="sr-only">Colour {i + 1} name</label>
                  <input id={`cname-${i}`} className="input h-10 flex-1" placeholder="Colour name, e.g. Rust" value={c.name} onChange={(e) => set('colors', p.colors.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                  {p.colors.length > 1 && <button type="button" onClick={() => set('colors', p.colors.filter((_, j) => j !== i))} className="text-sm text-sale underline">Remove<span className="sr-only"> colour {c.name}</span></button>}
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => set('colors', [...p.colors, { name: '', hex: '#5C1A24' }])} className="text-sm underline">+ Add colour</button>
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Pricing (₹, incl. GST)">
            <div><label htmlFor="price" className="label">Selling price</label><input id="price" type="number" min={1} inputMode="numeric" className="input" aria-invalid={invalid('price')} value={p.price || ''} onChange={(e) => set('price', parseInt(e.target.value || '0', 10))} /></div>
            <div>
              <label htmlFor="mrp" className="label">MRP / compare-at price <span className="font-normal text-muted">(optional)</span></label>
              <input id="mrp" type="number" min={1} inputMode="numeric" className="input" aria-invalid={invalid('compareAtPrice')} aria-describedby="mrp-hint" value={p.compareAtPrice ?? ''} onChange={(e) => set('compareAtPrice', e.target.value ? parseInt(e.target.value, 10) : null)} />
              <p id="mrp-hint" className="mt-1 text-xs text-muted">{p.compareAtPrice && p.price && p.compareAtPrice > p.price ? `Shows as ${Math.round((1 - p.price / p.compareAtPrice) * 100)}% off and appears in /sale.` : 'Set higher than the selling price to put this product on sale.'}</p>
            </div>
          </Section>

          <Section title="Organisation">
            <div><label htmlFor="category" className="label">Category</label><select id="category" className="input" value={p.category} onChange={(e) => set('category', e.target.value)}>{CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></div>
            <div><label htmlFor="sub" className="label">Line</label><select id="sub" className="input" value={p.subBrand} onChange={(e) => set('subBrand', e.target.value)}>{brand.subBrands.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}</select></div>
            <fieldset><legend className="label">Occasions</legend><div className="flex flex-wrap gap-x-4 gap-y-1">{OCCASIONS.map((o) => <label key={o.slug} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.occasion.includes(o.name)} onChange={() => toggle('occasion', o.name)} className="h-4 w-4 accent-[rgb(var(--c-primary))]" />{o.name}</label>)}</div></fieldset>
            <fieldset><legend className="label">Collections</legend><div className="flex flex-wrap gap-x-4 gap-y-1">{COLLECTIONS.map((c) => <label key={c.slug} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.collections.includes(c.slug)} onChange={() => toggle('collections', c.slug)} className="h-4 w-4 accent-[rgb(var(--c-primary))]" />{c.name}</label>)}</div></fieldset>
            <fieldset><legend className="label">Merchandising</legend><div className="flex flex-wrap gap-x-4 gap-y-1">{[['new', 'New arrival'], ['bestseller', 'Bestseller']].map(([v, l]) => <label key={v} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.tags.includes(v)} onChange={() => toggle('tags', v)} className="h-4 w-4 accent-[rgb(var(--c-primary))]" />{l}</label>)}</div></fieldset>
          </Section>

          {p.id && (
            <Section title="Danger zone">
              <button type="button" className="text-sm text-sale underline" onClick={() => { if (confirm(`Delete “${p.name}”? This also deletes its images and cannot be undone.`)) start(() => deleteProduct(p.id!)); }}>Delete this product</button>
            </Section>
          )}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur lg:left-[220px]">
        <div className="flex flex-wrap items-center justify-end gap-3 px-4 py-3 md:px-8">
          <span className="mr-auto text-sm text-muted">Status: <strong className={p.status === 'active' ? 'text-success' : ''}>{p.status === 'active' ? 'Active (visible on store)' : 'Draft (hidden)'}</strong></span>
          {p.status === 'active'
            ? <button type="button" disabled={pending || uploading > 0} onClick={() => submit('draft')} className="btn-outline h-11">Unpublish</button>
            : <button type="button" disabled={pending || uploading > 0} onClick={() => submit('draft')} className="btn-outline h-11">Save draft</button>}
          <button type="button" disabled={pending || uploading > 0} onClick={() => submit('active')} className="btn-primary h-11">{pending ? 'Saving…' : p.status === 'active' ? 'Save' : 'Publish'}</button>
        </div>
      </div>
    </form>
  );
}
