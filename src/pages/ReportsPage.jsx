import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layers, List } from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import { fetchWarehouseBins, fetchWarehouses } from '../api/warehouses';
import {
  fetchItemGroups,
  fetchItemMetaByCodes,
  resolveItemGroupDescendants,
} from '../api/items';
import { fetchLowStockItems, fetchStockLedger } from '../api/stock';
import { listDocs, getDoc } from '../api/doctype';
import { listAvailableReports } from '../api/reports';
import { formatCurrency, formatQty } from '../utils/formatters';
import { useAuth } from '../hooks/useAuth';
import { useLiveSync } from '../hooks/useLiveSync';
import { canReadDocType, isModulePermitted } from '../api/permissions';
import { translateErpLabel } from '../utils/erpLabels';

const ITEM_VOUCHER_TYPES = new Set([
  'Stock Entry',
  'Stock Reconciliation',
  'Purchase Receipt',
  'Delivery Note',
  'Purchase Invoice',
  'Sales Invoice',
]);

async function fetchGlVoucherItemNames(glRows = []) {
  const uniquePairs = [];
  const seenKeys = new Set();
  for (const row of glRows) {
    if (!row?.voucher_type || !row?.voucher_no) continue;
    if (!ITEM_VOUCHER_TYPES.has(row.voucher_type)) continue;
    const key = `${row.voucher_type}::${row.voucher_no}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    uniquePairs.push({ key, voucher_type: row.voucher_type, voucher_no: row.voucher_no });
    if (uniquePairs.length >= 20) break;
  }
  if (uniquePairs.length === 0) return {};

  const docs = await Promise.all(
    uniquePairs.map((pair) =>
      getDoc(pair.voucher_type, pair.voucher_no)
        .then((doc) => ({ key: pair.key, doc }))
        .catch(() => ({ key: pair.key, doc: null }))
    )
  );

  const map = {};
  docs.forEach(({ key, doc }) => {
    const names = Array.from(
      new Set((doc?.items || []).map((it) => it?.item_name || it?.item_code).filter(Boolean))
    );
    if (names.length > 0) {
      map[key] =
        names.length <= 2
          ? names.join(', ')
          : `${names.slice(0, 2).join(', ')} +${names.length - 2} more`;
    }
  });
  return map;
}

const REPORT_TABS = [
  { id: 'balance', labelKey: 'reports.stockBalance', module: 'stock', doctype: 'Bin' },
  { id: 'ledger', labelKey: 'reports.stockLedger', module: 'stock', doctype: 'Bin' },
  { id: 'low', labelKey: 'reports.lowStock', module: 'stock', doctype: 'Bin' },
  { id: 'gl', label: 'General Ledger', module: 'accounts', doctype: 'GL Entry' },
  { id: 'so', label: 'Sales Orders', module: 'selling', doctype: 'Sales Order' },
  { id: 'po', label: 'Purchase Orders', module: 'buying', doctype: 'Purchase Order' },
  { id: 'wo', label: 'Work Orders', module: 'manufacturing', doctype: 'Work Order' },
  { id: 'all', label: 'All Reports', adminOrMultiReport: true },
];

export default function ReportsPage() {
  const { t, i18n } = useTranslation();
  const { company, permissions } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const isStandaloneView = searchParams.get('standalone') === '1';

  const visibleTabs = useMemo(() => {
    return REPORT_TABS.filter((rt) => {
      if (rt.module && !isModulePermitted(rt.module, permissions)) return false;
      if (rt.doctype && !canReadDocType(permissions, rt.doctype)) return false;
      if (rt.adminOrMultiReport && permissions?.loaded && !permissions?.isAdmin) {
        const modsCount = (permissions.allowModules || []).length;
        if (modsCount === 1 && !(permissions.canGetReport?.size > 0)) return false;
      }
      return true;
    });
  }, [permissions]);

  const paramTab = searchParams.get('tab');
  const initialTab = visibleTabs.some((x) => x.id === paramTab)
    ? paramTab
    : visibleTabs[0]?.id || 'low';

  const [tab, setTab] = useState(initialTab);

  useEffect(() => {
    if (paramTab && REPORT_TABS.some((x) => x.id === paramTab)) {
      setTab(paramTab);
    }
  }, [paramTab]);

  useEffect(() => {
    if (paramTab) return;
    setTab((prev) => {
      if (visibleTabs.some((x) => x.id === prev)) return prev;
      return visibleTabs[0]?.id || 'balance';
    });
  }, [paramTab, visibleTabs]);
  const [warehouse, setWarehouse] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [balanceView, setBalanceView] = useState('items');
  const [warehouses, setWarehouses] = useState([]);
  const [itemGroups, setItemGroups] = useState([]);
  const [rows, setRows] = useState([]);
  const [itemMeta, setItemMeta] = useState({});
  const [glItemNames, setGlItemNames] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncTick, setSyncTick] = useState(0);
  const silentSyncRef = React.useRef(false);

  useLiveSync((detail) => {
    silentSyncRef.current = Boolean(detail?.silent);
    setSyncTick((n) => n + 1);
  });

  useEffect(() => {
    fetchWarehouses({ includeGroups: false })
      .then((list) => setWarehouses(list))
      .catch(() => {});
    fetchItemGroups()
      .then((list) => setItemGroups(list))
      .catch(() => {});
  }, [syncTick]);

  useEffect(() => {
    let active = true;
    const isSilent = silentSyncRef.current;
    silentSyncRef.current = false;
    async function load() {
      if (!isSilent) setLoading(true);
      setError('');
      try {
        let data = [];
        let metaMap = null;
        let glNamesMap = null;
        if (tab === 'balance') {
          data = await fetchWarehouseBins(warehouse);
          metaMap = await fetchItemMetaByCodes(data.map((r) => r.item_code));
        } else if (tab === 'ledger') {
          data = await fetchStockLedger({ warehouse, limit: 50 });
          metaMap = await fetchItemMetaByCodes(data.map((r) => r.item_code));
        } else if (tab === 'low') {
          data = await fetchLowStockItems(50, warehouse);
          metaMap = await fetchItemMetaByCodes(data.map((r) => r.item_code));
        } else if (tab === 'gl') {
          data = await listDocs('GL Entry', {
            fields: ['name', 'posting_date', 'account', 'debit', 'credit', 'voucher_type', 'voucher_no'],
            filters: [['is_cancelled', '=', 0]],
            limit: 50,
          });
          glNamesMap = await fetchGlVoucherItemNames(data);
        } else if (tab === 'so') {
          data = await listDocs('Sales Order', {
            fields: ['name', 'customer', 'transaction_date', 'grand_total', 'status', 'docstatus'],
            limit: 50,
          });
        } else if (tab === 'po') {
          data = await listDocs('Purchase Order', {
            fields: ['name', 'supplier', 'transaction_date', 'grand_total', 'status', 'docstatus'],
            limit: 50,
          });
        } else if (tab === 'wo') {
          data = await listDocs('Work Order', {
            fields: ['name', 'production_item', 'item_name', 'qty', 'produced_qty', 'status', 'docstatus'],
            limit: 50,
          });
        } else if (tab === 'all') {
          data = await listAvailableReports('', 100);
        }
        if (active) {
          setRows(data);
          if (metaMap) setItemMeta(metaMap);
          if (glNamesMap) setGlItemNames(glNamesMap);
        }
      } catch (err) {
        if (active) setError(err?.message || t('common.loadError'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [tab, warehouse, syncTick, t]);

  const currency = company?.default_currency || 'INR';
  const isItemReportTab = tab === 'balance' || tab === 'ledger' || tab === 'low';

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

  const filteredRows = useMemo(() => {
    if (!isItemReportTab || !selectedCategory || selectedCategory === 'ALL') {
      return rows;
    }
    const allowedGroups = new Set(resolveItemGroupDescendants(selectedCategory, itemGroups));
    return rows.filter((r) => allowedGroups.has(itemMeta[r.item_code]?.item_group || ''));
  }, [rows, isItemReportTab, selectedCategory, itemGroups, itemMeta]);

  const categoryBreakdown = useMemo(() => {
    if (tab !== 'balance' && tab !== 'low') return [];
    const map = new Map();
    filteredRows.forEach((r) => {
      const grp = itemMeta[r.item_code]?.item_group || t('parts.uncategorized');
      if (!map.has(grp)) {
        map.set(grp, {
          name: grp,
          items: new Set(),
          totalQty: 0,
          totalValue: 0,
        });
      }
      const entry = map.get(grp);
      if (r.item_code) entry.items.add(r.item_code);
      const qty = Number(r.actual_qty || 0);
      const valRate = Number(r.valuation_rate || 0);
      entry.totalQty += qty;
      entry.totalValue += qty * valRate;
    });
    return Array.from(map.values())
      .map((entry) => ({
        name: entry.name,
        itemCount: entry.items.size,
        totalQty: entry.totalQty,
        totalValue: entry.totalValue,
      }))
      .sort((a, b) => b.totalQty - a.totalQty || b.itemCount - a.itemCount || a.name.localeCompare(b.name));
  }, [tab, filteredRows, itemMeta, t]);

  return (
    <AppShell
      title={isStandaloneView ? t('reports.lowStock') : t('reports.title')}
      activeModule={isStandaloneView ? 'stock' : 'reports'}
      showBack
    >
      <div className="stack-md">
        {!isStandaloneView && visibleTabs.length > 1 && (
          <div className="chip-row">
            {visibleTabs.map((rt) => (
              <button
                key={rt.id}
                type="button"
                className={`chip ${tab === rt.id ? 'active' : ''}`}
                onClick={() => setTab(rt.id)}
              >
                {rt.labelKey ? t(rt.labelKey) : translateErpLabel(rt.label, i18n.language)}
              </button>
            ))}
          </div>
        )}

        {isItemReportTab && (
          <div className="erp-card stack-sm">
            {(tab === 'balance' || tab === 'ledger' || tab === 'low') && (
              <div className="form-group" style={{ marginBottom: 4 }}>
                <label className="form-label">{t('warehouses.warehouse')}</label>
                <select
                  className="form-select"
                  value={warehouse}
                  onChange={(e) => setWarehouse(e.target.value)}
                >
                  <option value="ALL">{t('common.all')}</option>
                  {warehouses.map((w) => (
                    <option key={w.name} value={w.name}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div
              className="form-group"
              style={{ marginBottom: tab === 'balance' || tab === 'low' ? 6 : 0 }}
            >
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

            {(tab === 'balance' || tab === 'low') && (
              <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className={`chip ${balanceView === 'items' ? 'active' : ''}`}
                    style={{ minHeight: 28, padding: '0 10px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 5 }}
                    onClick={() => setBalanceView('items')}
                  >
                    <List size={13} />
                    <span>{t('reports.itemList')}</span>
                  </button>
                  <button
                    type="button"
                    className={`chip ${balanceView === 'category' ? 'active' : ''}`}
                    style={{ minHeight: 28, padding: '0 10px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 5 }}
                    onClick={() => setBalanceView('category')}
                  >
                    <Layers size={13} />
                    <span>{t('reports.categorySummary')}</span>
                  </button>
                </div>
                {!loading && (
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    <strong>{filteredRows.length}</strong> {t('dashboard.itemsLabel')}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {error && <div className="banner banner-danger">{error}</div>}

        {loading ? (
          <AkurenLoader size="md" label={t('common.loading')} />
        ) : filteredRows.length === 0 ? (
          <div className="erp-card center-state">{t('common.noRecords')}</div>
        ) : (tab === 'balance' || tab === 'low') && balanceView === 'category' ? (
          <div className="stack-sm">
            {categoryBreakdown.map((cat) => (
              <button
                key={cat.name}
                type="button"
                className="erp-card"
                onClick={() => {
                  if (cat.name !== t('parts.uncategorized')) {
                    setSelectedCategory(cat.name);
                  }
                  setBalanceView('items');
                }}
                style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
              >
                <div className="row-between">
                  <strong style={{ fontSize: 14.5 }}>{cat.name}</strong>
                  <span className="badge badge-info">
                    {cat.itemCount} {t('dashboard.itemsLabel')}
                  </span>
                </div>
                <div
                  className="row-between"
                  style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 6 }}
                >
                  <span>
                    {t('stock.qty')}: <strong>{formatQty(cat.totalQty)}</strong>
                  </span>
                  <span>
                    {t('reports.stockValue')}:{' '}
                    <strong>{formatCurrency(cat.totalValue, currency)}</strong>
                  </span>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="stack-sm">
            {filteredRows.map((r) => {
              if (tab === 'gl') {
                const glItemLabel = glItemNames[`${r.voucher_type}::${r.voucher_no}`];
                return (
                  <button
                    key={r.name}
                    type="button"
                    className="erp-card"
                    style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
                    onClick={() =>
                      navigate(`/doctype/${encodeURIComponent(r.voucher_type)}/${encodeURIComponent(r.voucher_no)}`)
                    }
                  >
                    <div className="row-between">
                      <strong>{r.account}</strong>
                      <span className="badge badge-neutral">{r.posting_date}</span>
                    </div>
                    {glItemLabel && (
                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          marginTop: 3,
                        }}
                      >
                        {glItemLabel}
                      </div>
                    )}
                    <div className="row-between" style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                      <span>{r.voucher_type}: {r.voucher_no}</span>
                      <span>
                        Dr {formatCurrency(r.debit, currency)} · Cr {formatCurrency(r.credit, currency)}
                      </span>
                    </div>
                  </button>
                );
              }

              if (tab === 'so' || tab === 'po') {
                const dt = tab === 'so' ? 'Sales Order' : 'Purchase Order';
                return (
                  <button
                    key={r.name}
                    type="button"
                    className="erp-card"
                    style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
                    onClick={() => navigate(`/doctype/${encodeURIComponent(dt)}/${encodeURIComponent(r.name)}`)}
                  >
                    <div className="row-between">
                      <strong>{r.customer || r.supplier || r.name}</strong>
                      <span className="badge badge-info">{r.status || 'Draft'}</span>
                    </div>
                    <div className="row-between" style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
                      <span>{r.name} · {r.transaction_date}</span>
                      <strong>{formatCurrency(r.grand_total, currency)}</strong>
                    </div>
                  </button>
                );
              }

              if (tab === 'all') {
                return (
                  <button
                    key={r.name}
                    type="button"
                    className="erp-card"
                    style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
                    onClick={() => navigate(`/desk/query-report/${encodeURIComponent(r.name)}`)}
                  >
                    <div className="row-between">
                      <strong>{r.report_name || r.name}</strong>
                      <span className="badge badge-neutral">{r.module || r.report_type}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      {r.ref_doctype || 'Query Report'}
                    </div>
                  </button>
                );
              }

              if (tab === 'wo') {
                return (
                  <button
                    key={r.name}
                    type="button"
                    className="erp-card"
                    style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
                    onClick={() => navigate(`/doctype/Work%20Order/${encodeURIComponent(r.name)}`)}
                  >
                    <div className="row-between">
                      <strong>{r.production_item}</strong>
                      <span className="badge badge-warning">{r.status || 'Draft'}</span>
                    </div>
                    {r.item_name && r.item_name !== r.production_item && (
                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          marginTop: 3,
                        }}
                      >
                        {r.item_name}
                      </div>
                    )}
                    <div className="row-between" style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
                      <span>{r.name}</span>
                      <span>Produced: {formatQty(r.produced_qty)} / {formatQty(r.qty)}</span>
                    </div>
                  </button>
                );
              }

              return (
                <button
                  key={r.name}
                  type="button"
                  className="erp-card"
                  onClick={() => navigate(`/parts/${encodeURIComponent(r.item_code)}`)}
                  style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
                >
                  <div className="row-between">
                    <strong>{r.item_code}</strong>
                    {tab === 'ledger' ? (
                      <span
                        className={`badge ${
                          Number(r.actual_qty) >= 0 ? 'badge-success' : 'badge-danger'
                        }`}
                      >
                        {Number(r.actual_qty) > 0
                          ? `+${formatQty(r.actual_qty)}`
                          : formatQty(r.actual_qty)}{' '}
                        {r.stock_uom || ''}
                      </span>
                    ) : (
                      <span
                        className={`badge ${
                          Number(r.actual_qty) > 5
                            ? 'badge-success'
                            : Number(r.actual_qty) > 0
                            ? 'badge-warning'
                            : 'badge-danger'
                        }`}
                      >
                        {formatQty(r.actual_qty)} {r.stock_uom || ''}
                      </span>
                    )}
                  </div>
                  {itemMeta[r.item_code]?.item_name && (
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        marginTop: 3,
                      }}
                    >
                      {itemMeta[r.item_code].item_name}
                    </div>
                  )}
                  <div
                    className="row-between"
                    style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}
                  >
                    <span>{r.warehouse}</span>
                    {itemMeta[r.item_code]?.item_group && (
                      <span className="badge badge-neutral">{itemMeta[r.item_code].item_group}</span>
                    )}
                  </div>
                  {tab === 'ledger' && (
                    <div
                      className="row-between"
                      style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}
                    >
                      <span>{r.voucher_type}: {r.voucher_no}</span>
                      <span>Bal: {formatQty(r.qty_after_transaction)} · {r.posting_date}</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
