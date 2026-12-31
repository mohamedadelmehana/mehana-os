import * as React from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];
type SettingsRow = Database['public']['Tables']['user_settings']['Row'];

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: ProfileRow | null;
  settings: SettingsRow | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    displayName: string,
    email: string,
    password: string
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  signOut: () => Promise<{ error: string | null }>;
  sendPasswordReset: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined);

const NOT_CONFIGURED_MSG =
  'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local.';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<Session | null>(null);
  const [user, setUser] = React.useState<User | null>(null);
  const [profile, setProfile] = React.useState<ProfileRow | null>(null);
  const [settings, setSettings] = React.useState<SettingsRow | null>(null);
  const [loading, setLoading] = React.useState<boolean>(isSupabaseConfigured);

  const loadUserRecords = React.useCallback(async (userId: string) => {
    if (!supabase) return;

    const [profileRes, settingsRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
    ]);

    if (!profileRes.error && profileRes.data) {
      setProfile(profileRes.data);
    }
    if (!settingsRes.error && settingsRes.data) {
      setSettings(settingsRes.data);
    }
  }, []);

  React.useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data, error }) => {
        if (!mounted) return;
        if (error) {
          console.error('[Auth] getSession failed:', error.message);
          setSession(null);
          setUser(null);
          setLoading(false);
          return;
        }
        setSession(data.session);
        setUser(data.session?.user ?? null);
        if (data.session?.user) {
          await loadUserRecords(data.session.user.id);
        }
        if (mounted) setLoading(false);
      })
      .catch((err) => {
        if (!mounted) return;
        console.error('[Auth] session initialization error:', err);
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (nextSession?.user) {
        void loadUserRecords(nextSession.user.id);
      } else {
        setProfile(null);
        setSettings(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserRecords]);

  const signIn = React.useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: NOT_CONFIGURED_MSG };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  }, []);

  const signUp = React.useCallback(
    async (displayName: string, email: string, password: string) => {
      if (!supabase) {
        return { error: NOT_CONFIGURED_MSG, needsEmailConfirmation: false };
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName },
          emailRedirectTo: `${window.location.origin}/dashboard`,
        },
      });
      if (error) {
        return { error: error.message, needsEmailConfirmation: false };
      }
      return {
        error: null,
        needsEmailConfirmation: !data.session,
      };
    },
    []
  );

  const signOut = React.useCallback(async () => {
    if (!supabase) return { error: NOT_CONFIGURED_MSG };
    const { error } = await supabase.auth.signOut();
    return { error: error ? error.message : null };
  }, []);

  const sendPasswordReset = React.useCallback(async (email: string) => {
    if (!supabase) return { error: NOT_CONFIGURED_MSG };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    return { error: error ? error.message : null };
  }, []);

  const updatePassword = React.useCallback(async (newPassword: string) => {
    if (!supabase) return { error: NOT_CONFIGURED_MSG };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return { error: error ? error.message : null };
  }, []);

  const refreshProfile = React.useCallback(async () => {
    if (user) {
      await loadUserRecords(user.id);
    }
  }, [user, loadUserRecords]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      profile,
      settings,
      loading,
      isConfigured: isSupabaseConfigured,
      signIn,
      signUp,
      signOut,
      sendPasswordReset,
      updatePassword,
      refreshProfile,
    }),
    [
      user,
      session,
      profile,
      settings,
      loading,
      signIn,
      signUp,
      signOut,
      sendPasswordReset,
      updatePassword,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}
