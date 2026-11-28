import { brand } from '@/brand.config';
import { keyProblem, sbEnabled } from '@/lib/supabase';
import { LoginForm } from './LoginForm';

export const metadata = { title: 'Log in' };
export const dynamic = 'force-dynamic';

export default function AdminLogin() {
  const problem = sbEnabled ? keyProblem() : null;
  return (
    <main id="main" className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm">
        <p className="text-center font-display text-3xl tracking-[0.3em]">{brand.logo.text}</p>
        <h1 className="mt-2 text-center font-sans text-sm uppercase tracking-[0.2em] text-muted">Store admin</h1>
        <div className="mt-8 border border-line bg-surface p-6">
          {problem && <p role="alert" className="mb-4 border border-sale/40 bg-sale/5 p-3 text-sm text-sale">Setup problem: {problem} Then redeploy.</p>}
          {sbEnabled ? <LoginForm /> : (
            <div role="alert" className="space-y-2 text-sm">
              <p className="font-medium">Admin is not connected to the database yet.</p>
              <p className="text-muted">Add <code>SUPABASE_URL</code> and <code>SUPABASE_SECRET_KEY</code> in Vercel → Settings → Environment Variables, then redeploy.</p>
            </div>
          )}
        </div>
        <p className="mt-4 text-center text-xs text-muted">Forgot your password? Reset it in Supabase → Authentication → Users.</p>
      </div>
    </main>
  );
}
