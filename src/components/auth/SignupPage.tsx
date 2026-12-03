import React, { FormEvent, useState } from 'react';
import { AuthLink, AuthShell } from './AuthShell';
import { useAuth } from '../../context/AuthContext';

export const SignupPage: React.FC = () => {
  const { signUp } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!form.name.trim() || !form.email.trim()) return setError('Name and email are required.');
    if (form.password.length < 8) return setError('Password must be at least 8 characters.');
    if (form.password !== form.confirmPassword) return setError('Passwords do not match.');
    setLoading(true);
    const result = await signUp(form.name.trim(), form.email.trim(), form.password);
    setLoading(false);
    if (result.error) setError(result.error.message);
    else if (result.needsEmailConfirmation) setMessage('Account created. Check your email to confirm your account, then sign in.');
    else window.location.replace('/');
  };

  return (
    <AuthShell title="Create your account" subtitle="Set up your secure AURA CARE access.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <p role="alert" className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">{error}</p>}
        {message && <p role="status" className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700">{message}</p>}
        {(['name', 'email', 'password', 'confirmPassword'] as const).map(field => (
          <label key={field} className="block text-sm font-medium text-slate-700">{field === 'name' ? 'Name' : field === 'confirmPassword' ? 'Confirm password' : field[0].toUpperCase() + field.slice(1)}
            <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100" type={field === 'email' ? 'email' : field === 'name' ? 'text' : 'password'} value={form[field]} onChange={e => setForm({ ...form, [field]: e.target.value })} autoComplete={field === 'email' ? 'email' : field === 'name' ? 'name' : 'new-password'} required />
          </label>
        ))}
        <button disabled={loading} className="w-full rounded-lg bg-blue-700 px-4 py-2.5 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60">{loading ? 'Creating account…' : 'Create account'}</button>
        <p className="text-center text-sm text-slate-600">Already registered? <AuthLink href="/login">Sign in</AuthLink></p>
      </form>
    </AuthShell>
  );
};
