import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ExternalLink,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  createWorkspacePage,
  deleteWorkspacePage,
  getAssignableModules,
  getManageableWorkspaces,
  slugifyDesk,
  updateWorkspaceSettingsApi,
} from '../api/workspace';
import { useAuth } from '../hooks/useAuth';
import { translateErpLabel } from '../utils/erpLabels';

export function WorkspaceActionsMenu({
  canEdit,
  canCreate,
  canManage,
  canReset,
  onEdit,
  onNew,
  onManage,
  onReset,
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!canEdit && !canCreate && !canManage && !canReset) return null;

  return (
    <div ref={wrapRef} className="ws-top-actions-wrap">
      <button
        type="button"
        className="icon-btn ws-top-more-btn"
        onClick={() => setOpen((v) => !v)}
        aria-label={t('workspace.manage')}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <MoreHorizontal size={17} />
      </button>

      {open && (
        <div className="popover-menu ws-top-more-popover" role="menu">
          {canEdit && (
            <button
              type="button"
              className="popover-item"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onEdit?.();
              }}
            >
              <Pencil size={14} />
              <span>{t('workspace.edit')}</span>
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              className="popover-item"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onNew?.();
              }}
            >
              <Plus size={14} />
              <span>{t('workspace.new')}</span>
            </button>
          )}
          {canManage && (
            <button
              type="button"
              className="popover-item"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onManage?.();
              }}
            >
              <Settings size={14} />
              <span>{t('workspace.manage')}</span>
            </button>
          )}
          {canReset && (
            <button
              type="button"
              className="popover-item"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onReset?.();
              }}
            >
              <RotateCcw size={14} />
              <span>{t('workspace.resetToStandard')}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function NewWorkspaceModal({ isOpen, onClose, defaultModule, onCreated }) {
  const { t, i18n } = useTranslation();
  const { user, permissions } = useAuth();
  const canCreatePublic = Boolean(
    permissions?.isAdmin ||
      (permissions?.roles || []).includes('Workspace Manager') ||
      permissions?.canWrite?.has('Workspace')
  );

  const [title, setTitle] = useState('');
  const [type, setType] = useState('Workspace');
  const [linkType, setLinkType] = useState('DocType');
  const [linkTo, setLinkTo] = useState('');
  const [externalLink, setExternalLink] = useState('');
  const [access, setAccess] = useState('Private');
  const [moduleName, setModuleName] = useState(defaultModule || '');
  const [modules, setModules] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    setTitle('');
    setType('Workspace');
    setLinkType('DocType');
    setLinkTo('');
    setExternalLink('');
    setAccess(canCreatePublic ? 'Everyone' : 'Private');
    setModuleName(defaultModule || '');
    setError('');
    let active = true;
    getAssignableModules()
      .then((list) => {
        if (active) setModules(list);
      })
      .catch(() => {
        if (active) setModules([]);
      });
    return () => {
      active = false;
    };
  }, [isOpen, defaultModule, canCreatePublic]);

  if (!isOpen) return null;

  const handleCreate = async (e) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError(`${t('workspace.titleLabel')} *`);
      return;
    }
    if (type === 'Link' && !linkTo.trim()) {
      setError('Link To *');
      return;
    }
    if (type === 'URL' && !externalLink.trim()) {
      setError('External Link *');
      return;
    }

    setSubmitting(true);
    setError('');
    const isPublic = access === 'Everyone' && canCreatePublic;
    const name = isPublic ? cleanTitle : `${cleanTitle}-${user?.name || 'User'}`;
    const payload = {
      name,
      label: name,
      title: cleanTitle,
      public: isPublic ? 1 : 0,
      for_user: isPublic ? '' : user?.name || '',
      module: moduleName || defaultModule || '',
      type,
      link_type: type === 'Link' ? linkType : '',
      link_to: type === 'Link' ? linkTo.trim() : '',
      external_link: type === 'URL' ? externalLink.trim() : '',
      content: JSON.stringify([
        { type: 'header', data: { text: `<span class="h4"><b>${cleanTitle}</b></span>`, col: 12 } },
      ]),
      is_editable: 1,
      selected: 1,
    };

    try {
      await createWorkspacePage(payload);
      onCreated?.(payload);
      onClose();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet ws-cf-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ws-cf-head">
          <strong style={{ fontSize: 16 }}>{t('workspace.newWorkspace')}</strong>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleCreate} className="ws-cf-form">
          {error && <div className="banner banner-danger" style={{ marginBottom: 10 }}>{error}</div>}
          <div className="ws-cf-fields">
            <div className="ws-cf-field">
              <label className="ws-cf-label">
                <span>{t('workspace.titleLabel')}</span>
                <span className="ws-cf-req">*</span>
              </label>
              <input
                type="text"
                className="ws-cf-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="ws-cf-field">
              <label className="ws-cf-label">
                <span>{t('workspace.typeLabel')}</span>
                <span className="ws-cf-req">*</span>
              </label>
              <select className="ws-cf-input" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="Workspace">Workspace</option>
                <option value="Link">Link</option>
                <option value="URL">URL</option>
              </select>
            </div>

            {type === 'Link' && (
              <>
                <div className="ws-cf-field">
                  <label className="ws-cf-label">Link Type *</label>
                  <select className="ws-cf-input" value={linkType} onChange={(e) => setLinkType(e.target.value)}>
                    <option value="DocType">DocType</option>
                    <option value="Page">Page</option>
                    <option value="Report">Report</option>
                  </select>
                </div>
                <div className="ws-cf-field">
                  <label className="ws-cf-label">Link To *</label>
                  <input
                    type="text"
                    className="ws-cf-input"
                    value={linkTo}
                    onChange={(e) => setLinkTo(e.target.value)}
                  />
                </div>
              </>
            )}

            {type === 'URL' && (
              <div className="ws-cf-field">
                <label className="ws-cf-label">External Link *</label>
                <input
                  type="url"
                  className="ws-cf-input"
                  value={externalLink}
                  onChange={(e) => setExternalLink(e.target.value)}
                />
              </div>
            )}

            <div className="ws-cf-field">
              <label className="ws-cf-label">{t('workspace.accessLabel')}</label>
              <select className="ws-cf-input" value={access} onChange={(e) => setAccess(e.target.value)}>
                <option value="Private">{t('workspace.private')}</option>
                {canCreatePublic && <option value="Everyone">{t('workspace.everyone')}</option>}
              </select>
            </div>

            <div className="ws-cf-field">
              <label className="ws-cf-label">{t('workspace.moduleLabel')}</label>
              <select
                className="ws-cf-input"
                value={moduleName}
                onChange={(e) => setModuleName(e.target.value)}
              >
                <option value="">{t('common.select')}</option>
                {modules.map((m) => (
                  <option key={m.module} value={m.module}>
                    {translateErpLabel(m.label || m.module, i18n.language)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="ws-cf-footer">
            <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
              {submitting ? t('common.saving') : t('workspace.create')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ManageWorkspacesModal({
  isOpen,
  onClose,
  currentModuleLabel,
  onVisit,
  onChanged,
}) {
  const { t, i18n } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [workspaces, setWorkspaces] = useState([]);
  const [assignableModules, setAssignableModules] = useState([]);
  const [selectedMod, setSelectedMod] = useState('');
  const [editingWs, setEditingWs] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editModule, setEditModule] = useState('');
  const [editAccess, setEditAccess] = useState('public');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [wsList, modList] = await Promise.all([
        getManageableWorkspaces(),
        getAssignableModules(),
      ]);
      setWorkspaces(wsList);
      setAssignableModules(modList);
    } catch (err) {
      setError(err?.message || t('common.loadError'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setEditingWs(null);
    setSelectedMod(currentModuleLabel || '');
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, currentModuleLabel]);

  const moduleTabs = useMemo(() => {
    const keys = Array.from(new Set(workspaces.map((w) => w.module || '')));
    return keys.sort((a, b) => a.localeCompare(b));
  }, [workspaces]);

  useEffect(() => {
    if (!moduleTabs.length) return;
    if (!moduleTabs.includes(selectedMod)) {
      setSelectedMod(moduleTabs.includes(currentModuleLabel) ? currentModuleLabel : moduleTabs[0]);
    }
  }, [moduleTabs, selectedMod, currentModuleLabel]);

  if (!isOpen) return null;

  const visibleWorkspaces = workspaces.filter((w) => (w.module || '') === selectedMod);

  const openEditor = (ws) => {
    setEditingWs(ws);
    setEditTitle(ws.title || ws.name);
    setEditModule(ws.module || '');
    setEditAccess(ws.public ? 'public' : 'private');
    setError('');
  };

  const handleSaveWs = async (e) => {
    e.preventDefault();
    if (!editingWs) return;
    setSaving(true);
    setError('');
    try {
      await updateWorkspaceSettingsApi({
        name: editingWs.name,
        title: editTitle.trim() || editingWs.title,
        icon: editingWs.icon || '',
        access: editAccess,
        roles: editingWs.roles || [],
        module: editModule,
      });
      setEditingWs(null);
      await loadData();
      onChanged?.();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWs = async (ws) => {
    if (ws.standard) return;
    if (!window.confirm(t('workspace.deleteConfirm', { name: ws.title || ws.name }))) return;
    setSaving(true);
    setError('');
    try {
      await deleteWorkspacePage(ws.name);
      setEditingWs(null);
      await loadData();
      onChanged?.();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="mdock-sheet ws-mgr-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mdock-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {editingWs && (
              <button type="button" className="icon-btn" onClick={() => setEditingWs(null)}>
                <ChevronLeft size={16} />
              </button>
            )}
            <strong style={{ fontSize: 16 }}>
              {editingWs
                ? translateErpLabel(editingWs.title || editingWs.name, i18n.language)
                : t('workspace.manageWorkspaces')}
            </strong>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
            <X size={16} />
          </button>
        </div>

        <div className="mdock-body">
          {error && <div className="mdock-error">{error}</div>}
          {loading ? (
            <div className="mdock-loading">{t('common.loading')}</div>
          ) : editingWs ? (
            <form onSubmit={handleSaveWs} className="ws-cf-fields">
              <div className="ws-cf-field">
                <label className="ws-cf-label">{t('workspace.titleLabel')}</label>
                <input
                  type="text"
                  className="ws-cf-input"
                  value={editTitle}
                  disabled={Boolean(editingWs.standard)}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
              </div>
              <div className="ws-cf-field">
                <label className="ws-cf-label">{t('workspace.moduleLabel')}</label>
                <select
                  className="ws-cf-input"
                  value={editModule}
                  disabled={Boolean(editingWs.standard)}
                  onChange={(e) => setEditModule(e.target.value)}
                >
                  <option value="">{t('common.select')}</option>
                  {assignableModules.map((m) => (
                    <option key={m.module} value={m.module}>
                      {translateErpLabel(m.label || m.module, i18n.language)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ws-cf-field">
                <label className="ws-cf-label">{t('workspace.accessLabel')}</label>
                <select
                  className="ws-cf-input"
                  value={editAccess}
                  onChange={(e) => setEditAccess(e.target.value)}
                >
                  {!editingWs.standard && <option value="private">{t('workspace.private')}</option>}
                  <option value="public">{t('workspace.everyone')}</option>
                </select>
              </div>

              <div className="row-between" style={{ paddingTop: 6 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      onVisit?.(`/desk/${slugifyDesk(editingWs.name)}`);
                      onClose();
                    }}
                  >
                    <ExternalLink size={13} /> {t('workspace.visit')}
                  </button>
                  {!editingWs.standard && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ color: '#b91c1c' }}
                      onClick={() => handleDeleteWs(editingWs)}
                      disabled={saving}
                    >
                      <Trash2 size={13} /> {t('common.delete')}
                    </button>
                  )}
                </div>
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                  {saving ? t('common.saving') : t('common.save')}
                </button>
              </div>
            </form>
          ) : (
            <div className="stack-sm">
              <div className="chip-row">
                {moduleTabs.map((mod) => (
                  <button
                    key={mod || '__none__'}
                    type="button"
                    className={`chip ${selectedMod === mod ? 'active' : ''}`}
                    onClick={() => setSelectedMod(mod)}
                  >
                    {mod ? translateErpLabel(mod, i18n.language) : 'No Module'}
                  </button>
                ))}
              </div>

              <div className="ws-mgr-list">
                {visibleWorkspaces.map((ws) => {
                  const accessBadge = ws.standard
                    ? t('workspace.standard')
                    : ws.public
                      ? t('workspace.everyone')
                      : t('workspace.private');
                  return (
                    <div key={ws.name} className="ws-mgr-row">
                      <button
                        type="button"
                        className="ws-mgr-row-main"
                        onClick={() => openEditor(ws)}
                      >
                        <strong style={{ fontSize: 13.5 }}>
                          {translateErpLabel(ws.title || ws.name, i18n.language)}
                        </strong>
                        <span className="badge badge-neutral">{accessBadge}</span>
                      </button>
                      <button
                        type="button"
                        className="ws-icon-pill"
                        title={t('workspace.visit')}
                        onClick={() => {
                          onVisit?.(`/desk/${slugifyDesk(ws.name)}`);
                          onClose();
                        }}
                      >
                        <ExternalLink size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
