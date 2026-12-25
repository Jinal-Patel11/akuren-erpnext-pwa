import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FileText,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Printer,
  RefreshCw,
  Table2,
} from 'lucide-react';
import { translateErpLabel } from '../utils/erpLabels';

export default function ReportPrintView({
  reportName,
  company,
  filterDefs = [],
  filterValues = {},
  columns = [],
  rows = [],
  totalRow = null,
  formatCellDisplay,
  isNumericFieldtype,
  onRefresh,
  onBackToReport,
  letterHeads = ['Company Letterhead', 'No Letterhead'],
}) {
  const { t, i18n } = useTranslation();
  const [printFormat, setPrintFormat] = useState('None');
  const [letterHead, setLetterHead] = useState(letterHeads[0] || 'Company Letterhead');
  const [orientation, setOrientation] = useState('Landscape');
  const [includeFilters, setIncludeFilters] = useState(true);
  const [pickColumns, setPickColumns] = useState(false);
  const [selectedColKeys, setSelectedColKeys] = useState(() => columns.map((c) => c.key));
  const [fullPage, setFullPage] = useState(false);

  const visibleColumns = useMemo(() => {
    if (!pickColumns) return columns;
    const set = new Set(selectedColKeys);
    return columns.filter((c) => set.has(c.key));
  }, [pickColumns, selectedColKeys, columns]);

  const activeFilterSummary = useMemo(() => {
    return filterDefs
      .map((f) => {
        const val = filterValues[f.fieldname];
        if (f.fieldtype === 'Check') {
          if (!Number(val)) return null;
          return { label: f.label, display: t('common.yes') };
        }
        if (Array.isArray(val)) {
          if (val.length === 0) return null;
          return { label: f.label, display: val.join(', ') };
        }
        if (val === undefined || val === null || String(val).trim() === '') return null;
        return { label: f.label, display: String(val) };
      })
      .filter(Boolean);
  }, [filterDefs, filterValues, t]);

  const translatedTitle = translateErpLabel(reportName, i18n.language);
  const compName = filterValues.company || company?.name || 'AKUREN MHE INDIA LLP';

  return (
    <div className={`rpw-shell ${fullPage ? 'rpw-fullscreen' : ''}`}>
      <div className="rpw-topbar no-print">
        <div className="rpw-breadcrumb">
          <strong>{translatedTitle}</strong>
          <span>/</span>
          <span>{t('common.print')}</span>
        </div>
        <div className="rpw-topbar-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setFullPage((v) => !v)}
          >
            {fullPage ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span>{t('queryReport.fullPage')}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => window.print()}
          >
            <FileText size={14} />
            <span>PDF</span>
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRefresh}>
            <RefreshCw size={14} />
            <span>{t('common.refresh')}</span>
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBackToReport}>
            <Table2 size={14} />
            <span>{t('queryReport.report')}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: 32, padding: 0 }}
            onClick={onBackToReport}
            title={t('common.moreOptions')}
          >
            <MoreHorizontal size={14} />
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
            <Printer size={14} />
            <span>{t('common.print')}</span>
          </button>
        </div>
      </div>

      <div className="rpw-body">
        <aside className="rpw-sidebar no-print">
          <div className="rpw-side-group">
            <div className="rpw-side-heading">{t('queryReport.formatGroup')}</div>
            <label className="form-label" style={{ fontSize: 12 }}>
              {t('queryReport.printFormat')}
            </label>
            <select
              className="form-select"
              value={printFormat}
              onChange={(e) => setPrintFormat(e.target.value)}
            >
              <option value="None">None</option>
              <option value="Standard">Standard</option>
            </select>

            <label className="form-label" style={{ fontSize: 12, marginTop: 10 }}>
              {t('queryReport.letterHead')}
            </label>
            <select
              className="form-select"
              value={letterHead}
              onChange={(e) => setLetterHead(e.target.value)}
            >
              {letterHeads.map((lh) => (
                <option key={lh} value={lh}>
                  {lh}
                </option>
              ))}
            </select>
          </div>

          <div className="rpw-side-group">
            <div className="rpw-side-heading">{t('queryReport.pageGroup')}</div>
            <label className="form-label" style={{ fontSize: 12 }}>
              {t('queryReport.orientation')}
            </label>
            <select
              className="form-select"
              value={orientation}
              onChange={(e) => setOrientation(e.target.value)}
            >
              <option value="Landscape">Landscape</option>
              <option value="Portrait">Portrait</option>
            </select>

            <label className="rpw-check-row" style={{ marginTop: 12 }}>
              <input
                type="checkbox"
                checked={includeFilters}
                onChange={(e) => setIncludeFilters(e.target.checked)}
              />
              <span>{t('queryReport.includeFilters')}</span>
            </label>

            <label className="rpw-check-row">
              <input
                type="checkbox"
                checked={pickColumns}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setPickColumns(checked);
                  if (checked && selectedColKeys.length === 0) {
                    setSelectedColKeys(columns.map((c) => c.key));
                  }
                }}
              />
              <span>{t('queryReport.pickColumns')}</span>
            </label>

            {pickColumns && (
              <div className="rpw-col-picker">
                {columns.map((col) => {
                  const checked = selectedColKeys.includes(col.key);
                  return (
                    <label key={col.key} className="rpw-col-pick-item">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedColKeys((prev) =>
                            prev.includes(col.key)
                              ? prev.filter((k) => k !== col.key)
                              : [...prev, col.key]
                          )
                        }
                      />
                      <span>{translateErpLabel(col.label, i18n.language)}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        <main className="rpw-preview-canvas">
          <div className={`rpw-sheet ${orientation === 'Portrait' ? 'portrait' : 'landscape'}`}>
            {letterHead !== 'No Letterhead' && (
              <div className="rpw-letterhead">
                <div className="rpw-lh-company">{compName}</div>
                <div className="rpw-lh-meta">
                  <div>Website: www.akurenmhe.com</div>
                  <div>Email: info@akurenmhe.com</div>
                </div>
              </div>
            )}

            <h1 className="rpw-report-title">{translatedTitle}</h1>

            {includeFilters && activeFilterSummary.length > 0 && (
              <div className="rpw-filters-summary">
                {activeFilterSummary.map((f) => (
                  <div key={f.label}>
                    <strong>{translateErpLabel(f.label, i18n.language)}:</strong> {f.display}
                  </div>
                ))}
              </div>
            )}

            <div className="rpw-table-wrap">
              <table className="rpw-table">
                <thead>
                  <tr>
                    <th style={{ textAlign: 'center', width: 32 }}>#</th>
                    {visibleColumns.map((col) => (
                      <th
                        key={col.key}
                        style={{ textAlign: isNumericFieldtype(col.fieldtype) ? 'right' : 'left' }}
                      >
                        {translateErpLabel(col.label, i18n.language)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={visibleColumns.length + 1}
                        style={{ textAlign: 'center', padding: 14, color: 'var(--text-muted)' }}
                      >
                        {t('queryReport.nothingToShow')}
                      </td>
                    </tr>
                  ) : (
                    rows.map((r, idx) => (
                      <tr key={idx}>
                        <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                        {visibleColumns.map((c) => {
                          const cIdx = columns.findIndex((col) => col.key === c.key);
                          const raw = Array.isArray(r) ? r[cIdx] : r[c.key];
                          return (
                            <td
                              key={c.key}
                              style={{
                                textAlign: isNumericFieldtype(c.fieldtype) ? 'right' : 'left',
                              }}
                            >
                              {formatCellDisplay(raw, c.fieldtype)}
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
                      <td />
                      {visibleColumns.map((c) => {
                        const origIdx = columns.findIndex((orig) => orig.key === c.key);
                        const val = origIdx >= 0 ? totalRow[origIdx] : '';
                        return (
                          <td
                            key={c.key}
                            style={{
                              textAlign: isNumericFieldtype(c.fieldtype) ? 'right' : 'left',
                            }}
                          >
                            {String(val ?? '')}
                          </td>
                        );
                      })}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          <div className="rpw-page-pill no-print">Page 1 of 1</div>
        </main>
      </div>
    </div>
  );
}
