// TEMPORARY diagnostics for the Supabase connection. Reveals no secrets. Remove after debugging.
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const url = process.env.SUPABASE_URL ?? '';
  const key = process.env.SUPABASE_SECRET_KEY ?? '';
  let keyKind = 'missing';
  if (key.startsWith('sb_secret_')) keyKind = 'sb_secret';
  else if (key.startsWith('sb_publishable_')) keyKind = 'sb_publishable';
  else if (key.startsWith('eyJ')) {
    try { const c = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()); keyKind = `jwt:${c.role} ref:${c.ref}`; } catch { keyKind = 'jwt:unreadable'; }
  } else if (key) keyKind = 'other';
  const out: Record<string, unknown> = {
    urlHost: url.replace(/^https?:\/\//, '').replace(/\/.*/, ''), urlHasPath: /supabase\.co\/./.test(url),
    keyKind, keyLength: key.length, keyHasWhitespace: /\s/.test(key),
  };
  try {
    const r = await fetch(`${url.replace(/\/$/, '')}/rest/v1/products?select=id&limit=3`, { headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}), Prefer: 'count=exact' }, cache: 'no-store' });
    out.restStatus = r.status;
    out.contentRange = r.headers.get('content-range');
    const t = await r.text();
    out.restRows = r.ok ? JSON.parse(t).length : t.slice(0, 120);
  } catch (e) {
    out.restError = (e as Error).message;
  }
  return NextResponse.json(out);
}
