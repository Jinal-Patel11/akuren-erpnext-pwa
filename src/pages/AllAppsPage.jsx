import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, Box, Search } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useUserPreferences } from '../hooks/useUserPreferences';
import GlobalSearchModal from '../components/GlobalSearchModal';
import MySettingsModal from '../components/MySettingsModal';
import ManageDockModal from '../components/ManageDockModal';
import UserAvatarMenu from '../components/UserAvatarMenu';
import { AkurenLogoMark } from '../components/AkurenLoader';
import { canManageDockEveryone, getPermittedModules, getUserAbbr } from '../api/permissions';
import { resolveSyncedDockModules } from '../api/dock';
import { ERP_MODULES } from '../config/erpModules';

export default function AllAppsPage() {
  const { t } = useTranslation();
  const { user, permissions, signOut } = useAuth();
  const { prefs } = useUserPreferences();
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchGlobalMode, setSearchGlobalMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [manageDockOpen, setManageDockOpen] = useState(false);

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
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const initialChar = getUserAbbr(user, permissions);
  const permittedMods = getPermittedModules(ERP_MODULES, permissions);
  const erpMods = permittedMods.filter((m) => (m.appGroup || 'erpnext') === 'erpnext');
  const frameworkMods = permittedMods.filter((m) => m.appGroup === 'framework');
  const syncedErpDock = resolveSyncedDockModules({
    appGroupKey: 'erpnext',
    erpModules: ERP_MODULES,
    activeGroupModules: erpMods,
    permittedModules: permittedMods,
    permissions,
    prefs,
  });
  const defaultErpRoute = syncedErpDock[0]?.route || erpMods[0]?.route || permittedMods[0]?.route || '/';
  const defaultFrameworkRoute = frameworkMods[0]?.route || '/desk/build';
  const canViewBuild =
    !permissions?.loaded ||
    permissions.isAdmin ||
    frameworkMods.length > 0 ||
    (permissions.allowModules || []).includes('Build');

  return (
    <div className="app-shell" style={{ minHeight: '100dvh', background: 'var(--bg-card)' }}>
      <header className="top-header" style={{ borderTop: '3px solid var(--akuren-amber)' }}>
        <button
          type="button"
          onClick={() => navigate('/')}
          style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}
        >
          <AkurenLogoMark size={32} />
          <strong style={{ fontSize: 14 }}>Akuren ERP</strong>
        </button>

        <button
          type="button"
          className="awesomebar-trigger"
          style={{ minWidth: 240 }}
          onClick={() => {
            setSearchGlobalMode(false);
            setSearchOpen(true);
          }}
        >
          <Search size={15} />
          <span style={{ flex: 1, textAlign: 'left' }}>{t('desk.searchPlaceholder')}</span>
          <span style={{ fontSize: 11, opacity: 0.7 }}>Ctrl+K</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="button" className="icon-btn" onClick={() => navigate('/')} title={t('nav.home')}>
            <Bell size={16} />
          </button>
          <UserAvatarMenu
            initialChar={initialChar}
            userLabel={user?.full_name || user?.name || 'Account'}
            wrapperClassName="mobile-user-wrap"
            popoverClassName="mobile-user-popover"
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenManageDock={() => setManageDockOpen(true)}
            onLogout={async () => {
              await signOut();
              navigate('/login', { replace: true });
            }}
          />
        </div>
      </header>

      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 36,
          padding: 32,
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          onClick={() => navigate(defaultErpRoute)}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div
            style={{
              width: 78,
              height: 78,
              borderRadius: 20,
              border: '1px solid var(--border-color)',
              background: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <AkurenLogoMark size={62} />
          </div>
          <strong style={{ fontSize: 14 }}>Akuren ERP</strong>
        </button>

        {canViewBuild && (
          <button
            type="button"
            onClick={() => navigate(defaultFrameworkRoute)}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: 18,
                background: '#6B7280',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <Box size={34} />
            </div>
            <strong style={{ fontSize: 14 }}>{t('desk.frameworkApp')}</strong>
          </button>
        )}
      </div>

      <GlobalSearchModal
        isOpen={searchOpen}
        initialGlobalMode={searchGlobalMode}
        onClose={() => {
          setSearchOpen(false);
          setSearchGlobalMode(false);
        }}
      />
      <MySettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ManageDockModal
        isOpen={manageDockOpen}
        onClose={() => setManageDockOpen(false)}
        appGroupKey="erpnext"
        appLabel="Akuren ERP"
        appGroupModules={erpMods}
        allAvailableModules={permittedMods}
        canManageEveryone={canManageDockEveryone(permissions)}
      />
    </div>
  );
}
