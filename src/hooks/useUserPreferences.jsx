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
  dockOrder: [],
  dockOrderByGroup: {},
  sidebarOverrides: {}, // { [moduleId]: { hiddenRoutes: [], renamedLabels: {} } }
};

function loadSharedDock() {
  try {
    const sharedRaw = localStorage.getItem('akuren_erp_shared_dock_v1');
    if (!sharedRaw) return null;
    const shared = JSON.parse(sharedRaw);
    return shared && typeof shared === 'object' ? shared : null;
  } catch {
    return null;
  }
}

function loadInitialPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      const shared = loadSharedDock();
      if (!shared) return DEFAULT_PREFS;
      return {
        ...DEFAULT_PREFS,
        dockModules: Array.isArray(shared.dockModules) ? shared.dockModules : DEFAULT_PREFS.dockModules,
        dockOrder: Array.isArray(shared.dockOrder) ? shared.dockOrder : DEFAULT_PREFS.dockOrder,
        dockOrderByGroup:
          shared.dockOrderByGroup && typeof shared.dockOrderByGroup === 'object'
            ? shared.dockOrderByGroup
            : DEFAULT_PREFS.dockOrderByGroup,
      };
    }
    const parsed = JSON.parse(raw);
    const allModuleIds = ERP_MODULES.map((m) => m.id);
    let dockModules = Array.isArray(parsed.dockModules) ? parsed.dockModules : allModuleIds;
    if (parsed.dockSchemaVersion !== DEFAULT_PREFS.dockSchemaVersion) {
      dockModules = Array.from(new Set([...dockModules, ...allModuleIds]));
    }
    const dockOrder = Array.isArray(parsed.dockOrder) ? parsed.dockOrder : DEFAULT_PREFS.dockOrder;
    const dockOrderByGroup =
      parsed.dockOrderByGroup && typeof parsed.dockOrderByGroup === 'object'
        ? parsed.dockOrderByGroup
        : DEFAULT_PREFS.dockOrderByGroup;
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      dockSchemaVersion: DEFAULT_PREFS.dockSchemaVersion,
      dockModules,
      dockOrder,
      dockOrderByGroup,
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
