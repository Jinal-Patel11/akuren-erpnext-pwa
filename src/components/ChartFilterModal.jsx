import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, Plus, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { fetchChartFilterSchema } from '../api/workspace';
import { searchLinkOptions } from '../api/doctype';
import { translateErpLabel } from '../utils/erpLabels';

const DOC_OPERATORS = [
  { value: '=', label: 'Equals' },
  { value: '!=', label: 'Not Equals' },
  { value: 'like', label: 'Like' },
  { value: 'not like', label: 'Not Like' },
  { value: '>', label: '>' },
  { value: '<', label: '<' },
  { value: '>=', label: '>=' },
  { value: '<=', label: '<=' },
  { value: 'in', label: 'In' },
];

function LinkFilterInput({ doctype, value, placeholder, onChange }) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState([]);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const loadOpts = async (txt) => {
    if (!doctype) return;
    const list = await searchLinkOptions(doctype, txt || '');
    setOptions(list);
  };

  return (
    <div ref={wrapRef} className="ws-cf-link-wrap">
      <input
        type="text"
        className="ws-cf-input"
        value={value ?? ''}
        placeholder={placeholder}
        onFocus={() => {
          setOpen(true);
          loadOpts('');
        }}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          loadOpts(e.target.value);
        }}
      />
      {doctype && <ArrowRight size={14} className="ws-cf-link-arrow" />}
      {open && options.length > 0 && (
        <div className="ws-cf-link-menu">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className="ws-cf-link-option"
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
            >
              <span>{opt.value}</span>
              {opt.description && <small>{opt.description}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MultiSelectFilterInput({ field, values = [], t, lang, onChange }) {
  const [open, setOpen] = useState(false);
  const [fetchedOpts, setFetchedOpts] = useState([]);
  const wrapRef = useRef(null);

  const selected = Array.isArray(values)
    ? values
    : values
      ? String(values).split(',').map((s) => s.trim()).filter(Boolean)
      : [];

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (typeof field.options === 'string' && field.options && !field.options.includes('\n')) {
      searchLinkOptions(field.options, '').then((list) =>
        setFetchedOpts(list.map((o) => o.value))
      );
    }
  }, [open, field.options]);

  const staticOpts = useMemo(() => {
    if (Array.isArray(field.options)) return field.options.filter(Boolean);
    if (typeof field.options === 'string' && field.options.includes('\n')) {
      return field.options.split('\n').map((s) => s.trim()).filter(Boolean);
    }
    return [];
  }, [field.options]);

  const allOpts = Array.from(new Set([...staticOpts, ...fetchedOpts, ...selected]));

  const toggleVal = (val) => {
    if (selected.includes(val)) {
      onChange(selected.filter((x) => x !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  return (
    <div ref={wrapRef} className="ws-cf-multi-wrap">
      <button
        type="button"
        className="ws-cf-input ws-cf-multi-trigger"
        onClick={() => setOpen((v) => !v)}
      >
        <span>
          {selected.length > 0
            ? t('workspace.valuesSelected', { count: selected.length })
            : t('common.select')}
        </span>
        <ChevronDown size={14} color="var(--text-muted)" />
      </button>

      {open && (
        <div className="ws-cf-multi-menu">
          {allOpts.length === 0 ? (
            <div style={{ padding: '6px 8px', fontSize: 12, color: 'var(--text-muted)' }}>
              {t('common.noRecords')}
            </div>
          ) : (
            allOpts.map((opt) => (
              <label key={opt} className="ws-cf-multi-item">
                <input
                  type="checkbox"
                  checked={selected.includes(opt)}
                  onChange={() => toggleVal(opt)}
                />
                <span>{translateErpLabel(opt, lang)}</span>
              </label>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default function ChartFilterModal({
  isOpen,
  onClose,
  chartDoc,
  chartTitle,
  currentFilters,
  onApply,
}) {
  const { t, i18n } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState('report');
  const [schemaFields, setSchemaFields] = useState([]);
  const [dividerBefore, setDividerBefore] = useState('');
  const [hasMidSetButton, setHasMidSetButton] = useState(false);
  const [formValues, setFormValues] = useState({});
  const [docRows, setDocRows] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !chartDoc) return undefined;
    let active = true;
    setLoading(true);
    setError('');

    fetchChartFilterSchema(chartDoc, currentFilters)
      .then((res) => {
        if (!active) return;
        setMode(res.mode);
        setSchemaFields(res.fields || []);
        setDividerBefore(res.dividerBefore || '');
        setHasMidSetButton(Boolean(res.hasMidSetButton));

        if (res.mode === 'doctype') {
          const existing = Array.isArray(currentFilters)
            ? currentFilters
                .filter((r) => Array.isArray(r) && r.length >= 4)
                .map((r) => ({ fieldname: r[1], operator: r[2], value: r[3] }))
            : [];
          setDocRows(existing.length > 0 ? existing : []);
        } else {
          const init = {};
          (res.fields || []).forEach((f) => {
            const cur = currentFilters && !Array.isArray(currentFilters)
              ? currentFilters[f.fieldname]
              : undefined;
            init[f.fieldname] = cur !== undefined ? cur : f.default ?? '';
          });
          setFormValues(init);
        }
      })
      .catch(() => {
        if (active) setSchemaFields([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, chartDoc, currentFilters]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filterableDocFields = (schemaFields || []).filter(
    (f) =>
      f?.fieldname &&
      !['Section Break', 'Column Break', 'Tab Break', 'HTML', 'Table', 'Button'].includes(f.fieldtype)
  );

  const visibleReportFields = (schemaFields || []).filter((f) => {
    if (f.hidden) return false;
    if (
      f.showWhenValues &&
      !f.showWhenValues.values.includes(String(formValues[f.showWhenValues.fieldname] ?? ''))
    ) {
      return false;
    }
    return true;
  });

  const handleSet = (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'doctype') {
      const dt = chartDoc?.document_type;
      const validTuples = docRows
        .filter((r) => r.fieldname && r.value !== '' && r.value !== undefined)
        .map((r) => [dt, r.fieldname, r.operator || '=', r.value]);
      onApply(validTuples);
      onClose();
      return;
    }

    for (const f of visibleReportFields) {
      const val = formValues[f.fieldname];
      const empty = val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0);
      if (f.reqd && empty) {
        setError(`${translateErpLabel(f.label, i18n.language)} *`);
        return;
      }
    }

    const cleaned = {};
    Object.entries(formValues).forEach(([k, v]) => {
      if (Array.isArray(v) && v.length === 0) return;
      if (v !== '' && v !== undefined && v !== null) {
        cleaned[k] = v;
      }
    });
    onApply(cleaned);
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet ws-cf-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ws-cf-head">
          <strong style={{ fontSize: 16 }}>
            {t('workspace.setFiltersFor', {
              name: translateErpLabel(chartTitle || chartDoc?.chart_name || '', i18n.language),
            })}
          </strong>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSet} className="ws-cf-form">
          {error && <div className="banner banner-danger" style={{ marginBottom: 10 }}>{error}</div>}

          {loading ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              {t('common.loading')}
            </div>
          ) : mode === 'doctype' ? (
            <div className="stack-sm">
              {docRows.length === 0 && (
                <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '6px 0' }}>
                  {t('desk.noActiveFilters')}
                </div>
              )}
              {docRows.map((row, idx) => (
                <div key={idx} className="ws-cf-doc-row">
                  <select
                    className="ws-cf-input"
                    value={row.fieldname}
                    onChange={(e) =>
                      setDocRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, fieldname: e.target.value } : r))
                      )
                    }
                  >
                    <option value="">{t('common.select')}</option>
                    {filterableDocFields.map((df) => (
                      <option key={df.fieldname} value={df.fieldname}>
                        {translateErpLabel(df.label || df.fieldname, i18n.language)}
                      </option>
                    ))}
                  </select>
                  <select
                    className="ws-cf-input"
                    value={row.operator || '='}
                    onChange={(e) =>
                      setDocRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, operator: e.target.value } : r))
                      )
                    }
                  >
                    {DOC_OPERATORS.map((op) => (
                      <option key={op.value} value={op.value}>
                        {op.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    className="ws-cf-input"
                    value={row.value ?? ''}
                    onChange={(e) =>
                      setDocRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                      )
                    }
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setDocRows((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label={t('common.delete')}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
              <div className="row-between" style={{ paddingTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    setDocRows((prev) => [
                      ...prev,
                      {
                        fieldname: filterableDocFields[0]?.fieldname || '',
                        operator: '=',
                        value: '',
                      },
                    ])
                  }
                >
                  <Plus size={13} /> {t('common.add')}
                </button>
                {docRows.length > 0 && (
                  <button
                    type="button"
                    className="mdock-text-btn"
                    onClick={() => setDocRows([])}
                  >
                    {t('common.cancel')}
                  </button>
                )}
              </div>
            </div>
          ) : visibleReportFields.length === 0 ? (
            <div style={{ padding: '12px 2px', color: 'var(--text-muted)', fontSize: 13 }}>
              {t('workspace.noFiltersConfigured')}
            </div>
          ) : (
            <div className="ws-cf-fields">
              {visibleReportFields.map((f) => {
                const lbl = translateErpLabel(f.label || f.fieldname, i18n.language);
                const val = formValues[f.fieldname];

                if (f.fieldtype === 'Check') {
                  return (
                    <label key={f.fieldname} className="ws-cf-check-row">
                      <input
                        type="checkbox"
                        checked={Boolean(val)}
                        onChange={(e) =>
                          setFormValues((prev) => ({ ...prev, [f.fieldname]: e.target.checked ? 1 : 0 }))
                        }
                      />
                      <span>{lbl}</span>
                    </label>
                  );
                }

                return (
                  <React.Fragment key={f.fieldname}>
                    {dividerBefore && f.fieldname === dividerBefore && (
                      <div className="ws-cf-mid-divider">
                        {hasMidSetButton && (
                          <div className="ws-cf-mid-set">
                            <button type="submit" className="btn btn-primary btn-sm">
                              {t('workspace.set')}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                    <div className="ws-cf-field">
                      <label className="ws-cf-label">
                        <span>{lbl}</span>
                        {f.reqd && <span className="ws-cf-req">*</span>}
                      </label>

                      {f.fieldtype === 'Link' ? (
                        <LinkFilterInput
                          doctype={typeof f.options === 'string' ? f.options : ''}
                          value={val}
                          placeholder=""
                          onChange={(nextVal) =>
                            setFormValues((prev) => ({ ...prev, [f.fieldname]: nextVal }))
                          }
                        />
                      ) : f.fieldtype === 'MultiSelectList' ? (
                        <MultiSelectFilterInput
                          field={
                            f.optionsField
                              ? { ...f, options: formValues[f.optionsField] || f.options }
                              : f
                          }
                          values={val}
                          t={t}
                          lang={i18n.language}
                          onChange={(nextArr) =>
                            setFormValues((prev) => ({ ...prev, [f.fieldname]: nextArr }))
                          }
                        />
                      ) : f.fieldtype === 'Select' ? (
                        <select
                          className="ws-cf-input"
                          value={val ?? ''}
                          onChange={(e) =>
                            setFormValues((prev) => ({ ...prev, [f.fieldname]: e.target.value }))
                          }
                        >
                          <option value="">{t('common.select')}</option>
                          {(Array.isArray(f.options)
                            ? f.options
                            : String(f.options || '').split('\n')
                          )
                            .map((o) => String(o).trim())
                            .filter(Boolean)
                            .map((opt) => (
                              <option key={opt} value={opt}>
                                {translateErpLabel(opt, i18n.language)}
                              </option>
                            ))}
                        </select>
                      ) : f.fieldtype === 'Date' ? (
                        <input
                          type="date"
                          className="ws-cf-input"
                          value={String(val || '').slice(0, 10)}
                          onChange={(e) =>
                            setFormValues((prev) => ({ ...prev, [f.fieldname]: e.target.value }))
                          }
                        />
                      ) : (
                        <input
                          type={['Int', 'Float', 'Currency'].includes(f.fieldtype) ? 'number' : 'text'}
                          className="ws-cf-input"
                          value={val ?? ''}
                          onChange={(e) =>
                            setFormValues((prev) => ({ ...prev, [f.fieldname]: e.target.value }))
                          }
                        />
                      )}
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          )}

          <div className="ws-cf-footer">
            <button type="submit" className="btn btn-primary btn-sm">
              {t('workspace.set')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
