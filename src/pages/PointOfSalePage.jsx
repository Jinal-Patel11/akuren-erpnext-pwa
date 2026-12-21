import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Plus, Receipt, Search, ShoppingBag, Trash2 } from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import { getDoc, listDocs, saveDoc, searchLinkOptions, submitDoc } from '../api/doctype';
import { useAuth } from '../hooks/useAuth';
import { getTodayIso } from '../utils/formatters';
import { translateErpLabel } from '../utils/erpLabels';

export default function PointOfSalePage() {
  const { t, i18n } = useTranslation();
  const { user, company } = useAuth();
  const navigate = useNavigate();

  const currentUserEmail = user?.email || user?.name || '';
  const defaultCompany = company?.name || 'AKUREN MHE INDIA LLP';

  const [loading, setLoading] = useState(true);
  const [openingEntry, setOpeningEntry] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Create POS Opening Entry form state
  const [entryCompany, setEntryCompany] = useState(defaultCompany);
  const [posProfile, setPosProfile] = useState('');
  const [balanceDetails, setBalanceDetails] = useState([]);
  const [selectedRows, setSelectedRows] = useState([]);
  const [submittingOpening, setSubmittingOpening] = useState(false);
  const [openingError, setOpeningError] = useState('');

  // Autocomplete dropdown states inside modal
  const [companyOpts, setCompanyOpts] = useState([]);
  const [companyFocused, setCompanyFocused] = useState(false);
  const [profileOpts, setProfileOpts] = useState([]);
  const [profileFocused, setProfileFocused] = useState(false);
  const [modeOpts, setModeOpts] = useState([]);
  const [activeModeRow, setActiveModeRow] = useState(-1);

  // Lightweight POS workspace state after opening entry is active
  const [profileDoc, setProfileDoc] = useState(null);
  const [items, setItems] = useState([]);
  const [itemSearch, setItemSearch] = useState('');
  const [customer, setCustomer] = useState('');
  const [customerOpts, setCustomerOpts] = useState([]);
  const [customerFocused, setCustomerFocused] = useState(false);
  const [cart, setCart] = useState([]);
  const [posNotice, setPosNotice] = useState('');
  const [posError, setPosError] = useState('');
  const [creatingInvoice, setCreatingInvoice] = useState(false);

  const checkOpeningEntry = useCallback(async () => {
    setLoading(true);
    try {
      const filters = [
        ['docstatus', '=', 1],
        ['status', '=', 'Open'],
      ];
      if (currentUserEmail) {
        filters.push(['user', '=', currentUserEmail]);
      }
      const rows = await listDocs('POS Opening Entry', {
        fields: ['name', 'company', 'pos_profile', 'period_start_date', 'status', 'user', 'docstatus'],
        filters,
        orderBy: 'creation desc',
        limit: 5,
      }).catch(() => []);

      if (rows && rows.length > 0) {
        setOpeningEntry(rows[0]);
        setModalOpen(false);
      } else {
        setOpeningEntry(null);
        setModalOpen(true);
      }
    } catch {
      setOpeningEntry(null);
      setModalOpen(true);
    } finally {
      setLoading(false);
    }
  }, [currentUserEmail]);

  useEffect(() => {
    checkOpeningEntry();
  }, [checkOpeningEntry]);

  useEffect(() => {
    if (!company?.name) return;
    setEntryCompany((prev) => prev || company.name);
  }, [company?.name]);

  // Suggestions for Company
  useEffect(() => {
    if (!modalOpen) return undefined;
    let active = true;
    searchLinkOptions('Company', entryCompany.trim(), 10)
      .then((opts) => {
        if (active) setCompanyOpts(opts || []);
      })
      .catch(() => {
        if (active) setCompanyOpts([]);
      });
    return () => {
      active = false;
    };
  }, [modalOpen, entryCompany]);

  // Suggestions for POS Profile
  useEffect(() => {
    if (!modalOpen) return undefined;
    let active = true;
    searchLinkOptions('POS Profile', posProfile.trim(), 12)
      .then((opts) => {
        if (active) setProfileOpts(opts || []);
      })
      .catch(() => {
        if (active) setProfileOpts([]);
      });
    return () => {
      active = false;
    };
  }, [modalOpen, posProfile]);

  // Suggestions for Mode of Payment
  useEffect(() => {
    if (!modalOpen || activeModeRow < 0) return undefined;
    let active = true;
    const query = String(balanceDetails[activeModeRow]?.mode_of_payment || '').trim();
    searchLinkOptions('Mode of Payment', query, 12)
      .then((opts) => {
        if (active) setModeOpts(opts || []);
      })
      .catch(() => {
        if (active) setModeOpts([]);
      });
    return () => {
      active = false;
    };
  }, [modalOpen, activeModeRow, balanceDetails]);

  const handleSelectProfile = async (profileName) => {
    setPosProfile(profileName);
    setProfileFocused(false);
    setOpeningError('');
    try {
      const prof = await getDoc('POS Profile', profileName);
      if (prof?.company) setEntryCompany(prof.company);
      if (Array.isArray(prof?.payments) && prof.payments.length > 0) {
        setBalanceDetails(
          prof.payments.map((p) => ({
            mode_of_payment: p.mode_of_payment || '',
            opening_amount: 0,
          }))
        );
      }
    } catch {
      // Keep manual rows
    }
  };

  // Load items & POS profile when openingEntry is active
  useEffect(() => {
    if (!openingEntry?.pos_profile) return undefined;
    let active = true;
    Promise.all([
      getDoc('POS Profile', openingEntry.pos_profile).catch(() => null),
      listDocs('Item', {
        fields: ['name', 'item_name', 'item_group', 'stock_uom', 'standard_rate', 'image'],
        filters: [['disabled', '=', 0], ['is_sales_item', '=', 1]],
        orderBy: 'item_name asc',
        limit: 40,
      }).catch(() => []),
    ]).then(([prof, itemList]) => {
      if (!active) return;
      setProfileDoc(prof);
      if (prof?.customer && !customer) setCustomer(prof.customer);
      setItems(itemList || []);
    });
    return () => {
      active = false;
    };
  }, [openingEntry]);

  useEffect(() => {
    if (!openingEntry) return undefined;
    let active = true;
    searchLinkOptions('Customer', customer.trim(), 10)
      .then((opts) => {
        if (active) setCustomerOpts(opts || []);
      })
      .catch(() => {
        if (active) setCustomerOpts([]);
      });
    return () => {
      active = false;
    };
  }, [openingEntry, customer]);

  const addBalanceRow = () => {
    setOpeningError('');
    setBalanceDetails((prev) => [...prev, { mode_of_payment: '', opening_amount: 0 }]);
  };

  const toggleSelectRow = (idx) => {
    setSelectedRows((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const removeSelectedBalanceRows = () => {
    const picked = new Set(selectedRows);
    setBalanceDetails((prev) => prev.filter((_, idx) => !picked.has(idx)));
    setSelectedRows([]);
  };

  const updateBalanceRow = (idx, key, val) => {
    setOpeningError('');
    setBalanceDetails((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [key]: val } : row))
    );
  };

  const handleSubmitOpeningEntry = async (e) => {
    e?.preventDefault();
    setOpeningError('');

    if (!entryCompany.trim()) {
      setOpeningError(`${translateErpLabel('Company', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }
    if (!posProfile.trim()) {
      setOpeningError(`${translateErpLabel('POS Profile', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }
    const validRows = balanceDetails.filter((r) => String(r.mode_of_payment || '').trim());
    if (validRows.length === 0) {
      setOpeningError(t('posModule.openingBalanceRequired'));
      return;
    }

    setSubmittingOpening(true);
    try {
      const payload = {
        doctype: 'POS Opening Entry',
        period_start_date: `${getTodayIso()} 00:00:00`,
        posting_date: getTodayIso(),
        company: entryCompany.trim(),
        pos_profile: posProfile.trim(),
        user: currentUserEmail || 'Administrator',
        balance_details: validRows.map((r) => ({
          doctype: 'POS Opening Entry Detail',
          mode_of_payment: String(r.mode_of_payment).trim(),
          opening_amount: Number(r.opening_amount) || 0,
        })),
      };
      const created = await saveDoc('POS Opening Entry', payload, { isNew: true });
      const submitted = await submitDoc(created).catch(() => created);
      setOpeningEntry(submitted || created);
      setModalOpen(false);
      setPosNotice(t('posModule.openingCreated'));
    } catch (err) {
      setOpeningError(err?.message || t('common.saveError'));
    } finally {
      setSubmittingOpening(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        String(it.item_name || '').toLowerCase().includes(q) ||
        String(it.name || '').toLowerCase().includes(q) ||
        String(it.item_group || '').toLowerCase().includes(q)
    );
  }, [items, itemSearch]);

  const addToCart = (item) => {
    setPosError('');
    setPosNotice('');
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.item_code === item.name);
      if (idx !== -1) {
        return prev.map((c, i) => (i === idx ? { ...c, qty: c.qty + 1 } : c));
      }
      return [
        ...prev,
        {
          item_code: item.name,
          item_name: item.item_name || item.name,
          uom: item.stock_uom || 'Nos',
          qty: 1,
          rate: Number(item.standard_rate) || 0,
        },
      ];
    });
  };

  const cartTotal = useMemo(
    () => cart.reduce((sum, row) => sum + (Number(row.qty) || 0) * (Number(row.rate) || 0), 0),
    [cart]
  );

  const handleCheckout = async () => {
    setPosError('');
    setPosNotice('');
    if (!customer.trim()) {
      setPosError(`${translateErpLabel('Customer', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }
    if (cart.length === 0) {
      setPosError(t('posModule.addItemsToCart'));
      return;
    }
    setCreatingInvoice(true);
    try {
      const payMode =
        profileDoc?.payments?.[0]?.mode_of_payment ||
        openingEntry?.balance_details?.[0]?.mode_of_payment ||
        'Cash';
      const invPayload = {
        doctype: 'POS Invoice',
        is_pos: 1,
        company: openingEntry?.company || entryCompany || defaultCompany,
        pos_profile: openingEntry?.pos_profile || posProfile,
        customer: customer.trim(),
        posting_date: getTodayIso(),
        items: cart.map((c) => ({
          doctype: 'POS Invoice Item',
          item_code: c.item_code,
          qty: Number(c.qty) || 1,
          rate: Number(c.rate) || 0,
        })),
        payments: [
          {
            doctype: 'Sales Invoice Payment',
            mode_of_payment: payMode,
            amount: Number(cartTotal.toFixed(2)),
          },
        ],
      };
      const savedInv = await saveDoc('POS Invoice', invPayload, { isNew: true });
      setCart([]);
      setPosNotice(`${t('posModule.invoiceCreated')}: ${savedInv?.name || ''}`);
    } catch (err) {
      setPosError(err?.message || t('common.saveError'));
    } finally {
      setCreatingInvoice(false);
    }
  };

  return (
    <AppShell title={t('posModule.pageTitle')}>
      <div className="stack-md">
        <div className="erp-card erp-card-amber row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 15 }}>{t('posModule.pageTitle')}</strong>
            {openingEntry?.pos_profile && (
              <span className="badge badge-success">{openingEntry.pos_profile}</span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setModalOpen(true)}
            >
              <Plus size={14} /> {t('posModule.createOpeningTitle')}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => navigate('/doctype/POS%20Invoice')}
            >
              <Receipt size={14} /> {translateErpLabel('POS Invoice', i18n.language)}
            </button>
          </div>
        </div>

        {posError && <div className="banner banner-danger">{posError}</div>}
        {posNotice && <div className="banner banner-success">{posNotice}</div>}

        {loading ? (
          <AkurenLoader size="md" label={t('posModule.pageTitle')} />
        ) : !openingEntry ? (
          <div className="erp-card dlv-empty-state">
            <div className="dlv-empty-icon">
              <ShoppingBag size={24} />
            </div>
            <div className="dlv-empty-title">{t('posModule.noOpeningTitle')}</div>
            <div className="dlv-empty-sub">{t('posModule.noOpeningSubtitle')}</div>
            <div className="dlv-empty-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setModalOpen(true)}
              >
                <Plus size={14} /> {t('posModule.createOpeningTitle')}
              </button>
            </div>
          </div>
        ) : (
          <div className="pos-workspace-grid">
            <div className="erp-card stack-sm">
              <div className="pos-search-bar">
                <Search size={15} className="pos-search-icon" />
                <input
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: 34 }}
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder={t('posModule.searchItemsPlaceholder')}
                />
              </div>
              <div className="pos-items-grid">
                {filteredItems.map((it) => (
                  <button
                    key={it.name}
                    type="button"
                    className="pos-item-card"
                    onClick={() => addToCart(it)}
                  >
                    <div className="pos-item-name">{it.item_name || it.name}</div>
                    <div className="pos-item-code">{it.name}</div>
                    <div className="pos-item-price">
                      ₹ {(Number(it.standard_rate) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="erp-card stack-sm">
              <div style={{ position: 'relative' }}>
                <label className="form-label">
                  {translateErpLabel('Customer', i18n.language)} *
                </label>
                <input
                  type="text"
                  className="form-input"
                  value={customer}
                  onFocus={() => setCustomerFocused(true)}
                  onBlur={() => setTimeout(() => setCustomerFocused(false), 160)}
                  onChange={(e) => setCustomer(e.target.value)}
                  placeholder={t('desk.selectItemTitle', {
                    name: translateErpLabel('Customer', i18n.language),
                  })}
                />
                {customerFocused && customerOpts.length > 0 && (
                  <div className="qe-suggestions">
                    {customerOpts.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className="qe-suggestion-item"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setCustomer(opt.value);
                          setCustomerFocused(false);
                        }}
                      >
                        {opt.value}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="pos-cart-list">
                {cart.length === 0 ? (
                  <div className="pos-cart-empty">{t('posModule.cartEmpty')}</div>
                ) : (
                  cart.map((row, idx) => (
                    <div key={row.item_code} className="pos-cart-row">
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="pos-cart-name">{row.item_name}</div>
                        <div className="pos-cart-sub">
                          ₹ {row.rate} × {row.qty}
                        </div>
                      </div>
                      <input
                        type="number"
                        min="1"
                        className="form-input"
                        style={{ width: 64, height: 30, textAlign: 'right' }}
                        value={row.qty}
                        onChange={(e) =>
                          setCart((prev) =>
                            prev.map((c, i) =>
                              i === idx ? { ...c, qty: Math.max(1, Number(e.target.value) || 1) } : c
                            )
                          )
                        }
                      />
                      <button
                        type="button"
                        className="grid-icon-btn"
                        onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="row-between pos-cart-total">
                <strong>{translateErpLabel('Grand Total', i18n.language)}</strong>
                <strong>
                  ₹ {cartTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                disabled={creatingInvoice || cart.length === 0}
                onClick={handleCheckout}
              >
                {creatingInvoice ? t('common.saving') : t('posModule.completeOrderBtn')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create POS Opening Entry Modal (Image 2 1:1) */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => !submittingOpening && setModalOpen(false)}>
          <div className="qe-modal pos-opening-modal" onClick={(e) => e.stopPropagation()}>
            <div className="qe-header">
              <h3>{t('posModule.createOpeningTitle')}</h3>
            </div>

            <form onSubmit={handleSubmitOpeningEntry}>
              <div className="qe-body">
                <div className="qe-field" style={{ position: 'relative' }}>
                  <label className="qe-label">
                    {translateErpLabel('Company', i18n.language)} <span className="qe-req">*</span>
                  </label>
                  <div className="pos-company-input-wrap">
                    <input
                      type="text"
                      className="qe-input qe-input-highlight pos-company-input"
                      value={entryCompany}
                      onFocus={() => setCompanyFocused(true)}
                      onBlur={() => setTimeout(() => setCompanyFocused(false), 160)}
                      onChange={(e) => {
                        setEntryCompany(e.target.value);
                        setOpeningError('');
                      }}
                    />
                    {entryCompany.trim() && (
                      <button
                        type="button"
                        className="pos-link-arrow-btn"
                        title={translateErpLabel('Company', i18n.language)}
                        onClick={() => {
                          setModalOpen(false);
                          navigate(`/doctype/Company/${encodeURIComponent(entryCompany.trim())}`);
                        }}
                      >
                        <ArrowRight size={13} />
                      </button>
                    )}
                  </div>
                  {companyFocused && companyOpts.length > 0 && (
                    <div className="qe-suggestions">
                      {companyOpts.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          className="qe-suggestion-item"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setEntryCompany(opt.value);
                            setCompanyFocused(false);
                          }}
                        >
                          {opt.value}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="qe-field" style={{ position: 'relative' }}>
                  <label className="qe-label">
                    {translateErpLabel('POS Profile', i18n.language)} <span className="qe-req">*</span>
                  </label>
                  <input
                    type="text"
                    className="qe-input"
                    value={posProfile}
                    onFocus={() => setProfileFocused(true)}
                    onBlur={() => setTimeout(() => setProfileFocused(false), 160)}
                    onChange={(e) => {
                      setPosProfile(e.target.value);
                      setOpeningError('');
                    }}
                  />
                  {profileFocused && profileOpts.length > 0 && (
                    <div className="qe-suggestions">
                      {profileOpts.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          className="qe-suggestion-item"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectProfile(opt.value);
                          }}
                        >
                          {opt.value}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="qe-field" style={{ marginBottom: 4 }}>
                  <label className="qe-label">{t('posModule.openingBalanceDetails')}</label>
                  <div
                    className={`pos-opening-table-wrap ${
                      balanceDetails.length === 0 ? 'empty-req' : ''
                    }`}
                  >
                    <table className="pos-opening-table">
                      <thead>
                        <tr>
                          <th style={{ width: 32 }}>
                            <input
                              type="checkbox"
                              checked={
                                balanceDetails.length > 0 &&
                                selectedRows.length === balanceDetails.length
                              }
                              disabled={balanceDetails.length === 0}
                              onChange={(e) =>
                                setSelectedRows(
                                  e.target.checked ? balanceDetails.map((_, i) => i) : []
                                )
                              }
                            />
                          </th>
                          <th>
                            {t('posModule.modeOfPayment')} <span className="qe-req">*</span>
                          </th>
                          <th style={{ textAlign: 'right' }}>{t('posModule.openingAmount')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {balanceDetails.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="pos-opening-norows">
                              {t('desk.noRows')}
                            </td>
                          </tr>
                        ) : (
                          balanceDetails.map((row, idx) => (
                            <tr key={idx}>
                              <td>
                                <input
                                  type="checkbox"
                                  checked={selectedRows.includes(idx)}
                                  onChange={() => toggleSelectRow(idx)}
                                />
                              </td>
                              <td style={{ position: 'relative' }}>
                                <input
                                  type="text"
                                  className="grid-cell-input"
                                  value={row.mode_of_payment}
                                  placeholder={t('posModule.modeOfPayment')}
                                  onFocus={() => setActiveModeRow(idx)}
                                  onBlur={() => setTimeout(() => setActiveModeRow(-1), 160)}
                                  onChange={(e) =>
                                    updateBalanceRow(idx, 'mode_of_payment', e.target.value)
                                  }
                                />
                                {activeModeRow === idx && modeOpts.length > 0 && (
                                  <div className="qe-suggestions">
                                    {modeOpts.map((opt) => (
                                      <button
                                        key={opt.value}
                                        type="button"
                                        className="qe-suggestion-item"
                                        onMouseDown={(e) => {
                                          e.preventDefault();
                                          updateBalanceRow(idx, 'mode_of_payment', opt.value);
                                          setActiveModeRow(-1);
                                        }}
                                      >
                                        {opt.value}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td>
                                <input
                                  type="number"
                                  step="any"
                                  className="grid-cell-input num"
                                  value={row.opening_amount}
                                  onChange={(e) =>
                                    updateBalanceRow(idx, 'opening_amount', e.target.value)
                                  }
                                />
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                    <button
                      type="button"
                      className="grid-action-btn"
                      onClick={addBalanceRow}
                    >
                      {t('gridImport.addRowBtn')}
                    </button>
                    {selectedRows.length > 0 && (
                      <button
                        type="button"
                        className="grid-action-btn danger"
                        onClick={removeSelectedBalanceRows}
                      >
                        {t('common.delete')} ({selectedRows.length})
                      </button>
                    )}
                  </div>
                </div>

                {openingError && (
                  <div className="error-text" style={{ marginTop: 10 }}>
                    {openingError}
                  </div>
                )}
              </div>

              <div className="qe-footer" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm qe-save-btn"
                  disabled={submittingOpening}
                >
                  {submittingOpening ? t('common.saving') : t('common.submit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
