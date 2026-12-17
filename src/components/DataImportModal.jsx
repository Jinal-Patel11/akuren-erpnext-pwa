import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Link2,
  Maximize2,
  Minimize2,
  Upload,
  X,
} from 'lucide-react';
import {
  createAndPreviewImport,
  downloadImportTemplate,
  fetchDataImportLogs,
  startDataImport,
} from '../api/listTools';
import FrappeFileUploaderModal from './FrappeFileUploaderModal';
import { translateErpLabel } from '../utils/erpLabels';

const STEPS = ['config', 'preview', 'fix', 'import'];

export default function DataImportModal({ doctype, onClose, onImported }) {
  const { t, i18n } = useTranslation();
  const dtLabel = translateErpLabel(doctype, i18n.language);

  const [expanded, setExpanded] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [dontSendEmails, setDontSendEmails] = useState(true);
  const [importType, setImportType] = useState('Insert New Records');
  const [uploadTab, setUploadTab] = useState('file'); // 'file' | 'gsheet'
  const [selectedUploadMeta, setSelectedUploadMeta] = useState(null);
  const [uploaderOpen, setUploaderOpen] = useState(false);
  const [droppedInitialFile, setDroppedInitialFile] = useState(null);
  const [googleSheetUrl, setGoogleSheetUrl] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  const [dataImportDoc, setDataImportDoc] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [importStatus, setImportStatus] = useState(null);
  const [importLogs, setImportLogs] = useState([]);

  async function handleDownloadTemplate(fileType = 'CSV') {
    setDownloading(true);
    setError('');
    try {
      await downloadImportTemplate(doctype, { exportRecords: 'blank_template', fileType });
    } catch (err) {
      setError(err.message || t('listTools.templateDownloadFailed'));
    } finally {
      setDownloading(false);
    }
  }

  async function handleNextFromConfig() {
    if (uploadTab === 'file' && !selectedUploadMeta) {
      setError(t('listTools.selectImportFile'));
      return;
    }
    if (uploadTab === 'gsheet' && !googleSheetUrl.trim()) {
      setError(t('listTools.enterGoogleSheetUrl'));
      return;
    }

    setBusy(true);
    setError('');
    try {
      const { dataImport, preview } = await createAndPreviewImport({
        doctype,
        importType,
        muteEmails: dontSendEmails,
        file: uploadTab === 'file' ? selectedUploadMeta?.file || null : null,
        fileUrl: uploadTab === 'file' ? selectedUploadMeta?.fileUrl || '' : '',
        isPrivate: selectedUploadMeta?.isPrivate ?? true,
        googleSheetsUrl: uploadTab === 'gsheet' ? googleSheetUrl.trim() : '',
      });
      setDataImportDoc(dataImport);
      setPreviewData(preview);
      setStepIndex(1);
    } catch (err) {
      setError(err.message || t('listTools.importPreviewFailed'));
    } finally {
      setBusy(false);
    }
  }

  async function handleStartImport() {
    if (!dataImportDoc?.name) return;
    setBusy(true);
    setError('');
    try {
      await startDataImport(dataImportDoc.name);
      setStepIndex(3);
      for (let attempt = 0; attempt < 8; attempt += 1) {
        await new Promise((r) => setTimeout(r, 900));
        const { doc, logs } = await fetchDataImportLogs(dataImportDoc.name);
        setImportStatus(doc?.status || 'Pending');
        setImportLogs(logs || []);
        if (['Success', 'Partial Success', 'Error', 'Timed Out'].includes(doc?.status)) {
          break;
        }
      }
      onImported?.();
    } catch (err) {
      setError(err.message || t('listTools.importStartFailed'));
    } finally {
      setBusy(false);
    }
  }

  const columns = Array.isArray(previewData?.columns) ? previewData.columns : [];
  const rows = Array.isArray(previewData?.data) ? previewData.data.slice(0, 15) : [];
  const warnings = Array.isArray(previewData?.warnings) ? previewData.warnings : [];

  return (
    <div className="modal-backdrop" onClick={() => !busy && onClose?.()}>
      <div
        className={`diw-modal ${expanded ? 'diw-modal-expanded' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="diw-header">
          <h3>{t('listTools.importTitle', { doctype: dtLabel })}</h3>
          <div className="diw-header-actions">
            <button
              type="button"
              className="diw-icon-btn"
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? t('common.close') : 'Expand'}
            >
              {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
            <button
              type="button"
              className="diw-icon-btn"
              onClick={() => !busy && onClose?.()}
              aria-label={t('common.close')}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="diw-stepper">
          {[
            t('listTools.stepConfig'),
            t('listTools.stepPreview'),
            t('listTools.stepFixIssues'),
            t('listTools.stepImport'),
          ].map((label, idx) => {
            const state = idx < stepIndex ? 'done' : idx === stepIndex ? 'active' : 'upcoming';
            return (
              <React.Fragment key={label}>
                <button
                  type="button"
                  className={`diw-step ${state}`}
                  disabled={idx > stepIndex || busy}
                  onClick={() => idx < stepIndex && setStepIndex(idx)}
                >
                  <span className="diw-step-dot">
                    {state === 'done' ? <CheckCircle2 size={13} /> : <span className="diw-dot-ring" />}
                  </span>
                  <span>{label}</span>
                </button>
                {idx < STEPS.length - 1 && <span className="diw-step-line" />}
              </React.Fragment>
            );
          })}
        </div>

        <div className="diw-body">
          <div className="diw-panel">
            {stepIndex === 0 && (
              <>
                <div className="diw-section-title">{t('listTools.importSettings')}</div>
                <div className="diw-settings-grid">
                  <div>
                    <label className="diw-label">
                      {t('listTools.documentType')} <span className="diw-req">*</span>
                    </label>
                    <input className="diw-input diw-input-readonly" value={dtLabel} readOnly />
                  </div>
                  <div className="diw-checkbox-wrap">
                    <label className="diw-checkbox-label">
                      <input
                        type="checkbox"
                        checked={dontSendEmails}
                        onChange={(e) => setDontSendEmails(e.target.checked)}
                      />
                      <span>{t('listTools.dontSendEmails')}</span>
                    </label>
                  </div>
                  <div>
                    <label className="diw-label">
                      {t('listTools.importType')} <span className="diw-req">*</span>
                    </label>
                    <select
                      className="diw-input diw-select"
                      value={importType}
                      onChange={(e) => setImportType(e.target.value)}
                    >
                      <option value="Insert New Records">{t('listTools.insertNewRecords')}</option>
                      <option value="Update Existing Records">{t('listTools.updateExistingRecords')}</option>
                    </select>
                  </div>
                </div>

                <hr className="diw-divider" />

                <div className="diw-upload-header">
                  <span className="diw-section-title" style={{ marginBottom: 0 }}>
                    {t('listTools.uploadFile')}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm diw-download-btn"
                    onClick={() => handleDownloadTemplate('CSV')}
                    disabled={downloading}
                  >
                    <Download size={14} />
                    {downloading ? t('common.loading') : t('listTools.downloadTemplate')}
                  </button>
                </div>

                <div className="diw-tabs">
                  <button
                    type="button"
                    className={`diw-tab ${uploadTab === 'file' ? 'active' : ''}`}
                    onClick={() => {
                      setUploadTab('file');
                      setError('');
                    }}
                  >
                    <Upload size={14} />
                    <span>{t('listTools.fileUpload')}</span>
                  </button>
                  <button
                    type="button"
                    className={`diw-tab ${uploadTab === 'gsheet' ? 'active' : ''}`}
                    onClick={() => {
                      setUploadTab('gsheet');
                      setError('');
                    }}
                  >
                    <Link2 size={14} />
                    <span>{t('listTools.googleSheet')}</span>
                  </button>
                </div>

                {uploadTab === 'file' ? (
                  <div
                    className={`diw-dropzone ${dragOver ? 'dragover' : ''}`}
                    onClick={() => {
                      setDroppedInitialFile(null);
                      setUploaderOpen(true);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOver(false);
                      const f = e.dataTransfer?.files?.[0];
                      if (f) {
                        setDroppedInitialFile(f);
                        setUploaderOpen(true);
                      }
                    }}
                  >
                    <Upload size={22} style={{ color: 'var(--text-muted)' }} />
                    {selectedUploadMeta ? (
                      <div className="diw-selected-file-row">
                        <div className="diw-selected-file">
                          <FileSpreadsheet size={16} style={{ color: 'var(--text-muted)' }} />
                          <strong>{selectedUploadMeta.fileName}</strong>
                          {selectedUploadMeta.file?.size ? (
                            <span>
                              ({Math.max(1, Math.round(selectedUploadMeta.file.size / 1024))} KB)
                            </span>
                          ) : null}
                          <span className="badge badge-neutral" style={{ fontSize: 11 }}>
                            {selectedUploadMeta.isPrivate
                              ? t('listTools.privateLabel')
                              : t('listTools.publicLabel')}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="qe-close-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedUploadMeta(null);
                          }}
                          title={t('common.delete')}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="diw-dropzone-text">{t('listTools.dropOrBrowseFile')}</div>
                        <div className="diw-dropzone-sub">{t('listTools.uploadHintCsvXlsx')}</div>
                      </>
                    )}
                  </div>
                ) : (
                  <div style={{ paddingTop: 10 }}>
                    <label className="diw-label">{t('listTools.googleSheetUrlLabel')}</label>
                    <input
                      type="url"
                      className="diw-input"
                      placeholder="https://docs.google.com/spreadsheets/d/..."
                      value={googleSheetUrl}
                      onChange={(e) => setGoogleSheetUrl(e.target.value)}
                    />
                  </div>
                )}
              </>
            )}

            {stepIndex === 1 && (
              <div>
                <div className="row-between" style={{ marginBottom: 10 }}>
                  <div className="diw-section-title" style={{ marginBottom: 0 }}>
                    {t('listTools.stepPreview')}
                  </div>
                  {warnings.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setStepIndex(2)}
                    >
                      <AlertTriangle size={14} style={{ color: '#d97706' }} />
                      {warnings.length} {t('listTools.warnings')}
                    </button>
                  )}
                </div>
                {columns.length > 0 ? (
                  <div className="erp-table-wrap" style={{ maxHeight: 300 }}>
                    <table className="erp-table">
                      <thead>
                        <tr>
                          {columns.map((c, idx) => (
                            <th key={idx}>{c.header_title || c.df?.label || `Col ${idx + 1}`}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r, rIdx) => (
                          <tr key={rIdx}>
                            {columns.map((_, cIdx) => (
                              <td key={cIdx}>{String(r[cIdx] ?? '')}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>{t('listTools.previewReady')}</p>
                )}
              </div>
            )}

            {stepIndex === 2 && (
              <div>
                <div className="diw-section-title">{t('listTools.stepFixIssues')}</div>
                {warnings.length === 0 ? (
                  <div className="diw-ok-box">
                    <CheckCircle2 size={18} />
                    <span>{t('listTools.noIssuesFound')}</span>
                  </div>
                ) : (
                  <div className="diw-warnings-list">
                    {warnings.map((w, idx) => (
                      <div key={idx} className="diw-warning-item">
                        <AlertTriangle size={15} style={{ color: '#d97706', flexShrink: 0 }} />
                        <div>
                          {w.row ? <strong>Row {w.row}: </strong> : null}
                          <span>{w.message || w.col || JSON.stringify(w)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {stepIndex === 3 && (
              <div>
                <div className="diw-section-title">{t('listTools.stepImport')}</div>
                <div className="diw-ok-box" style={{ marginBottom: 12 }}>
                  <CheckCircle2 size={18} />
                  <span>
                    {t('listTools.importStatusLabel')}: <strong>{importStatus || t('common.loading')}</strong>
                  </span>
                </div>
                {importLogs.length > 0 && (
                  <div className="diw-warnings-list">
                    {importLogs.slice(0, 20).map((log, i) => (
                      <div key={i} className="diw-warning-item">
                        <span>
                          Row #{(log.row_indexes || []).join(', ') || i + 1}: {log.success ? 'Imported' : log.messages || 'Failed'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="error-text" style={{ marginTop: 10 }}>
                {error}
              </div>
            )}
          </div>
        </div>

        <div className="diw-footer">
          <div>
            {stepIndex > 0 && stepIndex < 3 && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                disabled={busy}
              >
                <ArrowLeft size={14} />
                {t('common.back')}
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {stepIndex === 0 && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleNextFromConfig}
                disabled={busy}
              >
                <span>{busy ? t('common.loading') : t('listTools.next')}</span>
                <ArrowRight size={14} />
              </button>
            )}
            {(stepIndex === 1 || stepIndex === 2) && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleStartImport}
                disabled={busy}
              >
                <span>{busy ? t('common.loading') : t('listTools.startImport')}</span>
                <ArrowRight size={14} />
              </button>
            )}
            {stepIndex === 3 && (
              <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
                {t('common.done')}
              </button>
            )}
          </div>
        </div>
      </div>

      {uploaderOpen && (
        <FrappeFileUploaderModal
          initialFile={droppedInitialFile}
          accept=".csv,.xlsx,.xls"
          restrictionsText={t('listTools.uploadHintCsvXlsx')}
          onClose={() => {
            setUploaderOpen(false);
            setDroppedInitialFile(null);
          }}
          onSelectResult={(result) => {
            setSelectedUploadMeta(result);
            setUploaderOpen(false);
            setDroppedInitialFile(null);
            setError('');
          }}
        />
      )}
    </div>
  );
}
