import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { saveDoc, searchLinkOptions } from '../api/doctype';
import { translateErpLabel } from '../utils/erpLabels';

export default function ItemQuickEntryModal({ meta, initialValues = {}, onClose, onSaved, onEditFullForm }) {
  const { t, i18n } = useTranslation();

  const [form, setForm] = useState({
    item_code: initialValues.item_code || '',
    item_name: initialValues.item_name || '',
    item_group: initialValues.item_group || '',
    stock_uom: initialValues.stock_uom || 'Nos',
    is_stock_item:
      initialValues.is_stock_item !== undefined ? Number(initialValues.is_stock_item) : 1,
    is_fixed_asset:
      initialValues.is_fixed_asset !== undefined ? Number(initialValues.is_fixed_asset) : 0,
  });

  const [groupOptions, setGroupOptions] = useState([]);
  const [groupFocused, setGroupFocused] = useState(false);
  const [uomOptions, setUomOptions] = useState([]);
  const [uomFocused, setUomFocused] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    searchLinkOptions('Item Group', form.item_group.trim(), 12)
      .then((opts) => {
        if (active) setGroupOptions(opts || []);
      })
      .catch(() => {
        if (active) setGroupOptions([]);
      });
    return () => {
      active = false;
    };
  }, [form.item_group]);

  useEffect(() => {
    let active = true;
    searchLinkOptions('UOM', form.stock_uom.trim(), 12)
      .then((opts) => {
        if (active) setUomOptions(opts || []);
      })
      .catch(() => {
        if (active) setUomOptions([]);
      });
    return () => {
      active = false;
    };
  }, [form.stock_uom]);

  function updateField(key, val) {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (error) setError('');
  }

  function buildPayload() {
    const payload = {
      doctype: 'Item',
      item_code: form.item_code.trim(),
      item_group: form.item_group.trim(),
      stock_uom: form.stock_uom.trim() || 'Nos',
      is_stock_item: Number(form.is_stock_item) ? 1 : 0,
      is_fixed_asset: Number(form.is_fixed_asset) ? 1 : 0,
    };
    if (form.item_name.trim()) {
      payload.item_name = form.item_name.trim();
    }
    return payload;
  }

  async function handleSave(e) {
    e?.preventDefault();
    if (!form.item_code.trim()) {
      setError(`${translateErpLabel('Item Code', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }
    if (!form.item_group.trim()) {
      setError(`${translateErpLabel('Item Group', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }
    if (!form.stock_uom.trim()) {
      setError(
        `${translateErpLabel('Default Unit of Measure', i18n.language)} ${t('listTools.isRequired')}`
      );
      return;
    }

    setSaving(true);
    setError('');
    try {
      const created = await saveDoc('Item', buildPayload(), { isNew: true });
      onSaved?.(created);
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={() => !saving && onClose?.()}>
      <div className="qe-modal" onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('itemsModule.newItemTitle')}</h3>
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
            <div className="qe-field">
              <label className="qe-label">
                {translateErpLabel('Item Code', i18n.language)} <span className="qe-req">*</span>
              </label>
              <input
                type="text"
                className="qe-input qe-input-highlight"
                value={form.item_code}
                onChange={(e) => updateField('item_code', e.target.value)}
                autoFocus
              />
            </div>

            <div className="qe-field">
              <label className="qe-label">
                {translateErpLabel('Item Name', i18n.language)}
              </label>
              <input
                type="text"
                className="qe-input"
                value={form.item_name}
                onChange={(e) => updateField('item_name', e.target.value)}
              />
            </div>

            <div className="qe-field" style={{ position: 'relative' }}>
              <label className="qe-label">
                {translateErpLabel('Item Group', i18n.language)} <span className="qe-req">*</span>
              </label>
              <input
                type="text"
                className="qe-input"
                value={form.item_group}
                onFocus={() => setGroupFocused(true)}
                onBlur={() => setTimeout(() => setGroupFocused(false), 160)}
                onChange={(e) => updateField('item_group', e.target.value)}
              />
              {groupFocused && groupOptions.length > 0 && (
                <div className="qe-suggestions">
                  {groupOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className="qe-suggestion-item"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        updateField('item_group', opt.value);
                        setGroupFocused(false);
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
                {translateErpLabel('Default Unit of Measure', i18n.language)}{' '}
                <span className="qe-req">*</span>
              </label>
              <input
                type="text"
                className="qe-input"
                value={form.stock_uom}
                onFocus={() => setUomFocused(true)}
                onBlur={() => setTimeout(() => setUomFocused(false), 160)}
                onChange={(e) => updateField('stock_uom', e.target.value)}
              />
              {uomFocused && uomOptions.length > 0 && (
                <div className="qe-suggestions">
                  {uomOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className="qe-suggestion-item"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        updateField('stock_uom', opt.value);
                        setUomFocused(false);
                      }}
                    >
                      {opt.value}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="qe-field">
              <label className="qe-check-row">
                <input
                  type="checkbox"
                  checked={Boolean(form.is_stock_item)}
                  onChange={(e) => updateField('is_stock_item', e.target.checked ? 1 : 0)}
                />
                <span>{translateErpLabel('Maintain Stock', i18n.language)}</span>
              </label>
              <p className="qe-help-text">{t('itemsModule.maintainStockHelp')}</p>
            </div>

            <div className="qe-field" style={{ marginBottom: 4 }}>
              <label className="qe-check-row">
                <input
                  type="checkbox"
                  checked={Boolean(form.is_fixed_asset)}
                  onChange={(e) => updateField('is_fixed_asset', e.target.checked ? 1 : 0)}
                />
                <span>{translateErpLabel('Is Fixed Asset', i18n.language)}</span>
              </label>
              <p className="qe-help-text">{t('itemsModule.isFixedAssetHelp')}</p>
            </div>

            {error && (
              <div className="error-text" style={{ marginTop: 10 }}>
                {error}
              </div>
            )}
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
