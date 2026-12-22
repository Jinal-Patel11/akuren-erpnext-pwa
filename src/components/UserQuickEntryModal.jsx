import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { saveDoc, searchLinkOptions } from '../api/doctype';
import { translateErpLabel } from '../utils/erpLabels';

export default function UserQuickEntryModal({ initialValues = {}, onClose, onSaved, onEditFullForm }) {
  const { t, i18n } = useTranslation();

  const [email, setEmail] = useState(initialValues.email || '');
  const [firstName, setFirstName] = useState(initialValues.first_name || '');
  const [roleProfiles, setRoleProfiles] = useState(
    Array.isArray(initialValues.role_profiles) ? initialValues.role_profiles : []
  );
  const [rpQuery, setRpQuery] = useState('');
  const [rpOptions, setRpOptions] = useState([]);
  const [rpFocused, setRpFocused] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    searchLinkOptions('Role Profile', rpQuery.trim(), 15)
      .then((opts) => {
        if (active) setRpOptions(opts || []);
      })
      .catch(() => {
        if (active) setRpOptions([]);
      });
    return () => {
      active = false;
    };
  }, [rpQuery]);

  const addRoleProfile = (name) => {
    if (!name || roleProfiles.includes(name)) return;
    setRoleProfiles((prev) => [...prev, name]);
    setRpQuery('');
  };

  const removeRoleProfile = (name) => {
    setRoleProfiles((prev) => prev.filter((r) => r !== name));
  };

  const buildPayload = () => ({
    doctype: 'User',
    enabled: 1,
    email: email.trim(),
    first_name: firstName.trim(),
    send_welcome_email: 1,
    user_type: 'System User',
    ...(roleProfiles.length > 0
      ? {
          role_profiles: roleProfiles.map((rp) => ({
            doctype: 'User Role Profile',
            role_profile: rp,
          })),
        }
      : {}),
  });

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!email.trim()) {
      setError(`${translateErpLabel('Email', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }
    if (!firstName.trim()) {
      setError(`${translateErpLabel('First Name', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }

    setSaving(true);
    setError('');
    try {
      const created = await saveDoc('User', buildPayload(), { isNew: true });
      onSaved?.(created);
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const filteredRpOptions = rpOptions.filter((opt) => !roleProfiles.includes(opt.value));

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => !saving && onClose?.()}>
      <div className="qe-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{translateErpLabel('New User', i18n.language)}</h3>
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

            <div className="qe-field">
              <label className="qe-label">
                {translateErpLabel('Email', i18n.language)} <span className="qe-req">*</span>
              </label>
              <input
                type="email"
                className="qe-input qe-input-highlight"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                autoFocus
              />
            </div>

            <div className="qe-field">
              <label className="qe-label">
                {translateErpLabel('First Name', i18n.language)} <span className="qe-req">*</span>
              </label>
              <input
                type="text"
                className="qe-input"
                value={firstName}
                onChange={(e) => {
                  setFirstName(e.target.value);
                  if (error) setError('');
                }}
              />
            </div>

            <div className="qe-field" style={{ position: 'relative', marginBottom: 4 }}>
              <label className="qe-label">{translateErpLabel('Role Profiles', i18n.language)}</label>
              <div className="qe-multiselect-box" onClick={() => setRpFocused(true)}>
                {roleProfiles.map((rp) => (
                  <span key={rp} className="qe-ms-chip">
                    <span>{rp}</span>
                    <button
                      type="button"
                      className="qe-ms-chip-x"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeRoleProfile(rp);
                      }}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  className="qe-ms-input"
                  value={rpQuery}
                  onFocus={() => setRpFocused(true)}
                  onBlur={() => setTimeout(() => setRpFocused(false), 180)}
                  onChange={(e) => {
                    setRpQuery(e.target.value);
                    setRpFocused(true);
                  }}
                />
              </div>
              {rpFocused && filteredRpOptions.length > 0 && (
                <div className="qe-suggestions">
                  {filteredRpOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className="qe-suggestion-item"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        addRoleProfile(opt.value);
                      }}
                    >
                      <strong>{opt.value}</strong>
                      {opt.description && <span> — {opt.description}</span>}
                    </button>
                  ))}
                </div>
              )}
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
