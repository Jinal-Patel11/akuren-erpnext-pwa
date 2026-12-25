import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  FolderInput,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { deleteDoc, getDocTypeMeta, listDocs, saveDoc, searchLinkOptions } from '../api/doctype';
import { fetchDashboardContext } from '../api/workspace';
import { translateErpLabel } from '../utils/erpLabels';

const FALLBACK_ACCOUNT_TYPES = [
  'Accumulated Depreciation',
  'Asset Received But Not Billed',
  'Bank',
  'Cash',
  'Chargeable',
  'Capital Work in Progress',
  'Cost of Goods Sold',
  'Current Asset',
  'Current Liability',
  'Depreciation',
  'Direct Expense',
  'Direct Income',
  'Equity',
  'Expense Account',
  'Expenses Included In Asset Valuation',
  'Expenses Included In Valuation',
  'Fixed Asset',
  'Income Account',
  'Indirect Expense',
  'Indirect Income',
  'Liability',
  'Payable',
  'Receivable',
  'Round Off',
  'Round Off for Opening',
  'Stock',
  'Stock Adjustment',
  'Stock Received But Not Billed',
  'Service Received But Not Billed',
  'Tax',
  'Temporary',
];

function formatAccountBalance(node, fallbackCurrency = 'INR') {
  if (!node || node.balance === undefined || node.balance === null) return '';
  const num = Number(node.balance);
  if (Number.isNaN(num)) return '';
  const cur = node.account_currency || node.company_currency || fallbackCurrency || 'INR';
  const sym = cur === 'INR' ? '₹' : cur;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(num));
  const drCr = node.dr_or_cr || (num > 0 ? 'Dr' : 'Cr');
  return `${sym} ${formatted} ${drCr}`;
}

function AccountLinkInput({ doctype, value, onChange, disabled = false, lang = 'en' }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value || '');
  const [options, setOptions] = useState([]);
  const wrapRef = useRef(null);

  useEffect(() => {
    setQuery(value || '');
  }, [value]);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  useEffect(() => {
    if (!open || !doctype) return undefined;
    let active = true;
    searchLinkOptions(doctype, query)
      .then((list) => {
        if (active) setOptions(list || []);
      })
      .catch(() => {
        if (active) setOptions([]);
      });
    return () => {
      active = false;
    };
  }, [open, doctype, query]);

  return (
    <div ref={wrapRef} className="ws-cf-link-wrap" style={{ position: 'relative' }}>
      <input
        type="text"
        className="qe-input"
        value={query}
        disabled={disabled}
        onFocus={() => !disabled && setOpen(true)}
        onChange={(e) => {
          const next = e.target.value;
          setQuery(next);
          onChange(next);
          if (!open) setOpen(true);
        }}
        placeholder={translateErpLabel(doctype, lang)}
      />
      {open && options.length > 0 && (
        <div className="ws-cf-link-menu" style={{ zIndex: 60 }}>
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className="ws-cf-link-option"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setQuery(opt.value);
                onChange(opt.value);
                setOpen(false);
              }}
            >
              <span>{opt.label || opt.value}</span>
              {opt.description && <small>{opt.description}</small>}
            </button>
          ))}
        </div>
      )}
      {open && options.length === 0 && query.trim() === '' && (
        <div className="ws-cf-link-menu" style={{ zIndex: 60 }}>
          <div style={{ padding: '6px 10px', fontSize: 12, color: 'var(--text-muted)' }}>
            {t('common.noRecords')}
          </div>
        </div>
      )}
    </div>
  );
}

export function AccountViewDropdown({ company = '' }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const qs = company ? `?company=${encodeURIComponent(company)}` : '';
  const items = [
    { label: 'General Ledger', route: `/desk/query-report/General%20Ledger${qs}` },
    { label: 'Trial Balance', route: `/desk/query-report/Trial%20Balance${qs}` },
    { label: 'Balance Sheet', route: `/desk/query-report/Balance%20Sheet${qs}` },
    { label: 'Profit and Loss Statement', route: `/desk/query-report/Profit%20and%20Loss%20Statement${qs}` },
    { label: 'Cash Flow', route: `/desk/query-report/Cash%20Flow${qs}` },
  ];

  return (
    <div ref={wrapRef} className="dlv-dropdown-wrap">
      <button
        type="button"
        className="btn btn-secondary btn-sm dlv-view-btn"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span>{t('accountModule.viewBtn')}</span>
        <ChevronsUpDown size={13} className="dlv-muted-icon" />
      </button>
      {open && (
        <div className="dlv-popover" style={{ right: 0, left: 'auto', minWidth: 210 }}>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              className="dlv-menu-row"
              onClick={() => {
                setOpen(false);
                navigate(item.route);
              }}
            >
              <span>{translateErpLabel(item.label, i18n.language)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function AccountTreeMoreMenu({ onRebuildDone }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const handleRebuildTree = async () => {
    setOpen(false);
    if (busy) return;
    setBusy(true);
    try {
      await apiRequest('/api/method/frappe.utils.nestedset.rebuild_tree', {
        method: 'POST',
        body: { doctype: 'Account', parent_field: 'parent_account' },
      });
      onRebuildDone?.(true);
    } catch {
      onRebuildDone?.(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div ref={wrapRef} className="dlv-dropdown-wrap">
      <button
        type="button"
        className="icon-btn dlv-refresh-btn"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={t('common.moreOptions')}
      >
        <MoreHorizontal size={15} />
      </button>
      {open && (
        <div className="dlv-popover" style={{ right: 0, left: 'auto', minWidth: 165 }}>
          <button
            type="button"
            className="dlv-menu-row"
            onClick={() => {
              setOpen(false);
              window.print();
            }}
          >
            <span>{t('common.print')}</span>
          </button>
          <button
            type="button"
            className="dlv-menu-row"
            onClick={handleRebuildTree}
          >
            <span>{t('accountModule.rebuildTree')}</span>
          </button>
          <button
            type="button"
            className="dlv-menu-row"
            onClick={() => {
              setOpen(false);
              navigate('/doctype/Company/new');
            }}
          >
            <span>{t('accountModule.newCompany')}</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function AccountQuickModal({
  company = '',
  parentAccount = '',
  onClose,
  onCreated,
}) {
  const { t, i18n } = useTranslation();
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [isGroup, setIsGroup] = useState(0);
  const [accountType, setAccountType] = useState('');
  const [accountCategory, setAccountCategory] = useState('');
  const [accountCurrency, setAccountCurrency] = useState('');
  const [companyVal, setCompanyVal] = useState(company || '');
  const [accountTypeOpts, setAccountTypeOpts] = useState(FALLBACK_ACCOUNT_TYPES);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getDocTypeMeta('Account')
      .then((meta) => {
        if (!active || !meta?.fields) return;
        const field = meta.fields.find((f) => f.fieldname === 'account_type');
        if (field?.options) {
          const parsed = String(field.options)
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);
          if (parsed.length > 0) setAccountTypeOpts(parsed);
        }
      })
      .catch(() => {});

    if (!companyVal) {
      fetchDashboardContext()
        .then((ctx) => {
          if (active && ctx?.company) setCompanyVal(ctx.company);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [companyVal]);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!accountName.trim()) {
      setError(`${t('accountModule.newAccountName')} ${t('listTools.isRequired')}`);
      return;
    }
    if (!companyVal.trim()) {
      setError(`${translateErpLabel('Company', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        doctype: 'Account',
        account_name: accountName.trim(),
        is_group: Number(isGroup) ? 1 : 0,
        company: companyVal.trim(),
      };
      if (accountNumber.trim()) payload.account_number = accountNumber.trim();
      if (accountType) payload.account_type = accountType;
      if (accountCategory.trim()) payload.account_category = accountCategory.trim();
      if (accountCurrency.trim()) payload.account_currency = accountCurrency.trim();
      if (parentAccount && parentAccount !== companyVal.trim()) {
        payload.parent_account = parentAccount;
      }

      const created = await saveDoc('Account', payload, { isNew: true });
      onCreated?.(created);
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => !saving && onClose?.()}>
      <div className="qe-modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('accountModule.newAccountTitle')}</h3>
          <button
            type="button"
            className="qe-close-btn"
            onClick={() => !saving && onClose?.()}
            aria-label={t('common.close')}
          >
            <X size={17} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="qe-body coa-modal-body">
            <div className="qe-field">
              <label className="qe-label">
                {t('accountModule.newAccountName')} <span className="qe-req">*</span>
              </label>
              <input
                type="text"
                className="qe-input"
                value={accountName}
                onChange={(e) => {
                  setAccountName(e.target.value);
                  if (error) setError('');
                }}
                autoFocus
              />
              <p className="qe-help-text">{t('accountModule.newAccountNameHelp')}</p>
            </div>

            <div className="qe-field">
              <label className="qe-label">{translateErpLabel('Account Number', i18n.language)}</label>
              <input
                type="text"
                className="qe-input"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
              />
              <p className="qe-help-text">{t('accountModule.accountNumberHelp')}</p>
            </div>

            <div className="qe-field">
              <label className="qe-check-row">
                <input
                  type="checkbox"
                  checked={Boolean(isGroup)}
                  onChange={(e) => setIsGroup(e.target.checked ? 1 : 0)}
                />
                <span>{translateErpLabel('Is Group', i18n.language)}</span>
              </label>
              <p className="qe-help-text">{t('accountModule.isGroupHelp')}</p>
            </div>

            <div className="qe-field">
              <label className="qe-label">{translateErpLabel('Account Type', i18n.language)}</label>
              <select
                className="qe-input qe-select"
                value={accountType}
                onChange={(e) => setAccountType(e.target.value)}
              >
                <option value="" />
                {accountTypeOpts.map((opt) => (
                  <option key={opt} value={opt}>
                    {translateErpLabel(opt, i18n.language)}
                  </option>
                ))}
              </select>
              <p className="qe-help-text">{t('accountModule.accountTypeHelp')}</p>
            </div>

            <div className="qe-field">
              <label className="qe-label">{translateErpLabel('Account Category', i18n.language)}</label>
              <AccountLinkInput
                doctype="Account Category"
                value={accountCategory}
                onChange={setAccountCategory}
                lang={i18n.language}
              />
              <p className="qe-help-text">{t('accountModule.accountCategoryHelp')}</p>
            </div>

            <div className="qe-field">
              <label className="qe-label">{translateErpLabel('Currency', i18n.language)}</label>
              <AccountLinkInput
                doctype="Currency"
                value={accountCurrency}
                onChange={setAccountCurrency}
                lang={i18n.language}
              />
              <p className="qe-help-text">{t('accountModule.currencyHelp')}</p>
            </div>

            <div className="qe-field" style={{ marginBottom: 4 }}>
              <label className="qe-label">
                {translateErpLabel('Company', i18n.language)} <span className="qe-req">*</span>
              </label>
              <AccountLinkInput
                doctype="Company"
                value={companyVal}
                onChange={setCompanyVal}
                lang={i18n.language}
              />
            </div>

            {error && (
              <div className="error-text" style={{ marginTop: 10 }}>
                {error}
              </div>
            )}
          </div>

          <div className="qe-footer" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary btn-sm qe-save-btn" disabled={saving}>
              {saving ? t('common.saving') : t('setupModule.createNewBtn')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AccountTreeView({
  refreshSignal = 0,
  onAddChildRequested,
  onCompanyChange,
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState('');
  const [companyCurrency, setCompanyCurrency] = useState('INR');
  const [showAll, setShowAll] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [childrenMap, setChildrenMap] = useState({});
  const [allAccounts, setAllAccounts] = useState([]);
  const [expanded, setExpanded] = useState({});
  const [selectedNode, setSelectedNode] = useState('');
  const [menuNode, setMenuNode] = useState('');
  const [expandDropdown, setExpandDropdown] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [renameTarget, setRenameTarget] = useState(null);
  const [renameNewName, setRenameNewName] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const topMenuRef = useRef(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchDashboardContext().catch(() => ({})),
      listDocs('Company', {
        fields: ['name', 'default_currency'],
        orderBy: 'name asc',
        limit: 100,
      }).catch(() => []),
    ]).then(([ctx, compList]) => {
      if (!active) return;
      const normalized = Array.isArray(compList) ? compList : [];
      setCompanies(normalized);
      const initial =
        ctx?.company && normalized.some((c) => c.name === ctx.company)
          ? ctx.company
          : normalized[0]?.name || ctx?.company || '';
      const matched = normalized.find((c) => c.name === initial);
      setCompanyCurrency(matched?.default_currency || ctx?.currency || 'INR');
      setSelectedCompany(initial);
      onCompanyChange?.(initial);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!expandDropdown && !menuNode) return undefined;
    const onOutside = (e) => {
      if (expandDropdown && topMenuRef.current && !topMenuRef.current.contains(e.target)) {
        setExpandDropdown(false);
      }
      if (menuNode && !e.target.closest('.cgt-node-actions')) {
        setMenuNode('');
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [expandDropdown, menuNode]);

  const enrichWithBalances = useCallback(
    async (items, companyName, flatAccounts = []) => {
      if (!Array.isArray(items) || items.length === 0) return [];
      let enriched = items.map((it) => ({ ...it }));

      // 1. Primary: ERPNext's exact Tree View endpoint
      try {
        const balRes = await apiRequest('/api/method/erpnext.accounts.utils.get_account_balances', {
          method: 'POST',
          body: {
            accounts: items,
            company: companyName,
          },
        });
        const msg = balRes?.message;
        if (Array.isArray(msg) && msg.length > 0) {
          const byVal = new Map(msg.map((m) => [m.value, m]));
          enriched = enriched.map((it) => {
            const hit = byVal.get(it.value);
            return hit ? { ...it, ...hit } : it;
          });
        } else if (msg && typeof msg === 'object') {
          enriched = enriched.map((it) => {
            const raw = msg[it.value];
            if (raw && typeof raw === 'object') return { ...it, ...raw };
            if (typeof raw === 'number' || typeof raw === 'string') return { ...it, balance: Number(raw) };
            return it;
          });
        }
      } catch {
        // Fallback handled below
      }

      // 2. Fallback: erpnext.accounts.utils.get_balance_on per visible node
      const missingBalance = enriched.some(
        (it) => it.balance === undefined || it.balance === null || Number.isNaN(Number(it.balance))
      );
      if (missingBalance) {
        await Promise.all(
          enriched.map(async (it, idx) => {
            if (it.balance !== undefined && it.balance !== null && !Number.isNaN(Number(it.balance))) {
              return;
            }
            try {
              const r = await apiRequest('/api/method/erpnext.accounts.utils.get_balance_on', {
                method: 'GET',
                params: {
                  account: it.value,
                  company: companyName,
                  in_account_currency: 0,
                },
              });
              if (r?.message !== undefined && r?.message !== null) {
                enriched[idx] = { ...enriched[idx], balance: Number(r.message) };
              }
            } catch {
              // ignore and try local GL rollup below
            }
          })
        );
      }

      // 3. Final fallback (e.g. offline/sandbox): aggregate GL Entry up Account hierarchy
      const stillMissing = enriched.some(
        (it) => it.balance === undefined || it.balance === null || Number.isNaN(Number(it.balance))
      );
      if (stillMissing && flatAccounts.length > 0) {
        try {
          const glRows = await listDocs('GL Entry', {
            fields: ['account', 'debit', 'credit'],
            filters: [
              ['GL Entry', 'company', '=', companyName],
              ['GL Entry', 'is_cancelled', '=', 0],
            ],
            limit: 2000,
          });
          const parentByAcc = new Map(flatAccounts.map((a) => [a.name, a.parent_account]));
          const totals = new Map();
          (glRows || []).forEach((gl) => {
            const delta = Number(gl.debit || 0) - Number(gl.credit || 0);
            let cur = gl.account;
            const visited = new Set();
            while (cur && !visited.has(cur)) {
              visited.add(cur);
              totals.set(cur, (totals.get(cur) || 0) + delta);
              cur = parentByAcc.get(cur);
            }
          });
          enriched = enriched.map((it) =>
            it.balance !== undefined && it.balance !== null && !Number.isNaN(Number(it.balance))
              ? it
              : { ...it, balance: totals.get(it.value) || 0 }
          );
        } catch {
          // ignore
        }
      }

      return enriched;
    },
    []
  );

  const fetchNodeChildren = useCallback(
    async (parentName, companyName, includeDisabled, flatAccounts = []) => {
      const isRoot = parentName === companyName;
      const res = await apiRequest('/api/method/erpnext.accounts.utils.get_children', {
        method: 'GET',
        params: {
          doctype: 'Account',
          parent: parentName,
          company: companyName,
          is_root: isRoot ? 1 : 0,
          include_disabled: includeDisabled ? 1 : 0,
        },
      });
      const raw = Array.isArray(res?.message) ? res.message : [];
      return enrichWithBalances(raw, companyName, flatAccounts);
    },
    [enrichWithBalances]
  );

  const loadRootTree = useCallback(async () => {
    if (!selectedCompany) return;
    setLoading(true);
    setError('');
    try {
      const filters = [['Account', 'company', '=', selectedCompany]];
      if (!showAll) filters.push(['Account', 'disabled', '=', 0]);

      const flatList = await listDocs('Account', {
        fields: [
          'name',
          'account_name',
          'account_number',
          'parent_account',
          'is_group',
          'disabled',
          'root_type',
          'account_currency',
        ],
        filters,
        orderBy: 'name asc',
        limit: 1500,
      }).catch(() => []);

      setAllAccounts(flatList);

      let rootKids = [];
      try {
        rootKids = await fetchNodeChildren(selectedCompany, selectedCompany, showAll, flatList);
      } catch {
        const byName = new Map(flatList.map((a) => [a.name, a]));
        const fallbackRaw = flatList
          .filter((acc) => !acc.parent_account || !byName.has(acc.parent_account))
          .map((acc) => ({
            value: acc.name,
            title: acc.account_name || acc.name,
            expandable: Boolean(Number(acc.is_group)),
            root_type: acc.root_type || '',
            account_currency: acc.account_currency || companyCurrency,
            disabled: acc.disabled,
          }));
        rootKids = await enrichWithBalances(fallbackRaw, selectedCompany, flatList);
      }

      setChildrenMap({ [selectedCompany]: rootKids });
      setExpanded({ [selectedCompany]: true });
    } catch (err) {
      setError(err?.message || t('common.loadError'));
    } finally {
      setLoading(false);
    }
  }, [selectedCompany, showAll, fetchNodeChildren, enrichWithBalances, companyCurrency, t]);

  useEffect(() => {
    loadRootTree();
  }, [loadRootTree, refreshSignal]);

  const handleToggleNode = async (nodeName, hasKids) => {
    if (!hasKids) return;
    const nextOpen = !expanded[nodeName];
    setExpanded((prev) => ({ ...prev, [nodeName]: nextOpen }));

    if (nextOpen && !childrenMap[nodeName] && selectedCompany) {
      try {
        const kids = await fetchNodeChildren(nodeName, selectedCompany, showAll, allAccounts);
        setChildrenMap((prev) => ({ ...prev, [nodeName]: kids }));
      } catch {
        const fallbackRaw = allAccounts
          .filter((a) => a.parent_account === nodeName)
          .map((a) => ({
            value: a.name,
            title: a.account_name || a.name,
            expandable: Boolean(Number(a.is_group)),
            root_type: a.root_type || '',
            account_currency: a.account_currency || companyCurrency,
            disabled: a.disabled,
          }));
        const enrichedFallback = await enrichWithBalances(fallbackRaw, selectedCompany, allAccounts);
        setChildrenMap((prev) => ({ ...prev, [nodeName]: enrichedFallback }));
      }
    }
  };

  const handleExpandAll = async () => {
    setExpandDropdown(false);
    if (!selectedCompany) return;
    setLoading(true);
    try {
      const groupNames = [
        selectedCompany,
        ...allAccounts.filter((a) => Number(a.is_group)).map((a) => a.name),
      ];
      const updates = { ...childrenMap };
      const missing = groupNames.filter((g) => !updates[g]);
      await Promise.all(
        missing.map(async (g) => {
          try {
            updates[g] = await fetchNodeChildren(g, selectedCompany, showAll, allAccounts);
          } catch {
            // ignore partial failures
          }
        })
      );
      const allOpen = {};
      groupNames.forEach((g) => {
        allOpen[g] = true;
      });
      setChildrenMap(updates);
      setExpanded(allOpen);
    } finally {
      setLoading(false);
    }
  };

  const handleCollapseAll = () => {
    setExpandDropdown(false);
    setExpanded({ [selectedCompany]: true });
  };

  const handleCompanySelect = (e) => {
    const nextComp = e.target.value;
    const matched = companies.find((c) => c.name === nextComp);
    setCompanyCurrency(matched?.default_currency || 'INR');
    setSelectedCompany(nextComp);
    onCompanyChange?.(nextComp);
  };

  const handleDeleteNode = async (node) => {
    setMenuNode('');
    if (!window.confirm(`${t('common.delete')} ${node.value}?`)) return;
    setError('');
    try {
      await deleteDoc('Account', node.value);
      await loadRootTree();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    }
  };

  const handleRenameSubmit = async (e) => {
    e?.preventDefault();
    if (!renameTarget || !renameNewName.trim() || renameNewName.trim() === renameTarget.value) {
      setRenameTarget(null);
      return;
    }
    setBusyAction(true);
    setError('');
    try {
      await apiRequest('/api/method/frappe.client.rename_doc', {
        method: 'POST',
        body: {
          doctype: 'Account',
          old_name: renameTarget.value,
          new_name: renameNewName.trim(),
        },
      });
      setRenameTarget(null);
      await loadRootTree();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setBusyAction(false);
    }
  };

  const filteredMatches = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return null;
    const balanceLookup = new Map();
    Object.values(childrenMap).forEach((list) => {
      (list || []).forEach((item) => {
        balanceLookup.set(item.value, item);
      });
    });

    return allAccounts
      .filter(
        (a) =>
          String(a.name || '').toLowerCase().includes(q) ||
          String(a.account_name || '').toLowerCase().includes(q) ||
          String(a.account_number || '').toLowerCase().includes(q)
      )
      .map((a) => {
        const cached = balanceLookup.get(a.name);
        return (
          cached || {
            value: a.name,
            title: a.account_name || a.name,
            expandable: Boolean(Number(a.is_group)),
            root_type: a.root_type || '',
            account_currency: a.account_currency || companyCurrency,
            disabled: a.disabled,
            balance: undefined,
          }
        );
      });
  }, [filterText, allAccounts, childrenMap, companyCurrency]);

  const renderNodeRow = (node, depth = 0, isRootCompany = false) => {
    const nodeName = isRootCompany ? selectedCompany : node.value;
    const kids = childrenMap[nodeName] || [];
    const hasKids = isRootCompany ? true : Boolean(node.expandable) || kids.length > 0;
    const isExpanded = Boolean(expanded[nodeName]);
    const isActive = selectedNode === nodeName;
    const isMenuOpen = menuNode === nodeName;
    const balanceStr = isRootCompany ? '' : formatAccountBalance(node, companyCurrency);
    const displayLabel = isRootCompany
      ? selectedCompany
      : node.title || node.account_name || node.value;

    return (
      <div key={nodeName} className="cgt-node-branch">
        <div
          className={`cgt-node-row coa-node-row ${isActive ? 'active' : ''} ${
            node?.disabled ? 'is-disabled' : ''
          }`}
          onClick={() => {
            setSelectedNode(nodeName);
            setMenuNode('');
          }}
        >
          <button
            type="button"
            className="cgt-chevron-btn"
            onClick={(e) => {
              e.stopPropagation();
              handleToggleNode(nodeName, hasKids);
            }}
            aria-label="Toggle"
          >
            {hasKids ? (
              isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />
            ) : (
              <span className="cgt-leaf-dot" />
            )}
          </button>

          <span className={`cgt-node-label ${isRootCompany ? 'root' : ''}`}>
            {displayLabel}
          </span>

          {!isRootCompany && (
            <div className="cgt-node-actions coa-inline-actions" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="cgt-icon-btn coa-bare-action"
                title={t('common.edit')}
                onClick={() => navigate(`/doctype/Account/${encodeURIComponent(nodeName)}`)}
              >
                <Pencil size={13} />
              </button>
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="cgt-icon-btn coa-bare-action"
                  title={t('common.moreOptions')}
                  onClick={() => setMenuNode((cur) => (cur === nodeName ? '' : nodeName))}
                >
                  <MoreHorizontal size={14} />
                </button>

                {isMenuOpen && (
                  <div className="dlv-popover cgt-node-popover">
                    {hasKids && (
                      <button
                        type="button"
                        className="dlv-menu-row"
                        onClick={() => {
                          setMenuNode('');
                          onAddChildRequested?.(nodeName, selectedCompany);
                        }}
                      >
                        <Plus size={14} />
                        <span>{t('setupModule.addChild')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      className="dlv-menu-row"
                      onClick={() => {
                        setMenuNode('');
                        navigate(`/doctype/Account/${encodeURIComponent(nodeName)}`);
                      }}
                    >
                      <Pencil size={14} />
                      <span>{t('common.edit')}</span>
                    </button>

                    <button
                      type="button"
                      className="dlv-menu-row"
                      onClick={() => {
                        setMenuNode('');
                        navigate(
                          `/desk/query-report/General%20Ledger?account=${encodeURIComponent(
                            nodeName
                          )}&company=${encodeURIComponent(selectedCompany)}`
                        );
                      }}
                    >
                      <Search size={14} />
                      <span>{t('accountModule.viewLedger')}</span>
                    </button>

                    <button
                      type="button"
                      className="dlv-menu-row"
                      onClick={() => {
                        setMenuNode('');
                        setRenameTarget({ value: nodeName });
                        setRenameNewName(nodeName);
                      }}
                    >
                      <FolderInput size={14} />
                      <span>{t('setupModule.rename')}</span>
                    </button>

                    <button
                      type="button"
                      className="dlv-menu-row danger"
                      onClick={() => handleDeleteNode({ value: nodeName })}
                    >
                      <Trash2 size={14} />
                      <span>{t('common.delete')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {balanceStr && <span className="coa-node-balance">{balanceStr}</span>}
        </div>

        {isExpanded && kids.length > 0 && (
          <div className="coa-children-list">
            {kids.map((child) => renderNodeRow(child, depth + 1, false))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="erp-card cgt-card coa-card">
      <div className="cgt-topbar coa-topbar">
        <div className="coa-filter-group">
          <input
            type="text"
            className="cgt-id-filter coa-id-input"
            placeholder={translateErpLabel('ID', i18n.language)}
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
          />

          <div className="coa-company-select-wrap" title={translateErpLabel('Company', i18n.language)}>
            <select
              className="cgt-id-filter coa-company-select"
              aria-label={translateErpLabel('Company', i18n.language)}
              value={selectedCompany}
              onChange={handleCompanySelect}
            >
              {companies.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
              {!companies.some((c) => c.name === selectedCompany) && selectedCompany && (
                <option value={selectedCompany}>{selectedCompany}</option>
              )}
            </select>
            <ChevronsUpDown size={13} className="coa-select-caret" />
          </div>

          <label className="coa-show-all-check">
            <input
              type="checkbox"
              checked={showAll}
              onChange={(e) => setShowAll(e.target.checked)}
            />
            <span>{t('accountModule.showAllDisabled')}</span>
          </label>
        </div>

        <div ref={topMenuRef} style={{ position: 'relative' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm cgt-expand-btn"
            onClick={() => setExpandDropdown((v) => !v)}
          >
            <span>{t('setupModule.expandCollapse')}</span>
            <ChevronDown size={14} />
          </button>
          {expandDropdown && (
            <div className="dlv-popover" style={{ right: 0, left: 'auto', minWidth: 155 }}>
              <button
                type="button"
                className="dlv-menu-row"
                onClick={handleExpandAll}
              >
                <span>{t('setupModule.expandAll')}</span>
              </button>
              <button
                type="button"
                className="dlv-menu-row"
                onClick={handleCollapseAll}
              >
                <span>{t('setupModule.collapseAll')}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="banner banner-danger" style={{ marginBottom: 10 }}>
          {error}
        </div>
      )}

      <div className="cgt-tree-body coa-tree-body">
        {loading ? (
          <div style={{ padding: 20, color: 'var(--text-muted)', fontSize: 13 }}>
            {t('common.loading')}
          </div>
        ) : filteredMatches ? (
          filteredMatches.length === 0 ? (
            <div style={{ padding: 20, color: 'var(--text-muted)', fontSize: 13 }}>
              {t('common.noRecords')}
            </div>
          ) : (
            filteredMatches.map((node) => renderNodeRow(node, 0, false))
          )
        ) : !selectedCompany ? (
          <div style={{ padding: 20, color: 'var(--text-muted)', fontSize: 13 }}>
            {t('common.noRecords')}
          </div>
        ) : (
          renderNodeRow({ value: selectedCompany }, 0, true)
        )}
      </div>

      {renameTarget && (
        <div className="modal-backdrop" onClick={() => !busyAction && setRenameTarget(null)}>
          <div className="qe-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="qe-header">
              <h3>{t('setupModule.rename')}</h3>
              <button type="button" className="qe-close-btn" onClick={() => setRenameTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleRenameSubmit}>
              <div className="qe-body">
                <label className="qe-label">
                  {t('accountModule.newAccountName')} <span className="qe-req">*</span>
                </label>
                <input
                  type="text"
                  className="qe-input qe-input-highlight"
                  value={renameNewName}
                  onChange={(e) => setRenameNewName(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="qe-footer" style={{ justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm" disabled={busyAction}>
                  {busyAction ? t('common.saving') : t('setupModule.rename')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
