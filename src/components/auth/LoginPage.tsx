import React, { FormEvent, useState } from 'react';
import { AuthLink, AuthShell } from './AuthShell';
import { useAuth } from '../../context/AuthContext';
import { AUTHORIZED_COUNSELLOR, AUTHORIZED_VICTIMS } from '../../config/authorizedAccounts';

export const LoginPage: React.FC = () => {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setLoading(true);
    const result = await signIn(email.trim(), password);
    setLoading(false);
    if (result.error) {
      setError(result.error.message);
    } else {
      window.location.replace('/dashboard');
    }
  };

  const handleQuickSelect = async (accountEmail: string, defaultPassword: string = 'password123') => {
    setEmail(accountEmail);
    setPassword(defaultPassword);
    setError('');
    setLoading(true);
    const result = await signIn(accountEmail, defaultPassword);
    setLoading(false);
    if (result.error) {
      setError(result.error.message);
    } else {
      window.location.replace('/dashboard');
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your secure AURA CARE portal.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <p role="alert" className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</p>}
        <label className="block text-sm font-medium text-slate-700">Email
          <input 
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100" 
            type="email" 
            value={email} 
            onChange={e => setEmail(e.target.value)} 
            placeholder="e.g. ayeshamahek2509@gmail.com"
            autoComplete="email" 
            required 
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">Password
          <input 
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100" 
            type="password" 
            value={password} 
            onChange={e => setPassword(e.target.value)} 
            placeholder="••••••••"
            autoComplete="current-password" 
            required 
          />
        </label>
        <button disabled={loading} className="w-full rounded-lg bg-blue-700 px-4 py-2.5 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 shadow-sm transition">
          {loading ? 'Signing in…' : 'Sign in'}
        </button>

        {/* Quick Access for Authorized Test Accounts */}
        <div className="pt-3 border-t border-slate-200">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Quick Sign-In (Authorized Accounts)</p>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => handleQuickSelect(AUTHORIZED_COUNSELLOR.email, 'nousheen')}
              className="w-full text-left px-3 py-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 flex items-center justify-between text-xs transition"
            >
              <div>
                <span className="font-bold text-indigo-900">{AUTHORIZED_COUNSELLOR.name}</span>
                <span className="ml-1.5 text-indigo-700">({AUTHORIZED_COUNSELLOR.email})</span>
              </div>
              <span className="px-2 py-0.5 rounded bg-indigo-200 text-indigo-800 font-semibold uppercase text-[10px]">Counsellor</span>
            </button>

            {AUTHORIZED_VICTIMS.map(v => (
              <button
                key={v.id}
                type="button"
                onClick={() => handleQuickSelect(v.email, 'password123')}
                className="w-full text-left px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between text-xs transition"
              >
                <div>
                  <span className="font-bold text-slate-900">{v.name}</span>
                  <span className="ml-1.5 text-slate-600">({v.email})</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold uppercase text-[10px]">Victim • {v.category}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-between text-sm pt-2">
          <AuthLink href="/forgot-password">Forgot password?</AuthLink>
          <AuthLink href="/signup">Create account</AuthLink>
        </div>
      </form>
    </AuthShell>
  );
};
