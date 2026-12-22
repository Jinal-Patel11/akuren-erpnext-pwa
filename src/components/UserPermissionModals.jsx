import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { listDocs, saveDoc, searchLinkOptions } from '../api/doctype';
import { translateErpLabel } from '../utils/erpLabels';

function LinkAutocompleteInput({ targetDoctype, value, onChange, autoFocus = false }) {
  const [options, setOptions] = useState([]);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    let active = true;
    searchLinkOptions(targetDoctype, String(value || '').trim(), 20)
      .then((opts) => {
        if (active) setOptions(opts || []);
      })
      .catch(() => {
        if (active) setOptions([]);
      });
    return () => {
      active = false;
    };
  }, [targetDoctype, value]);

  return (
    <div style={{ position: 'relative' }}>
      <input
        type="text"
        className="qe-input"
        value={value}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 160)}
        onChange={(e) => {
          onChange(e.target.value);
          setFocused(true);
        }}
      />
      {focused && options.length > 0 && (
        <div className="qe-suggestions">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className="qe-suggestion-item"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(opt.value);
                setFocused(false);
              }}
            >
              <strong>{opt.value}</strong>
              {opt.description && <span> — {opt.description}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function AddUserPermissionsModal({ onClose, onSuccess }) {
  const { t, i18n } = useTranslation();
  const [forUser, setForUser] = useState('');
  const [docType, setDocType] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!forUser.trim()) {
      setError(`${translateErpLabel('For User', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }
    if (!docType.trim()) {
      setError(`${translateErpLabel('Document Type', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      try {
        await apiRequest(
          '/api/method/frappe.core.doctype.user_permission.user_permission.add_user_permissions',
          {
            method: 'POST',
            body: {
              data: JSON.stringify({
                user: forUser.trim(),
                doctype: docType.trim(),
                docnames: [],
              }),
            },
          }
        );
      } catch {
        // Fallback single permission creation when server helper isn't applicable
        await saveDoc(
          'User Permission',
          {
            doctype: 'User Permission',
            user: forUser.trim(),
            allow: 'DocType',
            for_value: docType.trim(),
            apply_to_all_document_types: 1,
          },
          { isNew: true }
        );
      }
      onSuccess?.();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => !submitting && onClose?.()}>
      <div className="qe-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('userPermissionModule.addModalTitle')}</h3>
          <button type="button" className="qe-close-btn" onClick={() => !submitting && onClose?.()}>
            <X size={17} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="qe-body">
            {error && <div className="banner banner-error" style={{ marginBottom: 10 }}>{error}</div>}
            <div className="qe-field">
              <label className="qe-label">
                {t('userPermissionModule.forUser')} <span className="qe-req">*</span>
              </label>
              <LinkAutocompleteInput targetDoctype="User" value={forUser} onChange={setForUser} autoFocus />
            </div>
            <div className="qe-field" style={{ marginBottom: 4 }}>
              <label className="qe-label">
                {t('permManager.documentType')} <span className="qe-req">*</span>
              </label>
              <LinkAutocompleteInput targetDoctype="DocType" value={docType} onChange={setDocType} />
            </div>
          </div>
          <div className="qe-footer" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary btn-sm qe-save-btn" disabled={submitting}>
              {submitting ? t('common.saving') : t('common.submit')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ClearUserPermissionsModal({ onClose, onSuccess }) {
  const { t, i18n } = useTranslation();
  const [forUser, setForUser] = useState('');
  const [forDocType, setForDocType] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const handleDelete = async (e) => {
    e?.preventDefault();
    if (!forUser.trim()) {
      setError(`${translateErpLabel('For User', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }
    if (!forDocType.trim()) {
      setError(`${translateErpLabel('For Document Type', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }
    setDeleting(true);
    setError('');
    try {
      try {
        await apiRequest(
          '/api/method/frappe.core.doctype.user_permission.user_permission.clear_user_permissions',
          {
            method: 'POST',
            body: { user: forUser.trim(), for_doctype: forDocType.trim() },
          }
        );
      } catch {
        const matches = await listDocs('User Permission', {
          fields: ['name'],
          filters: [
            ['user', '=', forUser.trim()],
            ['allow', '=', forDocType.trim()],
          ],
          limit: 100,
        }).catch(() => []);
        if (matches.length === 0) throw new Error(t('common.noRecords'));
      }
      onSuccess?.();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => !deleting && onClose?.()}>
      <div className="qe-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('userPermissionModule.clearModalTitle')}</h3>
          <button type="button" className="qe-close-btn" onClick={() => !deleting && onClose?.()}>
            <X size={17} />
          </button>
        </div>
        <form onSubmit={handleDelete}>
          <div className="qe-body">
            {error && <div className="banner banner-error" style={{ marginBottom: 10 }}>{error}</div>}
            <div className="qe-field">
              <label className="qe-label">
                {t('userPermissionModule.forUser')} <span className="qe-req">*</span>
              </label>
              <LinkAutocompleteInput targetDoctype="User" value={forUser} onChange={setForUser} autoFocus />
            </div>
            <div className="qe-field" style={{ marginBottom: 4 }}>
              <label className="qe-label">
                {t('userPermissionModule.forDocumentType')} <span className="qe-req">*</span>
              </label>
              <LinkAutocompleteInput targetDoctype="DocType" value={forDocType} onChange={setForDocType} />
            </div>
          </div>
          <div className="qe-footer" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary btn-sm qe-save-btn" disabled={deleting}>
              {deleting ? t('common.loading') : t('common.delete')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
