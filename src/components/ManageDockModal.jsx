import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Award,
  Calculator,
  ChevronDown,
  ChevronUp,
  Code2,
  Cpu,
  Database,
  Eye,
  EyeOff,
  Factory,
  Flame,
  FolderKanban,
  Globe,
  GripVertical,
  Headset,
  HeartHandshake,
  LayoutDashboard,
  Mail,
  MapPin,
  Package,
  PackageCheck,
  Plug,
  Plus,
  Printer,
  Repeat,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Store,
  Users,
  Warehouse,
  Workflow,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useUserPreferences } from '../hooks/useUserPreferences';
import { canManageDockEveryone } from '../api/permissions';
import {
  buildFrappeRowFromPwaModule,
  dockEntryKey,
  fetchFrappeDockLayer,
  resetFrappeDockForEveryone,
  saveFrappeDockLayer,
} from '../api/dock';
import { isSandboxMode } from '../api/sandboxStore';
import { ERP_MODULES } from '../config/erpModules';
import { translateErpLabel } from '../utils/erpLabels';

const APP_SHIPS_OFF_IDS = new Set(['crm', 'support', 'portal']);
const SHARED_DOCK_KEY = 'akuren_erp_shared_dock_v1';

const DEFAULT_MODULE_ICONS = {
  Store,
  SlidersHorizontal,
  Calculator,
  ShoppingCart,
  Warehouse,
  Factory,
  FolderKanban,
  PackageCheck,
  Award,
  HeartHandshake,
  Headset,
  LayoutDashboard,
  Globe,
  Code2,
  Users,
  Workflow,
  Mail,
  Database,
  Printer,
  Plug,
  Repeat,
  MapPin,
  Sparkles,
  Flame,
  Cpu,
};

export default function ManageDockModal({
  isOpen,
  onClose,
  appGroupKey = 'erpnext',
  appLabel = 'Akuren ERP',
  appGroupModules = [],
  allAvailableModules = [],
  iconMap = {},
  canManageEveryone: canManageEveryoneProp,
}) {
  const { t, i18n } = useTranslation();
  const { permissions, refreshPermissions, updateDockLayer } = useAuth();
  const { prefs, setAllPrefs } = useUserPreferences();

  const canManageEveryone = Boolean(
    canManageEveryoneProp !== undefined
      ? canManageEveryoneProp
      : canManageDockEveryone(permissions)
  );

  const [entries, setEntries] = useState([]);
  const [defaultEntries, setDefaultEntries] = useState([]);
  const [dragIndex, setDragIndex] = useState(null);
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [forEveryone, setForEveryone] = useState(() => canManageEveryone);
  const [loadingDock, setLoadingDock] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingDropLayer, setPendingDropLayer] = useState(false);

  const wasOpenRef = useRef(false);
  const latestCtxRef = useRef({ appGroupModules, allAvailableModules, permissions, prefs });
  latestCtxRef.current = { appGroupModules, allAvailableModules, permissions, prefs };

  const resolvedIconMap = useMemo(
    () => ({ ...DEFAULT_MODULE_ICONS, ...iconMap }),
    [iconMap]
  );

  const buildFallbackList = useMemo(
    () => () => {
      const { appGroupModules: grpMods, allAvailableModules: allMods, prefs: curPrefs } =
        latestCtxRef.current;
      const modMap = new Map();
      (allMods || []).forEach((m) => modMap.set(m.id, m));
      (grpMods || []).forEach((m) => modMap.set(m.id, m));

      const visibleSet = new Set(curPrefs.dockModules || []);
      const groupOrder = curPrefs.dockOrderByGroup?.[appGroupKey];
      const legacyOrder = appGroupKey === 'erpnext' ? curPrefs.dockOrder : [];
      const savedOrder =
        Array.isArray(groupOrder) && groupOrder.length > 0
          ? groupOrder
          : Array.isArray(legacyOrder) && legacyOrder.length > 0
            ? legacyOrder
            : [];
      const groupIds = (grpMods || []).map((m) => m.id);
      const seen = new Set();
      const ordered = [];

      const pushMod = (id) => {
        if (seen.has(id) || !modMap.has(id)) return;
        const mod = modMap.get(id);
        seen.add(id);
        const frappeRow = buildFrappeRowFromPwaModule(mod);
        ordered.push({
          id: mod.id,
          key: dockEntryKey(frappeRow),
          label: mod.label,
          icon: mod.icon,
          frappeRow,
          mod,
          visible: visibleSet.has(id),
          appShipsOff: APP_SHIPS_OFF_IDS.has(id),
          added: false,
        });
      };

      savedOrder.forEach((id) => {
        if (groupIds.includes(id) || visibleSet.has(id)) pushMod(id);
      });
      groupIds.forEach(pushMod);

      const defaults = (grpMods || []).map((m) => {
        const frappeRow = buildFrappeRowFromPwaModule(m);
        return {
          id: m.id,
          key: dockEntryKey(frappeRow),
          label: m.label,
          icon: m.icon,
          frappeRow,
          mod: m,
          visible: !APP_SHIPS_OFF_IDS.has(m.id),
          appShipsOff: APP_SHIPS_OFF_IDS.has(m.id),
          added: false,
        };
      });

      return { entries: ordered, defaultEntries: defaults };
    },
    [appGroupKey]
  );

  // Reset scope to Frappe default layer whenever modal opens
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setForEveryone(canManageEveryone);
      setDragIndex(null);
      setShowAddPicker(false);
      setErrorMsg('');
      setPendingDropLayer(false);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, canManageEveryone]);

  // Load live dock layer from Frappe server on open or layer switch
  useEffect(() => {
    if (!isOpen) return undefined;
    let cancelled = false;

    const load = async () => {
      setLoadingDock(true);
      setErrorMsg('');
      setPendingDropLayer(false);
      const layer = canManageEveryone && forEveryone ? 'site' : 'user';
      try {
        const data = await fetchFrappeDockLayer({
          appGroupKey,
          layer,
          erpModules: ERP_MODULES,
          permissions: latestCtxRef.current.permissions,
        });
        if (!cancelled) {
          setEntries(data.entries);
          setDefaultEntries(data.defaultEntries);
        }
      } catch {
        if (!cancelled) {
          const fallback = buildFallbackList();
          setEntries(fallback.entries);
          setDefaultEntries(fallback.defaultEntries);
        }
      } finally {
        if (!cancelled) setLoadingDock(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [isOpen, appGroupKey, forEveryone, canManageEveryone, buildFallbackList]);

  const existingKeys = useMemo(() => new Set(entries.map((e) => e.key)), [entries]);
  const addableModules = useMemo(
    () =>
      (allAvailableModules || []).filter((m) => {
        const key = dockEntryKey(buildFrappeRowFromPwaModule(m));
        return !existingKeys.has(key);
      }),
    [allAvailableModules, existingKeys]
  );

  if (!isOpen) return null;

  const moveEntry = (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= entries.length || fromIdx === toIdx) return;
    setPendingDropLayer(false);
    setEntries((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const toggleVisible = (key) => {
    setPendingDropLayer(false);
    setEntries((prev) =>
      prev.map((e) => (e.key === key ? { ...e, visible: !e.visible } : e))
    );
  };

  const removeAddedEntry = (key) => {
    setPendingDropLayer(false);
    setEntries((prev) => prev.filter((e) => e.key !== key));
  };

  const handleReset = () => {
    setEntries(defaultEntries);
    setPendingDropLayer(true);
    setShowAddPicker(false);
  };

  const syncLocalMirror = (nextEntries) => {
    const otherGroupVisible = (prefs.dockModules || []).filter(
      (id) => !nextEntries.some((e) => e.id === id)
    );
    const activeVisibleOrdered = nextEntries.filter((e) => e.visible).map((e) => e.id);
    const nextDockModules = [...activeVisibleOrdered, ...otherGroupVisible];
    const nextDockOrder = nextEntries.map((e) => e.id);

    setAllPrefs((prev) => ({
      ...prev,
      dockModules: nextDockModules,
      dockOrder: appGroupKey === 'erpnext' ? nextDockOrder : prev.dockOrder || [],
      dockOrderByGroup: {
        ...(prev.dockOrderByGroup || {}),
        [appGroupKey]: nextDockOrder,
      },
    }));
  };

  const handleResetForEveryone = async () => {
    if (!canManageEveryone || !forEveryone || saving) return;
    if (!window.confirm(t('manageDock.resetEveryoneConfirm'))) return;

    setSaving(true);
    setErrorMsg('');
    try {
      try {
        localStorage.removeItem(SHARED_DOCK_KEY);
      } catch {
        // Ignore storage error
      }
      if (!isSandboxMode()) {
        const updatedRows = await resetFrappeDockForEveryone({ appGroupKey });
        if (updatedRows) updateDockLayer(appGroupKey, updatedRows);
        void refreshPermissions();
      }
      syncLocalMirror(defaultEntries);
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || t('manageDock.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (saving || loadingDock) return;
    setSaving(true);
    setErrorMsg('');
    const layer = canManageEveryone && forEveryone ? 'site' : 'user';

    try {
      if (!isSandboxMode()) {
        const updatedRows = await saveFrappeDockLayer({
          appGroupKey,
          layer,
          entries: pendingDropLayer ? [] : entries,
        });
        if (updatedRows) updateDockLayer(appGroupKey, updatedRows);
        void refreshPermissions();
      }
      syncLocalMirror(entries);
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || t('manageDock.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const visiblePreview = entries.filter((e) => e.visible);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="mdock-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="mdock-header">
          <strong style={{ fontSize: 16 }}>
            {t('manageDock.title', { name: appLabel })}
          </strong>
          <div className="mdock-header-actions">
            {canManageEveryone && (
              <button
                type="button"
                className={`mdock-scope-pill ${forEveryone ? 'active' : ''}`}
                onClick={() => setForEveryone((v) => !v)}
                disabled={saving}
              >
                {forEveryone ? t('manageDock.forEveryone') : t('manageDock.justForMe')}
              </button>
            )}
            <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="mdock-body">
          {errorMsg && <div className="mdock-error">{errorMsg}</div>}
          {loadingDock ? (
            <div className="mdock-loading">{t('manageDock.loadingDock')}</div>
          ) : (
            <div className="mdock-grid">
              {/* Left Column: Entries */}
              <div>
                <div className="mdock-col-head">
                  <span className="mdock-col-title">{t('manageDock.entries')}</span>
                  <div className="mdock-col-links">
                    <button
                      type="button"
                      className="mdock-text-btn"
                      onClick={() => setShowAddPicker((v) => !v)}
                    >
                      {t('manageDock.add')}
                    </button>
                    <button type="button" className="mdock-text-btn" onClick={handleReset}>
                      {t('manageDock.reset')}
                    </button>
                    {canManageEveryone && forEveryone && (
                      <button
                        type="button"
                        className="mdock-text-btn strong"
                        onClick={handleResetForEveryone}
                        disabled={saving}
                      >
                        {t('manageDock.resetForEveryone')}
                      </button>
                    )}
                  </div>
                </div>

                <div className="mdock-col-sub">{t('manageDock.hint')}</div>

                {showAddPicker && (
                  <div className="mdock-add-drawer">
                    {addableModules.length === 0 ? (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {t('manageDock.noAddable')}
                      </span>
                    ) : (
                      addableModules.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          className="chip"
                          style={{ minHeight: 28, fontSize: 12 }}
                          onClick={() => {
                            const frappeRow = buildFrappeRowFromPwaModule(m, { added: 1 });
                            const key = dockEntryKey(frappeRow);
                            setPendingDropLayer(false);
                            setEntries((prev) => [
                              ...prev,
                              {
                                id: m.id,
                                key,
                                label: m.label,
                                icon: m.icon,
                                frappeRow,
                                mod: m,
                                visible: true,
                                appShipsOff: false,
                                added: true,
                              },
                            ]);
                            setShowAddPicker(false);
                          }}
                        >
                          <Plus size={12} /> {translateErpLabel(m.label, i18n.language)}
                        </button>
                      ))
                    )}
                  </div>
                )}

                <div className="mdock-entries-box">
                  {entries.map((entry, idx) => {
                    const Icon = resolvedIconMap[entry.icon || entry.mod?.icon] || Package;
                    const label = translateErpLabel(entry.label || entry.id, i18n.language);

                    return (
                      <div
                        key={entry.key}
                        draggable
                        onDragStart={() => setDragIndex(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragIndex !== null) moveEntry(dragIndex, idx);
                          setDragIndex(null);
                        }}
                        onDragEnd={() => setDragIndex(null)}
                        className={`mdock-entry-row ${!entry.visible ? 'is-off' : ''} ${
                          dragIndex === idx ? 'is-dragging' : ''
                        }`}
                      >
                        <span className="mdock-drag-grip" aria-hidden="true">
                          <GripVertical size={14} />
                        </span>
                        <Icon size={15} style={{ flexShrink: 0 }} />
                        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {label}
                        </span>
                        {entry.appShipsOff && (
                          <span className="mdock-ships-off">{t('manageDock.appShipsOff')}</span>
                        )}
                        <div className="mdock-row-actions">
                          <button
                            type="button"
                            className="mdock-eye-btn mdock-move-btn"
                            disabled={idx === 0}
                            onClick={() => moveEntry(idx, idx - 1)}
                            title={t('manageDock.moveUp')}
                          >
                            <ChevronUp size={14} />
                          </button>
                          <button
                            type="button"
                            className="mdock-eye-btn mdock-move-btn"
                            disabled={idx === entries.length - 1}
                            onClick={() => moveEntry(idx, idx + 1)}
                            title={t('manageDock.moveDown')}
                          >
                            <ChevronDown size={14} />
                          </button>
                          {entry.added ? (
                            <button
                              type="button"
                              className="mdock-eye-btn"
                              onClick={() => removeAddedEntry(entry.key)}
                              aria-label={t('common.delete')}
                            >
                              <X size={15} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="mdock-eye-btn"
                              onClick={() => toggleVisible(entry.key)}
                              aria-label={entry.visible ? t('desk.hide') : t('desk.show')}
                            >
                              {entry.visible ? <Eye size={15} /> : <EyeOff size={15} />}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Live Preview */}
              <div>
                <div className="mdock-col-head">
                  <span className="mdock-col-title">{t('manageDock.preview')}</span>
                </div>
                <div className="mdock-col-sub">{t('manageDock.previewHint')}</div>

                <div className="mdock-preview-box">
                  {visiblePreview.map((entry) => {
                    const Icon = resolvedIconMap[entry.icon || entry.mod?.icon] || Package;
                    return (
                      <div key={entry.key} className="mdock-preview-item">
                        <Icon size={15} style={{ flexShrink: 0 }} />
                        <span>{translateErpLabel(entry.label || entry.id, i18n.language)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mdock-footer">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleSave}
            disabled={saving || loadingDock}
          >
            {saving ? t('common.saving') : t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
}
