import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../services/api';
import type { User } from '../types';

type AuthResponse = {
  user: User;
  accessToken: string;
  refreshToken: string;
};

interface AuthContextValue {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (params: { email: string; password: string }) => Promise<void>;
  register: (params: { email: string; password: string; username?: string }) => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => void;
}

const STORAGE_KEY = 'focuscore_auth';

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const readStoredSession = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthResponse;
  } catch (error) {
    console.error('Failed to read auth storage', error);
    return null;
  }
};

const writeStoredSession = (payload: AuthResponse | null) => {
  if (!payload) {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = readStoredSession();
    if (stored) {
      setUser(stored.user);
      setAccessToken(stored.accessToken);
      setRefreshToken(stored.refreshToken);
    }
    setLoading(false);
  }, []);

  const persistSession = useCallback((payload: AuthResponse | null) => {
    writeStoredSession(payload);
    setUser(payload?.user ?? null);
    setAccessToken(payload?.accessToken ?? null);
    setRefreshToken(payload?.refreshToken ?? null);
  }, []);

  const login = useCallback(async ({ email, password }: { email: string; password: string }) => {
    const response = await apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    persistSession(response);
  }, [persistSession]);

  const register = useCallback(
    async ({ email, password, username }: { email: string; password: string; username?: string }) => {
      const response = await apiRequest<AuthResponse>('/auth/register', {
        method: 'POST',
        body: { email, password, username },
      });
      persistSession(response);
    },
    [persistSession],
  );

  const refresh = useCallback(async () => {
    if (!refreshToken || !user) return;
    const response = await apiRequest<{ accessToken: string; refreshToken: string }>('/auth/refresh', {
      method: 'POST',
      body: { refreshToken },
    });
    persistSession({ user, accessToken: response.accessToken, refreshToken: response.refreshToken });
  }, [persistSession, refreshToken, user]);

  const logout = useCallback(() => {
    persistSession(null);
  }, [persistSession]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    accessToken,
    refreshToken,
    isAuthenticated: Boolean(user && accessToken),
    loading,
    login,
    register,
    refresh,
    logout,
  }), [user, accessToken, refreshToken, loading, login, register, refresh, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
