import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Camera, Check, Image as ImageIcon, MessageSquare, Plus, Printer, Save, Search, Send, Trash2, XCircle } from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import LinkPickerModal from '../components/LinkPickerModal';
import {
  cancelDoc,
  deleteDoc,
  deleteDocAttachment,
  getDoc,
  getDocAttachments,
  getDocTypeMeta,
  listDocs,
  saveDoc,
  submitDoc,
  uploadDocFile,
} from '../api/doctype';
import { buildApiUrl, resolveFileUrl } from '../api/client';
import { docStatusBadge, getTodayIso } from '../utils/formatters';
import { compressImageFile, isImageUrl } from '../utils/image';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from 'react-i18next';
import { translateErpLabel } from '../utils/erpLabels';

const SKIP_FIELDTYPES = new Set([
  'Section Break',
  'Column Break',
  'Tab Break',
  'HTML',
  'Button',
  'Fold',
  'Heading',
  'Read Only',
]);

function isFieldEditable(field, isSubmitted) {
  if (isSubmitted && !field.allow_on_submit) return false;
  if (field.read_only || field.hidden) return false;
  return true;
}

export default function DocFormPage({ isSingleMode = false }) {
  const { doctype: rawDoctype, name: rawName } = useParams();
  const doctype = decodeURIComponent(rawDoctype || '');
  const docName = isSingleMode ? doctype : decodeURIComponent(rawName || '');
  const isNew = !isSingleMode && docName === 'new';

  const { company } = useAuth();
  const defaultCompanyRef = useRef('');
  defaultCompanyRef.current = company?.name || '';
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [meta, setMeta] = useState(null);
  const [childMetas, setChildMetas] = useState({});
  const [doc, setDoc] = useState({});
  const [attachments, setAttachments] = useState([]);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showAllFields, setShowAllFields] = useState(true);
  const attachCameraRef = useRef(null);
  const attachFileRef = useRef(null);

  const [linkModal, setLinkModal] = useState({
    open: false,
    targetDoctype: '',
    label: '',
    onPick: null,
  });

  const loadForm = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { meta: dtMeta, childMetas: cMetas } = await getDocTypeMeta(doctype);
      setMeta(dtMeta);
      setChildMetas(cMetas || {});

      if (isNew) {
        const initial = { doctype };
        (dtMeta?.fields || []).forEach((f) => {
          if (f.default === 'Today') initial[f.fieldname] = getTodayIso();
          else if (f.default !== undefined && f.default !== null && f.default !== '') {
            initial[f.fieldname] = f.fieldtype === 'Check' ? Number(f.default) : f.default;
          }
          if (f.fieldname === 'company' && defaultCompanyRef.current && !initial.company) {
            initial.company = defaultCompanyRef.current;
          }
        });
        searchParams.forEach((val, key) => {
          if (key && val) initial[key] = val;
        });
        if (location.state?.prefill && typeof location.state.prefill === 'object') {
          Object.entries(location.state.prefill).forEach(([key, val]) => {
            if (key && val !== undefined && val !== null && val !== '') {
              initial[key] = val;
            }
          });
        }
        setDoc(initial);
        setAttachments([]);
      } else {
        const loaded = await getDoc(doctype, docName);
        setDoc(loaded || {});
        if (!dtMeta?.issingle) {
          const [files, cmts] = await Promise.all([
            getDocAttachments(doctype, docName).catch(() => []),
            listDocs('Comment', {
              fields: ['name', 'content', 'comment_by', 'creation'],
              filters: [
                ['reference_doctype', '=', doctype],
                ['reference_name', '=', docName],
                ['comment_type', '=', 'Comment'],
              ],
              limit: 20,
            }).catch(() => []),
          ]);
          setAttachments(files);
          setComments(cmts);
        }
      }
    } catch (err) {
      setError(err?.message || `Failed to load ${doctype}`);
    } finally {
      setLoading(false);
    }
  }, [doctype, docName, isNew]);

  useEffect(() => {
    loadForm();
  }, [loadForm]);

  const isSingle = Boolean(meta?.issingle || isSingleMode);
  const isSubmitted = Number(doc?.docstatus) === 1;
  const isCancelled = Number(doc?.docstatus) === 2;

  const tabbedSections = useMemo(() => {
    const rawFields = (meta?.fields || []).filter((f) => {
      if (f.hidden) return false;
      if (doctype === 'Customer' && (f.fieldname === 'gender' || f.fieldname === 'loyalty_program_tier')) {
        return false;
      }
      if (doctype === 'Customer' && isNew) {
        const lowerLabel = String(f.label || '').trim().toLowerCase();
        if (
          f.fieldname === 'companies' ||
          lowerLabel === 'allowed to transact with' ||
          f.fieldname === 'customer_pos_id' ||
          lowerLabel === 'customer pos id'
        ) {
          return false;
        }
      }
      return true;
    });
    const tabs = [{ label: 'Details', sections: [{ label: '', fields: [] }] }];

    rawFields.forEach((f) => {
      if (f.fieldtype === 'Tab Break') {
        tabs.push({ label: f.label || `Tab ${tabs.length + 1}`, sections: [{ label: '', fields: [] }] });
        return;
      }
      const curTab = tabs[tabs.length - 1];
      if (f.fieldtype === 'Section Break') {
        curTab.sections.push({ label: f.label || '', fields: [] });
        return;
      }
      if (SKIP_FIELDTYPES.has(f.fieldtype)) return;

      const hasVal =
        doc[f.fieldname] !== undefined && doc[f.fieldname] !== null && doc[f.fieldname] !== '';
      const include =
        showAllFields ||
        isSingle ||
        f.reqd ||
        f.in_list_view ||
        f.fieldtype === 'Table' ||
        hasVal ||
        ['naming_series', 'title', 'company', 'posting_date', 'transaction_date', 'status'].includes(
          f.fieldname
        );

      if (include) {
        curTab.sections[curTab.sections.length - 1].fields.push(f);
      }
    });

    const nonEmptyTabs = tabs
      .filter(
        (tb) =>
          !(
            doctype === 'Customer' &&
            isNew &&
            String(tb.label || '').trim().toLowerCase() === 'address & contact'
          )
      )
      .map((tb) => ({
        ...tb,
        sections: tb.sections.filter((sec) => {
          if (
            doctype === 'Customer' &&
            isNew &&
            String(sec.label || '').trim().toLowerCase() === 'references'
          ) {
            return false;
          }
          return sec.fields.length > 0;
        }),
      }))
      .filter((tb) => tb.sections.length > 0);

    return nonEmptyTabs.length > 0 ? nonEmptyTabs : [{ label: 'Details', sections: [] }];
  }, [meta, doc, showAllFields, isSingle, doctype, isNew]);

  const currentTabObj = tabbedSections[activeTab] || tabbedSections[0];

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !doc.name) return;
    setSaving(true);
    setError('');
    try {
      await saveDoc(
        'Comment',
        {
          comment_type: 'Comment',
          reference_doctype: doctype,
          reference_name: doc.name,
          content: commentText.trim(),
        },
        { isNew: true }
      );
      setCommentText('');
      const cmts = await listDocs('Comment', {
        fields: ['name', 'content', 'comment_by', 'creation'],
        filters: [
          ['reference_doctype', '=', doctype],
          ['reference_name', '=', doc.name],
          ['comment_type', '=', 'Comment'],
        ],
        limit: 20,
      }).catch(() => []);
      setComments(cmts);
    } catch (err) {
      setError(err?.message || 'Unable to add comment');
    } finally {
      setSaving(false);
    }
  };

  const setField = (fieldname, value) => {
    setDoc((prev) => ({ ...prev, [fieldname]: value }));
  };

  const handleSave = async () => {
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const saved = await saveDoc(doctype, doc, { isNew, isSingle });
      setDoc(saved);
      setSuccess(isSingle ? `${translateErpLabel(doctype, i18n.language)} — ${t('mySettings.savedMsg')}` : `${t('common.save')}: ${saved.name}`);
      if (isNew && saved?.name) {
        navigate(`/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(saved.name)}`, {
          replace: true,
        });
      }
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const saved = isNew || !doc.name ? await saveDoc(doctype, doc, { isNew: true }) : await saveDoc(doctype, doc, { isNew: false });
      const submitted = await submitDoc(saved);
      setDoc(submitted);
      setSuccess(`${t('common.submit')}: ${submitted.name}`);
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    if (!window.confirm(`${t('common.cancel')} ${translateErpLabel(doctype, i18n.language)} ${doc.name}?`)) return;
    setError('');
    setSaving(true);
    try {
      await cancelDoc(doctype, doc.name);
      await loadForm();
      setSuccess(`${t('common.cancel')}: ${doc.name}`);
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`${t('common.delete')} ${translateErpLabel(doctype, i18n.language)} ${doc.name}?`)) return;
    setError('');
    setSaving(true);
    try {
      await deleteDoc(doctype, doc.name);
      navigate(`/doctype/${encodeURIComponent(doctype)}`, { replace: true });
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleAttachFile = async (e) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (!selectedFiles.length || !doc.name) return;
    setSaving(true);
    setError('');
    try {
      for (const file of selectedFiles) {
        const prepared =
          file.type.startsWith('image/') || isImageUrl(file.name)
            ? await compressImageFile(file)
            : file;
        await uploadDocFile(doctype, doc.name, prepared, false);
      }
      const files = await getDocAttachments(doctype, doc.name);
      setAttachments(files);
      setSuccess(t('parts.uploadSuccess'));
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSaving(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleRemoveAttachment = async (file) => {
    if (!doc.name) return;
    setSaving(true);
    setError('');
    try {
      await deleteDocAttachment(doctype, doc.name, file);
      setAttachments((prev) =>
        prev.filter((f) => !(f.name === file.name && f.file_url === file.file_url))
      );
      setSuccess(t('parts.photoRemoved'));
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const addChildRow = (tableField) => {
    const existing = Array.isArray(doc[tableField.fieldname]) ? doc[tableField.fieldname] : [];
    setField(tableField.fieldname, [...existing, { doctype: tableField.options }]);
  };

  const updateChildCell = (tableFieldname, rowIdx, cellName, val) => {
    const rows = Array.isArray(doc[tableFieldname]) ? [...doc[tableFieldname]] : [];
    rows[rowIdx] = { ...rows[rowIdx], [cellName]: val };
    setField(tableFieldname, rows);
  };

  const removeChildRow = (tableFieldname, rowIdx) => {
    const rows = Array.isArray(doc[tableFieldname]) ? doc[tableFieldname] : [];
    setField(
      tableFieldname,
      rows.filter((_, idx) => idx !== rowIdx)
    );
  };

  const renderFieldInput = (field, value, onChange, disabled) => {
    if (field.fieldtype === 'Check') {
      return (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', minHeight: 34 }}>
          <input
            type="checkbox"
            checked={Boolean(Number(value))}
            disabled={disabled}
            onChange={(e) => onChange(e.target.checked ? 1 : 0)}
            style={{ width: 18, height: 18 }}
          />
          <span style={{ fontSize: 13.5, fontWeight: 500 }}>{translateErpLabel(field.label || field.fieldname, i18n.language)}</span>
        </label>
      );
    }

    if (field.fieldtype === 'Select') {
      const opts = String(field.options || '')
        .split('\n')
        .map((o) => o.trim())
        .filter(Boolean);
      return (
        <select
          className="form-select"
          value={value ?? ''}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">{t('common.select')}</option>
          {opts.map((o) => (
            <option key={o} value={o}>
              {translateErpLabel(o, i18n.language)}
            </option>
          ))}
        </select>
      );
    }

    if (field.fieldtype === 'Link') {
      return (
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            type="text"
            className="form-input"
            value={value ?? ''}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            placeholder={t('desk.selectItemTitle', { name: translateErpLabel(field.options, i18n.language) })}
          />
          {!disabled && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ width: 42, padding: 0, flexShrink: 0 }}
              onClick={() =>
                setLinkModal({
                  open: true,
                  targetDoctype: field.options,
                  label: translateErpLabel(field.label || field.fieldname, i18n.language),
                  onPick: (picked) => onChange(picked),
                })
              }
              title={t('desk.searchItemTitle', { name: translateErpLabel(field.options, i18n.language) })}
            >
              <Search size={16} />
            </button>
          )}
        </div>
      );
    }

    if (['Int', 'Float', 'Currency', 'Percent'].includes(field.fieldtype)) {
      return (
        <input
          type="number"
          step={field.fieldtype === 'Int' ? '1' : 'any'}
          className="form-input"
          value={value ?? ''}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    }

    if (field.fieldtype === 'Date') {
      return (
        <input
          type="date"
          className="form-input"
          value={value ?? ''}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    }

    if (['Small Text', 'Text', 'Long Text', 'Text Editor', 'Code'].includes(field.fieldtype)) {
      return (
        <textarea
          rows={2}
          className="form-textarea"
          value={value ?? ''}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    }

    return (
      <input
        type="text"
        className="form-input"
        value={value ?? ''}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  };

  const badge = meta?.is_submittable && !isNew ? docStatusBadge(doc.docstatus) : null;

  const localizedDoctype = translateErpLabel(doctype, i18n.language);

  return (
    <AppShell
      title={isSingle ? localizedDoctype : isNew ? `New ${doctype}` : doc.name || localizedDoctype}
      subtitle={isSingle ? undefined : localizedDoctype}
      showBack
    >
      {loading ? (
        <AkurenLoader size="md" label={localizedDoctype} />
      ) : (
        <div className="stack-md">
          {error && <div className="banner banner-danger">{error}</div>}
          {success && <div className="banner banner-success">{success}</div>}

          {/* Action Toolbar */}
          <div className="erp-card erp-card-amber row-between" style={{ flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: 15 }}>
                {isSingle
                  ? localizedDoctype
                  : isNew
                  ? translateErpLabel(`New ${doctype}`, i18n.language)
                  : doc.name}
              </strong>
              {badge && <span className={`badge ${badge.className}`}>{t(badge.labelKey)}</span>}
              {!isSingle && isNew && <span className="badge badge-warning">{t('desk.notSaved')}</span>}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {!isSingle && !isNew && doc.name && (
                <a
                  href={buildApiUrl(
                    `/printview?doctype=${encodeURIComponent(doctype)}&name=${encodeURIComponent(doc.name)}`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline btn-sm"
                >
                  <Printer size={15} />
                  <span>{t('common.print')}</span>
                </a>
              )}

              {!isSingle && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setShowAllFields((v) => !v)}
                >
                  {showAllFields ? t('desk.compactFields') : t('desk.allFields')}
                </button>
              )}

              {!isSubmitted && !isCancelled && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={saving}
                  onClick={handleSave}
                >
                  <Save size={15} />
                  <span>{saving ? t('common.saving') : t('common.save')}</span>
                </button>
              )}

              {Boolean(meta?.is_submittable) && !isSubmitted && !isCancelled && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={saving}
                  onClick={handleSubmit}
                >
                  <Check size={15} />
                  <span>{t('common.submit')}</span>
                </button>
              )}

              {Boolean(meta?.is_submittable) && isSubmitted && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={saving}
                  onClick={handleCancel}
                >
                  <XCircle size={15} />
                  <span>{t('common.cancel')}</span>
                </button>
              )}

              {!isSingle && !isNew && !isSubmitted && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={saving}
                  onClick={handleDelete}
                >
                  <Trash2 size={15} />
                  <span>{t('common.delete')}</span>
                </button>
              )}
            </div>
          </div>

          {/* Frappe Form Tabs */}
          {tabbedSections.length > 1 && (
            <div className="chip-row">
              {tabbedSections.map((tb, idx) => (
                <button
                  key={`${tb.label}-${idx}`}
                  type="button"
                  className={`chip ${activeTab === idx ? 'active' : ''}`}
                  onClick={() => setActiveTab(idx)}
                >
                  {translateErpLabel(tb.label, i18n.language)}
                </button>
              ))}
            </div>
          )}

          {/* Dynamic Sections & Fields */}
          <div className="stack-md">
            {(currentTabObj?.sections || []).map((section, sIdx) => (
              <div key={`${section.label}-${sIdx}`} className="erp-card">
                {section.label && (
                  <div className="section-header">
                    <h3 className="section-title">{translateErpLabel(section.label, i18n.language)}</h3>
                  </div>
                )}
                {section.fields.map((field) => {
                  const disabled = !isFieldEditable(field, isSubmitted || isCancelled);

                  if (field.fieldtype === 'Table') {
                    const cMeta = childMetas[field.options];
                    const childFields = (cMeta?.fields || [])
                      .filter(
                        (cf) =>
                          !SKIP_FIELDTYPES.has(cf.fieldtype) &&
                          !cf.hidden &&
                          (cf.in_list_view || cf.reqd)
                      )
                      .slice(0, 6);
                    const rows = Array.isArray(doc[field.fieldname]) ? doc[field.fieldname] : [];

                    return (
                      <div
                        key={field.fieldname}
                        style={{
                          marginTop: 10,
                          marginBottom: 10,
                          paddingTop: 10,
                          borderTop: '1px solid var(--border-color)',
                        }}
                      >
                        <div className="section-header">
                          <strong className="form-label">{translateErpLabel(field.label || field.fieldname, i18n.language)}</strong>
                          {!disabled && (
                            <button
                              type="button"
                              className="btn btn-amber btn-sm"
                              onClick={() => addChildRow(field)}
                            >
                              <Plus size={14} /> {t('desk.addRow')}
                            </button>
                          )}
                        </div>

                        {rows.length === 0 ? (
                          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t('desk.noRows')}</div>
                        ) : (
                          <div className="stack-sm">
                            {rows.map((r, rIdx) => (
                              <div key={r.name || rIdx} className="child-row-card">
                                <div className="row-between" style={{ marginBottom: 8 }}>
                                  <span style={{ fontSize: 12, fontWeight: 700 }}>{t('desk.rowNumber')}{rIdx + 1}</span>
                                  {!disabled && (
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      style={{ minHeight: 28, padding: '0 8px' }}
                                      onClick={() => removeChildRow(field.fieldname, rIdx)}
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  )}
                                </div>
                                <div className="grid-2">
                                  {childFields.map((cf) => (
                                    <div key={cf.fieldname}>
                                      {cf.fieldtype !== 'Check' && (
                                        <label className="form-label" style={{ fontSize: 11.5 }}>
                                          {translateErpLabel(cf.label || cf.fieldname, i18n.language)}
                                        </label>
                                      )}
                                      {renderFieldInput(
                                        cf,
                                        r[cf.fieldname],
                                        (val) => updateChildCell(field.fieldname, rIdx, cf.fieldname, val),
                                        disabled || Boolean(cf.read_only)
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div key={field.fieldname} className="form-group">
                      {field.fieldtype !== 'Check' && (
                        <label className="form-label">
                          {translateErpLabel(
                            doctype === 'Customer' && field.fieldname === 'default_currency'
                              ? 'Billing Currency'
                              : field.label || field.fieldname,
                            i18n.language
                          )}
                          {field.reqd ? ' *' : ''}
                        </label>
                      )}
                      {renderFieldInput(
                        field,
                        doc[field.fieldname],
                        (val) => setField(field.fieldname, val),
                        disabled
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Attachments */}
          {!isSingle && !isNew && doc.name && (
            <div className="erp-card">
              <div className="section-header" style={{ flexWrap: 'wrap', gap: 8 }}>
                <h2 className="section-title">
                  {t('desk.attachments')} ({attachments.length})
                </h2>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={saving}
                    onClick={() => attachCameraRef.current?.click()}
                  >
                    <Camera size={15} />
                    <span>{t('parts.capturePhoto')}</span>
                  </button>
                  <input
                    ref={attachCameraRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    style={{ position: 'fixed', left: '-9999px', width: 1, height: 1, opacity: 0 }}
                    onChange={handleAttachFile}
                  />

                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={saving}
                    onClick={() => attachFileRef.current?.click()}
                  >
                    <ImageIcon size={15} />
                    <span>{t('desk.uploadAttachment')}</span>
                  </button>
                  <input
                    ref={attachFileRef}
                    type="file"
                    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv"
                    multiple
                    style={{ position: 'fixed', left: '-9999px', width: 1, height: 1, opacity: 0 }}
                    onChange={handleAttachFile}
                  />
                </div>
              </div>
              {attachments.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{t('desk.noAttachments')}</div>
              ) : (
                <div className="stack-sm">
                  {attachments.map((f) => (
                    <div
                      key={f.name || f.file_url}
                      className="erp-card"
                      style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 10 }}
                    >
                      <a
                        href={resolveFileUrl(f.file_url)}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}
                      >
                        {isImageUrl(f.file_url || f.file_name) && (
                          <img
                            src={resolveFileUrl(f.file_url)}
                            alt={f.file_name}
                            style={{ width: 44, height: 44, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
                          />
                        )}
                        <span
                          style={{
                            fontSize: 13,
                            fontWeight: 600,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {f.file_name}
                        </span>
                      </a>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ width: 34, padding: 0, flexShrink: 0, color: 'var(--status-danger-text)' }}
                        disabled={saving}
                        onClick={() => handleRemoveAttachment(f)}
                        title={t('parts.removePhoto')}
                        aria-label={t('parts.removePhoto')}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Comments / Timeline */}
          {!isSingle && !isNew && doc.name && (
            <div className="erp-card stack-sm">
              <div className="section-header">
                <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <MessageSquare size={15} color="var(--akuren-maroon)" />
                  <span>
                    {t('desk.comments')} ({comments.length})
                  </span>
                </h2>
              </div>
              <form onSubmit={handleAddComment} style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="form-input"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={t('desk.writeComment')}
                />
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                  <Send size={15} />
                </button>
              </form>
              {comments.map((c) => (
                <div key={c.name} className="child-row-card" style={{ fontSize: 13 }}>
                  <div className="row-between" style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 4 }}>
                    <strong>{c.comment_by || 'User'}</strong>
                    <span>{String(c.creation || '').slice(0, 16)}</span>
                  </div>
                  <div dangerouslySetInnerHTML={{ __html: c.content || '' }} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <LinkPickerModal
        isOpen={linkModal.open}
        targetDoctype={linkModal.targetDoctype}
        label={linkModal.label}
        onClose={() => setLinkModal((prev) => ({ ...prev, open: false }))}
        onSelect={(val) => {
          linkModal.onPick?.(val);
          setLinkModal((prev) => ({ ...prev, open: false }));
        }}
      />
    </AppShell>
  );
}
