import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { saveDoc } from '../api/doctype';
import { translateErpLabel } from '../utils/erpLabels';

function SingleFieldQuickEntryModal({
  doctype,
  titleLabel,
  fieldLabel,
  fieldname,
  initialValues = {},
  onClose,
  onSaved,
  onEditFullForm,
}) {
  const { t, i18n } = useTranslation();
  const [value, setValue] = useState(initialValues[fieldname] || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const buildPayload = () => ({
    doctype,
    [fieldname]: value.trim(),
  });

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!value.trim()) {
      setError(`${translateErpLabel(fieldLabel, i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }

    setSaving(true);
    setError('');
    try {
      const created = await saveDoc(doctype, buildPayload(), { isNew: true });
      onSaved?.(created);
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => !saving && onClose?.()}>
      <div className="qe-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{translateErpLabel(titleLabel, i18n.language)}</h3>
          <button
            type="button"
            className="qe-close-btn"
            onClick={() => !saving && onClose?.()}
            aria-label={t('common.close')}
          >
            <X size={17} />
          </button>
        </div>

        <form onSubmit={handleSave}>
          <div className="qe-body">
            {error && <div className="banner banner-error" style={{ marginBottom: 10 }}>{error}</div>}

            <div className="qe-field" style={{ marginBottom: 4 }}>
              <label className="qe-label">
                {translateErpLabel(fieldLabel, i18n.language)} <span className="qe-req">*</span>
              </label>
              <input
                type="text"
                className="qe-input qe-input-highlight"
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  if (error) setError('');
                }}
                autoFocus
              />
            </div>
          </div>

          <div className="qe-footer">
            <button
              type="button"
              className="qe-edit-full-btn"
              onClick={() => onEditFullForm?.(buildPayload())}
              disabled={saving}
            >
              {t('listTools.editFullForm')}
            </button>
            <button type="submit" className="btn btn-primary btn-sm qe-save-btn" disabled={saving}>
              {saving ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function BranchQuickEntryModal(props) {
  return (
    <SingleFieldQuickEntryModal
      {...props}
      doctype="Branch"
      titleLabel="New Branch"
      fieldLabel="Branch"
      fieldname="branch"
    />
  );
}

export function DesignationQuickEntryModal(props) {
  return (
    <SingleFieldQuickEntryModal
      {...props}
      doctype="Designation"
      titleLabel="New Designation"
      fieldLabel="Designation"
      fieldname="designation_name"
    />
  );
}

export function RoleQuickEntryModal(props) {
  return (
    <SingleFieldQuickEntryModal
      {...props}
      doctype="Role"
      titleLabel="New Role"
      fieldLabel="Role Name"
      fieldname="role_name"
      initialValues={{ ...(props.initialValues || {}), desk_access: 1 }}
    />
  );
}
