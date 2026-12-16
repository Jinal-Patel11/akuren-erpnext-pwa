import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Pencil, RotateCcw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useUserPreferences } from '../hooks/useUserPreferences';
import { translateErpLabel } from '../utils/erpLabels';

export default function ManageSidebarModal({ isOpen, moduleObj, onClose }) {
  const { t, i18n } = useTranslation();
  const { prefs, setAllPrefs, resetSidebarForModule } = useUserPreferences();
  const [hiddenRoutes, setHiddenRoutes] = useState([]);
  const [renamedLabels, setRenamedLabels] = useState({});
  const [editingRoute, setEditingRoute] = useState('');

  useEffect(() => {
    if (!isOpen || !moduleObj) return;
    const ov = prefs.sidebarOverrides?.[moduleObj.id] || {};
    setHiddenRoutes(ov.hiddenRoutes || []);
    setRenamedLabels(ov.renamedLabels || {});
    setEditingRoute('');
  }, [isOpen, moduleObj, prefs.sidebarOverrides]);

  if (!isOpen || !moduleObj) return null;

  const allEntries = [
    ...(moduleObj.topLinks || []).map((i) => ({ ...i, kind: 'Link' })),
    ...(moduleObj.groups || []).flatMap((g) => [
      { label: g.title, route: `section:${g.title}`, kind: 'Section' },
      ...g.items.map((i) => ({ ...i, kind: 'Child', parent: g.title })),
    ]),
    ...(moduleObj.bottomLinks || []).map((i) => ({ ...i, kind: 'Link' })),
  ];

  const toggleHide = (route) => {
    setHiddenRoutes((prev) =>
      prev.includes(route) ? prev.filter((r) => r !== route) : [...prev, route]
    );
  };

  const handleSave = () => {
    setAllPrefs((prev) => ({
      ...prev,
      sidebarOverrides: {
        ...prev.sidebarOverrides,
        [moduleObj.id]: { hiddenRoutes, renamedLabels },
      },
    }));
    onClose();
  };

  const handleReset = () => {
    resetSidebarForModule(moduleObj.id);
    setHiddenRoutes([]);
    setRenamedLabels({});
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet" style={{ maxWidth: 740 }} onClick={(e) => e.stopPropagation()}>
        <div className="section-header">
          <div>
            <strong style={{ fontSize: 16 }}>
              {t('desk.manageSidebarTitle', { name: translateErpLabel(moduleObj.label, i18n.language) })}
            </strong>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {t('desk.manageSidebarHint')}
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="grid-2" style={{ alignItems: 'start', gap: 14 }}>
          {/* Entries */}
          <div className="stack-sm" style={{ maxHeight: 360, overflowY: 'auto', paddingRight: 4 }}>
            {allEntries.map((entry) => {
              const hidden = hiddenRoutes.includes(entry.route);
              const label = renamedLabels[entry.route] || entry.label;
              return (
                <div
                  key={entry.route + entry.label}
                  className="child-row-card row-between"
                  style={{ opacity: hidden ? 0.5 : 1 }}
                >
                  {editingRoute === entry.route ? (
                    <input
                      type="text"
                      className="form-input"
                      style={{ minHeight: 30, padding: '4px 8px', fontSize: 13 }}
                      value={label}
                      onChange={(e) =>
                        setRenamedLabels((prev) => ({ ...prev, [entry.route]: e.target.value }))
                      }
                      onBlur={() => setEditingRoute('')}
                      autoFocus
                    />
                  ) : (
                    <span style={{ fontSize: 13, fontWeight: entry.kind === 'Section' ? 700 : 500 }}>
                      {entry.kind === 'Child'
                        ? `↳ ${translateErpLabel(label, i18n.language)}`
                        : translateErpLabel(label, i18n.language)}
                    </span>
                  )}

                  <div style={{ display: 'flex', gap: 4 }}>
                    {entry.kind === 'Section' && (
                      <span className="badge badge-neutral" style={{ fontSize: 10 }}>
                        {t('desk.section')}
                      </span>
                    )}
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 28, height: 28 }}
                      onClick={() => setEditingRoute(entry.route)}
                      title={t('desk.rename')}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 28, height: 28 }}
                      onClick={() => toggleHide(entry.route)}
                      title={hidden ? t('desk.show') : t('desk.hide')}
                    >
                      {hidden ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Preview */}
          <div className="erp-card" style={{ background: 'var(--bg-subtle)', maxHeight: 360, overflowY: 'auto' }}>
            <div className="section-title" style={{ marginBottom: 8 }}>{t('desk.preview')}</div>
            <div className="stack-sm">
              {allEntries
                .filter((e) => !hiddenRoutes.includes(e.route))
                .map((e) => {
                  const lbl = translateErpLabel(renamedLabels[e.route] || e.label, i18n.language);
                  return (
                    <div
                      key={`prev-${e.route}-${e.label}`}
                      style={{
                        fontSize: 13,
                        fontWeight: e.kind === 'Section' ? 700 : 500,
                        paddingLeft: e.kind === 'Child' ? 14 : 0,
                        color: 'var(--text-primary)',
                      }}
                    >
                      {lbl}
                    </div>
                  );
                })}
            </div>
          </div>
        </div>

        <div className="row-between" style={{ marginTop: 16 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleReset}>
            <RotateCcw size={14} /> {t('desk.reset')}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSave}>
            {t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
}
