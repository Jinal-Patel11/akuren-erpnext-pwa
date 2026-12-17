import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Info, Plus, Trash2, X } from 'lucide-react';
import { getDocTypeMeta } from '../api/doctype';
import {
  downloadImportTemplate,
  fetchExportRecordCount,
  fetchImportFieldsSchema,
} from '../api/listTools';
import { translateErpLabel } from '../utils/erpLabels';

const NO_VALUE_FIELDTYPES = new Set([
  'Section Break',
  'Column Break',
  'Tab Break',
  'HTML',
  'Table',
  'Table MultiSelect',
  'Button',
  'Fold',
  'Heading',
  'Image',
]);

function normalizeFieldsList(list, includeId = true) {
  const filtered = (list || []).filter(
    (df) =>
      df?.fieldname &&
      !NO_VALUE_FIELDTYPES.has(df.fieldtype) &&
      !['lft', 'rgt'].includes(df.fieldname) &&
      !df.is_virtual
  );
  if (includeId && !filtered.some((f) => f.fieldname === 'name')) {
    return [{ fieldname: 'name', label: 'ID', fieldtype: 'Data', reqd: 1 }, ...filtered];
  }
  return filtered;
}

export default function ExportDataModal({
  doctype,
  importType = 'Insert New Records',
  onClose,
}) {
  const { t, i18n } = useTranslation();
  const isInsert = importType === 'Insert New Records';

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const [fileType, setFileType] = useState('CSV');
  const [exportRecords, setExportRecords] = useState(
    isInsert ? 'blank_template' : 'all'
  );
  const [recordCount, setRecordCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  const [groups, setGroups] = useState([]);
  const [selectedMap, setSelectedMap] = useState({}); // { [groupFieldname]: Set<fieldname> }
  const [filterRows, setFilterRows] = useState([]);

  const buildMandatorySelection = useCallback(
    (builtGroups) => {
      const next = {};
      builtGroups.forEach((g) => {
        const set = new Set();
        g.fields.forEach((f) => {
          const isMandatory =
            (Number(f.reqd) && isInsert) ||
            Boolean(f.in_import_template) ||
            Boolean(f.isAutonameField) ||
            f.fieldname === 'name';
          if (isMandatory && !(isInsert && f.hideIdOnInsert)) {
            set.add(f.fieldname);
          }
        });
        next[g.fieldname] = set;
      });
      return next;
    },
    [isInsert]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([fetchImportFieldsSchema(doctype), getDocTypeMeta(doctype)])
      .then(([providerSchema, metaRes]) => {
        if (!active) return;
        const mainMeta = metaRes?.meta;
        const childMetas = metaRes?.childMetas || {};
        const builtGroups = [];

        const mapField = (df, targetMeta) => {
          let autonameField = null;
          if (targetMeta?.autoname && String(targetMeta.autoname).startsWith('field:')) {
            autonameField = String(targetMeta.autoname).slice(6);
          }

          const rawLabel =
            doctype === 'Customer' && df.fieldname === 'default_currency'
              ? 'Billing Currency'
              : df.label || df.fieldname;

          return {
            fieldname: df.fieldname,
            label: rawLabel,
            fieldtype: df.fieldtype,
            reqd: Number(df.reqd) || 0,
            in_import_template: Boolean(Number(df.in_import_template)),
            depends_on: df.depends_on || '',
            isAutonameField: Boolean(autonameField && df.fieldname === autonameField),
            hideIdOnInsert:
              df.fieldname === 'name' &&
              isInsert &&
              (Boolean(autonameField) ||
                (targetMeta ? !['Prompt', 'prompt'].includes(targetMeta.autoname || '') : false)),
          };
        };

        if (providerSchema?.fields) {
          const mainFields = normalizeFieldsList(providerSchema.fields, true).map((df) =>
            mapField(df, mainMeta)
          );
          builtGroups.push({
            fieldname: doctype,
            label: doctype,
            doctype,
            fields: mainFields.filter((f) => !f.hideIdOnInsert),
          });

          (providerSchema.child_tables || []).forEach((ct) => {
            const ctMeta = childMetas[ct.doctype || ct.label] || null;
            const ctFields = normalizeFieldsList(ct.fields || [], false).map((df) =>
              mapField(df, ctMeta)
            );
            if (ctFields.length > 0) {
              builtGroups.push({
                fieldname: ct.fieldname,
                label: ct.label || ct.fieldname,
                doctype: ct.doctype || ct.label,
                fields: ctFields,
              });
            }
          });
        } else {
          const mainFields = normalizeFieldsList(mainMeta?.fields || [], true).map((df) =>
            mapField(df, mainMeta)
          );
          builtGroups.push({
            fieldname: doctype,
            label: doctype,
            doctype,
            fields: mainFields.filter((f) => !f.hideIdOnInsert),
          });

          (mainMeta?.fields || [])
            .filter((f) => f.fieldtype === 'Table' && f.options)
            .forEach((tbl) => {
              const cMeta = childMetas[tbl.options];
              const cFields = normalizeFieldsList(cMeta?.fields || [], true).map((df) =>
                mapField(df, cMeta)
              );
              if (cFields.length > 0) {
                builtGroups.push({
                  fieldname: tbl.fieldname,
                  label: tbl.label || tbl.options || tbl.fieldname,
                  doctype: tbl.options,
                  fields: cFields.filter((f) => !f.hideIdOnInsert),
                });
              }
            });
        }

        setGroups(builtGroups);
        setSelectedMap(buildMandatorySelection(builtGroups));
      })
      .catch((err) => {
        if (active) setError(err?.message || t('common.loadError'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [doctype, isInsert, buildMandatorySelection, t]);

  const serializedFilters = useMemo(() => {
    return filterRows
      .filter((r) => r.fieldname && r.value !== '')
      .map((r) => [doctype, r.fieldname, r.op || '=', r.value]);
  }, [filterRows, doctype]);

  useEffect(() => {
    let active = true;
    if (exportRecords === 'blank_template') {
      setRecordCount(0);
      return undefined;
    }
    if (exportRecords === '5_records') {
      setRecordCount(5);
      return undefined;
    }
    fetchExportRecordCount(
      doctype,
      exportRecords === 'by_filter' ? serializedFilters : null
    ).then((cnt) => {
      if (active) setRecordCount(Number.isNaN(cnt) ? 0 : cnt);
    });
    return () => {
      active = false;
    };
  }, [doctype, exportRecords, serializedFilters]);

  function handleSelectAll() {
    const next = {};
    groups.forEach((g) => {
      next[g.fieldname] = new Set(g.fields.map((f) => f.fieldname));
    });
    setSelectedMap(next);
  }

  function handleSelectMandatory() {
    setSelectedMap(buildMandatorySelection(groups));
  }

  function handleUnselectAll() {
    const next = {};
    groups.forEach((g) => {
      next[g.fieldname] = new Set();
    });
    setSelectedMap(next);
  }

  function toggleField(groupKey, fieldname) {
    setSelectedMap((prev) => {
      const current = new Set(prev[groupKey] || []);
      if (current.has(fieldname)) current.delete(fieldname);
      else current.add(fieldname);
      return { ...prev, [groupKey]: current };
    });
  }

  async function handleExport() {
    const exportFields = {};
    let totalChecked = 0;
    groups.forEach((g) => {
      const arr = Array.from(selectedMap[g.fieldname] || []);
      if (arr.length > 0) {
        exportFields[g.fieldname] = arr;
        totalChecked += arr.length;
      }
    });

    if (totalChecked === 0) {
      setError(t('listTools.selectAtLeastOneField'));
      return;
    }

    setExporting(true);
    setError('');
    try {
      await downloadImportTemplate(doctype, {
        exportRecords,
        fileType,
        exportFields,
        exportFilters: exportRecords === 'by_filter' ? serializedFilters : undefined,
      });
      onClose?.();
    } catch (err) {
      setError(err?.message || t('listTools.templateDownloadFailed'));
    } finally {
      setExporting(false);
    }
  }

  const trimmedQuery = searchQuery.trim().toLowerCase();

  const recordCountMessage =
    recordCount === 0
      ? t('listTools.noRecordsWillBeExported')
      : recordCount === 1
      ? t('listTools.oneRecordWillBeExported')
      : t('listTools.nRecordsWillBeExported', { count: recordCount });

  const exportButtonLabel =
    recordCount > 0
      ? t('listTools.exportNRecords', { count: recordCount })
      : t('listTools.exportBtn');

  const mainFieldChoices = useMemo(() => {
    const mainGrp = groups.find((g) => g.fieldname === doctype);
    return mainGrp?.fields || [];
  }, [groups, doctype]);

  return (
    <div className="modal-backdrop edm-backdrop" onClick={() => !exporting && onClose?.()}>
      <div className="edm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="qe-header">
          <h3>{t('listTools.exportDataTitle')}</h3>
          <button
            type="button"
            className="qe-close-btn"
            onClick={() => !exporting && onClose?.()}
            aria-label={t('common.close')}
          >
            <X size={16} />
          </button>
        </div>

        <div className="edm-body">
          <div className="qe-field">
            <label className="qe-label">{t('listTools.fileTypeLabel')}</label>
            <select
              className="qe-input edm-select"
              value={fileType}
              onChange={(e) => setFileType(e.target.value)}
            >
              <option value="Excel">Excel</option>
              <option value="CSV">CSV</option>
            </select>
          </div>

          <div className="qe-field">
            <label className="qe-label">{t('listTools.exportTypeLabel')}</label>
            <select
              className="qe-input edm-select"
              value={exportRecords}
              onChange={(e) => setExportRecords(e.target.value)}
            >
              <option value="all">{t('listTools.exportAllRecords')}</option>
              <option value="by_filter">{t('listTools.exportFilteredRecords')}</option>
              <option value="5_records">{t('listTools.export5Records')}</option>
              <option value="blank_template">{t('listTools.exportBlankTemplate')}</option>
            </select>
            <div className="edm-help-text">{recordCountMessage}</div>
          </div>

          {exportRecords === 'by_filter' && (
            <div className="edm-filter-box">
              {filterRows.map((row, idx) => (
                <div key={idx} className="edm-filter-row">
                  <select
                    className="qe-input"
                    value={row.fieldname}
                    onChange={(e) =>
                      setFilterRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, fieldname: e.target.value } : r))
                      )
                    }
                  >
                    <option value="">{t('common.select')}</option>
                    {mainFieldChoices.map((f) => (
                      <option key={f.fieldname} value={f.fieldname}>
                        {translateErpLabel(f.label, i18n.language)}
                      </option>
                    ))}
                  </select>
                  <select
                    className="qe-input"
                    style={{ maxWidth: 96 }}
                    value={row.op}
                    onChange={(e) =>
                      setFilterRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, op: e.target.value } : r))
                      )
                    }
                  >
                    <option value="=">=</option>
                    <option value="!=">!=</option>
                    <option value="like">like</option>
                  </select>
                  <input
                    type="text"
                    className="qe-input"
                    placeholder={t('listFilter.value')}
                    value={row.value}
                    onChange={(e) =>
                      setFilterRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                      )
                    }
                  />
                  <button
                    type="button"
                    className="qe-close-btn"
                    onClick={() => setFilterRows((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ fontSize: 12 }}
                onClick={() =>
                  setFilterRows((prev) => [
                    ...prev,
                    { fieldname: mainFieldChoices[0]?.fieldname || '', op: '=', value: '' },
                  ])
                }
              >
                <Plus size={13} /> {t('listFilter.addFilter')}
              </button>
            </div>
          )}

          <hr className="qe-divider" />

          <div className="edm-search-wrap">
            <input
              type="text"
              className="qe-input edm-search-input"
              placeholder={t('listTools.searchFieldsPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="edm-heading">
            {isInsert ? t('listTools.selectFieldsToInsert') : t('listTools.selectFieldsToUpdate')}
          </div>

          <div className="edm-actions-row">
            <button type="button" className="edm-pill-btn" onClick={handleSelectAll}>
              {t('listTools.selectAll')}
            </button>
            {isInsert && (
              <button type="button" className="edm-pill-btn" onClick={handleSelectMandatory}>
                {t('listTools.selectMandatory')}
              </button>
            )}
            <button type="button" className="edm-pill-btn" onClick={handleUnselectAll}>
              {t('listTools.unselectAll')}
            </button>
          </div>

          {loading ? (
            <div style={{ padding: '16px 0', color: 'var(--text-muted)', fontSize: 13 }}>
              {t('common.loading')}
            </div>
          ) : (
            <div className="edm-groups">
              {groups.map((group) => {
                const visibleFields = trimmedQuery
                  ? group.fields.filter(
                      (f) =>
                        String(f.label).toLowerCase().includes(trimmedQuery) ||
                        translateErpLabel(f.label, i18n.language).toLowerCase().includes(trimmedQuery) ||
                        String(f.fieldname).toLowerCase().includes(trimmedQuery)
                    )
                  : group.fields;

                if (visibleFields.length === 0) return null;
                const checkedSet = selectedMap[group.fieldname] || new Set();

                return (
                  <div key={group.fieldname} className="edm-group">
                    <div className="edm-group-label">
                      {translateErpLabel(group.label, i18n.language)}
                    </div>
                    <div className="edm-fields-grid">
                      {visibleFields.map((field) => {
                        const checked = checkedSet.has(field.fieldname);
                        const isMandatory =
                          (Number(field.reqd) && isInsert) || Boolean(field.isAutonameField);
                        const infoTitle = field.depends_on
                          ? `Depends on: ${field.depends_on}`
                          : field.isAutonameField
                          ? `Autoname: ${field.label}`
                          : '';

                        return (
                          <label key={field.fieldname} className="edm-check-item">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleField(group.fieldname, field.fieldname)}
                            />
                            <span className="edm-check-label">
                              {translateErpLabel(field.label, i18n.language)}
                              {isMandatory ? <span className="qe-req"> *</span> : null}
                              {infoTitle ? (
                                <span className="edm-info-icon" title={infoTitle}>
                                  <Info size={12} />
                                </span>
                              ) : null}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {error && (
            <div className="error-text" style={{ marginTop: 10 }}>
              {error}
            </div>
          )}
        </div>

        <div className="edm-footer">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleExport}
            disabled={loading || exporting}
          >
            {exporting ? t('common.loading') : exportButtonLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
