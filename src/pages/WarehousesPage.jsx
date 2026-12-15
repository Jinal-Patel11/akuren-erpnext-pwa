import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Boxes, Search } from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import { fetchWarehouseBins, fetchWarehouses } from '../api/warehouses';
import {
  fetchItemGroups,
  fetchItemMetaByCodes,
  resolveItemGroupDescendants,
} from '../api/items';
import { formatQty } from '../utils/formatters';
import { useLiveSync } from '../hooks/useLiveSync';

export default function WarehousesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [warehouses, setWarehouses] = useState([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [itemGroups, setItemGroups] = useState([]);
  const [bins, setBins] = useState([]);
  const [itemMeta, setItemMeta] = useState({});
  const [filterText, setFilterText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncTick, setSyncTick] = useState(0);
  const silentSyncRef = React.useRef(false);

  useLiveSync((detail) => {
    silentSyncRef.current = Boolean(detail?.silent);
    setSyncTick((n) => n + 1);
  });

  useEffect(() => {
    fetchWarehouses({ includeGroups: true })
      .then((list) => setWarehouses(list))
      .catch((err) => setError(err?.message || t('common.loadError')));
    fetchItemGroups()
      .then((list) => setItemGroups(list))
      .catch(() => {});
  }, [syncTick, t]);

  useEffect(() => {
    let active = true;
    const isSilent = silentSyncRef.current;
    silentSyncRef.current = false;
    if (!isSilent) setLoading(true);
    fetchWarehouseBins(selectedWarehouse)
      .then(async (list) => {
        if (!active) return;
        setBins(list);
        const metaMap = await fetchItemMetaByCodes(list.map((b) => b.item_code));
        if (active) setItemMeta(metaMap);
      })
      .catch((err) => active && setError(err?.message || t('common.loadError')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [selectedWarehouse, syncTick, t]);

  const categoryOptions = useMemo(() => {
    const names = new Set();
    (itemGroups || []).forEach((g) => {
      if (g?.name && (g.name !== 'All Item Groups' || itemGroups.length === 1)) {
        names.add(g.name);
      }
    });
    Object.values(itemMeta).forEach((m) => {
      if (m?.item_group) names.add(m.item_group);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [itemGroups, itemMeta]);

  const filteredBins = useMemo(() => {
    const allowedGroups =
      selectedCategory && selectedCategory !== 'ALL'
        ? new Set(resolveItemGroupDescendants(selectedCategory, itemGroups))
        : null;

    return bins.filter((b) => {
      const meta = itemMeta[b.item_code];
      const grp = meta?.item_group || '';
      if (allowedGroups && !allowedGroups.has(grp)) return false;
      if (!filterText.trim()) return true;
      const q = filterText.toLowerCase();
      return (
        b.item_code.toLowerCase().includes(q) ||
        (meta?.item_name || '').toLowerCase().includes(q) ||
        grp.toLowerCase().includes(q) ||
        b.warehouse.toLowerCase().includes(q)
      );
    });
  }, [bins, itemMeta, itemGroups, selectedCategory, filterText]);

  const totalFilteredQty = useMemo(
    () => filteredBins.reduce((sum, b) => sum + Number(b.actual_qty || 0), 0),
    [filteredBins]
  );

  return (
    <AppShell title={t('warehouses.title')} showBack>
      <div className="stack-md">
        <div className="erp-card erp-card-amber stack-sm">
          <div className="form-group" style={{ marginBottom: 8 }}>
            <label className="form-label">{t('warehouses.selectWarehouse')}</label>
            <select
              className="form-select"
              value={selectedWarehouse}
              onChange={(e) => setSelectedWarehouse(e.target.value)}
            >
              <option value="ALL">{t('common.all')}</option>
              {warehouses.map((w) => (
                <option key={w.name} value={w.name}>
                  {w.is_group ? `[Group] ${w.name}` : w.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 8 }}>
            <label className="form-label">{t('reports.categoryFilter')}</label>
            <select
              className="form-select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="ALL">{t('common.all')}</option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="input-with-icon">
            <input
              type="text"
              className="form-input"
              placeholder={t('warehouses.filterBinPlaceholder')}
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              style={{ paddingRight: 40 }}
            />
            <span className="input-icon-btn">
              <Search size={18} />
            </span>
          </div>

          {!loading && (
            <div className="row-between" style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
              <span>
                <strong>{filteredBins.length}</strong> {t('dashboard.itemsLabel')}
                {selectedCategory !== 'ALL' ? ` · ${selectedCategory}` : ''}
              </span>
              <span>
                {t('stock.qty')}: <strong>{formatQty(totalFilteredQty)}</strong>
              </span>
            </div>
          )}
        </div>

        {error && <div className="banner banner-danger">{error}</div>}

        {loading ? (
          <AkurenLoader size="md" label={t('common.loading')} />
        ) : filteredBins.length === 0 ? (
          <div className="erp-card center-state">
            <Boxes size={30} />
            <span>{t('common.noRecords')}</span>
          </div>
        ) : (
          <div className="stack-sm">
            {filteredBins.map((b) => {
              const meta = itemMeta[b.item_code];
              return (
                <button
                  key={b.name}
                  type="button"
                  className="erp-card"
                  onClick={() => navigate(`/parts/${encodeURIComponent(b.item_code)}`)}
                  style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
                >
                  <div className="row-between">
                    <strong>{b.item_code}</strong>
                    <span
                      className={`badge ${
                        Number(b.actual_qty) > 0 ? 'badge-success' : 'badge-danger'
                      }`}
                    >
                      {formatQty(b.actual_qty)} {b.stock_uom || ''}
                    </span>
                  </div>
                  {meta?.item_name && (
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        marginTop: 3,
                      }}
                    >
                      {meta.item_name}
                    </div>
                  )}
                  <div
                    className="row-between"
                    style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}
                  >
                    <span>{b.warehouse}</span>
                    {meta?.item_group && (
                      <span className="badge badge-neutral">{meta.item_group}</span>
                    )}
                  </div>
                  <div
                    className="row-between"
                    style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}
                  >
                    <span>Reserved: {formatQty(b.reserved_qty)}</span>
                    <span>Ordered: {formatQty(b.ordered_qty)}</span>
                    <span>Projected: {formatQty(b.projected_qty)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
