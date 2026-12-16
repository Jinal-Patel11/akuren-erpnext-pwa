import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Copy, RefreshCw, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import { apiRequest } from '../api/client';
import { useLiveSync } from '../hooks/useLiveSync';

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

function HealthTable({ title, columns, rows, emptyText = 'No Data' }) {
  return (
    <div className="shr-table-block">
      {title && <div className="shr-field-label" style={{ marginBottom: 6 }}>{title}</div>}
      <div className="shr-table-wrap">
        <table className="shr-table">
          <thead>
            <tr>
              <th style={{ width: 34 }}>No.</th>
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
  const { t } = useTranslation();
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
    <AppShell title="System Health Report" activeModule="system">
      <div className="shr-page">
        <div className="shr-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 className="shr-page-title">System Health Report</h2>
            <span className="badge badge-neutral">Diagnostic</span>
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
          <AkurenLoader size="md" label="System Health Report" />
        ) : error ? (
          <div className="erp-card stack-sm" style={{ padding: 24, textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--akuren-maroon)' }}>
              <ShieldAlert size={32} />
            </div>
            <strong>Unable to Load System Health Report</strong>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{error}</div>
          </div>
        ) : doc ? (
          <div className="shr-sheet">
            {/* Background Jobs */}
            <section className="shr-section shr-section-first">
              <h3 className="shr-section-title">Background Jobs</h3>
              <div className="shr-2col">
                <HealthMetric
                  label="Total Background Workers"
                  value={fmtInt(doc.total_background_workers)}
                  isFailed={evalFailed('total_background_workers')}
                  onClick={() => navigate('/doctype/RQ%20Worker')}
                />
                <HealthMetric
                  label="Background Jobs Check"
                  value={doc.background_jobs_check || '—'}
                  isFailed={evalFailed('background_jobs_check')}
                />
              </div>

              <div className="shr-2col" style={{ marginTop: 14 }}>
                <HealthTable
                  title="Queue Status"
                  columns={[
                    { key: 'queue', label: 'Queue' },
                    {
                      key: 'pending_jobs',
                      label: 'Pending Jobs',
                      align: 'right',
                      format: (v) => fmtInt(v),
                      isFailed: (v) => Number(v || 0) > 50,
                    },
                  ]}
                  rows={doc.queue_status}
                />
                <HealthTable
                  title="Background Workers"
                  columns={[
                    { key: 'queues', label: 'Queues' },
                    { key: 'count', label: 'Count', align: 'right', format: (v) => fmtInt(v) },
                    {
                      key: 'utilization',
                      label: 'Utilization',
                      align: 'right',
                      format: (v) => fmtPercent(v),
                      isFailed: (v) => Number(v || 0) > 70,
                    },
                    {
                      key: 'failed_jobs',
                      label: 'Failed Jobs',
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
              <h3 className="shr-section-title">Scheduler</h3>
              <div className="shr-2col">
                <HealthMetric
                  label="Scheduler Status"
                  value={doc.scheduler_status || '—'}
                  isFailed={evalFailed('scheduler_status')}
                />
                {doc.oldest_unscheduled_job && (
                  <HealthMetric
                    label="Oldest Unscheduled Job"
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
                    title="Failing Scheduled Jobs (last 7 days)"
                    columns={[
                      { key: 'scheduled_job_type', label: 'Scheduled Job Type' },
                      {
                        key: 'failure_rate',
                        label: 'Failure Rate',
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
              <h3 className="shr-section-title">Database</h3>
              <div className="shr-2col">
                <div className="shr-col-stack">
                  <HealthMetric label="Database" value={doc.database} />
                  <HealthMetric label="Database Version" value={doc.database_version} />
                  <HealthMetric label="Storage Usage (MB)" value={fmtFloat3(doc.db_storage_usage)} />
                </div>
                <HealthTable
                  title="Storage Usage By Table"
                  columns={[
                    { key: 'table', label: 'Table' },
                    {
                      key: 'size',
                      label: 'Size (MB)',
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
              <h3 className="shr-section-title">MariaDB Variables</h3>
              <div className="shr-2col">
                <HealthMetric label="Bufferpool Size" value={doc.bufferpool_size} />
                <HealthMetric
                  label="Binary Logging"
                  value={doc.binary_logging}
                  isFailed={evalFailed('binary_logging')}
                />
              </div>
            </section>

            {/* Cache */}
            <section className="shr-section">
              <h3 className="shr-section-title">Cache</h3>
              <div className="shr-2col">
                <HealthMetric label="Number of keys" value={fmtInt(doc.cache_keys)} />
                <HealthMetric label="Memory Usage" value={doc.cache_memory_usage} />
              </div>
            </section>

            {/* Realtime (SocketIO) */}
            <section className="shr-section">
              <h3 className="shr-section-title">Realtime (SocketIO)</h3>
              <div className="shr-2col">
                <HealthMetric
                  label="SocketIO Ping Check"
                  value={doc.socketio_ping_check || 'Fail'}
                  isFailed={evalFailed('socketio_ping_check')}
                />
                <HealthMetric
                  label="SocketIO Transport Mode"
                  value={doc.socketio_transport_mode || '—'}
                  isFailed={evalFailed('socketio_transport_mode')}
                />
              </div>
            </section>

            {/* File Storage */}
            <section className="shr-section">
              <h3 className="shr-section-title">File Storage</h3>
              <div className="shr-2col">
                <HealthMetric label="Public Files (MB)" value={fmtFloat3(doc.public_files_size)} />
                <HealthMetric label="Private Files (MB)" value={fmtFloat3(doc.private_files_size)} />
              </div>
            </section>

            {/* Backups */}
            <section className="shr-section">
              <h3 className="shr-section-title">Backups</h3>
              <div className="shr-2col">
                <HealthMetric
                  label="Number of onsite backups"
                  value={fmtInt(doc.onsite_backups)}
                  isFailed={evalFailed('onsite_backups')}
                />
                <HealthMetric label="Backups (MB)" value={fmtFloat3(doc.backups_size)} />
              </div>
            </section>

            {/* Users */}
            <section className="shr-section">
              <h3 className="shr-section-title">Users</h3>
              <div className="shr-2col">
                <div className="shr-col-stack">
                  <HealthMetric
                    label="Total Users"
                    value={fmtInt(doc.total_users)}
                    onClick={() => navigate('/doctype/User')}
                  />
                  <HealthMetric label="New Users (Last 30 days)" value={fmtInt(doc.new_users)} />
                  <HealthMetric
                    label="Failed Logins (Last 30 days)"
                    value={fmtInt(doc.failed_logins)}
                    isFailed={evalFailed('failed_logins')}
                    onClick={() => navigate('/doctype/Activity%20Log')}
                  />
                  <HealthMetric label="Active Sessions" value={fmtInt(doc.active_sessions)} />
                </div>

                <div className="shr-field">
                  <div className="shr-field-label">Last 10 active users</div>
                  <div className="shr-code-box">
                    <button
                      type="button"
                      className="shr-copy-btn"
                      onClick={handleCopyActiveUsers}
                      title="Copy active users"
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
              <h3 className="shr-section-title">Emails</h3>
              <div className="shr-2col">
                <div className="shr-col-stack">
                  <div className="shr-subsection-title">Outgoing Emails (Last 7 days)</div>
                  <HealthMetric
                    label="Total Outgoing Emails"
                    value={fmtInt(doc.total_outgoing_emails)}
                    onClick={() => navigate('/doctype/Email%20Queue')}
                  />
                  <HealthMetric
                    label="Pending Emails"
                    value={fmtInt(doc.pending_emails)}
                    isFailed={evalFailed('pending_emails')}
                  />
                  <HealthMetric
                    label="Failed Emails"
                    value={fmtInt(doc.failed_emails)}
                    isFailed={evalFailed('failed_emails')}
                  />
                </div>

                <div className="shr-col-stack">
                  <div className="shr-subsection-title">Incoming Emails (Last 7 days)</div>
                  <HealthMetric label="Handled Emails" value={fmtInt(doc.handled_emails)} />
                  <HealthMetric
                    label="Unhandled Emails"
                    value={fmtInt(doc.unhandled_emails)}
                    isFailed={evalFailed('unhandled_emails')}
                  />
                </div>
              </div>
            </section>

            {/* Errors */}
            <section className="shr-section">
              <h3 className="shr-section-title">Errors</h3>
              <div className="shr-2col">
                <HealthMetric
                  label="Total Errors (last 1 day)"
                  value={fmtInt(doc.total_errors)}
                  isFailed={evalFailed('total_errors')}
                  onClick={() => navigate('/doctype/Error%20Log')}
                />
              </div>

              {Array.isArray(doc.top_errors) && doc.top_errors.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <HealthTable
                    title="Top Errors"
                    columns={[
                      { key: 'title', label: 'Title' },
                      {
                        key: 'occurrences',
                        label: 'Occurrences',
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
