import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Check,
  ChevronRight,
  ChevronsUpDown,
  ExternalLink,
  Image as ImageIcon,
  Kanban,
  LayoutGrid,
  List,
  MoreHorizontal,
  Plus,
  Settings,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import {
  createKanbanBoard,
  createListLayout,
  deleteListLayout,
  fetchDoctypeDashboardData,
  fetchKanbanBoards,
  fetchKanbanColumnDocs,
  fetchListLayouts,
  fetchListViewSettings,
  fetchRelatedReports,
  saveListViewSettings,
  saveUserQuickFilters,
} from '../api/listTools';
import { resolveFileUrl } from '../api/client';
import { translateErpLabel } from '../utils/erpLabels';
import { formatListCell } from '../utils/formatters';

function getInitials(text) {
  const clean = String(text || '').trim();
  if (!clean) return '?';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function ListViewSwitcherMenu({
  doctype,
  dtLabel,
  viewMode,
  activeLayoutName,
  activeBoardName,
  supportsTree = false,
  onSelectTreeView,
  onSelectListView,
  onSelectDashboardView,
  onSelectReportView,
  onOpenReport,
  onSelectKanbanBoard,
  onSelectImageView,
  onOpenCreateLayout,
  onOpenManageLayouts,
  onOpenCreateKanban,
}) {
  const { t, i18n } = useTranslation();
  const rootRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [submenu, setSubmenu] = useState(null); // 'list' | 'report' | 'kanban' | null
  const [layouts, setLayouts] = useState([]);
  const [reports, setReports] = useState([]);
  const [boards, setBoards] = useState([]);
  const [loadedFor, setLoadedFor] = useState('');

  useEffect(() => {
    setOpen(false);
    setSubmenu(null);
    setLoadedFor('');
  }, [doctype]);

  useEffect(() => {
    if (!open || loadedFor === doctype) return;
    let active = true;
    Promise.all([
      fetchListLayouts(doctype),
      fetchRelatedReports(doctype),
      fetchKanbanBoards(doctype),
    ]).then(([l, r, b]) => {
      if (!active) return;
      setLayouts(l || []);
      setReports(r || []);
      setBoards(b || []);
      setLoadedFor(doctype);
    });
    return () => {
      active = false;
    };
  }, [open, doctype, loadedFor]);

  useEffect(() => {
    if (!open) return undefined;
    function handleOutside(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
        setSubmenu(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [open]);

  const currentMeta = useMemo(() => {
    switch (viewMode) {
      case 'tree':
        return { label: t('setupModule.treeView'), Icon: List };
      case 'report':
        return { label: t('listTools.reportView'), Icon: Table2 };
      case 'dashboard':
        return { label: t('listTools.dashboardView'), Icon: LayoutGrid };
      case 'kanban':
        return { label: t('listTools.kanbanView'), Icon: Kanban };
      case 'image':
        return { label: t('listTools.imageView'), Icon: ImageIcon };
      default:
        return { label: t('desk.listView'), Icon: List };
    }
  }, [viewMode, t]);

  const CurrentIcon = currentMeta.Icon;

  const handleRowTap = (key) => {
    const isTouchOnly =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(hover: none)').matches;
    if (isTouchOnly) {
      setSubmenu((s) => (s === key ? null : key));
    } else {
      setSubmenu(key);
    }
  };

  return (
    <div className="dlv-dropdown-wrap" ref={rootRef}>
      <button
        type="button"
        className="dlv-switcher-btn"
        onClick={() => {
          setSubmenu(null);
          setOpen((v) => !v);
        }}
        aria-expanded={open}
      >
        <CurrentIcon size={14} />
        <span>{currentMeta.label}</span>
        <ChevronsUpDown size={13} className="dlv-caret" />
      </button>

      {open && (
        <div
          className="dlv-popover dlv-switcher-popover"
          onMouseLeave={() => setSubmenu(null)}
        >
          {supportsTree && (
            <button
              type="button"
              className={`dlv-menu-row ${viewMode === 'tree' ? 'active' : ''}`}
              onClick={() => {
                onSelectTreeView?.();
                setOpen(false);
              }}
            >
              <span className="dlv-menu-left">
                <List size={14} />
                <span>{t('setupModule.treeView')}</span>
              </span>
            </button>
          )}
          <div
            className={`dlv-menu-row ${viewMode === 'list' ? 'active' : ''}`}
            onMouseEnter={() => setSubmenu('list')}
            onClick={() => handleRowTap('list')}
          >
            <span className="dlv-menu-left">
              <List size={14} />
              <span>{t('desk.listView')}</span>
            </span>
            <ChevronRight size={14} className="dlv-muted-icon" />

            {submenu === 'list' && (
              <div className="dlv-submenu" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className={`dlv-subitem ${!activeLayoutName && viewMode === 'list' ? 'active' : ''}`}
                  onClick={() => {
                    onSelectListView?.(null);
                    setOpen(false);
                  }}
                >
                  <span>{t('listTools.defaultLayout')}</span>
                </button>

                {layouts.length > 0 && (
                  <>
                    <div className="dlv-sub-header">{t('listTools.globalLayouts')}</div>
                    {layouts.map((layout) => (
                      <button
                        key={layout.name}
                        type="button"
                        className={`dlv-subitem ${activeLayoutName === layout.name ? 'active' : ''}`}
                        onClick={() => {
                          onSelectListView?.(layout);
                          setOpen(false);
                        }}
                      >
                        <span>{layout.label}</span>
                      </button>
                    ))}
                  </>
                )}

                <div className="dlv-menu-divider" />
                <button
                  type="button"
                  className="dlv-subitem"
                  onClick={() => {
                    setOpen(false);
                    onOpenCreateLayout?.(() => setLoadedFor(''));
                  }}
                >
                  <Plus size={14} />
                  <span>{t('listTools.createLayout')}</span>
                </button>
                <button
                  type="button"
                  className="dlv-subitem"
                  onClick={() => {
                    setOpen(false);
                    onOpenManageLayouts?.(layouts, () => setLoadedFor(''));
                  }}
                >
                  <Settings size={14} />
                  <span>{t('listTools.manageLayouts')}</span>
                </button>
              </div>
            )}
          </div>

          <div
            className={`dlv-menu-row ${viewMode === 'report' ? 'active' : ''}`}
            onMouseEnter={() => setSubmenu('report')}
            onClick={() => handleRowTap('report')}
          >
            <span className="dlv-menu-left">
              <Table2 size={14} />
              <span>{t('listTools.reportView')}</span>
            </span>
            <ChevronRight size={14} className="dlv-muted-icon" />

            {submenu === 'report' && (
              <div className="dlv-submenu" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className={`dlv-subitem ${viewMode === 'report' ? 'active' : ''}`}
                  onClick={() => {
                    onSelectReportView?.();
                    setOpen(false);
                  }}
                >
                  <span>{t('listTools.standardReport')}</span>
                </button>
                {reports.length > 0 && (
                  <>
                    <div className="dlv-sub-header">{t('listTools.relatedReports')}</div>
                    {reports.map((rep) => (
                      <button
                        key={rep.name}
                        type="button"
                        className="dlv-subitem"
                        onClick={() => {
                          setOpen(false);
                          onOpenReport?.(rep.name);
                        }}
                      >
                        <span>{translateErpLabel(rep.label, i18n.language)}</span>
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className={`dlv-menu-row ${viewMode === 'dashboard' ? 'active' : ''}`}
            onMouseEnter={() => setSubmenu(null)}
            onClick={() => {
              onSelectDashboardView?.();
              setOpen(false);
            }}
          >
            <span className="dlv-menu-left">
              <LayoutGrid size={14} />
              <span>{t('listTools.dashboardView')}</span>
            </span>
          </button>

          <div
            className={`dlv-menu-row ${viewMode === 'kanban' ? 'active' : ''}`}
            onMouseEnter={() => setSubmenu('kanban')}
            onClick={() => handleRowTap('kanban')}
          >
            <span className="dlv-menu-left">
              <Kanban size={14} />
              <span>{t('listTools.kanbanView')}</span>
            </span>
            <ChevronRight size={14} className="dlv-muted-icon" />

            {submenu === 'kanban' && (
              <div className="dlv-submenu" onClick={(e) => e.stopPropagation()}>
                {boards.map((board) => (
                  <button
                    key={board.name}
                    type="button"
                    className={`dlv-subitem ${activeBoardName === board.name ? 'active' : ''}`}
                    onClick={() => {
                      onSelectKanbanBoard?.(board);
                      setOpen(false);
                    }}
                  >
                    <span>{board.kanban_board_name || board.name}</span>
                  </button>
                ))}
                {boards.length > 0 && <div className="dlv-menu-divider" />}
                <button
                  type="button"
                  className="dlv-subitem"
                  onClick={() => {
                    setOpen(false);
                    onOpenCreateKanban?.(() => setLoadedFor(''));
                  }}
                >
                  <Plus size={14} />
                  <span>{t('listTools.createBoard')}</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className={`dlv-menu-row ${viewMode === 'image' ? 'active' : ''}`}
            onMouseEnter={() => setSubmenu(null)}
            onClick={() => {
              onSelectImageView?.();
              setOpen(false);
            }}
          >
            <span className="dlv-menu-left">
              <ImageIcon size={14} />
              <span>{t('listTools.imageView')}</span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

export function ListMoreActionsMenu({
  doctype,
  dtLabel,
  meta,
  onOpenQuickFilters,
  onOpenListSettings,
  onOpenDoctypeSettings,
  onOpenCustomize,
  onOpenUserPermissions,
  onOpenRolePermissions,
}) {
  const { t } = useTranslation();
  const rootRef = useRef(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [doctype]);

  useEffect(() => {
    if (!open) return undefined;
    function handleOutside(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
        setSubmenu(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [open]);

  const docsUrl = meta?.documentation
    ? meta.documentation
    : `https://docs.frappe.io/erpnext/user/manual/en/${doctype.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <div className="dlv-dropdown-wrap" ref={rootRef}>
      <button
        type="button"
        className="icon-btn dlv-dots-btn"
        onClick={() => setOpen((v) => !v)}
        aria-label={t('common.moreOptions')}
        title={t('common.moreOptions')}
      >
        <MoreHorizontal size={16} />
      </button>

      {open && (
        <div className="dlv-popover dlv-more-popover">
          <div className="dlv-menu-group-label">{t('desk.listView')}</div>
          <button
            type="button"
            className="dlv-menu-item"
            onClick={() => {
              setOpen(false);
              onOpenQuickFilters?.();
            }}
          >
            <span>{t('listTools.customizeQuickFilters')}</span>
          </button>
          <button
            type="button"
            className="dlv-menu-item"
            onClick={() => {
              setOpen(false);
              onOpenListSettings?.();
            }}
          >
            <span>{t('listTools.listSettings')}</span>
          </button>

          <div className="dlv-menu-divider" />
          <div className="dlv-menu-group-label">{t('listTools.customizeGroup')}</div>
          <button
            type="button"
            className="dlv-menu-item"
            onClick={() => {
              setOpen(false);
              onOpenDoctypeSettings?.();
            }}
          >
            <span>{t('listTools.settingsDoctype', { doctype: dtLabel })}</span>
          </button>
          <button
            type="button"
            className="dlv-menu-item dlv-menu-item-between"
            onClick={() => {
              setOpen(false);
              onOpenCustomize?.();
            }}
          >
            <span>{t('listTools.customizeAction')}</span>
            <kbd className="dlv-kbd">Ctrl+Y</kbd>
          </button>

          <div className="dlv-menu-divider" />
          <div className="dlv-menu-group-label">{t('listTools.permissionsGroup')}</div>
          <button
            type="button"
            className="dlv-menu-item"
            onClick={() => {
              setOpen(false);
              onOpenUserPermissions?.();
            }}
          >
            <span>{t('listTools.userPermissions')}</span>
          </button>
          <button
            type="button"
            className="dlv-menu-item"
            onClick={() => {
              setOpen(false);
              onOpenRolePermissions?.();
            }}
          >
            <span>{t('listTools.rolePermissionsManager')}</span>
          </button>

          <div className="dlv-menu-divider" />
          <a
            href={docsUrl}
            target="_blank"
            rel="noreferrer"
            className="dlv-menu-item dlv-menu-item-between"
            onClick={() => setOpen(false)}
          >
            <span>{t('listTools.documentation')}</span>
            <ExternalLink size={13} className="dlv-muted-icon" />
          </a>
        </div>
      )}
    </div>
  );
}

export function CustomerDashboardView({ doctype }) {
  const { t, i18n } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ cards: [], charts: [] });

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchDoctypeDashboardData(doctype)
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [doctype]);

  if (loading) {
    return (
      <div className="erp-card" style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>
        {t('common.loading')}
      </div>
    );
  }

  return (
    <div className="dlv-dashboard-wrap">
      <div className="dlv-number-cards">
        {data.cards.map((card) => (
          <div key={card.name} className="dlv-number-card">
            <div className="dlv-number-label">{translateErpLabel(card.label, i18n.language)}</div>
            <div className="dlv-number-value">{card.value}</div>
          </div>
        ))}
      </div>

      {data.charts.length > 0 && (
        <div className="dlv-charts-grid">
          {data.charts.map((chart) => {
            const labels = chart.data?.labels || [];
            const datasets = chart.data?.datasets || [];
            const values = datasets[0]?.values || [];
            const maxVal = Math.max(1, ...values.map((v) => Math.abs(Number(v) || 0)));
            return (
              <div key={chart.name} className="erp-card" style={{ padding: 14 }}>
                <strong style={{ fontSize: 13.5, display: 'block', marginBottom: 10 }}>
                  {translateErpLabel(chart.chart_name || chart.name, i18n.language)}
                </strong>
                {labels.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>{t('desk.noData')}</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {labels.slice(0, 8).map((lbl, idx) => {
                      const val = Number(values[idx] || 0);
                      const pct = Math.min(100, Math.round((Math.abs(val) / maxVal) * 100));
                      return (
                        <div key={`${lbl}-${idx}`} style={{ fontSize: 12 }}>
                          <div className="row-between" style={{ marginBottom: 2 }}>
                            <span style={{ color: 'var(--text-muted)' }}>{lbl}</span>
                            <strong>{val}</strong>
                          </div>
                          <div style={{ height: 6, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: 'var(--brand)' }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ListImageView({
  doctype,
  meta,
  docs,
  titleField,
  selectedSet,
  onToggleSelect,
  onOpenDoc,
  pageSize,
  pageSizes,
  onChangePageSize,
  hasMore,
  loadingMore,
  onLoadMore,
}) {
  const { t, i18n } = useTranslation();
  const imageField = meta?.image_field || 'image';

  if (docs.length === 0) {
    return (
      <div className="erp-card" style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
        {t('common.noData')}
      </div>
    );
  }

  return (
    <div className="erp-card" style={{ padding: 14 }}>
      <div className="dlv-image-grid">
        {docs.map((row) => {
          const title = row[titleField] || row.customer_name || row.name;
          const imgPath = row[imageField] || row.image;
          const subtitle =
            doctype === 'Customer'
              ? row.customer_type || row.customer_group || ''
              : row.status || row.modified?.slice(0, 10) || '';
          const checked = selectedSet.has(row.name);

          return (
            <div key={row.name} className="dlv-image-card" onClick={() => onOpenDoc?.(row.name)}>
              <div className="dlv-image-box">
                <input
                  type="checkbox"
                  className="dlv-image-check"
                  checked={checked}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => onToggleSelect?.(row.name)}
                />
                {imgPath ? (
                  <img src={resolveFileUrl(imgPath)} alt={title} loading="lazy" />
                ) : (
                  <span className="dlv-image-initials">{getInitials(title)}</span>
                )}
              </div>
              <div className="dlv-image-title" title={title}>
                {title}
              </div>
              {subtitle && (
                <div className="dlv-image-subtitle">
                  {translateErpLabel(subtitle, i18n.language)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="doclist-pagination-footer">
        <div className="doclist-pagesize-group">
          {pageSizes.map((size) => (
            <button
              key={size}
              type="button"
              className={`doclist-pagesize-btn ${pageSize === size ? 'active' : ''}`}
              onClick={() => onChangePageSize?.(size)}
            >
              {size}
            </button>
          ))}
        </div>
        {hasMore && (
          <button
            type="button"
            className="btn btn-outline btn-sm doclist-loadmore-btn"
            onClick={onLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? t('common.loading') : t('common.loadMore')}
          </button>
        )}
      </div>
    </div>
  );
}

export function ListKanbanView({ doctype, board, filters, onOpenDoc }) {
  const { t, i18n } = useTranslation();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const fieldName = board?.field_name || (doctype === 'Customer' ? 'customer_type' : 'status');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchKanbanColumnDocs(doctype, { fieldName, filters })
      .then((data) => {
        if (active) setRows(data || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [doctype, fieldName, filters]);

  const columns = useMemo(() => {
    const groups = new Map();
    rows.forEach((r) => {
      const key = String(r[fieldName] || t('common.all'));
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    });
    return Array.from(groups.entries());
  }, [rows, fieldName, t]);

  if (loading) {
    return (
      <div className="erp-card" style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>
        {t('common.loading')}
      </div>
    );
  }

  return (
    <div className="dlv-kanban-board">
      {columns.length === 0 ? (
        <div className="erp-card" style={{ padding: 24, textAlign: 'center', width: '100%' }}>
          {t('common.noData')}
        </div>
      ) : (
        columns.map(([colName, items]) => (
          <div key={colName} className="dlv-kanban-col">
            <div className="dlv-kanban-col-head">
              <strong>{translateErpLabel(colName, i18n.language)}</strong>
              <span className="badge badge-neutral">{items.length}</span>
            </div>
            <div className="dlv-kanban-cards">
              {items.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  className="dlv-kanban-card"
                  onClick={() => onOpenDoc?.(item.name)}
                >
                  <strong>{item.customer_name || item.name}</strong>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{item.name}</span>
                </button>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

export function ListReportView({ doctype, meta, docs, fields, onOpenDoc }) {
  const { i18n } = useTranslation();
  return (
    <div className="erp-card" style={{ padding: 0, overflow: 'hidden' }}>
      <div className="erp-table-wrap">
        <table className="erp-table">
          <thead>
            <tr>
              {fields.map((f) => {
                const df = (meta?.fields || []).find((m) => m.fieldname === f);
                const rawLabel =
                  doctype === 'Customer' && f === 'default_currency'
                    ? 'Billing Currency'
                    : f === 'name'
                    ? 'ID'
                    : df?.label || f.replace(/_/g, ' ');
                return <th key={f}>{translateErpLabel(rawLabel, i18n.language)}</th>;
              })}
            </tr>
          </thead>
          <tbody>
            {docs.map((row) => (
              <tr key={row.name} style={{ cursor: 'pointer' }} onClick={() => onOpenDoc?.(row.name)}>
                {fields.map((f) => {
                  const df = (meta?.fields || []).find((m) => m.fieldname === f);
                  return <td key={f}>{formatListCell(row[f], df?.fieldtype, row)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function QuickFiltersModal({ doctype, meta, currentFields, onClose, onSaved }) {
  const { t, i18n } = useTranslation();
  const candidates = useMemo(() => {
    const out = [{ fieldname: 'name', label: 'ID' }];
    (meta?.fields || []).forEach((f) => {
      if (
        !['Section Break', 'Column Break', 'Tab Break', 'HTML', 'Table', 'Button', 'Attach Image'].includes(
          f.fieldtype
        ) &&
        f.fieldname
      ) {
        out.push({
          fieldname: f.fieldname,
          label:
            doctype === 'Customer' && f.fieldname === 'default_currency'
              ? 'Billing Currency'
              : f.label || f.fieldname,
        });
      }
    });
    return out;
  }, [meta, doctype]);

  const [selected, setSelected] = useState(() => new Set(currentFields || []));
  const [saving, setSaving] = useState(false);

  function toggleField(fn) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(fn)) next.delete(fn);
      else next.add(fn);
      return next;
    });
  }

  async function handleSave() {
    setSaving(true);
    try {
      const nextList = Array.from(selected);
      await saveUserQuickFilters(doctype, nextList);
      onSaved?.(nextList);
      onClose?.();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="qe-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('listTools.customizeQuickFilters')}</h3>
          <button type="button" className="qe-close-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="qe-body" style={{ maxHeight: 360, overflowY: 'auto' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {candidates.map((c) => (
              <label key={c.fieldname} className="diw-checkbox-label" style={{ padding: '4px 2px' }}>
                <input
                  type="checkbox"
                  checked={selected.has(c.fieldname)}
                  onChange={() => toggleField(c.fieldname)}
                />
                <span>{translateErpLabel(c.label, i18n.language)}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="qe-footer">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSave} disabled={saving}>
            {saving ? t('common.saving') : t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ListSettingsModal({ doctype, onClose, onSaved }) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({
    disable_count: 0,
    disable_comment_count: 0,
    disable_sidebar_stats: 0,
    disable_auto_refresh: 0,
    fields: [],
  });

  useEffect(() => {
    let active = true;
    fetchListViewSettings(doctype)
      .then((res) => {
        if (active) setSettings(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [doctype]);

  async function handleSave() {
    setSaving(true);
    try {
      await saveListViewSettings(doctype, settings);
      onSaved?.(settings);
      onClose?.();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="qe-modal" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('listTools.listSettings')}</h3>
          <button type="button" className="qe-close-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="qe-body">
          {loading ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>{t('common.loading')}</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                ['disable_count', t('listTools.disableCount')],
                ['disable_comment_count', t('listTools.disableCommentCount')],
                ['disable_sidebar_stats', t('listTools.disableSidebarStats')],
                ['disable_auto_refresh', t('listTools.disableAutoRefresh')],
              ].map(([key, label]) => (
                <label key={key} className="diw-checkbox-label">
                  <input
                    type="checkbox"
                    checked={Boolean(settings[key])}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, [key]: e.target.checked ? 1 : 0 }))
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          )}
        </div>
        <div className="qe-footer">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSave} disabled={saving}>
            {saving ? t('common.saving') : t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function DoctypeSettingsModal({ doctype, dtLabel, meta, onOpenFullDocType, onClose }) {
  const { t } = useTranslation();
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="qe-modal" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('listTools.settingsDoctype', { doctype: dtLabel })}</h3>
          <button type="button" className="qe-close-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="qe-body">
          <div className="qe-grid-2">
            <div>
              <div className="qe-label">{t('listTools.titleField')}</div>
              <div className="qe-input qe-input-readonly">{meta?.title_field || 'name'}</div>
            </div>
            <div>
              <div className="qe-label">{t('listTools.sortField')}</div>
              <div className="qe-input qe-input-readonly">{meta?.sort_field || 'creation'}</div>
            </div>
            <div>
              <div className="qe-label">{t('listTools.imageField')}</div>
              <div className="qe-input qe-input-readonly">{meta?.image_field || '-'}</div>
            </div>
            <div>
              <div className="qe-label">{t('listTools.moduleLabel')}</div>
              <div className="qe-input qe-input-readonly">{meta?.module || '-'}</div>
            </div>
          </div>
        </div>
        <div className="qe-footer">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            {t('common.close')}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              onClose?.();
              onOpenFullDocType?.(doctype);
            }}
          >
            {t('listTools.openDocTypeSettings')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function CreateLayoutModal({ doctype, currentFilters = [], onClose, onCreated }) {
  const { t } = useTranslation();
  const [filterName, setFilterName] = useState('');
  const [isGlobal, setIsGlobal] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSave(e) {
    e.preventDefault();
    if (!filterName.trim()) {
      setError(`${t('listTools.layoutName')} ${t('listTools.isRequired')}`);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await createListLayout(doctype, {
        filterName: filterName.trim(),
        filters: currentFilters,
        isGlobal,
      });
      onCreated?.();
      onClose?.();
    } catch (err) {
      setError(err.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="qe-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('listTools.createLayout')}</h3>
          <button type="button" className="qe-close-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSave}>
          <div className="qe-body">
            <div className="qe-field">
              <label className="qe-label">
                {t('listTools.layoutName')} <span className="qe-req">*</span>
              </label>
              <input
                type="text"
                className="qe-input"
                value={filterName}
                onChange={(e) => setFilterName(e.target.value)}
                autoFocus
              />
            </div>
            <label className="diw-checkbox-label">
              <input
                type="checkbox"
                checked={isGlobal}
                onChange={(e) => setIsGlobal(e.target.checked)}
              />
              <span>{t('listTools.globalLayout')}</span>
            </label>
            {error && <div className="error-text" style={{ marginTop: 8 }}>{error}</div>}
          </div>
          <div className="qe-footer">
            <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {saving ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ManageLayoutsModal({ layouts = [], onApply, onDeleted, onClose }) {
  const { t } = useTranslation();
  const [items, setItems] = useState(layouts);
  const [busyName, setBusyName] = useState('');

  async function handleDelete(name) {
    setBusyName(name);
    try {
      await deleteListLayout(name);
      setItems((prev) => prev.filter((l) => l.name !== name));
      onDeleted?.();
    } finally {
      setBusyName('');
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="qe-modal" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('listTools.manageLayouts')}</h3>
          <button type="button" className="qe-close-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="qe-body">
          {items.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>{t('common.noData')}</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {items.map((l) => (
                <div key={l.name} className="row-between" style={{ padding: '6px 8px', border: '1px solid var(--border)', borderRadius: 8 }}>
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', fontWeight: 600 }}
                    onClick={() => {
                      onApply?.(l);
                      onClose?.();
                    }}
                  >
                    {l.label}
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 28, height: 28, color: '#dc2626' }}
                    disabled={busyName === l.name}
                    onClick={() => handleDelete(l.name)}
                    aria-label={t('common.delete')}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="qe-footer">
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            {t('common.done')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function CreateKanbanModal({ doctype, meta, onClose, onCreated }) {
  const { t, i18n } = useTranslation();
  const fieldOptions = useMemo(() => {
    return (meta?.fields || []).filter((f) => ['Select', 'Link'].includes(f.fieldtype) && f.fieldname);
  }, [meta]);

  const [boardName, setBoardName] = useState('');
  const [fieldName, setFieldName] = useState(
    () => (fieldOptions.find((f) => f.fieldname === 'customer_type' || f.fieldname === 'status') || fieldOptions[0])?.fieldname || ''
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSave(e) {
    e.preventDefault();
    if (!boardName.trim() || !fieldName) {
      setError(t('listTools.boardAndFieldRequired'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      const board = await createKanbanBoard(doctype, { boardName: boardName.trim(), fieldName });
      onCreated?.(board);
      onClose?.();
    } catch (err) {
      setError(err.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="qe-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('listTools.createBoard')}</h3>
          <button type="button" className="qe-close-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSave}>
          <div className="qe-body">
            <div className="qe-field">
              <label className="qe-label">
                {t('listTools.boardName')} <span className="qe-req">*</span>
              </label>
              <input
                type="text"
                className="qe-input"
                value={boardName}
                onChange={(e) => setBoardName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="qe-field">
              <label className="qe-label">
                {t('listTools.fieldNameLabel')} <span className="qe-req">*</span>
              </label>
              <select
                className="qe-input qe-select"
                value={fieldName}
                onChange={(e) => setFieldName(e.target.value)}
              >
                {fieldOptions.map((f) => (
                  <option key={f.fieldname} value={f.fieldname}>
                    {translateErpLabel(f.label || f.fieldname, i18n.language)}
                  </option>
                ))}
              </select>
            </div>
            {error && <div className="error-text">{error}</div>}
          </div>
          <div className="qe-footer">
            <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {saving ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
