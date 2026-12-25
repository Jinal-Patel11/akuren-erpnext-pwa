import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { saveDoc, searchLinkOptions } from '../api/doctype';
import { translateErpLabel } from '../utils/erpLabels';
import FrappeDatePicker from './FrappeDatePicker';

function AccountSearchInput({ company = '', value = '', onChange, lang = 'en', placeholder = '' }) {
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
    const close = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    const filters = company ? { company, is_group: 0 } : { is_group: 0 };
    searchLinkOptions('Account', query, 20, filters)
      .then((list) => {
        if (active) setOptions(list || []);
      })
      .catch(() => {
        if (active) setOptions([]);
      });
    return () => {
      active = false;
    };
  }, [open, query, company]);

  return (
    <div ref={wrapRef} className="ws-cf-link-wrap" style={{ position: 'relative' }}>
      <input
        type="text"
        className="qe-input"
        value={query}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          const next = e.target.value;
          setQuery(next);
          onChange(next);
          if (!open) setOpen(true);
        }}
      />
      {open && (
        <div className="ws-cf-link-menu" style={{ zIndex: 60 }}>
          {options.length === 0 ? (
            <div style={{ padding: '6px 10px', fontSize: 12, color: 'var(--text-muted)' }}>
              {t('common.noRecords')}
            </div>
          ) : (
            options.map((opt) => (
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
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default function QuickJournalEntryModal({
  isOpen,
  company = '',
  defaultDate = '',
  defaultSeries = 'ACC-JV-.YYYY.-',
  seriesOptions = ['ACC-JV-.YYYY.-'],
  onClose,
  onCreated,
}) {
  const { t, i18n } = useTranslation();
  const [amount, setAmount] = useState('');
  const [debitAccount, setDebitAccount] = useState('');
  const [creditAccount, setCreditAccount] = useState('');
  const [date, setDate] = useState(defaultDate || '');
  const [remark, setRemark] = useState('');
  const [series, setSeries] = useState(defaultSeries || 'ACC-JV-.YYYY.-');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setAmount('');
    setDebitAccount('');
    setCreditAccount('');
    setDate(defaultDate || '');
    setRemark('');
    setSeries(defaultSeries || seriesOptions[0] || 'ACC-JV-.YYYY.-');
    setError('');
  }, [isOpen, defaultDate, defaultSeries, seriesOptions]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const numAmt = Number(amount);
    if (!numAmt || numAmt <= 0) {
      setError(`${translateErpLabel('Amount', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }
    if (!debitAccount.trim()) {
      setError(`${translateErpLabel('Debit Account', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }
    if (!creditAccount.trim()) {
      setError(`${translateErpLabel('Credit Account', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }
    if (!date) {
      setError(`${translateErpLabel('Date', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        doctype: 'Journal Entry',
        voucher_type: 'Journal Entry',
        naming_series: series,
        posting_date: date,
        ...(company ? { company } : {}),
        ...(remark.trim() ? { user_remark: remark.trim() } : {}),
        accounts: [
          {
            doctype: 'Journal Entry Account',
            account: debitAccount.trim(),
            debit_in_account_currency: numAmt,
            credit_in_account_currency: 0,
            debit: numAmt,
            credit: 0,
          },
          {
            doctype: 'Journal Entry Account',
            account: creditAccount.trim(),
            debit_in_account_currency: 0,
            credit_in_account_currency: numAmt,
            debit: 0,
            credit: numAmt,
          },
        ],
        total_debit: numAmt,
        total_credit: numAmt,
      };
      const saved = await saveDoc('Journal Entry', payload, { isNew: true });
      onCreated?.(saved);
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => !saving && onClose?.()}>
      <div className="qe-modal" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('journalEntry.quickEntryTitle')}</h3>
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
                {translateErpLabel('Amount', i18n.language)} <span className="qe-req">*</span>
              </label>
              <input
                type="number"
                step="any"
                className="qe-input"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (error) setError('');
                }}
                autoFocus
              />
            </div>

            <div className="qe-field">
              <label className="qe-label">
                {translateErpLabel('Debit Account', i18n.language)} <span className="qe-req">*</span>
              </label>
              <AccountSearchInput
                company={company}
                value={debitAccount}
                onChange={setDebitAccount}
                lang={i18n.language}
              />
            </div>

            <div className="qe-field">
              <label className="qe-label">
                {translateErpLabel('Credit Account', i18n.language)} <span className="qe-req">*</span>
              </label>
              <AccountSearchInput
                company={company}
                value={creditAccount}
                onChange={setCreditAccount}
                lang={i18n.language}
              />
            </div>

            <div className="qe-field">
              <label className="qe-label">
                {translateErpLabel('Date', i18n.language)} <span className="qe-req">*</span>
              </label>
              <FrappeDatePicker
                className="qe-input"
                value={date}
                onChange={setDate}
              />
            </div>

            <div className="qe-field">
              <label className="qe-label">{translateErpLabel('Remark', i18n.language)}</label>
              <textarea
                className="qe-input"
                rows={4}
                style={{ height: 'auto', minHeight: 92, paddingTop: 8, paddingBottom: 8, resize: 'vertical' }}
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
              />
            </div>

            <div className="qe-field" style={{ marginBottom: 4 }}>
              <label className="qe-label">
                {translateErpLabel('Series', i18n.language)} <span className="qe-req">*</span>
              </label>
              <select
                className="qe-input qe-select"
                value={series}
                onChange={(e) => setSeries(e.target.value)}
              >
                {(seriesOptions?.length ? seriesOptions : ['ACC-JV-.YYYY.-']).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {error && (
              <div className="error-text" style={{ marginTop: 10 }}>
                {error}
              </div>
            )}
          </div>

          <div className="qe-footer" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary btn-sm qe-save-btn" disabled={saving}>
              {saving ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
