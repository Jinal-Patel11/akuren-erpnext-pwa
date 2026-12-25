import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MoreHorizontal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import WorkspaceChart from '../components/WorkspaceChart';
import { NumberCardTile } from './WorkspacePage';
import { fetchDashboardView } from '../api/workspace';
import { ERP_MODULES } from '../config/erpModules';
import { translateErpLabel } from '../utils/erpLabels';
import { useLiveSync } from '../hooks/useLiveSync';

function resolveDashboardModuleId(dashboardName, apiModule) {
  const candidates = [apiModule, dashboardName].filter(Boolean).map((s) => String(s).trim().toLowerCase());
  for (const cand of candidates) {
    if (cand === 'accounts' || cand === 'accounting' || cand === 'payments') return 'accounts';
    const found = ERP_MODULES.find(
      (m) => m.id.toLowerCase() === cand || m.label.toLowerCase() === cand
    );
    if (found) return found.id;
  }
  return 'accounts';
}

export default function DashboardViewPage() {
  const { dashboardName = 'Accounts' } = useParams();
  const decodedName = decodeURIComponent(dashboardName || 'Accounts');
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [silentSignal, setSilentSignal] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchDashboardView(decodedName);
      setData(res);
    } catch (err) {
      setError(err?.message || t('desk.workspaceNotFound'));
    } finally {
      setLoading(false);
    }
  }, [decodedName, t]);

  useEffect(() => {
    setMenuOpen(false);
    loadDashboard();
  }, [loadDashboard]);

  useLiveSync({
    doctypes: ['Sales Invoice', 'Purchase Invoice', 'Payment Entry', 'Journal Entry', 'GL Entry', 'Dashboard'],
    onSync: () => setSilentSignal((s) => s + 1),
  });

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onPointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const activeModuleId = useMemo(
    () => resolveDashboardModuleId(decodedName, data?.module),
    [decodedName, data?.module]
  );

  const viewTitle = translateErpLabel(data?.title || decodedName, i18n.language);
  const cards = data?.cards || [];
  const charts = data?.charts || [];
  const otherDashboards = data?.otherDashboards || [];

  const handleRefreshAll = () => {
    setMenuOpen(false);
    setRefreshSignal((s) => s + 1);
  };

  return (
    <AppShell
      title={viewTitle}
      activeModule={activeModuleId}
      headerActions={
        <div ref={menuRef} className="ws-top-actions-wrap">
          <button
            type="button"
            className="icon-btn ws-top-more-btn"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={t('desk.chartOptions')}
            aria-expanded={menuOpen}
          >
            <MoreHorizontal size={16} />
          </button>

          {menuOpen && (
            <div className="popover-menu ws-top-more-popover" role="menu">
              <button
                type="button"
                className="popover-item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  navigate(`/doctype/Dashboard/${encodeURIComponent(data?.name || decodedName)}`);
                }}
              >
                <span>{t('workspace.edit')}</span>
              </button>
              <button
                type="button"
                className="popover-item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/doctype/Dashboard/new');
                }}
              >
                <span>{t('workspace.new')}</span>
              </button>
              <button
                type="button"
                className="popover-item"
                role="menuitem"
                onClick={handleRefreshAll}
              >
                <span>{t('desk.refreshAll')}</span>
              </button>
              {otherDashboards.map((name) => (
                <button
                  key={name}
                  type="button"
                  className="popover-item"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate(`/desk/dashboard-view/${encodeURIComponent(name)}`);
                  }}
                >
                  <span>{translateErpLabel(name, i18n.language)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      }
    >
      <div className="ws-page">
        {error && <div className="banner banner-danger">{error}</div>}

        {loading ? (
          <AkurenLoader size="md" label={viewTitle} />
        ) : (
          <>
            {cards.length > 0 && (
              <div className="ws-grid">
                {cards.map((cardName, idx) => (
                  <div
                    key={`${cardName}-${idx}`}
                    className={`ws-col-4 ws-col-number${
                      idx === cards.length - 1 && cards.length % 2 === 1 ? ' ws-col-odd-last' : ''
                    }`}
                  >
                    <NumberCardTile
                      cardName={cardName}
                      label={cardName}
                      refreshSignal={refreshSignal}
                      silentSignal={silentSignal}
                      navigate={navigate}
                      lang={i18n.language}
                      t={t}
                    />
                  </div>
                ))}
              </div>
            )}

            {charts.length > 0 && (
              <div className="ws-grid">
                {charts.map((ch, idx) => (
                  <div
                    key={`${ch.chart}-${idx}`}
                    className={ch.width === 'Half' ? 'ws-col-6' : 'ws-col-12'}
                  >
                    <WorkspaceChart
                      chartName={ch.chart}
                      label={ch.chart}
                      refreshSignal={refreshSignal}
                      silentSignal={silentSignal}
                      preferReportMenu
                      showReportSummary
                    />
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
