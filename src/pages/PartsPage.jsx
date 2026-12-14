import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Package, Plus, QrCode, Search } from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import BarcodeScannerModal from '../components/BarcodeScannerModal';
import {
  fetchItemGroups,
  fetchItemStockTotals,
  fetchItems,
  fetchTotalItemCount,
  lookupItemByBarcode,
} from '../api/items';
import { resolveFileUrl } from '../api/client';
import { formatQty } from '../utils/formatters';
import { useLiveSync } from '../hooks/useLiveSync';

const PAGE_SIZES = [50, 100, 500, 2500];

export default function PartsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('ALL');
  const [groups, setGroups] = useState([]);
  const [items, setItems] = useState([]);
  const [stockTotals, setStockTotals] = useState({ byItem: {}, available: false });
  const [totalCount, setTotalCount] = useState(null);
  const [pageSize, setPageSize] = useState(100);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [syncTick, setSyncTick] = useState(0);
  const silentSyncRef = React.useRef(false);

  useLiveSync((detail) => {
    silentSyncRef.current = Boolean(detail?.silent);
    setSyncTick((n) => n + 1);
  });

  useEffect(() => {
    let active = true;
    fetchItemGroups().then((list) => active && setGroups(list)).catch(() => active && setGroups([]));
    fetchTotalItemCount().then((cnt) => active && setTotalCount(cnt)).catch(() => {});
    fetchItemStockTotals().then((res) => active && setStockTotals(res)).catch(() => {});
    return () => {
      active = false;
    };
  }, [syncTick]);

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
          start: 0,
          limit: pageSize,
        });
        if (active) setItems(list);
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
  }, [search, selectedGroup, pageSize, syncTick, t]);

  const handleLoadMore = async () => {
    setLoadingMore(true);
    try {
      const more = await fetchItems({
        search,
        itemGroup: selectedGroup,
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

  const canLoadMore =
    !search.trim() &&
    selectedGroup === 'ALL' &&
    totalCount !== null &&
    items.length < totalCount;

  return (
    <AppShell
      title={t('parts.title')}
      subtitle={totalCount !== null ? `${items.length} of ${totalCount}` : undefined}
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

          <div className="chip-row" style={{ marginBottom: 8 }}>
            <button
              type="button"
              className={`chip ${selectedGroup === 'ALL' ? 'active' : ''}`}
              onClick={() => setSelectedGroup('ALL')}
            >
              {t('common.all')}
            </button>
            {groups.map((grp) => (
              <button
                key={grp.name}
                type="button"
                className={`chip ${selectedGroup === grp.name ? 'active' : ''}`}
                onClick={() => setSelectedGroup(grp.name)}
              >
                {grp.name}
              </button>
            ))}
          </div>

          <div className="row-between" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            <span>
              {totalCount !== null
                ? `${items.length} / ${totalCount} ${t('nav.parts')}`
                : `${items.length} ${t('nav.parts')}`}
            </span>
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
          <div className="stack-sm">
            {items.map((item) => (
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
            ))}

            {canLoadMore && (
              <button
                type="button"
                className="btn btn-secondary btn-block"
                disabled={loadingMore}
                onClick={handleLoadMore}
              >
                {loadingMore ? t('common.loading') : `${t('common.loadMore')} (${items.length}/${totalCount})`}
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
