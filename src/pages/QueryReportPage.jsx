import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  Download,
  ExternalLink,
  MoreHorizontal,
  Play,
  Printer,
  RefreshCw,
  Search,
  Table2,
  X,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import FrappeDatePicker from '../components/FrappeDatePicker';
import LinkFilterPill from '../components/LinkFilterPill';
import LinkPickerModal from '../components/LinkPickerModal';
import MultiSelectFilterPill from '../components/MultiSelectFilterPill';
import ReportChartView from '../components/ReportChartView';
import ReportPrintView from '../components/ReportPrintView';
import { getDoc, listDocs } from '../api/doctype';
import { getReportMeta, runQueryReport } from '../api/reports';
import { fetchPrintMetadata } from '../api/listTools';
import {
  SELLING_REPORT_CONFIGS,
  buildSellingFilterPayload,
  getInitialSellingFilters,
} from '../config/sellingReportConfigs';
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

function getCurrSym(code) {
  const c = String(code || '').trim().toUpperCase();
  if (!c || c === 'INR') return '₹ ';
  if (c === 'USD') return '$ ';
  if (c === 'EUR') return '€ ';
  if (c === 'GBP') return '£ ';
  if (c === 'JPY' || c === 'CNY') return '¥ ';
  return `${c} `;
}

function formatCellDisplay(val, fieldtype, currencyCode = '') {
  if (val === null || val === undefined || val === '') return '';
  if (fieldtype === 'Date') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(val).trim());
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  }
  if (fieldtype === 'Float') {
    const n = Number(val);
    if (!Number.isNaN(n)) return n.toFixed(3);
  }
  if (fieldtype === 'Currency') {
    const n = Number(val);
    if (!Number.isNaN(n)) {
      return `${getCurrSym(currencyCode)}${n.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    }
  }
  if (fieldtype === 'Percent') {
    const n = Number(val);
    if (!Number.isNaN(n)) return `${n}%`;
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

  const sellingCfg = SELLING_REPORT_CONFIGS[reportName] || null;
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
  const [doctypeFilter, setDoctypeFilter] = useState(initialDoctype);
  const [analyticsReportFilter, setAnalyticsReportFilter] = useState('');
  const [top10Only, setTop10Only] = useState(false);
  const [inMinutes, setInMinutes] = useState(false);
  const [sellingFilters, setSellingFilters] = useState(() => {
    const base = getInitialSellingFilters(reportName, company?.name || 'AKUREN MHE INDIA LLP');
    if (!base) return {};
    if (initialUser && Object.prototype.hasOwnProperty.call(base, 'user')) base.user = initialUser;
    if (initialDoctype && Object.prototype.hasOwnProperty.call(base, 'doctype')) base.doctype = initialDoctype;
    return base;
  });
  const [colFilters, setColFilters] = useState({});
  const [extraCols, setExtraCols] = useState([]);

  const [columns, setColumns] = useState([]);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState([]);
  const [chartData, setChartData] = useState(null);
  const [addTotalRow, setAddTotalRow] = useState(false);
  const [executionTime, setExecutionTime] = useState(null);
  const [generatedNote, setGeneratedNote] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Frappe Desk Actions / More menu / Modals / Print View
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [finStmtMenuOpen, setFinStmtMenuOpen] = useState(false);
  const [printMode, setPrintMode] = useState(false);
  const [letterHeads, setLetterHeads] = useState(['Company Letterhead', 'No Letterhead']);
  const [noDataModalOpen, setNoDataModalOpen] = useState(false);
  const [chartModalOpen, setChartModalOpen] = useState(false);
  const [addColModalOpen, setAddColModalOpen] = useState(false);
  const [newColLabel, setNewColLabel] = useState('');
  const [newColType, setNewColType] = useState('Data');
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [dynamicSelectOpts, setDynamicSelectOpts] = useState({});
  const [treeLevelInput, setTreeLevelInput] = useState('4');
  const [collapsedTreeIdxs, setCollapsedTreeIdxs] = useState(() => new Set());
  const [linkModal, setLinkModal] = useState({
    open: false,
    targetDoctype: '',
    label: '',
    onPick: null,
  });

  const actionsRef = useRef(null);
  const moreRef = useRef(null);
  const finStmtRef = useRef(null);

  const noTopFilters =
    !sellingCfg &&
    (NO_FILTER_REPORTS.has(reportName) ||
      Boolean(
        meta &&
          !isUserReport &&
          !isPreparedAnalytics &&
          Array.isArray(meta.filters) &&
          meta.filters.length === 0 &&
          meta.module === 'Core'
      ));

  useEffect(() => {
    setMeta(null);
    setAddTotalRow(false);
    setExecutionTime(null);
    setGeneratedNote(false);
    setColFilters({});
    setExtraCols([]);
    setPrintMode(false);
    setActionsMenuOpen(false);
    setMoreMenuOpen(false);
    setFinStmtMenuOpen(false);
    setFiltersExpanded(false);
    setTreeLevelInput(
      SELLING_REPORT_CONFIGS[reportName]?.defaultLevelInput ||
        String((SELLING_REPORT_CONFIGS[reportName]?.initialDepth ?? 3) + 1)
    );
    setCollapsedTreeIdxs(new Set());
    setInfoMsg('');
    const qUser = searchParams.get('user') || '';
    const qDoctype = searchParams.get('doctype') || '';
    setUserFilter(qUser);
    setDoctypeFilter(qDoctype);
    const nextSelling = getInitialSellingFilters(
      reportName,
      companyNameRef.current || 'AKUREN MHE INDIA LLP'
    );
    if (nextSelling) {
      if (qUser && Object.prototype.hasOwnProperty.call(nextSelling, 'user')) nextSelling.user = qUser;
      if (qDoctype && Object.prototype.hasOwnProperty.call(nextSelling, 'doctype')) nextSelling.doctype = qDoctype;
    }
    setSellingFilters(nextSelling || {});
  }, [reportName, searchParams]);

  useEffect(() => {
    if (company?.name && !companyFilter) setCompanyFilter(company.name);
    if (company?.name && sellingCfg) {
      setSellingFilters((prev) =>
        prev.company ? prev : { ...prev, company: company.name }
      );
    }
  }, [company?.name, companyFilter, sellingCfg]);

  useEffect(() => {
    const closeMenus = (e) => {
      if (actionsRef.current && !actionsRef.current.contains(e.target)) {
        setActionsMenuOpen(false);
      }
      if (moreRef.current && !moreRef.current.contains(e.target)) {
        setMoreMenuOpen(false);
      }
      if (finStmtRef.current && !finStmtRef.current.contains(e.target)) {
        setFinStmtMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', closeMenus);
    document.addEventListener('touchstart', closeMenus);
    return () => {
      document.removeEventListener('mousedown', closeMenus);
      document.removeEventListener('touchstart', closeMenus);
    };
  }, []);

  useEffect(() => {
    if (!sellingCfg?.hasPrint) return;
    fetchPrintMetadata('Sales Invoice')
      .then((res) => {
        if (Array.isArray(res?.letterHeads) && res.letterHeads.length > 0) {
          setLetterHeads(res.letterHeads);
        }
      })
      .catch(() => {});
  }, [sellingCfg?.hasPrint]);

  useEffect(() => {
    const dynFields = (sellingCfg?.filters || []).filter((f) => f.dynamicDoctype);
    if (dynFields.length === 0) return;
    dynFields.forEach((f) => {
      listDocs(f.dynamicDoctype, {
        fields: ['name'],
        filters: f.dynamicDoctype === 'Currency' ? [['enabled', '=', 1]] : [],
        order_by: 'name asc',
        limit_page_length: 100,
      })
        .then((rowsList) => {
          const names = (rowsList || [])
            .map((r) => r.name)
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b));
          if (names.length > 0) {
            setDynamicSelectOpts((prev) => ({
              ...prev,
              [f.fieldname]: ['', ...names],
            }));
          }
        })
        .catch(() => {});
    });
  }, [reportName, sellingCfg]);

  const missingRequiredFilters = useMemo(() => {
    if (!sellingCfg?.filters) return false;
    return sellingCfg.filters.some((f) => {
      if (!f.reqd || f.hidden) return false;
      if (
        f.showWhenValues &&
        !f.showWhenValues.values.includes(String(sellingFilters[f.showWhenValues.fieldname] ?? ''))
      ) {
        return false;
      }
      if (f.hideWhenFieldSet && String(sellingFilters[f.hideWhenFieldSet] ?? '').trim()) {
        return false;
      }
      return !String(sellingFilters[f.fieldname] ?? '').trim();
    });
  }, [sellingCfg, sellingFilters]);

  const execute = useCallback(async () => {
    if (missingRequiredFilters) {
      setColumns([]);
      setRows([]);
      setSummary([]);
      setChartData(null);
      setAddTotalRow(false);
      setExecutionTime(null);
      setGeneratedNote(false);
      setError('');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const rMeta = await getReportMeta(reportName);
      setMeta(rMeta);

      let filters = {};
      if (sellingCfg) {
        filters = buildSellingFilterPayload(
          reportName,
          sellingFilters,
          companyNameRef.current || 'AKUREN MHE INDIA LLP'
        );
      } else if (isUserReport) {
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
      setChartData(data.chart || null);
      setAddTotalRow(Boolean(data.addTotalRow || rMeta?.add_total_row));
      setExecutionTime(data.executionTime ?? null);
      setGeneratedNote(Boolean(sellingCfg));
    } catch (err) {
      setError(err?.message || `Failed to run report: ${reportName}`);
    } finally {
      setLoading(false);
    }
  }, [
    reportName,
    sellingCfg,
    sellingFilters,
    missingRequiredFilters,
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
    const timer = setTimeout(() => {
      execute();
    }, 150);
    return () => clearTimeout(timer);
  }, [execute]);

  const parsedColumns = useMemo(() => {
    const baseCols = columns.map((c, idx) => getColMeta(c, idx));
    return [...baseCols, ...extraCols];
  }, [columns, extraCols]);

  const serverTotalRow = useMemo(() => {
    if (!Array.isArray(rows) || rows.length === 0 || parsedColumns.length === 0) return null;
    const hit = rows.find((r) => {
      if (!r) return false;
      const firstKey = parsedColumns[0]?.key;
      const firstVal = Array.isArray(r) ? r[0] : r[firstKey];
      return String(firstVal || '').trim().toLowerCase() === 'total';
    });
    return hit || null;
  }, [rows, parsedColumns]);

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

  const isTreeReport = Boolean(sellingCfg?.treeReport);

  const displayRows = useMemo(() => {
    if (
      filteredRows.length === 0 &&
      serverTotalRow &&
      Object.values(colFilters).every((v) => !String(v || '').trim())
    ) {
      return [serverTotalRow];
    }
    return filteredRows;
  }, [filteredRows, serverTotalRow, colFilters]);

  const treeParentSet = useMemo(() => {
    const parents = new Set();
    if (!isTreeReport) return parents;
    for (let i = 0; i < displayRows.length - 1; i += 1) {
      const cur = displayRows[i];
      const nxt = displayRows[i + 1];
      if (!cur || !nxt || Array.isArray(cur) || Array.isArray(nxt)) continue;
      const curLabel = String(cur.account_name || cur.account || '').replace(/'/g, '').trim().toLowerCase();
      if (curLabel === 'total' || curLabel === 'opening') continue;
      const curIndent = Number(cur.indent) || 0;
      const nxtIndent = Number(nxt.indent) || 0;
      if (nxtIndent > curIndent) parents.add(i);
    }
    return parents;
  }, [isTreeReport, displayRows]);

  useEffect(() => {
    if (!isTreeReport) {
      setCollapsedTreeIdxs(new Set());
      return;
    }
    const initDepth = sellingCfg?.initialDepth ?? 3;
    const nextCollapsed = new Set();
    treeParentSet.forEach((idx) => {
      const ind = Number(displayRows[idx]?.indent) || 0;
      if (ind >= initDepth) nextCollapsed.add(idx);
    });
    setCollapsedTreeIdxs(nextCollapsed);
  }, [isTreeReport, displayRows, treeParentSet, sellingCfg?.initialDepth]);

  const hasActiveColFilters = useMemo(
    () => Object.values(colFilters).some((v) => String(v || '').trim() !== ''),
    [colFilters]
  );

  const visibleTableEntries = useMemo(() => {
    if (!isTreeReport || hasActiveColFilters) {
      return displayRows.map((row, idx) => ({
        row,
        rawIdx: idx,
        indent: Number(row?.indent) || 0,
        hasChildren: treeParentSet.has(idx),
      }));
    }
    const out = [];
    let hiddenAboveIndent = null;
    for (let i = 0; i < displayRows.length; i += 1) {
      const row = displayRows[i];
      const indent = Number(row?.indent) || 0;
      if (hiddenAboveIndent !== null) {
        if (indent > hiddenAboveIndent) continue;
        hiddenAboveIndent = null;
      }
      const hasChildren = treeParentSet.has(i);
      out.push({ row, rawIdx: i, indent, hasChildren });
      if (hasChildren && collapsedTreeIdxs.has(i)) {
        hiddenAboveIndent = indent;
      }
    }
    return out;
  }, [isTreeReport, hasActiveColFilters, displayRows, treeParentSet, collapsedTreeIdxs]);

  const allTreeCollapsed =
    treeParentSet.size > 0 && collapsedTreeIdxs.size >= treeParentSet.size;

  const toggleTreeRow = (rawIdx) => {
    setCollapsedTreeIdxs((prev) => {
      const next = new Set(prev);
      if (next.has(rawIdx)) next.delete(rawIdx);
      else next.add(rawIdx);
      return next;
    });
  };

  const handleSetTreeLevel = () => {
    const lvl = Math.max(1, parseInt(treeLevelInput, 10) || 1);
    const maxExpandedParentIndent = lvl - 2;
    const next = new Set();
    treeParentSet.forEach((idx) => {
      const ind = Number(displayRows[idx]?.indent) || 0;
      if (ind > maxExpandedParentIndent) next.add(idx);
    });
    setCollapsedTreeIdxs(next);
  };

  const handleToggleCollapseAll = () => {
    if (allTreeCollapsed) {
      setCollapsedTreeIdxs(new Set());
    } else {
      setCollapsedTreeIdxs(new Set(treeParentSet));
    }
  };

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
  }, [addTotalRow, filteredRows, parsedColumns, t]);

  const exportCsv = () => {
    const header = parsedColumns.map((c) => `"${String(c.label).replace(/"/g, '""')}"`).join(',');
    const bodyRows = totalRow ? [...displayRows, totalRow] : displayRows;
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

  const handleSetChartOrCard = (mode) => {
    setActionsMenuOpen(false);
    if (filteredRows.length === 0) {
      setNoDataModalOpen(true);
      return;
    }
    if (mode === 'chart') {
      setChartModalOpen(true);
    } else {
      setInfoMsg(t('queryReport.cardReadyMsg', { name: translatedReportName, count: filteredRows.length }));
    }
  };

  if (printMode) {
    return (
      <AppShell title={translatedReportName} showBack>
        <ReportPrintView
          reportName={reportName}
          company={company}
          filterDefs={sellingCfg?.filters || []}
          filterValues={sellingFilters}
          columns={parsedColumns}
          rows={displayRows}
          totalRow={totalRow}
          formatCellDisplay={formatCellDisplay}
          isNumericFieldtype={isNumericFieldtype}
          onRefresh={execute}
          onBackToReport={() => setPrintMode(false)}
          letterHeads={letterHeads}
        />
      </AppShell>
    );
  }

  return (
    <AppShell title={translatedReportName} showBack>
      <div className="stack-md">
        {infoMsg && <div className="banner banner-success">{infoMsg}</div>}
        {error && <div className="banner banner-danger">{error}</div>}

        {sellingCfg ? (
          <div className="qrp-desk-card">
            {/* Top Report Header + Frappe Toolbar */}
            <div className="qrp-desk-header">
              <h2 className="qrp-desk-title">{translatedReportName}</h2>
              <div className="qrp-toolbar">
                {sellingCfg.shortcutReport && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => navigate(sellingCfg.shortcutReport.route)}
                  >
                    {translateErpLabel(sellingCfg.shortcutReport.label, i18n.language)}
                  </button>
                )}

                {sellingCfg.financialStatementsMenu?.length > 0 && (
                  <div className="dlv-dropdown-wrap" ref={finStmtRef}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setActionsMenuOpen(false);
                        setMoreMenuOpen(false);
                        setFinStmtMenuOpen((v) => !v);
                      }}
                    >
                      <span>{t('queryReport.financialStatements')}</span>
                      <ChevronsUpDown size={13} />
                    </button>
                    {finStmtMenuOpen && (
                      <div className="dlv-popover qrp-menu-popover">
                        {sellingCfg.financialStatementsMenu.map((item) => (
                          <button
                            key={item.route}
                            type="button"
                            className="dlv-menu-row"
                            onClick={() => {
                              setFinStmtMenuOpen(false);
                              navigate(item.route);
                            }}
                          >
                            <span>{translateErpLabel(item.label, i18n.language)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {!sellingCfg.hideActions && (
                  <div className="dlv-dropdown-wrap" ref={actionsRef}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        setActionsMenuOpen((v) => !v);
                      }}
                    >
                      <span>{t('queryReport.actions')}</span>
                      <ChevronsUpDown size={13} />
                    </button>
                    {actionsMenuOpen && (
                      <div className="dlv-popover qrp-menu-popover">
                        <button
                          type="button"
                          className="dlv-menu-row"
                          onClick={() => handleSetChartOrCard('chart')}
                        >
                          <span>{t('queryReport.setChart')}</span>
                        </button>
                        <button
                          type="button"
                          className="dlv-menu-row"
                          onClick={() => handleSetChartOrCard('card')}
                        >
                          <span>{t('queryReport.createCard')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  className="btn btn-secondary btn-sm qrp-icon-btn"
                  onClick={execute}
                  disabled={loading}
                  title={t('common.refresh')}
                  aria-label={t('common.refresh')}
                >
                  <RefreshCw size={15} className={loading ? 'spin' : undefined} />
                </button>

                {sellingCfg.hasPrint && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm qrp-icon-btn"
                    onClick={() => setPrintMode(true)}
                    title={t('common.print')}
                    aria-label={t('common.print')}
                  >
                    <Printer size={15} />
                  </button>
                )}

                <div className="dlv-dropdown-wrap" ref={moreRef}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm qrp-icon-btn"
                    onClick={() => {
                      setActionsMenuOpen(false);
                      setMoreMenuOpen((v) => !v);
                    }}
                    title={t('common.moreOptions')}
                    aria-label={t('common.moreOptions')}
                  >
                    <MoreHorizontal size={15} />
                  </button>
                  {moreMenuOpen && (
                    <div className="dlv-popover qrp-menu-popover">
                      <button
                        type="button"
                        className="dlv-menu-row"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          navigate(`/doctype/Report/${encodeURIComponent(reportName)}`);
                        }}
                      >
                        <span>{t('queryReport.edit')}</span>
                      </button>
                      {sellingCfg.hasPrint ? (
                        <button
                          type="button"
                          className="dlv-menu-row"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            setPrintMode(true);
                          }}
                        >
                          <span>{t('common.print')}</span>
                        </button>
                      ) : (
                        sellingCfg.docsUrl && (
                          <a
                            href={sellingCfg.docsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="dlv-menu-row"
                            onClick={() => setMoreMenuOpen(false)}
                          >
                            <span>{t('quotation.documentationBtn')}</span>
                            <ExternalLink size={12} />
                          </a>
                        )
                      )}
                      <button
                        type="button"
                        className="dlv-menu-row"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          if (displayRows.length === 0) {
                            setNoDataModalOpen(true);
                          } else {
                            exportCsv();
                          }
                        }}
                      >
                        <span>{t('queryReport.export')}</span>
                      </button>
                      <button
                        type="button"
                        className="dlv-menu-row"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          navigate('/doctype/Auto%20Email%20Report/new', {
                            state: { prefill: { report: reportName } },
                          });
                        }}
                      >
                        <span>{t('queryReport.setupAutoEmail')}</span>
                      </button>
                      <button
                        type="button"
                        className="dlv-menu-row"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setAddColModalOpen(true);
                        }}
                      >
                        <span>{t('queryReport.addColumn')}</span>
                      </button>
                      <button
                        type="button"
                        className="dlv-menu-row"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          navigate('/page/permission-manager');
                        }}
                      >
                        <span>{t('queryReport.userPermissions')}</span>
                      </button>
                      <button
                        type="button"
                        className="dlv-menu-row"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setInfoMsg(t('queryReport.savedReportMsg', { name: translatedReportName }));
                        }}
                      >
                        <span>{t('queryReport.save')}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Frappe Report Filters Grid */}
            {(() => {
              const syncFiscalYearIfNeeded = (f, nextFy) => {
                if (!f.syncFiscalYearDates || !nextFy) return;
                getDoc('Fiscal Year', nextFy)
                  .then((fyDoc) => {
                    if (fyDoc?.year_start_date && fyDoc?.year_end_date) {
                      setSellingFilters((prev) => ({
                        ...prev,
                        from_date: fyDoc.year_start_date,
                        to_date: fyDoc.year_end_date,
                      }));
                    }
                  })
                  .catch(() => {});
              };

              const renderSellingFilter = (f) => {
                if (f.hidden) return null;
                if (
                  f.showWhenValues &&
                  !f.showWhenValues.values.includes(
                    String(sellingFilters[f.showWhenValues.fieldname] ?? '')
                  )
                ) {
                  return null;
                }
                if (f.hideWhenFieldSet && String(sellingFilters[f.hideWhenFieldSet] ?? '').trim()) {
                  return null;
                }
                if (f.hideWhenCheckedField && Number(sellingFilters[f.hideWhenCheckedField])) {
                  return null;
                }
                const val = sellingFilters[f.fieldname] ?? '';
                const label = translateErpLabel(f.label, i18n.language);

                if (f.fieldtype === 'Check') {
                  return (
                    <label key={f.fieldname} className="qrp-check-pill">
                      <input
                        type="checkbox"
                        checked={Boolean(Number(val))}
                        onChange={(e) =>
                          setSellingFilters((prev) => ({
                            ...prev,
                            [f.fieldname]: e.target.checked ? 1 : 0,
                          }))
                        }
                      />
                      <span>{label}</span>
                    </label>
                  );
                }

                if (f.fieldtype === 'MultiSelectList') {
                  const targetDt = f.dynamicSourceField
                    ? String(sellingFilters[f.dynamicSourceField] || '').trim()
                    : f.options;
                  const compScope = f.companyFilter
                    ? String(sellingFilters.company || companyNameRef.current || '').trim()
                    : '';
                  return (
                    <div key={f.fieldname} className="qrp-filter-cell">
                      <MultiSelectFilterPill
                        value={Array.isArray(val) ? val : []}
                        targetDoctype={targetDt}
                        company={compScope}
                        placeholder={label}
                        onChange={(nextArr) =>
                          setSellingFilters((prev) => ({ ...prev, [f.fieldname]: nextArr }))
                        }
                      />
                    </div>
                  );
                }

                if (f.fieldtype === 'Select') {
                  const optsList = dynamicSelectOpts[f.fieldname] || f.options || [];
                  return (
                    <div key={f.fieldname} className="qrp-filter-cell">
                      <select
                        className={`qrp-pill-select ${val ? 'has-val bold-val' : ''}`}
                        value={val}
                        onChange={(e) =>
                          setSellingFilters((prev) => ({ ...prev, [f.fieldname]: e.target.value }))
                        }
                        aria-label={label}
                      >
                        {optsList.map((opt) => {
                          const optVal = typeof opt === 'object' && opt !== null ? opt.value : opt;
                          const optLabel = typeof opt === 'object' && opt !== null ? opt.label : opt;
                          return (
                            <option key={optVal || '__empty'} value={optVal}>
                              {optLabel ? translateErpLabel(optLabel, i18n.language) : label}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  );
                }

                if (f.fieldtype === 'Date') {
                  return (
                    <div key={f.fieldname} className="qrp-filter-cell">
                      <FrappeDatePicker
                        className={`qrp-pill-input ${val ? 'bold-val' : ''} ${f.reqd && !String(val).trim() ? 'qrp-reqd-empty' : ''}`}
                        placeholder={label}
                        value={val}
                        onChange={(nextIso) =>
                          setSellingFilters((prev) => ({ ...prev, [f.fieldname]: nextIso }))
                        }
                      />
                    </div>
                  );
                }

                if (f.fieldtype === 'Link' || f.fieldtype === 'Dynamic Link') {
                  const targetDt =
                    f.fieldtype === 'Dynamic Link'
                      ? String(sellingFilters[f.dynamicSourceField] || '').trim()
                      : f.options;
                  const emptyReset =
                    f.clearEmptyValue !== undefined ? f.clearEmptyValue : [];
                  return (
                    <div key={f.fieldname} className="qrp-filter-cell">
                      <LinkFilterPill
                        value={val}
                        targetDoctype={targetDt}
                        linkFilters={f.linkFilters}
                        filterHint={f.filterHintKey ? t(f.filterHintKey) : ''}
                        placeholder={label}
                        reqd={Boolean(f.reqd)}
                        onChange={(nextVal) => {
                          setSellingFilters((prev) => ({
                            ...prev,
                            [f.fieldname]: nextVal,
                            ...(f.clearsField ? { [f.clearsField]: emptyReset } : {}),
                          }));
                          syncFiscalYearIfNeeded(f, nextVal);
                        }}
                        onOpenAdvanced={() => {
                          if (!targetDt) return;
                          setLinkModal({
                            open: true,
                            targetDoctype: targetDt,
                            label,
                            onPick: (picked) => {
                              setSellingFilters((prev) => ({
                                ...prev,
                                [f.fieldname]: picked,
                                ...(f.clearsField ? { [f.clearsField]: emptyReset } : {}),
                              }));
                              syncFiscalYearIfNeeded(f, picked);
                            },
                          });
                        }}
                      />
                    </div>
                  );
                }

                return (
                  <div key={f.fieldname} className="qrp-filter-cell">
                    <input
                      type="text"
                      className={`qrp-pill-input ${val ? 'bold-val' : ''}`}
                      placeholder={f.placeholder || label}
                      value={val}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setSellingFilters((prev) => ({
                          ...prev,
                          [f.fieldname]: nextVal,
                          ...(f.setCategorizeOnInput && nextVal.trim()
                            ? { categorize_by: f.setCategorizeOnInput }
                            : {}),
                        }));
                      }}
                    />
                  </div>
                );
              };

              if (sellingCfg.collapsibleFilters) {
                const visibleFilters = sellingCfg.filters.filter((f) => !f.hidden);
                const nonChecks = visibleFilters.filter((f) => f.fieldtype !== 'Check');
                const checkList = visibleFilters.filter((f) => f.fieldtype === 'Check');
                const splitCount = sellingCfg.primaryFilterCount || 6;
                const primaryRow = nonChecks.slice(0, splitCount);
                const secondaryRow = nonChecks.slice(splitCount);
                return (
                  <div className="qrp-collapsible-wrap">
                    <div className="qrp-primary-row">
                      <div className="qrp-primary-grid">
                        {primaryRow.map((f) => renderSellingFilter(f))}
                      </div>
                      <button
                        type="button"
                        className="qrp-expand-btn"
                        onClick={() => setFiltersExpanded((v) => !v)}
                        title={
                          filtersExpanded
                            ? t('queryReport.fewerFilters')
                            : t('queryReport.moreFilters')
                        }
                        aria-label={
                          filtersExpanded
                            ? t('queryReport.fewerFilters')
                            : t('queryReport.moreFilters')
                        }
                        aria-expanded={filtersExpanded}
                      >
                        {filtersExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </button>
                    </div>
                    {filtersExpanded && secondaryRow.length > 0 && (
                      <div className="qrp-filters-grid qrp-secondary-row">
                        {secondaryRow.map((f) => renderSellingFilter(f))}
                      </div>
                    )}
                    {filtersExpanded && checkList.length > 0 && (
                      <div className="qrp-checks-grid">
                        {checkList.map((f) => renderSellingFilter(f))}
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <div className="qrp-filters-grid">
                  {sellingCfg.filters.filter((f) => !f.hidden).map((f) => renderSellingFilter(f))}
                </div>
              );
            })()}

            {/* Subtle Generated Notice */}
            {generatedNote && !loading && (
              <div className="qrp-generated-line">
                <span className="qrp-dot" />
                <span>{t('queryReport.generatedJustNow')}</span>
              </div>
            )}

            {/* Report Summary Cards if present */}
            {summary.length > 0 && (
              sellingCfg.showSummaryBar ? (
                <div className="qrp-summary-bar">
                  {summary.map((s, i) => {
                    const ind = String(s.indicator || '').trim().toLowerCase();
                    const activeCurr = s.currency || sellingFilters.presentation_currency || 'INR';
                    const formattedVal =
                      s.datatype && s.value !== undefined && s.value !== null
                        ? formatCellDisplay(s.value, s.datatype, activeCurr)
                        : typeof s.value === 'number'
                        ? formatCellDisplay(s.value, 'Currency', activeCurr)
                        : String(s.value ?? '—');
                    return (
                      <div key={i} className="qrp-summary-item">
                        <div className="qrp-summary-lbl">
                          {translateErpLabel(s.label, i18n.language)}
                        </div>
                        <div className={`qrp-summary-val ${ind ? `ind-${ind}` : ''}`}>
                          {formattedVal}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid-auto" style={{ marginTop: 10, marginBottom: 6 }}>
                  {summary.map((s, i) => (
                    <div key={i} className="erp-card">
                      <div className="kpi-value" style={{ fontSize: 18 }}>
                        {String(s.value ?? '—')}
                      </div>
                      <div className="kpi-label">{translateErpLabel(s.label, i18n.language)}</div>
                    </div>
                  ))}
                </div>
              )
            )}

            {/* Inline Frappe Report Bar Chart */}
            {sellingCfg.showInlineChart && !loading && !missingRequiredFilters && chartData && (
              <ReportChartView
                chartData={chartData}
                currency={sellingFilters.presentation_currency || 'INR'}
              />
            )}

            {/* Table or Empty "Please set filters" / "Nothing to show" */}
            {loading ? (
              <div style={{ padding: 28 }}>
                <AkurenLoader size="md" label={t('queryReport.running', { name: translatedReportName })} />
              </div>
            ) : missingRequiredFilters ? (
              <div className="qrp-please-set-filters">{t('queryReport.pleaseSetFilters')}</div>
            ) : displayRows.length === 0 ? (
              <div className="qrp-empty-box">
                <div className="qrp-empty-icon">
                  <Table2 size={22} />
                </div>
                <div className="qrp-empty-text">{t('queryReport.nothingToShow')}</div>
              </div>
            ) : (
              <div className="fdt-body-pad" style={{ paddingLeft: 0, paddingRight: 0 }}>
                <div className="fdt-scroll-wrap" style={{ width: '100%' }}>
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
                      {visibleTableEntries.map(({ row: r, rawIdx, indent, hasChildren }, rIdx) => {
                        const isCollapsed = collapsedTreeIdxs.has(rawIdx);
                        const activeCurr = sellingFilters.presentation_currency || 'INR';
                        return (
                        <tr key={rawIdx}>
                          <td className="fdt-idx-col">{rIdx + 1}</td>
                          {parsedColumns.map((c, cIdx) => {
                            const raw = Array.isArray(r) ? r[cIdx] : r[c.key];
                            const cleanRaw =
                              typeof raw === 'string' && isTreeReport
                                ? raw.replace(/^['"]|['"]$/g, '')
                                : raw;
                            const display = formatCellDisplay(
                              cleanRaw,
                              c.fieldtype,
                              c.options || activeCurr
                            );
                            let linkTargetDt = '';
                            if (!isTreeReport) {
                              if (c.fieldtype === 'Link' && c.options && cleanRaw) {
                                linkTargetDt = c.options;
                              } else if (c.fieldtype === 'Dynamic Link' && c.options && cleanRaw) {
                                if (Array.isArray(r)) {
                                  const optIdx = parsedColumns.findIndex((pc) => pc.key === c.options);
                                  linkTargetDt = optIdx >= 0 ? String(r[optIdx] || '').trim() : '';
                                } else {
                                  linkTargetDt = String(r[c.options] || '').trim();
                                }
                              }
                            }
                            const isNum = isNumericFieldtype(c.fieldtype);
                            const normalizedText = String(cleanRaw || '').trim().toLowerCase();
                            const isTotalRowLine =
                              normalizedText === 'total' ||
                              normalizedText.startsWith('closing (') ||
                              normalizedText === 'opening';
                            const isTreeParentBold = isTreeReport && (hasChildren || normalizedText === 'total');

                            if (isTreeReport && cIdx === 0) {
                              return (
                                <td
                                  key={cIdx}
                                  style={{
                                    textAlign: 'left',
                                    fontWeight: isTreeParentBold ? 600 : 400,
                                  }}
                                >
                                  <div
                                    className="qrp-tree-cell"
                                    style={{ paddingLeft: indent * 18 }}
                                  >
                                    {hasChildren ? (
                                      <button
                                        type="button"
                                        className="qrp-tree-toggle"
                                        onClick={() => toggleTreeRow(rawIdx)}
                                        aria-label={
                                          isCollapsed
                                            ? t('queryReport.expandAll')
                                            : t('queryReport.collapseAll')
                                        }
                                      >
                                        {isCollapsed ? (
                                          <ChevronRight size={13} />
                                        ) : (
                                          <ChevronDown size={13} />
                                        )}
                                      </button>
                                    ) : (
                                      indent > 0 && <span className="qrp-tree-leaf-spacer" />
                                    )}
                                    <span>{display}</span>
                                  </div>
                                </td>
                              );
                            }

                            return (
                              <td
                                key={cIdx}
                                style={{
                                  textAlign: isNum ? 'right' : 'left',
                                  fontWeight: isTreeParentBold || isTotalRowLine ? 600 : undefined,
                                }}
                              >
                                {linkTargetDt ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      navigate(
                                        `/doctype/${encodeURIComponent(linkTargetDt)}/${encodeURIComponent(cleanRaw)}`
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
                        );
                      })}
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
            )}

            {isTreeReport && !loading && !missingRequiredFilters && displayRows.length > 0 && (
              <div className="qrp-tree-controls">
                <input
                  type="number"
                  min={1}
                  max={10}
                  className="qrp-pill-input qrp-tree-level-input"
                  value={treeLevelInput}
                  onChange={(e) => setTreeLevelInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSetTreeLevel();
                  }}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm qrp-tree-btn"
                  onClick={handleSetTreeLevel}
                >
                  {t('queryReport.setLevel')}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm qrp-tree-btn"
                  onClick={handleToggleCollapseAll}
                >
                  {allTreeCollapsed ? t('queryReport.expandAll') : t('queryReport.collapseAll')}
                </button>
              </div>
            )}

            <div className="fdt-footer-meta">
              <span>{t('queryReport.comparisonHint')}</span>
              <span>
                {executionTime !== null && executionTime !== undefined
                  ? `${t('queryReport.executionTime')}: ${Number(executionTime).toFixed(5)} ${t('queryReport.sec')}`
                  : `${filteredRows.length} ${t('queryReport.rows')}`}
              </span>
            </div>
          </div>
        ) : (
          <>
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
          </>
        )}
      </div>

      {/* Image 5: No data to perform this action Modal */}
      {noDataModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setNoDataModalOpen(false)}
        >
          <div className="modal-sheet qrp-nodata-modal" onClick={(e) => e.stopPropagation()}>
            <div className="section-header" style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="qrp-nodata-dot" />
                <strong>{t('queryReport.noDataActionTitle')}</strong>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ width: 28, height: 28, padding: 0 }}
                onClick={() => setNoDataModalOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', paddingBottom: 6 }}>
              {t('queryReport.noDataActionSub')}
            </div>
          </div>
        </div>
      )}

      {/* Set Chart Preview Modal when rows exist */}
      {chartModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setChartModalOpen(false)}
        >
          <div className="modal-sheet grid-import-modal" onClick={(e) => e.stopPropagation()}>
            <div className="section-header" style={{ marginBottom: 10 }}>
              <strong>
                {t('queryReport.setChart')} — {translatedReportName}
              </strong>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ width: 28, height: 28, padding: 0 }}
                onClick={() => setChartModalOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="stack-sm">
              {(chartData?.data?.labels || []).length > 0 ? (
                <div style={{ fontSize: 13 }}>
                  {(chartData.data.labels || []).slice(0, 10).map((lbl, idx) => (
                    <div key={idx} className="row-between" style={{ padding: '4px 0' }}>
                      <span>{lbl}</span>
                      <strong>{chartData.data.datasets?.[0]?.values?.[idx] ?? '—'}</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  {t('queryReport.chartReadyRows', { count: filteredRows.length })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Column Modal */}
      {addColModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setAddColModalOpen(false)}
        >
          <div className="modal-sheet grid-import-modal" onClick={(e) => e.stopPropagation()}>
            <div className="section-header" style={{ marginBottom: 10 }}>
              <strong>{t('queryReport.addColumnTitle')}</strong>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ width: 28, height: 28, padding: 0 }}
                onClick={() => setAddColModalOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="stack-sm">
              <div className="form-group">
                <label className="form-label">{t('queryReport.columnLabel')}</label>
                <input
                  type="text"
                  className="form-input"
                  value={newColLabel}
                  onChange={(e) => setNewColLabel(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">{t('queryReport.columnType')}</label>
                <select
                  className="form-select"
                  value={newColType}
                  onChange={(e) => setNewColType(e.target.value)}
                >
                  <option value="Data">Data</option>
                  <option value="Currency">Currency</option>
                  <option value="Float">Float</option>
                  <option value="Int">Int</option>
                </select>
              </div>
              <div className="grid-import-footer">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setAddColModalOpen(false)}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!newColLabel.trim()}
                  onClick={() => {
                    const clean = newColLabel.trim();
                    setExtraCols((prev) => [
                      ...prev,
                      {
                        key: clean.toLowerCase().replace(/\s+/g, '_'),
                        label: clean,
                        fieldtype: newColType,
                        options: null,
                      },
                    ]);
                    setNewColLabel('');
                    setAddColModalOpen(false);
                  }}
                >
                  {t('common.add')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <LinkPickerModal
        isOpen={linkModal.open}
        targetDoctype={linkModal.targetDoctype}
        label={linkModal.label}
        onClose={() => setLinkModal((prev) => ({ ...prev, open: false }))}
        onSelect={(val) => {
          linkModal.onPick?.(val);
          setLinkModal((prev) => ({ ...prev, open: false }));
        }}
      />
    </AppShell>
  );
}
