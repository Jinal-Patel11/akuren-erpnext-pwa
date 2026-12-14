import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getDefaultCompany, getLoggedUser, getUserProfile, loginWithPassword, logoutUser } from '../api/auth';
import { createEmptyPermissions, fetchUserPermissions } from '../api/permissions';
import { clearAllSandboxStates, isSandboxMode, setSandboxUser } from '../api/sandboxStore';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [company, setCompany] = useState(null);
  const [permissions, setPermissions] = useState(() => createEmptyPermissions());
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const email = await getLoggedUser();
      if (!email || email === 'Guest') {
        setSandboxUser('guest');
        setUser(null);
        setCompany(null);
        setPermissions(createEmptyPermissions());
        return null;
      }
      setSandboxUser(email);
      const [profile, defaultCompany, perms] = await Promise.all([
        getUserProfile(email),
        getDefaultCompany(),
        fetchUserPermissions(email),
      ]);
      const enrichedProfile = profile
        ? {
            ...profile,
            full_name: profile.full_name && profile.full_name !== email ? profile.full_name : perms?.fullName || profile.full_name || email,
            user_image: profile.user_image || perms?.userImage || '',
          }
        : { name: email, full_name: perms?.fullName || email, email };

      setUser(enrichedProfile);
      setCompany(defaultCompany);
      setPermissions(perms || createEmptyPermissions());
      return enrichedProfile;
    } catch {
      if (!silent) {
        setUser(null);
        setCompany(null);
        setPermissions(createEmptyPermissions());
      }
      return null;
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const refreshPermissions = useCallback(async () => {
    return refreshSession({ silent: true });
  }, [refreshSession]);

  useEffect(() => {
    if (!isSandboxMode()) {
      clearAllSandboxStates();
    }
    refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
      setCompany(null);
      setPermissions(createEmptyPermissions());
    };
    window.addEventListener('akuren:unauthorized', onUnauthorized);
    return () => window.removeEventListener('akuren:unauthorized', onUnauthorized);
  }, []);

  const signIn = useCallback(
    async (email, password) => {
      await loginWithPassword(email, password);
      return await refreshSession();
    },
    [refreshSession]
  );

  const signOut = useCallback(async () => {
    await logoutUser();
    setSandboxUser('guest');
    setUser(null);
    setCompany(null);
    setPermissions(createEmptyPermissions());
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        company,
        permissions,
        loading,
        isAuthenticated: Boolean(user),
        signIn,
        signOut,
        refreshSession,
        refreshPermissions,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
