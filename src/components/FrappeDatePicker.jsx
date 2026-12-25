import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { translateErpLabel } from '../utils/erpLabels';

const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function parseIsoDate(raw) {
  const s = String(raw || '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const dt = new Date(y, mo, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
  return dt;
}

function toIsoString(dt) {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toDisplayString(raw) {
  const dt = parseIsoDate(raw);
  if (!dt) return '';
  const d = String(dt.getDate()).padStart(2, '0');
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const y = dt.getFullYear();
  return `${d}-${m}-${y}`;
}

export default function FrappeDatePicker({
  value = '',
  onChange,
  disabled = false,
  className = 'form-input',
  placeholder = '',
}) {
  const { i18n } = useTranslation();
  const wrapRef = useRef(null);

  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const parsedSelected = useMemo(() => parseIsoDate(value), [value]);

  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState('days'); // 'days' | 'months' | 'years'
  const [viewYear, setViewYear] = useState(() => (parsedSelected || today).getFullYear());
  const [viewMonth, setViewMonth] = useState(() => (parsedSelected || today).getMonth());
  const [textDraft, setTextDraft] = useState(() => toDisplayString(value));
  const [focused, setFocused] = useState(false);
  const [popLayout, setPopLayout] = useState({ left: 0, arrowLeft: 16, width: 266 });

  useLayoutEffect(() => {
    if (!open || !wrapRef.current || typeof window === 'undefined') return undefined;
    const updatePosition = () => {
      if (!wrapRef.current) return;
      const rect = wrapRef.current.getBoundingClientRect();
      const vw = window.innerWidth || document.documentElement.clientWidth || 360;
      const margin = 10;
      const popW = Math.min(266, vw - margin * 2);
      let targetLeft = rect.left;
      if (targetLeft + popW > vw - margin) {
        targetLeft = Math.max(margin, vw - margin - popW);
      }
      if (targetLeft < margin) {
        targetLeft = margin;
      }
      const relLeft = Math.round(targetLeft - rect.left);
      const arrowLeft = Math.round(Math.min(popW - 22, Math.max(14, rect.left + 16 - targetLeft)));
      setPopLayout({ left: relLeft, arrowLeft, width: popW });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => window.removeEventListener('resize', updatePosition);
  }, [open]);

  useEffect(() => {
    if (!focused) {
      setTextDraft(toDisplayString(value));
    }
    const p = parseIsoDate(value);
    if (p) {
      setViewYear(p.getFullYear());
      setViewMonth(p.getMonth());
    }
  }, [value, focused]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setViewMode('days');
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setViewMode('days');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const daysGrid = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDayOfMonth.getDay(); // 0=SU..6=SA
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const totalCells = startWeekday + daysInMonth > 35 ? 42 : 35;

    const cells = [];
    const startDate = new Date(viewYear, viewMonth, 1 - startWeekday);
    for (let i = 0; i < totalCells; i += 1) {
      const cellDate = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      cells.push({
        date: cellDate,
        iso: toIsoString(cellDate),
        dayNum: cellDate.getDate(),
        inCurrentMonth: cellDate.getMonth() === viewMonth && cellDate.getFullYear() === viewYear,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const yearBlockStart = Math.floor(viewYear / 12) * 12;
  const yearRange = Array.from({ length: 12 }, (_, idx) => yearBlockStart + idx);

  const todayIso = toIsoString(today);
  const selectedIso = parsedSelected ? toIsoString(parsedSelected) : '';

  const stepPrev = () => {
    if (viewMode === 'years') {
      setViewYear((y) => y - 12);
    } else if (viewMode === 'months') {
      setViewYear((y) => y - 1);
    } else if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const stepNext = () => {
    if (viewMode === 'years') {
      setViewYear((y) => y + 12);
    } else if (viewMode === 'months') {
      setViewYear((y) => y + 1);
    } else if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const pickDate = (iso) => {
    onChange?.(iso);
    setTextDraft(toDisplayString(iso));
    setOpen(false);
    setViewMode('days');
  };

  const handleManualChange = (raw) => {
    setTextDraft(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      onChange?.('');
      return;
    }
    const dmy = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(trimmed);
    if (dmy) {
      const candidate = `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
      const p = parseIsoDate(candidate);
      if (p) {
        onChange?.(candidate);
        setViewYear(p.getFullYear());
        setViewMonth(p.getMonth());
      }
      return;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const p = parseIsoDate(trimmed);
      if (p) {
        onChange?.(trimmed);
        setViewYear(p.getFullYear());
        setViewMonth(p.getMonth());
      }
    }
  };

  return (
    <div className="fdp-wrap" ref={wrapRef}>
      <div className="fdp-input-wrap">
        <input
          type="text"
          className={className}
          value={textDraft}
          disabled={disabled}
          placeholder={placeholder}
          onFocus={() => {
            if (disabled) return;
            setFocused(true);
            const base = parseIsoDate(value) || today;
            setViewYear(base.getFullYear());
            setViewMonth(base.getMonth());
            setViewMode('days');
            setOpen(true);
          }}
          onBlur={() => setFocused(false)}
          onClick={() => {
            if (disabled) return;
            setOpen(true);
          }}
          onChange={(e) => handleManualChange(e.target.value)}
        />
        {!disabled && textDraft && (
          <button
            type="button"
            className="fdp-clear-btn"
            tabIndex={-1}
            onMouseDown={(e) => {
              e.preventDefault();
              setTextDraft('');
              onChange?.('');
            }}
            aria-label="Clear date"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {open && !disabled && (
        <div
          className="fdp-popover"
          style={{ left: popLayout.left, width: popLayout.width }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="fdp-arrow" style={{ left: popLayout.arrowLeft }} />
          <div className="fdp-nav">
            <button type="button" className="fdp-nav-btn" onClick={stepPrev} aria-label="Previous">
              <ChevronLeft size={15} />
            </button>
            <div className="fdp-nav-title">
              {viewMode === 'days' && (
                <>
                  <button
                    type="button"
                    className="fdp-nav-month"
                    onClick={() => setViewMode('months')}
                  >
                    {MONTH_NAMES[viewMonth]},
                  </button>
                  <button
                    type="button"
                    className="fdp-nav-year"
                    onClick={() => setViewMode('years')}
                  >
                    {viewYear}
                  </button>
                </>
              )}
              {viewMode === 'months' && (
                <button
                  type="button"
                  className="fdp-nav-month"
                  onClick={() => setViewMode('years')}
                >
                  {viewYear}
                </button>
              )}
              {viewMode === 'years' && (
                <span className="fdp-nav-month">
                  {yearBlockStart} - {yearBlockStart + 11}
                </span>
              )}
            </div>
            <button type="button" className="fdp-nav-btn" onClick={stepNext} aria-label="Next">
              <ChevronRight size={15} />
            </button>
          </div>

          {viewMode === 'days' && (
            <div className="fdp-body">
              <div className="fdp-weekdays">
                {WEEKDAYS.map((wd) => (
                  <div key={wd} className="fdp-weekday">
                    {wd}
                  </div>
                ))}
              </div>
              <div className="fdp-cells">
                {daysGrid.map((cell) => {
                  const isToday = cell.iso === todayIso;
                  const isSelected = cell.iso === selectedIso;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      className={`fdp-cell ${cell.inCurrentMonth ? '' : 'other'} ${isToday ? 'today' : ''} ${
                        isSelected ? 'selected' : ''
                      }`}
                      onClick={() => pickDate(cell.iso)}
                    >
                      {cell.dayNum}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'months' && (
            <div className="fdp-body">
              <div className="fdp-months-grid">
                {SHORT_MONTH_NAMES.map((mName, idx) => (
                  <button
                    key={mName}
                    type="button"
                    className={`fdp-pick-cell ${idx === viewMonth ? 'selected' : ''}`}
                    onClick={() => {
                      setViewMonth(idx);
                      setViewMode('days');
                    }}
                  >
                    {mName}
                  </button>
                ))}
              </div>
            </div>
          )}

          {viewMode === 'years' && (
            <div className="fdp-body">
              <div className="fdp-months-grid">
                {yearRange.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    className={`fdp-pick-cell ${yr === viewYear ? 'selected' : ''}`}
                    onClick={() => {
                      setViewYear(yr);
                      setViewMode('months');
                    }}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="fdp-footer">
            <button
              type="button"
              className="fdp-today-btn"
              onClick={() => pickDate(todayIso)}
            >
              {translateErpLabel('Today', i18n.language)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
