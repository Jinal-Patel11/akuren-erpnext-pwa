import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ExternalLink, Search, Shield } from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import LinkPickerModal from '../components/LinkPickerModal';
import { getAllSystemRoles, getRolePermInfo } from '../api/users';
import { translateErpLabel } from '../utils/erpLabels';

export default function PermissionManagerPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [roles, setRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState('');
  const [selectedDoctype, setSelectedDoctype] = useState(() => searchParams.get('doctype') || '');
  const [perms, setPerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dtPickerOpen, setDtPickerOpen] = useState(false);

  useEffect(() => {
    const dtParam = searchParams.get('doctype');
    if (dtParam) setSelectedDoctype(dtParam);
  }, [searchParams]);

  useEffect(() => {
    const roleParam = searchParams.get('role');
    getAllSystemRoles()
      .then((list) => {
        setRoles(list);
        if (roleParam && list.includes(roleParam)) setSelectedRole(roleParam);
        else if (roleParam) setSelectedRole(roleParam);
        else if (list.includes('Stock User')) setSelectedRole('Stock User');
        else if (list.length > 0) setSelectedRole(list[0]);
      })
      .finally(() => setLoading(false));
  }, [searchParams]);

  useEffect(() => {
    if (!selectedRole) return;
    setLoading(true);
    getRolePermInfo(selectedRole)
      .then(setPerms)
      .catch(() => setPerms([]))
      .finally(() => setLoading(false));
  }, [selectedRole]);

  const filteredPerms = selectedDoctype
    ? perms.filter((p) => String(p.parent || '').toLowerCase().includes(selectedDoctype.toLowerCase()))
    : perms;

  return (
    <AppShell title={t('permManager.title')} subtitle={t('permManager.subtitle')} showBack activeModule="setup">
      <div className="stack-md">
        <div className="erp-card erp-card-amber stack-sm">
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Shield size={18} color="var(--akuren-maroon)" />
              <strong style={{ fontSize: 16 }}>{t('permManager.title')}</strong>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigate('/doctype/Custom%20DocPerm')}
              >
                <ExternalLink size={14} /> {t('permManager.customDocPerm')}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => navigate('/doctype/User%20Permission')}
              >
                {t('permManager.userPermissions')}
              </button>
            </div>
          </div>

          <div className="grid-2">
            <div>
              <label className="form-label">{t('permManager.selectRole')}</label>
              <select
                className="form-select"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
              >
                {roles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label">{t('permManager.filterDocType')}</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  className="form-input"
                  value={selectedDoctype}
                  onChange={(e) => setSelectedDoctype(e.target.value)}
                  placeholder={t('permManager.allDocTypes')}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setDtPickerOpen(true)}
                >
                  <Search size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {loading ? (
          <AkurenLoader size="md" label={t('permManager.loading')} />
        ) : filteredPerms.length === 0 ? (
          <div className="erp-card center-state">{t('permManager.noPermissions')}</div>
        ) : (
          <div className="erp-card frappe-table-scroll" style={{ padding: 0 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--bg-subtle)', borderBottom: '1px solid var(--border-color)' }}>
                  <th style={{ textAlign: 'left', padding: '10px 12px' }}>{t('permManager.doctype')}</th>
                  <th style={{ padding: '10px 8px' }}>{t('permManager.level')}</th>
                  <th style={{ padding: '10px 8px' }}>{t('permManager.read')}</th>
                  <th style={{ padding: '10px 8px' }}>{t('permManager.write')}</th>
                  <th style={{ padding: '10px 8px' }}>{t('permManager.create')}</th>
                  <th style={{ padding: '10px 8px' }}>{t('permManager.delete')}</th>
                  <th style={{ padding: '10px 8px' }}>{t('permManager.submit')}</th>
                  <th style={{ padding: '10px 8px' }}>{t('permManager.cancel')}</th>
                  <th style={{ padding: '10px 8px' }}>{t('permManager.report')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredPerms.map((p, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '8px 12px', fontWeight: 600 }}>
                      <button
                        type="button"
                        onClick={() => navigate(`/doctype/${encodeURIComponent(p.parent)}`)}
                        style={{ background: 'none', border: 'none', color: 'var(--akuren-maroon)', cursor: 'pointer', padding: 0, fontWeight: 600 }}
                      >
                        {translateErpLabel(p.parent, i18n.language)}
                      </button>
                    </td>
                    <td style={{ textAlign: 'center' }}>{p.permlevel ?? 0}</td>
                    <td style={{ textAlign: 'center' }}>{p.read ? '✓' : '—'}</td>
                    <td style={{ textAlign: 'center' }}>{p.write ? '✓' : '—'}</td>
                    <td style={{ textAlign: 'center' }}>{p.create ? '✓' : '—'}</td>
                    <td style={{ textAlign: 'center' }}>{p.delete ? '✓' : '—'}</td>
                    <td style={{ textAlign: 'center' }}>{p.submit ? '✓' : '—'}</td>
                    <td style={{ textAlign: 'center' }}>{p.cancel ? '✓' : '—'}</td>
                    <td style={{ textAlign: 'center' }}>{p.report ? '✓' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <LinkPickerModal
        isOpen={dtPickerOpen}
        targetDoctype="DocType"
        label={t('permManager.selectDocType')}
        onClose={() => setDtPickerOpen(false)}
        onSelect={(val) => {
          setSelectedDoctype(val || '');
          setDtPickerOpen(false);
        }}
      />
    </AppShell>
  );
}
