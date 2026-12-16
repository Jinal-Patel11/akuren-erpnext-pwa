import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layers, List, Package, Plus, QrCode, Search } from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import BarcodeScannerModal from '../components/BarcodeScannerModal';
import ListFilterBar, { buildApiFiltersFromBar } from '../components/ListFilterBar';
import { getDocCount, getDocTypeMeta } from '../api/doctype';
import {
  fetchCategoryBifurcationSummary,
  fetchItemGroups,
  fetchItemStockTotals,
  fetchItems,
  fetchTotalItemCount,
  lookupItemByBarcode,
  resolveItemGroupDescendants,
} from '../api/items';
import { resolveFileUrl } from '../api/client';
import { formatQty } from '../utils/formatters';
import { useLiveSync } from '../hooks/useLiveSync';

const PAGE_SIZES = [50, 100, 500, 2500];

export default function PartsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState(() => searchParams.get('group') || 'ALL');
  const [viewMode, setViewMode] = useState('list');
  const [groups, setGroups] = useState([]);
  const [countsByGroup, setCountsByGroup] = useState({});
  const [items, setItems] = useState([]);
  const [stockTotals, setStockTotals] = useState({ byItem: {}, available: false });
  const [totalCount, setTotalCount] = useState(null);
  const [pageSize, setPageSize] = useState(100);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [syncTick, setSyncTick] = useState(0);
  const [itemDocMeta, setItemDocMeta] = useState(null);
  const [stdValues, setStdValues] = useState({});
  const [advFilters, setAdvFilters] = useState([]);
  const [sortField, setSortField] = useState('modified');
  const [sortOrder, setSortOrder] = useState('desc');
  const [filteredCount, setFilteredCount] = useState(null);
  const silentSyncRef = React.useRef(false);

  useEffect(() => {
    getDocTypeMeta('Item')
      .then((res) => setItemDocMeta(res?.meta || null))
      .catch(() => {});
  }, []);

  const barFilters = useMemo(
    () => buildApiFiltersFromBar({ meta: itemDocMeta, stdValues, advFilters }),
    [itemDocMeta, stdValues, advFilters]
  );
  const barFiltersKey = JSON.stringify(barFilters);

  const activeOrderBy = `${sortField} ${sortOrder}`;

  const paramGroup = searchParams.get('group') || 'ALL';
  useEffect(() => {
    setSelectedGroup(paramGroup);
  }, [paramGroup]);

  const handleSelectGroup = (grp) => {
    setSelectedGroup(grp);
    setStdValues((prev) => {
      if (!prev.item_group) return prev;
      const next = { ...prev };
      delete next.item_group;
      return next;
    });
    if (!grp || grp === 'ALL') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ group: grp }, { replace: true });
    }
  };

  useLiveSync((detail) => {
    silentSyncRef.current = Boolean(detail?.silent);
    setSyncTick((n) => n + 1);
  });

  useEffect(() => {
    let active = true;
    fetchCategoryBifurcationSummary()
      .then((summary) => {
        if (!active) return;
        setGroups(summary.groups || []);
        setCountsByGroup(summary.countsByGroup || {});
        setTotalCount(summary.totalItems ?? null);
        if (summary.stockTotals) setStockTotals(summary.stockTotals);
      })
      .catch(() => {
        if (!active) return;
        fetchItemGroups().then((list) => active && setGroups(list)).catch(() => active && setGroups([]));
        fetchTotalItemCount().then((cnt) => active && setTotalCount(cnt)).catch(() => {});
        fetchItemStockTotals().then((res) => active && setStockTotals(res)).catch(() => {});
      });
    return () => {
      active = false;
    };
  }, [syncTick]);

  const targetGroupKey = useMemo(() => {
    if (!selectedGroup || selectedGroup === 'ALL') return 'ALL';
    return resolveItemGroupDescendants(selectedGroup, groups).join(',');
  }, [selectedGroup, groups]);

  useEffect(() => {
    let active = true;
    const isSilent = silentSyncRef.current;
    silentSyncRef.current = false;
    const timer = setTimeout(async () => {
      if (!isSilent) setLoading(true);
      setError('');
      try {
        const list = await fetchItems({
          search,
          itemGroup: selectedGroup,
          itemGroups: groups,
          extraFilters: barFilters,
          orderBy: activeOrderBy,
          start: 0,
          limit: pageSize,
        });
        if (active) setItems(list);
        if (barFilters.length > 0 || search.trim()) {
          const countFilters = barFilters.some((f) => f[0] === 'disabled')
            ? [...barFilters]
            : [['disabled', '=', 0], ...barFilters];
          if (selectedGroup && selectedGroup !== 'ALL') {
            const targetGroups = resolveItemGroupDescendants(selectedGroup, groups);
            if (targetGroups.length > 1) countFilters.push(['item_group', 'in', targetGroups]);
            else countFilters.push(['item_group', '=', selectedGroup]);
          }
          const cnt = search.trim() ? null : await getDocCount('Item', countFilters);
          if (active) setFilteredCount(cnt);
        } else if (active) {
          setFilteredCount(null);
        }
      } catch (err) {
        if (active) setError(err?.message || t('common.loadError'));
      } finally {
        if (active) setLoading(false);
      }
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, targetGroupKey, pageSize, syncTick, barFiltersKey, activeOrderBy, t]);

  const handleLoadMore = async () => {
    setLoadingMore(true);
    try {
      const more = await fetchItems({
        search,
        itemGroup: selectedGroup,
        itemGroups: groups,
        extraFilters: barFilters,
        orderBy: activeOrderBy,
        start: items.length,
        limit: pageSize,
      });
      setItems((prev) => {
        const seen = new Set(prev.map((p) => p.item_code));
        return [...prev, ...more.filter((m) => !seen.has(m.item_code))];
      });
    } catch (err) {
      setError(err?.message || t('common.loadError'));
    } finally {
      setLoadingMore(false);
    }
  };

  const handleBarcodeDetected = async (code) => {
    setScannerOpen(false);
    setSearch(code);
    try {
      const matched = await lookupItemByBarcode(code);
      if (matched?.item_code) {
        navigate(`/parts/${encodeURIComponent(matched.item_code)}`);
      }
    } catch {
      // Keep search text populated
    }
  };

  const visibleGroups = useMemo(() => {
    const filtered = (groups || []).filter(
      (grp) => grp?.name && (grp.name !== 'All Item Groups' || groups.length === 1)
    );
    if (selectedGroup && selectedGroup !== 'ALL' && !filtered.some((g) => g.name === selectedGroup)) {
      filtered.unshift({ name: selectedGroup });
    }
    return filtered;
  }, [groups, selectedGroup]);

  const activeGroupTotal =
    filteredCount !== null
      ? filteredCount
      : selectedGroup === 'ALL'
      ? totalCount
      : countsByGroup[selectedGroup] !== undefined
      ? countsByGroup[selectedGroup]
      : null;

  const canLoadMore =
    !search.trim() &&
    activeGroupTotal !== null &&
    items.length < activeGroupTotal;

  const groupedSections = useMemo(() => {
    const sectionMap = new Map();
    items.forEach((item) => {
      const key = item.item_group || t('parts.uncategorized');
      if (!sectionMap.has(key)) {
        sectionMap.set(key, { name: key, items: [], totalQty: 0 });
      }
      const sec = sectionMap.get(key);
      sec.items.push(item);
      if (stockTotals.available && item.is_stock_item !== 0) {
        sec.totalQty += Number(stockTotals.byItem[item.item_code] ?? 0);
      }
    });
    return Array.from(sectionMap.values()).sort(
      (a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name)
    );
  }, [items, stockTotals, t]);

  const renderItemCard = (item) => (
    <button
      key={item.item_code}
      type="button"
      className="erp-card"
      onClick={() => navigate(`/parts/${encodeURIComponent(item.item_code)}`)}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        textAlign: 'left',
        cursor: 'pointer',
        width: '100%',
      }}
    >
      {item.image ? (
        <img
          src={resolveFileUrl(item.image)}
          alt={item.item_name}
          style={{
            width: 54,
            height: 54,
            borderRadius: 8,
            objectFit: 'cover',
            border: '1px solid var(--border-color)',
            flexShrink: 0,
          }}
        />
      ) : (
        <div
          style={{
            width: 54,
            height: 54,
            borderRadius: 8,
            background: 'var(--bg-subtle)',
            border: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-muted)',
            flexShrink: 0,
          }}
        >
          <Package size={22} />
        </div>
      )}

      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="row-between" style={{ gap: 8 }}>
          <strong
            style={{
              fontSize: 15,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {item.item_name}
          </strong>
          {(() => {
            const canShowQty = stockTotals.available && item.is_stock_item !== 0;
            if (!canShowQty) {
              return (
                <span className="badge badge-neutral" style={{ flexShrink: 0 }}>
                  {item.stock_uom}
                </span>
              );
            }
            const qty = Number(stockTotals.byItem[item.item_code] ?? 0);
            const lowThreshold =
              Number(item.safety_stock) > 0 ? Number(item.safety_stock) : 5;
            const badgeClass = qty <= lowThreshold ? 'badge-danger' : 'badge-success';
            return (
              <span className={`badge ${badgeClass}`} style={{ flexShrink: 0 }}>
                {formatQty(qty)} {item.stock_uom || ''}
              </span>
            );
          })()}
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
          {item.item_code}
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
          {item.item_group}
        </div>
      </div>
    </button>
  );

  return (
    <AppShell
      title={t('parts.title')}
      subtitle={
        activeGroupTotal !== null
          ? `${items.length} of ${activeGroupTotal}${selectedGroup !== 'ALL' ? ` · ${selectedGroup}` : ''}`
          : undefined
      }
    >
      <div className="stack-md">
        <div className="erp-card">
          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            <div className="input-with-icon" style={{ flex: 1 }}>
              <input
                type="text"
                className="form-input"
                placeholder={t('parts.searchPlaceholder')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ paddingRight: 40 }}
              />
              <span className="input-icon-btn">
                <Search size={18} />
              </span>
            </div>

            <button
              type="button"
              className="btn btn-amber"
              style={{ width: 46, padding: 0 }}
              onClick={() => setScannerOpen(true)}
              aria-label={t('nav.scan')}
            >
              <QrCode size={20} />
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate('/parts/new')}
            >
              <Plus size={18} />
              <span>{t('common.new')}</span>
            </button>
          </div>

          <div style={{ marginBottom: 10 }}>
            <ListFilterBar
              doctype="Item"
              meta={itemDocMeta}
              stdValues={stdValues}
              onStdChange={(fieldname, nextVal) => {
                setStdValues((prev) => ({ ...prev, [fieldname]: nextVal }));
                if (fieldname === 'item_group' && nextVal?.value) {
                  setSelectedGroup('ALL');
                  setSearchParams({}, { replace: true });
                }
              }}
              advFilters={advFilters}
              onAdvChange={setAdvFilters}
              sortField={sortField}
              sortOrder={sortOrder}
              onSortChange={(nextField, nextOrder) => {
                setSortField(nextField);
                setSortOrder(nextOrder);
              }}
              onClearAll={() => {
                setStdValues({});
                setAdvFilters([]);
                handleSelectGroup('ALL');
              }}
            />
          </div>

          <div className="chip-row" style={{ marginBottom: 8 }}>
            <button
              type="button"
              className={`chip ${selectedGroup === 'ALL' ? 'active' : ''}`}
              onClick={() => handleSelectGroup('ALL')}
            >
              {totalCount !== null ? `${t('common.all')} (${totalCount})` : t('common.all')}
            </button>
            {visibleGroups.map((grp) => (
              <button
                key={grp.name}
                type="button"
                className={`chip ${selectedGroup === grp.name ? 'active' : ''}`}
                onClick={() => handleSelectGroup(grp.name)}
              >
                {countsByGroup[grp.name] !== undefined
                  ? `${grp.name} (${countsByGroup[grp.name]})`
                  : grp.name}
              </button>
            ))}
          </div>

          <div className="row-between" style={{ fontSize: 12, color: 'var(--text-muted)', flexWrap: 'wrap', gap: 8 }}>
            <span>
              {activeGroupTotal !== null
                ? `${items.length} / ${activeGroupTotal} ${t('nav.parts')}`
                : `${items.length} ${t('nav.parts')}`}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className={`chip ${viewMode === 'list' ? 'active' : ''}`}
                  style={{ minHeight: 26, padding: '0 8px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  onClick={() => setViewMode('list')}
                >
                  <List size={12} />
                  <span>{t('parts.listView')}</span>
                </button>
                <button
                  type="button"
                  className={`chip ${viewMode === 'grouped' ? 'active' : ''}`}
                  style={{ minHeight: 26, padding: '0 8px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  onClick={() => setViewMode('grouped')}
                >
                  <Layers size={12} />
                  <span>{t('parts.byCategory')}</span>
                </button>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                {PAGE_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    className={`chip ${pageSize === sz ? 'active' : ''}`}
                    style={{ minHeight: 26, padding: '0 8px', fontSize: 11.5 }}
                    onClick={() => setPageSize(sz)}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {error && <div className="banner banner-danger">{error}</div>}

        {loading ? (
          <AkurenLoader size="md" label={t('common.loading')} />
        ) : items.length === 0 ? (
          <div className="erp-card center-state">
            <Package size={32} />
            <div>{t('common.noRecords')}</div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => navigate('/parts/new')}
            >
              <Plus size={16} />
              {t('parts.createTitle')}
            </button>
          </div>
        ) : (
          <div className="stack-md">
            {viewMode === 'grouped' ? (
              groupedSections.map((sec) => (
                <div key={sec.name} className="stack-sm">
                  <div
                    className="row-between"
                    style={{
                      padding: '6px 10px',
                      borderRadius: 8,
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <strong style={{ fontSize: 13, color: 'var(--akuren-maroon)' }}>
                      {sec.name}
                    </strong>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <span className="badge badge-info">
                        {sec.items.length} {t('dashboard.itemsLabel')}
                      </span>
                      {stockTotals.available && (
                        <span className="badge badge-neutral">
                          {t('stock.qty')}: {formatQty(sec.totalQty)}
                        </span>
                      )}
                    </div>
                  </div>
                  {sec.items.map(renderItemCard)}
                </div>
              ))
            ) : (
              <div className="stack-sm">{items.map(renderItemCard)}</div>
            )}

            {canLoadMore && (
              <button
                type="button"
                className="btn btn-secondary btn-block"
                disabled={loadingMore}
                onClick={handleLoadMore}
              >
                {loadingMore ? t('common.loading') : `${t('common.loadMore')} (${items.length}/${activeGroupTotal})`}
              </button>
            )}
          </div>
        )}
      </div>

      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={handleBarcodeDetected}
      />
    </AppShell>
  );
}
