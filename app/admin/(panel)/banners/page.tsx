import Image from 'next/image';
import Link from 'next/link';
import { rest } from '@/lib/supabase';
import type { BannerRow } from '@/lib/banners';
import { BannerRowControls } from './BannerRowControls';

export const metadata = { title: 'Homepage banners' };

export default async function Banners({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const { deleted } = await searchParams;
  const rows = await rest<BannerRow[]>('banners?select=*&order=position.asc');
  const live = rows.filter((r) => r.active).length;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-display-md">Homepage banners</h1>
          <p className="mt-1 text-sm text-muted">The big slideshow at the top of the homepage. {live} of {rows.length} showing, in this order. Changes appear on the store within a minute.</p>
        </div>
        <Link href="/admin/banners/new" className="btn-primary h-11">Add banner</Link>
      </div>
      {deleted && <p role="status" className="border border-success/40 bg-success/5 px-4 py-3 text-sm">Banner deleted.</p>}
      {!live && rows.length > 0 && <p role="alert" className="border border-sale/40 bg-sale/5 px-4 py-3 text-sm text-sale">No banner is switched on, so the store shows the default demo banners.</p>}
      <ol className="space-y-3">
        {rows.map((b, i) => (
          <li key={b.id} className="flex flex-wrap items-center gap-4 border border-line bg-surface p-3">
            <span className="w-6 text-center text-sm text-muted">{i + 1}</span>
            <span className="relative h-16 w-28 shrink-0 overflow-hidden bg-line/40"><Image src={b.desktop_url} alt="" fill sizes="112px" className="object-cover" /></span>
            <Link href={`/admin/banners/${b.id}`} className="min-w-0 flex-1 hover:underline">
              <span className="block truncate font-medium">{b.title}</span>
              <span className="block truncate text-xs text-muted">{b.eyebrow && `${b.eyebrow} · `}{b.cta_label} → {b.cta_href}</span>
            </Link>
            <BannerRowControls id={b.id} active={b.active} title={b.title} first={i === 0} last={i === rows.length - 1} />
          </li>
        ))}
      </ol>
      {!rows.length && <p className="text-sm text-muted">No banners yet. The store is showing the default demo banners. Add your first one.</p>}
    </div>
  );
}
