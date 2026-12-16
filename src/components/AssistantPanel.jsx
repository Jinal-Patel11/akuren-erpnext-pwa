import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  History,
  MoreHorizontal,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { fetchItems, fetchTotalItemCount } from '../api/items';
import { fetchLowStockItems } from '../api/stock';
import { listDocs } from '../api/doctype';
import { buildApiUrl } from '../api/client';
import { canEditUsers, getUserAbbr } from '../api/permissions';
import { translateErpLabel } from '../utils/erpLabels';

const PROVIDERS = [
  { id: 'claude', name: 'Claude', by: 'by Anthropic', mark: 'A\\', flowIds: ['anthropic', 'claude'] },
  { id: 'chatgpt', name: 'ChatGPT', by: 'by OpenAI', mark: '◎', flowIds: ['openai', 'chatgpt'] },
  { id: 'gemini', name: 'Gemini', by: 'by Google', mark: '✦', flowIds: ['gemini', 'google'] },
  { id: 'more', name: 'More providers', by: 'Other server providers', mark: '•••', flowIds: [] },
];

const AI_CONFIG_KEY = 'akuren_erp_ai_provider_v1';

function getGreeting(lang) {
  const hr = new Date().getHours();
  if (lang === 'gu') {
    if (hr < 12) return 'શુભ સવાર';
    if (hr < 17) return 'શુભ બપોર';
    return 'શુભ સાંજ';
  }
  if (lang === 'hi') {
    if (hr < 12) return 'सुप्रभात';
    if (hr < 17) return 'शुभ दोपहर';
    return 'शुभ संध्या';
  }
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function AssistantPanel({ isOpen, onClose }) {
  const { user, permissions } = useAuth();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const [selectedProvider, setSelectedProvider] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(AI_CONFIG_KEY) || 'null');
    } catch {
      return null;
    }
  });
  const [configuring, setConfiguring] = useState(null);
  const [socialLogins, setSocialLogins] = useState([]);
  const [flowProviders, setFlowProviders] = useState([]);
  const [loadingAuthStatus, setLoadingAuthStatus] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [running, setRunning] = useState(false);

  const displayName = user?.full_name || user?.name || 'Administrator';
  const userEmail = user?.email || user?.name || 'Administrator';
  const userAbbr = getUserAbbr(user, permissions);
  const canConfigureServer = canEditUsers(permissions);

  useEffect(() => {
    if (!isOpen) return;
    setLoadingAuthStatus(true);
    Promise.all([
      listDocs('Social Login Key', {
        fields: ['name', 'provider_name', 'enable_social_login'],
        filters: [['enable_social_login', '=', 1]],
        limit: 20,
      }).catch(() => []),
      listDocs('Flow Provider', {
        fields: ['name', 'enabled'],
        filters: [['enabled', '=', 1]],
        limit: 20,
      }).catch(() => []),
    ])
      .then(([socials, flows]) => {
        setSocialLogins(Array.isArray(socials) ? socials : []);
        setFlowProviders(Array.isArray(flows) ? flows : []);
      })
      .finally(() => setLoadingAuthStatus(false));
  }, [isOpen]);

  const connectVerifiedAccount = (providerObj, accountType, accountEmail) => {
    const cfg = {
      id: providerObj.id,
      name: providerObj.name,
      accountType,
      accountEmail,
      connectedAt: new Date().toISOString(),
    };
    localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(cfg));
    setSelectedProvider(cfg);
    setConfiguring(null);
  };

  const handleDisconnectProvider = () => {
    localStorage.removeItem(AI_CONFIG_KEY);
    setSelectedProvider(null);
    setConfiguring(null);
  };

  const handleHeaderBack = () => {
    if (configuring) {
      setConfiguring(null);
    } else if (messages.length > 0) {
      setMessages([]);
      setHistoryOpen(false);
    }
  };

  const runBuiltInErpAssistant = async (text) => {
    const q = text.trim();
    if (!q) return;
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setPrompt('');
    setRunning(true);

    try {
      const lower = q.toLowerCase();
      if (lower.includes('low stock') || lower.includes('stock')) {
        const bins = await fetchLowStockItems(8);
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text:
              bins.length === 0
                ? 'All items currently have stock above 5.'
                : `Found ${bins.length} low-stock bin(s): ${bins
                    .map((b) => `${b.item_code} (${b.actual_qty} @ ${b.warehouse})`)
                    .join(', ')}`,
            action: { label: 'Open Low Stock Report', route: '/reports?tab=low' },
          },
        ]);
      } else if (lower.includes('sales')) {
        const orders = await listDocs('Sales Order', { fields: ['name', 'customer', 'status'], limit: 5 });
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text:
              orders.length === 0
                ? 'No Sales Orders found yet.'
                : `Latest Sales Orders: ${orders.map((o) => `${o.name} (${o.customer})`).join(', ')}`,
            action: { label: 'Open Sales Orders', route: '/doctype/Sales%20Order' },
          },
        ]);
      } else if (lower.includes('work') || lower.includes('mfg') || lower.includes('bom')) {
        const wos = await listDocs('Work Order', { fields: ['name', 'production_item', 'status'], limit: 5 });
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text:
              wos.length === 0
                ? 'No Work Orders found yet.'
                : `Work Orders: ${wos.map((w) => `${w.name} (${w.production_item})`).join(', ')}`,
            action: { label: 'Open Work Orders', route: '/doctype/Work%20Order' },
          },
        ]);
      } else {
        const [count, items] = await Promise.all([
          fetchTotalItemCount(),
          fetchItems({ search: q, limit: 5 }),
        ]);
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text:
              items.length > 0
                ? `Matching items for "${q}": ${items.map((i) => `${i.item_name} (${i.item_code})`).join(', ')}`
                : `Active items: ${count ?? '—'}. Try asking "low stock", "sales orders", "work orders", or an item code.`,
            action:
              items[0]
                ? { label: `Open ${items[0].item_code}`, route: `/parts/${encodeURIComponent(items[0].item_code)}` }
                : { label: 'Browse Item', route: '/parts' },
          },
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: err?.message || 'Unable to query server right now.' },
      ]);
    } finally {
      setRunning(false);
    }
  };

  const matchingFlowProvider = configuring
    ? flowProviders.find((fp) =>
        (configuring.flowIds || []).some((fid) =>
          String(fp.name || '').toLowerCase().includes(fid)
        )
      )
    : null;

  return (
    <>
      <div
        className={`assistant-backdrop ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden={!isOpen}
      />
      <aside
        className={`assistant-panel ${isOpen ? 'open' : ''} ${expanded ? 'expanded' : ''}`}
        aria-label={t('assistant.title')}
        aria-hidden={!isOpen}
      >
        <div className="assistant-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flex: 1 }}>
            {(configuring || messages.length > 0) && (
              <button
                type="button"
                className="icon-btn"
                style={{ width: 30, height: 30, border: 'none', background: 'transparent', flexShrink: 0 }}
                onClick={handleHeaderBack}
                title={t('assistant.back')}
                aria-label={t('assistant.back')}
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              {configuring ? (
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-primary)' }}>
                  {t('assistant.connect')} {translateErpLabel(configuring.name, i18n.language)}
                </span>
              ) : selectedProvider ? (
                <>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {t('assistant.title')} · {translateErpLabel(selectedProvider.name, i18n.language)}
                  </span>
                  <button
                    type="button"
                    onClick={handleDisconnectProvider}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--akuren-maroon)',
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: '2px 4px',
                      flexShrink: 0,
                    }}
                  >
                    {t('assistant.switch')}
                  </button>
                </>
              ) : (
                ''
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 30, height: 30, border: 'none', background: 'transparent' }}
              onClick={() => setHistoryOpen((v) => !v)}
              title={t('assistant.history')}
            >
              <History size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 30, height: 30, border: 'none', background: 'transparent' }}
              onClick={() => setExpanded((v) => !v)}
              title={t('assistant.expand')}
            >
              <ExternalLink size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 30, height: 30, border: 'none', background: 'transparent' }}
              onClick={onClose}
              title={t('assistant.close')}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="assistant-body">
          {configuring ? (
            <div key={configuring.id} className="stack-md assistant-animate-in">
              <div>
                <strong style={{ fontSize: 15, display: 'block' }}>
                  {t('assistant.verifiedAccounts')}
                </strong>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  {t('assistant.verifiedDesc')}
                </div>
              </div>

              {/* Active Signed-in ERP User Account */}
              <div className="stack-sm">
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                  {t('assistant.signedInAccount')}
                </div>
                <button
                  type="button"
                  className="provider-row"
                  onClick={() =>
                    connectVerifiedAccount(configuring, 'Akuren ERP Session', userEmail)
                  }
                >
                  <span className="avatar-circle" style={{ width: 30, height: 30, fontSize: 12, flexShrink: 0 }}>
                    {userAbbr}
                  </span>
                  <span style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                    <strong style={{ display: 'block', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {displayName}
                    </strong>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {userEmail}
                    </span>
                  </span>
                  <span className="badge badge-success">{t('assistant.verified')}</span>
                </button>
              </div>

              {/* Real Server Social Login (Google / Microsoft / GitHub OAuth) */}
              <div className="stack-sm">
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                  {t('assistant.oauthTitle')}
                </div>
                {loadingAuthStatus ? (
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    {t('assistant.checkingOauth')}
                  </div>
                ) : socialLogins.length > 0 ? (
                  socialLogins.map((sl) => (
                    <a
                      key={sl.name}
                      href={buildApiUrl('/frappe-home')}
                      target="_blank"
                      rel="noreferrer"
                      className="provider-row"
                      style={{ textDecoration: 'none', color: 'inherit' }}
                    >
                      <span className="provider-mark">
                        <UserCheck size={15} />
                      </span>
                      <span style={{ flex: 1, textAlign: 'left', fontSize: 13 }}>
                        <strong>Continue with {sl.provider_name || sl.name}</strong>
                        <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {t('assistant.oauthConfiguredSub')}
                        </span>
                      </span>
                      <ExternalLink size={14} color="var(--text-muted)" />
                    </a>
                  ))
                ) : (
                  <div className="erp-card" style={{ padding: 12, background: 'var(--bg-subtle)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <ShieldCheck size={16} color="var(--text-muted)" />
                      <strong style={{ fontSize: 13 }}>{t('assistant.oauthNotConfigured')}</strong>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      {t('assistant.oauthNotConfiguredDesc')}
                    </div>
                    {canConfigureServer && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ marginTop: 8 }}
                        onClick={() => {
                          onClose();
                          navigate('/doctype/Social%20Login%20Key');
                        }}
                      >
                        <Settings size={14} />
                        <span>{t('assistant.setupSocialLogin')}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Real Frappe Flow Provider Status */}
              <div className="stack-sm">
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                  {t('assistant.serverAiProvider')} ({translateErpLabel(configuring.name, i18n.language)})
                </div>
                {matchingFlowProvider ? (
                  <button
                    type="button"
                    className="provider-row"
                    onClick={() =>
                      connectVerifiedAccount(configuring, 'Frappe Flow Server', matchingFlowProvider.name)
                    }
                  >
                    <span className="provider-mark">{configuring.mark}</span>
                    <span style={{ flex: 1, textAlign: 'left', fontSize: 13 }}>
                      <strong>{matchingFlowProvider.name}</strong>
                      <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {t('assistant.enabledOnServer')}
                      </span>
                    </span>
                    <CheckCircle2 size={16} color="var(--status-success-text)" />
                  </button>
                ) : (
                  <div className="erp-card" style={{ padding: 12, background: 'var(--bg-subtle)' }}>
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                      {translateErpLabel(configuring.name, i18n.language)} — {t('assistant.oauthNotConfigured')}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      {t('assistant.verifiedDesc')}
                    </div>
                    {canConfigureServer && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ marginTop: 8 }}
                        onClick={() => {
                          onClose();
                          navigate('/doctype/Flow%20Provider');
                        }}
                      >
                        <Settings size={14} />
                        <span>{t('assistant.openFlowProvider')}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div style={{ paddingTop: 28 }} className="assistant-animate-in">
              <div style={{ textAlign: 'center', marginBottom: 28 }}>
                <div className="assistant-bot-badge">
                  <Bot size={24} />
                </div>
                <h2 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 700 }}>
                  {getGreeting(i18n.language)}, {displayName}
                </h2>
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  {selectedProvider
                    ? `${t('assistant.verified')}: ${selectedProvider.accountType} (${selectedProvider.accountEmail})`
                    : t('desk.connectProvider')}
                </div>
              </div>

              {!selectedProvider && (
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
                    {t('desk.chooseProvider')}
                  </div>
                  <div className="stack-sm">
                    {PROVIDERS.map((p, idx) => (
                      <button
                        key={p.id}
                        type="button"
                        className="provider-row assistant-animate-in"
                        style={{ animationDelay: `${idx * 45}ms` }}
                        onClick={() => setConfiguring(p)}
                      >
                        <span className="provider-mark">
                          {p.id === 'more' ? <MoreHorizontal size={15} /> : p.mark}
                        </span>
                        <span style={{ flex: 1, textAlign: 'left', fontSize: 13.5 }}>
                          <strong>{translateErpLabel(p.name, i18n.language)}</strong>{' '}
                          {p.id !== 'more' && (
                            <span style={{ color: 'var(--text-muted)' }}>{p.by}</span>
                          )}
                        </span>
                        {p.id !== 'more' && (
                          <ChevronRight size={15} className="provider-arrow" color="var(--text-muted)" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ marginTop: 22 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8 }}>
                  {t('desk.quickErpQueries')}
                </div>
                <div className="stack-sm">
                  {[
                    { query: 'Show low stock items', labelKey: 'assistant.quickLowStock' },
                    { query: 'Latest sales orders', labelKey: 'assistant.quickSalesOrders' },
                    { query: 'Active work orders', labelKey: 'assistant.quickWorkOrders' },
                  ].map((q, idx) => (
                    <button
                      key={q.query}
                      type="button"
                      className="sidebar-link assistant-quick-btn assistant-animate-in"
                      style={{ animationDelay: `${(idx + 4) * 40}ms` }}
                      onClick={() => runBuiltInErpAssistant(q.query)}
                    >
                      <Sparkles size={14} color="var(--akuren-maroon)" />
                      <span>{t(q.labelKey)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="stack-sm">
              {historyOpen && (
                <div className="row-between" style={{ marginBottom: 6 }}>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {messages.length}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setMessages([]);
                      setHistoryOpen(false);
                    }}
                  >
                    {t('assistant.clearChat')}
                  </button>
                </div>
              )}
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className="erp-card assistant-msg-card"
                  style={{
                    background: m.role === 'user' ? 'var(--akuren-maroon-tint)' : 'var(--bg-subtle)',
                    padding: '10px 12px',
                    fontSize: 13,
                  }}
                >
                  <div>{m.text}</div>
                  {m.action && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ marginTop: 8, minHeight: 30 }}
                      onClick={() => navigate(m.action.route)}
                    >
                      {translateErpLabel(m.action.label, i18n.language)}
                    </button>
                  )}
                </div>
              ))}
              {running && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t('assistant.checking')}</div>}
            </div>
          )}
        </div>

        <form
          className="assistant-footer"
          onSubmit={(e) => {
            e.preventDefault();
            runBuiltInErpAssistant(prompt);
          }}
        >
          <input
            type="text"
            className="form-input"
            style={{ minHeight: 38, fontSize: 13 }}
            placeholder={t('desk.assistantPrompt')}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-sm" disabled={running}>
            <Send size={14} />
          </button>
        </form>
      </aside>
    </>
  );
}
