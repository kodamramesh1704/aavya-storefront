'use client';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { deleteBanner, saveBanner, uploadProductImage, type BannerInput } from '../../actions';
import { cx } from '@/lib/format';

const LINKS = [
  ['/collections/new-arrivals', 'New Arrivals'], ['/collections/festive', 'The Festive Edit'], ['/collections/everyday', 'Everyday line'],
  ['/collections/couture', 'Couture line'], ['/collections/bridal-festive', 'Bridal & Festive'], ['/sale', 'Sale'], ['/lookbook/the-festive-edit', 'Lookbook'],
];

function ImagePicker({ label, hint, kind, url, onChange, invalid }: { label: string; hint: string; kind: 'banner-desktop' | 'banner-mobile'; url: string; onChange: (v: { url: string; path: string }) => void; invalid?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const id = `img-${kind}`;
  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) return setErr(`${f.name} is larger than 4 MB.`);
    setErr(''); setBusy(true);
    const fd = new FormData();
    fd.append('file', f); fd.append('kind', kind);
    const r = await uploadProductImage(fd);
    setBusy(false);
    if (ref.current) ref.current.value = '';
    if (r.ok) onChange({ url: r.url, path: r.path }); else setErr(r.error);
  };
  return (
    <div>
      <p className="label">{label}</p>
      <div className={cx('relative overflow-hidden border bg-line/40', kind === 'banner-desktop' ? 'aspect-[24/11]' : 'aspect-[9/14] max-w-[180px]', invalid ? 'border-sale' : 'border-line')}>
        {url ? <Image src={url} alt="" fill sizes="400px" className="object-cover" /> : <span className="absolute inset-0 grid place-items-center text-xs text-muted">No image</span>}
      </div>
      <p className="mt-1 text-xs text-muted">{hint}</p>
      <label htmlFor={id} className="btn-outline mt-2 h-10 cursor-pointer text-xs focus-within:outline focus-within:outline-2 focus-within:outline-primary">
        {busy ? 'Uploading…' : url ? 'Replace image' : 'Upload image'}
        <input ref={ref} id={id} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      <p aria-live="polite" className="mt-1 text-sm text-sale">{err}</p>
    </div>
  );
}

export function BannerForm({ initial }: { initial: BannerInput }) {
  const [b, setB] = useState<BannerInput>(initial);
  const [error, setError] = useState<{ error: string; field?: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const errRef = useRef<HTMLDivElement>(null);
  const set = <K extends keyof BannerInput>(k: K, v: BannerInput[K]) => { setB((x) => ({ ...x, [k]: v })); setSaved(false); };
  const bad = (f: string) => error?.field === f;

  const submit = () => start(async () => {
    const r = await saveBanner(b);
    if (r.ok) {
      setError(null); setSaved(true);
      if (!b.id) router.replace(`/admin/banners/${r.id}?created=1`); else router.refresh();
    } else {
      setError(r); setSaved(false);
      setTimeout(() => errRef.current?.focus(), 0);
    }
  });

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate className="space-y-6 pb-24">
      <div ref={errRef} tabIndex={-1} aria-live="assertive" className="focus:outline-none">
        {error && <p role="alert" className="border border-sale/40 bg-sale/5 px-4 py-3 text-sm text-sale">{error.error}</p>}
        {saved && <p role="status" className="border border-success/40 bg-success/5 px-4 py-3 text-sm text-success">Saved. The homepage updates within a minute.</p>}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <div className="space-y-6">
          <fieldset className="space-y-4 border border-line bg-surface p-5">
            <legend className="-ml-1 px-1 text-lg font-medium">Images</legend>
            <ImagePicker label="Desktop image" hint="Wide/landscape, ideally 2400 × 1100 px. Keep the subject on the right; text sits on the left." kind="banner-desktop" url={b.desktopUrl} invalid={bad('desktop')} onChange={(v) => setB((x) => ({ ...x, desktopUrl: v.url, desktopPath: v.path }))} />
            <ImagePicker label="Mobile image" hint="Tall/portrait, ideally 900 × 1400 px. Text sits at the bottom." kind="banner-mobile" url={b.mobileUrl} invalid={bad('mobile')} onChange={(v) => setB((x) => ({ ...x, mobileUrl: v.url, mobilePath: v.path }))} />
            <div>
              <label htmlFor="alt" className="label">Alt text <span className="text-sale" aria-hidden="true">*</span></label>
              <input id="alt" className="input" value={b.alt} aria-invalid={bad('alt')} aria-describedby="alt-hint" onChange={(e) => set('alt', e.target.value)} placeholder="e.g. Model in a rust lehenga in a sunlit courtyard" />
              <p id="alt-hint" className="mt-1 text-xs text-muted">Describe the photo for people using screen readers. Don’t repeat the headline.</p>
            </div>
          </fieldset>

          <fieldset className="space-y-4 border border-line bg-surface p-5">
            <legend className="-ml-1 px-1 text-lg font-medium">Text & button</legend>
            <div><label htmlFor="eyebrow" className="label">Small label above headline <span className="font-normal text-muted">(optional)</span></label><input id="eyebrow" className="input" value={b.eyebrow} onChange={(e) => set('eyebrow', e.target.value)} placeholder="e.g. New Season" /></div>
            <div><label htmlFor="title" className="label">Headline</label><input id="title" className="input" value={b.title} aria-invalid={bad('title')} onChange={(e) => set('title', e.target.value)} placeholder="e.g. The Festive Edit" /></div>
            <div><label htmlFor="body" className="label">Supporting line <span className="font-normal text-muted">(optional, keep it short)</span></label><textarea id="body" rows={2} maxLength={160} className="input h-auto py-3" value={b.body} onChange={(e) => set('body', e.target.value)} /></div>
            <div className="grid gap-4 md:grid-cols-2">
              <div><label htmlFor="cta" className="label">Button text</label><input id="cta" className="input" value={b.ctaLabel} onChange={(e) => set('ctaLabel', e.target.value)} placeholder="Shop now" /></div>
              <div>
                <label htmlFor="href" className="label">Button link</label>
                <input id="href" className="input" list="link-suggestions" value={b.ctaHref} aria-invalid={bad('ctaHref')} aria-describedby="href-hint" onChange={(e) => set('ctaHref', e.target.value)} />
                <datalist id="link-suggestions">{LINKS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</datalist>
                <p id="href-hint" className="mt-1 text-xs text-muted">Pick a suggestion or paste a page address like /collections/kurtas</p>
              </div>
            </div>
          </fieldset>
        </div>

        <div className="space-y-6">
          <section aria-labelledby="pv-h" className="border border-line bg-surface p-5">
            <h2 id="pv-h" className="mb-3 font-sans text-lg font-medium">Preview</h2>
            <div className="relative aspect-[24/11] overflow-hidden bg-line/40">
              {b.desktopUrl && <Image src={b.desktopUrl} alt="" fill sizes="420px" className="object-cover" />}
              <div className="absolute inset-0 bg-gradient-to-r from-ink/50 via-ink/10" />
              <div className="absolute inset-y-0 left-4 flex max-w-[60%] flex-col justify-center text-white">
                {b.eyebrow && <p className="text-[8px] uppercase tracking-widest">{b.eyebrow}</p>}
                <p className="font-display text-xl leading-tight">{b.title || 'Headline'}</p>
                {b.body && <p className="mt-1 line-clamp-2 text-[9px] text-white/90">{b.body}</p>}
                <span className="mt-2 self-start bg-white px-2 py-1 text-[8px] uppercase text-ink">{b.ctaLabel || 'Shop now'}</span>
              </div>
            </div>
          </section>
          <section className="border border-line bg-surface p-5">
            <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={b.active} onChange={(e) => set('active', e.target.checked)} className="h-4 w-4 accent-[rgb(var(--c-primary))]" />Show this banner on the homepage</label>
            {b.id && <button type="button" className="mt-4 text-sm text-sale underline" onClick={() => { if (confirm(`Delete banner “${b.title}”?`)) start(() => deleteBanner(b.id!)); }}>Delete this banner</button>}
          </section>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur lg:left-[220px]">
        <div className="flex items-center justify-end gap-3 px-4 py-3 md:px-8">
          <button type="submit" disabled={pending} className="btn-primary h-11">{pending ? 'Saving…' : 'Save banner'}</button>
        </div>
      </div>
    </form>
  );
}
