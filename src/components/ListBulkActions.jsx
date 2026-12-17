import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  ChevronsUpDown,
  Copy,
  Download,
  MinusSquare,
  Pencil,
  Printer,
  Tag,
  Trash2,
  UserCog,
  UserMinus,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { searchLinkOptions } from '../api/doctype';
import {
  bulkAddTags,
  bulkApplyAssignmentRule,
  bulkAssignRecords,
  bulkClearAssignments,
  bulkDeleteRecords,
  bulkSubmitOrCancelRecords,
  bulkUpdateRecords,
  downloadImportTemplate,
  fetchPrintMetadata,
} from '../api/listTools';
import { buildApiUrl } from '../api/client';
import {
  canCancelDocType,
  canDeleteDocType,
  canExportDocType,
  canPrintDocType,
  canSubmitDocType,
  canWriteDocType,
} from '../api/permissions';
import { translateErpLabel } from '../utils/erpLabels';

const SKIP_EDIT_FIELDTYPES = new Set([
  'Section Break',
  'Column Break',
  'Tab Break',
  'HTML',
  'Table',
  'Button',
  'Fold',
  'Heading',
  'Read Only',
  'Attach',
  'Attach Image',
  'Password',
  'Image',
]);

export function ListSelectionBar({ count, onClear }) {
  const { t } = useTranslation();
  return (
    <div className="dlv-selection-bar">
      <button
        type="button"
        className="dlv-selection-clear-btn"
        onClick={onClear}
        aria-label={t('listTools.clearSelection')}
        title={t('listTools.clearSelection')}
      >
        <MinusSquare size={15} />
      </button>
      <span>{t('listTools.itemsSelected', { count })}</span>
    </div>
  );
}

export function ListActionsMenu({
  doctype,
  meta,
  permissions,
  onCopy,
  onEdit,
  onExport,
  onAssignTo,
  onClearAssignment,
  onApplyAssignmentRule,
  onAddTags,
  onPrint,
  onSubmit,
  onCancel,
  onDelete,
}) {
  const { t } = useTranslation();
  const rootRef = useRef(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [doctype]);

  useEffect(() => {
    if (!open) return undefined;
    function handleOutside(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [open]);

  const allowWrite = !meta?.in_create && canWriteDocType(permissions, doctype);
  const allowExport = canExportDocType(permissions, doctype);
  const allowPrint = canPrintDocType(permissions, doctype);
  const allowDelete = canDeleteDocType(permissions, doctype);
  const allowSubmit = Boolean(meta?.is_submittable) && canSubmitDocType(permissions, doctype);
  const allowCancel = Boolean(meta?.is_submittable) && canCancelDocType(permissions, doctype);

  const items = [
    { key: 'copy', label: t('listTools.actionCopy'), Icon: Copy, action: onCopy, show: true },
    { key: 'edit', label: t('listTools.actionEdit'), Icon: Pencil, action: onEdit, show: allowWrite },
    { key: 'export', label: t('listTools.actionExport'), Icon: Download, action: onExport, show: allowExport },
    { key: 'assign', label: t('listTools.actionAssignTo'), Icon: UserPlus, action: onAssignTo, show: true },
    { key: 'clearAssign', label: t('listTools.actionClearAssignment'), Icon: UserMinus, action: onClearAssignment, show: true },
    { key: 'rule', label: t('listTools.actionApplyRule'), Icon: UserCog, action: onApplyAssignmentRule, show: true },
    { key: 'tags', label: t('listTools.actionAddTags'), Icon: Tag, action: onAddTags, show: true },
    { key: 'print', label: t('listTools.actionPrint'), Icon: Printer, action: onPrint, show: allowPrint },
    { key: 'submit', label: t('listTools.actionSubmit'), Icon: CheckCircle2, action: onSubmit, show: allowSubmit },
    { key: 'cancel', label: t('listTools.actionCancel'), Icon: XCircle, action: onCancel, show: allowCancel },
    { key: 'delete', label: t('listTools.actionDelete'), Icon: Trash2, action: onDelete, show: allowDelete, danger: true },
  ].filter((item) => item.show);

  return (
    <div className="dlv-dropdown-wrap" ref={rootRef}>
      <button
        type="button"
        className="btn btn-primary btn-sm dlv-actions-btn"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span>{t('listTools.actionsBtn')}</span>
        <ChevronsUpDown size={13} />
      </button>

      {open && (
        <div className="dlv-popover dlv-actions-popover">
          {items.map((item) => {
            const Icon = item.Icon;
            return (
              <button
                key={item.key}
                type="button"
                className={`dlv-menu-item dlv-action-item ${item.danger ? 'danger' : ''}`}
                onClick={() => {
                  setOpen(false);
                  item.action?.();
                }}
              >
                <span className="dlv-menu-left">
                  <Icon size={14} />
                  <span>{item.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function BulkEditModal({ doctype, meta, docnames, onClose, onUpdated }) {
  const { t, i18n } = useTranslation();

  const editableFields = useMemo(() => {
    return (meta?.fields || [])
      .filter((f) => f?.fieldname && !f.read_only && !f.hidden && !SKIP_EDIT_FIELDTYPES.has(f.fieldtype))
      .map((f) => ({
        ...f,
        displayLabel: translateErpLabel(
          doctype === 'Customer' && f.fieldname === 'default_currency'
            ? 'Billing Currency'
            : f.label || f.fieldname,
          i18n.language
        ),
      }))
      .sort((a, b) => a.displayLabel.localeCompare(b.displayLabel));
  }, [meta, doctype, i18n.language]);

  const [selectedFieldname, setSelectedFieldname] = useState(() => {
    const preferred =
      editableFields.find((f) => f.fieldname === 'status' || f.fieldname === 'disabled') ||
      editableFields.find((f) => f.fieldtype === 'Select') ||
      editableFields[0];
    return preferred?.fieldname || '';
  });
  const [value, setValue] = useState('');
  const [linkOpts, setLinkOpts] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const activeField = editableFields.find((f) => f.fieldname === selectedFieldname);

  useEffect(() => {
    setValue(activeField?.fieldtype === 'Check' ? '0' : '');
    setError('');
  }, [selectedFieldname, activeField?.fieldtype]);

  useEffect(() => {
    if (activeField?.fieldtype !== 'Link' || !activeField.options) {
      setLinkOpts([]);
      return undefined;
    }
    let active = true;
    searchLinkOptions(activeField.options, value, 12)
      .then((opts) => {
        if (active) setLinkOpts(opts || []);
      })
      .catch(() => {
        if (active) setLinkOpts([]);
      });
    return () => {
      active = false;
    };
  }, [activeField?.fieldtype, activeField?.options, value]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!selectedFieldname) return;
    setSaving(true);
    setError('');
    try {
      const coerced =
        activeField?.fieldtype === 'Check'
          ? Number(value) || 0
          : value === ''
          ? null
          : value;
      const failed = await bulkUpdateRecords(doctype, docnames, {
        [selectedFieldname]: coerced,
      });
      if (Array.isArray(failed) && failed.length > 0) {
        setError(t('listTools.bulkPartialError', { items: failed.join(', ') }));
        return;
      }
      onUpdated?.();
      onClose?.();
    } catch (err) {
      setError(err.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={() => !saving && onClose?.()}>
      <div className="qe-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('listTools.bulkEditTitle')}</h3>
          <button type="button" className="qe-close-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="qe-body">
            <div className="qe-field">
              <label className="qe-label">
                {t('listTools.fieldLabel')} <span className="qe-req">*</span>
              </label>
              <select
                className="qe-input"
                value={selectedFieldname}
                onChange={(e) => setSelectedFieldname(e.target.value)}
              >
                {editableFields.map((f) => (
                  <option key={f.fieldname} value={f.fieldname}>
                    {f.displayLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="qe-field">
              <label className="qe-label">{t('listTools.valueLabel')}</label>
              {activeField?.fieldtype === 'Select' ? (
                <select
                  className="qe-input"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                >
                  <option value="">{t('common.select')}</option>
                  {(activeField.options || '')
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((opt) => (
                      <option key={opt} value={opt}>
                        {translateErpLabel(opt, i18n.language)}
                      </option>
                    ))}
                </select>
              ) : activeField?.fieldtype === 'Check' ? (
                <label className="diw-checkbox-label" style={{ paddingTop: 4 }}>
                  <input
                    type="checkbox"
                    checked={Number(value) === 1}
                    onChange={(e) => setValue(e.target.checked ? '1' : '0')}
                  />
                  <span>{activeField.displayLabel}</span>
                </label>
              ) : activeField?.fieldtype === 'Date' ? (
                <input
                  type="date"
                  className="qe-input"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
              ) : (
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    className="qe-input"
                    list={linkOpts.length > 0 ? 'bulk-edit-link-list' : undefined}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                  {linkOpts.length > 0 && (
                    <datalist id="bulk-edit-link-list">
                      {linkOpts.map((opt) => (
                        <option key={opt.value} value={opt.value} />
                      ))}
                    </datalist>
                  )}
                </div>
              )}
              {value === '' && activeField?.fieldtype !== 'Check' && (
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                  {t('listTools.emptyClearsValue')}
                </div>
              )}
            </div>

            {error && <div className="error-text">{error}</div>}
          </div>
          <div className="qe-footer">
            <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {saving
                ? t('common.saving')
                : t('listTools.updateCountRecords', { count: docnames.length })}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function BulkExportModal({ doctype, dtLabel, meta, docnames, onClose }) {
  const { t, i18n } = useTranslation();
  const fieldList = useMemo(() => {
    const out = [{ fieldname: 'name', label: 'ID', reqd: 1 }];
    (meta?.fields || []).forEach((f) => {
      if (f?.fieldname && !SKIP_EDIT_FIELDTYPES.has(f.fieldtype)) {
        out.push({
          fieldname: f.fieldname,
          label:
            doctype === 'Customer' && f.fieldname === 'default_currency'
              ? 'Billing Currency'
              : f.label || f.fieldname,
          reqd: f.reqd,
          in_list_view: f.in_list_view,
        });
      }
    });
    return out;
  }, [meta, doctype]);

  const [fileType, setFileType] = useState('CSV');
  const [selectedFields, setSelectedFields] = useState(() => {
    const def = fieldList
      .filter((f) => f.fieldname === 'name' || f.reqd || f.in_list_view)
      .map((f) => f.fieldname);
    return new Set(def.length > 0 ? def : ['name']);
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleExport(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const fieldsArr = Array.from(selectedFields);
      await downloadImportTemplate(doctype, {
        exportRecords: 'by_filter',
        fileType,
        exportFields: { [doctype]: fieldsArr.length > 0 ? fieldsArr : ['name'] },
        exportFilters: [[doctype, 'name', 'in', docnames]],
      });
      onClose?.();
    } catch (err) {
      setError(err.message || t('common.loadError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="qe-modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('listTools.exportDoctype', { doctype: dtLabel })}</h3>
          <button type="button" className="qe-close-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleExport}>
          <div className="qe-body">
            <div className="qe-field">
              <label className="qe-label">{t('listTools.fileTypeLabel')}</label>
              <select
                className="qe-input"
                value={fileType}
                onChange={(e) => setFileType(e.target.value)}
              >
                <option value="CSV">CSV</option>
                <option value="Excel">Excel</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setSelectedFields(new Set(fieldList.map((f) => f.fieldname)))}
              >
                {t('listTools.selectAll')}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() =>
                  setSelectedFields(
                    new Set(fieldList.filter((f) => f.fieldname === 'name' || f.reqd).map((f) => f.fieldname))
                  )
                }
              >
                {t('listTools.selectMandatory')}
              </button>
            </div>
            <div style={{ maxHeight: 240, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {fieldList.map((f) => (
                <label key={f.fieldname} className="diw-checkbox-label" style={{ padding: '3px 2px' }}>
                  <input
                    type="checkbox"
                    checked={selectedFields.has(f.fieldname)}
                    onChange={() =>
                      setSelectedFields((prev) => {
                        const next = new Set(prev);
                        if (next.has(f.fieldname)) next.delete(f.fieldname);
                        else next.add(f.fieldname);
                        return next;
                      })
                    }
                  />
                  <span>{translateErpLabel(f.label, i18n.language)}</span>
                </label>
              ))}
            </div>
            {error && <div className="error-text" style={{ marginTop: 8 }}>{error}</div>}
          </div>
          <div className="qe-footer">
            <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
              {busy ? t('common.loading') : t('listTools.actionExport')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function BulkAssignModal({ doctype, docnames, currentUserEmail, onClose, onAssigned }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [userOpts, setUserOpts] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [date, setDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    searchLinkOptions('User', query, 12)
      .then((opts) => {
        if (active) setUserOpts(opts || []);
      })
      .catch(() => {
        if (active) setUserOpts([]);
      });
    return () => {
      active = false;
    };
  }, [query]);

  function addUser(u) {
    if (!u || selectedUsers.includes(u)) return;
    setSelectedUsers((prev) => [...prev, u]);
    setQuery('');
  }

  async function handleAssign(e) {
    e.preventDefault();
    if (selectedUsers.length === 0) {
      setError(t('listTools.selectUserRequired'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await bulkAssignRecords(doctype, docnames, {
        assignTo: selectedUsers,
        description,
        priority,
        date,
      });
      onAssigned?.();
      onClose?.();
    } catch (err) {
      setError(err.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={() => !saving && onClose?.()}>
      <div className="qe-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('listTools.actionAssignTo')}</h3>
          <button type="button" className="qe-close-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleAssign}>
          <div className="qe-body">
            {currentUserEmail && !selectedUsers.includes(currentUserEmail) && (
              <div style={{ marginBottom: 8 }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => addUser(currentUserEmail)}
                >
                  {t('listTools.assignToMe')}
                </button>
              </div>
            )}

            {selectedUsers.length > 0 && (
              <div className="chip-row" style={{ marginBottom: 8 }}>
                {selectedUsers.map((u) => (
                  <button
                    key={u}
                    type="button"
                    className="chip active"
                    onClick={() => setSelectedUsers((prev) => prev.filter((x) => x !== u))}
                  >
                    {u} ×
                  </button>
                ))}
              </div>
            )}

            <div className="qe-field">
              <label className="qe-label">
                {t('listTools.assignToLabel')} <span className="qe-req">*</span>
              </label>
              <input
                type="text"
                className="qe-input"
                placeholder={t('listTools.searchUserPlaceholder')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {userOpts.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
                  {userOpts.slice(0, 6).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className="chip"
                      style={{ fontSize: 11.5, minHeight: 24 }}
                      onClick={() => addUser(opt.value)}
                    >
                      + {opt.description || opt.value}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="qe-grid-2">
              <div>
                <label className="qe-label">{t('listTools.priorityLabel')}</label>
                <select className="qe-input" value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
              <div>
                <label className="qe-label">{t('listTools.completeByLabel')}</label>
                <input
                  type="date"
                  className="qe-input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
            </div>

            <div className="qe-field" style={{ marginTop: 10 }}>
              <label className="qe-label">{t('desk.comments')}</label>
              <textarea
                rows={2}
                className="qe-input"
                style={{ height: 'auto', padding: 8 }}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {error && <div className="error-text">{error}</div>}
          </div>
          <div className="qe-footer">
            <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {saving ? t('common.saving') : t('listTools.addBtn')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function BulkAddTagsModal({ doctype, docnames, onClose, onAdded }) {
  const { t } = useTranslation();
  const [inputVal, setInputVal] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [tags, setTags] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    searchLinkOptions('Tag', inputVal, 10)
      .then((opts) => {
        if (active) setSuggestions(opts || []);
      })
      .catch(() => {
        if (active) setSuggestions([]);
      });
    return () => {
      active = false;
    };
  }, [inputVal]);

  function pushTag(raw) {
    const clean = String(raw || '').trim();
    if (!clean || tags.includes(clean)) return;
    setTags((prev) => [...prev, clean]);
    setInputVal('');
  }

  async function handleSave(e) {
    e.preventDefault();
    const pending = inputVal.trim();
    const finalTags = pending && !tags.includes(pending) ? [...tags, pending] : tags;
    if (finalTags.length === 0) {
      setError(t('listTools.enterTagRequired'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await bulkAddTags(doctype, docnames, finalTags);
      onAdded?.();
      onClose?.();
    } catch (err) {
      setError(err.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={() => !saving && onClose?.()}>
      <div className="qe-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('listTools.actionAddTags')}</h3>
          <button type="button" className="qe-close-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSave}>
          <div className="qe-body">
            {tags.length > 0 && (
              <div className="chip-row" style={{ marginBottom: 8 }}>
                {tags.map((tg) => (
                  <button
                    key={tg}
                    type="button"
                    className="chip active"
                    onClick={() => setTags((prev) => prev.filter((x) => x !== tg))}
                  >
                    {tg} ×
                  </button>
                ))}
              </div>
            )}

            <div className="qe-field">
              <label className="qe-label">{t('listTools.tagsLabel')}</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  className="qe-input"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && inputVal.trim()) {
                      e.preventDefault();
                      pushTag(inputVal);
                    }
                  }}
                  autoFocus
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => pushTag(inputVal)}
                >
                  {t('common.add')}
                </button>
              </div>
              {suggestions.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
                  {suggestions.slice(0, 8).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className="chip"
                      style={{ fontSize: 11.5, minHeight: 24 }}
                      onClick={() => pushTag(opt.value)}
                    >
                      + {opt.value}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {error && <div className="error-text">{error}</div>}
          </div>
          <div className="qe-footer">
            <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {saving ? t('common.saving') : t('common.add')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function BulkPrintModal({ doctype, docnames, onClose }) {
  const { t } = useTranslation();
  const [letterHeads, setLetterHeads] = useState(['No Letterhead']);
  const [printFormats, setPrintFormats] = useState(['Standard']);
  const [letterHead, setLetterHead] = useState('No Letterhead');
  const [printFormat, setPrintFormat] = useState('Standard');
  const [pageSize, setPageSize] = useState('A4');

  useEffect(() => {
    let active = true;
    fetchPrintMetadata(doctype).then((res) => {
      if (!active) return;
      if (res.letterHeads?.length) {
        setLetterHeads(res.letterHeads);
        setLetterHead(res.letterHeads[0]);
      }
      if (res.printFormats?.length) {
        setPrintFormats(res.printFormats);
        setPrintFormat(res.printFormats[0]);
      }
    });
    return () => {
      active = false;
    };
  }, [doctype]);

  function handlePrint(e) {
    e.preventDefault();
    const noLh = letterHead === 'No Letterhead' ? '1' : '0';
    const qs = new URLSearchParams({
      doctype,
      name: JSON.stringify(docnames),
      format: printFormat || 'Standard',
      no_letterhead: noLh,
      letterhead: letterHead,
      options: JSON.stringify({ 'page-size': pageSize }),
    });
    const url = buildApiUrl(`/api/method/frappe.utils.print_format.download_multi_pdf?${qs.toString()}`);
    window.open(url, '_blank', 'noopener,noreferrer');
    onClose?.();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="qe-modal" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('listTools.printDocumentsTitle')}</h3>
          <button type="button" className="qe-close-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handlePrint}>
          <div className="qe-body">
            <div className="qe-field">
              <label className="qe-label">{t('listTools.letterHeadLabel')}</label>
              <select className="qe-input" value={letterHead} onChange={(e) => setLetterHead(e.target.value)}>
                {letterHeads.map((lh) => (
                  <option key={lh} value={lh}>
                    {lh}
                  </option>
                ))}
              </select>
            </div>
            <div className="qe-field">
              <label className="qe-label">{t('listTools.printFormatLabel')}</label>
              <select className="qe-input" value={printFormat} onChange={(e) => setPrintFormat(e.target.value)}>
                {printFormats.map((pf) => (
                  <option key={pf} value={pf}>
                    {pf}
                  </option>
                ))}
              </select>
            </div>
            <div className="qe-field">
              <label className="qe-label">{t('listTools.pageSizeLabel')}</label>
              <select className="qe-input" value={pageSize} onChange={(e) => setPageSize(e.target.value)}>
                {['A4', 'Letter', 'A5', 'Legal'].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="qe-footer">
            <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              {t('listTools.actionPrint')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export { bulkApplyAssignmentRule, bulkClearAssignments, bulkDeleteRecords, bulkSubmitOrCancelRecords };
