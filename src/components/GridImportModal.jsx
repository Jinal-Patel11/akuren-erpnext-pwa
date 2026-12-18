import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Folder,
  FolderOpen,
  Globe,
  Link2,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  downloadGridTemplate,
  fetchFilesInFolder,
  getGridColumnMap,
  parseGridFile,
  parseGridGoogleSheet,
  searchLibraryFiles,
  validateGridRows,
} from '../api/listTools';
import { searchLinkOptions } from '../api/doctype';
import { translateErpLabel } from '../utils/erpLabels';
import AkurenLoader from './AkurenLoader';

const IGNORED_FIELD_TYPES = new Set([
  'Section Break',
  'Column Break',
  'Tab Break',
  'HTML',
  'Button',
  'Fold',
  'Heading',
]);

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file'));
    reader.readAsDataURL(file);
  });
}

export function AddMultipleRowsModal({
  isOpen,
  title,
  linkField,
  onClose,
  onAddRows,
}) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState([]);
  const [selected, setSelected] = useState(() => new Set());
  const [blankCount, setBlankCount] = useState(5);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSelected(new Set());
    setQuery('');
    setBlankCount(5);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !linkField?.options) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchLinkOptions(linkField.options, query);
        if (active) setOptions(Array.isArray(res) ? res : []);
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
  }, [isOpen, linkField, query]);

  if (!isOpen) return null;

  const toggleOption = (val) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(val)) next.delete(val);
      else next.add(val);
      return next;
    });
  };

  const handleConfirm = () => {
    if (linkField?.options && selected.size > 0) {
      const pickedRows = Array.from(selected).map((val) => {
        const opt = options.find((o) => o.value === val);
        const row = { [linkField.fieldname]: val };
        if (linkField.fieldname === 'item_code' && opt?.description) {
          row.item_name = opt.description;
        }
        return row;
      });
      onAddRows(pickedRows);
    } else {
      const count = Math.max(1, Math.min(50, Number(blankCount) || 1));
      onAddRows(Array.from({ length: count }, () => ({})));
    }
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet grid-import-modal" onClick={(e) => e.stopPropagation()}>
        <div className="section-header" style={{ marginBottom: 12 }}>
          <div>
            <strong>{t('gridImport.addMultipleTitle', { title })}</strong>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: 32, height: 32, padding: 0 }}
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        {linkField?.options ? (
          <>
            <div className="input-with-icon" style={{ marginBottom: 10 }}>
              <input
                type="text"
                className="form-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('desk.searchItemTitle', {
                  name: translateErpLabel(linkField.options, i18n.language),
                })}
                style={{ paddingRight: 36 }}
                autoFocus
              />
              <span className="input-icon-btn">
                <Search size={16} />
              </span>
            </div>

            {loading ? (
              <AkurenLoader size="sm" />
            ) : (
              <div className="grid-multi-list">
                {options.length === 0 ? (
                  <div className="center-state" style={{ padding: 16 }}>
                    {t('common.noRecords')}
                  </div>
                ) : (
                  options.map((opt) => {
                    const checked = selected.has(opt.value);
                    return (
                      <label key={opt.value} className="grid-multi-option">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleOption(opt.value)}
                        />
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{opt.value}</div>
                          {opt.description && (
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              {opt.description}
                            </div>
                          )}
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            )}
          </>
        ) : null}

        <div className="grid-multi-blank-box">
          <label className="form-label" style={{ marginBottom: 4 }}>
            {t('gridImport.orAddBlankRows')}
          </label>
          <input
            type="number"
            min={1}
            max={50}
            className="form-input"
            value={blankCount}
            onChange={(e) => setBlankCount(e.target.value)}
          />
        </div>

        <div className="grid-import-footer">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleConfirm}>
            <Plus size={14} />
            {linkField?.options && selected.size > 0
              ? t('gridImport.addSelected', { count: selected.size })
              : t('gridImport.addRowsCount', { count: Math.max(1, Math.min(50, Number(blankCount) || 1)) })}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function GridImportModal({
  isOpen,
  doctype,
  docname = '',
  tableField,
  childMeta,
  existingRows = [],
  onClose,
  onImportRows,
}) {
  const { t, i18n } = useTranslation();
  const fileInputRef = useRef(null);

  const tableTitle = translateErpLabel(
    tableField?.label || tableField?.fieldname || 'Table',
    i18n.language
  );

  const importableFields = useMemo(() => {
    const raw = (childMeta?.fields || []).filter(
      (f) => f?.fieldname && !IGNORED_FIELD_TYPES.has(f.fieldtype) && !f.hidden
    );
    return raw;
  }, [childMeta]);

  const [view, setView] = useState('source'); // 'source' | 'template' | 'mapping'
  const [importType, setImportType] = useState('Insert New Records');
  const [sourceTab, setSourceTab] = useState('device'); // 'device' | 'library' | 'google_sheet'
  const [selectedFile, setSelectedFile] = useState(null);
  const [googleSheetUrl, setGoogleSheetUrl] = useState('');
  const [dragOver, setDragOver] = useState(false);

  // Template export options
  const [tplFileType, setTplFileType] = useState('CSV');
  const [tplExportScope, setTplExportScope] = useState('blank'); // 'blank' | 'all' | '5_records'
  const [tplSelectedCols, setTplSelectedCols] = useState([]);

  // Library browser state
  const [libraryFolder, setLibraryFolder] = useState('Home');
  const [libraryStack, setLibraryStack] = useState([]);
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryItems, setLibraryItems] = useState([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [selectedLibraryFile, setSelectedLibraryFile] = useState(null);

  // Parsed & mapped data
  const [parsedHeaders, setParsedHeaders] = useState([]);
  const [parsedRows, setParsedRows] = useState([]);
  const [columnMap, setColumnMap] = useState({});
  const [validationResult, setValidationResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setView('source');
    setImportType('Insert New Records');
    setSourceTab('device');
    setSelectedFile(null);
    setSelectedLibraryFile(null);
    setGoogleSheetUrl('');
    setParsedHeaders([]);
    setParsedRows([]);
    setColumnMap({});
    setValidationResult(null);
    setErrorMsg('');
    setTplFileType('CSV');
    setTplExportScope('blank');
    const defaults = importableFields
      .filter((f) => f.in_list_view || f.reqd)
      .map((f) => f.fieldname);
    setTplSelectedCols(
      defaults.length > 0 ? defaults : importableFields.slice(0, 6).map((f) => f.fieldname)
    );
  }, [isOpen, tableField?.fieldname, importableFields]);

  useEffect(() => {
    if (!isOpen || view !== 'source' || sourceTab !== 'library') return;
    let active = true;
    const loadLibrary = async () => {
      setLibraryLoading(true);
      try {
        const items = librarySearch.trim()
          ? await searchLibraryFiles(librarySearch.trim())
          : await fetchFilesInFolder(libraryFolder);
        if (active) setLibraryItems(Array.isArray(items) ? items : []);
      } catch {
        if (active) setLibraryItems([]);
      } finally {
        if (active) setLibraryLoading(false);
      }
    };
    const timer = setTimeout(loadLibrary, librarySearch.trim() ? 220 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, view, sourceTab, libraryFolder, librarySearch]);

  if (!isOpen || !tableField) return null;

  const handleExportTemplate = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const selectedFieldObjs = importableFields.filter((f) => tplSelectedCols.includes(f.fieldname));
      const cols = selectedFieldObjs.length > 0 ? selectedFieldObjs : importableFields.slice(0, 5);
      const includeId = importType === 'Update Existing Records';
      const headers = [
        ...(includeId ? ['ID'] : []),
        ...cols.map((f) => f.label || f.fieldname),
      ];

      let dataRows = [];
      if (tplExportScope === 'all') {
        dataRows = existingRows;
      } else if (tplExportScope === '5_records') {
        dataRows = existingRows.slice(0, 5);
      }

      const matrix = [
        headers,
        ...dataRows.map((row) => [
          ...(includeId ? [row.name || ''] : []),
          ...cols.map((f) => row[f.fieldname] ?? ''),
        ]),
      ];

      await downloadGridTemplate({
        doctype,
        docname,
        title: tableField.label || tableField.fieldname,
        fileType: tplFileType,
        data: matrix,
      });
      setView('source');
    } catch (err) {
      setErrorMsg(err?.message || t('gridImport.templateFailed'));
    } finally {
      setBusy(false);
    }
  };

  const runValidation = async (headers, rows, nextMap) => {
    const res = await validateGridRows({
      doctype,
      docname,
      fieldname: tableField.fieldname,
      headers,
      rows,
      columnMap: nextMap,
      childFields: importableFields,
    });
    setValidationResult(res);
  };

  const handleNextToMapping = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      let parsed = null;
      if (sourceTab === 'google_sheet') {
        if (!googleSheetUrl.trim()) {
          throw new Error(t('gridImport.enterGoogleSheetUrl'));
        }
        parsed = await parseGridGoogleSheet({
          doctype,
          docname,
          url: googleSheetUrl.trim(),
        });
      } else if (sourceTab === 'library') {
        if (!selectedLibraryFile) {
          throw new Error(t('gridImport.selectLibraryFile'));
        }
        parsed = await parseGridFile({
          doctype,
          docname,
          filename: selectedLibraryFile.file_name || selectedLibraryFile.name,
          libraryFileName: selectedLibraryFile.name,
        });
      } else {
        if (!selectedFile) {
          throw new Error(t('gridImport.selectUploadFile'));
        }
        const isTextCsv = /\.csv$/i.test(selectedFile.name || '');
        const rawText = isTextCsv ? await selectedFile.text() : '';
        const dataurl = await readFileAsDataUrl(selectedFile);
        parsed = await parseGridFile({
          doctype,
          docname,
          filename: selectedFile.name,
          dataurl,
          rawText,
        });
      }

      const headers = Array.isArray(parsed?.headers) ? parsed.headers : [];
      const rows = Array.isArray(parsed?.rows) ? parsed.rows : [];
      if (headers.length === 0) {
        throw new Error(t('gridImport.emptyFileError'));
      }

      const mapped = await getGridColumnMap({
        doctype,
        docname,
        fieldname: tableField.fieldname,
        headers,
        childFields: importableFields,
      });

      const initialMap = {};
      headers.forEach((h) => {
        initialMap[h] = mapped?.[h] || '__ignore__';
      });

      setParsedHeaders(headers);
      setParsedRows(rows);
      setColumnMap(initialMap);
      await runValidation(headers, rows, initialMap);
      setView('mapping');
    } catch (err) {
      setErrorMsg(err?.message || t('gridImport.parseFailed'));
    } finally {
      setBusy(false);
    }
  };

  const handleMapChange = async (header, targetField) => {
    const nextMap = { ...columnMap, [header]: targetField };
    setColumnMap(nextMap);
    try {
      await runValidation(parsedHeaders, parsedRows, nextMap);
    } catch {
      // Ignore transient validation error while changing column mapping
    }
  };

  const handleFinalImport = () => {
    const validRows = validationResult?.valid_rows || [];
    if (validRows.length === 0) {
      setErrorMsg(t('gridImport.noValidRows'));
      return;
    }
    onImportRows(validRows, importType);
    onClose();
  };

  const canProceed =
    (sourceTab === 'device' && Boolean(selectedFile)) ||
    (sourceTab === 'library' && Boolean(selectedLibraryFile)) ||
    (sourceTab === 'google_sheet' && Boolean(googleSheetUrl.trim()));

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet grid-import-modal" onClick={(e) => e.stopPropagation()}>
        <div className="section-header" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {view !== 'source' && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ width: 30, height: 30, padding: 0 }}
                onClick={() => setView('source')}
                aria-label="Back"
              >
                <ArrowLeft size={15} />
              </button>
            )}
            <strong>
              {view === 'template'
                ? t('gridImport.templateTitle', { title: tableTitle })
                : view === 'mapping'
                ? t('gridImport.mapColumnsTitle', { title: tableTitle })
                : t('gridImport.uploadTitle', { title: tableTitle })}
            </strong>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: 32, height: 32, padding: 0 }}
            onClick={onClose}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {errorMsg && (
          <div className="grid-import-alert error">
            <AlertCircle size={15} style={{ flexShrink: 0 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {view === 'source' && (
          <div className="stack-sm">
            <div className="grid-import-template-banner">
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{t('gridImport.downloadTemplateLabel')}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {t('gridImport.downloadTemplateHint')}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setErrorMsg('');
                  setView('template');
                }}
              >
                <Download size={14} />
                {t('gridImport.downloadTemplateBtn')}
              </button>
            </div>

            <div className="form-group">
              <label className="form-label">{t('gridImport.importType')}</label>
              <select
                className="form-select"
                value={importType}
                onChange={(e) => setImportType(e.target.value)}
              >
                <option value="Insert New Records">{t('gridImport.insertNew')}</option>
                <option value="Update Existing Records">{t('gridImport.updateExisting')}</option>
              </select>
            </div>

            <div className="grid-import-source-tabs">
              <button
                type="button"
                className={`grid-import-source-tab ${sourceTab === 'device' ? 'active' : ''}`}
                onClick={() => setSourceTab('device')}
              >
                <Upload size={14} /> {t('gridImport.myDevice')}
              </button>
              <button
                type="button"
                className={`grid-import-source-tab ${sourceTab === 'library' ? 'active' : ''}`}
                onClick={() => setSourceTab('library')}
              >
                <Folder size={14} /> {t('gridImport.library')}
              </button>
              <button
                type="button"
                className={`grid-import-source-tab ${sourceTab === 'google_sheet' ? 'active' : ''}`}
                onClick={() => setSourceTab('google_sheet')}
              >
                <Link2 size={14} /> {t('gridImport.googleSheets')}
              </button>
            </div>

            {sourceTab === 'device' && (
              <div
                className={`grid-import-dropzone ${dragOver ? 'dragover' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const file = e.dataTransfer?.files?.[0];
                  if (file) {
                    setSelectedFile(file);
                    setErrorMsg('');
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xls,.xlsx"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setSelectedFile(file);
                      setErrorMsg('');
                    }
                  }}
                />
                <FileSpreadsheet size={28} style={{ color: 'var(--brand-maroon)' }} />
                {selectedFile ? (
                  <>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{selectedFile.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {Math.max(1, Math.round(selectedFile.size / 1024))} KB • {t('gridImport.clickToChange')}
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{t('gridImport.dropFileHere')}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {t('gridImport.supportedFormats')}
                    </div>
                  </>
                )}
              </div>
            )}

            {sourceTab === 'library' && (
              <div className="stack-sm">
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {libraryStack.length > 0 && !librarySearch.trim() && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        const prev = libraryStack[libraryStack.length - 1] || 'Home';
                        setLibraryStack((s) => s.slice(0, -1));
                        setLibraryFolder(prev);
                      }}
                    >
                      <ArrowLeft size={14} />
                    </button>
                  )}
                  <input
                    type="text"
                    className="form-input"
                    value={librarySearch}
                    onChange={(e) => setLibrarySearch(e.target.value)}
                    placeholder={t('gridImport.searchLibrary')}
                  />
                </div>
                {libraryLoading ? (
                  <AkurenLoader size="sm" />
                ) : (
                  <div className="grid-multi-list">
                    {libraryItems.length === 0 ? (
                      <div className="center-state" style={{ padding: 14 }}>
                        {t('common.noRecords')}
                      </div>
                    ) : (
                      libraryItems.map((item) => {
                        const isFolder = Number(item.is_folder) === 1;
                        const isPicked = !isFolder && selectedLibraryFile?.name === item.name;
                        return (
                          <button
                            key={item.name}
                            type="button"
                            className={`grid-library-item ${isPicked ? 'active' : ''}`}
                            onClick={() => {
                              if (isFolder) {
                                setLibraryStack((s) => [...s, libraryFolder]);
                                setLibraryFolder(item.name);
                              } else {
                                setSelectedLibraryFile(item);
                                setErrorMsg('');
                              }
                            }}
                          >
                            {isFolder ? <FolderOpen size={15} /> : <FileSpreadsheet size={15} />}
                            <span style={{ flex: 1, textAlign: 'left' }}>
                              {item.file_name || item.name}
                            </span>
                            {isPicked && <CheckCircle2 size={15} />}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}

            {sourceTab === 'google_sheet' && (
              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Globe size={14} />
                  {t('gridImport.googleSheetUrlLabel')}
                </label>
                <input
                  type="url"
                  className="form-input"
                  value={googleSheetUrl}
                  onChange={(e) => setGoogleSheetUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                />
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  {t('gridImport.googleSheetHint')}
                </div>
              </div>
            )}

            <div className="grid-import-footer">
              <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                {t('common.cancel')}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!canProceed || busy}
                onClick={handleNextToMapping}
              >
                {busy ? t('common.loading') : t('gridImport.next')}
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}

        {view === 'template' && (
          <div className="stack-sm">
            <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">{t('gridImport.fileType')}</label>
                <select
                  className="form-select"
                  value={tplFileType}
                  onChange={(e) => setTplFileType(e.target.value)}
                >
                  <option value="CSV">CSV</option>
                  <option value="Excel">Excel</option>
                </select>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">{t('gridImport.exportType')}</label>
                <select
                  className="form-select"
                  value={tplExportScope}
                  onChange={(e) => setTplExportScope(e.target.value)}
                >
                  <option value="blank">{t('gridImport.blankTemplate')}</option>
                  <option value="5_records">{t('gridImport.fiveRecords')}</option>
                  <option value="all">{t('gridImport.allRecords')}</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
              <label className="form-label" style={{ marginBottom: 0 }}>
                {t('gridImport.selectColumns')}
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setTplSelectedCols(importableFields.map((f) => f.fieldname))}
                >
                  {t('gridImport.selectAll')}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setTplSelectedCols([])}
                >
                  {t('gridImport.unselectAll')}
                </button>
              </div>
            </div>

            <div className="grid-multi-list" style={{ maxHeight: 220 }}>
              {importableFields.map((cf) => {
                const checked = tplSelectedCols.includes(cf.fieldname);
                return (
                  <label key={cf.fieldname} className="grid-multi-option">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setTplSelectedCols((prev) =>
                          prev.includes(cf.fieldname)
                            ? prev.filter((k) => k !== cf.fieldname)
                            : [...prev, cf.fieldname]
                        )
                      }
                    />
                    <span style={{ fontSize: 13 }}>
                      {translateErpLabel(cf.label || cf.fieldname, i18n.language)}
                      {cf.reqd ? <span style={{ color: '#dc2626' }}> *</span> : null}
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="grid-import-footer">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setView('source')}
              >
                {t('common.back')}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={handleExportTemplate}
              >
                <Download size={14} />
                {busy ? t('common.loading') : t('gridImport.export')}
              </button>
            </div>
          </div>
        )}

        {view === 'mapping' && (
          <div className="stack-sm">
            <div className="grid-import-stats">
              <span className="pill-badge" style={{ background: '#ecfdf5', color: '#047857' }}>
                {t('gridImport.validRowsCount', {
                  valid: validationResult?.valid_count ?? 0,
                  total: validationResult?.total_rows ?? parsedRows.length,
                })}
              </span>
              {(validationResult?.error_count || 0) > 0 && (
                <span className="pill-badge" style={{ background: '#fef2f2', color: '#b91c1c' }}>
                  {t('gridImport.errorRowsCount', { count: validationResult.error_count })}
                </span>
              )}
            </div>

            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
              {t('gridImport.columnMappingHeading')}
            </div>
            <div className="grid-map-list">
              {parsedHeaders.map((header) => (
                <div key={header} className="grid-map-row">
                  <span className="grid-map-source" title={header}>
                    {header}
                  </span>
                  <ArrowRight size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  <select
                    className="form-select"
                    value={columnMap[header] || '__ignore__'}
                    onChange={(e) => handleMapChange(header, e.target.value)}
                  >
                    <option value="__ignore__">{t('gridImport.dontImport')}</option>
                    {importType === 'Update Existing Records' && <option value="name">ID</option>}
                    {importableFields.map((cf) => (
                      <option key={cf.fieldname} value={cf.fieldname}>
                        {translateErpLabel(cf.label || cf.fieldname, i18n.language)}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {Array.isArray(validationResult?.errors) && validationResult.errors.length > 0 && (
              <div className="grid-import-errors-box">
                <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 4 }}>
                  {t('gridImport.fixIssues')}
                </div>
                {validationResult.errors.slice(0, 6).map((err, idx) => (
                  <div key={idx} style={{ fontSize: 11 }}>
                    Row {err.row_number}: {err.column ? `${err.column} - ` : ''}
                    {err.error}
                  </div>
                ))}
              </div>
            )}

            {Array.isArray(validationResult?.valid_rows) && validationResult.valid_rows.length > 0 && (
              <div style={{ overflowX: 'auto' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                  {t('gridImport.preview')}
                </div>
                <table className="child-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      {Object.values(columnMap)
                        .filter((v) => v && v !== '__ignore__')
                        .slice(0, 5)
                        .map((fn) => (
                          <th key={fn}>{fn}</th>
                        ))}
                    </tr>
                  </thead>
                  <tbody>
                    {validationResult.valid_rows.slice(0, 5).map((r, i) => (
                      <tr key={i}>
                        <td>{i + 1}</td>
                        {Object.values(columnMap)
                          .filter((v) => v && v !== '__ignore__')
                          .slice(0, 5)
                          .map((fn) => (
                            <td key={fn}>{r[fn] ?? ''}</td>
                          ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="grid-import-footer">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setView('source')}>
                {t('common.back')}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy || (validationResult?.valid_rows || []).length === 0}
                onClick={handleFinalImport}
              >
                <Upload size={14} />
                {t('gridImport.uploadAction')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
