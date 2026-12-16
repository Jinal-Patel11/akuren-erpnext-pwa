import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateErpLabel } from '../utils/erpLabels';
import { Search, X } from 'lucide-react';
import { searchLinkOptions } from '../api/doctype';
import AkurenLoader from './AkurenLoader';

export default function LinkPickerModal({ isOpen, targetDoctype, label, onClose, onSelect }) {
  const { t, i18n } = useTranslation();
  const localizedTarget = translateErpLabel(targetDoctype, i18n.language);
  const [txt, setTxt] = useState('');
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !targetDoctype) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchLinkOptions(targetDoctype, txt);
        if (active) setOptions(res);
      } catch {
        if (active) setOptions([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, targetDoctype, txt]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="section-header">
          <div>
            <strong>{translateErpLabel(label || targetDoctype, i18n.language)}</strong>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {t('desk.selectItemTitle', { name: localizedTarget })}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: 34, padding: 0 }}
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="input-with-icon" style={{ marginBottom: 12 }}>
          <input
            type="text"
            className="form-input"
            value={txt}
            onChange={(e) => setTxt(e.target.value)}
            placeholder={t('desk.searchItemTitle', { name: localizedTarget })}
            autoFocus
            style={{ paddingRight: 40 }}
          />
          <span className="input-icon-btn">
            <Search size={17} />
          </span>
        </div>

        {loading ? (
          <AkurenLoader size="sm" />
        ) : options.length === 0 ? (
          <div className="center-state">{t('desk.noItemFound', { name: localizedTarget })}</div>
        ) : (
          <div className="stack-sm">
            {options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className="erp-card"
                style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
                onClick={() => onSelect(opt.value)}
              >
                <strong style={{ fontSize: 14 }}>{opt.value}</strong>
                {opt.description && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    {opt.description}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
