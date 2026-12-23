import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Inbox,
  Link2,
  Pencil,
  RotateCw,
  Search,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import ExportDataModal from '../components/ExportDataModal';
import FrappeFileUploaderModal from '../components/FrappeFileUploaderModal';
import LinkPickerModal from '../components/LinkPickerModal';
import { apiRequest } from '../api/client';
import { deleteDoc, saveDoc, searchLinkOptions, uploadDocFile } from '../api/doctype';
import { createAndPreviewImport, fetchDataImportLogs, startDataImport } from '../api/listTools';
import { canCreateDocType, canDeleteDocType } from '../api/permissions';
import { useAuth } from '../hooks/useAuth';
import { translateErpLabel } from '../utils/erpLabels';

const STEPS = ['config', 'preview', 'fix', 'import'];

function parseJsonSafe(raw, fallback) {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function formatDeskTimestamp(raw) {
  if (!raw) return '—';
  const normalized = String(raw).replace(' ', 'T');
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return String(raw);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function getStatusPillClass(status) {
  const s = String(status || '').trim();
  if (s === 'Success') return 'success';
  if (s === 'Error' || s === 'Timed Out') return 'error';
  return 'pending';
}

function extractLogMessage(log) {
  const parsed = parseJsonSafe(log?.messages, []);
  if (Array.isArray(parsed) && parsed.length > 0) {
    const first = parsed[0];
    const msgText =
      typeof first === 'string'
        ? first
        : first?.message || first?.title || JSON.stringify(first);
    return String(msgText || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  if (typeof log?.messages === 'string' && log.messages.trim()) {
    return log.messages.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  if (log?.exception) {
    return String(log.exception).split('\n')[0];
  }
  return '';
}

function renderFormattedWarning(w) {
  let raw = '';
  if (typeof w === 'string') {
    raw = w;
    if (raw.startsWith('"') && raw.endsWith('"')) {
      try {
        raw = JSON.parse(raw);
      } catch {
        raw = raw.slice(1, -1);
      }
    }
  } else if (w && typeof w === 'object') {
    raw = w.message || w.col || JSON.stringify(w);
  }
  const normalized = String(raw || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"');

  return normalized
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, lIdx) => {
      const parts = line.split(/(<strong>[\s\S]*?<\/strong>)/gi);
      return (
        <div key={lIdx} style={lIdx > 0 ? { marginTop: 4 } : undefined}>
          {parts.map((part, pIdx) => {
            const m = part.match(/^<strong>([\s\S]*?)<\/strong>$/i);
            if (m) {
              return <strong key={pIdx}>{m[1].replace(/<[^>]+>/g, '')}</strong>;
            }
            return <span key={pIdx}>{part.replace(/<[^>]+>/g, '')}</span>;
          })}
        </div>
      );
    });
}

function countRowNumbersFromText(rowsStr) {
  const tokens = String(rowsStr || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  let count = 0;
  let lastNum = null;
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (tok.startsWith('...')) {
      const numMatch = tok.match(/(\d+)/);
      if (numMatch && lastNum !== null) {
        const endNum = Number(numMatch[1]);
        if (endNum > lastNum) {
          count += endNum - lastNum;
          lastNum = endNum;
          continue;
        }
      }
      count += 1;
    } else {
      const n = Number(tok);
      lastNum = Number.isFinite(n) ? n : lastNum;
      count += 1;
    }
  }
  return Math.max(1, count);
}

function unwrapWarningString(w) {
  let raw = '';
  if (typeof w === 'string') {
    raw = w;
    if (raw.startsWith('"') && raw.endsWith('"')) {
      try {
        raw = JSON.parse(raw);
      } catch {
        raw = raw.slice(1, -1);
      }
    }
  } else if (w && typeof w === 'object') {
    raw = w.message || w.col || '';
  }
  return String(raw || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"');
}

function parseWarningsData(warnings, previewColumns = []) {
  const mappingWarnings = [];
  const columnWarnings = [];
  const seenMapping = new Set();

  (warnings || []).forEach((w) => {
    const colIdx = w && typeof w === 'object' && w.col !== undefined ? w.col : null;
    const text = unwrapWarningString(w);
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    lines.forEach((line) => {
      const plain = line.replace(/<[^>]+>/g, '').trim();
      const linkMatch = plain.match(
        /^"?(.+?)"?\s+is\s+not\s+a\s+valid\s+(.+?)\s*(?:—|--|-)\s*rows?\s+(.+)$/i
      );
      if (linkMatch) {
        const value = linkMatch[1].trim();
        const column = linkMatch[2].trim();
        const rowsStr = linkMatch[3].trim();
        const key = `${column}::${value}`;
        if (!seenMapping.has(key)) {
          seenMapping.add(key);
          mappingWarnings.push({
            key,
            column,
            value,
            rowsCount: countRowNumbersFromText(rowsStr),
            rowsStr,
          });
        }
        return;
      }

      const quoteMatch = plain.match(/^"([^"]+)"\s+does not match any field/i);
      let header = '';
      if (quoteMatch) {
        const colName = quoteMatch[1];
        const foundColIdx = previewColumns.findIndex(
          (c) => String(c?.header_title || '').trim() === colName
        );
        const colNo =
          foundColIdx >= 0 ? foundColIdx + 1 : colIdx !== null ? Number(colIdx) + 1 : null;
        header = colNo ? `${colName} (Column ${colNo})` : colName;
      }
      columnWarnings.push({
        header,
        raw: line,
        plain,
      });
    });
  });

  return { mappingWarnings, columnWarnings };
}

export default function DataImportFormPage() {
  const { name: rawName } = useParams();
  const isNew = !rawName || rawName === 'new';
  const docName = isNew ? 'new' : decodeURIComponent(rawName);
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { user, perms } = useAuth();
  const currentEmail = String(user?.email || user?.name || '').trim().toLowerCase();

  const [loading, setLoading] = useState(!isNew);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stepIndex, setStepIndex] = useState(0);
  const [maxUnlockedStep, setMaxUnlockedStep] = useState(0);

  const [dataImportDoc, setDataImportDoc] = useState(null);
  const [referenceDoctype, setReferenceDoctype] = useState('');
  const [importType, setImportType] = useState('Insert New Records');
  const [dontSendEmails, setDontSendEmails] = useState(true);
  const [uploadTab, setUploadTab] = useState('file');
  const [selectedUploadMeta, setSelectedUploadMeta] = useState(null);
  const [googleSheetUrl, setGoogleSheetUrl] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const [doctypeQuery, setDoctypeQuery] = useState('');
  const [doctypeOptions, setDoctypeOptions] = useState([]);
  const [doctypeDropdownOpen, setDoctypeDropdownOpen] = useState(false);
  const [doctypePickerOpen, setDoctypePickerOpen] = useState(false);
  const doctypeWrapRef = useRef(null);

  const [uploaderOpen, setUploaderOpen] = useState(false);
  const [droppedInitialFile, setDroppedInitialFile] = useState(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const [previewData, setPreviewData] = useState(null);
  const [importLogs, setImportLogs] = useState([]);
  const [logFilter, setLogFilter] = useState('all'); // 'all' | 'success' | 'failed'
  const [missingFieldsModal, setMissingFieldsModal] = useState([]);
  const [doctypeInvalid, setDoctypeInvalid] = useState(false);
  const [valueMappings, setValueMappings] = useState({});
  const [skippedValues, setSkippedValues] = useState({});
  const [mapPickerTarget, setMapPickerTarget] = useState(null);
  const [expandedLogIdx, setExpandedLogIdx] = useState(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (doctypeWrapRef.current && !doctypeWrapRef.current.contains(e.target)) {
        setDoctypeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const loadDoctypeSuggestions = useCallback(async (q) => {
    try {
      const list = await searchLinkOptions('DocType', q || '', null, 20);
      setDoctypeOptions(Array.isArray(list) ? list : []);
    } catch {
      setDoctypeOptions([]);
    }
  }, []);

  const loadExistingImport = useCallback(async () => {
    if (isNew) {
      setLoading(false);
      setDataImportDoc(null);
      setReferenceDoctype('');
      setDoctypeQuery('');
      setImportType('Insert New Records');
      setDontSendEmails(true);
      setSelectedUploadMeta(null);
      setGoogleSheetUrl('');
      setPreviewData(null);
      setImportLogs([]);
      setStepIndex(0);
      setMaxUnlockedStep(0);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const { doc, logs } = await fetchDataImportLogs(docName);
      setDataImportDoc(doc || null);
      setReferenceDoctype(doc?.reference_doctype || '');
      setDoctypeQuery(doc?.reference_doctype || '');
      setImportType(doc?.import_type || 'Insert New Records');
      setDontSendEmails(doc?.mute_emails !== undefined ? Boolean(Number(doc.mute_emails)) : true);
      if (doc?.google_sheets_url) {
        setUploadTab('gsheet');
        setGoogleSheetUrl(doc.google_sheets_url);
      } else if (doc?.import_file) {
        setUploadTab('file');
        setSelectedUploadMeta({
          fileName: String(doc.import_file).split('/').pop() || doc.import_file,
          fileUrl: doc.import_file,
          isPrivate: String(doc.import_file).startsWith('/private/'),
        });
      }
      setImportLogs(Array.isArray(logs) ? logs : []);

      const isTerminalOrStarted =
        ['Success', 'Partial Success', 'Error', 'Timed Out'].includes(doc?.status) ||
        (Array.isArray(logs) && logs.length > 0);

      let loadedWarnings = [];
      if (doc?.import_file || doc?.google_sheets_url) {
        const previewRes = await apiRequest(
          '/api/method/frappe.core.doctype.data_import.data_import.get_preview_from_template',
          {
            method: 'POST',
            body: {
              data_import: doc.name,
              import_file: doc.import_file || '',
              google_sheets_url: doc.google_sheets_url || '',
            },
          }
        ).catch(() => null);
        const pMsg = previewRes?.message || previewRes;
        if (pMsg) {
          setPreviewData(pMsg);
          loadedWarnings = Array.isArray(pMsg?.warnings) ? pMsg.warnings : [];
        }
      }

      if (isTerminalOrStarted) {
        setStepIndex(3);
        setMaxUnlockedStep(3);
      } else if (doc?.import_file || doc?.google_sheets_url) {
        setStepIndex(loadedWarnings.length > 0 ? 2 : 1);
        setMaxUnlockedStep(2);
      } else {
        setStepIndex(0);
        setMaxUnlockedStep(0);
      }
    } catch (err) {
      setError(err?.message || t('common.loadError'));
    } finally {
      setLoading(false);
    }
  }, [docName, isNew, t]);

  useEffect(() => {
    loadExistingImport();
  }, [loadExistingImport]);

  const handleNextFromConfig = async () => {
    const missing = [];
    if (!referenceDoctype) {
      missing.push(translateErpLabel('Document Type', i18n.language));
      setDoctypeInvalid(true);
    }
    if (!importType) {
      missing.push(translateErpLabel('Import Type', i18n.language));
    }
    if (missing.length > 0) {
      setMissingFieldsModal(missing);
      return;
    }
    setDoctypeInvalid(false);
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
      if (isNew || !dataImportDoc?.name) {
        const { dataImport, preview } = await createAndPreviewImport({
          doctype: referenceDoctype,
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
        setMaxUnlockedStep((prev) => Math.max(prev, 2));
        if (dataImport?.name) {
          navigate(`/doctype/${encodeURIComponent('Data Import')}/${encodeURIComponent(dataImport.name)}`, {
            replace: true,
          });
        }
      } else {
        let fileUrl = uploadTab === 'file' ? selectedUploadMeta?.fileUrl || '' : '';
        if (uploadTab === 'file' && selectedUploadMeta?.file) {
          const uploaded = await uploadDocFile(
            'Data Import',
            dataImportDoc.name,
            selectedUploadMeta.file,
            Boolean(selectedUploadMeta.isPrivate)
          );
          fileUrl = uploaded?.file_url || fileUrl;
        }
        const updated = await saveDoc('Data Import', {
          ...dataImportDoc,
          import_type: importType,
          mute_emails: dontSendEmails ? 1 : 0,
          import_file: uploadTab === 'file' ? fileUrl : '',
          google_sheets_url: uploadTab === 'gsheet' ? googleSheetUrl.trim() : '',
        });
        const previewRes = await apiRequest(
          '/api/method/frappe.core.doctype.data_import.data_import.get_preview_from_template',
          {
            method: 'POST',
            body: {
              data_import: updated.name,
              import_file: updated.import_file || '',
              google_sheets_url: updated.google_sheets_url || '',
            },
          }
        );
        setDataImportDoc(updated);
        setPreviewData(previewRes?.message || previewRes);
        setStepIndex(1);
        setMaxUnlockedStep((prev) => Math.max(prev, 2));
      }
    } catch (err) {
      setError(err?.message || t('listTools.importPreviewFailed'));
    } finally {
      setBusy(false);
    }
  };

  const handleStartImport = async () => {
    if (!dataImportDoc?.name) return;
    setBusy(true);
    setError('');
    try {
      await startDataImport(dataImportDoc.name);
      setStepIndex(3);
      setMaxUnlockedStep(3);
      for (let attempt = 0; attempt < 8; attempt += 1) {
        await new Promise((r) => setTimeout(r, 900));
        const { doc, logs } = await fetchDataImportLogs(dataImportDoc.name);
        if (doc) setDataImportDoc(doc);
        setImportLogs(Array.isArray(logs) ? logs : []);
        if (['Success', 'Partial Success', 'Error', 'Timed Out'].includes(doc?.status)) {
          break;
        }
      }
    } catch (err) {
      setError(err?.message || t('listTools.importStartFailed'));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteImport = async () => {
    if (isNew || !dataImportDoc?.name) return;
    if (!window.confirm(t('dataImportModule.deleteConfirm', { name: dataImportDoc.name }))) return;
    setBusy(true);
    try {
      await deleteDoc('Data Import', dataImportDoc.name);
      navigate(`/doctype/${encodeURIComponent('Data Import')}`, { replace: true });
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setBusy(false);
    }
  };

  const columns = Array.isArray(previewData?.columns) ? previewData.columns : [];
  const rows = Array.isArray(previewData?.data) ? previewData.data.slice(0, 25) : [];
  const warnings = Array.isArray(previewData?.warnings) ? previewData.warnings : [];
  const { mappingWarnings, columnWarnings } = useMemo(
    () => parseWarningsData(warnings, columns),
    [warnings, columns]
  );
  const affectedColumnsText = useMemo(
    () => [...new Set(mappingWarnings.map((m) => m.column))].join(', '),
    [mappingWarnings]
  );

  const totalRows = useMemo(() => {
    const payload = Number(dataImportDoc?.payload_count);
    if (Number.isFinite(payload) && payload > 0) return payload;
    return importLogs.length;
  }, [dataImportDoc, importLogs.length]);

  const successLogs = useMemo(
    () => importLogs.filter((l) => Boolean(Number(l?.success))),
    [importLogs]
  );
  const failedLogs = useMemo(
    () => importLogs.filter((l) => !Number(l?.success)),
    [importLogs]
  );

  const doneCount = useMemo(() => {
    if (dataImportDoc?.status === 'Success' && failedLogs.length === 0 && totalRows > 0) {
      return totalRows;
    }
    return successLogs.reduce((acc, log) => {
      const idxs = parseJsonSafe(log?.row_indexes, []);
      return acc + (Array.isArray(idxs) && idxs.length > 0 ? idxs.length : 1);
    }, 0);
  }, [dataImportDoc?.status, failedLogs.length, successLogs, totalRows]);

  const failedCount = useMemo(
    () =>
      failedLogs.reduce((acc, log) => {
        const idxs = parseJsonSafe(log?.row_indexes, []);
        return acc + (Array.isArray(idxs) && idxs.length > 0 ? idxs.length : 1);
      }, 0),
    [failedLogs]
  );

  const skippedCount = Math.max(0, totalRows - doneCount - failedCount);

  const filteredLogs = useMemo(() => {
    if (logFilter === 'success') return successLogs;
    if (logFilter === 'failed') return failedLogs;
    return importLogs;
  }, [logFilter, importLogs, successLogs, failedLogs]);

  const handleExportLogCsv = () => {
    const csvRows = [
      ['Row', 'Status', 'Message', 'DocName'].join(','),
      ...importLogs.map((l) => {
        const idxs = parseJsonSafe(l?.row_indexes, []);
        const rowLabel = Array.isArray(idxs) && idxs.length > 0 ? idxs.join(';') : '';
        const statusLabel = Number(l?.success) ? 'Success' : 'Failed';
        const msg = extractLogMessage(l).replace(/"/g, '""');
        const dn = String(l?.docname || '').replace(/"/g, '""');
        return `"${rowLabel}","${statusLabel}","${msg}","${dn}"`;
      }),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(dataImportDoc?.name || 'import_log').replace(/[^\w.-]+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatUserLabel = (email) => {
    if (!email) return '—';
    if (currentEmail && String(email).trim().toLowerCase() === currentEmail) {
      return t('dataImportModule.youLabel');
    }
    return email;
  };

  const stepLabels = [
    t('listTools.stepConfig'),
    t('listTools.stepPreview'),
    t('listTools.stepFixIssues'),
    t('listTools.stepImport'),
  ];

  const statusText = dataImportDoc?.status || 'Pending';
  const showDoneLabel =
    importType === 'Update Existing Records'
      ? t('dataImportModule.updatedLabel')
      : t('dataImportModule.insertedLabel');

  const canDelete = !isNew && canDeleteDocType(perms, 'Data Import');
  const canCreate = canCreateDocType(perms, 'Data Import');

  return (
    <AppShell
      title={`${translateErpLabel('Data Import', i18n.language)} / ${isNew ? translateErpLabel('New Data Import', i18n.language) : docName}`}
      subtitle={translateErpLabel('Data Import', i18n.language)}
      showBack
      activeModule="setup"
    >
      <div className="stack-md">
        {loading ? (
          <AkurenLoader size="lg" label={t('common.loading')} />
        ) : (
          <>
            {/* Top Form Toolbar */}
            <div className="di-form-topbar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span className="di-form-breadcrumb">
                  <Link to={`/doctype/${encodeURIComponent('Data Import')}`} className="di-form-breadcrumb-parent">
                    {translateErpLabel('Data Import', i18n.language)}
                  </Link>
                  <span style={{ color: 'var(--text-muted)' }}>/</span>
                  <strong>
                    {isNew
                      ? translateErpLabel('New Data Import', i18n.language)
                      : docName}
                  </strong>
                </span>
                {isNew ? (
                  <span className="badge badge-warning">{t('desk.notSaved')}</span>
                ) : (
                  <span className={`dlv-di-pill ${getStatusPillClass(statusText)}`}>
                    {translateErpLabel(statusText, i18n.language)}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {canCreate && !isNew && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => navigate(`/doctype/${encodeURIComponent('Data Import')}/new`)}
                  >
                    + {translateErpLabel('New Data Import', i18n.language)}
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ color: 'var(--status-danger-text)' }}
                    onClick={handleDeleteImport}
                    disabled={busy}
                  >
                    <Trash2 size={14} /> {t('common.delete')}
                  </button>
                )}
              </div>
            </div>

            {error && (
              <div className="error-text" style={{ padding: '10px 14px', borderRadius: 8, background: '#fef2f2' }}>
                {error}
              </div>
            )}

            <div className="di-page-shell">
              {/* 4-Step Progress Stepper */}
              <div className="di-page-stepper">
                {stepLabels.map((label, idx) => {
                  const isErrorImport =
                    idx === 3 && ['Error', 'Timed Out'].includes(statusText);
                  const isDone =
                    !isErrorImport &&
                    (idx < stepIndex ||
                      (idx === stepIndex && stepIndex === 3 && statusText === 'Success') ||
                      (statusText === 'Success' && idx <= maxUnlockedStep));
                  const state = isErrorImport
                    ? 'upcoming'
                    : idx === stepIndex
                    ? 'active'
                    : isDone
                    ? 'done'
                    : idx <= maxUnlockedStep
                    ? 'done'
                    : 'upcoming';
                  return (
                    <React.Fragment key={label}>
                      <button
                        type="button"
                        className={`di-step ${state}`}
                        disabled={idx > maxUnlockedStep || busy}
                        onClick={() => idx <= maxUnlockedStep && setStepIndex(idx)}
                      >
                        <span className={`di-step-dot ${state}`}>
                          {state === 'done' ? (
                            <Check size={10} strokeWidth={3} />
                          ) : idx === stepIndex && idx === 3 && !isErrorImport ? (
                            <span className="di-step-core" />
                          ) : (
                            <span className="di-step-ring" />
                          )}
                        </span>
                        <span style={idx === stepIndex && isErrorImport ? { color: '#111827', fontWeight: 500 } : undefined}>
                          {label}
                        </span>
                      </button>
                      {idx < STEPS.length - 1 && <span className="diw-step-line" />}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* Step Card */}
              <div className="erp-card" style={{ padding: 0, overflow: 'visible' }}>
              <div className="di-page-body">
                {stepIndex === 0 && (
                  <>
                    <div className="diw-section-title">{t('listTools.importSettings')}</div>
                    <div className="diw-settings-grid">
                      <div>
                        <label className="diw-label">
                          {translateErpLabel('Document Type', i18n.language)} <span className="diw-req">*</span>
                        </label>
                        {!isNew && dataImportDoc?.name ? (
                          <input
                            className="diw-input diw-input-readonly"
                            value={translateErpLabel(referenceDoctype, i18n.language)}
                            readOnly
                          />
                        ) : (
                          <div ref={doctypeWrapRef} style={{ position: 'relative' }}>
                            <input
                              type="text"
                              className={`diw-input ${!referenceDoctype && doctypeInvalid ? 'di-input-invalid' : ''}`}
                              value={doctypeQuery}
                              placeholder=""
                              onFocus={() => {
                                setDoctypeDropdownOpen(true);
                                loadDoctypeSuggestions(doctypeQuery);
                              }}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDoctypeQuery(val);
                                if (!val.trim()) setReferenceDoctype('');
                                setDoctypeInvalid(false);
                                setDoctypeDropdownOpen(true);
                                loadDoctypeSuggestions(val);
                              }}
                            />
                            {doctypeDropdownOpen && (
                              <div className="flb-menu flb-menu-link" style={{ width: '100%' }}>
                                {doctypeOptions.map((opt) => (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    className={`flb-menu-item ${referenceDoctype === opt.value ? 'active' : ''}`}
                                    onClick={() => {
                                      setReferenceDoctype(opt.value);
                                      setDoctypeQuery(opt.value);
                                      setDoctypeInvalid(false);
                                      setDoctypeDropdownOpen(false);
                                      setError('');
                                    }}
                                  >
                                    <span className="flb-link-title">{opt.value}</span>
                                    {opt.description && (
                                      <span className="flb-link-desc">{opt.description}</span>
                                    )}
                                  </button>
                                ))}
                                <div className="flb-menu-divider" />
                                <button
                                  type="button"
                                  className="flb-menu-action"
                                  onClick={() => {
                                    setDoctypeDropdownOpen(false);
                                    setDoctypePickerOpen(true);
                                  }}
                                >
                                  <Search size={14} />
                                  <span>{t('listFilter.advancedSearch')}</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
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
                          {translateErpLabel('Import Type', i18n.language)} <span className="diw-req">*</span>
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
                      {referenceDoctype && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm diw-download-btn"
                          onClick={() => {
                            setError('');
                            setExportModalOpen(true);
                          }}
                        >
                          <Download size={14} />
                          {t('listTools.downloadTemplate')}
                        </button>
                      )}
                    </div>

                    {!referenceDoctype ? (
                      <p className="di-select-doctype-hint">{t('dataImportModule.selectDoctypeHint')}</p>
                    ) : (
                      <>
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
                  </>
                )}

                {stepIndex === 1 && (
                  <div>
                    <div className="row-between" style={{ marginBottom: 12 }}>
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
                      <div className="erp-table-wrap" style={{ maxHeight: 380 }}>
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
                    {mappingWarnings.length === 0 && columnWarnings.length === 0 ? (
                      <>
                        <div className="diw-section-title">{t('listTools.stepFixIssues')}</div>
                        <div className="diw-ok-box">
                          <CheckCircle2 size={18} />
                          <span>{t('listTools.noIssuesFound')}</span>
                        </div>
                      </>
                    ) : (
                      <>
                        {mappingWarnings.length > 0 && (
                          <div className="di-fix-block">
                            <div className="diw-section-title">{t('dataImportModule.mappingWarningsTitle')}</div>
                            <p className="di-fix-desc">
                              {t('dataImportModule.mappingWarningsDesc')}{' '}
                              <strong>{affectedColumnsText}</strong>.
                            </p>

                            <div className="grid-import-table-wrap" style={{ marginBottom: 18 }}>
                              <table className="grid-import-table">
                                <thead>
                                  <tr>
                                    <th className="grid-col-check">
                                      <input type="checkbox" disabled />
                                    </th>
                                    <th className="grid-col-no">{t('gridImport.noCol')}</th>
                                    <th>{t('dataImportModule.columnCol')}</th>
                                    <th>
                                      {t('dataImportModule.valueInFileCol')} <span className="grid-req-star">*</span>
                                    </th>
                                    <th>{t('dataImportModule.noOfRowsCol')}</th>
                                    <th>{t('dataImportModule.mapToCol')}</th>
                                    <th className="grid-col-gear">
                                      <Settings size={13} style={{ opacity: 0.6 }} />
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {mappingWarnings.map((mw, mIdx) => {
                                    const mappedVal = valueMappings[mw.key] || '';
                                    return (
                                      <tr key={mw.key}>
                                        <td className="grid-col-check">
                                          <input type="checkbox" />
                                        </td>
                                        <td className="grid-col-no">{mIdx + 1}</td>
                                        <td>{translateErpLabel(mw.column, i18n.language)}</td>
                                        <td>
                                          <strong>{mw.value}</strong>
                                        </td>
                                        <td>{mw.rowsCount}</td>
                                        <td
                                          style={{ cursor: 'pointer' }}
                                          onClick={() => setMapPickerTarget(mw)}
                                        >
                                          {mappedVal || ''}
                                        </td>
                                        <td className="grid-col-gear">
                                          <button
                                            type="button"
                                            className="grid-icon-btn"
                                            onClick={() => setMapPickerTarget(mw)}
                                            title={t('dataImportModule.mapToCol')}
                                          >
                                            <Pencil size={13} />
                                          </button>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>

                            <div className="diw-section-title" style={{ marginBottom: 4 }}>
                              {t('dataImportModule.orSkipRowsTitle')}
                            </div>
                            <p className="di-fix-desc" style={{ marginBottom: 10 }}>
                              {t('dataImportModule.orSkipRowsDesc')}
                            </p>
                            <div className="di-skip-list">
                              {mappingWarnings.map((mw) => {
                                const isSkipped = Boolean(skippedValues[mw.key]);
                                return (
                                  <div key={mw.key} className="di-skip-row">
                                    <span>
                                      {translateErpLabel(mw.column, i18n.language)} ·{' '}
                                      <strong>{mw.value}</strong> · {mw.rowsCount}{' '}
                                      {t('dataImportModule.rowsWord')}
                                    </span>
                                    <button
                                      type="button"
                                      className={`btn btn-sm ${isSkipped ? 'btn-primary' : 'btn-secondary'}`}
                                      onClick={() =>
                                        setSkippedValues((prev) => ({
                                          ...prev,
                                          [mw.key]: !prev[mw.key],
                                        }))
                                      }
                                    >
                                      {isSkipped
                                        ? t('dataImportModule.skippedLabel')
                                        : t('dataImportModule.skipBtn')}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {mappingWarnings.length > 0 && columnWarnings.length > 0 && (
                          <hr className="diw-divider" />
                        )}

                        {columnWarnings.length > 0 && (
                          <div className="di-fix-block">
                            <div className="diw-section-title">{t('dataImportModule.columnWarningsTitle')}</div>
                            {columnWarnings.map((cw, idx) => (
                              <div key={idx} className="di-col-warn-item">
                                {cw.header && <div className="di-col-warn-head">{cw.header}</div>}
                                <div className="di-col-warn-msg">{renderFormattedWarning(cw.raw)}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {stepIndex === 3 && (
                  <div>
                    <div className="diw-section-title" style={{ marginBottom: 14 }}>
                      {t('dataImportModule.importLogTitle')}
                    </div>

                    <div className="di-log-summary-grid">
                      <div className="di-log-summary-col">
                        <div className="di-log-col-heading">{t('dataImportModule.resultLabel')}</div>
                        <div className="di-log-kv-row">
                          <span className="di-log-k-wrap">
                            <span>{t('dataImportModule.totalRows')}</span>
                            {referenceDoctype && (doneCount > 0 || statusText === 'Success') && (
                              <Link
                                to={`/doctype/${encodeURIComponent(referenceDoctype)}`}
                                className="di-goto-list-link"
                              >
                                <ExternalLink size={12} />
                                <span>{t('dataImportModule.goToList')}</span>
                              </Link>
                            )}
                          </span>
                          <strong>{totalRows}</strong>
                        </div>
                        <div className="di-log-kv-row">
                          <span>{showDoneLabel}</span>
                          <strong>{doneCount}</strong>
                        </div>
                        <div className="di-log-kv-row">
                          <span>{t('dataImportModule.skippedLabel')}</span>
                          <strong>{skippedCount}</strong>
                        </div>
                        <div className="di-log-kv-row">
                          <span className="di-log-k-wrap">
                            <span>{t('dataImportModule.failedLabel')}</span>
                            {failedCount > 0 && (
                              <button
                                type="button"
                                className="di-inline-icon-btn"
                                onClick={handleExportLogCsv}
                                title={t('dataImportModule.exportImportLog')}
                              >
                                <Download size={13} />
                              </button>
                            )}
                          </span>
                          <strong style={{ color: '#dc2626' }}>{failedCount}</strong>
                        </div>
                      </div>

                      <div className="di-log-summary-col">
                        <div className="di-log-col-heading">{t('dataImportModule.detailsLabel')}</div>
                        <div className="di-log-kv-row">
                          <span>{t('dataImportModule.startedBy')}</span>
                          <span>{formatUserLabel(dataImportDoc?.owner)}</span>
                        </div>
                        <div className="di-log-kv-row">
                          <span>{t('dataImportModule.startedOn')}</span>
                          <span>{formatDeskTimestamp(dataImportDoc?.creation)}</span>
                        </div>
                        <div className="di-log-kv-row">
                          <span>{t('dataImportModule.lastModifiedBy')}</span>
                          <span>{formatUserLabel(dataImportDoc?.modified_by)}</span>
                        </div>
                        <div className="di-log-kv-row">
                          <span>{t('dataImportModule.lastModifiedOn')}</span>
                          <span>{formatDeskTimestamp(dataImportDoc?.modified)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="di-log-filter-bar">
                      <div className="di-log-seg-tabs">
                        <button
                          type="button"
                          className={`di-log-seg-btn ${logFilter === 'all' ? 'active' : ''}`}
                          onClick={() => setLogFilter('all')}
                        >
                          {t('dataImportModule.allTab')} ({importLogs.length}
                          {totalRows > importLogs.length ? ` ${t('listTools.ofCount')} ${totalRows}` : ''})
                        </button>
                        <button
                          type="button"
                          className={`di-log-seg-btn ${logFilter === 'success' ? 'active' : ''}`}
                          onClick={() => setLogFilter('success')}
                        >
                          {t('dataImportModule.successTab')} ({successLogs.length}
                          {totalRows > importLogs.length ? ` ${t('listTools.ofCount')} ${totalRows}` : ''})
                        </button>
                        <button
                          type="button"
                          className={`di-log-seg-btn ${logFilter === 'failed' ? 'active' : ''}`}
                          onClick={() => setLogFilter('failed')}
                        >
                          {t('dataImportModule.failedTab')} ({failedLogs.length})
                        </button>
                      </div>

                      {totalRows > importLogs.length && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={handleExportLogCsv}
                          disabled={importLogs.length === 0}
                        >
                          <Download size={13} />
                          <span>{t('dataImportModule.exportImportLog')}</span>
                        </button>
                      )}
                    </div>

                    {filteredLogs.length === 0 ? (
                      <div className="di-log-empty-box">
                        <div className="di-log-empty-icon">
                          <Inbox size={20} />
                        </div>
                        <div className="di-log-empty-text">
                          {logFilter === 'failed'
                            ? t('dataImportModule.noFailedLogEntries')
                            : t('dataImportModule.noLogsYet')}
                        </div>
                      </div>
                    ) : (
                      <div className="frappe-table-scroll di-log-table-wrap">
                        <table className="frappe-list-table di-log-table">
                          <thead>
                            <tr>
                              <th style={{ width: 90 }}>{t('dataImportModule.rowCol')}</th>
                              <th style={{ width: 120 }}>{t('dataImportModule.statusCol')}</th>
                              <th>{t('dataImportModule.messageCol')}</th>
                              <th style={{ width: 34 }} />
                            </tr>
                          </thead>
                          <tbody>
                            {filteredLogs.map((log, idx) => {
                              const idxs = parseJsonSafe(log?.row_indexes, []);
                              const rowText =
                                Array.isArray(idxs) && idxs.length > 0 ? idxs.join(', ') : String(idx + 1);
                              const ok = Boolean(Number(log?.success));
                              const rawMsg = extractLogMessage(log);
                              const docId = String(log?.docname || '').trim();
                              const isExpanded = expandedLogIdx === idx;
                              const prefixMsg =
                                docId && rawMsg.endsWith(docId)
                                  ? rawMsg.slice(0, rawMsg.length - docId.length)
                                  : rawMsg ||
                                    (ok
                                      ? `${importType === 'Update Existing Records' ? 'Successfully updated' : 'Successfully imported'} `
                                      : 'Failure');
                              return (
                                <React.Fragment key={log.name || idx}>
                                  <tr>
                                    <td>{rowText}</td>
                                    <td>
                                      <span className={`dlv-di-pill ${ok ? 'success' : 'error'}`}>
                                        {translateErpLabel(ok ? 'Success' : 'Failure', i18n.language)}
                                      </span>
                                    </td>
                                    <td>
                                      <span>{prefixMsg}</span>
                                      {docId && referenceDoctype && ok && (
                                        <Link
                                          to={`/doctype/${encodeURIComponent(referenceDoctype)}/${encodeURIComponent(docId)}`}
                                          className="di-log-doc-link"
                                        >
                                          {docId}
                                        </Link>
                                      )}
                                    </td>
                                    <td style={{ textAlign: 'right' }}>
                                      {!ok && (
                                        <button
                                          type="button"
                                          className="di-inline-icon-btn"
                                          onClick={() => setExpandedLogIdx(isExpanded ? null : idx)}
                                        >
                                          <ChevronDown
                                            size={14}
                                            style={{
                                              transform: isExpanded ? 'rotate(180deg)' : 'none',
                                              transition: 'transform 0.15s ease',
                                            }}
                                          />
                                        </button>
                                      )}
                                    </td>
                                  </tr>
                                  {isExpanded && !ok && log?.exception && (
                                    <tr>
                                      <td colSpan={4} style={{ background: '#fafafa', fontSize: 12 }}>
                                        <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{log.exception}</pre>
                                      </td>
                                    </tr>
                                  )}
                                </React.Fragment>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Card Footer */}
              <div className="di-page-footer">
                <div>
                  {stepIndex > 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setStepIndex((s) => Math.max(0, s - 1))}
                      disabled={busy}
                    >
                      <ArrowLeft size={14} />
                      <span>{t('common.back')}</span>
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {stepIndex === 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleNextFromConfig}
                      disabled={busy}
                    >
                      <span>{busy ? t('common.loading') : t('listTools.next')}</span>
                      <ArrowRight size={14} />
                    </button>
                  )}
                  {stepIndex === 1 && (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setStepIndex(2)}
                        disabled={busy}
                      >
                        <span>{t('listTools.stepFixIssues')}</span>
                        <ArrowRight size={14} />
                      </button>
                      {statusText !== 'Success' && (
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
                    </>
                  )}
                  {stepIndex === 2 && (
                    statusText === 'Success' ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setStepIndex(3)}
                        disabled={busy}
                      >
                        <span>{t('dataImportModule.importLogTitle')}</span>
                        <ArrowRight size={14} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={handleStartImport}
                        disabled={busy}
                      >
                        <span>{busy ? t('common.loading') : translateErpLabel('Import', i18n.language)}</span>
                      </button>
                    )
                  )}
                  {stepIndex === 3 && ['Error', 'Partial Success', 'Timed Out'].includes(statusText) && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleStartImport}
                      disabled={busy}
                    >
                      <RotateCw size={13} />
                      <span>{busy ? t('common.loading') : translateErpLabel('Retry', i18n.language)}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
            </div>
          </>
        )}
      </div>

      {doctypePickerOpen && (
        <LinkPickerModal
          doctype="DocType"
          title={translateErpLabel('Document Type', i18n.language)}
          onSelect={(val) => {
            setReferenceDoctype(val);
            setDoctypeQuery(val);
            setDoctypeInvalid(false);
            setDoctypePickerOpen(false);
            setError('');
          }}
          onClose={() => setDoctypePickerOpen(false)}
        />
      )}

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

      {exportModalOpen && referenceDoctype && (
        <ExportDataModal
          doctype={referenceDoctype}
          importType={importType}
          onClose={() => setExportModalOpen(false)}
        />
      )}

      {mapPickerTarget && (
        <LinkPickerModal
          doctype={mapPickerTarget.column}
          title={`${translateErpLabel(mapPickerTarget.column, i18n.language)} — ${mapPickerTarget.value}`}
          onSelect={(val) => {
            setValueMappings((prev) => ({
              ...prev,
              [mapPickerTarget.key]: val,
            }));
            setMapPickerTarget(null);
          }}
          onClose={() => setMapPickerTarget(null)}
        />
      )}

      {missingFieldsModal.length > 0 && (
        <div className="modal-backdrop" onClick={() => setMissingFieldsModal([])}>
          <div className="qe-modal di-missing-modal" onClick={(e) => e.stopPropagation()}>
            <div className="qe-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="di-missing-dot" />
                <h3>{t('dataImportModule.missingFieldsTitle')}</h3>
              </div>
              <button
                type="button"
                className="qe-close-btn"
                onClick={() => setMissingFieldsModal([])}
                aria-label={t('common.close')}
              >
                <X size={16} />
              </button>
            </div>
            <div className="di-missing-body">
              <p>{t('dataImportModule.missingFieldsPrompt')}</p>
              <ul>
                {missingFieldsModal.map((label) => (
                  <li key={label}>
                    <strong>{label}</strong> {t('listTools.isRequired')}.
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
