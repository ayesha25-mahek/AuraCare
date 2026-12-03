import React, { FormEvent, useState } from 'react';
import { AuthLink, AuthShell } from './AuthShell';
import { useAuth } from '../../context/AuthContext';

export const ForgotPasswordPage: React.FC = () => {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setStatus('');
    if (!email.trim()) return setError('Enter the email associated with your account.');
    setLoading(true);
    const result = await resetPassword(email.trim());
    setLoading(false);
    if (result.error) setError(result.error.message);
    else setStatus('If an account exists for that email, a password reset link has been sent.');
  };
  return <AuthShell title="Reset your password" subtitle="We’ll send a secure reset link to your email.">
    <form onSubmit={submit} className="space-y-4" noValidate>
      {error && <p role="alert" className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {status && <p role="status" className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700">{status}</p>}
      <label className="block text-sm font-medium text-slate-700">Email<input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required /></label>
      <button disabled={loading} className="w-full rounded-lg bg-blue-700 px-4 py-2.5 font-semibold text-white hover:bg-blue-800 disabled:opacity-60">{loading ? 'Sending…' : 'Send reset link'}</button>
      <p className="text-center text-sm text-slate-600"><AuthLink href="/login">Back to sign in</AuthLink></p>
    </form>
  </AuthShell>;
};
