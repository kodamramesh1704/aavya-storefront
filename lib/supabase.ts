/**
 * Minimal server-only Supabase client (PostgREST, Storage, Auth) over fetch.
 * The secret key is sent only from the server, in the `apikey` header.
 * NEVER import this from a client component.
 *
 * Env (set in Vercel → Settings → Environment Variables):
 *   SUPABASE_URL         https://<project-ref>.supabase.co
 *   SUPABASE_SECRET_KEY  sb_secret_…   (Supabase → Project Settings → API Keys)
 * When either is missing the store runs on the bundled demo catalogue.
 */
export const SB_URL = process.env.SUPABASE_URL?.replace(/\/$/, '') ?? '';
const SB_KEY = process.env.SUPABASE_SECRET_KEY ?? '';
export const sbEnabled = Boolean(SB_URL && SB_KEY);

/**
 * Auth headers for server-side calls. New `sb_secret_…` keys go in `apikey` only.
 * Legacy JWT keys (service_role, `eyJ…`) must ALSO be sent as a Bearer token:
 * without it Supabase treats the request as `anon`, and RLS returns no rows.
 */
const authHeaders = (): Record<string, string> =>
  SB_KEY.startsWith('eyJ') ? { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } : { apikey: SB_KEY };
export const BUCKET = 'product-images';

type Opts = { method?: string; body?: unknown; prefer?: string; revalidate?: number | false; tags?: string[] };

export class SupabaseError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function call(url: string, init: RequestInit & { next?: { revalidate?: number | false; tags?: string[] } }) {
  const res = await fetch(url, init);
  if (!res.ok) {
    let msg = res.statusText;
    try { const j = await res.json(); msg = j.message || j.msg || j.error_description || j.error || msg; } catch {}
    throw new SupabaseError(res.status, msg);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

/** PostgREST: rest('products?select=*&status=eq.active') */
export function rest<T = unknown>(path: string, o: Opts = {}): Promise<T> {
  const headers: Record<string, string> = { ...authHeaders(), 'content-type': 'application/json' };
  if (o.prefer) headers.Prefer = o.prefer;
  const cacheable = (o.method ?? 'GET') === 'GET' && o.revalidate !== undefined;
  return call(`${SB_URL}/rest/v1/${path}`, {
    method: o.method ?? 'GET',
    headers,
    body: o.body === undefined ? undefined : JSON.stringify(o.body),
    ...(cacheable ? { next: { revalidate: o.revalidate, tags: o.tags } } : { cache: 'no-store' as const }),
  });
}

export const publicImageUrl = (path: string) => `${SB_URL}/storage/v1/object/public/${BUCKET}/${path}`;

export async function uploadImage(path: string, bytes: Buffer | Uint8Array, contentType: string) {
  await call(`${SB_URL}/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST',
    headers: { ...authHeaders(), 'content-type': contentType, 'x-upsert': 'true', 'cache-control': 'max-age=31536000' },
    body: bytes as BodyInit,
    cache: 'no-store',
  });
  return publicImageUrl(path);
}

export async function removeImages(paths: string[]) {
  if (!paths.length) return;
  await call(`${SB_URL}/storage/v1/object/${BUCKET}`, {
    method: 'DELETE',
    headers: { ...authHeaders(), 'content-type': 'application/json' },
    body: JSON.stringify({ prefixes: paths }),
    cache: 'no-store',
  });
}

/** Verify an email/password against Supabase Auth. Returns the user's email or null. */
export async function verifyPassword(email: string, password: string): Promise<string | null> {
  try {
    const r = await call(`${SB_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: SB_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
      cache: 'no-store',
    });
    return (r?.user?.email as string | undefined)?.toLowerCase() ?? null;
  } catch {
    return null;
  }
}

/**
 * Detects the most common setup mistake: pasting the anon / publishable key
 * (which RLS blocks from reading anything) instead of the service_role / secret key.
 */
export function keyProblem(): string | null {
  if (!SB_KEY || SB_KEY === 'proxy-injected') return null;
  if (SB_KEY.startsWith('sb_publishable_')) return 'SUPABASE_SECRET_KEY contains the publishable key. Use the secret key (sb_secret_…) or the legacy service_role key.';
  if (SB_KEY.startsWith('eyJ')) {
    try {
      const role = JSON.parse(Buffer.from(SB_KEY.split('.')[1], 'base64url').toString()).role;
      if (role !== 'service_role') return `SUPABASE_SECRET_KEY contains the “${role}” key. Use the service_role key (Project Settings → API Keys → Legacy → service_role).`;
    } catch {
      return 'SUPABASE_SECRET_KEY is not a valid key. Copy it again with the copy button.';
    }
  } else if (!SB_KEY.startsWith('sb_secret_')) {
    return 'SUPABASE_SECRET_KEY does not look like a Supabase key. Copy the service_role or sb_secret_ key again.';
  }
  if (/\s/.test(SB_KEY)) return 'SUPABASE_SECRET_KEY contains spaces or line breaks. Paste it again without them.';
  return null;
}

/** Key for signing the admin session cookie (derived from the secret key; no extra env var). */
export const sessionSigningKey = () => `av-admin-session:${SB_KEY}`;
