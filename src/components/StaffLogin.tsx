import { FormEvent, useState } from 'react';
import { Lock, ShieldCheck, Truck, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface StaffLoginProps {
  area: 'admin' | 'delivery';
  storeName: string;
  expectedPin: string;
  onSuccess: () => void;
  onBackToStore: () => void;
}

export function StaffLogin({
  area,
  storeName,
  expectedPin,
  onSuccess,
  onBackToStore,
}: StaffLoginProps) {
  const [pin, setPin] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const isAdmin = area === 'admin';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (isSupabaseConfigured && supabase) {
      setLoading(true);
      try {
        const { data, error: authErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authErr || !data.user) {
          setError(authErr?.message || 'Invalid email or password.');
          return;
        }
        const { data: profile, error: profErr } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', data.user.id)
          .maybeSingle();

        if (profErr || !profile) {
          await supabase.auth.signOut();
          setError('No staff profile found for this account.');
          return;
        }
        const allowed = isAdmin
          ? profile.role === 'admin'
          : profile.role === 'delivery' || profile.role === 'admin';

        if (!allowed) {
          await supabase.auth.signOut();
          setError(`This account does not have ${area} access.`);
          return;
        }
        onSuccess();
      } finally {
        setLoading(false);
      }
      return;
    }

    // Demo Mode PIN gate
    if (pin.trim() === expectedPin) {
      onSuccess();
    } else {
      setError('Incorrect PIN. Please try again.');
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-10">
      <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-soft">
        <div className="mb-5 flex items-center gap-3">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white ${
              isAdmin ? 'bg-market-800' : 'bg-orange-600'
            }`}
          >
            {isAdmin ? <ShieldCheck className="h-6 w-6" /> : <Truck className="h-6 w-6" />}
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-stone-900">
              {isAdmin ? 'Admin Login' : 'Delivery Partner Login'}
            </h1>
            <p className="text-xs text-stone-500">{storeName} — Staff Access Only</p>
          </div>
        </div>

        {!isSupabaseConfigured && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <strong>Demo Mode:</strong> Default {isAdmin ? 'Admin' : 'Delivery'} PIN is{' '}
            <code className="rounded bg-amber-200/70 px-1.5 py-0.5 font-extrabold">
              {isAdmin ? '1234' : '5678'}
            </code>
            . When you connect Supabase, this automatically switches to real Email + Password login.
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {isSupabaseConfigured ? (
            <>
              <label className="block text-xs font-bold text-stone-700">
                Staff Email
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@manarythufresh.in"
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-market-600 focus:ring-2 focus:ring-market-100"
                />
              </label>
              <label className="block text-xs font-bold text-stone-700">
                Password
                <div className="relative mt-1">
                  <input
                    required
                    type={showSecret ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-market-600 focus:ring-2 focus:ring-market-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                  >
                    {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>
            </>
          ) : (
            <label className="block text-xs font-bold text-stone-700">
              Enter {isAdmin ? 'Admin' : 'Delivery'} PIN
              <div className="relative mt-1">
                <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  required
                  autoFocus
                  type={showSecret ? 'text' : 'password'}
                  inputMode="numeric"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="4-digit PIN"
                  className="w-full rounded-xl border border-stone-200 py-3 pl-10 pr-10 text-base font-bold tracking-widest outline-none focus:border-market-600 focus:ring-2 focus:ring-market-100"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                >
                  {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>
          )}

          <button
            type="submit"
            disabled={loading}
            className={`w-full rounded-xl py-3 text-sm font-extrabold text-white shadow-sm transition active:scale-[0.99] disabled:bg-stone-300 ${
              isAdmin ? 'bg-market-800 hover:bg-market-700' : 'bg-orange-600 hover:bg-orange-500'
            }`}
          >
            {loading ? 'Signing in...' : isAdmin ? 'Unlock Admin Dashboard' : 'Unlock Delivery View'}
          </button>
        </form>

        <button
          type="button"
          onClick={onBackToStore}
          className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-stone-200 py-2.5 text-xs font-bold text-stone-600 hover:bg-stone-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Customer Storefront
        </button>
      </div>
    </div>
  );
}

