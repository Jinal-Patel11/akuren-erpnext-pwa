import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, FileText, Lock, Settings } from 'lucide-react';
import AppShell from '../components/AppShell';
import { ERP_MODULES } from '../config/erpModules';
import { useAuth } from '../hooks/useAuth';
import {
  getPermittedModules,
  isModulePermitted,
  resolveModuleWithPermissions,
} from '../api/permissions';
import { translateErpLabel } from '../utils/erpLabels';

export default function ModuleHomePage() {
  const { moduleId } = useParams();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { permissions } = useAuth();

  const permittedList = getPermittedModules(ERP_MODULES, permissions);
  const rawMod = ERP_MODULES.find((m) => m.id === moduleId) || permittedList[0] || ERP_MODULES[0];
  const allowed = rawMod ? isModulePermitted(rawMod.id, permissions) : false;
  const mod = rawMod ? resolveModuleWithPermissions(rawMod, permissions) : null;

  if (!allowed || !mod) {
    return (
      <AppShell title={t('desk.permissionDenied')} subtitle={translateErpLabel(moduleId, i18n.language)}>
        <div className="erp-card stack-sm" style={{ padding: 24, textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--akuren-maroon)' }}>
            <Lock size={34} />
          </div>
          <strong style={{ fontSize: 16 }}>{t('desk.notPermitted')}</strong>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            {t('desk.notPermittedDesc')} <strong>{translateErpLabel(moduleId, i18n.language)}</strong>.
          </div>
          <div>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/')}>
              {t('desk.goToHome')}
            </button>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title={translateErpLabel(mod.label, i18n.language)} subtitle={translateErpLabel(mod.description, i18n.language)} activeModule={mod.id}>
      <div className="stack-md">
        <div className="erp-card erp-card-amber">
          <div className="row-between">
            <div>
              <h2 style={{ margin: 0, fontSize: 18 }}>{translateErpLabel(mod.label, i18n.language)}</h2>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                {translateErpLabel(mod.description, i18n.language)}
              </div>
            </div>
          </div>
        </div>

        {(mod.groups || []).map((grp) => (
          <div key={grp.title} className="erp-card">
            <div className="section-header">
              <h3 className="section-title">{translateErpLabel(grp.title, i18n.language)}</h3>
            </div>
            <div className="grid-auto">
              {grp.items.map((item) => (
                <button
                  key={item.route + item.label}
                  type="button"
                  onClick={() => navigate(item.route)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '11px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-subtle)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    minHeight: 48,
                  }}
                >
                  {item.isSingle ? (
                    <Settings size={17} color="var(--akuren-maroon)" />
                  ) : (
                    <FileText size={17} color="var(--akuren-maroon)" />
                  )}
                  <span style={{ flex: 1, fontSize: 13.5, fontWeight: 600 }}>
                    {translateErpLabel(item.label, i18n.language)}
                  </span>
                  <ArrowRight size={14} color="var(--text-muted)" />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
