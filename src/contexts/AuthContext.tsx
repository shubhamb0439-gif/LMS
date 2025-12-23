import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase, type User } from '../lib/supabase';
import type { User as SupabaseUser } from '@supabase/supabase-js';

type AuthContextType = {
  user: User | null;
  authUser: SupabaseUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  signOut: () => Promise<void>;
  isAdmin: boolean;
  isApproved: boolean;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authUser, setAuthUser] = useState<SupabaseUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const adminToken = localStorage.getItem('admin_token');

    if (adminToken) {
      try {
        const tokenData = JSON.parse(atob(adminToken));
        if (tokenData.exp > Date.now()) {
          (async () => {
            const { data } = await supabase
              .from('users')
              .select('*')
              .eq('id', tokenData.id)
              .maybeSingle();

            if (data) {
              setUser(data);
              setAuthUser({ id: data.id, email: data.email } as SupabaseUser);
            }
            setLoading(false);
          })();
          return;
        } else {
          localStorage.removeItem('admin_token');
        }
      } catch (e) {
        localStorage.removeItem('admin_token');
      }
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      (async () => {
        setAuthUser(session?.user ?? null);
        if (session?.user) {
          const { data } = await supabase
            .from('users')
            .select('*')
            .eq('id', session.user.id)
            .maybeSingle();
          setUser(data);
        }
        setLoading(false);
      })();
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      (async () => {
        const adminToken = localStorage.getItem('admin_token');
        if (adminToken) {
          return;
        }

        setAuthUser(session?.user ?? null);
        if (session?.user) {
          const { data } = await supabase
            .from('users')
            .select('*')
            .eq('id', session.user.id)
            .maybeSingle();
          setUser(data);
        } else {
          setUser(null);
        }
      })();
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-auth`;

    try {
      const adminResponse = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ email, password }),
      });

      if (adminResponse.ok) {
        const data = await adminResponse.json();
        if (data.success && data.user) {
          localStorage.setItem('admin_token', data.token);
          setUser(data.user);
          setAuthUser({ id: data.user.id, email: data.user.email } as SupabaseUser);
          return;
        }
      }
    } catch (error) {
      console.log('Not an admin login, trying regular user login...');
    }

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError) {
      throw new Error('Invalid login credentials');
    }

    if (authData.user) {
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('id', authData.user.id)
        .maybeSingle();

      console.log('User query result:', { userData, userError, userId: authData.user.id });

      if (userError) {
        console.error('Error fetching user:', userError);
        await supabase.auth.signOut();
        throw new Error(`Database error: ${userError.message}`);
      }

      if (!userData) {
        await supabase.auth.signOut();
        throw new Error('User account not found in database');
      }

      if (userData.status !== 'approved') {
        await supabase.auth.signOut();
        throw new Error('Your account is pending approval. Please contact an administrator.');
      }

      setUser(userData);
      setAuthUser(authData.user);
    }
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          role: 'user',
        },
      },
    });
    if (error) throw error;
  };

  const signOut = async () => {
    localStorage.removeItem('admin_token');
    setUser(null);
    setAuthUser(null);
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  const isAdmin = user?.role === 'admin';
  const isApproved = user?.status === 'approved';

  return (
    <AuthContext.Provider
      value={{ user, authUser, loading, signIn, signUp, signOut, isAdmin, isApproved }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
