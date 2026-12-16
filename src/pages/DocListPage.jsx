import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import ListFilterBar, { applyFiltersAndSortLocally, buildApiFiltersFromBar } from '../components/ListFilterBar';
import WorkspacePage from './WorkspacePage';
import { deleteDoc, getDocCount, getDocTypeMeta, listDocs, pickListFields } from '../api/doctype';
import { canCreateDocType } from '../api/permissions';
import { docStatusBadge } from '../utils/formatters';
import { translateErpLabel } from '../utils/erpLabels';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../hooks/useAuth';
import { useUserPreferences } from '../hooks/useUserPreferences';
import { useLiveSync } from '../hooks/useLiveSync';

const PAGE_SIZES = [20, 100, 500, 2500];
const NO_AUTO_INTERVAL_DOCTYPES = new Set([
  'RQ Job',
  'RQ Worker',
  'Background Task',
  'Error Log',
  'Activity Log',
  'Access Log',
  'API Request Log',
  'View Log',
  'Patch Log',
  'Version',
  'Scheduled Job Log',
]);

export default function DocListPage() {
  const { doctype: rawDoctype } = useParams();
  const doctype = decodeURIComponent(rawDoctype || '');
  const { t, i18n } = useTranslation();
  const { permissions } = useAuth();
  const { prefs, updateSection } = useUserPreferences();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [meta, setMeta] = useState(null);
  const [fields, setFields] = useState(['name', 'modified']);
  const [docs, setDocs] = useState([]);
  const [totalCount, setTotalCount] = useState(null);
  const [docstatusFilter, setDocstatusFilter] = useState('ALL');
  const [stdValues, setStdValues] = useState({});
  const [advFilters, setAdvFilters] = useState([]);
  const [userSort, setUserSort] = useState(null);
  const [selectedNames, setSelectedNames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [fallbackState, setFallbackState] = useState({ doctype: '', slug: '' });
  const fallbackWorkspaceSlug = fallbackState.doctype === doctype ? fallbackState.slug : '';

  const docsRef = useRef([]);
  const errorRef = useRef('');
  const metaRef = useRef(null);
  const selectedNamesRef = useRef([]);
  docsRef.current = docs;
  errorRef.current = error;
  metaRef.current = meta;
  selectedNamesRef.current = selectedNames;

  const pageSize = prefs.lists.pageSize || 20;
  const dtLabel = translateErpLabel(doctype, i18n.language);

  useEffect(() => {
    setDocs([]);
    setTotalCount(null);
    setStdValues({});
    setAdvFilters([]);
    setDocstatusFilter('ALL');
    setUserSort(null);
  }, [doctype]);

  const searchParamsKey = searchParams.toString();
  const queryFilters = useMemo(() => {
    const list = [];
    searchParams.forEach((val, key) => {
      if (key && val) list.push([key, '=', val]);
    });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParamsKey]);

  const barFilters = useMemo(
    () => buildApiFiltersFromBar({ meta, stdValues, advFilters }),
    [meta, stdValues, advFilters]
  );
  const barFiltersKey = JSON.stringify(barFilters);

  const buildFilters = useCallback(
    (dtMeta) => {
      const filters = [...queryFilters, ...barFilters];
      if (dtMeta?.is_submittable && docstatusFilter !== 'ALL') {
        filters.push(['docstatus', '=', Number(docstatusFilter)]);
      }
      return filters;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [docstatusFilter, searchParamsKey, barFiltersKey]
  );

  const userSortField = userSort?.doctype === doctype ? userSort.field : '';
  const userSortOrder = userSort?.doctype === doctype ? userSort.order : '';

  const defaultSortField =
    meta?.sort_field && meta.sort_field !== 'idx'
      ? meta.sort_field
      : meta?.is_virtual
      ? 'creation'
      : 'modified';
  const defaultSortOrder =
    meta?.sort_field && meta.sort_field !== 'idx'
      ? (meta.sort_order || 'desc').toLowerCase()
      : 'desc';

  const activeSortField = userSortField || defaultSortField;
  const activeSortOrder = userSortOrder || defaultSortOrder;

  const resolveOrderBy = useCallback(
    (dtMeta) => {
      if (userSortField) {
        return `${userSortField} ${userSortOrder || 'desc'}`;
      }
      const isVirtual = Boolean(dtMeta?.is_virtual);
      if (dtMeta?.sort_field && dtMeta.sort_field !== 'idx') {
        return `${dtMeta.sort_field} ${(dtMeta.sort_order || 'desc').toLowerCase()}`;
      }
      return isVirtual ? 'creation desc' : 'modified desc';
    },
    [userSortField, userSortOrder]
  );

  const loadList = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const { meta: dtMeta } = await getDocTypeMeta(doctype);
      setMeta((prev) => (prev === dtMeta ? prev : dtMeta));
      setFallbackState((prev) => (!prev.doctype && !prev.slug ? prev : { doctype: '', slug: '' }));

      if (dtMeta?.issingle) {
        navigate(`/settings/${encodeURIComponent(doctype)}`, { replace: true });
        return;
      }

      const isVirtual = Boolean(dtMeta?.is_virtual);
      const orderBy = resolveOrderBy(dtMeta);
      const baseLimit = isVirtual ? Math.min(pageSize, 100) : pageSize;
      const effectiveLimit =
        silent && docsRef.current.length > baseLimit
          ? Math.min(docsRef.current.length, isVirtual ? 200 : docsRef.current.length)
          : baseLimit;

      const listFields = pickListFields(dtMeta);
      setFields(listFields);
      const filters = buildFilters(dtMeta);

      const [rawRows, rawCount] = await Promise.all([
        listDocs(doctype, {
          fields: listFields,
          filters,
          start: 0,
          limit: effectiveLimit,
          orderBy,
          isVirtual,
        }),
        getDocCount(doctype, filters, { isVirtual }),
      ]);
      const rows = doctype === 'RQ Worker' ? applyFiltersAndSortLocally(rawRows, filters, orderBy) : rawRows;
      const count = doctype === 'RQ Worker' && filters.length > 0 ? rows.length : rawCount;
      setDocs(rows);
      setTotalCount(count);
      setError('');
      if (!silent) setSelectedNames([]);
    } catch (err) {
      if (doctype === 'Background Task') {
        setFallbackState({ doctype, slug: 'system' });
        setError('');
        return;
      }
      setError(err?.message || `Unable to load ${doctype}`);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [doctype, pageSize, buildFilters, resolveOrderBy, navigate]);

  useEffect(() => {
    const timer = setTimeout(() => loadList(), 180);
    return () => clearTimeout(timer);
  }, [loadList]);

  useLiveSync((detail) => {
    if (fallbackWorkspaceSlug) return;
    if (detail?.source === 'interval') {
      if (selectedNamesRef.current.length > 0) return;
      if (errorRef.current) return;
      if (docsRef.current.length > pageSize) return;
      if (typeof window !== 'undefined' && window.scrollY > 80) return;
      if (metaRef.current?.is_virtual || NO_AUTO_INTERVAL_DOCTYPES.has(doctype)) return;
    }
    loadList({ silent: Boolean(detail?.silent) });
  });

  const handleLoadMore = async () => {
    setLoadingMore(true);
    try {
      const filters = buildFilters(meta);
      const isVirtual = Boolean(meta?.is_virtual);
      const orderBy = resolveOrderBy(meta);
      const more = await listDocs(doctype, {
        fields,
        filters,
        start: docs.length,
        limit: isVirtual ? Math.min(pageSize, 100) : pageSize,
        orderBy,
        isVirtual,
      });
      setDocs((prev) => {
        const seen = new Set(prev.map((r) => r.name));
        return [...prev, ...more.filter((m) => !seen.has(m.name))];
      });
    } catch (err) {
      setError(err?.message || t('common.loadError'));
    } finally {
      setLoadingMore(false);
    }
  };

  const titleField = meta?.title_field;

  const toggleSelect = (name) => {
    setSelectedNames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const handleBulkDelete = async () => {
    if (!selectedNames.length) return;
    if (!window.confirm(`Delete ${selectedNames.length} selected ${doctype} record(s)?`)) return;
    setError('');
    try {
      for (const nm of selectedNames) {
        await deleteDoc(doctype, nm);
      }
      await loadList();
    } catch (err) {
      setError(err?.message || 'Bulk delete failed');
    }
  };

  const extraColumns = fields.filter(
    (f) => !['name', 'modified', 'docstatus', 'status', titleField].includes(f)
  );

  const canLoadMore = totalCount !== null && docs.length < totalCount;
  const allowCreate = !meta?.in_create && canCreateDocType(permissions, doctype);

  if (fallbackWorkspaceSlug) {
    return (
      <WorkspacePage
        overrideSlug={fallbackWorkspaceSlug}
        overrideModuleId={fallbackWorkspaceSlug}
      />
    );
  }

  return (
    <AppShell title={dtLabel} subtitle={translateErpLabel(meta?.module || 'Akuren ERP', i18n.language)}>
      <div className="stack-md">
        <div className="erp-card erp-card-amber doclist-top-card">
          <div className="row-between doclist-header-row" style={{ marginBottom: 8 }}>
            <div className="doclist-title-group">
              <strong className="doclist-title">{dtLabel}</strong>
              {prefs.lists.showViewSwitcher && (
                <span className="badge badge-neutral doclist-view-badge">{t('desk.listView')}</span>
              )}
              <span style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                {totalCount !== null ? `${docs.length} / ${totalCount}` : docs.length}
              </span>
            </div>

            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
              {selectedNames.length > 0 && (
                <button type="button" className="btn btn-danger btn-sm" onClick={handleBulkDelete}>
                  <Trash2 size={14} /> ({selectedNames.length})
                </button>
              )}
              <button
                type="button"
                className="icon-btn"
                style={{ width: 32, height: 32 }}
                onClick={() => loadList()}
                disabled={loading}
                title={t('common.refresh')}
              >
                <RefreshCw size={15} className={loading ? 'spin' : undefined} />
              </button>
              {allowCreate && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ minHeight: 32, padding: '0 10px' }}
                  onClick={() => {
                    const qs = searchParams.toString();
                    navigate(`/doctype/${encodeURIComponent(doctype)}/new${qs ? `?${qs}` : ''}`);
                  }}
                >
                  <Plus size={15} />
                  <span className="doclist-add-full">
                    {t('common.add')} {dtLabel}
                  </span>
                  <span className="doclist-add-short">{t('common.add')}</span>
                </button>
              )}
            </div>
          </div>

          {queryFilters.length > 0 && (
            <div className="chip-row" style={{ marginBottom: 10 }}>
              {queryFilters.map(([key, , val]) => (
                <button
                  key={key}
                  type="button"
                  className="chip active"
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    next.delete(key);
                    setSearchParams(next);
                  }}
                >
                  {key}: {val} ×
                </button>
              ))}
            </div>
          )}

          <div style={{ marginBottom: meta?.is_submittable ? 10 : 0 }}>
            <ListFilterBar
              doctype={doctype}
              meta={meta}
              stdValues={stdValues}
              onStdChange={(fieldname, nextVal) =>
                setStdValues((prev) => ({ ...prev, [fieldname]: nextVal }))
              }
              advFilters={advFilters}
              onAdvChange={setAdvFilters}
              sortField={activeSortField}
              sortOrder={activeSortOrder}
              onSortChange={(nextField, nextOrder) =>
                setUserSort({ doctype, field: nextField, order: nextOrder })
              }
              onClearAll={() => {
                setStdValues({});
                setAdvFilters([]);
                setDocstatusFilter('ALL');
              }}
            />
          </div>

          {meta?.is_submittable ? (
            <div className="chip-row">
              {[
                { val: 'ALL', label: t('common.all') },
                { val: '0', label: t('status.draft') },
                { val: '1', label: t('status.submitted') },
                { val: '2', label: t('status.cancelled') },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  className={`chip ${docstatusFilter === opt.val ? 'active' : ''}`}
                  onClick={() => setDocstatusFilter(opt.val)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {error && <div className="banner banner-danger">{error}</div>}

        {loading && docs.length === 0 ? (
          <AkurenLoader size="md" label={t('common.loading')} />
        ) : docs.length === 0 ? (
          <div className="erp-card center-state">
            <span>{t('common.noRecords')}</span>
            {allowCreate && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => navigate(`/doctype/${encodeURIComponent(doctype)}/new`)}
              >
                <Plus size={15} /> {t('common.add')} {dtLabel}
              </button>
            )}
          </div>
        ) : (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table">
              <thead>
                <tr>
                  {prefs.lists.allowBulkActions && (
                    <th style={{ width: 38 }}>
                      <input
                        type="checkbox"
                        checked={docs.length > 0 && selectedNames.length === docs.length}
                        onChange={(e) =>
                          setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                        }
                      />
                    </th>
                  )}
                  <th>{translateErpLabel('ID', i18n.language)}</th>
                  {extraColumns.map((col) => (
                    <th key={col}>{translateErpLabel(col.replace(/_/g, ' '), i18n.language)}</th>
                  ))}
                  {(meta?.is_submittable || fields.includes('status')) && (
                    <th>{translateErpLabel('Status', i18n.language)}</th>
                  )}
                  <th>{translateErpLabel('Modified', i18n.language)}</th>
                </tr>
              </thead>
              <tbody>
                {docs.map((row) => {
                  const displayTitle = (titleField && row[titleField]) || row.name;
                  const badge = meta?.is_submittable
                    ? docStatusBadge(row.docstatus)
                    : row.status
                    ? { labelText: translateErpLabel(row.status, i18n.language), className: 'badge-info' }
                    : null;

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td>
                        <strong>{displayTitle}</strong>
                        {titleField && row[titleField] && row[titleField] !== row.name && (
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {row.name}
                          </div>
                        )}
                      </td>
                      {extraColumns.map((k) => (
                        <td key={k}>
                          {row[k] !== undefined && row[k] !== null && row[k] !== ''
                            ? String(row[k])
                            : '—'}
                        </td>
                      ))}
                      {(meta?.is_submittable || fields.includes('status')) && (
                        <td>
                          {badge ? (
                            <span className={`badge ${badge.className}`}>
                              {badge.labelKey ? t(badge.labelKey) : badge.labelText}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      )}
                      <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                        {String(row.modified || '').slice(0, 16)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="erp-card row-between" style={{ padding: '8px 12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            {PAGE_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                className={`chip ${pageSize === sz ? 'active' : ''}`}
                style={{ minHeight: 28, fontSize: 12 }}
                onClick={() => updateSection('lists', { pageSize: sz })}
              >
                {sz}
              </button>
            ))}
          </div>

          {canLoadMore && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={loadingMore}
              onClick={handleLoadMore}
            >
              {loadingMore
                ? t('common.loading')
                : `${t('common.loadMore')} (${docs.length}/${totalCount})`}
            </button>
          )}
        </div>
      </div>
    </AppShell>
  );
}
