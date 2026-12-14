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
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { fetchItems, fetchTotalItemCount } from '../api/items';
import { fetchLowStockItems } from '../api/stock';
import { listDocs } from '../api/doctype';

const PROVIDERS = [
  { id: 'claude', name: 'Claude', by: 'by Anthropic', mark: 'A\\' },
  { id: 'chatgpt', name: 'ChatGPT', by: 'by OpenAI', mark: '◎' },
  { id: 'gemini', name: 'Gemini', by: 'by Google', mark: '✦' },
  { id: 'more', name: 'More providers', by: 'Connect Google or other account', mark: '•••' },
];

const ACCOUNT_OPTIONS = [
  {
    id: 'google',
    label: 'Google Account',
    sub: 'Connect using your Google sign-in',
    mark: 'G',
  },
  {
    id: 'microsoft',
    label: 'Microsoft Account',
    sub: 'Connect using your Microsoft / Outlook account',
    mark: 'M',
  },
  {
    id: 'github',
    label: 'GitHub Account',
    sub: 'Connect using your GitHub developer account',
    mark: 'GH',
  },
  {
    id: 'erp',
    label: 'Current ERP Account',
    sub: 'Use your signed-in Akuren ERP account',
    mark: 'ERP',
  },
];

const AI_CONFIG_KEY = 'akuren_erp_ai_provider_v1';

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function AssistantPanel({ isOpen, onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [selectedProvider, setSelectedProvider] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(AI_CONFIG_KEY) || 'null');
    } catch {
      return null;
    }
  });
  const [configuring, setConfiguring] = useState(null);
  const [accountType, setAccountType] = useState('google');
  const [accountEmail, setAccountEmail] = useState('');
  const [customProviderName, setCustomProviderName] = useState('');
  const [socialLogins, setSocialLogins] = useState([]);
  const [expanded, setExpanded] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [running, setRunning] = useState(false);

  const displayName = user?.full_name || user?.name || 'Administrator';
  const defaultErpEmail = user?.email || (user?.name && user.name.includes('@') ? user.name : '');

  useEffect(() => {
    if (!isOpen) return;
    listDocs('Social Login Key', {
      fields: ['name', 'provider_name', 'enable_social_login'],
      filters: [['enable_social_login', '=', 1]],
      limit: 10,
    })
      .then((rows) => setSocialLogins(Array.isArray(rows) ? rows : []))
      .catch(() => setSocialLogins([]));
  }, [isOpen]);

  const openProviderConfig = (prov) => {
    setConfiguring(prov);
    setAccountType('google');
    setAccountEmail(defaultErpEmail || '');
    setCustomProviderName('');
  };

  const connectWithAccount = (chosenType = accountType, explicitEmail = accountEmail) => {
    if (!configuring) return;
    const matchedOpt = ACCOUNT_OPTIONS.find((a) => a.id === chosenType);
    const providerLabel =
      configuring.id === 'more'
        ? customProviderName.trim() || matchedOpt?.label || 'Account'
        : configuring.name;
    const emailLabel =
      String(explicitEmail || '').trim() ||
      (chosenType === 'erp' ? user?.email || user?.name || 'Administrator' : '');

    const cfg = {
      id: configuring.id,
      name: providerLabel,
      accountType: matchedOpt?.label || 'Account',
      accountEmail: emailLabel,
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

  return (
    <>
      <div
        className={`assistant-backdrop ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden={!isOpen}
      />
      <aside
        className={`assistant-panel ${isOpen ? 'open' : ''} ${expanded ? 'expanded' : ''}`}
        aria-label="AI Assistant"
        aria-hidden={!isOpen}
      >
        <div className="assistant-header">
          <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            {selectedProvider ? (
              <>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  Assistant · {selectedProvider.name}
                  {selectedProvider.accountEmail ? ` (${selectedProvider.accountEmail})` : ''}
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
                  Switch
                </button>
              </>
            ) : (
              ''
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 30, height: 30, border: 'none', background: 'transparent' }}
              onClick={() => setHistoryOpen((v) => !v)}
              title="History"
            >
              <History size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 30, height: 30, border: 'none', background: 'transparent' }}
              onClick={() => setExpanded((v) => !v)}
              title="Expand"
            >
              <ExternalLink size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 30, height: 30, border: 'none', background: 'transparent' }}
              onClick={onClose}
              title="Close"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="assistant-body">
          {configuring ? (
            <div key={configuring.id} className="stack-sm assistant-animate-in">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 30, height: 30 }}
                  onClick={() => setConfiguring(null)}
                  aria-label="Back"
                >
                  <ArrowLeft size={15} />
                </button>
                <div>
                  <strong style={{ fontSize: 15, display: 'block' }}>Connect {configuring.name}</strong>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Connect via Google or another account (no API key needed)
                  </div>
                </div>
              </div>

              {configuring.id === 'more' && (
                <div>
                  <label className="form-label">Provider / Service Name (Optional)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g., Perplexity, Copilot, Custom..."
                    value={customProviderName}
                    onChange={(e) => setCustomProviderName(e.target.value)}
                  />
                </div>
              )}

              <div className="stack-sm" style={{ marginTop: 4 }}>
                {ACCOUNT_OPTIONS.map((opt) => {
                  const activeOpt = accountType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className="provider-row"
                      style={{
                        borderColor: activeOpt ? 'var(--akuren-maroon)' : undefined,
                        background: activeOpt ? 'var(--akuren-maroon-tint)' : undefined,
                      }}
                      onClick={() => setAccountType(opt.id)}
                    >
                      <span className="provider-mark">{opt.mark}</span>
                      <span style={{ flex: 1, textAlign: 'left', fontSize: 13 }}>
                        <strong style={{ display: 'block' }}>{opt.label}</strong>
                        <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{opt.sub}</span>
                      </span>
                      {activeOpt ? (
                        <CheckCircle2 size={16} color="var(--akuren-maroon)" />
                      ) : (
                        <ChevronRight size={15} className="provider-arrow" color="var(--text-muted)" />
                      )}
                    </button>
                  );
                })}
              </div>

              {socialLogins.length > 0 && (
                <div className="stack-sm" style={{ marginTop: 4 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Server OAuth Providers
                  </div>
                  {socialLogins.map((sl) => (
                    <a
                      key={sl.name}
                      href={`/api/method/frappe.integrations.oauth2_logins.login_via_${String(
                        sl.provider_name || sl.name
                      ).toLowerCase()}`}
                      target="_blank"
                      rel="noreferrer"
                      className="provider-row"
                      style={{ textDecoration: 'none', color: 'inherit' }}
                    >
                      <span className="provider-mark">
                        <UserCheck size={15} />
                      </span>
                      <span style={{ flex: 1, textAlign: 'left', fontSize: 13 }}>
                        <strong>Sign in with {sl.provider_name || sl.name}</strong>
                      </span>
                      <ExternalLink size={14} color="var(--text-muted)" />
                    </a>
                  ))}
                </div>
              )}

              <div>
                <label className="form-label">
                  {accountType === 'erp' ? 'ERP Account' : 'Account Email / ID (Optional)'}
                </label>
                <input
                  type="email"
                  className="form-input"
                  placeholder={
                    accountType === 'google'
                      ? 'yourname@gmail.com'
                      : accountType === 'erp'
                      ? user?.email || user?.name || 'Administrator'
                      : 'name@example.com'
                  }
                  value={accountEmail}
                  onChange={(e) => setAccountEmail(e.target.value)}
                />
              </div>

              <div className="grid-2" style={{ marginTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setConfiguring(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => connectWithAccount(accountType, accountEmail)}
                >
                  Connect Account
                </button>
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div style={{ paddingTop: 28 }} className="assistant-animate-in">
              <div style={{ textAlign: 'center', marginBottom: 28 }}>
                <div className="assistant-bot-badge">
                  <Bot size={24} />
                </div>
                <h2 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 700 }}>
                  {getGreeting()}, {displayName}
                </h2>
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  {selectedProvider
                    ? `Connected via ${selectedProvider.accountType || 'Account'} (${selectedProvider.name}). Ask about items, stock, or orders.`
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
                        onClick={() => openProviderConfig(p)}
                      >
                        <span className="provider-mark">
                          {p.id === 'more' ? <MoreHorizontal size={15} /> : p.mark}
                        </span>
                        <span style={{ flex: 1, textAlign: 'left', fontSize: 13.5 }}>
                          <strong>{p.name}</strong>{' '}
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
                  {['Show low stock items', 'Latest sales orders', 'Active work orders'].map((q, idx) => (
                    <button
                      key={q}
                      type="button"
                      className="sidebar-link assistant-quick-btn assistant-animate-in"
                      style={{ animationDelay: `${(idx + 4) * 40}ms` }}
                      onClick={() => runBuiltInErpAssistant(q)}
                    >
                      <Sparkles size={14} color="var(--akuren-maroon)" />
                      <span>{q}</span>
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
                    {messages.length} messages
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setMessages([]);
                      setHistoryOpen(false);
                    }}
                  >
                    Clear Chat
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
                      {m.action.label}
                    </button>
                  )}
                </div>
              ))}
              {running && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Checking...</div>}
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
