import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  BarChart3,
  Boxes,
  Download,
  Globe,
  Moon,
  Server,
  Settings,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { useAuth } from '../hooks/useAuth';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useTheme } from '../hooks/useTheme';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { translateErpLabel } from '../utils/erpLabels';
import { canReadDocType, getUserAbbr } from '../api/permissions';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'gu', label: 'ગુજરાતી (Gujarati)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
];

const SINGLE_SETTINGS = [
  'System Settings',
  'Stock Settings',
  'Buying Settings',
  'Selling Settings',
  'Manufacturing Settings',
  'Accounts Settings',
  'Global Defaults',
];

export default function MoreSettingsPage() {
  const { t, i18n } = useTranslation();
  const { user, company, permissions } = useAuth();
  const isOnline = useOnlineStatus();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const { canNativeInstall, triggerNativeInstall } = usePwaInstall();

  const visibleSettings = SINGLE_SETTINGS.filter((dt) => canReadDocType(permissions, dt));
  const displayRoles = (permissions?.roles || []).filter((r) => !['All', 'Guest'].includes(r));
  const abbr = getUserAbbr(user, permissions);

  const targetLabel =
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_ERPNEXT_PROXY_TARGET ||
    'Akuren ERP';

  return (
    <AppShell title={t('nav.more')} activeModule="settings">
      <div className="stack-md">
        <div className="erp-card erp-card-amber">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: '50%',
                background: 'var(--akuren-maroon-tint)',
                color: 'var(--akuren-maroon)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: 16,
                flexShrink: 0,
              }}
            >
              {abbr || <UserIcon size={22} />}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <strong style={{ fontSize: 16 }}>{user?.full_name || user?.name}</strong>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{user?.email}</div>
              {company?.company_name && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {company.company_name}
                </div>
              )}
              {displayRoles.length > 0 && (
                <div className="chip-row" style={{ marginTop: 8 }}>
                  {displayRoles.slice(0, 6).map((role) => (
                    <span key={role} className="badge badge-neutral">
                      {role}
                    </span>
                  ))}
                  {displayRoles.length > 6 && (
                    <span className="badge badge-neutral">+{displayRoles.length - 6}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ERPNext Single Settings */}
        {visibleSettings.length > 0 && (
          <div className="erp-card stack-sm">
            <div className="section-header">
              <h2 className="section-title">{translateErpLabel('Setup', i18n.language)}</h2>
            </div>
            <div className="grid-auto">
              {visibleSettings.map((dt) => (
                <button
                  key={dt}
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => navigate(`/settings/${encodeURIComponent(dt)}`)}
                >
                  <Settings size={15} color="var(--akuren-maroon)" />
                  <span>{translateErpLabel(dt, i18n.language)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick Links & PWA */}
        <div className="erp-card stack-sm">
          <button
            type="button"
            className="btn btn-outline btn-block"
            style={{ justifyContent: 'flex-start' }}
            onClick={() => navigate('/warehouses')}
          >
            <Boxes size={18} color="var(--akuren-maroon)" />
            <span>{t('warehouses.title')}</span>
          </button>

          <button
            type="button"
            className="btn btn-outline btn-block"
            style={{ justifyContent: 'flex-start' }}
            onClick={() => navigate('/reports')}
          >
            <BarChart3 size={18} color="var(--akuren-maroon)" />
            <span>{t('reports.title')}</span>
          </button>

          <button
            type="button"
            className="btn btn-outline btn-block"
            style={{ justifyContent: 'flex-start' }}
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            <span>{theme === 'dark' ? t('settings.switchToLight') : t('settings.switchToDark')}</span>
          </button>

          {canNativeInstall && (
            <button
              type="button"
              className="btn btn-amber btn-block"
              style={{ justifyContent: 'flex-start' }}
              onClick={triggerNativeInstall}
            >
              <Download size={18} />
              <span>{t('settings.installPwa')}</span>
            </button>
          )}
        </div>

        {/* Language */}
        <div className="erp-card">
          <div className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Globe size={16} color="var(--akuren-maroon)" />
            {t('settings.language')}
          </div>
          <select
            className="form-select"
            value={i18n.language}
            onChange={(e) => {
              const lang = e.target.value;
              i18n.changeLanguage(lang);
              localStorage.setItem('akuren_pwa_lang', lang);
            }}
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>

        {/* Connection Status */}
        <div className="erp-card stack-sm" style={{ fontSize: 13 }}>
          <div className="row-between">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)' }}>
              <Server size={15} />
              {t('settings.erpnextServer')}
            </span>
            <span className={`badge ${isOnline ? 'badge-success' : 'badge-warning'}`}>
              {isOnline ? t('settings.online') : t('settings.offline')}
            </span>
          </div>
          <div style={{ color: 'var(--text-muted)', wordBreak: 'break-all' }}>{targetLabel}</div>
        </div>
      </div>
    </AppShell>
  );
}
