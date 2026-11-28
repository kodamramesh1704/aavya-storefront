import type { Metadata } from 'next';
import { getCollection } from '@/lib/api';
import { CollectionPage } from '@/components/plp/CollectionPage';

export const metadata: Metadata = { title: 'Sale', description: 'Handcrafted Indian wear at reduced prices. Limited sizes.', alternates: { canonical: '/sale' } };

/**
 * /sale is driven entirely by compareAtPrice > price (see lib/catalog.ts).
 * Reading searchParams renders it per request, so the filtered grid is in the
 * server HTML (crawlable) instead of bailing out to client-only rendering.
 */
export default async function SalePage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await searchParams;
  const c = (await getCollection('sale'))!;
  return <CollectionPage title={c.meta.title} description={c.meta.description} banner={c.meta.banner} seoText={c.meta.seoText} products={c.products} crumbs={[{ label: 'Sale' }]} />;
}
