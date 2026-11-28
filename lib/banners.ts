/** Homepage hero banners: Supabase `banners` table when connected, otherwise these defaults. */
import { brand } from '@/brand.config';
import type { Slide } from '@/components/home/HeroCarousel';
import { rest, sbEnabled, keyProblem } from './supabase';

export const DEFAULT_SLIDES: Slide[] = [
  { desktop: '/placeholder/hero-1-desktop.webp', mobile: '/placeholder/hero-1-mobile.webp', alt: 'Model in a rust block-printed kurta set against arched doorways', eyebrow: 'New Season', title: 'The Festive Edit', text: 'Zari, mirror work and rich silks, made for the season of celebrations.', cta: 'Shop the Edit', href: '/collections/festive' },
  { desktop: '/placeholder/hero-2-desktop.webp', mobile: '/placeholder/hero-2-mobile.webp', alt: 'Teal linen co-ord set in soft morning light', eyebrow: brand.subBrands[0].name, title: 'Made for Every Day', text: 'Breathable cottons and linens with quiet, handcrafted detail.', cta: 'Shop Everyday', href: '/collections/everyday' },
  { desktop: '/placeholder/hero-3-desktop.webp', mobile: '/placeholder/hero-3-mobile.webp', alt: 'Maroon embroidered lehenga in a heritage courtyard', eyebrow: 'Bridal & Festive', title: 'Heirlooms in the Making', text: 'Lehengas and sarees, hand-finished over hundreds of hours.', cta: 'Explore Bridal', href: '/collections/bridal-festive' },
];

export type BannerRow = {
  id: string; position: number; active: boolean; eyebrow: string; title: string; body: string; cta_label: string; cta_href: string;
  desktop_url: string; desktop_path: string | null; mobile_url: string; mobile_path: string | null; alt: string;
};

export async function getHeroSlides(): Promise<Slide[]> {
  if (!sbEnabled || keyProblem()) return DEFAULT_SLIDES;
  try {
    const rows = await rest<BannerRow[]>('banners?select=*&active=eq.true&order=position.asc', { revalidate: 60, tags: ['banners'] });
    if (!rows.length) return DEFAULT_SLIDES;
    return rows.map((r) => ({ desktop: r.desktop_url, mobile: r.mobile_url, alt: r.alt, eyebrow: r.eyebrow, title: r.title, text: r.body, cta: r.cta_label, href: r.cta_href }));
  } catch (e) {
    console.error('[banners] read failed, using defaults:', (e as Error).message);
    return DEFAULT_SLIDES;
  }
}
