import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, CornerDownLeft, Search, X } from 'lucide-react';
import { ALL_DOCTYPES_INDEX } from '../config/erpModules';
import { fetchItems } from '../api/items';
import { fetchWorkspaces, runGlobalSearch, slugifyDesk } from '../api/workspace';
import { listAvailableReports } from '../api/reports';
import { translateErpLabel } from '../utils/erpLabels';
import { useAuth } from '../hooks/useAuth';
import {
  canAccessReport,
  canCreateDocType,
  canReadDocType,
  isModulePermitted,
} from '../api/permissions';

const RECENT_KEY = 'akuren_awesomebar_recent_v1';
const MAX_RECENTS = 6;

const DEFAULT_SUGGESTIONS = [
  { id: 'ws:selling', primary: 'Selling', kind: 'workspace', route: '/desk/selling', moduleId: 'selling' },
  { id: 'rpt:Gross Profit', primary: 'Gross Profit', kind: 'report', route: '/desk/query-report/Gross%20Profit', moduleId: 'selling', reportName: 'Gross Profit' },
  { id: 'rpt:Sales Register', primary: 'Sales Register', kind: 'report', route: '/desk/query-report/Sales%20Register', moduleId: 'selling', reportName: 'Sales Register' },
  { id: 'dt:Item', primary: 'Item', kind: 'list', route: '/parts', moduleId: 'stock', doctype: 'Item' },
  { id: 'ws:home', primary: 'Home', kind: 'workspace', route: '/desk/home', moduleId: 'setup' },
  { id: 'dt:User', primary: 'User', kind: 'list', route: '/doctype/User', moduleId: 'users', doctype: 'User' },
  { id: 'ws:stock', primary: 'Stock', kind: 'workspace', route: '/desk/stock', moduleId: 'stock' },
];

function classifyEntry(entry) {
  const route = entry.route || '';
  if (route.startsWith('/desk/query-report/') || route === '/reports') return 'report';
  if (entry.doctype || route.startsWith('/doctype/') || route === '/parts' || route === '/warehouses') {
    return 'list';
  }
  if (route.startsWith('/settings/') || route === '/more') return 'settings';
  return 'page';
}

function docRouteForRecord(doctype, name) {
  if (!doctype || !name) return '/';
  if (doctype === 'Item') return `/parts/${encodeURIComponent(name)}`;
  if (doctype === 'Workspace') return `/desk/${slugifyDesk(name)}`;
  if (doctype === 'Report') return `/desk/query-report/${encodeURIComponent(name)}`;
  if (doctype === 'User') return `/doctype/User/${encodeURIComponent(name)}`;
  return `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(name)}`;
}

function loadRecents() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveRecent(item) {
  if (!item?.route || !item?.primary) return;
  try {
    const existing = loadRecents().filter((x) => x.route !== item.route);
    const next = [
      {
        id: item.id,
        primary: item.primary,
        kind: item.kind || 'page',
        customSuffix: item.customSuffix || '',
        route: item.route,
        moduleId: item.moduleId || '',
        doctype: item.doctype || '',
        reportName: item.reportName || '',
      },
      ...existing,
    ].slice(0, MAX_RECENTS);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
}

export default function GlobalSearchModal({ isOpen, onClose, initialGlobalMode = false }) {
  const { t, i18n } = useTranslation();
  const { permissions } = useAuth();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [globalMode, setGlobalMode] = useState(Boolean(initialGlobalMode));
  const [itemHits, setItemHits] = useState([]);
  const [reportHits, setReportHits] = useState([]);
  const [globalHits, setGlobalHits] = useState([]);
  const [workspaces, setWorkspaces] = useState([]);
  const [searching, setSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef(null);
  const rowRefs = useRef([]);

  useEffect(() => {
    if (isOpen) {
      setGlobalMode(Boolean(initialGlobalMode));
      setActiveIndex(0);
      fetchWorkspaces().then(setWorkspaces).catch(() => {});
      requestAnimationFrame(() => inputRef.current?.focus());
    } else {
      setQuery('');
      setGlobalMode(false);
      setItemHits([]);
      setReportHits([]);
      setGlobalHits([]);
      setActiveIndex(0);
    }
  }, [isOpen, initialGlobalMode]);

  useEffect(() => {
    if (!isOpen) return;
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [isOpen, globalMode]);

  const isItemPermitted = useCallback(
    (entry) => {
      if (!entry) return false;
      if (entry.moduleId && entry.moduleId !== 'home' && !isModulePermitted(entry.moduleId, permissions)) {
        return false;
      }
      if (entry.doctype && !canReadDocType(permissions, entry.doctype)) {
        return false;
      }
      if (entry.reportName && !canAccessReport(permissions, entry.reportName)) {
        return false;
      }
      if (
        entry.route?.startsWith('/desk/query-report/') &&
        !canAccessReport(permissions, decodeURIComponent(entry.route.replace('/desk/query-report/', '')))
      ) {
        return false;
      }
      return true;
    },
    [permissions]
  );

  // Build deduplicated Awesomebar index (Workspaces, Lists, Reports, Settings, Pages, New commands)
  const commandCatalog = useMemo(() => {
    const wsEntries = (workspaces || []).map((ws) => {
      const wsName = ws.title || ws.name || '';
      const modId = slugifyDesk(wsName).replace(/-/g, '');
      const route = ws.fallbackRoute || `/desk/${ws.slug || slugifyDesk(wsName)}`;
      return {
        id: `ws:${ws.name || wsName}`,
        primary: wsName,
        kind: 'workspace',
        route,
        moduleId: ws.module ? slugifyDesk(ws.module) : modId,
      };
    });

    const seenRoutes = new Set(wsEntries.map((w) => w.route));
    const staticEntries = [];
    const newEntries = [];
    const seenNewDocTypes = new Set();

    ALL_DOCTYPES_INDEX.forEach((entry) => {
      // Skip duplicate "Home" workspace sub-links (workspaces already include them)
      if (entry.label === 'Home' && entry.route?.startsWith('/desk/')) return;
      if (!isItemPermitted(entry)) return;
      if (!seenRoutes.has(entry.route)) {
        seenRoutes.add(entry.route);
        const reportName = entry.route?.startsWith('/desk/query-report/')
          ? decodeURIComponent(entry.route.replace('/desk/query-report/', ''))
          : '';
        staticEntries.push({
          id: `${classifyEntry(entry)}:${entry.route}`,
          primary: entry.label,
          kind: classifyEntry(entry),
          route: entry.route,
          moduleId: entry.moduleId,
          doctype: entry.doctype || '',
          reportName,
        });
      }

      if (entry.doctype && !seenNewDocTypes.has(entry.doctype) && canCreateDocType(permissions, entry.doctype)) {
        seenNewDocTypes.add(entry.doctype);
        const newRoute =
          entry.doctype === 'Item'
            ? '/parts/new'
            : `/doctype/${encodeURIComponent(entry.doctype)}/new`;
        newEntries.push({
          id: `new:${entry.doctype}`,
          primary: `New ${entry.doctype}`,
          kind: 'new',
          route: newRoute,
          moduleId: entry.moduleId,
          doctype: entry.doctype,
        });
      }
    });

    const permittedWs = wsEntries.filter((w) => {
      if (!permissions?.loaded || permissions.isAdmin) return true;
      if (w.primary === 'Home') return true;
      return isModulePermitted(w.moduleId, permissions);
    });

    return {
      all: [...permittedWs, ...staticEntries],
      newEntries,
    };
  }, [workspaces, permissions, isItemPermitted]);

  useEffect(() => {
    if (!isOpen) return;
    const q = query.trim();
    if (q.length < 2) {
      setItemHits([]);
      setReportHits([]);
      setGlobalHits([]);
      setSearching(false);
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        if (globalMode) {
          const [gHits, items] = await Promise.all([
            runGlobalSearch(q, 15),
            canReadDocType(permissions, 'Item')
              ? fetchItems({ search: q, limit: 8 }).catch(() => [])
              : Promise.resolve([]),
          ]);
          if (active) {
            setGlobalHits(gHits);
            setItemHits(items);
            setReportHits([]);
          }
        } else {
          const [items, reports] = await Promise.all([
            canReadDocType(permissions, 'Item')
              ? fetchItems({ search: q, limit: 5 }).catch(() => [])
              : Promise.resolve([]),
            listAvailableReports(q, 6)
              .then((rpts) => rpts.filter((r) => canAccessReport(permissions, r.name)))
              .catch(() => []),
          ]);
          if (active) {
            setItemHits(items);
            setReportHits(reports);
            setGlobalHits([]);
          }
        }
      } finally {
        if (active) setSearching(false);
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, query, globalMode, permissions]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    if (globalMode) {
      if (q.length < 2) {
        return DEFAULT_SUGGESTIONS.filter(isItemPermitted);
      }
      const list = [];
      const seen = new Set();

      globalHits.forEach((hit) => {
        const dt = hit.doctype || '';
        const name = hit.name || '';
        const key = `${dt}:${name}`;
        if (!dt || !name || seen.has(key)) return;
        if (!canReadDocType(permissions, dt)) return;
        seen.add(key);
        list.push({
          id: `g:${key}`,
          primary: hit.title || name,
          kind: 'custom',
          customSuffix: translateErpLabel(dt, i18n.language),
          route: docRouteForRecord(dt, name),
          doctype: dt,
        });
      });

      itemHits.forEach((it) => {
        const key = `Item:${it.item_code}`;
        if (seen.has(key)) return;
        seen.add(key);
        list.push({
          id: `item:${it.item_code}`,
          primary: it.item_name || it.item_code,
          kind: 'custom',
          customSuffix: `${translateErpLabel('Item', i18n.language)} · ${it.item_code}`,
          route: `/parts/${encodeURIComponent(it.item_code)}`,
          doctype: 'Item',
        });
      });

      return list.slice(0, 20);
    }

    if (!q) {
      const recents = loadRecents().filter(isItemPermitted);
      const defaults = DEFAULT_SUGGESTIONS.filter(isItemPermitted);
      const merged = [...recents];
      const seenRoutes = new Set(merged.map((x) => x.route));
      defaults.forEach((d) => {
        if (!seenRoutes.has(d.route)) {
          seenRoutes.add(d.route);
          merged.push(d);
        }
      });
      if (merged.length < 7) {
        commandCatalog.all.forEach((c) => {
          if (merged.length < 7 && !seenRoutes.has(c.route)) {
            seenRoutes.add(c.route);
            merged.push(c);
          }
        });
      }
      return merged.slice(0, 8);
    }

    const out = [];
    const seenRoutes = new Set();
    const pushItem = (entry) => {
      if (!entry?.route || seenRoutes.has(entry.route)) return;
      seenRoutes.add(entry.route);
      out.push(entry);
    };

    const suffixWord = (kind) => t(`awesomebar.${kind}`, { defaultValue: '' });

    commandCatalog.all.forEach((entry) => {
      const enTitle = entry.primary.toLowerCase();
      const locTitle = String(translateErpLabel(entry.primary, i18n.language)).toLowerCase();
      const dt = (entry.doctype || '').toLowerCase();
      const suf = suffixWord(entry.kind).toLowerCase();
      if (
        enTitle.includes(q) ||
        locTitle.includes(q) ||
        dt.includes(q) ||
        `${enTitle} ${entry.kind}`.includes(q) ||
        `${locTitle} ${suf}`.includes(q)
      ) {
        pushItem(entry);
      }
    });

    if (q.startsWith('new ') || q.length >= 2) {
      commandCatalog.newEntries.forEach((entry) => {
        const enTitle = entry.primary.toLowerCase();
        const locTitle = String(translateErpLabel(entry.primary, i18n.language)).toLowerCase();
        const dt = (entry.doctype || '').toLowerCase();
        if (enTitle.includes(q) || locTitle.includes(q) || (q.startsWith('new') && dt.includes(q.replace(/^new\s*/, '')))) {
          pushItem(entry);
        }
      });
    }

    reportHits.forEach((rp) => {
      const name = rp.report_name || rp.name;
      pushItem({
        id: `srpt:${name}`,
        primary: name,
        kind: 'report',
        route: `/desk/query-report/${encodeURIComponent(rp.name)}`,
        reportName: rp.name,
      });
    });

    itemHits.forEach((it) => {
      pushItem({
        id: `sitem:${it.item_code}`,
        primary: it.item_name || it.item_code,
        kind: 'custom',
        customSuffix: `${translateErpLabel('Item', i18n.language)} · ${it.item_code}`,
        route: `/parts/${encodeURIComponent(it.item_code)}`,
        doctype: 'Item',
      });
    });

    return out.slice(0, 18);
  }, [query, globalMode, globalHits, itemHits, reportHits, commandCatalog, isItemPermitted, permissions, i18n.language, t]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, globalMode]);

  useEffect(() => {
    if (activeIndex >= results.length && results.length > 0) {
      setActiveIndex(results.length - 1);
    }
  }, [results.length, activeIndex]);

  useEffect(() => {
    const el = rowRefs.current[activeIndex];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  const go = useCallback(
    (item) => {
      if (!item?.route) return;
      saveRecent(item);
      onClose();
      navigate(item.route);
    },
    [navigate, onClose]
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setGlobalMode((prev) => !prev);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (results.length > 0) {
          setActiveIndex((prev) => (prev + 1) % results.length);
        }
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (results.length > 0) {
          setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
        }
        return;
      }
      if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        go(results[activeIndex]);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, results, activeIndex, go, onClose]);

  if (!isOpen) return null;

  const getSuffixLabel = (item) => {
    if (item.kind === 'custom') return item.customSuffix || '';
    if (item.kind === 'workspace') return t('awesomebar.workspace');
    if (item.kind === 'report') return t('awesomebar.report');
    if (item.kind === 'list') return t('awesomebar.list');
    if (item.kind === 'settings') return t('awesomebar.settings');
    if (item.kind === 'page') return t('awesomebar.page');
    return '';
  };

  return (
    <div className="awesomebar-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="awesomebar-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="awesomebar-input-wrap">
          <Search size={17} strokeWidth={1.8} className="awesomebar-input-icon" />
          <input
            ref={inputRef}
            type="text"
            className="awesomebar-input"
            placeholder={globalMode ? t('awesomebar.globalPlaceholder') : t('awesomebar.placeholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
          {globalMode && (
            <span className="awesomebar-mode-pill">{t('awesomebar.globalBadge')}</span>
          )}
          {query && (
            <button
              type="button"
              className="awesomebar-clear-btn"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label={t('common.close')}
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="awesomebar-list" role="listbox">
          {searching && results.length === 0 ? (
            <div className="awesomebar-empty">{t('common.loading')}</div>
          ) : results.length === 0 ? (
            <div className="awesomebar-empty">{t('awesomebar.noResults')}</div>
          ) : (
            results.map((item, idx) => {
              const isActive = idx === activeIndex;
              const primaryText =
                item.kind === 'custom' ? item.primary : translateErpLabel(item.primary, i18n.language);
              const suffixText = getSuffixLabel(item);

              return (
                <button
                  key={`${item.id || item.route}-${idx}`}
                  ref={(el) => {
                    rowRefs.current[idx] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  className={`awesomebar-row ${isActive ? 'active' : ''}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => go(item)}
                >
                  <span className="awesomebar-row-main">
                    <span className="awesomebar-row-primary">{primaryText}</span>
                    {suffixText && <span className="awesomebar-row-type">{suffixText}</span>}
                  </span>
                  {isActive && (
                    <span className="awesomebar-enter-key" aria-hidden="true">
                      <CornerDownLeft size={13} strokeWidth={1.8} />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="awesomebar-footer">
          <span className="awesomebar-hint-group">
            <kbd className="awesomebar-kbd">
              <ArrowUp size={11} strokeWidth={2} />
            </kbd>
            <kbd className="awesomebar-kbd">
              <ArrowDown size={11} strokeWidth={2} />
            </kbd>
            <span>{t('awesomebar.toNavigate')}</span>
          </span>

          <span className="awesomebar-hint-group">
            <kbd className="awesomebar-kbd">
              <CornerDownLeft size={11} strokeWidth={2} />
            </kbd>
            <span>{t('awesomebar.toSelect')}</span>
          </span>

          <button type="button" className="awesomebar-hint-btn" onClick={onClose}>
            <kbd className="awesomebar-kbd">Ctrl+K</kbd>
            <span>{t('awesomebar.toClose')}</span>
          </button>

          <button
            type="button"
            className="awesomebar-hint-btn"
            onClick={() => setGlobalMode((prev) => !prev)}
          >
            <kbd className="awesomebar-kbd">Ctrl+G</kbd>
            <span>
              {globalMode ? t('awesomebar.backToCommands') : t('awesomebar.toOpenGlobalSearch')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
