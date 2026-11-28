import Link from 'next/link';
import { notFound } from 'next/navigation';
import { rest } from '@/lib/supabase';
import type { BannerRow } from '@/lib/banners';
import { BannerForm } from '../BannerForm';

export const metadata = { title: 'Edit banner' };

export default async function EditBanner({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { id } = await params;
  const { created } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [r] = await rest<BannerRow[]>(`banners?select=*&id=eq.${id}`);
  if (!r) notFound();
  return (
    <div className="space-y-6">
      <p className="text-sm"><Link href="/admin/banners" className="link">← Homepage banners</Link></p>
      <h1 className="text-display-md">{r.title}</h1>
      {created && <p role="status" className="border border-success/40 bg-success/5 px-4 py-3 text-sm text-success">Banner created and added at the end of the slideshow. Use ↑ ↓ on the banners list to reorder.</p>}
      <BannerForm key={r.id} initial={{ id: r.id, active: r.active, eyebrow: r.eyebrow, title: r.title, body: r.body, ctaLabel: r.cta_label, ctaHref: r.cta_href, desktopUrl: r.desktop_url, desktopPath: r.desktop_path, mobileUrl: r.mobile_url, mobilePath: r.mobile_path, alt: r.alt }} />
    </div>
  );
}
