import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Copy, RefreshCw, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import { apiRequest } from '../api/client';
import { useLiveSync } from '../hooks/useLiveSync';
import { translateErpLabel } from '../utils/erpLabels';

function fmtFloat3(val) {
  if (val === null || val === undefined || val === '') return '0.000';
  const num = Number(val);
  return Number.isNaN(num) ? String(val) : num.toFixed(3);
}

function fmtPercent(val) {
  if (val === null || val === undefined || val === '') return '0%';
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return `${Number.isInteger(num) ? num : Number(num.toFixed(3))}%`;
}

function fmtInt(val) {
  if (val === null || val === undefined || val === '') return '0';
  const num = Number(val);
  return Number.isNaN(num) ? String(val) : String(num);
}

function HealthMetric({ label, value, isFailed = false, onClick }) {
  const display = value === null || value === undefined || value === '' ? '—' : String(value);
  return (
    <div className="shr-field">
      <div className="shr-field-label">{label}</div>
      {onClick ? (
        <button
          type="button"
          className={`shr-field-value shr-field-clickable ${isFailed ? 'is-failed' : ''}`}
          onClick={onClick}
        >
          {display}
        </button>
      ) : (
        <div className={`shr-field-value ${isFailed ? 'is-failed' : ''}`}>{display}</div>
      )}
    </div>
  );
}

function HealthTable({ title, columns, rows, noColLabel = 'No.', emptyText = 'No Data' }) {
  return (
    <div className="shr-table-block">
      {title && <div className="shr-field-label" style={{ marginBottom: 6 }}>{title}</div>}
      <div className="shr-table-wrap">
        <table className="shr-table">
          <thead>
            <tr>
              <th style={{ width: 34 }}>{noColLabel}</th>
              {columns.map((col) => (
                <th key={col.key} style={col.align === 'right' ? { textAlign: 'right' } : undefined}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!rows || rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="shr-table-empty">
                  {emptyText}
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => (
                <tr key={row.name || idx}>
                  <td className="shr-td-idx">{idx + 1}</td>
                  {columns.map((col) => {
                    const raw = row[col.key];
                    const rendered = col.format ? col.format(raw, row) : raw ?? '—';
                    const failed = col.isFailed ? col.isFailed(raw, row) : false;
                    return (
                      <td
                        key={col.key}
                        className={failed ? 'is-failed' : undefined}
                        style={col.align === 'right' ? { textAlign: 'right' } : undefined}
                      >
                        {rendered}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function SystemHealthPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [copiedUsers, setCopiedUsers] = useState(false);

  const pollTimerRef = useRef(null);
  const mountedRef = useRef(true);

  const clearPoll = () => {
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearPoll();
    };
  }, []);

  const checkRealtimeSocket = useCallback(async () => {
    try {
      const ctrl = new AbortController();
      const timeoutId = window.setTimeout(() => ctrl.abort(), 2000);
      const res = await fetch('/socket.io/?EIO=4&transport=polling', {
        credentials: 'include',
        signal: ctrl.signal,
      });
      window.clearTimeout(timeoutId);
      const txt = await res.text();
      if (res.ok && txt && !txt.trimStart().startsWith('<')) {
        setDoc((prev) =>
          prev
            ? {
                ...prev,
                socketio_ping_check: 'Pass',
                socketio_transport_mode: 'websocket',
              }
            : prev
        );
      }
    } catch {
      // Proxy or cross-origin setups may omit /socket.io; keep server-reported values
    }
  }, []);

  const loadHealth = useCallback(
    async ({ silent = false } = {}) => {
      clearPoll();
      if (!silent) setLoading(true);
      else setRefreshing(true);
      setError('');

      try {
        let loaded = null;
        try {
          const res = await apiRequest('/api/method/frappe.desk.form.load.getdoc', {
            params: {
              doctype: 'System Health Report',
              name: 'System Health Report',
            },
          });
          loaded = res?.docs?.[0] || null;
        } catch (err) {
          if (err?.status === 403 || err?.status === 401) throw err;
        }

        if (!loaded) {
          const fallback = await apiRequest(
            '/api/resource/System%20Health%20Report/System%20Health%20Report'
          );
          loaded = fallback?.data || null;
        }

        if (!loaded) {
          throw new Error('Unable to load System Health Report from server.');
        }

        setDoc(loaded);
        checkRealtimeSocket();

        if (loaded.test_job_id) {
          let attempts = 0;
          pollTimerRef.current = window.setInterval(async () => {
            if (!mountedRef.current) {
              clearPoll();
              return;
            }
            attempts += 1;
            try {
              const stRes = await apiRequest(
                '/api/method/frappe.desk.doctype.system_health_report.system_health_report.get_job_status',
                {
                  method: 'POST',
                  body: { job_id: loaded.test_job_id },
                }
              );
              const status = stRes?.message;
              if (status && mountedRef.current) {
                setDoc((prev) => (prev ? { ...prev, background_jobs_check: status } : prev));
              }
              if (['finished', 'failed'].includes(status) || attempts >= 10) {
                clearPoll();
              }
            } catch {
              if (attempts >= 10) clearPoll();
            }
          }, 1500);
        }
      } catch (err) {
        setError(
          err?.message ||
            'System Health Report is only available for System Manager accounts.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [checkRealtimeSocket]
  );

  useEffect(() => {
    loadHealth();
    return () => clearPoll();
  }, [loadHealth]);

  useLiveSync((detail) => {
    if (!detail?.silent) loadHealth({ silent: true });
  });

  const handleCopyActiveUsers = async () => {
    const txt = doc?.last_10_active_users || '';
    if (!txt) return;
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedUsers(true);
      window.setTimeout(() => setCopiedUsers(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const evalFailed = (key) => {
    if (!doc) return false;
    const val = doc[key];
    switch (key) {
      case 'scheduler_status':
        return String(val || '').toLowerCase() !== 'active';
      case 'background_jobs_check':
        return String(val || '').toLowerCase() !== 'finished';
      case 'total_background_workers':
        return Number(val || 0) === 0;
      case 'binary_logging':
        return String(val || '').toLowerCase() !== 'on';
      case 'socketio_ping_check':
        return val !== 'Pass';
      case 'socketio_transport_mode':
        return String(val || '').toLowerCase() !== 'websocket';
      case 'onsite_backups':
        return Number(val || 0) === 0;
      case 'failed_logins':
        return Number(val || 0) > Number(doc.total_users || 0);
      case 'total_errors':
        return Number(val || 0) > 50;
      case 'unhandled_emails':
        return (
          Number(val || 0) > 3 &&
          Number(doc.handled_emails || 0) > 3 &&
          Number(val || 0) / Number(doc.handled_emails || 1) > 0.05
        );
      case 'failed_emails':
        return (
          Number(val || 0) > 3 &&
          Number(doc.total_outgoing_emails || 0) > 3 &&
          Number(val || 0) / Number(doc.total_outgoing_emails || 1) > 0.05
        );
      case 'pending_emails':
        return (
          Number(val || 0) > 3 &&
          Number(doc.total_outgoing_emails || 0) > 3 &&
          Number(val || 0) / Number(doc.total_outgoing_emails || 1) > 0.1
        );
      case 'oldest_unscheduled_job':
        return Boolean(val);
      default:
        return false;
    }
  };

  return (
    <AppShell title={t('systemHealth.title')} activeModule="system">
      <div className="shr-page">
        <div className="shr-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 className="shr-page-title">{t('systemHealth.title')}</h2>
            <span className="badge badge-neutral">{t('systemHealth.diagnostic')}</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={loading || refreshing}
            onClick={() => loadHealth({ silent: true })}
          >
            <RefreshCw size={14} className={refreshing ? 'spin' : undefined} />
            <span>{t('common.refresh')}</span>
          </button>
        </div>

        {loading ? (
          <AkurenLoader size="md" label={t('systemHealth.title')} />
        ) : error ? (
          <div className="erp-card stack-sm" style={{ padding: 24, textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--akuren-maroon)' }}>
              <ShieldAlert size={32} />
            </div>
            <strong>{t('systemHealth.unableToLoad')}</strong>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{error}</div>
          </div>
        ) : doc ? (
          <div className="shr-sheet">
            {/* Background Jobs */}
            <section className="shr-section shr-section-first">
              <h3 className="shr-section-title">{t('systemHealth.backgroundJobs')}</h3>
              <div className="shr-2col">
                <HealthMetric
                  label={t('systemHealth.totalWorkers')}
                  value={fmtInt(doc.total_background_workers)}
                  isFailed={evalFailed('total_background_workers')}
                  onClick={() => navigate('/doctype/RQ%20Worker')}
                />
                <HealthMetric
                  label={t('systemHealth.bgJobsCheck')}
                  value={translateErpLabel(doc.background_jobs_check || '—', i18n.language)}
                  isFailed={evalFailed('background_jobs_check')}
                />
              </div>

              <div className="shr-2col" style={{ marginTop: 14 }}>
                <HealthTable
                  title={t('systemHealth.queueStatus')}
                  noColLabel={t('systemHealth.noCol')}
                  emptyText={t('systemHealth.noData')}
                  columns={[
                    { key: 'queue', label: t('systemHealth.queue') },
                    {
                      key: 'pending_jobs',
                      label: t('systemHealth.pendingJobs'),
                      align: 'right',
                      format: (v) => fmtInt(v),
                      isFailed: (v) => Number(v || 0) > 50,
                    },
                  ]}
                  rows={doc.queue_status}
                />
                <HealthTable
                  title={t('systemHealth.bgWorkers')}
                  noColLabel={t('systemHealth.noCol')}
                  emptyText={t('systemHealth.noData')}
                  columns={[
                    { key: 'queues', label: t('systemHealth.queues') },
                    { key: 'count', label: t('systemHealth.count'), align: 'right', format: (v) => fmtInt(v) },
                    {
                      key: 'utilization',
                      label: t('systemHealth.utilization'),
                      align: 'right',
                      format: (v) => fmtPercent(v),
                      isFailed: (v) => Number(v || 0) > 70,
                    },
                    {
                      key: 'failed_jobs',
                      label: t('systemHealth.failedJobs'),
                      align: 'right',
                      format: (v) => fmtInt(v),
                      isFailed: (v) => Number(v || 0) > 50,
                    },
                  ]}
                  rows={doc.background_workers}
                />
              </div>
            </section>

            {/* Scheduler */}
            <section className="shr-section">
              <h3 className="shr-section-title">{t('systemHealth.scheduler')}</h3>
              <div className="shr-2col">
                <HealthMetric
                  label={t('systemHealth.schedulerStatus')}
                  value={translateErpLabel(doc.scheduler_status || '—', i18n.language)}
                  isFailed={evalFailed('scheduler_status')}
                />
                {doc.oldest_unscheduled_job && (
                  <HealthMetric
                    label={t('systemHealth.oldestUnscheduledJob')}
                    value={doc.oldest_unscheduled_job}
                    isFailed={evalFailed('oldest_unscheduled_job')}
                    onClick={() =>
                      navigate(`/doctype/Scheduled%20Job%20Type/${encodeURIComponent(doc.oldest_unscheduled_job)}`)
                    }
                  />
                )}
              </div>

              {Array.isArray(doc.failing_scheduled_jobs) && doc.failing_scheduled_jobs.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <HealthTable
                    title={t('systemHealth.failingScheduledJobs')}
                    noColLabel={t('systemHealth.noCol')}
                    emptyText={t('systemHealth.noData')}
                    columns={[
                      { key: 'scheduled_job_type', label: t('systemHealth.scheduledJobType') },
                      {
                        key: 'failure_rate',
                        label: t('systemHealth.failureRate'),
                        align: 'right',
                        format: (v) => fmtPercent(v),
                        isFailed: (v) => Number(v || 0) > 10,
                      },
                    ]}
                    rows={doc.failing_scheduled_jobs}
                  />
                </div>
              )}
            </section>

            {/* Database */}
            <section className="shr-section">
              <h3 className="shr-section-title">{t('systemHealth.database')}</h3>
              <div className="shr-2col">
                <div className="shr-col-stack">
                  <HealthMetric label={t('systemHealth.databaseLabel')} value={doc.database} />
                  <HealthMetric label={t('systemHealth.dbVersion')} value={doc.database_version} />
                  <HealthMetric label={t('systemHealth.storageUsageMb')} value={fmtFloat3(doc.db_storage_usage)} />
                </div>
                <HealthTable
                  title={t('systemHealth.storageUsageByTable')}
                  noColLabel={t('systemHealth.noCol')}
                  emptyText={t('systemHealth.noData')}
                  columns={[
                    { key: 'table', label: t('systemHealth.table') },
                    {
                      key: 'size',
                      label: t('systemHealth.sizeMb'),
                      align: 'right',
                      format: (v) => fmtFloat3(v),
                    },
                  ]}
                  rows={doc.top_db_tables}
                />
              </div>
            </section>

            {/* MariaDB Variables */}
            <section className="shr-section">
              <h3 className="shr-section-title">{t('systemHealth.mariadbVariables')}</h3>
              <div className="shr-2col">
                <HealthMetric label={t('systemHealth.bufferpoolSize')} value={doc.bufferpool_size} />
                <HealthMetric
                  label={t('systemHealth.binaryLogging')}
                  value={doc.binary_logging}
                  isFailed={evalFailed('binary_logging')}
                />
              </div>
            </section>

            {/* Cache */}
            <section className="shr-section">
              <h3 className="shr-section-title">{t('systemHealth.cache')}</h3>
              <div className="shr-2col">
                <HealthMetric label={t('systemHealth.numberOfKeys')} value={fmtInt(doc.cache_keys)} />
                <HealthMetric label={t('systemHealth.memoryUsage')} value={doc.cache_memory_usage} />
              </div>
            </section>

            {/* Realtime (SocketIO) */}
            <section className="shr-section">
              <h3 className="shr-section-title">{t('systemHealth.realtimeSocket')}</h3>
              <div className="shr-2col">
                <HealthMetric
                  label={t('systemHealth.socketPingCheck')}
                  value={translateErpLabel(doc.socketio_ping_check || 'Fail', i18n.language)}
                  isFailed={evalFailed('socketio_ping_check')}
                />
                <HealthMetric
                  label={t('systemHealth.socketTransportMode')}
                  value={doc.socketio_transport_mode || '—'}
                  isFailed={evalFailed('socketio_transport_mode')}
                />
              </div>
            </section>

            {/* File Storage */}
            <section className="shr-section">
              <h3 className="shr-section-title">{t('systemHealth.fileStorage')}</h3>
              <div className="shr-2col">
                <HealthMetric label={t('systemHealth.publicFilesMb')} value={fmtFloat3(doc.public_files_size)} />
                <HealthMetric label={t('systemHealth.privateFilesMb')} value={fmtFloat3(doc.private_files_size)} />
              </div>
            </section>

            {/* Backups */}
            <section className="shr-section">
              <h3 className="shr-section-title">{t('systemHealth.backups')}</h3>
              <div className="shr-2col">
                <HealthMetric
                  label={t('systemHealth.onsiteBackups')}
                  value={fmtInt(doc.onsite_backups)}
                  isFailed={evalFailed('onsite_backups')}
                />
                <HealthMetric label={t('systemHealth.backupsMb')} value={fmtFloat3(doc.backups_size)} />
              </div>
            </section>

            {/* Users */}
            <section className="shr-section">
              <h3 className="shr-section-title">{t('systemHealth.users')}</h3>
              <div className="shr-2col">
                <div className="shr-col-stack">
                  <HealthMetric
                    label={t('systemHealth.totalUsers')}
                    value={fmtInt(doc.total_users)}
                    onClick={() => navigate('/doctype/User')}
                  />
                  <HealthMetric label={t('systemHealth.newUsers30')} value={fmtInt(doc.new_users)} />
                  <HealthMetric
                    label={t('systemHealth.failedLogins30')}
                    value={fmtInt(doc.failed_logins)}
                    isFailed={evalFailed('failed_logins')}
                    onClick={() => navigate('/doctype/Activity%20Log')}
                  />
                  <HealthMetric label={t('systemHealth.activeSessions')} value={fmtInt(doc.active_sessions)} />
                </div>

                <div className="shr-field">
                  <div className="shr-field-label">{t('systemHealth.last10ActiveUsers')}</div>
                  <div className="shr-code-box">
                    <button
                      type="button"
                      className="shr-copy-btn"
                      onClick={handleCopyActiveUsers}
                      title={t('systemHealth.copyUsers')}
                    >
                      {copiedUsers ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
                    </button>
                    <pre className="shr-code-pre">{doc.last_10_active_users || '—'}</pre>
                  </div>
                </div>
              </div>
            </section>

            {/* Emails */}
            <section className="shr-section">
              <h3 className="shr-section-title">{t('systemHealth.emails')}</h3>
              <div className="shr-2col">
                <div className="shr-col-stack">
                  <div className="shr-subsection-title">{t('systemHealth.outgoingEmails')}</div>
                  <HealthMetric
                    label={t('systemHealth.totalOutgoingEmails')}
                    value={fmtInt(doc.total_outgoing_emails)}
                    onClick={() => navigate('/doctype/Email%20Queue')}
                  />
                  <HealthMetric
                    label={t('systemHealth.pendingEmails')}
                    value={fmtInt(doc.pending_emails)}
                    isFailed={evalFailed('pending_emails')}
                  />
                  <HealthMetric
                    label={t('systemHealth.failedEmails')}
                    value={fmtInt(doc.failed_emails)}
                    isFailed={evalFailed('failed_emails')}
                  />
                </div>

                <div className="shr-col-stack">
                  <div className="shr-subsection-title">{t('systemHealth.incomingEmails')}</div>
                  <HealthMetric label={t('systemHealth.handledEmails')} value={fmtInt(doc.handled_emails)} />
                  <HealthMetric
                    label={t('systemHealth.unhandledEmails')}
                    value={fmtInt(doc.unhandled_emails)}
                    isFailed={evalFailed('unhandled_emails')}
                  />
                </div>
              </div>
            </section>

            {/* Errors */}
            <section className="shr-section">
              <h3 className="shr-section-title">{t('systemHealth.errors')}</h3>
              <div className="shr-2col">
                <HealthMetric
                  label={t('systemHealth.totalErrors1d')}
                  value={fmtInt(doc.total_errors)}
                  isFailed={evalFailed('total_errors')}
                  onClick={() => navigate('/doctype/Error%20Log')}
                />
              </div>

              {Array.isArray(doc.top_errors) && doc.top_errors.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <HealthTable
                    title={t('systemHealth.topErrors')}
                    noColLabel={t('systemHealth.noCol')}
                    emptyText={t('systemHealth.noData')}
                    columns={[
                      { key: 'title', label: translateErpLabel('Title', i18n.language) },
                      {
                        key: 'occurrences',
                        label: t('systemHealth.occurrences'),
                        align: 'right',
                        format: (v) => fmtInt(v),
                        isFailed: (v) => Number(v || 0) > 10,
                      },
                    ]}
                    rows={doc.top_errors}
                  />
                </div>
              )}
            </section>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
