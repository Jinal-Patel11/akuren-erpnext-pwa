import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronsUpDown, X } from 'lucide-react';
import { saveDoc, searchLinkOptions } from '../api/doctype';
import { translateErpLabel } from '../utils/erpLabels';

export default function PrintFormatQuickModal({ initialValues = {}, onClose, onSaved }) {
  const { t, i18n } = useTranslation();
  const [printFormatFor, setPrintFormatFor] = useState(
    initialValues.print_format_for || (initialValues.report ? 'Report' : 'DocType')
  );
  const [docTypeVal, setDocTypeVal] = useState(initialValues.doc_type || '');
  const [reportVal, setReportVal] = useState(initialValues.report || '');
  const [formatName, setFormatName] = useState(initialValues.name || '');
  const [startWith, setStartWith] = useState('Print Format Editor');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [suggestField, setSuggestField] = useState('');
  const [suggestions, setSuggestions] = useState([]);

  useEffect(() => {
    setSuggestField('');
    setSuggestions([]);
  }, [printFormatFor]);

  const loadSuggestions = (field, targetDoctype, txt = '') => {
    searchLinkOptions(targetDoctype, String(txt || '').trim())
      .then((opts) => {
        setSuggestField(field);
        setSuggestions(opts || []);
      })
      .catch(() => {
        setSuggestField(field);
        setSuggestions([]);
      });
  };

  const handleCreate = async (e) => {
    e?.preventDefault();
    const targetVal = printFormatFor === 'Report' ? reportVal.trim() : docTypeVal.trim();
    if (!targetVal) {
      setError(
        `${translateErpLabel(printFormatFor === 'Report' ? 'Report' : 'DocType', i18n.language)} ${t('listTools.isRequired')}`
      );
      return;
    }
    if (!formatName.trim()) {
      setError(`${translateErpLabel('Name', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }

    setSaving(true);
    setError('');
    try {
      const isHtml = startWith === 'HTML';
      const payload = {
        doctype: 'Print Format',
        name: formatName.trim(),
        print_format_for: printFormatFor,
        ...(printFormatFor === 'Report' ? { report: targetVal } : { doc_type: targetVal }),
        custom_format: isHtml ? 1 : 0,
        ...(isHtml ? { print_format_type: 'Jinja' } : {}),
        standard: 'No',
      };
      const created = await saveDoc('Print Format', payload, { isNew: true });
      onSaved?.(created);
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => !saving && onClose?.()}>
      <div className="qe-modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('printFormatModule.modalTitle')}</h3>
          <button
            type="button"
            className="qe-close-btn"
            onClick={() => !saving && onClose?.()}
            aria-label={t('common.close')}
          >
            <X size={17} />
          </button>
        </div>

        <form onSubmit={handleCreate}>
          <div className="qe-body">
            {error && <div className="banner banner-error" style={{ marginBottom: 10 }}>{error}</div>}

            <div className="qe-field">
              <label className="qe-label">
                {translateErpLabel('Print Format For', i18n.language)} <span className="qe-req">*</span>
              </label>
              <div className="qe-select-wrap">
                <select
                  className="qe-input qe-select"
                  value={printFormatFor}
                  onChange={(e) => setPrintFormatFor(e.target.value)}
                >
                  <option value="DocType">{translateErpLabel('DocType', i18n.language)}</option>
                  <option value="Report">{translateErpLabel('Report', i18n.language)}</option>
                </select>
                <ChevronsUpDown size={13} className="qe-select-chevron" />
              </div>
            </div>

            {printFormatFor === 'DocType' ? (
              <div className="qe-field" style={{ position: 'relative' }}>
                <label className="qe-label">
                  {translateErpLabel('DocType', i18n.language)} <span className="qe-req">*</span>
                </label>
                <input
                  type="text"
                  className="qe-input"
                  value={docTypeVal}
                  onFocus={() => loadSuggestions('doc_type', 'DocType', docTypeVal)}
                  onBlur={() => setTimeout(() => setSuggestField((f) => (f === 'doc_type' ? '' : f)), 160)}
                  onChange={(e) => {
                    setDocTypeVal(e.target.value);
                    if (error) setError('');
                    loadSuggestions('doc_type', 'DocType', e.target.value);
                  }}
                />
                {suggestField === 'doc_type' && suggestions.length > 0 && (
                  <div className="qe-suggestions">
                    {suggestions.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className="qe-suggestion-item"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setDocTypeVal(opt.value);
                          setSuggestField('');
                        }}
                      >
                        <strong>{opt.value}</strong>
                        {opt.description && (
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{opt.description}</div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="qe-field" style={{ position: 'relative' }}>
                <label className="qe-label">
                  {translateErpLabel('Report', i18n.language)} <span className="qe-req">*</span>
                </label>
                <input
                  type="text"
                  className="qe-input"
                  value={reportVal}
                  onFocus={() => loadSuggestions('report', 'Report', reportVal)}
                  onBlur={() => setTimeout(() => setSuggestField((f) => (f === 'report' ? '' : f)), 160)}
                  onChange={(e) => {
                    setReportVal(e.target.value);
                    if (error) setError('');
                    loadSuggestions('report', 'Report', e.target.value);
                  }}
                />
                {suggestField === 'report' && suggestions.length > 0 && (
                  <div className="qe-suggestions">
                    {suggestions.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className="qe-suggestion-item"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setReportVal(opt.value);
                          setSuggestField('');
                        }}
                      >
                        <strong>{opt.value}</strong>
                        {opt.description && (
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{opt.description}</div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="qe-field">
              <label className="qe-label">
                {translateErpLabel('Name', i18n.language)} <span className="qe-req">*</span>
              </label>
              <input
                type="text"
                className="qe-input"
                value={formatName}
                onChange={(e) => {
                  setFormatName(e.target.value);
                  if (error) setError('');
                }}
              />
            </div>

            <div className="qe-field" style={{ marginBottom: 4 }}>
              <label className="qe-label">
                {t('printFormatModule.startWith')}
              </label>
              <div className="qe-select-wrap">
                <select
                  className="qe-input qe-select"
                  value={startWith}
                  onChange={(e) => setStartWith(e.target.value)}
                >
                  <option value="Print Format Editor">{t('printFormatModule.printFormatEditor')}</option>
                  <option value="HTML">{translateErpLabel('HTML', i18n.language)}</option>
                </select>
                <ChevronsUpDown size={13} className="qe-select-chevron" />
              </div>
              <p className="items-field-help" style={{ marginTop: 6 }}>
                {t('printFormatModule.startWithHelp')}
              </p>
            </div>
          </div>

          <div className="qe-footer" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary btn-sm qe-save-btn" disabled={saving}>
              {saving ? t('common.saving') : translateErpLabel('Create', i18n.language)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
