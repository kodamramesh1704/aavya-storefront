'use client';
import { useState, useTransition } from 'react';
import { updateOrderStatus } from '../../actions';
import { ORDER_STATUSES } from '@/lib/orders';

export function StatusSelect({ id, status }: { id: string; status: string }) {
  const [value, setValue] = useState(status);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState('');
  return (
    <span className="flex items-center gap-2">
      <label htmlFor={`st-${id}`} className="sr-only">Status for order {id}</label>
      <select id={`st-${id}`} value={value} disabled={pending} className="input h-10 w-auto"
        onChange={(e) => { const next = e.target.value; const prev = value; setValue(next); start(async () => { const r = await updateOrderStatus(id, next); if (!r.ok) { setValue(prev); setMsg(r.error ?? 'Failed'); } else setMsg('Saved'); setTimeout(() => setMsg(''), 2000); }); }}>
        {ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
      </select>
      <span aria-live="polite" className="w-12 text-xs text-muted">{pending ? 'Saving…' : msg}</span>
    </span>
  );
}
