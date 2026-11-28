'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cx } from '@/lib/format';

const LINKS = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/products', label: 'Products' },
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/banners', label: 'Homepage banners' },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-3 lg:pb-0">
      {LINKS.map((l) => {
        const active = l.href === '/admin' ? path === '/admin' : path.startsWith(l.href);
        return <Link key={l.href} href={l.href} aria-current={active ? 'page' : undefined} className={cx('shrink-0 rounded px-3 py-2 text-sm', active ? 'bg-bg/15 font-medium' : 'text-bg/80 hover:bg-bg/10 hover:text-bg')}>{l.label}</Link>;
      })}
      <a href="/" target="_blank" rel="noopener noreferrer" className="shrink-0 rounded px-3 py-2 text-sm text-bg/80 hover:bg-bg/10 hover:text-bg">View store ↗</a>
    </nav>
  );
}
