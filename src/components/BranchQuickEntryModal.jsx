import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { saveDoc } from '../api/doctype';
import { translateErpLabel } from '../utils/erpLabels';

export default function BranchQuickEntryModal({ initialValues = {}, onClose, onSaved, onEditFullForm }) {
  const { t, i18n } = useTranslation();
  const [branch, setBranch] = useState(initialValues.branch || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const buildPayload = () => ({
    doctype: 'Branch',
    branch: branch.trim(),
  });

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!branch.trim()) {
      setError(`${translateErpLabel('Branch', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }

    setSaving(true);
    setError('');
    try {
      const created = await saveDoc('Branch', buildPayload(), { isNew: true });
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
          <h3>{translateErpLabel('New Branch', i18n.language)}</h3>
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
                {translateErpLabel('Branch', i18n.language)} <span className="qe-req">*</span>
              </label>
              <input
                type="text"
                className="qe-input qe-input-highlight"
                value={branch}
                onChange={(e) => {
                  setBranch(e.target.value);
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
