import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import { fetchWarehouseBins, fetchWarehouses } from '../api/warehouses';
import { fetchItemNamesByCodes } from '../api/items';
import { fetchLowStockItems, fetchStockLedger } from '../api/stock';
import { listDocs, getDoc } from '../api/doctype';
import { listAvailableReports } from '../api/reports';
import { formatCurrency, formatQty } from '../utils/formatters';
import { useAuth } from '../hooks/useAuth';
import { useLiveSync } from '../hooks/useLiveSync';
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
  { id: 'balance', labelKey: 'reports.stockBalance' },
  { id: 'ledger', labelKey: 'reports.stockLedger' },
  { id: 'low', labelKey: 'reports.lowStock' },
  { id: 'gl', label: 'General Ledger' },
  { id: 'so', label: 'Sales Orders' },
  { id: 'po', label: 'Purchase Orders' },
  { id: 'wo', label: 'Work Orders' },
  { id: 'all', label: 'All Reports' },
];

export default function ReportsPage() {
  const { t, i18n } = useTranslation();
  const { company } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const paramTab = searchParams.get('tab');
  const initialTab = REPORT_TABS.some((x) => x.id === paramTab) ? paramTab : 'balance';

  const [tab, setTab] = useState(initialTab);
  const [warehouse, setWarehouse] = useState('ALL');
  const [warehouses, setWarehouses] = useState([]);
  const [rows, setRows] = useState([]);
  const [itemNames, setItemNames] = useState({});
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
        let namesMap = null;
        let glNamesMap = null;
        if (tab === 'balance') {
          data = await fetchWarehouseBins(warehouse);
          namesMap = await fetchItemNamesByCodes(data.map((r) => r.item_code));
        } else if (tab === 'ledger') {
          data = await fetchStockLedger({ warehouse, limit: 50 });
          namesMap = await fetchItemNamesByCodes(data.map((r) => r.item_code));
        } else if (tab === 'low') {
          data = await fetchLowStockItems(50);
          namesMap = await fetchItemNamesByCodes(data.map((r) => r.item_code));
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
          if (namesMap) setItemNames(namesMap);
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

  return (
    <AppShell title={t('reports.title')} activeModule="reports" showBack>
      <div className="stack-md">
        <div className="chip-row">
          {REPORT_TABS.map((rt) => (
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

        {(tab === 'balance' || tab === 'ledger') && (
          <div className="erp-card">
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

        {error && <div className="banner banner-danger">{error}</div>}

        {loading ? (
          <AkurenLoader size="md" label={t('common.loading')} />
        ) : rows.length === 0 ? (
          <div className="erp-card center-state">{t('common.noRecords')}</div>
        ) : (
          <div className="stack-sm">
            {rows.map((r) => {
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
                  {itemNames[r.item_code] && (
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        marginTop: 3,
                      }}
                    >
                      {itemNames[r.item_code]}
                    </div>
                  )}
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                    {r.warehouse}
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
