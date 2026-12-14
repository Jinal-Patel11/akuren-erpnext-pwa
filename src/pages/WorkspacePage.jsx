import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, BarChart3, FileText, FolderOpen, RefreshCw, Zap } from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import { deskRouteForLink, fetchWorkspacePage } from '../api/workspace';
import { listDocs } from '../api/doctype';
import { ERP_MODULES } from '../config/erpModules';
import { translateErpLabel } from '../utils/erpLabels';
import { useLiveSync } from '../hooks/useLiveSync';

function QuickListBlock({ ql, navigate }) {
  const { t, i18n } = useTranslation();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!ql?.document_type) {
      setLoading(false);
      return;
    }
    let filters = [];
    try {
      if (ql.quick_list_filter) {
        const parsed = JSON.parse(ql.quick_list_filter);
        if (Array.isArray(parsed)) filters = parsed;
      }
    } catch {
      filters = [];
    }
    listDocs(ql.document_type, { fields: ['name', 'modified'], filters, limit: 5 })
      .then((list) => {
        if (active) setRows(list);
      })
      .catch(() => {
        if (active) setRows([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ql]);

  return (
    <div className="erp-card">
      <div className="section-header">
        <h3 className="section-title">
          {translateErpLabel(ql.label || ql.document_type, i18n.language)}
        </h3>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => navigate(`/doctype/${encodeURIComponent(ql.document_type)}`)}
        >
          {t('common.viewList')}
        </button>
      </div>
      {loading ? (
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t('common.loading')}</div>
      ) : rows.length === 0 ? (
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t('common.noRecords')}</div>
      ) : (
        <div className="stack-sm">
          {rows.map((r) => (
            <button
              key={r.name}
              type="button"
              className="sidebar-link"
              style={{ border: '1px solid var(--border-color)' }}
              onClick={() =>
                navigate(
                  `/doctype/${encodeURIComponent(ql.document_type)}/${encodeURIComponent(r.name)}`
                )
              }
            >
              <span style={{ flex: 1, fontWeight: 600 }}>{r.name}</span>
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                {String(r.modified || '').slice(0, 10)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function WorkspacePage() {
  const { slug, sub } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const effectiveSlug = sub && sub !== 'home' ? sub : slug || 'home';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadWorkspace = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const page = await fetchWorkspacePage(effectiveSlug);
      setData(page);
    } catch (err) {
      setError(err?.message || 'Unable to load workspace');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, [effectiveSlug]);

  useLiveSync((detail) => {
    loadWorkspace({ silent: Boolean(detail?.silent) });
  });

  const fallbackMod =
    ERP_MODULES.find((m) => m.id === effectiveSlug || m.label.toLowerCase() === effectiveSlug) ||
    null;

  const rawTitle = data?.workspace?.title || fallbackMod?.label || effectiveSlug;
  const title = translateErpLabel(rawTitle, i18n.language);

  return (
    <AppShell title={title} subtitle={`${translateErpLabel('Workspace', i18n.language)} / ${title}`}>
      <div className="stack-md">
        <div className="erp-card erp-card-amber row-between">
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>{title}</h2>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
              {t('desk.liveWorkspace')}
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadWorkspace}>
            <RefreshCw size={15} />
            <span>{t('common.refresh')}</span>
          </button>
        </div>

        {error && <div className="banner banner-danger">{error}</div>}

        {loading ? (
          <AkurenLoader size="md" label={title} />
        ) : data ? (
          <>
            {data.shortcuts?.length > 0 && (
              <div className="erp-card">
                <div className="section-header">
                  <h3 className="section-title">{t('dashboard.shortcuts')}</h3>
                </div>
                <div className="grid-auto">
                  {data.shortcuts.map((sc, i) => (
                    <button
                      key={`${sc.label}-${i}`}
                      type="button"
                      onClick={() => navigate(deskRouteForLink(sc))}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 12px',
                        borderRadius: 8,
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-subtle)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        minHeight: 46,
                      }}
                    >
                      <Zap size={16} color="var(--akuren-maroon)" />
                      <span style={{ flex: 1, fontSize: 13.5, fontWeight: 600 }}>
                        {translateErpLabel(sc.label || sc.link_to, i18n.language)}
                      </span>
                      <ArrowRight size={14} color="var(--text-muted)" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {data.quickLists?.length > 0 && (
              <div className="grid-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
                {data.quickLists.map((ql, idx) => (
                  <QuickListBlock key={`${ql.document_type}-${idx}`} ql={ql} navigate={navigate} />
                ))}
              </div>
            )}

            {data.cards?.length > 0 && (
              <div className="grid-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))' }}>
                {data.cards.map((card, cIdx) => (
                  <div key={`${card.label}-${cIdx}`} className="erp-card">
                    <div className="section-header">
                      <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <FolderOpen size={15} color="var(--akuren-maroon)" />
                        <span>{translateErpLabel(card.label, i18n.language)}</span>
                      </h3>
                    </div>
                    <div className="stack-sm">
                      {(card.links || []).map((lnk, lIdx) => {
                        const isRep = String(lnk.type || lnk.link_type || '').toLowerCase() === 'report';
                        return (
                          <button
                            key={`${lnk.label}-${lIdx}`}
                            type="button"
                            className="sidebar-link"
                            style={{ border: '1px solid var(--border-color)' }}
                            onClick={() => navigate(deskRouteForLink(lnk))}
                          >
                            {isRep ? (
                              <BarChart3 size={15} color="var(--akuren-maroon)" />
                            ) : (
                              <FileText size={15} color="var(--akuren-maroon)" />
                            )}
                            <span style={{ flex: 1, fontSize: 13 }}>
                              {translateErpLabel(lnk.label || lnk.link_to, i18n.language)}
                            </span>
                            <ArrowRight size={13} color="var(--text-muted)" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : fallbackMod ? (
          (fallbackMod.groups || []).map((grp) => (
            <div key={grp.title} className="erp-card">
              <div className="section-header">
                <h3 className="section-title">{translateErpLabel(grp.title, i18n.language)}</h3>
              </div>
              <div className="grid-auto">
                {grp.items.map((item) => (
                  <button
                    key={item.route}
                    type="button"
                    className="sidebar-link"
                    style={{ border: '1px solid var(--border-color)' }}
                    onClick={() => navigate(item.route)}
                  >
                    <FileText size={15} color="var(--akuren-maroon)" />
                    <span style={{ flex: 1 }}>{translateErpLabel(item.label, i18n.language)}</span>
                    <ArrowRight size={14} />
                  </button>
                ))}
              </div>
            </div>
          ))
        ) : (
          <div className="erp-card center-state">Workspace not found</div>
        )}
      </div>
    </AppShell>
  );
}
