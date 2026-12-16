import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '@/api/endpoints';
import { qk } from '@/queries/keys';
import { PATHS, homeForRole } from '@/config/paths';

const AuthContext = createContext(null);

async function fetchMe() {
  try {
    return await authApi.me();
  } catch (err) {
    if (err?.status === 401) return null;
    throw err;
  }
}

/**
 * Session state. The server owns the session (httpOnly cookies); the client only
 * asks "who am I?" and reacts to sign-in, sign-out and expiry.
 */
export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const me = useQuery({ queryKey: qk.me, queryFn: fetchMe, retry: false, staleTime: Infinity });

  const clearSession = useCallback(() => {
    qc.clear();
    qc.setQueryData(qk.me, null);
  }, [qc]);

  useEffect(() => {
    const onExpired = () => {
      // Only treat it as "expired" if someone was signed in; a cold visit just has no session.
      const wasSignedIn = Boolean(qc.getQueryData(qk.me));
      if (!wasSignedIn) return;
      clearSession();
      navigate(PATHS.signIn, { replace: true, state: { reason: 'expired' } });
    };
    window.addEventListener('studyhub:session-expired', onExpired);
    return () => window.removeEventListener('studyhub:session-expired', onExpired);
  }, [clearSession, navigate, qc]);

  const signIn = useCallback(
    async (credential) => {
      const { user } = await authApi.google(credential);
      qc.setQueryData(qk.me, user);
      const from = location.state?.from;
      const target = from && from !== PATHS.signIn ? from : homeForRole(user.role);
      navigate(target, { replace: true });
      return user;
    },
    [qc, navigate, location.state],
  );

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Even if the server call fails, drop local state so the user is signed out here.
    }
    clearSession();
    navigate(PATHS.signIn, { replace: true });
  }, [clearSession, navigate]);

  const value = useMemo(
    () => ({
      user: me.data ?? null,
      status: me.isPending ? 'loading' : me.isError ? 'error' : 'ready',
      error: me.error,
      retry: me.refetch,
      signIn,
      signOut,
    }),
    [me.data, me.isPending, me.isError, me.error, me.refetch, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
