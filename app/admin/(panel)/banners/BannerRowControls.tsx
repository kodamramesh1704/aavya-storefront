'use client';
import { useTransition } from 'react';
import { moveBanner, setBannerActive } from '../../actions';
import { cx } from '@/lib/format';

export function BannerRowControls({ id, active, title, first, last }: { id: string; active: boolean; title: string; first: boolean; last: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className={cx('flex items-center gap-2 text-sm', pending && 'opacity-60')} aria-busy={pending}>
      <button type="button" disabled={first || pending} onClick={() => start(() => moveBanner(id, -1))} className="h-9 border border-line px-3 hover:border-ink disabled:opacity-40" aria-label={`Move ${title} up`}>↑</button>
      <button type="button" disabled={last || pending} onClick={() => start(() => moveBanner(id, 1))} className="h-9 border border-line px-3 hover:border-ink disabled:opacity-40" aria-label={`Move ${title} down`}>↓</button>
      <button type="button" role="switch" aria-checked={active} disabled={pending} onClick={() => start(() => setBannerActive(id, !active))}
        className={cx('h-9 min-w-[4.5rem] rounded-full px-3 text-xs font-medium', active ? 'bg-success/10 text-success' : 'bg-line text-muted')}>
        {active ? 'Showing' : 'Hidden'}<span className="sr-only"> on homepage: {title}</span>
      </button>
    </div>
  );
}
