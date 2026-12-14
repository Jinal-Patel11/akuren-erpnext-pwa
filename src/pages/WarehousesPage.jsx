import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Boxes, Search } from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import { fetchWarehouseBins, fetchWarehouses } from '../api/warehouses';
import { fetchItemNamesByCodes } from '../api/items';
import { formatQty } from '../utils/formatters';
import { useLiveSync } from '../hooks/useLiveSync';

export default function WarehousesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [warehouses, setWarehouses] = useState([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState('ALL');
  const [bins, setBins] = useState([]);
  const [itemNames, setItemNames] = useState({});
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
        const namesMap = await fetchItemNamesByCodes(list.map((b) => b.item_code));
        if (active) setItemNames(namesMap);
      })
      .catch((err) => active && setError(err?.message || t('common.loadError')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [selectedWarehouse, syncTick, t]);

  const filteredBins = bins.filter((b) => {
    if (!filterText.trim()) return true;
    const q = filterText.toLowerCase();
    return (
      b.item_code.toLowerCase().includes(q) ||
      (itemNames[b.item_code] || '').toLowerCase().includes(q) ||
      b.warehouse.toLowerCase().includes(q)
    );
  });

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
            {filteredBins.map((b) => (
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
                {itemNames[b.item_code] && (
                  <div
                    style={{
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      marginTop: 3,
                    }}
                  >
                    {itemNames[b.item_code]}
                  </div>
                )}
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                  {b.warehouse}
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
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
