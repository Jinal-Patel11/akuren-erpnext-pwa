import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ChevronDown,
  ChevronRight,
  CornerDownRight,
  FolderInput,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { deleteDoc, listDocs, saveDoc } from '../api/doctype';
import { translateErpLabel } from '../utils/erpLabels';

export function CustomerGroupQuickModal({
  parentGroup = 'All Customer Groups',
  onClose,
  onCreated,
}) {
  const { t, i18n } = useTranslation();
  const [nameVal, setNameVal] = useState('');
  const [isGroup, setIsGroup] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!nameVal.trim()) {
      setError(`${translateErpLabel('Customer Group Name', i18n.language)} ${t('listTools.isRequired')}`);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const created = await saveDoc(
        'Customer Group',
        {
          doctype: 'Customer Group',
          customer_group_name: nameVal.trim(),
          parent_customer_group: parentGroup || 'All Customer Groups',
          is_group: Number(isGroup) ? 1 : 0,
        },
        { isNew: true }
      );
      onCreated?.(created);
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => !saving && onClose?.()}>
      <div className="qe-modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('setupModule.newCustomerGroupTitle')}</h3>
          <button
            type="button"
            className="qe-close-btn"
            onClick={() => !saving && onClose?.()}
            aria-label={t('common.close')}
          >
            <X size={17} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="qe-body">
            <div className="qe-field">
              <label className="qe-check-row">
                <input
                  type="checkbox"
                  checked={Boolean(isGroup)}
                  onChange={(e) => setIsGroup(e.target.checked ? 1 : 0)}
                />
                <span>{translateErpLabel('Is Group', i18n.language)}</span>
              </label>
              <p className="qe-help-text">{t('setupModule.isGroupHelp')}</p>
            </div>

            <div className="qe-field" style={{ marginBottom: 4 }}>
              <label className="qe-label">
                {translateErpLabel('Customer Group Name', i18n.language)}{' '}
                <span className="qe-req">*</span>
              </label>
              <input
                type="text"
                className="qe-input qe-input-highlight"
                value={nameVal}
                onChange={(e) => {
                  setNameVal(e.target.value);
                  if (error) setError('');
                }}
                autoFocus
              />
            </div>

            {error && (
              <div className="error-text" style={{ marginTop: 10 }}>
                {error}
              </div>
            )}
          </div>

          <div className="qe-footer" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary btn-sm qe-save-btn" disabled={saving}>
              {saving ? t('common.saving') : t('setupModule.createNewBtn')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CustomerGroupTreeView({
  refreshSignal = 0,
  onAddChildRequested,
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [nodes, setNodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterText, setFilterText] = useState('');
  const [expanded, setExpanded] = useState({});
  const [selectedNode, setSelectedNode] = useState('All Customer Groups');
  const [menuNode, setMenuNode] = useState('');
  const [expandDropdown, setExpandDropdown] = useState(false);
  const [error, setError] = useState('');

  // Action dialogs: Rename / Move
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameNewName, setRenameNewName] = useState('');
  const [moveTarget, setMoveTarget] = useState(null);
  const [moveNewParent, setMoveNewParent] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const loadTree = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await listDocs('Customer Group', {
        fields: ['name', 'customer_group_name', 'parent_customer_group', 'is_group'],
        orderBy: 'name asc',
        limit: 500,
      });
      setNodes(rows || []);
      const defaultExpanded = {};
      (rows || []).forEach((r) => {
        if (!r.parent_customer_group || r.name === 'All Customer Groups') {
          defaultExpanded[r.name] = true;
        }
      });
      setExpanded((prev) => ({ ...defaultExpanded, ...prev }));
    } catch (err) {
      setError(err?.message || t('common.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadTree();
  }, [loadTree, refreshSignal]);

  const { childrenMap, rootNodes } = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const filtered = q
      ? nodes.filter(
          (n) =>
            String(n.name || '').toLowerCase().includes(q) ||
            String(n.customer_group_name || '').toLowerCase().includes(q)
        )
      : nodes;

    if (q) {
      return {
        childrenMap: new Map(),
        rootNodes: filtered,
      };
    }

    const byName = new Map(nodes.map((n) => [n.name, n]));
    const map = new Map();
    const roots = [];

    nodes.forEach((n) => {
      const p = n.parent_customer_group;
      if (!p || !byName.has(p)) {
        roots.push(n);
      } else {
        if (!map.has(p)) map.set(p, []);
        map.get(p).push(n);
      }
    });

    if (roots.length === 0 && nodes.length === 0) {
      roots.push({
        name: 'All Customer Groups',
        customer_group_name: 'All Customer Groups',
        parent_customer_group: '',
        is_group: 1,
      });
    }

    return { childrenMap: map, rootNodes: roots };
  }, [nodes, filterText]);

  const toggleExpandAll = (openAll) => {
    const next = {};
    nodes.forEach((n) => {
      next[n.name] = openAll;
    });
    setExpanded(next);
    setExpandDropdown(false);
  };

  const handleRenameSubmit = async (e) => {
    e?.preventDefault();
    if (!renameTarget || !renameNewName.trim() || renameNewName.trim() === renameTarget.name) {
      setRenameTarget(null);
      return;
    }
    setBusyAction(true);
    setError('');
    try {
      await apiRequest('/api/method/frappe.client.rename_doc', {
        method: 'POST',
        body: {
          doctype: 'Customer Group',
          old_name: renameTarget.name,
          new_name: renameNewName.trim(),
        },
      });
      setRenameTarget(null);
      await loadTree();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setBusyAction(false);
    }
  };

  const handleMoveSubmit = async (e) => {
    e?.preventDefault();
    if (!moveTarget || !moveNewParent.trim()) return;
    setBusyAction(true);
    setError('');
    try {
      await saveDoc(
        'Customer Group',
        {
          name: moveTarget.name,
          parent_customer_group: moveNewParent.trim(),
        },
        { isNew: false }
      );
      setMoveTarget(null);
      await loadTree();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteNode = async (node) => {
    setMenuNode('');
    if (!window.confirm(`${t('common.delete')} ${node.name}?`)) return;
    setError('');
    try {
      await deleteDoc('Customer Group', node.name);
      await loadTree();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    }
  };

  const renderNode = (node, depth = 0) => {
    const kids = childrenMap.get(node.name) || [];
    const hasKids = kids.length > 0 || Boolean(Number(node.is_group));
    const isExpanded = Boolean(expanded[node.name]);
    const isRoot = !node.parent_customer_group || node.name === 'All Customer Groups';
    const isActive = selectedNode === node.name;
    const isMenuOpen = menuNode === node.name;

    return (
      <div key={node.name} className="cgt-node-branch">
        <div
          className={`cgt-node-row ${isActive ? 'active' : ''}`}
          style={{ paddingLeft: depth * 22 + 8 }}
          onClick={() => {
            setSelectedNode(node.name);
            setMenuNode('');
          }}
        >
          <button
            type="button"
            className="cgt-chevron-btn"
            onClick={(e) => {
              e.stopPropagation();
              if (!hasKids) return;
              setExpanded((prev) => ({ ...prev, [node.name]: !prev[node.name] }));
            }}
            aria-label="Toggle"
          >
            {hasKids ? (
              isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />
            ) : (
              <span className="cgt-leaf-dot" />
            )}
          </button>

          <span className={`cgt-node-label ${isRoot ? 'root' : ''}`}>
            {isRoot ? (
              <>
                <span className="cgt-root-prefix">All</span>{' '}
                {node.name.replace(/^All\s+/i, '')}
              </>
            ) : (
              node.name
            )}
          </span>

          <div className="cgt-node-actions" onClick={(e) => e.stopPropagation()}>
            {!isRoot && (
              <button
                type="button"
                className="cgt-icon-btn"
                title={t('common.edit')}
                onClick={() =>
                  navigate(`/doctype/${encodeURIComponent('Customer Group')}/${encodeURIComponent(node.name)}`)
                }
              >
                <Pencil size={13} />
              </button>
            )}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="cgt-icon-btn"
                title={t('common.moreOptions')}
                onClick={() => setMenuNode((cur) => (cur === node.name ? '' : node.name))}
              >
                <MoreHorizontal size={14} />
              </button>

              {isMenuOpen && (
                <div className="dlv-popover cgt-node-popover">
                  {(isRoot || Boolean(Number(node.is_group))) && (
                    <button
                      type="button"
                      className="dlv-menu-row"
                      onClick={() => {
                        setMenuNode('');
                        onAddChildRequested?.(node.name);
                      }}
                    >
                      <Plus size={14} />
                      <span>{t('setupModule.addChild')}</span>
                    </button>
                  )}

                  {!isRoot && (
                    <button
                      type="button"
                      className="dlv-menu-row"
                      onClick={() => {
                        setMenuNode('');
                        setMoveTarget(node);
                        setMoveNewParent(node.parent_customer_group || 'All Customer Groups');
                      }}
                    >
                      <CornerDownRight size={14} />
                      <span>{t('setupModule.moveTo')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className={`dlv-menu-row ${isRoot ? 'disabled' : ''}`}
                    disabled={isRoot}
                    onClick={() => {
                      if (isRoot) return;
                      setMenuNode('');
                      setRenameTarget(node);
                      setRenameNewName(node.name);
                    }}
                  >
                    <FolderInput size={14} />
                    <div>
                      <div>{t('setupModule.rename')}</div>
                      {isRoot && (
                        <div className="cgt-disabled-sub">{t('setupModule.rootCantRename')}</div>
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    className={`dlv-menu-row ${isRoot ? 'disabled' : 'danger'}`}
                    disabled={isRoot}
                    onClick={() => {
                      if (isRoot) return;
                      handleDeleteNode(node);
                    }}
                  >
                    <Trash2 size={14} />
                    <div>
                      <div>{t('common.delete')}</div>
                      {isRoot && (
                        <div className="cgt-disabled-sub">{t('setupModule.rootCantDelete')}</div>
                      )}
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {isExpanded && kids.length > 0 && (
          <div className="cgt-children-list">
            {kids.map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="erp-card cgt-card">
      <div className="cgt-topbar">
        <input
          type="text"
          className="cgt-id-filter"
          placeholder={translateErpLabel('ID', i18n.language)}
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
        />

        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm cgt-expand-btn"
            onClick={() => setExpandDropdown((v) => !v)}
          >
            <span>{t('setupModule.expandCollapse')}</span>
            <ChevronDown size={14} />
          </button>
          {expandDropdown && (
            <div className="dlv-popover" style={{ right: 0, left: 'auto', minWidth: 150 }}>
              <button
                type="button"
                className="dlv-menu-row"
                onClick={() => toggleExpandAll(true)}
              >
                <span>{t('setupModule.expandAll')}</span>
              </button>
              <button
                type="button"
                className="dlv-menu-row"
                onClick={() => toggleExpandAll(false)}
              >
                <span>{t('setupModule.collapseAll')}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {error && <div className="banner banner-danger" style={{ marginBottom: 10 }}>{error}</div>}

      <div className="cgt-tree-body">
        {loading ? (
          <div style={{ padding: 20, color: 'var(--text-muted)', fontSize: 13 }}>{t('common.loading')}</div>
        ) : rootNodes.length === 0 ? (
          <div style={{ padding: 20, color: 'var(--text-muted)', fontSize: 13 }}>{t('common.noRecords')}</div>
        ) : (
          rootNodes.map((r) => renderNode(r, 0))
        )}
      </div>

      {renameTarget && (
        <div className="modal-backdrop" onClick={() => !busyAction && setRenameTarget(null)}>
          <div className="qe-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="qe-header">
              <h3>{t('setupModule.rename')}</h3>
              <button type="button" className="qe-close-btn" onClick={() => setRenameTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleRenameSubmit}>
              <div className="qe-body">
                <label className="qe-label">{translateErpLabel('Customer Group Name', i18n.language)} *</label>
                <input
                  type="text"
                  className="qe-input qe-input-highlight"
                  value={renameNewName}
                  onChange={(e) => setRenameNewName(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="qe-footer" style={{ justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm" disabled={busyAction}>
                  {busyAction ? t('common.saving') : t('setupModule.rename')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {moveTarget && (
        <div className="modal-backdrop" onClick={() => !busyAction && setMoveTarget(null)}>
          <div className="qe-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="qe-header">
              <h3>{t('setupModule.moveTo')}</h3>
              <button type="button" className="qe-close-btn" onClick={() => setMoveTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleMoveSubmit}>
              <div className="qe-body">
                <label className="qe-label">{translateErpLabel('Parent Customer Group', i18n.language)} *</label>
                <select
                  className="qe-input qe-select"
                  value={moveNewParent}
                  onChange={(e) => setMoveNewParent(e.target.value)}
                >
                  {nodes
                    .filter((n) => n.name !== moveTarget.name && Number(n.is_group))
                    .map((g) => (
                      <option key={g.name} value={g.name}>
                        {g.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className="qe-footer" style={{ justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm" disabled={busyAction}>
                  {busyAction ? t('common.saving') : t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
