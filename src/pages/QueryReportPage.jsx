import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Download, Play, Search } from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import { getReportMeta, runQueryReport } from '../api/reports';
import { useAuth } from '../hooks/useAuth';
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

export default function QueryReportPage() {
  const { reportName: rawName } = useParams();
  const reportName = decodeURIComponent(rawName || '');
  const { company } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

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
  const [tableSearch, setTableSearch] = useState('');

  const [columns, setColumns] = useState([]);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState([]);
  const [addTotalRow, setAddTotalRow] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const noDateCompanyFilters =
    NO_FILTER_REPORTS.has(reportName) ||
    Boolean(meta && !isUserReport && !isPreparedAnalytics && Array.isArray(meta.filters) && meta.filters.length === 0 && meta.module === 'Core');

  useEffect(() => {
    setMeta(null);
    setAddTotalRow(false);
    setUserFilter(searchParams.get('user') || '');
    setDoctypeFilter(
      searchParams.get('doctype') || (reportName === 'Permitted Documents For User' ? 'Item' : '')
    );
    setTableSearch('');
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

  const filteredRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    const valid = rows.filter((r) => r && (typeof r === 'object' || Array.isArray(r)));
    if (!q) return valid;
    return valid.filter((r) =>
      parsedColumns.some((col, idx) => {
        const val = Array.isArray(r) ? r[idx] : r[col.key];
        return val !== null && val !== undefined && String(val).toLowerCase().includes(q);
      })
    );
  }, [rows, tableSearch, parsedColumns]);

  const totalRow = useMemo(() => {
    if (!addTotalRow || filteredRows.length === 0 || parsedColumns.length === 0) return null;
    const last = filteredRows[filteredRows.length - 1];
    const firstKey = parsedColumns[0]?.key;
    const firstVal = Array.isArray(last) ? last[0] : last?.[firstKey];
    if (String(firstVal || '').trim().toLowerCase() === 'total') return null;

    const totals = parsedColumns.map((col, cIdx) => {
      if (cIdx === 0) return 'Total';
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
      return col.fieldtype === 'Int' ? Math.round(sum) : sum.toFixed(3);
    });
    return totals;
  }, [addTotalRow, filteredRows, parsedColumns]);

  const exportCsv = () => {
    const header = parsedColumns.map((c) => `"${String(c.label).replace(/"/g, '""')}"`).join(',');
    const bodyRows = totalRow ? [...filteredRows, totalRow] : filteredRows;
    const body = bodyRows
      .map((r) =>
        parsedColumns
          .map((c, idx) => {
            const val = Array.isArray(r) ? r[idx] : r[c.key];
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
      title={reportName}
      subtitle={meta?.module || meta?.ref_doctype || 'Query Report'}
      showBack
    >
      <div className="stack-md">
        {/* Filters */}
        <div className="erp-card erp-card-amber">
          {isUserReport ? (
            <div className="grid-2" style={{ marginBottom: 12 }}>
              <div>
                <label className="form-label">User</label>
                <input
                  type="text"
                  className="form-input"
                  value={userFilter}
                  onChange={(e) => setUserFilter(e.target.value)}
                  placeholder="User email or Administrator"
                />
              </div>
              {reportName === 'Permitted Documents For User' && (
                <div>
                  <label className="form-label">DocType</label>
                  <input
                    type="text"
                    className="form-input"
                    value={doctypeFilter}
                    onChange={(e) => setDoctypeFilter(e.target.value)}
                    placeholder="Item, Warehouse, Company..."
                  />
                </div>
              )}
            </div>
          ) : isPreparedAnalytics ? (
            <div className="grid-3" style={{ marginBottom: 12, alignItems: 'end' }}>
              <div>
                <label className="form-label">Report</label>
                <input
                  type="text"
                  className="form-input"
                  value={analyticsReportFilter}
                  onChange={(e) => setAnalyticsReportFilter(e.target.value)}
                  placeholder="Filter by report name..."
                />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 38, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={top10Only}
                  onChange={(e) => setTop10Only(e.target.checked)}
                />
                <span style={{ fontSize: 13.5, fontWeight: 500 }}>Top 10</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 38, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={inMinutes}
                  onChange={(e) => setInMinutes(e.target.checked)}
                />
                <span style={{ fontSize: 13.5, fontWeight: 500 }}>In Minutes</span>
              </label>
            </div>
          ) : noDateCompanyFilters ? null : (
            <div className="grid-3" style={{ marginBottom: 12 }}>
              <div>
                <label className="form-label">Company</label>
                <input
                  type="text"
                  className="form-input"
                  value={companyFilter}
                  onChange={(e) => setCompanyFilter(e.target.value)}
                  placeholder="Company"
                />
              </div>
              <div>
                <label className="form-label">From Date</label>
                <input
                  type="date"
                  className="form-input"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label">To Date</label>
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
            <div className="input-with-icon" style={{ flex: '1 1 200px' }}>
              <input
                type="text"
                className="form-input"
                placeholder={`Filter ${reportName}...`}
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                style={{ paddingRight: 36, minHeight: 36 }}
              />
              <span className="input-icon-btn">
                <Search size={15} />
              </span>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={execute} disabled={loading}>
              <Play size={15} />
              <span>Run Report</span>
            </button>
            {filteredRows.length > 0 && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={exportCsv}>
                <Download size={15} />
                <span>Export CSV</span>
              </button>
            )}
            {!loading && (
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {filteredRows.length} rows
              </span>
            )}
          </div>
        </div>

        {/* Summary Cards */}
        {summary.length > 0 && (
          <div className="grid-auto">
            {summary.map((s, i) => (
              <div key={i} className="erp-card">
                <div className="kpi-value" style={{ fontSize: 18 }}>
                  {String(s.value ?? '—')}
                </div>
                <div className="kpi-label">{s.label}</div>
              </div>
            ))}
          </div>
        )}

        {error && <div className="banner banner-danger">{error}</div>}

        {loading ? (
          <AkurenLoader size="md" label={`Running ${reportName}...`} />
        ) : filteredRows.length === 0 ? (
          <div className="erp-card center-state">No data returned for selected filters.</div>
        ) : (
          <div className="erp-card frappe-table-scroll" style={{ padding: 0 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--bg-subtle)', borderBottom: '1px solid var(--border-color)' }}>
                  <th style={{ textAlign: 'center', padding: '10px 8px', width: 44, fontWeight: 700, color: 'var(--text-muted)' }}>
                    #
                  </th>
                  {parsedColumns.map((c, idx) => (
                    <th
                      key={idx}
                      style={{
                        textAlign: isNumericFieldtype(c.fieldtype) ? 'right' : 'left',
                        padding: '10px 12px',
                        whiteSpace: 'nowrap',
                        fontWeight: 700,
                      }}
                    >
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((r, rIdx) => {
                  const isRowTotal =
                    parsedColumns[0] &&
                    String(
                      (Array.isArray(r) ? r[0] : r[parsedColumns[0].key]) || ''
                    )
                      .trim()
                      .toLowerCase() === 'total';
                  return (
                    <tr
                      key={rIdx}
                      style={{
                        borderBottom: '1px solid var(--border-color)',
                        background: isRowTotal ? 'var(--bg-subtle)' : undefined,
                        fontWeight: isRowTotal ? 700 : undefined,
                      }}
                    >
                      <td style={{ textAlign: 'center', padding: '9px 8px', color: 'var(--text-muted)', fontSize: 12 }}>
                        {isRowTotal ? '' : rIdx + 1}
                      </td>
                      {parsedColumns.map((c, cIdx) => {
                        const val = Array.isArray(r) ? r[cIdx] : r[c.key];
                        const isLink = c.fieldtype === 'Link' && c.options && val && !isRowTotal;
                        const isNum = isNumericFieldtype(c.fieldtype);
                        return (
                          <td
                            key={cIdx}
                            style={{
                              padding: '9px 12px',
                              whiteSpace: 'nowrap',
                              textAlign: isNum ? 'right' : 'left',
                            }}
                          >
                            {isLink ? (
                              <button
                                type="button"
                                onClick={() =>
                                  navigate(
                                    `/doctype/${encodeURIComponent(c.options)}/${encodeURIComponent(val)}`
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
                                {String(val)}
                              </button>
                            ) : (
                              String(val ?? '')
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
                {totalRow && (
                  <tr style={{ background: 'var(--bg-subtle)', borderTop: '2px solid var(--border-color)', fontWeight: 700 }}>
                    <td style={{ padding: '10px 8px' }} />
                    {parsedColumns.map((c, cIdx) => (
                      <td
                        key={cIdx}
                        style={{
                          padding: '10px 12px',
                          whiteSpace: 'nowrap',
                          textAlign: isNumericFieldtype(c.fieldtype) ? 'right' : 'left',
                        }}
                      >
                        {String(totalRow[cIdx] ?? '')}
                      </td>
                    ))}
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
