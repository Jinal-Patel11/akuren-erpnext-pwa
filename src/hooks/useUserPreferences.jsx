import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ERP_MODULES } from '../config/erpModules';

const PREFS_KEY = 'akuren_erp_user_prefs_v1';

const DEFAULT_PREFS = {
  appearance: {
    theme: 'light', // 'light' | 'dark' | 'automatic'
    layout: 'compact', // 'compact' | 'full'
    dock: 'pinned', // 'pinned' | 'floating'
  },
  email: {
    notifyThreads: false,
    copyOutgoing: false,
    readReceipts: false,
    signature: '',
  },
  preferences: {
    allowNotifications: true,
    showSearchBar: true,
    showMySpace: false,
    muteSounds: false,
    timezone: 'Asia/Kolkata',
  },
  lists: {
    allowBulkActions: true,
    showViewSwitcher: true,
    pageSize: 20,
  },
  forms: {
    showSidebar: true,
    showTimeline: true,
    showDashboard: true,
    showAbsoluteDatetime: false,
    showNavigationButtons: true,
  },
  reports: {
    splitView: true,
  },
  sessionDefaults: {
    company: '',
    warehouse: '',
    costCenter: '',
  },
  dockSchemaVersion: 2,
  dockModules: ERP_MODULES.map((m) => m.id),
  sidebarOverrides: {}, // { [moduleId]: { hiddenRoutes: [], renamedLabels: {} } }
};

function loadInitialPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    const allModuleIds = ERP_MODULES.map((m) => m.id);
    let dockModules = Array.isArray(parsed.dockModules) ? parsed.dockModules : allModuleIds;
    if (parsed.dockSchemaVersion !== DEFAULT_PREFS.dockSchemaVersion) {
      dockModules = Array.from(new Set([...dockModules, ...allModuleIds]));
    }
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      dockSchemaVersion: DEFAULT_PREFS.dockSchemaVersion,
      dockModules,
      appearance: { ...DEFAULT_PREFS.appearance, ...(parsed.appearance || {}) },
      email: { ...DEFAULT_PREFS.email, ...(parsed.email || {}) },
      preferences: { ...DEFAULT_PREFS.preferences, ...(parsed.preferences || {}) },
      lists: { ...DEFAULT_PREFS.lists, ...(parsed.lists || {}) },
      forms: { ...DEFAULT_PREFS.forms, ...(parsed.forms || {}) },
      reports: { ...DEFAULT_PREFS.reports, ...(parsed.reports || {}) },
      sessionDefaults: { ...DEFAULT_PREFS.sessionDefaults, ...(parsed.sessionDefaults || {}) },
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

const PreferencesContext = createContext(null);

export function PreferencesProvider({ children }) {
  const [prefs, setPrefs] = useState(loadInitialPrefs);

  useEffect(() => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    let resolvedTheme = prefs.appearance.theme;
    if (resolvedTheme === 'automatic') {
      resolvedTheme = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    document.documentElement.setAttribute('data-layout', prefs.appearance.layout);
    document.documentElement.setAttribute('data-dock', prefs.appearance.dock);
    localStorage.setItem('akuren_pwa_theme', resolvedTheme);
  }, [prefs]);

  const updateSection = useCallback((section, patch) => {
    setPrefs((prev) => ({
      ...prev,
      [section]: { ...prev[section], ...patch },
    }));
  }, []);

  const setAllPrefs = useCallback((updater) => {
    setPrefs((prev) => (typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }));
  }, []);

  const resetSidebarForModule = useCallback((moduleId) => {
    setPrefs((prev) => {
      const nextOverrides = { ...prev.sidebarOverrides };
      delete nextOverrides[moduleId];
      return { ...prev, sidebarOverrides: nextOverrides };
    });
  }, []);

  return (
    <PreferencesContext.Provider
      value={{
        prefs,
        updateSection,
        setAllPrefs,
        resetSidebarForModule,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function useUserPreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('useUserPreferences must be used inside PreferencesProvider');
  return ctx;
}
