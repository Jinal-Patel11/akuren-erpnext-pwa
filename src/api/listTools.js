import { apiRequest, buildApiUrl, ensureCsrfToken } from './client';
import { deleteDoc, getDoc, getDocCount, listDocs, saveDoc, uploadDocFile } from './doctype';
import { isSandboxMode } from './sandboxStore';

const QUICK_FILTERS_STORAGE_PREFIX = 'akuren_quick_filters_';
const LIST_SETTINGS_STORAGE_PREFIX = 'akuren_list_view_settings_';

function parseJsonSafe(raw, fallback = null) {
  if (!raw) return fallback;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export async function fetchListLayouts(doctype) {
  try {
    const rows = await listDocs('List Filter', {
      fields: ['name', 'filter_name', 'filters', 'for_user', 'reference_doctype'],
      filters: [['reference_doctype', '=', doctype]],
      limit: 50,
      orderBy: 'filter_name asc',
    });
    return rows.map((row) => ({
      name: row.name,
      label: row.filter_name || row.name,
      filters: parseJsonSafe(row.filters, []) || [],
      isGlobal: !row.for_user,
      forUser: row.for_user || '',
    }));
  } catch {
    return [];
  }
}

export async function createListLayout(doctype, { filterName, filters = [], isGlobal = true, forUser = '' }) {
  const payloadFilters = typeof filters === 'string' ? filters : JSON.stringify(filters);
  try {
    const res = await apiRequest('/api/method/frappe.desk.doctype.list_filter.list_filter.save_list_filter', {
      method: 'POST',
      body: {
        reference_doctype: doctype,
        filter_name: filterName,
        filters: payloadFilters,
        for_user: isGlobal ? '' : forUser,
      },
    });
    return res?.message || res;
  } catch {
    return saveDoc(
      'List Filter',
      {
        reference_doctype: doctype,
        filter_name: filterName,
        filters: payloadFilters,
        for_user: isGlobal ? '' : forUser,
      },
      { isNew: true }
    );
  }
}

export async function deleteListLayout(name) {
  try {
    await apiRequest('/api/method/frappe.desk.doctype.list_filter.list_filter.delete_list_filter', {
      method: 'POST',
      body: { name },
    });
    return true;
  } catch {
    return deleteDoc('List Filter', name);
  }
}

export async function fetchRelatedReports(doctype) {
  try {
    const rows = await listDocs('Report', {
      fields: ['name', 'report_name', 'report_type', 'ref_doctype', 'is_standard'],
      filters: [
        ['ref_doctype', '=', doctype],
        ['disabled', '=', 0],
      ],
      limit: 50,
      orderBy: 'name asc',
    });
    return rows.map((r) => ({
      name: r.name,
      label: r.report_name || r.name,
      reportType: r.report_type || 'Report Builder',
    }));
  } catch {
    return [];
  }
}

export async function fetchKanbanBoards(doctype) {
  try {
    const rows = await listDocs('Kanban Board', {
      fields: ['name', 'kanban_board_name', 'reference_doctype', 'field_name', 'private'],
      filters: [['reference_doctype', '=', doctype]],
      limit: 30,
      orderBy: 'name asc',
    });
    return rows;
  } catch {
    return [];
  }
}

export async function createKanbanBoard(doctype, { boardName, fieldName }) {
  return saveDoc(
    'Kanban Board',
    {
      kanban_board_name: boardName,
      reference_doctype: doctype,
      field_name: fieldName,
    },
    { isNew: true }
  );
}

export async function fetchDoctypeDashboardData(doctype) {
  const cards = [];
  const charts = [];

  try {
    const rawCards = await listDocs('Number Card', {
      fields: ['name', 'label', 'type', 'document_type', 'function', 'aggregate_function_based_on', 'filters_json', 'color'],
      filters: [
        ['document_type', '=', doctype],
        ['is_public', '=', 1],
      ],
      limit: 8,
    });

    for (const card of rawCards) {
      let value = null;
      try {
        const res = await apiRequest('/api/method/frappe.desk.doctype.number_card.number_card.get_result', {
          method: 'POST',
          body: { doc: card, filters: card.filters_json || '[]' },
        });
        value = res?.message;
      } catch {
        const parsedFilters = parseJsonSafe(card.filters_json, []) || [];
        value = await getDocCount(doctype, parsedFilters);
      }
      cards.push({
        name: card.name,
        label: card.label || card.name,
        value: value ?? 0,
        color: card.color || '',
      });
    }
  } catch {
    // Fallback below
  }

  if (cards.length === 0) {
    if (doctype === 'Customer') {
      const activeCount = await getDocCount('Customer', [['disabled', '=', 0]]);
      cards.push({
        name: 'Active Customers',
        label: 'Active Customers',
        value: activeCount ?? 0,
      });
    } else {
      const total = await getDocCount(doctype, []);
      cards.push({
        name: `Total ${doctype}`,
        label: `Total ${doctype}`,
        value: total ?? 0,
      });
    }
  }

  try {
    const rawCharts = await listDocs('Dashboard Chart', {
      fields: ['name', 'chart_name', 'chart_type', 'document_type', 'type', 'filters_json'],
      filters: [
        ['document_type', '=', doctype],
        ['is_public', '=', 1],
      ],
      limit: 6,
    });
    for (const chart of rawCharts) {
      let chartData = null;
      try {
        const res = await apiRequest('/api/method/frappe.desk.doctype.dashboard_chart.dashboard_chart.get', {
          method: 'POST',
          body: { chart_name: chart.name, refresh: 1 },
        });
        chartData = res?.message || null;
      } catch {
        chartData = null;
      }
      charts.push({ ...chart, data: chartData });
    }
  } catch {
    // Charts optional
  }

  return { cards, charts };
}

export function getSavedQuickFilters(doctype) {
  try {
    const raw = localStorage.getItem(`${QUICK_FILTERS_STORAGE_PREFIX}${doctype}`);
    const parsed = parseJsonSafe(raw, null);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveUserQuickFilters(doctype, fields) {
  const clean = Array.isArray(fields) ? fields.filter(Boolean) : [];
  try {
    localStorage.setItem(`${QUICK_FILTERS_STORAGE_PREFIX}${doctype}`, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors
  }

  try {
    await apiRequest('/api/method/frappe.model.user_settings.save', {
      method: 'POST',
      body: {
        doctype,
        key: 'quick_filters',
        value: JSON.stringify(clean),
      },
    });
  } catch {
    // Local storage persistence already succeeded
  }
  return clean;
}

export async function fetchListViewSettings(doctype) {
  let localSettings = null;
  try {
    localSettings = parseJsonSafe(localStorage.getItem(`${LIST_SETTINGS_STORAGE_PREFIX}${doctype}`), null);
  } catch {
    localSettings = null;
  }

  let defaultFields = [];
  try {
    const res = await apiRequest('/api/method/frappe.desk.doctype.list_view_settings.list_view_settings.get_default_listview_fields', {
      method: 'POST',
      body: { doctype },
    });
    if (Array.isArray(res?.message)) defaultFields = res.message;
  } catch {
    defaultFields = [];
  }

  let serverSettings = null;
  try {
    serverSettings = await getDoc('List View Settings', doctype);
  } catch {
    serverSettings = null;
  }

  const parsedFields = parseJsonSafe(serverSettings?.fields, null);
  return {
    disable_count: serverSettings?.disable_count ?? localSettings?.disable_count ?? 0,
    disable_comment_count: serverSettings?.disable_comment_count ?? localSettings?.disable_comment_count ?? 0,
    disable_sidebar_stats: serverSettings?.disable_sidebar_stats ?? localSettings?.disable_sidebar_stats ?? 0,
    disable_auto_refresh: serverSettings?.disable_auto_refresh ?? localSettings?.disable_auto_refresh ?? 0,
    fields: Array.isArray(parsedFields) ? parsedFields : localSettings?.fields || defaultFields,
  };
}

export async function saveListViewSettings(doctype, settings) {
  try {
    localStorage.setItem(`${LIST_SETTINGS_STORAGE_PREFIX}${doctype}`, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }

  try {
    await apiRequest('/api/method/frappe.desk.doctype.list_view_settings.list_view_settings.save_listview_settings', {
      method: 'POST',
      body: {
        doctype,
        listview_settings: JSON.stringify(settings),
        removed_listview_fields: '[]',
      },
    });
  } catch {
    // Kept in local preferences if user lacks backend List View Settings write permission
  }
  return settings;
}

export async function toggleDocLike(doctype, name, liked) {
  const res = await apiRequest('/api/method/frappe.desk.like.toggle_like', {
    method: 'POST',
    body: {
      doctype,
      name,
      add: liked ? 'Yes' : 'No',
    },
  });
  return res?.message || res;
}

export async function fetchKanbanColumnDocs(doctype, { fieldName, filters = [], limit = 200 } = {}) {
  const fields = ['name', 'modified', 'creation'];
  if (fieldName && !fields.includes(fieldName)) fields.push(fieldName);
  if (doctype === 'Customer') {
    fields.push('customer_name', 'customer_type', 'disabled');
  }
  return listDocs(doctype, { fields, filters, limit, orderBy: 'modified desc' });
}

export async function fetchImportFieldsSchema(doctype) {
  if (!doctype) return null;
  try {
    const res = await apiRequest('/api/method/frappe.core.doctype.data_import.data_import.get_import_fields', {
      params: { doctype },
    });
    return res?.message || null;
  } catch {
    return null;
  }
}

export async function fetchExportRecordCount(doctype, filters = null) {
  try {
    const res = await apiRequest('/api/method/frappe.core.doctype.data_import.data_import.get_export_count', {
      method: 'POST',
      body: {
        doctype,
        filters: filters || undefined,
      },
    });
    return Number(res?.message ?? 0);
  } catch {
    return getDocCount(doctype, Array.isArray(filters) ? filters : []);
  }
}

export async function downloadImportTemplate(
  doctype,
  { exportRecords = 'blank_template', fileType = 'CSV', exportFields, exportFilters } = {}
) {
  const token = await ensureCsrfToken();
  const body = new URLSearchParams();
  body.set('doctype', doctype);
  body.set('export_records', exportRecords);
  body.set('file_type', fileType);
  body.set('export_fields', JSON.stringify(exportFields || { [doctype]: ['name'] }));
  if (exportFilters && Array.isArray(exportFilters) && exportFilters.length > 0) {
    body.set('export_filters', JSON.stringify(exportFilters));
  }

  const res = await fetch(
    buildApiUrl('/api/method/frappe.core.doctype.data_import.data_import.download_template'),
    {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        ...(token ? { 'X-Frappe-CSRF-Token': token } : {}),
      },
      body: body.toString(),
    }
  );

  if (!res.ok) {
    let serverMsg = `Template download failed (${res.status})`;
    try {
      const errJson = await res.clone().json();
      if (errJson?.exception) serverMsg = errJson.exception;
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(serverMsg);
  }

  const blob = await res.blob();
  const ext = fileType === 'Excel' ? 'xlsx' : 'csv';
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${doctype}.${ext}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function createAndPreviewImport({
  doctype,
  importType = 'Insert New Records',
  muteEmails = true,
  file = null,
  fileUrl: presetFileUrl = '',
  isPrivate = true,
  googleSheetsUrl = '',
}) {
  const di = await saveDoc(
    'Data Import',
    {
      reference_doctype: doctype,
      import_type: importType,
      mute_emails: muteEmails ? 1 : 0,
      ...(presetFileUrl ? { import_file: presetFileUrl } : {}),
      ...(googleSheetsUrl ? { google_sheets_url: googleSheetsUrl.trim() } : {}),
    },
    { isNew: true }
  );

  let fileUrl = presetFileUrl || '';
  let currentDi = di;
  if (file) {
    const uploaded = await uploadDocFile('Data Import', di.name, file, Boolean(isPrivate));
    fileUrl = uploaded?.file_url || '';
    if (fileUrl) {
      currentDi = await saveDoc('Data Import', {
        ...di,
        import_file: fileUrl,
      });
    }
  }

  const previewRes = await apiRequest(
    '/api/method/frappe.core.doctype.data_import.data_import.get_preview_from_template',
    {
      method: 'POST',
      body: {
        data_import: currentDi.name,
        import_file: fileUrl || currentDi.import_file || '',
        google_sheets_url: googleSheetsUrl ? googleSheetsUrl.trim() : '',
      },
    }
  );

  return {
    dataImport: currentDi,
    preview: previewRes?.message || previewRes,
  };
}

export async function startDataImport(dataImportName) {
  const res = await apiRequest(
    '/api/method/frappe.core.doctype.data_import.data_import.form_start_import',
    {
      method: 'POST',
      body: { data_import: dataImportName },
    }
  );
  return res?.message || res;
}

export async function fetchDataImportLogs(dataImportName) {
  const [doc, logsRes] = await Promise.all([
    getDoc('Data Import', dataImportName),
    apiRequest('/api/method/frappe.core.doctype.data_import.data_import.get_import_logs', {
      method: 'POST',
      body: { data_import: dataImportName },
    }).catch(() => ({ message: [] })),
  ]);
  return {
    doc,
    logs: Array.isArray(logsRes?.message) ? logsRes.message : [],
  };
}

export async function bulkUpdateRecords(doctype, docnames, data) {
  const res = await apiRequest(
    '/api/method/frappe.desk.doctype.bulk_update.bulk_update.submit_cancel_or_update_docs',
    {
      method: 'POST',
      body: {
        doctype,
        docnames,
        action: 'update',
        data,
      },
    }
  );
  return res?.message || [];
}

export async function bulkSubmitOrCancelRecords(doctype, docnames, action = 'submit') {
  const taskId = Math.random().toString(36).slice(-6);
  const res = await apiRequest(
    '/api/method/frappe.desk.doctype.bulk_update.bulk_update.submit_cancel_or_update_docs',
    {
      method: 'POST',
      body: {
        doctype,
        docnames,
        action: action.toLowerCase(),
        task_id: taskId,
      },
    }
  );
  return res?.message || [];
}

export async function bulkDeleteRecords(doctype, docnames) {
  if (isSandboxMode()) {
    for (const nm of docnames) {
      await deleteDoc(doctype, nm);
    }
    return [];
  }
  const res = await apiRequest('/api/method/frappe.desk.reportview.delete_items', {
    method: 'POST',
    body: {
      doctype,
      items: JSON.stringify(docnames),
    },
  });
  return Array.isArray(res?.message) ? res.message : [];
}

export async function bulkAssignRecords(
  doctype,
  docnames,
  { assignTo = [], description = '', priority = 'Medium', date = '' }
) {
  return apiRequest('/api/method/frappe.desk.form.assign_to.add_multiple', {
    method: 'POST',
    body: {
      doctype,
      docname: JSON.stringify(docnames),
      assign_to: JSON.stringify(assignTo),
      description,
      priority,
      date: date || undefined,
      bulk_assign: 1,
      re_assign: 1,
    },
  });
}

export async function bulkClearAssignments(doctype, docnames) {
  return apiRequest('/api/method/frappe.desk.form.assign_to.remove_multiple', {
    method: 'POST',
    body: {
      doctype,
      names: JSON.stringify(docnames),
      ignore_permissions: 1,
    },
  });
}

export async function bulkApplyAssignmentRule(doctype, docnames) {
  const res = await apiRequest(
    '/api/method/frappe.automation.doctype.assignment_rule.assignment_rule.bulk_apply',
    {
      method: 'POST',
      body: {
        doctype,
        docnames: JSON.stringify(docnames),
      },
    }
  );
  return res?.message;
}

export async function bulkAddTags(doctype, docnames, tags) {
  return apiRequest('/api/method/frappe.desk.doctype.tag.tag.add_tags', {
    method: 'POST',
    body: {
      dt: doctype,
      docs: JSON.stringify(docnames),
      tags: JSON.stringify(tags),
    },
  });
}

export async function fetchPrintMetadata(doctype) {
  const [letterHeads, printFormats] = await Promise.all([
    listDocs('Letter Head', {
      fields: ['name', 'is_default'],
      filters: [['disabled', '=', 0]],
      limit: 30,
    }).catch(() => []),
    listDocs('Print Format', {
      fields: ['name'],
      filters: [
        ['doc_type', '=', doctype],
        ['disabled', '=', 0],
      ],
      limit: 30,
    }).catch(() => []),
  ]);

  const lhOptions = ['No Letterhead'];
  letterHeads.forEach((lh) => {
    if (Number(lh.is_default)) lhOptions.unshift(lh.name);
    else lhOptions.push(lh.name);
  });

  const pfOptions = ['Standard', ...printFormats.map((p) => p.name).filter((n) => n !== 'Standard')];
  return { letterHeads: lhOptions, printFormats: pfOptions };
}

export async function fetchFilesInFolder(folder = 'Home', start = 0, pageLength = 40) {
  try {
    const res = await apiRequest('/api/method/frappe.core.api.file.get_files_in_folder', {
      method: 'POST',
      body: { folder, start, page_length: pageLength },
    });
    const payload = res?.message || {};
    const files = Array.isArray(payload.files) ? payload.files : [];
    files.sort((a, b) => {
      if (a.is_folder && !b.is_folder) return -1;
      if (!a.is_folder && b.is_folder) return 1;
      return String(a.file_name || a.name).localeCompare(String(b.file_name || b.name));
    });
    return { files, hasMore: Boolean(payload.has_more) };
  } catch {
    const fallback = await listDocs('File', {
      fields: ['name', 'file_name', 'file_url', 'is_folder', 'folder', 'is_private', 'modified'],
      filters: [['folder', '=', folder]],
      limit: pageLength,
      orderBy: 'is_folder desc, modified desc',
    }).catch(() => []);
    return { files: fallback, hasMore: false };
  }
}

export async function searchLibraryFiles(text) {
  const q = String(text || '').trim();
  if (!q) return [];
  try {
    const res = await apiRequest('/api/method/frappe.core.api.file.get_files_by_search_text', {
      method: 'POST',
      body: { text: q },
    });
    return Array.isArray(res?.message) ? res.message : [];
  } catch {
    return listDocs('File', {
      fields: ['name', 'file_name', 'file_url', 'is_folder', 'folder', 'is_private'],
      filters: [
        ['is_folder', '=', 0],
        ['file_name', 'like', `%${q}%`],
      ],
      limit: 40,
      orderBy: 'modified desc',
    }).catch(() => []);
  }
}
