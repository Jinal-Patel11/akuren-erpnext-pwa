import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, Play, RefreshCw } from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import { getReportMeta, runQueryReport } from '../api/reports';
import { useAuth } from '../hooks/useAuth';
import { translateErpLabel } from '../utils/erpLabels';
import { getTodayIso } from '../utils/formatters';

const NO_FILTER_REPORTS = new Set(['Database Storage Usage By Tables']);

function getDefaultMonthStart() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

function getColMeta(col, idx) {
  if (typeof col === 'string') {
    const parts = col.split(':');
    const name = parts[0] || String(idx);
    const ft = (parts[1] || '').split('/')[0] || 'Data';
    return { key: name, label: name, fieldtype: ft, options: null };
  }
  return {
    key: col.fieldname || col.id || col.label || String(idx),
    label: col.label || col.fieldname || '',
    fieldtype: col.fieldtype || 'Data',
    options: col.options || null,
  };
}

function isNumericFieldtype(ft) {
  return ['Int', 'Float', 'Currency', 'Percent'].includes(ft);
}

function formatCellDisplay(val, fieldtype) {
  if (val === null || val === undefined || val === '') return '';
  if (fieldtype === 'Float') {
    const n = Number(val);
    if (!Number.isNaN(n)) return n.toFixed(3);
  }
  if (fieldtype === 'Currency') {
    const n = Number(val);
    if (!Number.isNaN(n)) return n.toFixed(2);
  }
  return String(val);
}

function matchesColumnFilter(cellValue, filterText, fieldtype) {
  const rawFilter = String(filterText || '').trim();
  if (!rawFilter) return true;

  const isNumeric = isNumericFieldtype(fieldtype);
  const numVal = isNumeric ? Number(cellValue) : NaN;

  if (isNumeric && !Number.isNaN(numVal)) {
    const rangeMatch = rawFilter.match(/^(-?\d+(?:\.\d+)?)\s*:\s*(-?\d+(?:\.\d+)?)$/);
    if (rangeMatch) {
      const a = Number(rangeMatch[1]);
      const b = Number(rangeMatch[2]);
      return numVal >= Math.min(a, b) && numVal <= Math.max(a, b);
    }

    const cmpMatch = rawFilter.match(/^(>=|<=|!=|>|<|=)\s*(-?\d+(?:\.\d+)?)$/);
    if (cmpMatch) {
      const op = cmpMatch[1];
      const target = Number(cmpMatch[2]);
      if (op === '>') return numVal > target;
      if (op === '<') return numVal < target;
      if (op === '>=') return numVal >= target;
      if (op === '<=') return numVal <= target;
      if (op === '=') return numVal === target;
      if (op === '!=') return numVal !== target;
    }
  }

  const displayStr = formatCellDisplay(cellValue, fieldtype).toLowerCase();
  const rawStr = String(cellValue ?? '').toLowerCase();
  const q = rawFilter.toLowerCase();
  return displayStr.includes(q) || rawStr.includes(q);
}

export default function QueryReportPage() {
  const { reportName: rawName } = useParams();
  const reportName = decodeURIComponent(rawName || '');
  const { t, i18n } = useTranslation();
  const { company } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const translatedReportName = translateErpLabel(reportName, i18n.language);

  const companyNameRef = useRef(company?.name || '');
  companyNameRef.current = company?.name || '';

  const initialUser = searchParams.get('user') || '';
  const initialDoctype = searchParams.get('doctype') || '';
  const isUserReport =
    Boolean(initialUser) ||
    reportName === 'Permitted Documents For User' ||
    reportName === 'User Doctype Permissions';
  const isPreparedAnalytics = reportName === 'Prepared Report Analytics';

  const [meta, setMeta] = useState(null);
  const [fromDate, setFromDate] = useState(getDefaultMonthStart());
  const [toDate, setToDate] = useState(getTodayIso());
  const [companyFilter, setCompanyFilter] = useState(company?.name || '');
  const [userFilter, setUserFilter] = useState(initialUser);
  const [doctypeFilter, setDoctypeFilter] = useState(
    initialDoctype || (reportName === 'Permitted Documents For User' ? 'Item' : '')
  );
  const [analyticsReportFilter, setAnalyticsReportFilter] = useState('');
  const [top10Only, setTop10Only] = useState(false);
  const [inMinutes, setInMinutes] = useState(false);
  const [colFilters, setColFilters] = useState({});

  const [columns, setColumns] = useState([]);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState([]);
  const [addTotalRow, setAddTotalRow] = useState(false);
  const [executionTime, setExecutionTime] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const noTopFilters =
    NO_FILTER_REPORTS.has(reportName) ||
    Boolean(
      meta &&
        !isUserReport &&
        !isPreparedAnalytics &&
        Array.isArray(meta.filters) &&
        meta.filters.length === 0 &&
        meta.module === 'Core'
    );

  useEffect(() => {
    setMeta(null);
    setAddTotalRow(false);
    setExecutionTime(null);
    setColFilters({});
    setUserFilter(searchParams.get('user') || '');
    setDoctypeFilter(
      searchParams.get('doctype') || (reportName === 'Permitted Documents For User' ? 'Item' : '')
    );
  }, [reportName, searchParams]);

  useEffect(() => {
    if (company?.name && !companyFilter) setCompanyFilter(company.name);
  }, [company?.name, companyFilter]);

  const execute = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rMeta = await getReportMeta(reportName);
      setMeta(rMeta);

      const filters = {};
      if (isUserReport) {
        if (userFilter) filters.user = userFilter;
        if (doctypeFilter) filters.doctype = doctypeFilter;
      } else if (isPreparedAnalytics) {
        if (analyticsReportFilter.trim()) filters.report = analyticsReportFilter.trim();
        if (top10Only) filters.top_10 = 1;
        if (inMinutes) filters.in_minutes = 1;
      } else if (!NO_FILTER_REPORTS.has(reportName)) {
        const comp = companyFilter || companyNameRef.current;
        if (comp) filters.company = comp;
        if (fromDate) filters.from_date = fromDate;
        if (toDate) filters.to_date = toDate;
      }

      const data = await runQueryReport(reportName, filters);
      setColumns(data.columns || []);
      setRows(Array.isArray(data.result) ? data.result : []);
      setSummary(Array.isArray(data.report_summary) ? data.report_summary : []);
      setAddTotalRow(Boolean(data.addTotalRow || rMeta?.add_total_row));
      setExecutionTime(data.executionTime ?? null);
    } catch (err) {
      setError(err?.message || `Failed to run report: ${reportName}`);
    } finally {
      setLoading(false);
    }
  }, [
    reportName,
    isUserReport,
    isPreparedAnalytics,
    userFilter,
    doctypeFilter,
    analyticsReportFilter,
    top10Only,
    inMinutes,
    companyFilter,
    fromDate,
    toDate,
  ]);

  useEffect(() => {
    execute();
  }, [execute]);

  const parsedColumns = useMemo(
    () => columns.map((c, idx) => getColMeta(c, idx)),
    [columns]
  );

  const dataRowsWithoutServerTotal = useMemo(() => {
    return rows.filter((r) => {
      if (!r || (typeof r !== 'object' && !Array.isArray(r))) return false;
      const firstKey = parsedColumns[0]?.key;
      const firstVal = Array.isArray(r) ? r[0] : r[firstKey];
      return String(firstVal || '').trim().toLowerCase() !== 'total';
    });
  }, [rows, parsedColumns]);

  const filteredRows = useMemo(() => {
    const activeEntries = Object.entries(colFilters).filter(([, v]) => String(v || '').trim() !== '');
    if (activeEntries.length === 0) return dataRowsWithoutServerTotal;

    return dataRowsWithoutServerTotal.filter((r) =>
      parsedColumns.every((col, idx) => {
        const filterText = colFilters[col.key];
        if (!filterText || !String(filterText).trim()) return true;
        const val = Array.isArray(r) ? r[idx] : r[col.key];
        return matchesColumnFilter(val, filterText, col.fieldtype);
      })
    );
  }, [dataRowsWithoutServerTotal, colFilters, parsedColumns]);

  const totalRow = useMemo(() => {
    if (!addTotalRow || parsedColumns.length === 0 || filteredRows.length === 0) return null;
    return parsedColumns.map((col, cIdx) => {
      if (cIdx === 0) return t('queryReport.total');
      if (!isNumericFieldtype(col.fieldtype)) return '';
      let sum = 0;
      let hasNum = false;
      for (const r of filteredRows) {
        const raw = Array.isArray(r) ? r[cIdx] : r?.[col.key];
        const num = Number(raw);
        if (raw !== null && raw !== undefined && raw !== '' && !Number.isNaN(num)) {
          sum += num;
          hasNum = true;
        }
      }
      if (!hasNum) return '';
      if (col.fieldtype === 'Int') return Math.round(sum);
      if (col.fieldtype === 'Currency') return sum.toFixed(2);
      return sum.toFixed(3);
    });
  }, [addTotalRow, filteredRows, parsedColumns]);

  const exportCsv = () => {
    const header = parsedColumns.map((c) => `"${String(c.label).replace(/"/g, '""')}"`).join(',');
    const bodyRows = totalRow ? [...filteredRows, totalRow] : filteredRows;
    const body = bodyRows
      .map((r) =>
        parsedColumns
          .map((c, idx) => {
            const raw = Array.isArray(r) ? r[idx] : r[c.key];
            const val = formatCellDisplay(raw, c.fieldtype);
            return `"${String(val ?? '').replace(/"/g, '""')}"`;
          })
          .join(',')
      )
      .join('\n');
    const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportName.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell
      title={translatedReportName}
      subtitle={translateErpLabel(meta?.module || meta?.ref_doctype || '', i18n.language) || t('queryReport.subtitle')}
      showBack
    >
      <div className="stack-md">
        {/* Top filters ONLY for reports that define report-level filters */}
        {!noTopFilters && (
          <div className="erp-card erp-card-amber">
            {isUserReport ? (
              <div className="grid-2" style={{ marginBottom: 12 }}>
                <div>
                  <label className="form-label">{t('queryReport.user')}</label>
                  <input
                    type="text"
                    className="form-input"
                    value={userFilter}
                    onChange={(e) => setUserFilter(e.target.value)}
                    placeholder={t('queryReport.userPlaceholder')}
                  />
                </div>
                {reportName === 'Permitted Documents For User' && (
                  <div>
                    <label className="form-label">{t('queryReport.doctype')}</label>
                    <input
                      type="text"
                      className="form-input"
                      value={doctypeFilter}
                      onChange={(e) => setDoctypeFilter(e.target.value)}
                      placeholder={t('queryReport.doctypePlaceholder')}
                    />
                  </div>
                )}
              </div>
            ) : isPreparedAnalytics ? (
              <div className="grid-3" style={{ marginBottom: 12, alignItems: 'end' }}>
                <div>
                  <label className="form-label">{t('queryReport.report')}</label>
                  <input
                    type="text"
                    className="form-input"
                    value={analyticsReportFilter}
                    onChange={(e) => setAnalyticsReportFilter(e.target.value)}
                    placeholder={t('queryReport.reportPlaceholder')}
                  />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 38, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={top10Only}
                    onChange={(e) => setTop10Only(e.target.checked)}
                  />
                  <span style={{ fontSize: 13.5, fontWeight: 500 }}>{t('queryReport.top10')}</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 38, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={inMinutes}
                    onChange={(e) => setInMinutes(e.target.checked)}
                  />
                  <span style={{ fontSize: 13.5, fontWeight: 500 }}>{t('queryReport.inMinutes')}</span>
                </label>
              </div>
            ) : (
              <div className="grid-3" style={{ marginBottom: 12 }}>
                <div>
                  <label className="form-label">{t('queryReport.company')}</label>
                  <input
                    type="text"
                    className="form-input"
                    value={companyFilter}
                    onChange={(e) => setCompanyFilter(e.target.value)}
                    placeholder={t('queryReport.companyPlaceholder')}
                  />
                </div>
                <div>
                  <label className="form-label">{t('queryReport.fromDate')}</label>
                  <input
                    type="date"
                    className="form-input"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="form-label">{t('queryReport.toDate')}</label>
                  <input
                    type="date"
                    className="form-input"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={execute} disabled={loading}>
                <Play size={15} />
                <span>{t('queryReport.runReport')}</span>
              </button>
              {filteredRows.length > 0 && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={exportCsv}>
                  <Download size={15} />
                  <span>{t('queryReport.exportCsv')}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Summary Cards */}
        {summary.length > 0 && (
          <div className="grid-auto">
            {summary.map((s, i) => (
              <div key={i} className="erp-card">
                <div className="kpi-value" style={{ fontSize: 18 }}>
                  {String(s.value ?? '—')}
                </div>
                <div className="kpi-label">{translateErpLabel(s.label, i18n.language)}</div>
              </div>
            ))}
          </div>
        )}

        {error && <div className="banner banner-danger">{error}</div>}

        {/* Exact Frappe DataTable Card matching Image 1 */}
        <div className="fdt-card">
          <div className="fdt-topbar">
            <h2 className="fdt-title">{translatedReportName}</h2>
            <div className="fdt-actions">
              <button
                type="button"
                className="icon-btn"
                onClick={execute}
                disabled={loading}
                title={t('common.refresh')}
                aria-label={t('common.refresh')}
              >
                <RefreshCw size={15} className={loading ? 'spin' : undefined} />
              </button>
              {filteredRows.length > 0 && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={exportCsv}>
                  <Download size={14} />
                  <span>{t('queryReport.exportCsv')}</span>
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div style={{ padding: 24 }}>
              <AkurenLoader size="md" label={t('queryReport.running', { name: translatedReportName })} />
            </div>
          ) : parsedColumns.length === 0 ? (
            <div className="center-state">{t('queryReport.noColumns')}</div>
          ) : (
            <>
              <div className="fdt-body-pad">
                <div className="fdt-scroll-wrap">
                  <table className="fdt-table">
                    <thead>
                      <tr className="fdt-head-row">
                        <th className="fdt-idx-col" aria-label={t('systemHealth.noCol')} />
                        {parsedColumns.map((c, idx) => (
                          <th
                            key={c.key + idx}
                            style={{
                              textAlign: isNumericFieldtype(c.fieldtype) ? 'right' : 'left',
                            }}
                          >
                            {translateErpLabel(c.label, i18n.language)}
                          </th>
                        ))}
                      </tr>
                      <tr className="fdt-filter-row">
                        <th className="fdt-idx-col">
                          <span className="fdt-filter-pill" aria-hidden="true" />
                        </th>
                        {parsedColumns.map((c, idx) => (
                          <th key={`f-${c.key}-${idx}`}>
                            <input
                              type="text"
                              className={`fdt-filter-input ${idx === 0 ? 'fdt-filter-wide' : ''}`}
                              value={colFilters[c.key] || ''}
                              onChange={(e) =>
                                setColFilters((prev) => ({ ...prev, [c.key]: e.target.value }))
                              }
                              aria-label={`${t('desk.filter')} ${translateErpLabel(c.label, i18n.language)}`}
                            />
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {filteredRows.length === 0 ? (
                        <tr>
                          <td colSpan={parsedColumns.length + 1} className="fdt-empty-cell">
                            {t('queryReport.noMatchingRows')}
                          </td>
                        </tr>
                      ) : (
                        filteredRows.map((r, rIdx) => (
                          <tr key={rIdx}>
                            <td className="fdt-idx-col">{rIdx + 1}</td>
                            {parsedColumns.map((c, cIdx) => {
                              const raw = Array.isArray(r) ? r[cIdx] : r[c.key];
                              const display = formatCellDisplay(raw, c.fieldtype);
                              const isLink = c.fieldtype === 'Link' && c.options && raw;
                              const isNum = isNumericFieldtype(c.fieldtype);
                              return (
                                <td
                                  key={cIdx}
                                  style={{ textAlign: isNum ? 'right' : 'left' }}
                                >
                                  {isLink ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        navigate(
                                          `/doctype/${encodeURIComponent(c.options)}/${encodeURIComponent(raw)}`
                                        )
                                      }
                                      style={{
                                        background: 'none',
                                        border: 'none',
                                        padding: 0,
                                        color: 'var(--akuren-maroon)',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                      }}
                                    >
                                      {display}
                                    </button>
                                  ) : (
                                    display
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))
                      )}
                    </tbody>

                    {totalRow && (
                      <tfoot>
                        <tr>
                          <td className="fdt-idx-col" />
                          {parsedColumns.map((c, cIdx) => (
                            <td
                              key={cIdx}
                              style={{
                                textAlign: isNumericFieldtype(c.fieldtype) ? 'right' : 'left',
                              }}
                            >
                              {String(totalRow[cIdx] ?? '')}
                            </td>
                          ))}
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>

              <div className="fdt-footer-meta">
                <span>{t('queryReport.comparisonHint')}</span>
                <span>
                  {filteredRows.length} {t('queryReport.rows')}
                  {executionTime !== null && executionTime !== undefined
                    ? ` · ${t('queryReport.executionTime')}: ${Number(executionTime).toFixed(6)} ${t('queryReport.sec')}`
                    : ''}
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
