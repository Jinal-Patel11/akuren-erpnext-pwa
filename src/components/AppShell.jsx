import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Boxes,
  Building2,
  Calculator,
  Calendar,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Code2,
  Cpu,
  Database,
  Factory,
  FileText,
  Flame,
  FolderKanban,
  FolderOpen,
  GitBranch,
  Globe,
  Headset,
  HeartHandshake,
  HelpCircle,
  Home,
  Info,
  Landmark,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Link2,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Monitor,
  Package,
  PackageCheck,
  Pencil,
  Percent,
  PiggyBank,
  Plug,
  Printer,
  QrCode,
  Receipt,
  Repeat,
  Scale,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Store,
  Tag,
  Target,
  TrendingDown,
  Truck,
  Users,
  Warehouse,
  WifiOff,
  Workflow,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useUserPreferences } from '../hooks/useUserPreferences';
import { triggerLiveSync } from '../hooks/useLiveSync';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { ERP_MODULES } from '../config/erpModules';
import {
  canManageDockEveryone,
  canReadDocType,
  getPermittedModules,
  getUserAbbr,
  resolveModuleWithPermissions,
} from '../api/permissions';
import { resolveSyncedDockModules } from '../api/dock';
import { fetchNotifications } from '../api/workspace';
import { translateErpLabel } from '../utils/erpLabels';
import GlobalSearchModal from './GlobalSearchModal';
import MySettingsModal from './MySettingsModal';
import ManageSidebarModal from './ManageSidebarModal';
import ManageDockModal from './ManageDockModal';
import UserAvatarMenu from './UserAvatarMenu';
import AssistantPanel from './AssistantPanel';
import InstallShareModal from './InstallShareModal';
import { AkurenLogoMark } from './AkurenLoader';

const LANGUAGES = [
  { code: 'en', label: 'EN' },
  { code: 'gu', label: 'ગુજ' },
  { code: 'hi', label: 'हिं' },
];

const ACTIVE_MODULE_KEY = 'akuren_active_module_id';
const MODULE_HISTORY_KEY = 'akuren_module_by_loc_key';
let lastNotifCache = [];
let lastNotifFetchAt = 0;
let lastPermRefreshAt = 0;
let lastGlobalSyncAt = Date.now();

function readModuleForLocationKey(locKey) {
  if (!locKey) return '';
  try {
    const raw = sessionStorage.getItem(MODULE_HISTORY_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw);
    return typeof parsed?.[locKey] === 'string' ? parsed[locKey] : '';
  } catch {
    return '';
  }
}

function saveModuleForLocationKey(locKey, modId) {
  if (!locKey || !modId) return;
  try {
    const raw = sessionStorage.getItem(MODULE_HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const entries = Object.entries(parsed).filter(([k]) => k !== locKey);
    entries.push([locKey, modId]);
    sessionStorage.setItem(MODULE_HISTORY_KEY, JSON.stringify(Object.fromEntries(entries.slice(-60))));
  } catch {
    // Ignore storage errors
  }
}

function itemMatchesPath(item, pathname, fullUrl) {
  if (!item?.route) return false;
  const route = decodeURIComponent(item.route);
  if (fullUrl === route || pathname === route || pathname === route.split('?')[0]) return true;
  if (route === '/parts' && (pathname === '/parts' || pathname.startsWith('/parts/'))) return true;
  if (
    item.doctype &&
    (pathname === `/doctype/${item.doctype}` || pathname.startsWith(`/doctype/${item.doctype}/`))
  ) {
    return true;
  }
  if (item.doctype && pathname === `/settings/${item.doctype}`) return true;
  return false;
}

function moduleContainsPath(mod, pathname, fullUrl) {
  if (!mod) return false;
  const allItems = [
    ...(mod.topLinks || []),
    ...(mod.groups || []).flatMap((g) => g.items || []),
    ...(mod.bottomLinks || []),
  ];
  if (allItems.some((item) => itemMatchesPath(item, pathname, fullUrl))) return true;
  if (mod.id === 'stock' && (pathname.startsWith('/stock') || pathname.startsWith('/warehouses'))) return true;
  if (mod.id === 'accounts' && pathname.startsWith('/reports')) return true;
  return false;
}

const ICON_MAP = {
  Activity,
  BookOpen,
  Bot,
  Code2,
  Cpu,
  Flame,
  FolderOpen,
  Headset,
  Link2,
  MapPin,
  Repeat,
  Sparkles,
  Tag,
  Workflow,
  Zap,
  SlidersHorizontal,
  Calculator,
  Package,
  PackageCheck,
  ShoppingCart,
  Store,
  Factory,
  HeartHandshake,
  Award,
  Home,
  Building2,
  Users,
  ShieldCheck,
  Printer,
  Mail,
  Database,
  Plug,
  Settings,
  Globe,
  Landmark,
  BarChart3,
  ArrowLeftRight,
  Boxes,
  ShoppingBag,
  LayoutDashboard,
  FolderKanban,
  FileText,
  Truck,
  Receipt,
  Monitor,
  Percent,
  PiggyBank,
  Warehouse,
  Scale,
  Wrench,
  Layers,
  GitBranch,
  Calendar,
  ClipboardCheck,
  Clock,
  TrendingDown,
  Target,
  AlertTriangle,
  CheckCheck,
};

export default function AppShell({ title, titleBadge = null, subtitle, showBack = false, activeModule, headerActions = null, children }) {
  const { t, i18n } = useTranslation();
  const { user, company, permissions, signOut, refreshPermissions } = useAuth();
  const isOnline = useOnlineStatus();
  const { prefs } = useUserPreferences();
  const navigate = useNavigate();
  const location = useLocation();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchGlobalMode, setSearchGlobalMode] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [wsMenuOpen, setWsMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [mySettingsOpen, setMySettingsOpen] = useState(false);
  const [editSidebarOpen, setEditSidebarOpen] = useState(false);
  const [manageDockOpen, setManageDockOpen] = useState(false);
  const [aboutModal, setAboutModal] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [installShareOpen, setInstallShareOpen] = useState(false);
  const [networkBusy, setNetworkBusy] = useState(false);
  const { isIos, isStandalone, bannerDismissed, dismissBanner } = usePwaInstall();

  useEffect(() => {
    const onNet = (e) => setNetworkBusy(Boolean(e?.detail?.busy));
    const onToggleSidebar = () => {
      if (window.innerWidth >= 960) {
        document.body.classList.toggle('desk-sidebar-hidden');
      } else {
        setDrawerOpen((v) => !v);
      }
    };
    window.addEventListener('akuren:network', onNet);
    window.addEventListener('akuren:toggle-sidebar', onToggleSidebar);
    return () => {
      window.removeEventListener('akuren:network', onNet);
      window.removeEventListener('akuren:toggle-sidebar', onToggleSidebar);
    };
  }, []);

  const [notifications, setNotifications] = useState(() => lastNotifCache);
  const [openGroups, setOpenGroups] = useState({});

  useEffect(() => {
    const nowInit = Date.now();
    if (nowInit - lastNotifFetchAt > 15000) {
      lastNotifFetchAt = nowInit;
      fetchNotifications(12)
        .then((list) => {
          lastNotifCache = list;
          setNotifications(list);
        })
        .catch(() => {});
    }

    const runSync = ({ source = 'focus', withPermissions = false, force = false } = {}) => {
      const now = Date.now();
      if (!force && now - lastGlobalSyncAt < 15000) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      lastGlobalSyncAt = now;

      if (now - lastNotifFetchAt > 15000) {
        lastNotifFetchAt = now;
        fetchNotifications(12)
          .then((list) => {
            lastNotifCache = list;
            setNotifications(list);
          })
          .catch(() => {});
      }

      if (withPermissions && now - lastPermRefreshAt > 60000) {
        lastPermRefreshAt = now;
        refreshPermissions().catch(() => {});
      }

      triggerLiveSync({ silent: true, source });
    };

    const onOnline = () => runSync({ source: 'online', withPermissions: true, force: true });
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        runSync({ source: 'visibility', withPermissions: true });
      }
    };
    const onPageShow = (e) => {
      if (e?.persisted) {
        runSync({ source: 'pageshow', withPermissions: true, force: true });
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        runSync({ source: 'interval', withPermissions: false });
      }
    }, 45000);

    window.addEventListener('online', onOnline);
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshPermissions]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchGlobalMode(false);
        setSearchOpen((prev) => !prev);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setSearchOpen((prev) => {
          if (!prev) {
            setSearchGlobalMode(true);
            return true;
          }
          return prev;
        });
      }
      if (e.key === 'Escape') {
        setWsMenuOpen(false);
        setHelpOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const currentUrl = decodeURIComponent(location.pathname + location.search);
  const currentPathname = decodeURIComponent(location.pathname);

  const permittedModules = useMemo(
    () => getPermittedModules(ERP_MODULES, permissions),
    [permissions]
  );

  const detectedModuleId = useMemo(() => {
    const allowedList = permittedModules.length > 0 ? permittedModules : [];
    const fallbackId = allowedList[0]?.id || 'home';

    if (activeModule && allowedList.some((m) => m.id === activeModule)) {
      return activeModule;
    }
    const p = currentPathname;
    const isAllowed = (id) => allowedList.some((m) => m.id === id);
    if (p.startsWith('/desk/selling') && isAllowed('selling')) return 'selling';
    if (p.startsWith('/desk/setup') && isAllowed('setup')) return 'setup';
    if ((p.startsWith('/desk/accounting') || p.startsWith('/desk/accounts')) && isAllowed('accounts')) return 'accounts';
    if (p.startsWith('/desk/buying') && isAllowed('buying')) return 'buying';
    if (p.startsWith('/desk/stock') && isAllowed('stock')) return 'stock';
    if (p.startsWith('/desk/manufacturing') && isAllowed('manufacturing')) return 'manufacturing';
    if (p.startsWith('/desk/projects') && isAllowed('projects')) return 'projects';
    if (p.startsWith('/desk/assets') && isAllowed('assets')) return 'assets';
    if (p.startsWith('/desk/quality') && isAllowed('quality')) return 'quality';
    if (p.startsWith('/desk/crm') && isAllowed('crm')) return 'crm';
    if (p.startsWith('/desk/support') && isAllowed('support')) return 'support';
    if (p.startsWith('/desk/portal') && isAllowed('portal')) return 'portal';
    if (p.startsWith('/desk/build') && isAllowed('build')) return 'build';
    if (p.startsWith('/desk/studio') && isAllowed('studio')) return 'studio';
    if (p.startsWith('/desk/flow') && isAllowed('flow')) return 'flow';
    if (p.startsWith('/desk/users') && isAllowed('users')) return 'users';
    if (p.startsWith('/desk/email') && isAllowed('email')) return 'email';
    if (p.startsWith('/desk/website') && isAllowed('website')) return 'website';
    if (p.startsWith('/desk/data') && isAllowed('data')) return 'data';
    if (p.startsWith('/desk/workflow') && isAllowed('workflow')) return 'workflow';
    if (p.startsWith('/desk/printing') && isAllowed('printing')) return 'printing';
    if (p.startsWith('/desk/integrations') && isAllowed('integrations')) return 'integrations';
    if (p.startsWith('/desk/contacts') && isAllowed('contacts')) return 'contacts';
    if (p.startsWith('/desk/automation') && isAllowed('automation')) return 'automation';
    if (p.startsWith('/desk/geo') && isAllowed('geo')) return 'geo';
    if ((p.startsWith('/point-of-sale') || p.startsWith('/desk/point-of-sale') || p.toLowerCase() === '/page/point-of-sale' || p.toLowerCase() === '/page/point of sale') && isAllowed('selling')) return 'selling';
    if ((p.startsWith('/desk/system') || p === '/settings/System Health Report') && isAllowed('system')) return 'system';
    if (p.startsWith('/module/')) {
      const targetId = p.split('/module/')[1];
      if (isAllowed(targetId)) return targetId;
    }

    // Restore exact module associated with this history entry (e.g. Back/Forward navigation)
    const historyModId = readModuleForLocationKey(location.key);
    if (historyModId) {
      const histMod = allowedList.find((m) => m.id === historyModId);
      const resolvedHist = histMod ? resolveModuleWithPermissions(histMod, permissions) : null;
      if (
        histMod &&
        ((location.key !== 'default' && (p === '/' || p === '/dashboard')) ||
          moduleContainsPath(resolvedHist, p, currentUrl) ||
          moduleContainsPath(histMod, p, currentUrl))
      ) {
        return histMod.id;
      }
    }

    // Keep the currently selected module sidebar active for shared routes
    const storedId = sessionStorage.getItem(ACTIVE_MODULE_KEY);
    if (storedId) {
      const storedMod = allowedList.find((m) => m.id === storedId);
      const resolvedStored = storedMod ? resolveModuleWithPermissions(storedMod, permissions) : null;
      if (
        storedMod &&
        (p === '/' ||
          p === '/dashboard' ||
          moduleContainsPath(resolvedStored, p, currentUrl) ||
          moduleContainsPath(storedMod, p, currentUrl))
      ) {
        return storedMod.id;
      }
    }

    const matchedMod = allowedList.find((mod) => {
      const resolved = resolveModuleWithPermissions(mod, permissions);
      return moduleContainsPath(resolved, p, currentUrl) || moduleContainsPath(mod, p, currentUrl);
    });
    if (matchedMod) return matchedMod.id;

    if ((p.startsWith('/reports') || p.startsWith('/desk/query-report')) && isAllowed('accounts')) return 'accounts';
    if ((p.startsWith('/parts') || p.startsWith('/stock') || p.startsWith('/warehouses')) && isAllowed('stock')) return 'stock';

    return fallbackId;
  }, [activeModule, currentPathname, currentUrl, location.key, permittedModules, permissions]);

  const rawCurrentModuleObj = useMemo(
    () =>
      permittedModules.find((m) => m.id === detectedModuleId) ||
      permittedModules[0] || {
        id: 'home',
        label: 'Home',
        route: '/',
        topLinks: [{ label: 'Home', route: '/', icon: 'Home' }],
        groups: [],
        bottomLinks: [],
      },
    [detectedModuleId, permittedModules]
  );

  const currentModuleObj = useMemo(
    () => resolveModuleWithPermissions(rawCurrentModuleObj, permissions) || rawCurrentModuleObj,
    [rawCurrentModuleObj, permissions]
  );

  useEffect(() => {
    if (currentModuleObj?.id) {
      sessionStorage.setItem(ACTIVE_MODULE_KEY, currentModuleObj.id);
      saveModuleForLocationKey(location.key || 'default', currentModuleObj.id);
    }
  }, [currentModuleObj, location.key]);

  // Initialize accordion state whenever module changes, auto-opening the group containing the active route
  useEffect(() => {
    const next = {};
    (currentModuleObj.groups || []).forEach((grp) => {
      const containsActive = grp.items.some((item) =>
        itemMatchesPath(item, currentPathname, currentUrl)
      );
      next[`${currentModuleObj.id}:${grp.title}`] = containsActive || Boolean(grp.defaultOpen);
    });
    setOpenGroups((prev) => ({ ...next, ...prev }));
  }, [currentModuleObj, currentPathname, currentUrl]);

  const toggleGroup = (modId, grpTitle) => {
    const key = `${modId}:${grpTitle}`;
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const sidebarOverrides = prefs.sidebarOverrides?.[currentModuleObj.id] || {};
  const hiddenRoutes = new Set(sidebarOverrides.hiddenRoutes || []);
  const renamedLabels = sidebarOverrides.renamedLabels || {};

  const getLabel = (route, fallback) => renamedLabels[route] || fallback;

  const handleLangChange = (e) => {
    const lang = e.target.value;
    i18n.changeLanguage(lang);
    localStorage.setItem('akuren_pwa_lang', lang);
  };

  const isActiveNav = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  const navigateAndClose = (route, explicitModuleId = currentModuleObj.id) => {
    if (explicitModuleId) {
      sessionStorage.setItem(ACTIVE_MODULE_KEY, explicitModuleId);
    }
    setDrawerOpen(false);
    setWsMenuOpen(false);
    setHelpOpen(false);
    navigate(route);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const initialChar = getUserAbbr(user, permissions);
  const activeAppGroup = currentModuleObj?.appGroup || 'erpnext';
  const activeGroupModules = useMemo(() => {
    const grouped = permittedModules.filter((m) => (m.appGroup || 'erpnext') === activeAppGroup);
    return grouped.length > 0 ? grouped : permittedModules;
  }, [permittedModules, activeAppGroup]);
  const otherGroupFirstMod = useMemo(
    () => permittedModules.find((m) => (m.appGroup || 'erpnext') !== activeAppGroup) || null,
    [permittedModules, activeAppGroup]
  );
  const dockModules = useMemo(
    () =>
      resolveSyncedDockModules({
        appGroupKey: activeAppGroup,
        erpModules: ERP_MODULES,
        activeGroupModules,
        permittedModules,
        permissions,
        prefs,
      }),
    [activeAppGroup, activeGroupModules, permittedModules, permissions, prefs]
  );

  const renderSidebarLink = (item, nested = false) => {
    if (hiddenRoutes.has(item.route)) return null;
    const active = itemMatchesPath(item, currentPathname, currentUrl);
    const Icon = item.icon ? ICON_MAP[item.icon] : null;
    return (
      <button
        key={item.route + item.label}
        type="button"
        className={`sidebar-link ${nested ? 'nested' : ''} ${active ? 'active' : ''}`}
        onClick={() => navigateAndClose(item.route)}
      >
        {Icon && <Icon size={15} />}
        <span style={{ flex: 1, fontSize: 13 }}>
          {translateErpLabel(getLabel(item.route, item.label), i18n.language)}
        </span>
      </button>
    );
  };

  const isOnHomeView =
    currentPathname === '/' ||
    currentPathname === '/dashboard' ||
    (currentModuleObj?.route && currentPathname === decodeURIComponent(currentModuleObj.route)) ||
    currentPathname === '/desk' ||
    currentPathname === '/desk/home';

  return (
    <div className="desk-layout">
      {/* Left App Rail (Dock) — matches Frappe v16 screenshots */}
      <aside className="app-rail" aria-label="App Rail">
        <button
          type="button"
          className="rail-logo-btn"
          onClick={() => navigate('/all-apps')}
          title={`${t('desk.allApps')} — ${t('app.title')}`}
        >
          <AkurenLogoMark size={38} active={networkBusy} alt={t('app.title')} />
        </button>

        {prefs.preferences.showSearchBar && (
          <button
            type="button"
            className="rail-item"
            title={`${translateErpLabel('Search', i18n.language)} (Ctrl+K)`}
            onClick={() => {
              setSearchGlobalMode(false);
              setSearchOpen(true);
            }}
          >
            <Search size={18} />
          </button>
        )}

        <button
          type="button"
          className="rail-item"
          title={t('desk.notifications')}
          onClick={() => setNotifOpen(true)}
          style={{ position: 'relative' }}
        >
          <Bell size={18} />
          {unreadCount > 0 && <span className="rail-dot" />}
        </button>

        <button
          type="button"
          className={`rail-item ${assistantOpen ? 'active' : ''}`}
          title={t('desk.aiAssistant')}
          onClick={() => setAssistantOpen((v) => !v)}
        >
          <Bot size={18} />
        </button>

        <div className="rail-divider" />

        <div className="rail-icons-scroll">
          {dockModules.map((mod) => {
            const Icon = ICON_MAP[mod.icon] || Package;
            const active = detectedModuleId === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                className={`rail-item ${active ? 'active' : ''}`}
                title={translateErpLabel(mod.label, i18n.language)}
                data-tooltip={translateErpLabel(mod.label, i18n.language)}
                onClick={() => {
                  if (mod.externalUrl) {
                    window.open(mod.externalUrl, '_blank', 'noopener,noreferrer');
                    return;
                  }
                  sessionStorage.setItem(ACTIVE_MODULE_KEY, mod.id);
                  navigate(mod.route);
                }}
              >
                <Icon size={18} />
              </button>
            );
          })}
        </div>

        {/* Bottom User Avatar Button */}
        <UserAvatarMenu
          initialChar={initialChar}
          userLabel={user?.full_name || user?.name || 'Account'}
          wrapperClassName="rail-user-wrap"
          popoverClassName="user-popover"
          showTooltip
          onOpenSettings={() => setMySettingsOpen(true)}
          onOpenManageDock={() => setManageDockOpen(true)}
          onOpenShare={() => setInstallShareOpen(true)}
          onLogout={async () => {
            await signOut();
            navigate('/login', { replace: true });
          }}
        />
      </aside>

      {drawerOpen && <div className="sidebar-backdrop" onClick={() => setDrawerOpen(false)} />}

      {/* Frappe v16 Module Sidebar with Dropdown Sections */}
      <aside className={`desk-sidebar ${drawerOpen ? 'open' : ''}`} aria-label="Module Sidebar">
        <div className="sidebar-header" style={{ position: 'relative' }}>
          <button
            type="button"
            className="workspace-switcher-btn"
            onClick={() => {
              setWsMenuOpen((v) => !v);
              setHelpOpen(false);
            }}
          >
            <strong style={{ fontSize: 14 }}>
              {translateErpLabel(currentModuleObj.label, i18n.language)}
            </strong>
            <ChevronDown size={15} />
          </button>

          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={() => setDrawerOpen(false)}
            aria-label={t('desk.closeMenu')}
          >
            <X size={16} />
          </button>

          {wsMenuOpen && (
            <div className="popover-menu workspace-popover">
              <button
                type="button"
                className="popover-item"
                onClick={() => navigateAndClose('/all-apps')}
              >
                <LayoutGrid size={15} />
                <span>{t('desk.allApps')}</span>
              </button>
              {otherGroupFirstMod && (
                <button
                  type="button"
                  className="popover-item"
                  onClick={() => navigateAndClose(otherGroupFirstMod.route, otherGroupFirstMod.id)}
                >
                  <Code2 size={15} />
                  <span>
                    {activeAppGroup === 'erpnext'
                      ? t('desk.frameworkLink')
                      : t('desk.erpLink')}
                  </span>
                </button>
              )}
              <button
                type="button"
                className="popover-item"
                onClick={() => {
                  setWsMenuOpen(false);
                  setEditSidebarOpen(true);
                }}
              >
                <Pencil size={15} />
                <span>{t('desk.editSidebar')}</span>
              </button>
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="popover-item"
                  onClick={() => setHelpOpen((v) => !v)}
                >
                  <HelpCircle size={15} />
                  <span style={{ flex: 1 }}>{t('desk.help')}</span>
                  <ChevronRight size={14} />
                </button>
                {helpOpen && (
                  <div className="popover-menu help-submenu">
                    <button
                      type="button"
                      className="popover-item"
                      onClick={() => {
                        setWsMenuOpen(false);
                        setHelpOpen(false);
                        setAboutModal(true);
                      }}
                    >
                      <Info size={14} />
                      <span>{t('desk.about')}</span>
                    </button>
                    <button
                      type="button"
                      className="popover-item"
                      onClick={() => navigateAndClose('/desk/system/system-health-report', 'system')}
                    >
                      <span>{t('desk.systemHealth')}</span>
                    </button>
                    <a
                      href="https://docs.frappe.io"
                      target="_blank"
                      rel="noreferrer"
                      className="popover-item"
                    >
                      <span>{t('desk.frappeSupport')}</span>
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Mobile Quick Module Switcher */}
        <div className="mobile-only" style={{ padding: '8px 10px 4px', borderBottom: '1px solid var(--border-color)' }}>
          <div className="chip-row">
            {dockModules.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`chip ${detectedModuleId === m.id ? 'active' : ''}`}
                onClick={() => {
                  if (m.externalUrl) {
                    window.open(m.externalUrl, '_blank', 'noopener,noreferrer');
                    return;
                  }
                  sessionStorage.setItem(ACTIVE_MODULE_KEY, m.id);
                  navigate(m.route);
                }}
              >
                {translateErpLabel(m.label, i18n.language)}
              </button>
            ))}
          </div>
        </div>

        <div className="sidebar-scroll">
          {/* Top Direct Links */}
          {(currentModuleObj.topLinks || []).map((item) => renderSidebarLink(item, false))}

          {/* Collapsible Dropdown Sections (click heading -> opens underneath!) */}
          {(currentModuleObj.groups || []).map((grp) => {
            if (hiddenRoutes.has(`section:${grp.title}`)) return null;
            const isOpen = Boolean(openGroups[`${currentModuleObj.id}:${grp.title}`]);
            const SecIcon = grp.icon ? ICON_MAP[grp.icon] : null;
            return (
              <div key={grp.title} className="sidebar-accordion-group">
                <button
                  type="button"
                  className="sidebar-section-btn"
                  onClick={() => toggleGroup(currentModuleObj.id, grp.title)}
                  aria-expanded={isOpen}
                >
                  {SecIcon && <SecIcon size={15} color="var(--akuren-maroon)" />}
                  <span style={{ flex: 1 }}>
                    {translateErpLabel(getLabel(`section:${grp.title}`, grp.title), i18n.language)}
                  </span>
                  {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>

                {isOpen && (
                  <div className="sidebar-dropdown-children">
                    {grp.items.map((item) => renderSidebarLink(item, true))}
                  </div>
                )}
              </div>
            );
          })}

          {/* Bottom Direct Links */}
          {(currentModuleObj.bottomLinks || []).map((item) => renderSidebarLink(item, false))}

          {/* Mobile Drawer User / My Settings Quick Footer */}
          <div
            className="mobile-only stack-sm"
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px solid var(--border-color)',
              gap: 6,
            }}
          >
            <button
              type="button"
              className="sidebar-link"
              onClick={() => {
                setDrawerOpen(false);
                setMySettingsOpen(true);
              }}
            >
              <Settings size={15} color="var(--text-secondary)" />
              <span>{t('desk.mySettings')}</span>
            </button>

            <button
              type="button"
              className="sidebar-link"
              onClick={() => {
                setDrawerOpen(false);
                setInstallShareOpen(true);
              }}
            >
              <Share2 size={15} color="var(--akuren-maroon)" />
              <span>{t('pwa.shareAndInstall')}</span>
            </button>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{
                width: '100%',
                justifyContent: 'center',
                minHeight: 40,
                marginTop: 4,
                gap: 8,
              }}
              onClick={async () => {
                setDrawerOpen(false);
                await signOut();
                navigate('/login', { replace: true });
              }}
            >
              <LogOut size={15} />
              <span>{t('auth.signOut')}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="desk-main-wrap">
        <header className="top-header">
          <div className="header-brand">
            <button
              type="button"
              className="icon-btn mobile-only"
              onClick={() => setDrawerOpen(true)}
              aria-label={t('desk.openMenu')}
            >
              <Menu size={18} />
            </button>

            <button
              type="button"
              className="mobile-only mobile-brand-btn"
              onClick={() => navigate('/')}
              aria-label="Akuren ERP"
              title="Akuren ERP"
            >
              <AkurenLogoMark size={34} active={networkBusy} alt="Akuren ERP" />
            </button>

            {showBack && (
              <button
                type="button"
                className="icon-btn"
                onClick={() => navigate(-1)}
                aria-label={t('common.back')}
              >
                <ArrowLeft size={17} />
              </button>
            )}

            <div className="header-title-wrap">
              {titleBadge ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <h1 className="header-title">
                    {translateErpLabel(title || currentModuleObj.label, i18n.language)}
                  </h1>
                  {titleBadge}
                </div>
              ) : (
                <h1 className="header-title">
                  {translateErpLabel(title || currentModuleObj.label, i18n.language)}
                </h1>
              )}
              <div className="header-subtitle">
                {subtitle ||
                  translateErpLabel(currentModuleObj.label, i18n.language) ||
                  company?.company_name ||
                  user?.full_name ||
                  t('app.title')}
              </div>
            </div>
          </div>

          <div className="header-actions">
            {prefs.preferences.showSearchBar && (
              <button
                type="button"
                className="awesomebar-trigger"
                onClick={() => {
                  setSearchGlobalMode(false);
                  setSearchOpen(true);
                }}
                aria-label="Search"
              >
                <Search size={15} />
                <span style={{ fontSize: 12.5 }}>{t('desk.searchPlaceholder')}</span>
              </button>
            )}

            <button
              type="button"
              className={`icon-btn mobile-only ${assistantOpen ? 'active' : ''}`}
              onClick={() => setAssistantOpen((v) => !v)}
              title={t('desk.aiAssistant')}
            >
              <Bot size={16} />
            </button>

            <UserAvatarMenu
              initialChar={initialChar}
              userLabel={user?.full_name || user?.name || 'Account'}
              wrapperClassName="mobile-user-wrap mobile-only"
              popoverClassName="mobile-user-popover"
              avatarStyle={{ width: 32, height: 32, fontSize: 13 }}
              onOpenSettings={() => setMySettingsOpen(true)}
              onOpenManageDock={() => setManageDockOpen(true)}
              onOpenShare={() => setInstallShareOpen(true)}
              onLogout={async () => {
                await signOut();
                navigate('/login', { replace: true });
              }}
            />

            <select
              aria-label={t('settings.language')}
              className="lang-pill"
              value={i18n.language}
              onChange={handleLangChange}
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>

            {headerActions}
          </div>
        </header>

        <main className="main-content">
          {!isOnline && (
            <div className="banner banner-warning" role="status">
              <WifiOff size={16} />
              <span>{t('common.offlineBanner')}</span>
            </div>
          )}
          {isIos && !isStandalone && !bannerDismissed && (
            <div className="banner banner-info row-between" role="region" style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                <Smartphone size={16} style={{ flexShrink: 0 }} />
                <span style={{ fontSize: 12.5 }}>{t('pwa.iosBannerShort')}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ minHeight: 30, padding: '0 10px', fontSize: 12 }}
                  onClick={() => setInstallShareOpen(true)}
                >
                  {t('pwa.howToInstall')}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 28, height: 28 }}
                  onClick={dismissBanner}
                  aria-label={t('common.close')}
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="bottom-nav mobile-only" aria-label="Mobile Navigation">
        <button
          type="button"
          className={`bottom-nav-item ${isOnHomeView ? 'active' : ''}`}
          onClick={() => navigate('/')}
        >
          <Home size={19} />
          <span>{t('nav.home')}</span>
        </button>

        {canReadDocType(permissions, 'Item') && (
          <button
            type="button"
            className={`bottom-nav-item ${isActiveNav('/parts') ? 'active' : ''}`}
            onClick={() => navigate('/parts')}
          >
            <Package size={19} />
            <span>{t('nav.parts')}</span>
          </button>
        )}

        {canReadDocType(permissions, 'Item') && (
          <button
            type="button"
            className={`bottom-nav-item ${isActiveNav('/scan') ? 'active' : ''}`}
            onClick={() => navigate('/scan')}
          >
            <span className="scan-fab-pill">
              <QrCode size={17} />
            </span>
            <span>{t('nav.scan')}</span>
          </button>
        )}

        {canReadDocType(permissions, 'Stock Entry') && (
          <button
            type="button"
            className={`bottom-nav-item ${isActiveNav('/stock') ? 'active' : ''}`}
            onClick={() => navigate('/stock')}
          >
            <ArrowLeftRight size={19} />
            <span>{t('nav.stock')}</span>
          </button>
        )}

        <button
          type="button"
          className={`bottom-nav-item ${
            isActiveNav('/module') ||
            (isActiveNav('/desk') && !isOnHomeView) ||
            isActiveNav('/more') ||
            isActiveNav('/settings') ||
            isActiveNav('/reports')
              ? 'active'
              : ''
          }`}
          onClick={() => setDrawerOpen(true)}
        >
          <LayoutGrid size={19} />
          <span>{t('nav.modules')}</span>
        </button>
      </nav>

      <GlobalSearchModal
        isOpen={searchOpen}
        initialGlobalMode={searchGlobalMode}
        onClose={() => {
          setSearchOpen(false);
          setSearchGlobalMode(false);
        }}
      />
      <MySettingsModal isOpen={mySettingsOpen} onClose={() => setMySettingsOpen(false)} />
      <ManageSidebarModal
        isOpen={editSidebarOpen}
        moduleObj={currentModuleObj}
        onClose={() => setEditSidebarOpen(false)}
      />
      <AssistantPanel isOpen={assistantOpen} onClose={() => setAssistantOpen(false)} />
      <InstallShareModal isOpen={installShareOpen} onClose={() => setInstallShareOpen(false)} />

      {/* Manage Dock Modal */}
      <ManageDockModal
        isOpen={manageDockOpen}
        onClose={() => setManageDockOpen(false)}
        appGroupKey={activeAppGroup}
        appLabel={activeAppGroup === 'framework' ? t('desk.frameworkApp') : 'Akuren ERP'}
        appGroupModules={activeGroupModules}
        allAvailableModules={permittedModules}
        iconMap={ICON_MAP}
        canManageEveryone={canManageDockEveryone(permissions)}
      />

      {/* Notifications Modal */}
      {notifOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setNotifOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="section-header">
              <strong>{t('desk.notifications')}</strong>
              <button type="button" className="icon-btn" onClick={() => setNotifOpen(false)}>
                <X size={16} />
              </button>
            </div>
            {notifications.length === 0 ? (
              <div className="center-state">{t('desk.noNotifications')}</div>
            ) : (
              <div className="stack-sm">
                {notifications.map((n) => (
                  <button
                    key={n.name}
                    type="button"
                    className="erp-card"
                    style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
                    onClick={() => {
                      setNotifOpen(false);
                      if (n.document_type && n.document_name) {
                        navigate(
                          `/doctype/${encodeURIComponent(n.document_type)}/${encodeURIComponent(
                            n.document_name
                          )}`
                        );
                      }
                    }}
                  >
                    <div
                      style={{ fontSize: 13.5, fontWeight: 600 }}
                      dangerouslySetInnerHTML={{ __html: n.subject || n.name }}
                    />
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                      {String(n.creation || '').slice(0, 16)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* About Modal */}
      {aboutModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setAboutModal(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="section-header">
              <strong>{t('desk.about')} — {t('app.title')}</strong>
              <button type="button" className="icon-btn" onClick={() => setAboutModal(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="stack-sm" style={{ fontSize: 13.5 }}>
              <div><strong>{t('desk.application')}:</strong> Akuren ERP (v16)</div>
              <div><strong>{t('desk.client')}:</strong> Akuren Crane Manufacturing (3K IT Solutions)</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
