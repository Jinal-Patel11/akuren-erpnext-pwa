import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Search, X } from 'lucide-react';
import { ALL_DOCTYPES_INDEX } from '../config/erpModules';
import { fetchItems } from '../api/items';
import { fetchWorkspaces } from '../api/workspace';
import { listAvailableReports } from '../api/reports';
import { translateErpLabel } from '../utils/erpLabels';
import { useAuth } from '../hooks/useAuth';
import {
  canAccessReport,
  canReadDocType,
  isModulePermitted,
} from '../api/permissions';

export default function GlobalSearchModal({ isOpen, onClose }) {
  const { t, i18n } = useTranslation();
  const { permissions } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [itemHits, setItemHits] = useState([]);
  const [reportHits, setReportHits] = useState([]);
  const [workspaces, setWorkspaces] = useState([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchWorkspaces().then(setWorkspaces).catch(() => {});
    } else {
      setQuery('');
      setItemHits([]);
      setReportHits([]);
    }
  }, [isOpen]);

  const matchedRoutes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const staticItems = ALL_DOCTYPES_INDEX.filter(
      (entry, idx, arr) =>
        arr.findIndex((x) => x.route === entry.route) === idx &&
        isModulePermitted(entry.moduleId, permissions) &&
        (!entry.doctype || canReadDocType(permissions, entry.doctype)) &&
        (!entry.route?.startsWith('/desk/query-report/') ||
          canAccessReport(
            permissions,
            decodeURIComponent(entry.route.replace('/desk/query-report/', ''))
          ))
    );
    const wsItems = workspaces.map((ws) => ({
      label: `${ws.title || ws.name} (Workspace)`,
      route: ws.fallbackRoute || `/desk/${ws.slug}`,
      moduleLabel: 'Desk',
      doctype: ws.name,
    }));

    const combined = [...wsItems, ...staticItems];
    if (!q) return combined.slice(0, 16);
    return combined
      .filter(
        (entry) =>
          entry.label.toLowerCase().includes(q) ||
          (entry.doctype && entry.doctype.toLowerCase().includes(q)) ||
          entry.moduleLabel.toLowerCase().includes(q)
      )
      .slice(0, 18);
  }, [query, workspaces, permissions]);

  useEffect(() => {
    if (!isOpen) return;
    const q = query.trim();
    if (q.length < 2) {
      setItemHits([]);
      setReportHits([]);
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const [items, reports] = await Promise.all([
          canReadDocType(permissions, 'Item')
            ? fetchItems({ search: q, limit: 6 }).catch(() => [])
            : Promise.resolve([]),
          listAvailableReports(q, 6)
            .then((rpts) => rpts.filter((r) => canAccessReport(permissions, r.name)))
            .catch(() => []),
        ]);
        if (active) {
          setItemHits(items);
          setReportHits(reports);
        }
      } finally {
        if (active) setSearching(false);
      }
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, query, permissions]);

  if (!isOpen) return null;

  const go = (route) => {
    onClose();
    navigate(route);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="section-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Search size={18} color="var(--akuren-maroon)" />
            <strong>{t('desk.awesomebarTitle')}</strong>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: 34, padding: 0 }}
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <input
          type="text"
          className="form-input"
          placeholder={t('desk.awesomebarHint')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
          style={{ marginBottom: 14 }}
        />

        {itemHits.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div className="sidebar-group-title" style={{ paddingLeft: 0 }}>
              {translateErpLabel('Item', i18n.language)}
            </div>
            <div className="stack-sm">
              {itemHits.map((it) => (
                <button
                  key={it.item_code}
                  type="button"
                  className="sidebar-link"
                  style={{ border: '1px solid var(--border-color)' }}
                  onClick={() => go(`/parts/${encodeURIComponent(it.item_code)}`)}
                >
                  <span style={{ flex: 1 }}>
                    <strong>{it.item_name}</strong>{' '}
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      ({it.item_code})
                    </span>
                  </span>
                  <ArrowRight size={15} />
                </button>
              ))}
            </div>
          </div>
        )}

        {reportHits.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div className="sidebar-group-title" style={{ paddingLeft: 0 }}>
              {translateErpLabel('Reports', i18n.language)}
            </div>
            <div className="stack-sm">
              {reportHits.map((rp) => (
                <button
                  key={rp.name}
                  type="button"
                  className="sidebar-link"
                  style={{ border: '1px solid var(--border-color)' }}
                  onClick={() => go(`/desk/query-report/${encodeURIComponent(rp.name)}`)}
                >
                  <span style={{ flex: 1 }}>
                    <strong>{translateErpLabel(rp.report_name || rp.name, i18n.language)}</strong>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)', marginLeft: 8 }}>
                      {translateErpLabel(rp.module, i18n.language)}
                    </span>
                  </span>
                  <ArrowRight size={15} />
                </button>
              ))}
            </div>
          </div>
        )}

        {searching && (
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
            {t('common.loading')}
          </div>
        )}

        <div>
          <div className="sidebar-group-title" style={{ paddingLeft: 0 }}>
            {t('desk.workspacesLabel')}
          </div>
          <div className="stack-sm">
            {matchedRoutes.map((entry, idx) => (
              <button
                key={`${entry.route}-${idx}`}
                type="button"
                className="sidebar-link"
                style={{ border: '1px solid var(--border-color)' }}
                onClick={() => go(entry.route)}
              >
                <span style={{ flex: 1 }}>
                  <strong>{translateErpLabel(entry.label, i18n.language)}</strong>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)', marginLeft: 8 }}>
                    {translateErpLabel(entry.moduleLabel, i18n.language)}
                  </span>
                </span>
                <ArrowRight size={15} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
