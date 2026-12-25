import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { searchLinkOptions } from '../api/doctype';
import { translateErpLabel } from '../utils/erpLabels';

export default function MultiSelectFilterPill({
  value = [],
  targetDoctype = '',
  company = '',
  placeholder = '',
  disabled = false,
  onChange,
}) {
  const { t, i18n } = useTranslation();
  const wrapRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectedList = Array.isArray(value) ? value : [];
  const [open, setOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [options, setOptions] = useState([]);
  const [loadingOpts, setLoadingOpts] = useState(false);
  const [popStyle, setPopStyle] = useState({ left: 0, width: 250 });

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
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);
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
      clearTimeout(timer);
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !targetDoctype) {
      if (!targetDoctype) setOptions([]);
      return undefined;
    }
    let active = true;
    setLoadingOpts(true);
    const timer = setTimeout(() => {
      searchLinkOptions(targetDoctype, searchText, company ? { company } : undefined)
        .then((res) => {
          if (!active) return;
          setOptions(Array.isArray(res) ? res : []);
        })
        .catch(() => {
          if (active) setOptions([]);
        })
        .finally(() => {
          if (active) setLoadingOpts(false);
        });
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, targetDoctype, searchText, company]);

  const mergedOptions = React.useMemo(() => {
    const seen = new Set();
    const out = [];
    options.forEach((opt) => {
      if (opt?.value && !seen.has(opt.value)) {
        seen.add(opt.value);
        out.push(opt);
      }
    });
    selectedList.forEach((sel) => {
      if (sel && !seen.has(sel)) {
        seen.add(sel);
        out.unshift({ value: sel, description: '' });
      }
    });
    return out;
  }, [options, selectedList]);

  const toggleVal = (val) => {
    if (selectedList.includes(val)) {
      onChange?.(selectedList.filter((item) => item !== val));
    } else {
      onChange?.([...selectedList, val]);
    }
  };

  const handleSelectAll = () => {
    const allVals = mergedOptions.map((o) => o.value).filter(Boolean);
    const combined = Array.from(new Set([...selectedList, ...allVals]));
    onChange?.(combined);
  };

  const handleClearAll = () => {
    onChange?.([]);
  };

  const triggerText =
    selectedList.length === 0
      ? placeholder
      : selectedList.length === 1
      ? selectedList[0]
      : t('queryReport.selectedCount', { count: selectedList.length });

  return (
    <div className="qrp-ms-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`qrp-pill-input qrp-ms-trigger ${selectedList.length > 0 ? 'bold-val' : 'is-placeholder'}`}
        disabled={disabled}
        title={selectedList.length > 0 ? selectedList.join(', ') : placeholder}
        onClick={() => {
          if (disabled) return;
          setOpen((v) => !v);
        }}
      >
        <span className="qrp-ms-trigger-text">{triggerText}</span>
      </button>

      {open && (
        <div
          className="qrp-ms-popover"
          style={{ left: popStyle.left, width: popStyle.width }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="qrp-ms-search-wrap">
            <input
              ref={searchInputRef}
              type="text"
              className="qrp-ms-search"
              value={searchText}
              placeholder={
                targetDoctype
                  ? translateErpLabel(targetDoctype, i18n.language)
                  : placeholder
              }
              onChange={(e) => setSearchText(e.target.value)}
            />
          </div>

          <div className="qrp-ms-list">
            {!targetDoctype ? (
              <div className="qrp-ms-empty">{t('queryReport.selectPartyTypeFirst')}</div>
            ) : loadingOpts && mergedOptions.length === 0 ? (
              <div className="qrp-ms-empty">{t('common.loading')}</div>
            ) : mergedOptions.length === 0 ? (
              <div className="qrp-ms-empty">{t('queryReport.noValuesToShow')}</div>
            ) : (
              mergedOptions.map((opt) => {
                const isSelected = selectedList.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`qrp-ms-opt ${isSelected ? 'selected' : ''}`}
                    onClick={() => toggleVal(opt.value)}
                  >
                    <div className="qrp-ms-opt-main">
                      <span className="qrp-ms-opt-label">{opt.value}</span>
                      {opt.description && (
                        <span className="qrp-ms-opt-desc">{opt.description}</span>
                      )}
                    </div>
                    {isSelected && <Check size={14} className="qrp-ms-opt-check" />}
                  </button>
                );
              })
            )}
          </div>

          <div className="qrp-ms-footer">
            <button
              type="button"
              className="btn btn-secondary btn-sm qrp-ms-btn"
              onClick={handleSelectAll}
              disabled={!targetDoctype || mergedOptions.length === 0}
            >
              {t('queryReport.selectAll')}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm qrp-ms-btn"
              onClick={handleClearAll}
            >
              {t('queryReport.clearAll')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
