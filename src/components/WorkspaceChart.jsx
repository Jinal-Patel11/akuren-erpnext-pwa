import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  BarChart2,
  Calendar,
  ChevronsUpDown,
  Download,
  Filter,
  MoreHorizontal,
  Pencil,
  PieChart,
  RefreshCw,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import { fetchChartWidgetData, saveDashboardChartConfig } from '../api/workspace';
import { isSandboxMode } from '../api/sandboxStore';
import { formatCurrency } from '../utils/formatters';
import { translateErpLabel } from '../utils/erpLabels';
import ChartFilterModal from './ChartFilterModal';

const TIMESPAN_OPTIONS = ['Select Date Range', 'Last Year', 'Last Quarter', 'Last Month', 'Last Week'];
const INTERVAL_OPTIONS = ['Yearly', 'Quarterly', 'Monthly', 'Weekly', 'Daily'];

const CHART_EMPTY_DESCRIPTIONS = {
  'Incoming Bills (Purchase Invoice)': 'What your suppliers bill you each month.',
  'Outgoing Bills (Sales Invoice)': 'What you bill your customers each month.',
  'Accounts Receivable Ageing': "How long your customers' unpaid invoices have been due.",
  'Accounts Payable Ageing': 'How long your unpaid supplier bills have been due.',
  'Budget Variance': 'Your budgets against what you actually spent.',
};

function getSummaryColor(indicator) {
  const key = String(indicator || '').toLowerCase();
  if (key === 'green') return '#22a06b';
  if (key === 'red') return '#dc2626';
  if (key === 'blue') return '#2563eb';
  if (key === 'orange' || key === 'amber') return '#d97706';
  return 'var(--text-primary)';
}

function formatSummaryMetric(item, fallbackCurrency = 'INR') {
  if (!item) return '—';
  const raw = Number(item.value ?? 0);
  const dt = String(item.datatype || '').toLowerCase();
  const cur = item.currency || fallbackCurrency || 'INR';
  if (dt === 'percent' || dt === 'percentage') return `${raw.toFixed(2)}%`;
  if (dt === 'int') return String(Math.round(raw));
  if (dt === 'float' && !item.currency) return raw.toFixed(2);
  const sym = cur === 'INR' ? '₹' : cur;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(raw));
  return raw < 0 ? `${sym} -${formatted}` : `${sym} ${formatted}`;
}

// Classic Frappe / ERPNext palette matching Desk charts
const DEFAULT_PALETTE = [
  '#0a5496',
  '#6ec6f5',
  '#2490ef',
  '#29cd42',
  '#743ee2',
  '#ffa00a',
  '#ff5858',
  '#ec4899',
  '#14b8a6',
  '#9ca3af',
];

const DONUT_PALETTE = [
  '#1b75bc',
  '#7cd6fd',
  '#29cd42',
  '#48bb74',
  '#743ee2',
  '#9ca3af',
  '#ffa00a',
  '#ff5858',
  '#14b8a6',
  '#cbd5e1',
];

function formatRelativeTime(isoString, lang) {
  if (!isoString) return '';
  const normalized = isoString.includes('T') ? isoString : isoString.replace(' ', 'T');
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - parsed.getTime()) / 1000));
  if (lang === 'gu') {
    if (diffSec < 60) return 'છેલ્લે હમણાં જ સિંક થયું';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `છેલ્લે ${diffMin} મિનિટ પહેલાં સિંક થયું`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `છેલ્લે ${diffHr} કલાક પહેલાં સિંક થયું`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay === 1) return 'છેલ્લે ગઈકાલે સિંક થયું';
    if (diffDay < 30) return `છેલ્લે ${diffDay} દિવસ પહેલાં સિંક થયું`;
    return `છેલ્લે સિંક: ${parsed.toLocaleDateString()}`;
  }
  if (lang === 'hi') {
    if (diffSec < 60) return 'अभी सिंक हुआ';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} मिनट पहले सिंक हुआ`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr} घंटे पहले सिंक हुआ`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay === 1) return 'कल सिंक हुआ';
    if (diffDay < 30) return `${diffDay} दिन पहले सिंक हुआ`;
    return `अंतिम सिंक: ${parsed.toLocaleDateString()}`;
  }
  if (diffSec < 60) return 'Last synced just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Last synced ${diffMin} minute${diffMin === 1 ? '' : 's'} ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Last synced ${diffHr} hour${diffHr === 1 ? '' : 's'} ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Last synced yesterday';
  if (diffDay < 30) return `Last synced ${diffDay} days ago`;
  return `Last synced ${parsed.toLocaleDateString()}`;
}

function formatAxisValue(val, isCurrency, currency) {
  const num = Number(val || 0);
  const abs = Math.abs(num);
  let short = '';
  if (abs >= 10000000) {
    short = `${(num / 10000000).toFixed(1).replace(/\.0$/, '')}Cr`;
  } else if (abs >= 100000) {
    short = `${(num / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  } else if (abs >= 1000) {
    short = `${(num / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  } else {
    short = Number.isInteger(num) ? String(num) : num.toFixed(1);
  }
  if (isCurrency) {
    const sym = currency === 'INR' || !currency ? '₹' : `${currency} `;
    return num < 0 ? `${sym} -${short.replace('-', '')}` : `${sym} ${short}`;
  }
  return short;
}

function formatTooltipValue(val, chartMeta) {
  const num = Number(val || 0);
  if (chartMeta?.fieldtype === 'Currency' && !chartMeta?.isCount) {
    return formatCurrency(num, chartMeta?.currency || 'INR');
  }
  return Number.isInteger(num) ? String(num) : num.toFixed(2);
}

function getNiceTicks(rawMin, rawMax, steps = 4) {
  let min = Math.min(0, rawMin);
  let max = Math.max(0, rawMax);
  if (min === 0 && max === 0) max = 100;
  if (min < 0 && max > 0) {
    const absMax = Math.max(Math.abs(min), Math.abs(max));
    min = -absMax;
    max = absMax;
  }
  const span = max - min || 1;
  const roughStep = span / steps;
  const mag = 10 ** Math.floor(Math.log10(roughStep));
  const residual = roughStep / mag;
  let niceStep = mag;
  if (residual > 5) niceStep = 10 * mag;
  else if (residual > 2) niceStep = 5 * mag;
  else if (residual > 1) niceStep = 2 * mag;

  const niceMin = Math.floor(min / niceStep) * niceStep;
  const niceMax = Math.ceil(max / niceStep) * niceStep;
  const ticks = [];
  for (let v = niceMin; v <= niceMax + niceStep * 0.001; v += niceStep) {
    ticks.push(Math.round(v * 1000) / 1000);
  }
  return { min: ticks[0], max: ticks[ticks.length - 1], ticks };
}

function hasChartData(data) {
  if (!data || !Array.isArray(data.labels) || data.labels.length === 0) return false;
  const datasets = Array.isArray(data.datasets) ? data.datasets : [];
  if (datasets.length === 0) return false;
  return datasets.some((ds) =>
    Array.isArray(ds.values) && ds.values.some((v) => Math.abs(Number(v || 0)) > 0)
  );
}

function DonutSvgChart({ data, chartMeta, lang = 'en' }) {
  const [hovered, setHovered] = useState(null);
  const labels = data?.labels || [];
  const rawValues = data?.datasets?.[0]?.values || [];
  const total = rawValues.reduce((sum, v) => sum + Math.max(0, Number(v || 0)), 0);

  const size = 200;
  const cx = size / 2;
  const cy = size / 2;
  const r = 74;
  const circumference = 2 * Math.PI * r;

  let cumulativeOffset = 0;
  const slices = labels.map((lbl, idx) => {
    const val = Math.max(0, Number(rawValues[idx] || 0));
    const pct = total > 0 ? (val / total) * 100 : 0;
    const len = total > 0 ? (val / total) * circumference : 0;
    const slice = {
      label: lbl,
      value: val,
      pct,
      len,
      offset: cumulativeOffset,
      color: chartMeta?.colors?.[idx] || DONUT_PALETTE[idx % DONUT_PALETTE.length],
    };
    cumulativeOffset += len;
    return slice;
  });

  const nonZeroSlices = slices.filter((s) => s.value > 0);
  const visibleLegend = slices.slice(0, 8);

  return (
    <div className="ws-donut-wrap">
      <div className="ws-donut-stage">
        <svg viewBox={`0 0 ${size} ${size}`} className="ws-donut-svg" aria-label={chartMeta?.title}>
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="#eef2f6" strokeWidth="28" />
          <g transform={`rotate(-90 ${cx} ${cy})`}>
            {nonZeroSlices.map((sl, i) => (
              <circle
                key={`${sl.label}-${i}`}
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={sl.color}
                strokeWidth={hovered === sl.label ? '32' : '28'}
                strokeDasharray={`${sl.len} ${circumference}`}
                strokeDashoffset={-sl.offset}
                style={{ cursor: 'pointer', transition: 'stroke-width 0.15s ease' }}
                onMouseEnter={() => setHovered(sl.label)}
                onMouseLeave={() => setHovered(null)}
              />
            ))}
          </g>
        </svg>
        <div className="ws-donut-center">
          <strong className="ws-donut-total">
            {Number.isInteger(total) ? total : total.toFixed(2)}
          </strong>
          <span className="ws-donut-caption">{translateErpLabel('Total', lang)}</span>
        </div>

        {hovered && (
          <div className="ws-chart-tooltip">
            {(() => {
              const s = slices.find((x) => x.label === hovered);
              if (!s) return hovered;
              return `${s.label}: ${formatTooltipValue(s.value, chartMeta)} (${Math.round(s.pct)}%)`;
            })()}
          </div>
        )}
      </div>

      <div className="ws-chart-legend">
        {visibleLegend.map((sl, i) => (
          <span
            key={`${sl.label}-${i}`}
            className="ws-legend-item"
            onMouseEnter={() => setHovered(sl.label)}
            onMouseLeave={() => setHovered(null)}
          >
            <span className="ws-legend-dot" style={{ background: sl.color }} />
            <span>
              {sl.label} <strong>{Math.round(sl.pct)}%</strong>
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

function getSeriesColor(ds, dIdx, chartMeta) {
  return ds?.color || chartMeta?.colors?.[dIdx] || DEFAULT_PALETTE[dIdx % DEFAULT_PALETTE.length];
}

function CartesianSvgChart({ data, chartMeta, mode = 'Bar', lang = 'en' }) {
  const [hoverInfo, setHoverInfo] = useState(null);
  const labels = data?.labels || [];
  const datasets = (data?.datasets || []).filter((ds) => Array.isArray(ds?.values));
  const isCurrency = chartMeta?.fieldtype === 'Currency' && !chartMeta?.isCount;
  const currency = chartMeta?.currency || 'INR';

  const allVals = [];
  datasets.forEach((ds) => {
    ds.values.forEach((v) => allVals.push(Number(v || 0)));
  });

  const isStacked = Boolean(chartMeta?.customOptions?.barOptions?.stacked);
  let rawMin = allVals.length ? Math.min(...allVals) : 0;
  let rawMax = allVals.length ? Math.max(...allVals) : 100;

  if (mode === 'Bar' && isStacked && datasets.length > 1) {
    for (let i = 0; i < labels.length; i += 1) {
      let posSum = 0;
      let negSum = 0;
      datasets.forEach((ds) => {
        const v = Number(ds.values[i] || 0);
        if (v >= 0) posSum += v;
        else negSum += v;
      });
      rawMax = Math.max(rawMax, posSum);
      rawMin = Math.min(rawMin, negSum);
    }
  }

  const { min, max, ticks } = getNiceTicks(rawMin, rawMax, 4);
  const width = 560;
  const height = 210;
  const padLeft = isCurrency ? 56 : 44;
  const padRight = 18;
  const padTop = 16;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const range = max - min || 1;
  const toY = (val) => padTop + plotH - ((Number(val || 0) - min) / range) * plotH;
  const zeroY = toY(0);

  const count = Math.max(1, labels.length);
  const slotW = plotW / count;
  const barGroupW = Math.min(44 * Math.max(1, datasets.length), slotW * 0.65);

  const xLabelStep = count > 8 ? Math.ceil(count / 6) : 1;

  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${width} ${height}`} className="ws-cartesian-svg" aria-label={chartMeta?.title}>
        {ticks.map((tk) => {
          const y = toY(tk);
          const isZero = Math.abs(tk) < 1e-9;
          return (
            <g key={tk}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke={isZero ? '#d1d5db' : '#eef1f5'}
                strokeWidth={isZero ? 1.2 : 1}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10.5"
                fill="#6b7280"
              >
                {formatAxisValue(tk, isCurrency, currency)}
              </text>
            </g>
          );
        })}

        {mode === 'Bar'
          ? labels.map((lbl, idx) => {
              const cx = padLeft + slotW * (idx + 0.5);
              if (isStacked && datasets.length > 1) {
                const bw = Math.min(34, slotW * 0.45);
                let posBase = 0;
                let negBase = 0;
                return (
                  <g key={`${lbl}-${idx}`}>
                    {datasets.map((ds, dIdx) => {
                      const val = Number(ds.values[idx] || 0);
                      const color = getSeriesColor(ds, dIdx, chartMeta);
                      let yStart;
                      let yEnd;
                      if (val >= 0) {
                        yStart = toY(posBase + val);
                        yEnd = toY(posBase);
                        posBase += val;
                      } else {
                        yStart = toY(negBase);
                        yEnd = toY(negBase + val);
                        negBase += val;
                      }
                      const rectH = Math.max(1, Math.abs(yEnd - yStart));
                      const rectY = Math.min(yStart, yEnd);
                      return (
                        <rect
                          key={`${ds.name || dIdx}-${idx}`}
                          x={cx - bw / 2}
                          y={rectY}
                          width={bw}
                          height={rectH}
                          rx={2}
                          fill={color}
                          style={{ cursor: 'pointer' }}
                          onMouseEnter={() =>
                            setHoverInfo({ label: lbl, idx, series: ds.name, value: val })
                          }
                          onMouseLeave={() => setHoverInfo(null)}
                        />
                      );
                    })}
                  </g>
                );
              }

              const seriesCount = Math.max(1, datasets.length);
              const singleW = Math.min(28, Math.max(8, (barGroupW - (seriesCount - 1) * 4) / seriesCount));
              const totalGroupW = seriesCount * singleW + (seriesCount - 1) * 4;

              return (
                <g key={`${lbl}-${idx}`}>
                  {datasets.map((ds, dIdx) => {
                    const val = Number(ds.values[idx] || 0);
                    const color = getSeriesColor(ds, dIdx, chartMeta);
                    const x = cx - totalGroupW / 2 + dIdx * (singleW + 4);
                    const yVal = toY(val);
                    const rectY = Math.min(zeroY, yVal);
                    const rectH = Math.max(2, Math.abs(yVal - zeroY));
                    return (
                      <rect
                        key={`${ds.name || dIdx}-${idx}`}
                        x={x}
                        y={rectY}
                        width={singleW}
                        height={rectH}
                        rx={3}
                        fill={color}
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() =>
                          setHoverInfo({ label: lbl, idx, series: ds.name, value: val })
                        }
                        onMouseLeave={() => setHoverInfo(null)}
                      />
                    );
                  })}
                </g>
              );
            })
          : datasets.map((ds, dIdx) => {
              const color = getSeriesColor(ds, dIdx, chartMeta);
              const pts = labels.map((lbl, idx) => {
                const x = padLeft + slotW * (idx + 0.5);
                const y = toY(Number(ds.values[idx] || 0));
                return { x, y, idx, lbl, val: Number(ds.values[idx] || 0) };
              });
              const pathD = pts
                .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                .join(' ');
              return (
                <g key={ds.name || dIdx}>
                  <path d={pathD} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
                  {pts.map((p, idx) => (
                    <circle
                      key={`${p.lbl}-${idx}`}
                      cx={p.x}
                      cy={p.y}
                      r={3.5}
                      fill="#fff"
                      stroke={color}
                      strokeWidth="2"
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() =>
                        setHoverInfo({ label: p.lbl, idx: p.idx, series: ds.name, value: p.val })
                      }
                      onMouseLeave={() => setHoverInfo(null)}
                    />
                  ))}
                </g>
              );
            })}

        {labels.map((lbl, idx) => {
          if (idx % xLabelStep !== 0) return null;
          const cx = padLeft + slotW * (idx + 0.5);
          const shortLbl = String(lbl || '').length > 14 ? `${String(lbl).slice(0, 13)}…` : String(lbl || '');
          return (
            <text
              key={`x-${lbl}-${idx}`}
              x={cx}
              y={height - 10}
              textAnchor="middle"
              fontSize="10.5"
              fill="#6b7280"
            >
              {shortLbl}
            </text>
          );
        })}
      </svg>

      {hoverInfo && (
        datasets.length > 1 && hoverInfo.idx !== undefined ? (
          <div className="ws-chart-tooltip-card">
            <div className="ws-chart-tooltip-title">{hoverInfo.label}</div>
            <div className="ws-chart-tooltip-rows">
              {datasets.map((ds, dIdx) => (
                <div key={ds.name || dIdx} className="ws-chart-tooltip-row">
                  <span className="ws-chart-tooltip-series">
                    <span
                      className="ws-legend-dot"
                      style={{ background: getSeriesColor(ds, dIdx, chartMeta) }}
                    />
                    <span>{translateErpLabel(ds.name || 'Value', lang)}</span>
                  </span>
                  <strong>{formatTooltipValue(Number(ds.values?.[hoverInfo.idx] || 0), chartMeta)}</strong>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="ws-chart-tooltip">
            {hoverInfo.label}
            {hoverInfo.series ? ` · ${translateErpLabel(hoverInfo.series, lang)}` : ''}:{' '}
            <strong>{formatTooltipValue(hoverInfo.value, chartMeta)}</strong>
          </div>
        )
      )}

      {datasets.length > 0 && (
        <div className="ws-chart-legend">
          {datasets.map((ds, dIdx) => (
            <span key={ds.name || dIdx} className="ws-legend-item">
              <span
                className="ws-legend-dot"
                style={{ background: getSeriesColor(ds, dIdx, chartMeta) }}
              />
              <span>{translateErpLabel(ds.name || 'Value', lang)}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function WorkspaceChart({
  chartName,
  label,
  refreshSignal = 0,
  silentSignal = 0,
  preferReportMenu = false,
  showReportSummary = false,
}) {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [chartState, setChartState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [timespan, setTimespan] = useState('');
  const [timeInterval, setTimeInterval] = useState('');
  const [activeFilters, setActiveFilters] = useState(undefined);
  const [menuOpen, setMenuOpen] = useState(false);
  const [timespanMenuOpen, setTimespanMenuOpen] = useState(false);
  const [intervalMenuOpen, setIntervalMenuOpen] = useState(false);
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const menuWrapRef = useRef(null);

  useEffect(() => {
    if (!menuOpen && !timespanMenuOpen && !intervalMenuOpen) return undefined;
    const onPointerDown = (e) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target)) {
        setMenuOpen(false);
        setTimespanMenuOpen(false);
        setIntervalMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setTimespanMenuOpen(false);
        setIntervalMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen, timespanMenuOpen, intervalMenuOpen]);

  const load = async (opts = {}) => {
    const isSilent = Boolean(opts.silent);
    if (!isSilent) setLoading(true);
    try {
      const res = await fetchChartWidgetData(chartName, opts);
      setChartState(res);
      if (!opts.timespan && res.timespan) setTimespan(res.timespan);
      if (!opts.time_interval && res.timeInterval) setTimeInterval(res.timeInterval);
      if (opts.filters !== undefined) setActiveFilters(opts.filters);
      else if (res.filters !== undefined) setActiveFilters(res.filters);
    } catch (err) {
      if (!isSilent) {
        setChartState({
          name: chartName,
          title: label || chartName,
          warningMessage: err?.message || t('desk.chartError'),
          data: null,
        });
      }
    } finally {
      if (!isSilent) setLoading(false);
    }
  };

  useEffect(() => {
    setActiveFilters(undefined);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chartName, refreshSignal]);

  useEffect(() => {
    if (!silentSignal) return;
    load({ silent: true, timespan, time_interval: timeInterval, filters: activeFilters });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [silentSignal]);

  const title = label || chartState?.title || chartName;
  const doc = chartState?.doc;
  const chartType = chartState?.chartType || 'Bar';
  const dataReady = hasChartData(chartState?.data);
  const isTimeseries = Boolean(doc?.timeseries);
  const syncedText = formatRelativeTime(chartState?.lastSyncedOn, i18n.language);

  const persistChartConfig = async (patch) => {
    if (isSandboxMode() || !doc?.name) return;
    try {
      await saveDashboardChartConfig(doc.name, patch, false);
    } catch {
      // Ignore transient save failures while still applying in UI
    }
  };

  const handleTimespanChange = (val) => {
    setTimespan(val);
    persistChartConfig({ timespan: val, time_interval: timeInterval, filters: activeFilters });
    load({ timespan: val, time_interval: timeInterval, filters: activeFilters, refresh: 1 });
  };

  const handleIntervalChange = (val) => {
    setTimeInterval(val);
    persistChartConfig({ timespan, time_interval: val, filters: activeFilters });
    load({ timespan, time_interval: val, filters: activeFilters, refresh: 1 });
  };

  const handleApplyFilters = (nextFilters) => {
    setActiveFilters(nextFilters);
    persistChartConfig({ filters: nextFilters, timespan, time_interval: timeInterval });
    load({ filters: nextFilters, timespan, time_interval: timeInterval, refresh: 1 });
  };

  const handleResetChart = async () => {
    setMenuOpen(false);
    setActiveFilters(undefined);
    if (!isSandboxMode() && doc?.name) {
      try {
        await saveDashboardChartConfig(doc.name, {}, true);
      } catch {
        // Ignore error
      }
    }
    load({ ignoreSavedConfig: true, refresh: 1 });
  };

  const handleExportChart = () => {
    setMenuOpen(false);
    const labels = chartState?.data?.labels || [];
    const datasets = chartState?.data?.datasets || [];
    const lines = [[`"${String(title).replace(/"/g, '""')}"`], []];
    if (datasets.length > 0) {
      lines.push(['Label', ...datasets.map((ds) => `"${String(ds.name || 'Value').replace(/"/g, '""')}"`)].join(','));
      labels.forEach((lbl, idx) => {
        const row = [
          `"${String(lbl || '').replace(/"/g, '""')}"`,
          ...datasets.map((ds) => Number(ds.values?.[idx] ?? 0)),
        ];
        lines.push(row.join(','));
      });
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${String(doc?.chart_name || chartName || 'chart').replace(/[^a-zA-Z0-9_-]+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasFilterIndicator = Boolean(
    chartState?.hasUserConfig ||
      (Array.isArray(activeFilters) && activeFilters.length > 0) ||
      (!Array.isArray(activeFilters) && activeFilters && Object.keys(activeFilters).length > 0)
  );

  const renderEmptyIcon = () => {
    if (chartType === 'Donut' || chartType === 'Pie') return <PieChart size={18} />;
    if (chartType === 'Line') return <TrendingUp size={18} />;
    return <BarChart2 size={18} />;
  };

  return (
    <div className="ws-card ws-chart-card">
      <div className="ws-widget-head">
        <div style={{ minWidth: 0 }}>
          <h3 className="ws-widget-title">{translateErpLabel(title, i18n.language)}</h3>
          {syncedText && <div className="ws-widget-sub">{syncedText}</div>}
        </div>

        <div ref={menuWrapRef} className="ws-chart-actions" style={{ position: 'relative' }}>
          <button
            type="button"
            className={`ws-icon-pill ${hasFilterIndicator ? 'is-filtered' : ''}`}
            onClick={() => {
              setMenuOpen(false);
              setFilterModalOpen(true);
            }}
            title={t('desk.filters')}
          >
            <Filter size={13} />
          </button>

          {isTimeseries && (
            <>
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="ws-select-pill ws-select-pill-btn"
                  aria-label="Timespan"
                  aria-expanded={timespanMenuOpen}
                  onClick={() => {
                    setMenuOpen(false);
                    setIntervalMenuOpen(false);
                    setTimespanMenuOpen((v) => !v);
                  }}
                >
                  <span>{translateErpLabel(timespan || 'Last Year', i18n.language)}</span>
                  <ChevronsUpDown size={12} className="ws-pill-caret" />
                </button>
                {timespanMenuOpen && (
                  <div className="ws-dropdown-menu ws-pill-popover" role="menu">
                    {TIMESPAN_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        className={`ws-dropdown-item ${(timespan || 'Last Year') === opt ? 'active' : ''}`}
                        role="menuitem"
                        onClick={() => {
                          setTimespanMenuOpen(false);
                          if (opt === 'Select Date Range') {
                            setFilterModalOpen(true);
                          } else {
                            handleTimespanChange(opt);
                          }
                        }}
                      >
                        <span>{translateErpLabel(opt, i18n.language)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="ws-select-pill ws-select-pill-btn"
                  aria-label="Interval"
                  aria-expanded={intervalMenuOpen}
                  onClick={() => {
                    setMenuOpen(false);
                    setTimespanMenuOpen(false);
                    setIntervalMenuOpen((v) => !v);
                  }}
                >
                  <Calendar size={13} />
                  <span>{translateErpLabel(timeInterval || 'Monthly', i18n.language)}</span>
                  <ChevronsUpDown size={12} className="ws-pill-caret" />
                </button>
                {intervalMenuOpen && (
                  <div className="ws-dropdown-menu ws-pill-popover" role="menu">
                    {INTERVAL_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        className={`ws-dropdown-item ${(timeInterval || 'Monthly') === opt ? 'active' : ''}`}
                        role="menuitem"
                        onClick={() => {
                          setIntervalMenuOpen(false);
                          handleIntervalChange(opt);
                        }}
                      >
                        <span>{translateErpLabel(opt, i18n.language)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          <button
            type="button"
            className="ws-icon-pill"
            onClick={() => {
              setTimespanMenuOpen(false);
              setIntervalMenuOpen(false);
              setMenuOpen((v) => !v);
            }}
            title={t('desk.chartOptions')}
            aria-expanded={menuOpen}
          >
            <MoreHorizontal size={14} />
          </button>

          {menuOpen && (
            <div className="ws-dropdown-menu" role="menu">
              <button
                type="button"
                className="ws-dropdown-item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  load({ timespan, time_interval: timeInterval, filters: activeFilters, refresh: 1 });
                }}
              >
                <RefreshCw size={13} />
                <span>{t('common.refresh')}</span>
              </button>
              <button
                type="button"
                className="ws-dropdown-item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  navigate(`/doctype/Dashboard%20Chart/${encodeURIComponent(doc?.name || chartName)}`);
                }}
              >
                <Pencil size={13} />
                <span>{t('workspace.edit')}</span>
              </button>
              <button
                type="button"
                className="ws-dropdown-item"
                role="menuitem"
                onClick={handleResetChart}
              >
                <RotateCcw size={13} />
                <span>{t('workspace.resetChart')}</span>
              </button>
              <button
                type="button"
                className="ws-dropdown-item"
                role="menuitem"
                onClick={handleExportChart}
              >
                <Download size={13} />
                <span>{t('workspace.export')}</span>
              </button>
              {!preferReportMenu && (chartName === 'Profit and Loss' || doc?.chart_name === 'Profit and Loss') ? (
                <button
                  type="button"
                  className="ws-dropdown-item"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate('/doctype/GL%20Entry');
                  }}
                >
                  <BarChart2 size={13} style={{ flexShrink: 0 }} />
                  <span>
                    {`${translateErpLabel('GL Entry', i18n.language)} ${t('workspace.listSuffix')}`}
                  </span>
                </button>
              ) : doc?.report_name ? (
                <button
                  type="button"
                  className="ws-dropdown-item"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate(`/desk/query-report/${encodeURIComponent(doc.report_name)}`);
                  }}
                >
                  <BarChart2 size={13} style={{ flexShrink: 0 }} />
                  <span>
                    {`${translateErpLabel(doc.report_name, i18n.language)} ${t('workspace.reportSuffix')}`}
                  </span>
                </button>
              ) : doc?.document_type ? (
                <button
                  type="button"
                  className="ws-dropdown-item"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate(
                      doc.document_type === 'Item'
                        ? '/parts'
                        : `/doctype/${encodeURIComponent(doc.document_type)}`
                    );
                  }}
                >
                  <BarChart2 size={13} style={{ flexShrink: 0 }} />
                  <span>
                    {`${translateErpLabel(doc.document_type, i18n.language)} ${t('workspace.listSuffix')}`}
                  </span>
                </button>
              ) : null}
            </div>
          )}
        </div>
      </div>

      <ChartFilterModal
        isOpen={filterModalOpen}
        onClose={() => setFilterModalOpen(false)}
        chartDoc={doc}
        chartTitle={title}
        currentFilters={activeFilters ?? chartState?.filters}
        onApply={handleApplyFilters}
      />

      <div className="ws-chart-body">
        {loading ? (
          <div className="ws-chart-empty">
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t('common.loading')}</span>
          </div>
        ) : chartState?.warningMessage ? (
          <div className="ws-chart-warning">
            <AlertTriangle size={16} color="#d97706" style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{chartState.warningMessage}</span>
          </div>
        ) : !dataReady ? (
          <div className="ws-chart-empty">
            <div className="ws-empty-icon-circle">{renderEmptyIcon()}</div>
            <div className="ws-empty-desc">
              {translateErpLabel(
                (chartState?.emptyStateMessage && chartState.emptyStateMessage !== 'No data yet'
                  ? chartState.emptyStateMessage
                  : CHART_EMPTY_DESCRIPTIONS[title] || CHART_EMPTY_DESCRIPTIONS[chartName]) ||
                  t('desk.noDataYet'),
                i18n.language
              )}
            </div>
          </div>
        ) : (
          <>
            {showReportSummary &&
              Array.isArray(chartState?.reportSummary) &&
              chartState.reportSummary.length > 0 && (
                <div className="ws-report-summary">
                  {chartState.reportSummary.map((item, idx) => (
                    <div key={`${item?.label || 'summary'}-${idx}`} className="ws-report-summary-item">
                      <div className="ws-report-summary-label">
                        {translateErpLabel(item?.label || '', i18n.language)}
                      </div>
                      <div
                        className="ws-report-summary-val"
                        style={{ color: getSummaryColor(item?.indicator) }}
                      >
                        {formatSummaryMetric(item, chartState?.currency || 'INR')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            {chartType === 'Donut' || chartType === 'Pie' ? (
              <DonutSvgChart data={chartState.data} chartMeta={chartState} lang={i18n.language} />
            ) : (
              <CartesianSvgChart
                data={chartState.data}
                chartMeta={chartState}
                mode={chartType === 'Line' ? 'Line' : 'Bar'}
                lang={i18n.language}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
