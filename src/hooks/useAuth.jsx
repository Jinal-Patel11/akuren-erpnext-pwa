import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getDefaultCompany, getLoggedUser, getUserProfile, loginWithPassword, logoutUser } from '../api/auth';
import { createEmptyPermissions, fetchUserPermissions } from '../api/permissions';
import { clearAllSandboxStates, isSandboxMode, setSandboxUser } from '../api/sandboxStore';

const AuthContext = createContext(null);

function sameStringArray(a = [], b = []) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function arePermissionsEquivalent(prev, next) {
  if (prev === next) return true;
  if (!prev || !next) return false;
  return (
    Boolean(prev.loaded) === Boolean(next.loaded) &&
    (prev.email || '') === (next.email || '') &&
    Boolean(prev.isAdmin) === Boolean(next.isAdmin) &&
    (prev.defaultWorkspace || '') === (next.defaultWorkspace || '') &&
    (prev.fullName || '') === (next.fullName || '') &&
    (prev.userImage || '') === (next.userImage || '') &&
    (prev.canRead?.size || 0) === (next.canRead?.size || 0) &&
    (prev.canCreate?.size || 0) === (next.canCreate?.size || 0) &&
    (prev.canWrite?.size || 0) === (next.canWrite?.size || 0) &&
    (prev.canDelete?.size || 0) === (next.canDelete?.size || 0) &&
    (prev.canGetReport?.size || 0) === (next.canGetReport?.size || 0) &&
    sameStringArray(prev.roles, next.roles) &&
    sameStringArray(prev.allowModules, next.allowModules) &&
    Object.keys(prev.moduleSidebars || {}).length === Object.keys(next.moduleSidebars || {}).length
  );
}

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

      setUser((prev) =>
        prev &&
        prev.name === enrichedProfile.name &&
        prev.full_name === enrichedProfile.full_name &&
        prev.email === enrichedProfile.email &&
        (prev.user_image || '') === (enrichedProfile.user_image || '')
          ? prev
          : enrichedProfile
      );
      setCompany((prev) => {
        if (!prev && !defaultCompany) return prev;
        if (
          prev &&
          defaultCompany &&
          prev.name === defaultCompany.name &&
          prev.company_name === defaultCompany.company_name &&
          prev.default_currency === defaultCompany.default_currency
        ) {
          return prev;
        }
        return defaultCompany;
      });
      const nextPerms = perms || createEmptyPermissions();
      setPermissions((prev) =>
        silent && arePermissionsEquivalent(prev, nextPerms) ? prev : nextPerms
      );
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
