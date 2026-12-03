import React from 'react';
import { Shield } from 'lucide-react';

export const AuthShell: React.FC<React.PropsWithChildren<{ title: string; subtitle: string }>> = ({ title, subtitle, children }) => (
  <main className="min-h-screen bg-slate-100 text-slate-900 flex items-center justify-center px-4 py-10">
    <section className="w-full max-w-md">
      <div className="text-center mb-6">
        <div className="mx-auto mb-3 w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center">
          <Shield className="w-6 h-6" />
        </div>
        <p className="text-xs font-bold tracking-[0.2em] text-blue-700">AURA CARE</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">{subtitle}</p>
      </div>
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8">{children}</div>
    </section>
  </main>
);

export const AuthLink: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) => (
  <a className="font-semibold text-blue-700 hover:text-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded" href={href}>
    {children}
  </a>
);
