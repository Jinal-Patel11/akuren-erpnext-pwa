import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  FileText,
  Keyboard,
  List,
  Mail,
  Settings,
  Sliders,
  Sun,
  Table2,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useUserPreferences } from '../hooks/useUserPreferences';
import { saveDoc } from '../api/doctype';
import { fetchWarehouses } from '../api/warehouses';
import { translateErpLabel } from '../utils/erpLabels';

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'appearance', label: 'Appearance', icon: Sun },
  { id: 'preferences', label: 'Preferences', icon: Settings },
  { id: 'lists', label: 'Lists', icon: List },
  { id: 'forms', label: 'Forms', icon: FileText },
  { id: 'reports', label: 'Reports', icon: Table2 },
  { id: 'session', label: 'Session Defaults', icon: Sliders },
  { id: 'shortcuts', label: 'Keyboard Shortcuts', icon: Keyboard },
];

function ToggleRow({ title, desc, checked, onChange }) {
  return (
    <div className="settings-toggle-row">
      <div style={{ flex: 1, paddingRight: 12 }}>
        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{title}</div>
        {desc && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{desc}</div>}
      </div>
      <label className="frappe-switch">
        <input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} />
        <span className="frappe-switch-slider" />
      </label>
    </div>
  );
}

export default function MySettingsModal({ isOpen, onClose, initialTab = 'profile' }) {
  const { user, company, refreshSession } = useAuth();
  const { prefs, updateSection } = useUserPreferences();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState(initialTab);
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [warehouses, setWarehouses] = useState([]);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setStatusMsg('');
    setError('');
    const full = user?.full_name || user?.name || '';
    const parts = full.split(' ').filter(Boolean);
    setFirstName(user?.first_name || parts[0] || '');
    setMiddleName(user?.middle_name || '');
    setLastName(user?.last_name || parts.slice(1).join(' ') || '');
    setUsername(user?.username || (user?.name || '').toLowerCase());
    fetchWarehouses({ includeGroups: false }).then(setWarehouses).catch(() => {});
  }, [isOpen, initialTab, user]);

  if (!isOpen) return null;

  const handleSaveProfile = async () => {
    setSaving(true);
    setError('');
    setStatusMsg('');
    try {
      if (user?.name) {
        await saveDoc(
          'User',
          {
            name: user.name,
            first_name: firstName,
            middle_name: middleName,
            last_name: lastName,
            username,
            email_signature: prefs.email.signature,
          },
          { isNew: false }
        );
        await refreshSession().catch(() => {});
      }
      setStatusMsg('Settings saved.');
    } catch (err) {
      setError(err?.message || 'Preferences saved locally.');
    } finally {
      setSaving(false);
    }
  };

  const initialChar = (user?.full_name || user?.name || 'A')[0].toUpperCase();

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="my-settings-dialog" onClick={(e) => e.stopPropagation()}>
        {/* Left Navigation Column */}
        <div className="my-settings-nav">
          <div className="row-between" style={{ padding: '6px 10px 10px' }}>
            <strong style={{ fontSize: 13, color: 'var(--text-secondary)' }}>My Settings</strong>
            <button
              type="button"
              className="icon-btn mobile-only"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={15} />
            </button>
          </div>
          <div className="my-settings-tabs">
            {TABS.map((tb) => {
              const Icon = tb.icon;
              return (
                <button
                  key={tb.id}
                  type="button"
                  className={`sidebar-link ${activeTab === tb.id ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab(tb.id);
                    setStatusMsg('');
                    setError('');
                  }}
                >
                  <Icon size={15} />
                  <span style={{ fontSize: 13 }}>{translateErpLabel(tb.label, i18n.language)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Content Pane */}
        <div className="my-settings-body">
          <div className="row-between desktop-only" style={{ marginBottom: 14 }}>
            <div />
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <X size={16} />
            </button>
          </div>

          {error && <div className="banner banner-warning">{error}</div>}
          {statusMsg && <div className="banner banner-success">{statusMsg}</div>}

          {activeTab === 'profile' && (
            <div>
              <div className="my-settings-header-row" style={{ marginBottom: 16 }}>
                <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                  <h2 style={{ margin: 0, fontSize: 17 }}>{translateErpLabel('Profile', i18n.language)}</h2>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    {t('mySettings.profileDesc')}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flexShrink: 0 }}>
                  {user?.name && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        onClose();
                        navigate(`/doctype/User/${encodeURIComponent(user.name)}`);
                      }}
                    >
                      {translateErpLabel('View Full Profile', i18n.language)}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={saving}
                    onClick={handleSaveProfile}
                  >
                    {saving
                      ? translateErpLabel('Saving...', i18n.language)
                      : translateErpLabel('Save', i18n.language)}
                  </button>
                </div>
              </div>

              <div className="my-settings-header-row" style={{ marginBottom: 18, alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                  <div className="avatar-circle" style={{ width: 46, height: 46, fontSize: 18 }}>
                    {initialChar}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ fontSize: 15 }}>{user?.full_name || user?.name}</strong>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      {user?.email || user?.name}
                    </div>
                  </div>
                </div>
                {user?.name && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      onClose();
                      navigate(`/doctype/User/${encodeURIComponent(user.name)}`);
                    }}
                  >
                    {translateErpLabel('Change Password', i18n.language)}
                  </button>
                )}
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">{t('mySettings.firstName')}</label>
                  <input
                    type="text"
                    className="form-input"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">{t('mySettings.middleName')}</label>
                  <input
                    type="text"
                    className="form-input"
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">{t('mySettings.lastName')}</label>
                  <input
                    type="text"
                    className="form-input"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">{t('mySettings.username')}</label>
                  <input
                    type="text"
                    className="form-input"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'email' && (
            <div>
              <div className="my-settings-header-row" style={{ marginBottom: 14, alignItems: 'center' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 17 }}>{translateErpLabel('Email', i18n.language)}</h2>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    {t('mySettings.emailDesc')}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={saving}
                  onClick={handleSaveProfile}
                >
                  {translateErpLabel('Save', i18n.language)}
                </button>
              </div>
              <ToggleRow
                title={t('mySettings.notifyThreads')}
                desc={t('mySettings.notifyThreadsDesc')}
                checked={prefs.email.notifyThreads}
                onChange={(v) => updateSection('email', { notifyThreads: v })}
              />
              <ToggleRow
                title={t('mySettings.copyOutgoing')}
                desc={t('mySettings.copyOutgoingDesc')}
                checked={prefs.email.copyOutgoing}
                onChange={(v) => updateSection('email', { copyOutgoing: v })}
              />
              <ToggleRow
                title={t('mySettings.readReceipts')}
                desc={t('mySettings.readReceiptsDesc')}
                checked={prefs.email.readReceipts}
                onChange={(v) => updateSection('email', { readReceipts: v })}
              />
              <div className="form-group" style={{ marginTop: 14 }}>
                <label className="form-label">{t('mySettings.emailSignature')}</label>
                <textarea
                  rows={4}
                  className="form-textarea"
                  placeholder={t('mySettings.typeSomething')}
                  value={prefs.email.signature}
                  onChange={(e) => updateSection('email', { signature: e.target.value })}
                />
              </div>
            </div>
          )}

          {activeTab === 'appearance' && (
            <div className="stack-md">
              <div>
                <h2 style={{ margin: 0, fontSize: 17 }}>{translateErpLabel('Appearance', i18n.language)}</h2>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  {t('mySettings.appearanceDesc')}
                </div>
              </div>

              <div>
                <div className="form-label" style={{ marginBottom: 8 }}>{t('mySettings.theme')}</div>
                <div className="grid-3">
                  {[
                    { id: 'automatic', label: 'Automatic' },
                    { id: 'light', label: 'Light' },
                    { id: 'dark', label: 'Dark' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`appearance-card ${prefs.appearance.theme === opt.id ? 'active' : ''}`}
                      onClick={() => updateSection('appearance', { theme: opt.id })}
                    >
                      <div
                        className={`appearance-preview ${opt.id}`}
                        style={{ height: 54, borderRadius: 6, marginBottom: 8 }}
                      />
                      <div className="row-between">
                        <span style={{ fontSize: 13, fontWeight: 600 }}>{translateErpLabel(opt.label, i18n.language)}</span>
                        <span className="appearance-radio" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="form-label" style={{ marginBottom: 8 }}>{t('mySettings.layout')}</div>
                <div className="grid-2">
                  {[
                    { id: 'compact', label: 'Compact' },
                    { id: 'full', label: 'Full Width' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`appearance-card ${prefs.appearance.layout === opt.id ? 'active' : ''}`}
                      onClick={() => updateSection('appearance', { layout: opt.id })}
                    >
                      <div className="row-between">
                        <span style={{ fontSize: 13, fontWeight: 600 }}>{translateErpLabel(opt.label, i18n.language)}</span>
                        <span className="appearance-radio" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="form-label" style={{ marginBottom: 8 }}>{t('mySettings.dock')}</div>
                <div className="grid-2">
                  {[
                    { id: 'pinned', label: 'Pinned' },
                    { id: 'floating', label: 'Floating' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`appearance-card ${prefs.appearance.dock === opt.id ? 'active' : ''}`}
                      onClick={() => updateSection('appearance', { dock: opt.id })}
                    >
                      <div className="row-between">
                        <span style={{ fontSize: 13, fontWeight: 600 }}>{translateErpLabel(opt.label, i18n.language)}</span>
                        <span className="appearance-radio" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'preferences' && (
            <div>
              <h2 style={{ margin: '0 0 4px', fontSize: 17 }}>{translateErpLabel('Preferences', i18n.language)}</h2>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 12 }}>
                {t('mySettings.preferencesDesc')}
              </div>
              <ToggleRow
                title={t('mySettings.allowNotifications')}
                desc={t('mySettings.allowNotificationsDesc')}
                checked={prefs.preferences.allowNotifications}
                onChange={(v) => updateSection('preferences', { allowNotifications: v })}
              />
              <ToggleRow
                title={t('mySettings.showSearchBar')}
                desc={t('mySettings.showSearchBarDesc')}
                checked={prefs.preferences.showSearchBar}
                onChange={(v) => updateSection('preferences', { showSearchBar: v })}
              />
              <ToggleRow
                title={t('mySettings.showMySpace')}
                desc={t('mySettings.showMySpaceDesc')}
                checked={prefs.preferences.showMySpace}
                onChange={(v) => updateSection('preferences', { showMySpace: v })}
              />
              <ToggleRow
                title={t('mySettings.muteSounds')}
                desc={t('mySettings.muteSoundsDesc')}
                checked={prefs.preferences.muteSounds}
                onChange={(v) => updateSection('preferences', { muteSounds: v })}
              />

              <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--border-color)' }}>
                <strong style={{ fontSize: 14 }}>{t('mySettings.locale')}</strong>
                <div className="grid-2" style={{ marginTop: 10 }}>
                  <div className="form-group">
                    <label className="form-label">{t('settings.language')}</label>
                    <select
                      className="form-select"
                      value={i18n.language}
                      onChange={(e) => {
                        i18n.changeLanguage(e.target.value);
                        localStorage.setItem('akuren_pwa_lang', e.target.value);
                      }}
                    >
                      <option value="en">English</option>
                      <option value="gu">ગુજરાતી (Gujarati)</option>
                      <option value="hi">हिन्दी (Hindi)</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">{t('mySettings.timezone')}</label>
                    <select
                      className="form-select"
                      value={prefs.preferences.timezone}
                      onChange={(e) => updateSection('preferences', { timezone: e.target.value })}
                    >
                      <option value="Asia/Kolkata">Asia/Kolkata</option>
                      <option value="UTC">UTC</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'lists' && (
            <div>
              <h2 style={{ margin: '0 0 4px', fontSize: 17 }}>{translateErpLabel('Lists', i18n.language)}</h2>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 12 }}>
                {t('mySettings.listsDesc')}
              </div>
              <ToggleRow
                title={t('mySettings.allowBulkActions')}
                desc={t('mySettings.allowBulkActionsDesc')}
                checked={prefs.lists.allowBulkActions}
                onChange={(v) => updateSection('lists', { allowBulkActions: v })}
              />
              <ToggleRow
                title={t('mySettings.showViewSwitcher')}
                desc={t('mySettings.showViewSwitcherDesc')}
                checked={prefs.lists.showViewSwitcher}
                onChange={(v) => updateSection('lists', { showViewSwitcher: v })}
              />
            </div>
          )}

          {activeTab === 'forms' && (
            <div>
              <h2 style={{ margin: '0 0 4px', fontSize: 17 }}>{translateErpLabel('Forms', i18n.language)}</h2>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 12 }}>
                {t('mySettings.formsDesc')}
              </div>
              <ToggleRow
                title={t('mySettings.showSidebar')}
                desc={t('mySettings.showSidebarDesc')}
                checked={prefs.forms.showSidebar}
                onChange={(v) => updateSection('forms', { showSidebar: v })}
              />
              <ToggleRow
                title={t('mySettings.showTimeline')}
                desc={t('mySettings.showTimelineDesc')}
                checked={prefs.forms.showTimeline}
                onChange={(v) => updateSection('forms', { showTimeline: v })}
              />
              <ToggleRow
                title={t('mySettings.showDashboard')}
                desc={t('mySettings.showDashboardDesc')}
                checked={prefs.forms.showDashboard}
                onChange={(v) => updateSection('forms', { showDashboard: v })}
              />
              <ToggleRow
                title={t('mySettings.showAbsoluteDatetime')}
                desc={t('mySettings.showAbsoluteDatetimeDesc')}
                checked={prefs.forms.showAbsoluteDatetime}
                onChange={(v) => updateSection('forms', { showAbsoluteDatetime: v })}
              />
              <ToggleRow
                title={t('mySettings.showNavigationButtons')}
                desc={t('mySettings.showNavigationButtonsDesc')}
                checked={prefs.forms.showNavigationButtons}
                onChange={(v) => updateSection('forms', { showNavigationButtons: v })}
              />
            </div>
          )}

          {activeTab === 'reports' && (
            <div>
              <h2 style={{ margin: '0 0 4px', fontSize: 17 }}>{translateErpLabel('Reports', i18n.language)}</h2>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 12 }}>
                {t('mySettings.reportsDesc')}
              </div>
              <ToggleRow
                title={t('mySettings.splitView')}
                desc={t('mySettings.splitViewDesc')}
                checked={prefs.reports.splitView}
                onChange={(v) => updateSection('reports', { splitView: v })}
              />
            </div>
          )}

          {activeTab === 'session' && (
            <div>
              <h2 style={{ margin: '0 0 4px', fontSize: 17 }}>{translateErpLabel('Session Defaults', i18n.language)}</h2>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 14 }}>
                {t('mySettings.sessionDesc')}
              </div>
              <div className="form-group">
                <label className="form-label">{t('mySettings.defaultCompany')}</label>
                <input
                  type="text"
                  className="form-input"
                  value={prefs.sessionDefaults.company || company?.name || ''}
                  onChange={(e) => updateSection('sessionDefaults', { company: e.target.value })}
                  placeholder="Akuren MHE India"
                />
              </div>
              <div className="form-group">
                <label className="form-label">{t('mySettings.defaultWarehouse')}</label>
                <select
                  className="form-select"
                  value={prefs.sessionDefaults.warehouse}
                  onChange={(e) => updateSection('sessionDefaults', { warehouse: e.target.value })}
                >
                  <option value="">{t('mySettings.none')}</option>
                  {warehouses.map((w) => (
                    <option key={w.name} value={w.name}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {activeTab === 'shortcuts' && (
            <div className="stack-sm">
              <h2 style={{ margin: '0 0 8px', fontSize: 17 }}>{translateErpLabel('Keyboard Shortcuts', i18n.language)}</h2>
              {[
                ['Ctrl + K', t('mySettings.shortcutSearch')],
                ['Esc', t('mySettings.shortcutClose')],
                ['Alt + S', t('mySettings.shortcutScan')],
              ].map(([key, label]) => (
                <div key={key} className="row-between child-row-card">
                  <span style={{ fontSize: 13 }}>{label}</span>
                  <kbd className="badge badge-neutral">{key}</kbd>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
