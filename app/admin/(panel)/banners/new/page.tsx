import Link from 'next/link';
import { BannerForm } from '../BannerForm';

export const metadata = { title: 'Add banner' };

export default function NewBanner() {
  return (
    <div className="space-y-6">
      <p className="text-sm"><Link href="/admin/banners" className="link">← Homepage banners</Link></p>
      <h1 className="text-display-md">Add banner</h1>
      <BannerForm initial={{ active: true, eyebrow: '', title: '', body: '', ctaLabel: 'Shop now', ctaHref: '/collections/new-arrivals', desktopUrl: '', desktopPath: null, mobileUrl: '', mobilePath: null, alt: '' }} />
    </div>
  );
}
