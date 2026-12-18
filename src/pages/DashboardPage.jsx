import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  BarChart3,
  Boxes,
  ClipboardCheck,
  Code2,
  Factory,
  Headset,
  Landmark,
  Layers,
  Package,
  PlusCircle,
  QrCode,
  Settings,
  ShieldCheck,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import { fetchCategoryBifurcationSummary, fetchTotalItemCount } from '../api/items';
import { fetchLowStockItems, fetchRecentStockEntries } from '../api/stock';
import { listDocs } from '../api/doctype';
import { docStatusBadge, formatCurrency, formatQty } from '../utils/formatters';
import { useAuth } from '../hooks/useAuth';
import { useLiveSync } from '../hooks/useLiveSync';
import { canCreateDocType, canReadDocType, isModulePermitted } from '../api/permissions';
import { translateErpLabel } from '../utils/erpLabels';

export default function DashboardPage() {
  const { t, i18n } = useTranslation();
  const { company, permissions } = useAuth();
  const navigate = useNavigate();

  const canReadItem = isModulePermitted('stock', permissions) && canReadDocType(permissions, 'Item');
  const canReadBin = isModulePermitted('stock', permissions) && canReadDocType(permissions, 'Bin');
  const canReadSO = isModulePermitted('selling', permissions) && canReadDocType(permissions, 'Sales Order');
  const canReadWO = isModulePermitted('manufacturing', permissions) && canReadDocType(permissions, 'Work Order');
  const canReadSE = isModulePermitted('stock', permissions) && canReadDocType(permissions, 'Stock Entry');
  const canReadPO = isModulePermitted('buying', permissions) && canReadDocType(permissions, 'Purchase Order');
  const canReadWH = isModulePermitted('stock', permissions) && canReadDocType(permissions, 'Warehouse');

  const [itemCount, setItemCount] = useState(null);
  const [lowStockCount, setLowStockCount] = useState(null);
  const [soCount, setSoCount] = useState(null);
  const [woCount, setWoCount] = useState(null);
  const [recentEntries, setRecentEntries] = useState([]);
  const [categories, setCategories] = useState([]);
  const [binsAvailable, setBinsAvailable] = useState(false);
  const [showAllCats, setShowAllCats] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncTick, setSyncTick] = useState(0);
  const silentSyncRef = React.useRef(false);

  useLiveSync((detail) => {
    silentSyncRef.current = Boolean(detail?.silent);
    setSyncTick((n) => n + 1);
  });

  useEffect(() => {
    let active = true;
    const isSilent = silentSyncRef.current;
    silentSyncRef.current = false;
    async function load() {
      if (!isSilent) setLoading(true);
      setError('');
      try {
        const [total, lowStock, entries, salesOrders, workOrders, catSummary] = await Promise.all([
          canReadItem ? fetchTotalItemCount() : Promise.resolve(null),
          canReadBin ? fetchLowStockItems(20).catch(() => []) : Promise.resolve([]),
          canReadSE ? fetchRecentStockEntries(6).catch(() => []) : Promise.resolve([]),
          canReadSO ? listDocs('Sales Order', { fields: ['name'], limit: 100 }).catch(() => []) : Promise.resolve([]),
          canReadWO ? listDocs('Work Order', { fields: ['name'], limit: 100 }).catch(() => []) : Promise.resolve([]),
          canReadItem ? fetchCategoryBifurcationSummary().catch(() => ({ categories: [] })) : Promise.resolve({ categories: [] }),
        ]);
        if (!active) return;
        setItemCount(total);
        setLowStockCount(lowStock.length);
        setSoCount(salesOrders.length);
        setWoCount(workOrders.length);
        setRecentEntries(entries);
        setCategories(catSummary?.categories || []);
        setBinsAvailable(Boolean(catSummary?.stockTotals?.available));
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
  }, [syncTick, t, canReadItem, canReadBin, canReadSE, canReadSO, canReadWO]);

  const shortcuts = [
    canReadItem && { label: t('dashboard.scanPart'), icon: QrCode, color: '#9c2f2a', bg: '#f8eae9', to: '/scan' },
    canCreateDocType(permissions, 'Item') && { label: t('dashboard.newPart'), icon: PlusCircle, color: '#b06000', bg: '#fff8e6', to: '/parts/new' },
    canCreateDocType(permissions, 'Stock Entry') && { label: t('stock.receipt'), icon: ArrowDownToLine, color: '#137333', bg: '#e6f4ea', to: '/stock/entry?type=Material%20Receipt' },
    canCreateDocType(permissions, 'Stock Entry') && { label: t('stock.issue'), icon: ArrowUpFromLine, color: '#c5221f', bg: '#fce8e6', to: '/stock/entry?type=Material%20Issue' },
    canCreateDocType(permissions, 'Stock Entry') && { label: t('stock.transfer'), icon: ArrowLeftRight, color: '#1967d2', bg: '#e8f0fe', to: '/stock/entry?type=Material%20Transfer' },
    canCreateDocType(permissions, 'Stock Reconciliation') && { label: t('stock.count'), icon: ClipboardCheck, color: '#6b21a8', bg: '#f3e8ff', to: '/stock/count' },
    canReadSO && { label: 'Sales Order', icon: TrendingUp, color: '#9c2f2a', bg: '#f8eae9', to: '/doctype/Sales%20Order' },
    canReadPO && { label: 'Purchase Order', icon: ShoppingBag, color: '#0f766e', bg: '#ccfbf1', to: '/doctype/Purchase%20Order' },
    canReadWO && { label: 'Work Order', icon: Factory, color: '#84100a', bg: '#f8eae9', to: '/doctype/Work%20Order' },
    canReadWH && { label: t('nav.warehouses'), icon: Boxes, color: '#0f766e', bg: '#ccfbf1', to: '/warehouses' },
  ].filter(Boolean);

  const moduleCards = [
    isModulePermitted('stock', permissions) && { id: 'stock', label: 'Stock & Inventory', sub: 'Items, Warehouses, Stock Entry', icon: Package, to: '/module/stock' },
    isModulePermitted('buying', permissions) && { id: 'buying', label: 'Buying', sub: 'Suppliers, PO, Purchase Receipt', icon: ShoppingBag, to: '/module/buying' },
    isModulePermitted('selling', permissions) && { id: 'selling', label: 'Selling & CRM', sub: 'Customers, Leads, Quotations, SO', icon: TrendingUp, to: '/module/selling' },
    isModulePermitted('manufacturing', permissions) && { id: 'manufacturing', label: 'Manufacturing', sub: 'BOM, Work Order, Job Card', icon: Factory, to: '/module/manufacturing' },
    isModulePermitted('accounts', permissions) && { id: 'accounting', label: 'Accounting', sub: 'Invoices, Payments, GL, Accounts', icon: Landmark, to: '/module/accounts' },
    isModulePermitted('crm', permissions) && { id: 'crm', label: 'CRM', sub: 'Leads, Opportunities, Campaigns', icon: Users, to: '/module/crm' },
    isModulePermitted('support', permissions) && { id: 'support', label: 'Support', sub: 'Issues, Maintenance, Warranty', icon: Headset, to: '/module/support' },
    isModulePermitted('quality', permissions) && { id: 'quality', label: 'Quality', sub: 'Inspections, Goals, Procedures', icon: ShieldCheck, to: '/module/quality' },
    (isModulePermitted('projects', permissions) || isModulePermitted('assets', permissions)) && { id: 'hr_projects', label: 'Projects & Assets', sub: 'Tasks, Timesheets, Assets', icon: Users, to: isModulePermitted('projects', permissions) ? '/module/projects' : '/module/assets' },
    (isModulePermitted('stock', permissions) || isModulePermitted('accounts', permissions)) && { id: 'reports', label: 'Reports', sub: 'Stock Balance, Ledger, Analytics', icon: BarChart3, to: '/reports' },
    isModulePermitted('build', permissions) && { id: 'build', label: 'Build & Framework', sub: 'DocType, Custom Field, Scripts, Users', icon: Code2, to: '/desk/build' },
    isModulePermitted('setup', permissions) && { id: 'settings', label: 'Setup & Settings', sub: 'Users, Roles, System & Company', icon: Settings, to: '/module/setup' },
  ].filter(Boolean);

  return (
    <AppShell title={translateErpLabel('Dashboard', i18n.language)} activeModule="home">
      <div className="stack-md">
        {error && <div className="banner banner-danger">{error}</div>}

        {/* KPI Row */}
        {(canReadItem || canReadBin || canReadSO || canReadWO) && (
          <div className="grid-2">
            {canReadItem && (
              <button
                type="button"
                className="erp-card erp-card-amber"
                style={{ textAlign: 'left', cursor: 'pointer' }}
                onClick={() => navigate('/parts')}
              >
                <div className="row-between">
                  <Package size={18} color="var(--akuren-maroon)" />
                  <span className="badge badge-neutral">Item</span>
                </div>
                <div className="kpi-value" style={{ marginTop: 8 }}>
                  {itemCount === null ? '—' : itemCount}
                </div>
                <div className="kpi-label">{t('dashboard.totalParts')}</div>
              </button>
            )}

            {canReadBin && (
              <button
                type="button"
                className="erp-card"
                style={{ textAlign: 'left', cursor: 'pointer', borderTop: '4px solid #c5221f' }}
                onClick={() => navigate('/reports?tab=low&standalone=1')}
              >
                <div className="row-between">
                  <AlertTriangle size={18} color="#c5221f" />
                  <span className="badge badge-danger">Bin</span>
                </div>
                <div className="kpi-value" style={{ marginTop: 8 }}>
                  {lowStockCount === null ? '—' : lowStockCount}
                </div>
                <div className="kpi-label">{t('dashboard.lowStockBins')}</div>
              </button>
            )}

            {canReadSO && (
              <button
                type="button"
                className="erp-card"
                style={{ textAlign: 'left', cursor: 'pointer' }}
                onClick={() => navigate('/doctype/Sales%20Order')}
              >
                <div className="row-between">
                  <TrendingUp size={18} color="var(--akuren-maroon)" />
                  <span className="badge badge-info">Selling</span>
                </div>
                <div className="kpi-value" style={{ marginTop: 8 }}>
                  {soCount === null ? '—' : soCount}
                </div>
                <div className="kpi-label">{translateErpLabel('Sales Orders', i18n.language)}</div>
              </button>
            )}

            {canReadWO && (
              <button
                type="button"
                className="erp-card"
                style={{ textAlign: 'left', cursor: 'pointer' }}
                onClick={() => navigate('/doctype/Work%20Order')}
              >
                <div className="row-between">
                  <Factory size={18} color="var(--akuren-maroon)" />
                  <span className="badge badge-warning">Mfg</span>
                </div>
                <div className="kpi-value" style={{ marginTop: 8 }}>
                  {woCount === null ? '—' : woCount}
                </div>
                <div className="kpi-label">{translateErpLabel('Work Orders', i18n.language)}</div>
              </button>
            )}
          </div>
        )}

        {/* Category-wise Bifurcation Summary */}
        {canReadItem && categories.length > 0 && (
          <div className="erp-card">
            <div className="section-header" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Layers size={17} color="var(--akuren-maroon)" />
                <h2 className="section-title" style={{ margin: 0 }}>
                  {t('dashboard.categorySummary')}
                </h2>
                <span className="badge badge-neutral">
                  {categories.length} {t('dashboard.categoriesCount')}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigate('/parts')}
              >
                {t('common.viewAll')}
              </button>
            </div>

            <div className="grid-auto">
              {(showAllCats ? categories : categories.slice(0, 8)).map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => navigate(`/parts?group=${encodeURIComponent(cat.name)}`)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    padding: '11px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-subtle)',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div className="row-between" style={{ gap: 6, width: '100%' }}>
                    <strong
                      style={{
                        fontSize: 13.5,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {cat.name}
                    </strong>
                    <span className="badge badge-info">
                      {cat.itemCount} {t('dashboard.itemsLabel')}
                    </span>
                  </div>
                  {canReadBin && binsAvailable && (
                    <div
                      className="row-between"
                      style={{ fontSize: 12, color: 'var(--text-secondary)', width: '100%' }}
                    >
                      <span>
                        {t('stock.qty')}: <strong>{formatQty(cat.totalQty)}</strong>
                      </span>
                      {cat.lowStockCount > 0 && (
                        <span className="badge badge-danger">
                          {cat.lowStockCount} {t('dashboard.lowLabel')}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              ))}
            </div>

            {categories.length > 8 && (
              <div style={{ marginTop: 10, textAlign: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowAllCats((v) => !v)}
                >
                  {showAllCats
                    ? t('dashboard.showLess')
                    : `${t('dashboard.showAllCategories')} (${categories.length})`}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Permitted Modules */}
        {moduleCards.length > 0 && (
          <div className="erp-card">
            <div className="section-header">
              <h2 className="section-title">{translateErpLabel('Modules', i18n.language)}</h2>
            </div>
            <div className="grid-auto">
              {moduleCards.map((mod) => {
                const Icon = mod.icon;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => navigate(mod.to)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '11px 12px',
                      borderRadius: 8,
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-subtle)',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 8,
                        background: 'var(--akuren-maroon-tint)',
                        color: 'var(--akuren-maroon)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={18} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>{translateErpLabel(mod.label, i18n.language)}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{translateErpLabel(mod.sub, i18n.language)}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Your Shortcuts */}
        {shortcuts.length > 0 && (
          <div className="erp-card">
            <div className="section-header">
              <h2 className="section-title">{t('dashboard.shortcuts')}</h2>
            </div>
            <div className="grid-auto">
              {shortcuts.map((sc) => {
                const Icon = sc.icon;
                return (
                  <button
                    key={sc.label}
                    type="button"
                    onClick={() => navigate(sc.to)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px',
                      borderRadius: 8,
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      minHeight: 48,
                    }}
                  >
                    <span
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 8,
                        background: sc.bg,
                        color: sc.color,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={17} />
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{translateErpLabel(sc.label, i18n.language)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Recent Stock Entries */}
        {canReadSE && (
          <div className="erp-card">
          <div className="section-header">
            <h2 className="section-title">{t('dashboard.recentStockEntries')}</h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => navigate('/stock')}
            >
              {t('common.viewAll')}
            </button>
          </div>

          {loading ? (
            <AkurenLoader size="md" label={t('common.loading')} />
          ) : recentEntries.length === 0 ? (
            <div className="center-state" style={{ padding: 20 }}>
              {t('common.noRecords')}
            </div>
          ) : (
            <div className="stack-sm">
              {recentEntries.map((entry) => {
                const badge = docStatusBadge(entry.docstatus);
                return (
                  <button
                    key={entry.name}
                    type="button"
                    onClick={() =>
                      navigate(`/doctype/Stock%20Entry/${encodeURIComponent(entry.name)}`)
                    }
                    style={{
                      padding: '10px 12px',
                      border: '1px solid var(--border-color)',
                      borderRadius: 8,
                      background: 'var(--bg-subtle)',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <div className="row-between">
                      <strong style={{ fontSize: 14 }}>{entry.name}</strong>
                      <span className={`badge ${badge.className}`}>{t(badge.labelKey)}</span>
                    </div>
                    <div
                      className="row-between"
                      style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}
                    >
                      <span>{entry.stock_entry_type}</span>
                      <span>{entry.posting_date}</span>
                    </div>
                    {(entry.from_warehouse || entry.to_warehouse || entry.total_amount > 0) && (
                      <div
                        className="row-between"
                        style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}
                      >
                        <span>
                          {entry.from_warehouse ? `${entry.from_warehouse} → ` : ''}
                          {entry.to_warehouse || ''}
                        </span>
                        {entry.total_amount ? (
                          <strong>
                            {formatCurrency(
                              entry.total_amount,
                              company?.default_currency || 'INR'
                            )}
                          </strong>
                        ) : null}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        )}
      </div>
    </AppShell>
  );
}
