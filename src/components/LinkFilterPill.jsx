import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Search } from 'lucide-react';
import { searchLinkOptions } from '../api/doctype';
import { translateErpLabel } from '../utils/erpLabels';

export default function LinkFilterPill({
  value = '',
  targetDoctype = '',
  linkFilters = undefined,
  filterHint = '',
  placeholder = '',
  reqd = false,
  onChange,
  onOpenAdvanced,
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const wrapRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState([]);
  const [loadingOpts, setLoadingOpts] = useState(false);
  const [popStyle, setPopStyle] = useState({ left: 0, width: 256 });

  useLayoutEffect(() => {
    if (!open || !wrapRef.current || typeof window === 'undefined') return undefined;
    const updatePos = () => {
      if (!wrapRef.current) return;
      const rect = wrapRef.current.getBoundingClientRect();
      const vw = window.innerWidth || document.documentElement.clientWidth || 360;
      const margin = 10;
      const popW = Math.min(268, vw - margin * 2);
      let targetLeft = rect.left;
      if (targetLeft + popW > vw - margin) {
        targetLeft = Math.max(margin, vw - margin - popW);
      }
      if (targetLeft < margin) targetLeft = margin;
      setPopStyle({
        left: Math.round(targetLeft - rect.left),
        width: popW,
      });
    };
    updatePos();
    window.addEventListener('resize', updatePos);
    return () => window.removeEventListener('resize', updatePos);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const filtersKey = JSON.stringify(linkFilters || null);

  useEffect(() => {
    if (!open || !targetDoctype) {
      if (!targetDoctype) setOptions([]);
      return undefined;
    }
    let active = true;
    setLoadingOpts(true);
    const parsedFilters = filtersKey ? JSON.parse(filtersKey) : undefined;
    const timer = setTimeout(() => {
      searchLinkOptions(targetDoctype, String(value || '').trim(), parsedFilters || undefined)
        .then((res) => {
          if (active) setOptions(Array.isArray(res) ? res : []);
        })
        .catch(() => {
          if (active) setOptions([]);
        })
        .finally(() => {
          if (active) setLoadingOpts(false);
        });
    }, 100);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, targetDoctype, value, filtersKey]);

  const localizedDt = targetDoctype ? translateErpLabel(targetDoctype, i18n.language) : '';

  return (
    <div className="qrp-link-cell qrp-ms-wrap" ref={wrapRef}>
      <input
        type="text"
        className={`qrp-pill-input ${value ? 'bold-val' : ''} ${reqd && !String(value).trim() ? 'qrp-reqd-empty' : ''}`}
        placeholder={placeholder}
        value={value ?? ''}
        onFocus={() => {
          if (targetDoctype) setOpen(true);
        }}
        onChange={(e) => {
          onChange?.(e.target.value);
          if (targetDoctype) setOpen(true);
        }}
      />
      <button
        type="button"
        className="qrp-link-pick-btn"
        title={`${t('common.select')} ${placeholder}`}
        onClick={() => {
          setOpen(false);
          onOpenAdvanced?.();
        }}
      >
        <Search size={12} />
      </button>

      {open && targetDoctype && (
        <div
          className="qrp-ms-popover"
          style={{ left: popStyle.left, width: popStyle.width }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="qrp-ms-list">
            {loadingOpts && options.length === 0 ? (
              <div className="qrp-ms-empty">{t('common.loading')}</div>
            ) : (
              options.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`qrp-ms-opt ${value === opt.value ? 'selected' : ''}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onChange?.(opt.value);
                    setOpen(false);
                  }}
                >
                  <div className="qrp-ms-opt-main">
                    <span className="qrp-ms-opt-label">{opt.value}</span>
                    {opt.description && (
                      <span className="qrp-ms-opt-desc">{opt.description}</span>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>

          {filterHint && <div className="qrp-link-hint">{filterHint}</div>}

          <div className="qrp-link-actions">
            <button
              type="button"
              className="qrp-link-action-row"
              onMouseDown={(e) => {
                e.preventDefault();
                setOpen(false);
                navigate(`/doctype/${encodeURIComponent(targetDoctype)}/new`);
              }}
            >
              <Plus size={13} />
              <span>{t('listFilter.createNew', { name: localizedDt })}</span>
            </button>
            <button
              type="button"
              className="qrp-link-action-row"
              onMouseDown={(e) => {
                e.preventDefault();
                setOpen(false);
                onOpenAdvanced?.();
              }}
            >
              <Search size={13} />
              <span>{t('listFilter.advancedSearch')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
