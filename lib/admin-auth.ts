/**
 * Admin session: Supabase Auth verifies the password once at login; we then
 * issue our own HMAC-signed, httpOnly cookie (7 days). Every admin request
 * re-checks the email against the `admin_users` table, so removing a row
 * revokes access immediately.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { rest, sbEnabled, sessionSigningKey } from './supabase';

const COOKIE = 'av_admin';
const TTL = 60 * 60 * 24 * 7;

const sign = (payload: string) => createHmac('sha256', sessionSigningKey()).update(payload).digest('base64url');

export async function isAdminEmail(email: string) {
  const rows = await rest<{ email: string }[]>(`admin_users?select=email&email=eq.${encodeURIComponent(email.toLowerCase())}`);
  return rows.length > 0;
}

export async function startSession(email: string) {
  const payload = Buffer.from(JSON.stringify({ e: email, x: Math.floor(Date.now() / 1000) + TTL })).toString('base64url');
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: TTL,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

async function readSession(): Promise<string | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split('.');
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const { e, x } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return x > Date.now() / 1000 ? (e as string) : null;
  } catch {
    return null;
  }
}

/** Use at the top of every admin page and server action. Returns the admin's email. */
export async function requireAdmin(): Promise<string> {
  if (!sbEnabled) redirect('/admin/login?setup=1');
  const email = await readSession();
  if (!email || !(await isAdminEmail(email))) redirect('/admin/login');
  return email;
}
