import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Filter,
  Plus,
  RefreshCw,
  Settings,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import WorkspaceChart from '../components/WorkspaceChart';
import {
  ManageWorkspacesModal,
  NewWorkspaceModal,
  WorkspaceActionsMenu,
} from '../components/WorkspaceMenuModals';
import {
  deskRouteForLink,
  fetchNumberCardWidgetData,
  fetchWorkspacePage,
  resetWorkspaceCustomization,
  saveWorkspaceLayout,
  slugifyDesk,
} from '../api/workspace';
import { listDocs } from '../api/doctype';
import { isSandboxMode } from '../api/sandboxStore';
import { ERP_MODULES } from '../config/erpModules';
import { translateErpLabel } from '../utils/erpLabels';
import { useAuth } from '../hooks/useAuth';
import { useLiveSync } from '../hooks/useLiveSync';

const STATS_CAPTION = {
  Daily: 'desk.sinceYesterday',
  Weekly: 'desk.sinceLastWeek',
  Monthly: 'desk.sinceLastMonth',
  Yearly: 'desk.sinceLastYear',
};

function formatCardValue(info) {
  if (!info || info.value === null || info.value === undefined || Number.isNaN(info.value)) {
    return '—';
  }
  const num = Number(info.value);

  if (info.isCount || info.fieldtype !== 'Currency') {
    const abs = Math.abs(num);
    if (abs >= 10000000) return `${(num / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
    if (abs >= 100000) return `${(num / 100000).toFixed(2).replace(/\.00$/, '')} L`;
    return Number.isInteger(num) ? String(num) : num.toFixed(2);
  }

  const sym = info.currency === 'INR' || !info.currency ? '₹' : info.currency;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(num));
  return num < 0 ? `${sym} -${formatted}` : `${sym} ${formatted}`;
}

export function NumberCardTile({ cardName, label, refreshSignal, silentSignal = 0, navigate, lang, t }) {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchNumberCardWidgetData(cardName, label)
      .then((res) => {
        if (active) setInfo(res);
      })
      .catch(() => {
        if (active) setInfo({ name: cardName, label: label || cardName, value: null });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cardName, label, refreshSignal]);

  useEffect(() => {
    if (!silentSignal) return undefined;
    let active = true;
    fetchNumberCardWidgetData(cardName, label)
      .then((res) => {
        if (active && res) setInfo(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cardName, label, silentSignal]);

  const handleClick = () => {
    const doc = info?.doc;
    if (!doc) return;
    if (doc.type === 'Report' && doc.report_name) {
      navigate(`/desk/query-report/${encodeURIComponent(doc.report_name)}`);
      return;
    }
    if (doc.document_type) {
      let rawFilters = Array.isArray(info?.filters) ? info.filters : [];
      if (rawFilters.length === 0 && doc.filters_json) {
        try {
          const parsed = JSON.parse(doc.filters_json);
          if (Array.isArray(parsed)) rawFilters = parsed;
        } catch {
          rawFilters = [];
        }
      }
      if (
        rawFilters.length === 0 &&
        doc.document_type === 'User' &&
        (cardName === 'Users' || label === 'Users')
      ) {
        rawFilters = [
          ['User', 'user_type', '=', 'System User'],
          ['User', 'enabled', '=', 1],
        ];
      }

      const advFilters = [];
      const stdValues = {};
      rawFilters.forEach((tuple) => {
        if (!Array.isArray(tuple)) return;
        const fieldname = tuple.length >= 4 ? tuple[1] : tuple[0];
        const op = tuple.length >= 4 ? tuple[2] : tuple[1];
        const rawVal = tuple.length >= 4 ? tuple[3] : tuple[2];
        if (!fieldname) return;
        let val = rawVal;
        if (typeof rawVal === 'boolean') val = rawVal ? '1' : '0';
        else if (rawVal === 1 || rawVal === 0) val = String(rawVal);

        advFilters.push({ fieldname, op: op || '=', value: val ?? '' });
        if (op === '=' && ['user_type', 'company', 'status', 'customer', 'item_group'].includes(fieldname)) {
          stdValues[fieldname] = { value: val ?? '', op: '=' };
        }
      });

      const targetRoute =
        doc.document_type === 'Item'
          ? '/parts'
          : `/doctype/${encodeURIComponent(doc.document_type)}`;
      navigate(
        targetRoute,
        advFilters.length > 0 ? { state: { advFilters, stdValues } } : undefined
      );
    }
  };

  const title = translateErpLabel(label || info?.label || cardName, lang);
  const diff = info?.percentageDiff;
  const hasDiff = diff !== null && diff !== undefined && !Number.isNaN(diff);
  const captionKey = STATS_CAPTION[info?.statsInterval] || 'desk.sinceLastMonth';
  const roundedDiff = hasDiff ? Number(Math.abs(diff).toFixed(1)) : 0;

  return (
    <button type="button" className="ws-card ws-number-card" onClick={handleClick}>
      <div className="ws-number-label">{title}</div>
      <div
        className="ws-number-value"
        style={info?.color ? { color: info.color } : undefined}
      >
        {loading ? '…' : formatCardValue(info)}
      </div>
      {hasDiff && (
        <div
          className={`ws-number-delta ${
            diff > 0 ? 'is-up' : diff < 0 ? 'is-down' : 'is-flat'
          }`}
        >
          {diff > 0 && <ArrowUpRight size={13} />}
          {diff < 0 && <ArrowDownRight size={13} />}
          <span>
            {diff === 0 ? `0% ${t(captionKey)}` : `${roundedDiff}% ${t(captionKey)}`}
          </span>
        </div>
      )}
    </button>
  );
}

function QuickListTile({ ql, refreshSignal, silentSignal = 0, navigate, lang, t }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showFilter, setShowFilter] = useState(false);

  const loadRows = useCallback(async ({ silent = false } = {}) => {
    if (!ql?.document_type) {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    let filters = [];
    try {
      if (ql.quick_list_filter) {
        const parsed = JSON.parse(ql.quick_list_filter);
        if (Array.isArray(parsed)) {
          filters = parsed;
        } else if (parsed && typeof parsed === 'object') {
          filters = Object.entries(parsed).map(([field, cond]) =>
            Array.isArray(cond) ? [field, cond[0], cond[1]] : [field, '=', cond]
          );
        }
      }
    } catch {
      filters = [];
    }

    try {
      const list = await listDocs(ql.document_type, {
        fields: ['name', 'modified'],
        filters,
        limit: 5,
      });
      setRows(Array.isArray(list) ? list : []);
    } catch {
      if (!silent) setRows([]);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [ql]);

  useEffect(() => {
    loadRows();
  }, [loadRows, refreshSignal]);

  useEffect(() => {
    if (silentSignal) {
      loadRows({ silent: true });
    }
  }, [loadRows, silentSignal]);

  const title = translateErpLabel(ql.label || ql.document_type, lang);
  const docRoute = `/doctype/${encodeURIComponent(ql.document_type)}`;

  return (
    <div className="ws-card ws-quicklist-card">
      <div className="ws-widget-head">
        <h3 className="ws-widget-title">{title}</h3>
        <div className="ws-chart-actions">
          <button
            type="button"
            className="ws-icon-pill"
            onClick={() => setShowFilter((v) => !v)}
            title={t('desk.filter')}
          >
            <Filter size={13} />
          </button>
          <button type="button" className="ws-icon-pill" onClick={() => loadRows()} title={t('common.refresh')}>
            <RefreshCw size={13} />
          </button>
          <button
            type="button"
            className="ws-icon-pill"
            onClick={() => navigate(`${docRoute}/new`)}
            title={t('common.new')}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      {showFilter && (
        <div className="ws-filter-strip">
          {ql.quick_list_filter ? (
            <span className="ws-filter-tag">{ql.quick_list_filter}</span>
          ) : (
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {t('desk.noActiveFilters')}
            </span>
          )}
        </div>
      )}

      <div className="ws-quicklist-body">
        {loading ? (
          <div className="ws-quicklist-empty">{t('common.loading')}</div>
        ) : rows.length === 0 ? (
          <div className="ws-quicklist-empty">{t('desk.noData')}</div>
        ) : (
          <div className="ws-quicklist-rows">
            {rows.map((r) => (
              <button
                key={r.name}
                type="button"
                className="ws-quicklist-row"
                onClick={() => navigate(`${docRoute}/${encodeURIComponent(r.name)}`)}
              >
                <span className="ws-quicklist-row-name">{r.name}</span>
                <span className="ws-quicklist-row-date">{String(r.modified || '').slice(0, 10)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        className="ws-view-list-btn"
        onClick={() => navigate(docRoute)}
      >
        {t('common.viewList')}
      </button>
    </div>
  );
}

function resolveWorkspaceTarget(slug, sub) {
  if (slug === 'setup' && (!sub || sub === 'home')) return 'home';
  if (sub && sub !== 'home') return sub;
  return slug || 'home';
}

function resolveActiveModuleId(slug) {
  if (slug === 'setup' || slug === 'home') return 'setup';
  if (slug === 'accounting') return 'accounts';
  const match = ERP_MODULES.find((m) => m.id === slug || m.route === `/desk/${slug}`);
  return match?.id || slug;
}

function FooterLinksPanel({ sections, lang, navigate }) {
  if (!sections || sections.length === 0) return null;
  const colCount = Math.min(sections.length, 3);

  return (
    <div className="ws-col-12">
      <div className="ws-card ws-links-container">
        <div className="ws-links-grid" data-cols={colCount}>
          {sections.map((section, sIdx) => {
            const links = section.links || section.items || [];
            return (
              <div key={`${section.label || section.title}-${sIdx}`} className="ws-link-section">
                <div className="ws-link-heading-row">
                  <h3 className="ws-link-heading">
                    {translateErpLabel(section.label || section.title, lang)}
                  </h3>
                  <span className="ws-link-count">{links.length}</span>
                </div>
                <div className="ws-link-list">
                  {links.map((lnk, lIdx) => {
                    const targetRoute = lnk.route ? lnk.route : deskRouteForLink(lnk);
                    const text = translateErpLabel(lnk.label || lnk.link_to, lang);
                    return (
                      <button
                        key={`${text}-${lIdx}`}
                        type="button"
                        className="ws-link-item"
                        onClick={() => navigate(targetRoute)}
                      >
                        <span className="ws-link-item-text">{text}</span>
                        <ChevronRight size={14} className="ws-link-chevron" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function groupRenderedBlocks(blocks) {
  const grouped = [];
  let i = 0;
  while (i < blocks.length) {
    const blk = blocks[i];
    if (blk.type === 'card') {
      const sectionItems = [];
      const key = blk.key;
      while (i < blocks.length && blocks[i].type === 'card') {
        sectionItems.push(blocks[i].item);
        i += 1;
      }
      grouped.push({ key: `cards-${key}`, type: 'card_group', items: sectionItems });
      continue;
    }

    if (blk.type === 'number_card' || blk.type === 'shortcut') {
      const runType = blk.type;
      const run = [];
      while (i < blocks.length && blocks[i].type === runType) {
        run.push(blocks[i]);
        i += 1;
      }
      const isOddRun = run.length > 1 && run.length % 2 === 1;
      run.forEach((entry, idx) => {
        grouped.push({
          ...entry,
          isOddLast: isOddRun && idx === run.length - 1,
        });
      });
      continue;
    }

    grouped.push(blk);
    i += 1;
  }
  return grouped;
}

export default function WorkspacePage({ overrideSlug = '', overrideModuleId = '' } = {}) {
  const { slug, sub } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { user, permissions, refreshPermissions } = useAuth();

  const effectiveSlug = overrideSlug || resolveWorkspaceTarget(slug, sub);
  const activeModuleId = overrideModuleId || resolveActiveModuleId(overrideSlug || slug);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [silentSignal, setSilentSignal] = useState(0);
  const [editMode, setEditMode] = useState(false);
  const [draftBlocks, setDraftBlocks] = useState([]);
  const [savingLayout, setSavingLayout] = useState(false);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [manageModalOpen, setManageModalOpen] = useState(false);

  const loadWorkspace = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        const page = await fetchWorkspacePage(effectiveSlug);
        setData(page);
        if (!silent) setRefreshSignal((n) => n + 1);
      } catch (err) {
        setError(err?.message || 'Unable to load workspace');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [effectiveSlug]
  );

  useEffect(() => {
    setEditMode(false);
    loadWorkspace();
  }, [loadWorkspace]);

  useLiveSync((detail) => {
    const isSilent = Boolean(detail?.silent);
    loadWorkspace({ silent: isSilent });
    if (isSilent) {
      setSilentSignal((n) => n + 1);
    } else {
      setRefreshSignal((n) => n + 1);
    }
  });

  const fallbackMod =
    ERP_MODULES.find(
      (m) =>
        m.id === activeModuleId ||
        m.id === effectiveSlug ||
        m.route === `/desk/${effectiveSlug}` ||
        m.label.toLowerCase() === effectiveSlug
    ) || null;

  const rawTitle =
    data?.workspace?.title ||
    (effectiveSlug === 'accounting' ? 'Accounting' : fallbackMod?.label || effectiveSlug);
  const title = translateErpLabel(rawTitle, i18n.language);

  const renderedBlocks = useMemo(() => {
    if (!data) return [];

    const shortcutMap = new Map();
    (data.shortcuts || []).forEach((s) => {
      if (s.label) shortcutMap.set(s.label, s);
      if (s.link_to) shortcutMap.set(s.link_to, s);
    });

    const chartMap = new Map();
    (data.charts || []).forEach((c) => {
      if (c.chart_name) chartMap.set(c.chart_name, c);
      if (c.label) chartMap.set(c.label, c);
    });

    const numberCardMap = new Map();
    (data.numberCards || []).forEach((nc) => {
      if (nc.label) numberCardMap.set(nc.label, nc);
      if (nc.number_card_name) numberCardMap.set(nc.number_card_name, nc);
    });

    const quickListMap = new Map();
    (data.quickLists || []).forEach((ql) => {
      if (ql.label) quickListMap.set(ql.label, ql);
      if (ql.document_type) quickListMap.set(ql.document_type, ql);
    });

    const cardMap = new Map();
    (data.cards || []).forEach((card) => {
      if (card.label) cardMap.set(card.label, card);
    });

    const blocks = [];
    const seen = {
      shortcut: new Set(),
      chart: new Set(),
      number_card: new Set(),
      quick_list: new Set(),
      card: new Set(),
    };

    const sourceBlocks = Array.isArray(editMode ? draftBlocks : data.contentBlocks)
      ? editMode
        ? draftBlocks
        : data.contentBlocks
      : [];

    sourceBlocks.forEach((blk, idx) => {
      const bType = blk?.type;
      const bData = blk?.data || {};
      const col = Number(bData.col || 12);

      if (bType === 'onboarding' || bType === 'spacer') return;

      if (bType === 'shortcut') {
        const sc = shortcutMap.get(bData.shortcut_name);
        if (!sc) return;
        seen.shortcut.add(sc.label || sc.link_to);
        blocks.push({ key: blk.id || `sc-${idx}`, sourceIdx: idx, type: 'shortcut', col, item: sc });
      } else if (bType === 'chart') {
        const ch = chartMap.get(bData.chart_name);
        if (!ch) return;
        seen.chart.add(ch.chart_name || ch.label);
        blocks.push({ key: blk.id || `ch-${idx}`, sourceIdx: idx, type: 'chart', col, item: ch });
      } else if (bType === 'number_card') {
        const nc = numberCardMap.get(bData.number_card_name);
        if (!nc) return;
        seen.number_card.add(nc.label || nc.number_card_name);
        blocks.push({ key: blk.id || `nc-${idx}`, sourceIdx: idx, type: 'number_card', col, item: nc });
      } else if (bType === 'quick_list') {
        const ql = quickListMap.get(bData.quick_list_name);
        if (!ql) return;
        seen.quick_list.add(ql.label || ql.document_type);
        blocks.push({ key: blk.id || `ql-${idx}`, sourceIdx: idx, type: 'quick_list', col, item: ql });
      } else if (bType === 'card') {
        const card = cardMap.get(bData.card_name);
        if (!card) return;
        seen.card.add(card.label);
        blocks.push({ key: blk.id || `card-${idx}`, sourceIdx: idx, type: 'card', col, item: card });
      }
    });

    // Append any permissioned items absent from contentBlocks (or when contentBlocks is empty)
    if (!editMode) {
      (data.shortcuts || []).forEach((sc, idx) => {
        if (!seen.shortcut.has(sc.label || sc.link_to)) {
          blocks.push({ key: `extra-sc-${idx}`, type: 'shortcut', col: 4, item: sc });
        }
      });
      (data.charts || []).forEach((ch, idx) => {
        if (!seen.chart.has(ch.chart_name || ch.label)) {
          const col = Number(ch.width === 'Half' ? 6 : 12);
          blocks.push({ key: `extra-ch-${idx}`, type: 'chart', col, item: ch });
        }
      });
      (data.numberCards || []).forEach((nc, idx) => {
        if (!seen.number_card.has(nc.label || nc.number_card_name)) {
          blocks.push({ key: `extra-nc-${idx}`, type: 'number_card', col: 4, item: nc });
        }
      });
      (data.quickLists || []).forEach((ql, idx) => {
        if (!seen.quick_list.has(ql.label || ql.document_type)) {
          blocks.push({ key: `extra-ql-${idx}`, type: 'quick_list', col: 6, item: ql });
        }
      });
      (data.cards || []).forEach((card, idx) => {
        if (!seen.card.has(card.label)) {
          blocks.push({ key: `extra-card-${idx}`, type: 'card', col: 4, item: card });
        }
      });
      return groupRenderedBlocks(blocks);
    }

    return blocks;
  }, [data, editMode, draftBlocks]);

  const wsObj = data?.workspace;
  const hasWsManager = Boolean(
    permissions?.isAdmin ||
      (permissions?.roles || []).includes('Workspace Manager') ||
      permissions?.canWrite?.has('Workspace')
  );
  const canEditWs = Boolean(
    wsObj && !isSandboxMode() && (hasWsManager || (wsObj.for_user && wsObj.for_user === user?.name))
  );
  const canCreateWs = Boolean(!isSandboxMode() && (hasWsManager || permissions?.canCreate?.has('Workspace') || user?.name));
  const canResetWs = Boolean(!isSandboxMode() && hasWsManager && wsObj?.standard);

  const startEditMode = () => {
    const existing = Array.isArray(data?.contentBlocks) ? data.contentBlocks : [];
    const fallbackBlocks = existing.length > 0
      ? existing.map((b) => ({ ...b, data: { ...(b.data || {}) } }))
      : [
          ...(data?.charts || []).map((c, i) => ({
            id: `ch-${i}`,
            type: 'chart',
            data: { chart_name: c.chart_name || c.label, col: Number(c.width === 'Half' ? 6 : 12) },
          })),
          ...(data?.numberCards || []).map((n, i) => ({
            id: `nc-${i}`,
            type: 'number_card',
            data: { number_card_name: n.number_card_name || n.name || n.label, col: 4 },
          })),
          ...(data?.shortcuts || []).map((s, i) => ({
            id: `sc-${i}`,
            type: 'shortcut',
            data: { shortcut_name: s.label || s.link_to, col: 4 },
          })),
          ...(data?.quickLists || []).map((q, i) => ({
            id: `ql-${i}`,
            type: 'quick_list',
            data: { quick_list_name: q.label || q.document_type, col: 6 },
          })),
          ...(data?.cards || []).map((c, i) => ({
            id: `card-${i}`,
            type: 'card',
            data: { card_name: c.label, col: 4 },
          })),
        ];
    setDraftBlocks(fallbackBlocks);
    setEditMode(true);
  };

  const moveDraftBlock = (sourceIdx, dir) => {
    const nextIdx = sourceIdx + dir;
    if (nextIdx < 0 || nextIdx >= draftBlocks.length) return;
    setDraftBlocks((prev) => {
      const next = [...prev];
      const [item] = next.splice(sourceIdx, 1);
      next.splice(nextIdx, 0, item);
      return next;
    });
  };

  const removeDraftBlock = (sourceIdx) => {
    setDraftBlocks((prev) => prev.filter((_, idx) => idx !== sourceIdx));
  };

  const handleSaveLayout = async () => {
    if (!wsObj?.name) return;
    setSavingLayout(true);
    setError('');
    try {
      await saveWorkspaceLayout({
        name: wsObj.name,
        public: wsObj.public ?? 1,
        blocks: draftBlocks,
      });
      setEditMode(false);
      await loadWorkspace();
      void refreshPermissions();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSavingLayout(false);
    }
  };

  const handleResetStandard = async () => {
    if (!wsObj?.name) return;
    if (!window.confirm(t('workspace.resetStandardConfirm'))) return;
    setError('');
    try {
      await resetWorkspaceCustomization(wsObj.name);
      setEditMode(false);
      await loadWorkspace();
      void refreshPermissions();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    }
  };

  const homeSubtitle =
    rawTitle &&
    rawTitle.toLowerCase() !== 'home' &&
    fallbackMod?.label &&
    rawTitle.toLowerCase() === fallbackMod.label.toLowerCase()
      ? translateErpLabel('Home', i18n.language)
      : undefined;

  return (
    <AppShell
      title={title}
      subtitle={homeSubtitle}
      activeModule={activeModuleId}
      headerActions={
        <WorkspaceActionsMenu
          canEdit={canEditWs && !editMode}
          canCreate={canCreateWs}
          canManage={hasWsManager && !isSandboxMode()}
          canReset={canResetWs}
          onEdit={startEditMode}
          onNew={() => setNewModalOpen(true)}
          onManage={() => setManageModalOpen(true)}
          onReset={handleResetStandard}
        />
      }
    >
      <div className="ws-page">
        {editMode && (
          <div className="ws-edit-bar">
            <strong style={{ fontSize: 13.5 }}>{t('workspace.editMode')}</strong>
            <div className="ws-edit-bar-actions">
              {wsObj?.name && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => navigate(`/doctype/Workspace/${encodeURIComponent(wsObj.name)}`)}
                >
                  <Settings size={13} /> {t('workspace.settings')}
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setEditMode(false)}
                disabled={savingLayout}
              >
                {t('workspace.discard')}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleSaveLayout}
                disabled={savingLayout}
              >
                {savingLayout ? t('common.saving') : t('common.save')}
              </button>
            </div>
          </div>
        )}
        {error && <div className="banner banner-danger">{error}</div>}

        {loading ? (
          <AkurenLoader size="md" label={title} />
        ) : data && renderedBlocks.length > 0 ? (
          <div className="ws-grid">
            {renderedBlocks.map((blk) => {
              const renderEditBar = (blkItem) =>
                editMode && blkItem.sourceIdx !== undefined ? (
                  <div className="ws-block-edit-ctrl">
                    <button
                      type="button"
                      className="ws-icon-pill"
                      disabled={blkItem.sourceIdx === 0}
                      onClick={() => moveDraftBlock(blkItem.sourceIdx, -1)}
                      title={t('manageDock.moveUp')}
                    >
                      <ChevronUp size={13} />
                    </button>
                    <button
                      type="button"
                      className="ws-icon-pill"
                      disabled={blkItem.sourceIdx >= draftBlocks.length - 1}
                      onClick={() => moveDraftBlock(blkItem.sourceIdx, 1)}
                      title={t('manageDock.moveDown')}
                    >
                      <ChevronDown size={13} />
                    </button>
                    <button
                      type="button"
                      className="ws-icon-pill"
                      onClick={() => removeDraftBlock(blkItem.sourceIdx)}
                      title={t('common.delete')}
                    >
                      <X size={13} />
                    </button>
                  </div>
                ) : null;

              if (blk.type === 'card_group') {
                return (
                  <FooterLinksPanel
                    key={blk.key}
                    sections={blk.items}
                    lang={i18n.language}
                    navigate={navigate}
                  />
                );
              }

              if (blk.type === 'card') {
                return (
                  <div key={blk.key} className="ws-col-4">
                    {renderEditBar(blk)}
                    <FooterLinksPanel
                      sections={[blk.item]}
                      lang={i18n.language}
                      navigate={navigate}
                    />
                  </div>
                );
              }

              const spanClass =
                blk.col <= 3
                  ? 'ws-col-3'
                  : blk.col <= 4
                  ? 'ws-col-4'
                  : blk.col <= 6
                  ? 'ws-col-6'
                  : 'ws-col-12';

              if (blk.type === 'shortcut') {
                const sc = blk.item;
                return (
                  <div
                    key={blk.key}
                    className={`${spanClass} ws-col-shortcut${blk.isOddLast ? ' ws-col-odd-last' : ''}`}
                  >
                    {renderEditBar(blk)}
                    <button
                      type="button"
                      className="ws-shortcut-pill"
                      onClick={() => navigate(deskRouteForLink(sc))}
                    >
                      <span>{translateErpLabel(sc.label || sc.link_to, i18n.language)}</span>
                      <ArrowUpRight size={14} color="var(--text-muted)" />
                    </button>
                  </div>
                );
              }

              if (blk.type === 'chart') {
                const ch = blk.item;
                return (
                  <div key={blk.key} className={spanClass}>
                    {renderEditBar(blk)}
                    <WorkspaceChart
                      chartName={ch.chart_name || ch.label}
                      label={translateErpLabel(ch.label || ch.chart_name, i18n.language)}
                      refreshSignal={refreshSignal}
                      silentSignal={silentSignal}
                    />
                  </div>
                );
              }

              if (blk.type === 'number_card') {
                const nc = blk.item;
                return (
                  <div
                    key={blk.key}
                    className={`${spanClass} ws-col-number${blk.isOddLast ? ' ws-col-odd-last' : ''}`}
                  >
                    {renderEditBar(blk)}
                    <NumberCardTile
                      cardName={nc.number_card_name || nc.name || nc.label}
                      label={nc.label || nc.number_card_name}
                      refreshSignal={refreshSignal}
                      silentSignal={silentSignal}
                      navigate={navigate}
                      lang={i18n.language}
                      t={t}
                    />
                  </div>
                );
              }

              if (blk.type === 'quick_list') {
                return (
                  <div key={blk.key} className={spanClass}>
                    {renderEditBar(blk)}
                    <QuickListTile
                      ql={blk.item}
                      refreshSignal={refreshSignal}
                      silentSignal={silentSignal}
                      navigate={navigate}
                      lang={i18n.language}
                      t={t}
                    />
                  </div>
                );
              }

              return null;
            })}
          </div>
        ) : fallbackMod ? (
          <div className="ws-grid">
            <FooterLinksPanel
              sections={fallbackMod.groups || []}
              lang={i18n.language}
              navigate={navigate}
            />
          </div>
        ) : (
          <div className="erp-card center-state">{t('desk.workspaceNotFound')}</div>
        )}
      </div>

      <NewWorkspaceModal
        isOpen={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        defaultModule={wsObj?.module || fallbackMod?.label || ''}
        onCreated={(created) => {
          void refreshPermissions();
          if (created?.type === 'Workspace' && created?.name) {
            navigate(`/desk/${slugifyDesk(created.name)}`);
          } else {
            loadWorkspace();
          }
        }}
      />

      <ManageWorkspacesModal
        isOpen={manageModalOpen}
        onClose={() => setManageModalOpen(false)}
        currentModuleLabel={wsObj?.module || fallbackMod?.label || ''}
        onVisit={(targetRoute) => navigate(targetRoute)}
        onChanged={() => {
          void refreshPermissions();
          loadWorkspace();
        }}
      />
    </AppShell>
  );
}
