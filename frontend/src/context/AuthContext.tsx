import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  clearAuthTokens,
  completeOnboardingSetup,
  fetchMyProfile,
  getAuthToken,
  loginAccount,
  saveAuthTokens,
  signupAccount,
  type AuthSessionOut,
  type UserProfileOut,
  type UserRole,
} from '../services/api';

interface AuthContextValue {
  user: UserProfileOut | null;
  loading: boolean;
  isAuthenticated: boolean;
  setupCompleted: boolean;
  login: (phoneNumber: string, password: string) => Promise<AuthSessionOut>;
  signup: (payload: {
    phone_number: string;
    password: string;
    full_name: string;
    role: UserRole;
  }) => Promise<AuthSessionOut>;
  completeSetup: (payload: {
    preferred_language: string;
    emergency_contact_1: { name: string; phone: string };
    emergency_contact_2: { name: string; phone: string };
  }) => Promise<UserProfileOut>;
  refreshProfile: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const USER_CACHE_KEY = 'matsya_user_profile';

function readCachedUser(): UserProfileOut | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(USER_CACHE_KEY);
    return raw ? (JSON.parse(raw) as UserProfileOut) : null;
  } catch {
    return null;
  }
}

function writeCachedUser(user: UserProfileOut | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (user) {
      window.localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
    } else {
      window.localStorage.removeItem(USER_CACHE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfileOut | null>(() =>
    getAuthToken() ? readCachedUser() : null,
  );
  const [loading, setLoading] = useState<boolean>(() => Boolean(getAuthToken()));

  const refreshProfile = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      writeCachedUser(null);
      setLoading(false);
      return;
    }
    try {
      const profile = await fetchMyProfile();
      setUser(profile);
      writeCachedUser(profile);
    } catch {
      clearAuthTokens();
      setUser(null);
      writeCachedUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = useCallback(async (phoneNumber: string, password: string) => {
    const session = await loginAccount({ phone_number: phoneNumber, password });
    saveAuthTokens(session.access_token, session.refresh_token);
    setUser(session.user);
    writeCachedUser(session.user);
    return session;
  }, []);

  const signup = useCallback(
    async (payload: {
      phone_number: string;
      password: string;
      full_name: string;
      role: UserRole;
    }) => {
      const session = await signupAccount(payload);
      saveAuthTokens(session.access_token, session.refresh_token);
      setUser(session.user);
      writeCachedUser(session.user);
      return session;
    },
    [],
  );

  const completeSetup = useCallback(
    async (payload: {
      preferred_language: string;
      emergency_contact_1: { name: string; phone: string };
      emergency_contact_2: { name: string; phone: string };
    }) => {
      const updated = await completeOnboardingSetup(payload);
      setUser(updated);
      writeCachedUser(updated);
      return updated;
    },
    [],
  );

  const logout = useCallback(() => {
    clearAuthTokens();
    setUser(null);
    writeCachedUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user && getAuthToken()),
        setupCompleted: Boolean(user?.setup_completed),
        login,
        signup,
        completeSetup,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
