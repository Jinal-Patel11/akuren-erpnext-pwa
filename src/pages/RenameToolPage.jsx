import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link2, Search, X, XCircle } from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import FrappeFileUploaderModal from '../components/FrappeFileUploaderModal';
import LinkPickerModal from '../components/LinkPickerModal';
import { apiRequest, resolveFileUrl } from '../api/client';
import { getDoc, listDocs, saveDoc, searchLinkOptions, uploadDocFile } from '../api/doctype';
import { translateErpLabel } from '../utils/erpLabels';

export default function RenameToolPage() {
  const { t, i18n } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [selectDoctype, setSelectDoctype] = useState('');
  const [doctypeQuery, setDoctypeQuery] = useState('');
  const [doctypeOptions, setDoctypeOptions] = useState([]);
  const [doctypeDropdownOpen, setDoctypeDropdownOpen] = useState(false);
  const [doctypePickerOpen, setDoctypePickerOpen] = useState(false);
  const doctypeWrapRef = useRef(null);

  const [fileUrl, setFileUrl] = useState('');
  const [uploaderOpen, setUploaderOpen] = useState(false);

  const [jobsCount, setJobsCount] = useState({
    queued: 0,
    started: 0,
    finished: 0,
    failed: 0,
  });

  const [messageModal, setMessageModal] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  useEffect(() => {
    const onOutside = (e) => {
      if (doctypeWrapRef.current && !doctypeWrapRef.current.contains(e.target)) {
        setDoctypeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  useEffect(() => {
    if (!toastMsg) return undefined;
    const timer = setTimeout(() => setToastMsg(''), 6000);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  const loadJobsCounts = useCallback(async () => {
    try {
      const jobs = await listDocs('RQ Job', {
        fields: ['name', 'status', 'job_name'],
        filters: [['job_name', 'like', '%rename%']],
        limit: 100,
      }).catch(() => []);
      const counts = { queued: 0, started: 0, finished: 0, failed: 0 };
      (jobs || []).forEach((j) => {
        const s = String(j?.status || '').toLowerCase();
        if (s === 'queued') counts.queued += 1;
        else if (s === 'started') counts.started += 1;
        else if (s === 'finished') counts.finished += 1;
        else if (s === 'failed') counts.failed += 1;
      });
      setJobsCount(counts);
    } catch {
      // keep 0 counts fallback
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [doc] = await Promise.all([
          getDoc('Rename Tool', 'Rename Tool').catch(() => null),
          loadJobsCounts(),
        ]);
        if (!active) return;
        if (doc?.select_doctype) {
          setSelectDoctype(doc.select_doctype);
          setDoctypeQuery(doc.select_doctype);
        }
        if (doc?.file_to_rename) {
          setFileUrl(doc.file_to_rename);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadJobsCounts]);

  const loadDoctypeSuggestions = useCallback(async (q) => {
    try {
      const res = await apiRequest('/api/method/frappe.desk.doctype.rename_tool.rename_tool.get_doctypes', {
        method: 'GET',
      }).catch(() => null);
      if (Array.isArray(res?.message) && res.message.length > 0) {
        const needle = String(q || '').trim().toLowerCase();
        const filtered = res.message
          .filter((dt) => !needle || String(dt).toLowerCase().includes(needle))
          .slice(0, 25)
          .map((dt) => ({ value: dt, description: '' }));
        if (filtered.length > 0) {
          setDoctypeOptions(filtered);
          return;
        }
      }
      const list = await searchLinkOptions('DocType', q || '', null, 25);
      setDoctypeOptions(Array.isArray(list) ? list : []);
    } catch {
      setDoctypeOptions([]);
    }
  }, []);

  const handleAttachSelect = async (result) => {
    setUploaderOpen(false);
    if (!result) return;
    if (result.fileUrl) {
      setFileUrl(result.fileUrl);
      return;
    }
    if (result.file) {
      setBusy(true);
      try {
        const uploaded = await uploadDocFile(
          'Rename Tool',
          'Rename Tool',
          result.file,
          Boolean(result.isPrivate)
        );
        const nextUrl = uploaded?.file_url || uploaded?.message?.file_url || '';
        if (nextUrl) setFileUrl(nextUrl);
      } catch (err) {
        setMessageModal(err?.message || t('common.saveError'));
      } finally {
        setBusy(false);
      }
    }
  };

  const handleRenameClick = async () => {
    if (!selectDoctype) {
      setMessageModal(t('renameToolModule.noneCannotRename'));
      setToastMsg(t('renameToolModule.jobsNotEnqueued'));
      return;
    }
    if (!fileUrl) {
      setMessageModal(t('renameToolModule.attachCsvRequired'));
      return;
    }

    setBusy(true);
    try {
      await saveDoc(
        'Rename Tool',
        {
          doctype: 'Rename Tool',
          select_doctype: selectDoctype,
          file_to_rename: fileUrl,
        },
        { isSingle: true }
      ).catch(() => null);

      const res = await apiRequest('/api/method/frappe.desk.doctype.rename_tool.rename_tool.upload', {
        method: 'POST',
        body: { select_doctype: selectDoctype },
      });

      const msg = res?.message;
      if (Array.isArray(msg) && msg.length > 0) {
        setMessageModal(msg.join('\n'));
      } else if (typeof msg === 'string' && msg.trim()) {
        setMessageModal(msg);
      } else {
        setToastMsg(t('renameToolModule.jobsEnqueuedSuccess', { doctype: selectDoctype }));
      }
      await loadJobsCounts();
    } catch (err) {
      setMessageModal(err?.message || t('renameToolModule.noneCannotRename'));
      setToastMsg(t('renameToolModule.jobsNotEnqueuedFor', { doctype: selectDoctype }));
    } finally {
      setBusy(false);
    }
  };

  const renameActionBtn = (
    <button
      type="button"
      className="btn btn-primary btn-sm"
      onClick={handleRenameClick}
      disabled={busy || loading}
      style={{ marginLeft: 4 }}
    >
      {translateErpLabel('Rename', i18n.language)}
    </button>
  );

  return (
    <AppShell
      title={translateErpLabel('Rename Tool', i18n.language)}
      subtitle={translateErpLabel('Data', i18n.language)}
      showBack
      activeModule="setup"
      headerActions={renameActionBtn}
    >
      <div className="stack-md">
        {loading ? (
          <AkurenLoader size="lg" label={t('common.loading')} />
        ) : (
          <div className="erp-card rt-card" style={{ overflow: 'visible' }}>
            <div className="rt-form-col">
              {/* Select DocType */}
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">{translateErpLabel('Select DocType', i18n.language)}</label>
                <div ref={doctypeWrapRef} style={{ position: 'relative' }}>
                  <input
                    type="text"
                    className="diw-input"
                    value={doctypeQuery}
                    onFocus={() => {
                      setDoctypeDropdownOpen(true);
                      loadDoctypeSuggestions(doctypeQuery);
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDoctypeQuery(val);
                      if (!val.trim()) setSelectDoctype('');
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
                          className={`flb-menu-item ${selectDoctype === opt.value ? 'active' : ''}`}
                          onClick={() => {
                            setSelectDoctype(opt.value);
                            setDoctypeQuery(opt.value);
                            setDoctypeDropdownOpen(false);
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
                <p className="items-field-help">{t('renameToolModule.selectDoctypeHelp')}</p>
              </div>

              {/* File to Rename */}
              <div className="form-group" style={{ marginBottom: 18 }}>
                <label className="form-label">{translateErpLabel('File to Rename', i18n.language)}</label>
                {fileUrl ? (
                  <div className="lh-attach-pill">
                    <a
                      href={resolveFileUrl(fileUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="lh-attach-link"
                    >
                      <Link2 size={13} />
                      <span>{fileUrl}</span>
                    </a>
                    <button
                      type="button"
                      className="lh-attach-clear-btn"
                      onClick={() => setFileUrl('')}
                    >
                      {translateErpLabel('Clear', i18n.language)}
                    </button>
                  </div>
                ) : (
                  <div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm lh-attach-btn"
                      onClick={() => setUploaderOpen(true)}
                      disabled={busy}
                    >
                      {translateErpLabel('Attach', i18n.language)}
                    </button>
                  </div>
                )}
                <p className="items-field-help">{t('renameToolModule.fileToRenameHelp')}</p>
              </div>

              {/* Bulk Rename Jobs */}
              <div className="rt-jobs-block">
                <div className="rt-jobs-title">
                  {translateErpLabel('Bulk Rename Jobs', i18n.language)}
                </div>
                <div className="rt-jobs-line">
                  {translateErpLabel('Queued', i18n.language)}: {jobsCount.queued}
                </div>
                <div className="rt-jobs-line">
                  {translateErpLabel('Started', i18n.language)}: {jobsCount.started}
                </div>
                <div className="rt-jobs-line">
                  {translateErpLabel('Finished', i18n.language)}: {jobsCount.finished}
                </div>
                <div className="rt-jobs-line">
                  {translateErpLabel('Failed', i18n.language)}: {jobsCount.failed}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {doctypePickerOpen && (
        <LinkPickerModal
          doctype="DocType"
          title={translateErpLabel('Select DocType', i18n.language)}
          onSelect={(val) => {
            setSelectDoctype(val);
            setDoctypeQuery(val);
            setDoctypePickerOpen(false);
          }}
          onClose={() => setDoctypePickerOpen(false)}
        />
      )}

      {uploaderOpen && (
        <FrappeFileUploaderModal
          accept=".csv"
          restrictionsText={t('renameToolModule.fileToRenameHelp')}
          onClose={() => setUploaderOpen(false)}
          onSelectResult={handleAttachSelect}
        />
      )}

      {messageModal && (
        <div className="modal-backdrop" onClick={() => setMessageModal('')}>
          <div className="qe-modal di-missing-modal" onClick={(e) => e.stopPropagation()}>
            <div className="qe-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="di-missing-dot" />
                <h3>{translateErpLabel('Message', i18n.language)}</h3>
              </div>
              <button
                type="button"
                className="qe-close-btn"
                onClick={() => setMessageModal('')}
                aria-label={t('common.close')}
              >
                <X size={16} />
              </button>
            </div>
            <div className="di-missing-body">
              <p style={{ color: 'var(--text-primary)', marginBottom: 0, whiteSpace: 'pre-line' }}>
                {messageModal}
              </p>
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="rt-toast" role="alert">
          <XCircle size={16} style={{ color: '#f87171', flexShrink: 0 }} />
          <span>{toastMsg}</span>
          <button
            type="button"
            className="rt-toast-close"
            onClick={() => setToastMsg('')}
            aria-label={t('common.close')}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </AppShell>
  );
}
