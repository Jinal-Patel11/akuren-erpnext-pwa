import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Trash2, X } from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import { listDocs } from '../api/doctype';
import {
  addPermissionRule,
  getAllSystemRoles,
  getPermissionManagerLists,
  getPermissionManagerRules,
  removePermissionRule,
  updatePermissionRule,
} from '../api/users';
import { translateErpLabel } from '../utils/erpLabels';

const PERM_RIGHTS_ORDER = [
  'read',
  'write',
  'create',
  'delete',
  'submit',
  'cancel',
  'amend',
  'print',
  'email',
  'report',
  'import',
  'export',
  'share',
  'mask',
  'select',
];

const PERM_TYPE_GUIDE_KEYS = [
  'select',
  'read',
  'write',
  'create',
  'delete',
  'print',
  'email',
  'report',
  'export',
  'import',
  'share',
  'mask',
];

export default function PermissionManagerPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [roles, setRoles] = useState([]);
  const [doctypes, setDoctypes] = useState([]);
  const [selectedRole, setSelectedRole] = useState(() => searchParams.get('role') || '');
  const [selectedDoctype, setSelectedDoctype] = useState(() => searchParams.get('doctype') || '');
  const [dtQuery, setDtQuery] = useState(() => searchParams.get('doctype') || '');
  const [roleQuery, setRoleQuery] = useState(() => searchParams.get('role') || '');
  const [dtOpen, setDtOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);

  const [perms, setPerms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [savingKey, setSavingKey] = useState('');
  const [error, setError] = useState('');

  const [addRuleModal, setAddRuleModal] = useState(false);
  const [newRuleDt, setNewRuleDt] = useState('');
  const [newRuleRole, setNewRuleRole] = useState('');
  const [newRuleLevel, setNewRuleLevel] = useState('0');
  const [addingRule, setAddingRule] = useState(false);

  const dtRef = useRef(null);
  const roleRef = useRef(null);

  useEffect(() => {
    const dtParam = searchParams.get('doctype') || '';
    const roleParam = searchParams.get('role') || '';
    if (dtParam) {
      setSelectedDoctype(dtParam);
      setDtQuery(dtParam);
    }
    if (roleParam) {
      setSelectedRole(roleParam);
      setRoleQuery(roleParam);
    }
  }, [searchParams]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (dtRef.current && !dtRef.current.contains(e.target)) setDtOpen(false);
      if (roleRef.current && !roleRef.current.contains(e.target)) setRoleOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      getPermissionManagerLists(),
      getAllSystemRoles().catch(() => []),
      listDocs('DocType', { fields: ['name'], filters: [['istable', '=', 0]], limit: 500 }).catch(() => []),
    ]).then(([pmLists, allRolesList, allDtRows]) => {
      if (!active) return;
      const mergedRoles = Array.from(
        new Set([...(pmLists.roles || []), ...(allRolesList || [])])
      ).sort((a, b) => a.localeCompare(b));
      const mergedDts = Array.from(
        new Set([
          ...(pmLists.doctypes || []),
          ...(allDtRows || []).map((d) => d.name).filter(Boolean),
        ])
      ).sort((a, b) => a.localeCompare(b));
      setRoles(mergedRoles);
      setDoctypes(mergedDts);
    });
    return () => {
      active = false;
    };
  }, []);

  const loadRules = useCallback(async () => {
    if (!selectedDoctype && !selectedRole) {
      setPerms([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const list = await getPermissionManagerRules({
        doctype: selectedDoctype,
        role: selectedRole,
      });
      setPerms(list || []);
    } catch (err) {
      setError(err?.message || t('common.loadError'));
      setPerms([]);
    } finally {
      setLoading(false);
    }
  }, [selectedDoctype, selectedRole, t]);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const dtSuggestions = useMemo(() => {
    const q = dtQuery.trim().toLowerCase();
    return q
      ? doctypes.filter((d) => d.toLowerCase().includes(q)).slice(0, 60)
      : doctypes.slice(0, 60);
  }, [doctypes, dtQuery]);

  const roleSuggestions = useMemo(() => {
    const q = roleQuery.trim().toLowerCase();
    return q
      ? roles.filter((r) => r.toLowerCase().includes(q)).slice(0, 60)
      : roles.slice(0, 60);
  }, [roles, roleQuery]);

  const handleTogglePerm = async (rule, ptype) => {
    const nextVal = Number(rule[ptype]) ? 0 : 1;
    const key = `${rule.parent}|${rule.role}|${rule.permlevel ?? 0}|${ptype}`;
    setSavingKey(key);
    setError('');
    setPerms((prev) =>
      prev.map((item) => (item === rule ? { ...item, [ptype]: nextVal } : item))
    );
    try {
      await updatePermissionRule({
        doctype: rule.parent,
        role: rule.role,
        permlevel: rule.permlevel ?? 0,
        ptype,
        value: nextVal,
        if_owner: rule.if_owner ?? 0,
      });
    } catch (err) {
      setError(err?.message || t('common.saveError'));
      await loadRules();
    } finally {
      setSavingKey('');
    }
  };

  const handleDeleteRule = async (rule) => {
    setSavingKey(`del|${rule.parent}|${rule.role}|${rule.permlevel ?? 0}`);
    setError('');
    try {
      await removePermissionRule({
        doctype: rule.parent,
        role: rule.role,
        permlevel: rule.permlevel ?? 0,
        if_owner: rule.if_owner ?? 0,
      });
      await loadRules();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSavingKey('');
    }
  };

  const handleAddRuleSubmit = async (e) => {
    e?.preventDefault();
    if (!newRuleDt || !newRuleRole) return;
    setAddingRule(true);
    setError('');
    try {
      await addPermissionRule({
        parent: newRuleDt,
        role: newRuleRole,
        permlevel: Number(newRuleLevel) || 0,
      });
      setAddRuleModal(false);
      await loadRules();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setAddingRule(false);
    }
  };

  const hasActiveFilter = Boolean(selectedDoctype || selectedRole);

  return (
    <AppShell title={t('permManager.title')} subtitle={t('permManager.subtitle')} showBack activeModule="setup">
      <div className="pm-page">
        {/* Top Bar matching Desk Role Permissions Manager */}
        <div className="pm-header-bar">
          <h2 className="pm-page-title">{t('permManager.title')}</h2>
          <div className="pm-header-actions">
            {hasActiveFilter && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setNewRuleDt(selectedDoctype || '');
                  setNewRuleRole(selectedRole || roles[0] || '');
                  setNewRuleLevel('0');
                  setAddRuleModal(true);
                }}
              >
                {t('permManager.addNewRule')}
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => navigate('/doctype/User%20Permission')}
            >
              {t('permManager.setUserPermissions')}
            </button>
          </div>
        </div>

        <div className="erp-card pm-main-card">
          {/* Two Pill Selectors: Document Type + Roles */}
          <div className="pm-filter-strip">
            <div className="pm-picker-wrap" ref={dtRef}>
              <input
                type="text"
                className="pm-pill-input"
                placeholder={t('permManager.documentType')}
                value={dtQuery}
                onFocus={() => setDtOpen(true)}
                onChange={(e) => {
                  setDtQuery(e.target.value);
                  setDtOpen(true);
                  if (!e.target.value.trim()) setSelectedDoctype('');
                }}
              />
              {dtQuery && (
                <button
                  type="button"
                  className="pm-clear-btn"
                  onClick={() => {
                    setDtQuery('');
                    setSelectedDoctype('');
                  }}
                >
                  <X size={12} />
                </button>
              )}
              {dtOpen && dtSuggestions.length > 0 && (
                <div className="pm-picker-menu">
                  {dtSuggestions.map((dt) => (
                    <button
                      key={dt}
                      type="button"
                      className={`flb-menu-item ${selectedDoctype === dt ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedDoctype(dt);
                        setDtQuery(dt);
                        setDtOpen(false);
                      }}
                    >
                      {translateErpLabel(dt, i18n.language)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="pm-picker-wrap" ref={roleRef}>
              <input
                type="text"
                className="pm-pill-input"
                placeholder={t('permManager.rolesPlaceholder')}
                value={roleQuery}
                onFocus={() => setRoleOpen(true)}
                onChange={(e) => {
                  setRoleQuery(e.target.value);
                  setRoleOpen(true);
                  if (!e.target.value.trim()) setSelectedRole('');
                }}
              />
              {roleQuery && (
                <button
                  type="button"
                  className="pm-clear-btn"
                  onClick={() => {
                    setRoleQuery('');
                    setSelectedRole('');
                  }}
                >
                  <X size={12} />
                </button>
              )}
              {roleOpen && roleSuggestions.length > 0 && (
                <div className="pm-picker-menu">
                  {roleSuggestions.map((rl) => (
                    <button
                      key={rl}
                      type="button"
                      className={`flb-menu-item ${selectedRole === rl ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedRole(rl);
                        setRoleQuery(rl);
                        setRoleOpen(false);
                      }}
                    >
                      {translateErpLabel(rl, i18n.language)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {error && <div className="banner banner-danger" style={{ margin: '0 16px 12px' }}>{error}</div>}

          {/* Empty Start State vs Loaded Rules Matrix */}
          {!hasActiveFilter ? (
            <div className="pm-empty-box">{t('permManager.selectToStart')}</div>
          ) : loading ? (
            <div style={{ padding: '48px 16px' }}>
              <AkurenLoader size="md" label={t('permManager.loading')} />
            </div>
          ) : perms.length === 0 ? (
            <div className="pm-empty-box">{t('permManager.noPermissions')}</div>
          ) : (
            <div className="frappe-table-scroll">
              <table className="pm-rules-table">
                <thead>
                  <tr>
                    <th>{t('permManager.documentType')}</th>
                    <th>{t('permManager.level')}</th>
                    <th>{t('permManager.permissionsCol')}</th>
                    <th style={{ width: 52 }} />
                  </tr>
                </thead>
                <tbody>
                  {perms.map((rule, idx) => (
                    <tr key={`${rule.parent}-${rule.role}-${rule.permlevel ?? 0}-${idx}`}>
                      <td className="pm-col-dt">
                        <button
                          type="button"
                          className="pm-dt-link"
                          onClick={() => navigate(`/doctype/${encodeURIComponent(rule.parent)}`)}
                        >
                          {translateErpLabel(rule.parent, i18n.language)}
                        </button>
                        {!selectedRole && rule.role && (
                          <div className="pm-role-sub">{translateErpLabel(rule.role, i18n.language)}</div>
                        )}
                        <label className="pm-inline-check">
                          <input
                            type="checkbox"
                            checked={Boolean(Number(rule.if_owner))}
                            disabled={Boolean(savingKey)}
                            onChange={() => handleTogglePerm(rule, 'if_owner')}
                          />
                          <span>{t('permManager.onlyIfCreator')}</span>
                        </label>
                      </td>

                      <td className="pm-col-level">
                        <div className="pm-level-num">{rule.permlevel ?? 0}</div>
                        <label className="pm-inline-check">
                          <input
                            type="checkbox"
                            checked={Boolean(Number(rule.apply_user_permissions ?? 1))}
                            disabled={Boolean(savingKey)}
                            onChange={() => handleTogglePerm(rule, 'apply_user_permissions')}
                          />
                          <span>{t('permManager.applyUserPermissions')}</span>
                        </label>
                      </td>

                      <td className="pm-col-rights">
                        <div className="pm-perms-grid">
                          {PERM_RIGHTS_ORDER.map((ptype) => (
                            <label key={ptype} className="pm-inline-check">
                              <input
                                type="checkbox"
                                checked={Boolean(Number(rule[ptype]))}
                                disabled={Boolean(savingKey)}
                                onChange={() => handleTogglePerm(rule, ptype)}
                              />
                              <span>{t(`permManager.${ptype}`)}</span>
                            </label>
                          ))}
                        </div>
                      </td>

                      <td className="pm-col-del">
                        <button
                          type="button"
                          className="pm-trash-btn"
                          disabled={Boolean(savingKey)}
                          onClick={() => handleDeleteRule(rule)}
                          title={t('common.delete')}
                          aria-label={t('common.delete')}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Bottom Help & Reference Tables (exact match to Image 1 & 2) */}
        <div className="erp-card pm-help-card">
          <h4 className="pm-help-title">{t('permManager.quickHelpTitle')}</h4>
          <ol className="pm-help-list">
            <li>{t('permManager.quickHelp1')}</li>
            <li>{t('permManager.quickHelp2')}</li>
            <li>
              {t('permManager.quickHelp3')}{' '}
              <button type="button" className="pm-inline-link" onClick={() => navigate('/doctype/User')}>
                Setup &gt; User
              </button>
            </li>
            <li>
              {t('permManager.quickHelp4')}{' '}
              <button type="button" className="pm-inline-link" onClick={() => navigate('/doctype/Role/new')}>
                {t('permManager.addNewRoleLink')}
              </button>
            </li>
            <li>{t('permManager.quickHelp5')}</li>
            <li>{t('permManager.quickHelp6')}</li>
          </ol>

          <h4 className="pm-help-title" style={{ marginTop: 22 }}>
            {t('permManager.meaningTitle')}
          </h4>
          <div className="frappe-table-scroll">
            <table className="pm-help-table">
              <thead>
                <tr>
                  <th style={{ width: '12%' }}>{t('permManager.permCol')}</th>
                  <th style={{ width: '40%' }}>{t('permManager.descCol')}</th>
                  <th style={{ width: '48%' }}>{t('permManager.exampleCol')}</th>
                </tr>
              </thead>
              <tbody>
                {PERM_TYPE_GUIDE_KEYS.map((k) => (
                  <tr key={k}>
                    <td style={{ fontWeight: 500 }}>{t(`permManager.${k}`)}</td>
                    <td>{t(`permManager.permDesc_${k}`)}</td>
                    <td>{t(`permManager.permEx_${k}`)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h4 className="pm-help-title" style={{ marginTop: 22 }}>
            {t('permManager.levelsTitle')}
          </h4>
          <ol className="pm-help-list">
            <li>{t('permManager.levels1')}</li>
            <li>{t('permManager.levels2')}</li>
            <li>{t('permManager.levels3')}</li>
            <li>
              {t('permManager.levels4')}{' '}
              <button
                type="button"
                className="pm-inline-link"
                onClick={() => navigate('/settings/Customize%20Form')}
              >
                Setup &gt; Customize Form
              </button>
            </li>
          </ol>

          <h4 className="pm-help-title" style={{ marginTop: 22 }}>
            {t('permManager.userPermsTitle')}
          </h4>
          <ol className="pm-help-list">
            <li>
              {t('permManager.userPerms1')}{' '}
              <button
                type="button"
                className="pm-inline-link"
                onClick={() => navigate('/doctype/User%20Permission')}
              >
                Setup &gt; User Permissions
              </button>
            </li>
            <li>{t('permManager.userPerms2')}</li>
            <li>{t('permManager.userPerms3')}</li>
            <li>{t('permManager.userPerms4')}</li>
          </ol>

          <p className="pm-help-footer">
            {t('permManager.footerIssuePrompt')}{' '}
            <a
              href="https://github.com/frappe/erpnext/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="pm-inline-link"
            >
              {t('permManager.submitIssue')}
            </a>
          </p>
        </div>
      </div>

      {/* Add New Permission Rule Modal (Image 3) */}
      {addRuleModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => !addingRule && setAddRuleModal(false)}
        >
          <div className="qe-modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="qe-header">
              <h3>{t('permManager.addRuleModalTitle')}</h3>
              <button
                type="button"
                className="qe-close-btn"
                onClick={() => !addingRule && setAddRuleModal(false)}
                aria-label={t('common.close')}
              >
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleAddRuleSubmit}>
              <div className="qe-body">
                <div className="qe-field">
                  <label className="qe-label">
                    {t('permManager.documentType')} <span className="qe-req">*</span>
                  </label>
                  <select
                    className="qe-input"
                    value={newRuleDt}
                    onChange={(e) => setNewRuleDt(e.target.value)}
                    required
                  >
                    <option value="" />
                    {doctypes.map((dt) => (
                      <option key={dt} value={dt}>
                        {dt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="qe-field">
                  <label className="qe-label">
                    {t('permManager.roleLabel')} <span className="qe-req">*</span>
                  </label>
                  <select
                    className="qe-input"
                    value={newRuleRole}
                    onChange={(e) => setNewRuleRole(e.target.value)}
                    required
                  >
                    <option value="" />
                    {roles.map((rl) => (
                      <option key={rl} value={rl}>
                        {rl}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="qe-field" style={{ marginBottom: 4 }}>
                  <label className="qe-label">
                    {t('permManager.permLevelLabel')} <span className="qe-req">*</span>
                  </label>
                  <select
                    className="qe-input"
                    value={newRuleLevel}
                    onChange={(e) => setNewRuleLevel(e.target.value)}
                  >
                    {['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'].map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                  <p className="qe-help-text">{t('permManager.levelHelp')}</p>
                </div>
              </div>

              <div className="qe-footer" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm qe-save-btn"
                  disabled={addingRule || !newRuleDt || !newRuleRole}
                >
                  {addingRule ? t('common.saving') : t('common.add')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
