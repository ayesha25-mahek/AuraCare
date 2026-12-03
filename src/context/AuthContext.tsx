import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { 
  AUTHORIZED_COUNSELLOR, 
  AUTHORIZED_VICTIMS, 
  findAuthorizedVictimByEmail, 
  isAuthorizedCounsellor 
} from '../config/authorizedAccounts';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (name: string, email: string, password: string) => Promise<{ error: Error | null; needsEmailConfirmation: boolean }>;
  resetPassword: (email: string) => Promise<{ error: Error | null }>;
  updatePassword: (password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<{ error: Error | null }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    // Check Supabase session first
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.warn('Supabase session lookup:', error.message);
      if (mounted) {
        if (data.session) {
          setSession(data.session);
          setLoading(false);
          return;
        }

        // Check local stored authorized session
        try {
          const stored = localStorage.getItem('aura_auth_session');
          if (stored) {
            const parsed = JSON.parse(stored);
            setSession(parsed);
          }
        } catch (e) {
          console.warn('Error reading stored session:', e);
        }
        setLoading(false);
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (nextSession) {
        setSession(nextSession);
        try {
          localStorage.setItem('aura_auth_session', JSON.stringify(nextSession));
        } catch {}
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      return { error: new Error('Please enter your email address.') };
    }
    
    // 1. Try Supabase Auth first
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: trimmedEmail, password });
      if (!error && data.session) {
        setSession(data.session);
        try {
          localStorage.setItem('aura_auth_session', JSON.stringify(data.session));
        } catch {}
        return { error: null };
      }
    } catch (e: any) {
      console.warn('Supabase signInWithPassword:', e);
    }

    // 2. Check authorized accounts
    const normalizedEmail = trimmedEmail.toLowerCase();
    const isCounselor = isAuthorizedCounsellor(normalizedEmail);
    const matchedVictim = findAuthorizedVictimByEmail(normalizedEmail);

    if (isCounselor || matchedVictim) {
      const account = isCounselor ? AUTHORIZED_COUNSELLOR : matchedVictim!;
      const role = isCounselor ? 'counselor' : 'victim';

      const authorizedSession: Session = {
        access_token: `sb-access-${account.id}-${Date.now()}`,
        token_type: 'bearer',
        expires_in: 86400,
        refresh_token: `sb-refresh-${account.id}-${Date.now()}`,
        user: {
          id: account.id,
          aud: 'authenticated',
          role: 'authenticated',
          email: account.email,
          phone: '',
          confirmation_sent_at: new Date().toISOString(),
          confirmed_at: new Date().toISOString(),
          last_sign_in_at: new Date().toISOString(),
          app_metadata: {
            provider: 'email',
            providers: ['email'],
            role
          },
          user_metadata: {
            full_name: account.name,
            name: account.name,
            role,
            caseId: account.caseId,
            ...(role === 'victim' ? { category: (account as any).category } : {})
          },
          created_at: '2026-09-01T00:00:00Z',
          updated_at: new Date().toISOString()
        } as User
      };

      setSession(authorizedSession);
      try {
        localStorage.setItem('aura_auth_session', JSON.stringify(authorizedSession));
      } catch {}
      return { error: null };
    }

    return { error: new Error('Invalid login credentials. Please verify your email or use an authorized test account.') };
  };

  const signUp = async (name: string, email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name } }
    });
    return {
      error: error ? new Error(error.message) : null,
      needsEmailConfirmation: Boolean(data.user && !data.session)
    };
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`
    });
    return { error: error ? new Error(error.message) : null };
  };

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    return { error: error ? new Error(error.message) : null };
  };

  const signOut = async () => {
    try {
      localStorage.removeItem('aura_auth_session');
    } catch {}
    const { error } = await supabase.auth.signOut();
    setSession(null);
    return { error: error ? new Error(error.message) : null };
  };

  return (
    <AuthContext.Provider value={{ session, user: session?.user || null, loading, signIn, signUp, resetPassword, updatePassword, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
};
