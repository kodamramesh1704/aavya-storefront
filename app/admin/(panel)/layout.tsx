import Link from 'next/link';
import { requireAdmin } from '@/lib/admin-auth';
import { brand } from '@/brand.config';
import { logoutAction } from '../actions';
import { AdminNav } from './AdminNav';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const email = await requireAdmin();
  return (
    <div className="lg:grid lg:min-h-screen lg:grid-cols-[220px_1fr]">
      <a href="#main" className="sr-only-focusable fixed left-2 top-2 z-[200] bg-ink px-4 py-2 text-bg">Skip to content</a>
      <aside className="border-b border-line bg-ink text-bg lg:border-b-0">
        <div className="flex items-center justify-between px-5 py-4 lg:block lg:py-6">
          <Link href="/admin" className="block font-display text-xl tracking-[0.25em]">{brand.logo.text}<span className="block font-sans text-[10px] tracking-[0.3em] text-bg/70">ADMIN</span></Link>
          <form action={logoutAction} className="lg:hidden"><button className="text-xs underline">Log out</button></form>
        </div>
        <AdminNav />
        <div className="hidden px-5 py-6 text-xs text-bg/70 lg:block">
          <p className="truncate" title={email}>{email}</p>
          <form action={logoutAction}><button className="mt-2 underline hover:text-bg">Log out</button></form>
        </div>
      </aside>
      <main id="main" tabIndex={-1} className="min-w-0 px-4 py-6 focus:outline-none md:px-8 md:py-8">{children}</main>
    </div>
  );
}
