import React, { useEffect, useMemo, useState } from 'react';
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
import { useUserPreferences } from '../hooks/useUserPreferences';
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
  canManageEveryone = false,
}) {
  const { t, i18n } = useTranslation();
  const { prefs, setAllPrefs } = useUserPreferences();

  const [entries, setEntries] = useState([]);
  const [dragIndex, setDragIndex] = useState(null);
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [forEveryone, setForEveryone] = useState(false);

  const resolvedIconMap = useMemo(
    () => ({ ...DEFAULT_MODULE_ICONS, ...iconMap }),
    [iconMap]
  );

  const moduleById = useMemo(() => {
    const map = new Map();
    (allAvailableModules || []).forEach((m) => map.set(m.id, m));
    (appGroupModules || []).forEach((m) => map.set(m.id, m));
    return map;
  }, [allAvailableModules, appGroupModules]);

  const buildInitialEntries = useMemo(
    () => () => {
      const visibleSet = new Set(prefs.dockModules || []);
      const groupOrder = prefs.dockOrderByGroup?.[appGroupKey];
      const legacyOrder = appGroupKey === 'erpnext' ? prefs.dockOrder : [];
      const savedOrder = Array.isArray(groupOrder) && groupOrder.length > 0
        ? groupOrder
        : Array.isArray(legacyOrder) && legacyOrder.length > 0
          ? legacyOrder
          : [];
      const groupIds = (appGroupModules || []).map((m) => m.id);
      const seen = new Set();
      const ordered = [];

      savedOrder.forEach((id) => {
        if (!seen.has(id) && moduleById.has(id)) {
          const mod = moduleById.get(id);
          if (groupIds.includes(id) || visibleSet.has(id)) {
            seen.add(id);
            ordered.push({ id, visible: visibleSet.has(id), mod });
          }
        }
      });

      groupIds.forEach((id) => {
        if (!seen.has(id) && moduleById.has(id)) {
          seen.add(id);
          ordered.push({ id, visible: visibleSet.has(id), mod: moduleById.get(id) });
        }
      });

      return ordered;
    },
    [appGroupKey, appGroupModules, moduleById, prefs.dockModules, prefs.dockOrder, prefs.dockOrderByGroup]
  );

  useEffect(() => {
    if (!isOpen) return;
    setEntries(buildInitialEntries());
    setDragIndex(null);
    setShowAddPicker(false);
    setForEveryone(false);
  }, [isOpen, buildInitialEntries]);

  if (!isOpen) return null;

  const moveEntry = (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= entries.length || fromIdx === toIdx) return;
    setEntries((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const toggleVisible = (id) => {
    setEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, visible: !e.visible } : e))
    );
  };

  const addableModules = (allAvailableModules || []).filter(
    (m) => !entries.some((e) => e.id === m.id)
  );

  const handleReset = () => {
    const defaults = (appGroupModules || []).map((m) => ({
      id: m.id,
      visible: !APP_SHIPS_OFF_IDS.has(m.id),
      mod: m,
    }));
    setEntries(defaults);
  };

  const handleResetForEveryone = () => {
    try {
      localStorage.removeItem(SHARED_DOCK_KEY);
    } catch {
      // Ignore storage error
    }
    handleReset();
  };

  const handleSave = () => {
    const otherGroupVisible = (prefs.dockModules || []).filter(
      (id) => !entries.some((e) => e.id === id)
    );
    const activeVisibleOrdered = entries.filter((e) => e.visible).map((e) => e.id);
    const nextDockModules = [...activeVisibleOrdered, ...otherGroupVisible];
    const nextDockOrder = entries.map((e) => e.id);

    const nextDockOrderByGroup = {
      ...(prefs.dockOrderByGroup || {}),
      [appGroupKey]: nextDockOrder,
    };

    if (forEveryone) {
      try {
        localStorage.setItem(
          SHARED_DOCK_KEY,
          JSON.stringify({
            dockModules: nextDockModules,
            dockOrder: appGroupKey === 'erpnext' ? nextDockOrder : prefs.dockOrder || [],
            dockOrderByGroup: nextDockOrderByGroup,
          })
        );
      } catch {
        // Ignore storage error
      }
    }

    setAllPrefs((prev) => ({
      ...prev,
      dockModules: nextDockModules,
      dockOrder: appGroupKey === 'erpnext' ? nextDockOrder : prev.dockOrder || [],
      dockOrderByGroup: {
        ...(prev.dockOrderByGroup || {}),
        [appGroupKey]: nextDockOrder,
      },
    }));
    onClose();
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
              >
                {t('manageDock.forEveryone')}
              </button>
            )}
            <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="mdock-body">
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
                  {canManageEveryone && (
                    <button
                      type="button"
                      className="mdock-text-btn strong"
                      onClick={handleResetForEveryone}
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
                          setEntries((prev) => [...prev, { id: m.id, visible: true, mod: m }]);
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
                  const Icon = resolvedIconMap[entry.mod?.icon] || Package;
                  const label = translateErpLabel(entry.mod?.label || entry.id, i18n.language);
                  const shipsOff = !entry.visible && APP_SHIPS_OFF_IDS.has(entry.id);

                  return (
                    <div
                      key={entry.id}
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
                      {shipsOff && (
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
                        <button
                          type="button"
                          className="mdock-eye-btn"
                          onClick={() => toggleVisible(entry.id)}
                          aria-label={entry.visible ? t('desk.hide') : t('desk.show')}
                        >
                          {entry.visible ? <Eye size={15} /> : <EyeOff size={15} />}
                        </button>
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
                  const Icon = resolvedIconMap[entry.mod?.icon] || Package;
                  return (
                    <div key={entry.id} className="mdock-preview-item">
                      <Icon size={15} style={{ flexShrink: 0 }} />
                      <span>{translateErpLabel(entry.mod?.label || entry.id, i18n.language)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="mdock-footer">
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSave}>
            {t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
}
