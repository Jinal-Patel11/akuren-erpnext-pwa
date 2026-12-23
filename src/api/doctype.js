import { apiRequest } from './client';
import { triggerLiveSync } from '../hooks/useLiveSync';
import {
  cancelSandboxDoc,
  deleteSandboxDoc,
  deleteSandboxFile,
  getSandboxDoc,
  isSandboxMode,
  mergeSandboxFiles,
  mergeSandboxList,
  saveSandboxDoc,
  saveSandboxFile,
  submitSandboxDoc,
} from './sandboxStore';

const metaCache = new Map();
const VIRTUAL_DOCTYPES = new Set(['RQ Job', 'RQ Worker']);

function isVirtualDoc(doctype, explicitVirtual = false) {
  return Boolean(explicitVirtual || VIRTUAL_DOCTYPES.has(doctype) || metaCache.get(doctype)?.meta?.is_virtual);
}

export async function getDocTypeMeta(doctype) {
  if (metaCache.has(doctype)) return metaCache.get(doctype);

  try {
    const res = await apiRequest('/api/method/frappe.desk.form.load.getdoctype', {
      params: { doctype, with_parent: 1 },
    });
    const docs = res?.docs || [];
    const main = docs.find((d) => d.name === doctype) || docs[0];
    if (main) {
      const childMetas = {};
      docs.forEach((d) => {
        if (d.name !== doctype) childMetas[d.name] = d;
      });
      const result = { meta: main, childMetas };
      metaCache.set(doctype, result);
      return result;
    }
  } catch {
    // Fallback below
  }

  const res = await apiRequest(`/api/resource/DocType/${encodeURIComponent(doctype)}`);
  const main = res?.data;
  const result = { meta: main, childMetas: {} };
  if (main) metaCache.set(doctype, result);
  return result;
}

export function pickListFields(meta) {
  const fields = new Set(['name', 'modified', 'creation']);
  if (meta?.is_submittable) fields.add('docstatus');
  if (meta?.title_field) fields.add(meta.title_field);
  if (meta?.image_field) fields.add(meta.image_field);

  const metaFields = meta?.fields || [];
  const metaFieldMap = new Map(metaFields.map((f) => [f.fieldname, f]));

  if (meta?.name === 'Customer') {
    const customerPreferred = [
      'customer_name',
      'disabled',
      'customer_type',
      'customer_group',
      'territory',
      'default_currency',
      'image',
    ];
    customerPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Item') {
    const itemPreferred = [
      'item_name',
      'item_group',
      'stock_uom',
      'valuation_rate',
      'brand',
      'disabled',
      'has_variants',
      'variant_of',
      'image',
    ];
    itemPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Price List') {
    const priceListPreferred = ['enabled', 'currency', 'buying', 'selling'];
    priceListPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Territory') {
    const terrPreferred = ['territory_name', 'parent_territory', 'is_group', 'territory_manager'];
    terrPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Sales Person') {
    const spPreferred = ['enabled', 'sales_person_name', 'parent_sales_person', 'is_group'];
    spPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Company') {
    const companyPreferred = [
      'default_currency',
      'country',
      'is_group',
      'enable_perpetual_inventory',
      'company_name',
      'abbr',
      'default_valuation_method',
    ];
    companyPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'User') {
    const userPreferred = [
      'full_name',
      'enabled',
      'user_type',
      'email',
      'first_name',
      'last_name',
      'username',
      'send_welcome_email',
    ];
    userPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Branch') {
    if (metaFieldMap.has('branch')) fields.add('branch');
  } else if (meta?.name === 'Department') {
    const deptPreferred = ['disabled', 'department_name', 'parent_department', 'is_group', 'company'];
    deptPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Designation') {
    if (metaFieldMap.has('designation_name')) fields.add('designation_name');
  } else if (meta?.name === 'Holiday List') {
    const hlPreferred = ['holiday_list_name', 'from_date', 'to_date', 'total_holidays', 'weekly_off'];
    hlPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Role') {
    const rolePreferred = ['disabled', 'is_custom', 'desk_access', 'role_name', 'home_page'];
    rolePreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'User Permission') {
    const upPreferred = ['user', 'allow', 'for_value', 'is_default', 'applicable_for'];
    upPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Authorization Rule') {
    const arPreferred = ['transaction', 'based_on', 'master_name', 'company', 'system_role', 'value'];
    arPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Letter Head') {
    const lhPreferred = ['letter_head_name', 'disabled', 'is_default', 'source', 'footer_source'];
    lhPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Print Format') {
    const pfPreferred = ['disabled', 'doc_type', 'report', 'standard', 'print_format_for'];
    pfPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Email Account') {
    const eaPreferred = [
      'email_id',
      'domain',
      'default_outgoing',
      'default_incoming',
      'enable_incoming',
      'enable_outgoing',
      'append_to',
    ];
    eaPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Email Template') {
    const etPreferred = ['subject', 'response', 'response_html', 'use_html', 'reference_doctype'];
    etPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Email Digest') {
    const edPreferred = ['enabled', 'company', 'frequency'];
    edPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Data Import') {
    const diPreferred = ['status', 'reference_doctype', 'import_type', 'import_file', 'google_sheets_url'];
    diPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Bulk Transaction Log') {
    const btlPreferred = ['date', 'log_entries', 'succeeded', 'failed'];
    btlPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Transaction Deletion Record') {
    const tdrPreferred = ['status', 'company', 'clear_notifications', 'delete_transactions'];
    tdrPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Incoming Call Settings') {
    const icsPreferred = ['call_routing', 'greeting_message', 'agent_busy_message', 'agent_unavailable_message'];
    icsPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Voice Call Settings') {
    const vcsPreferred = ['user', 'call_receiving_device', 'greeting_message', 'agent_busy_message', 'agent_unavailable_message'];
    vcsPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Call Log') {
    const clPreferred = ['from', 'status', 'to', 'duration', 'type', 'start_time', 'end_time'];
    clPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Telephony Call Type') {
    const tctPreferred = ['call_type', 'amended_from'];
    tctPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Communication Medium') {
    const cmPreferred = ['communication_medium_type', 'communication_channel', 'catch_all', 'provider', 'disabled'];
    cmPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Code List') {
    const clistPreferred = ['title', 'canonical_uri', 'version', 'publisher', 'publisher_id'];
    clistPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else if (meta?.name === 'Common Code') {
    const ccPreferred = ['title', 'code_list', 'common_code', 'description', 'canonical_uri'];
    ccPreferred.forEach((fn) => {
      if (metaFieldMap.has(fn)) fields.add(fn);
    });
  } else {
    const listCandidates = metaFields.filter(
      (f) =>
        f.in_list_view &&
        !['Section Break', 'Column Break', 'Tab Break', 'HTML', 'Table', 'Button'].includes(
          f.fieldtype
        )
    );
    for (const f of listCandidates.slice(0, 6)) {
      fields.add(f.fieldname);
    }
    if (metaFieldMap.has('disabled')) fields.add('disabled');
  }

  if (metaFieldMap.has('status')) fields.add('status');
  if (!isVirtualDoc(meta?.name, Boolean(meta?.is_virtual))) {
    fields.add('_comments');
    fields.add('_liked_by');
  }

  return Array.from(fields);
}

async function listVirtualDocs(doctype, { fields, search = '', filters = [], start = 0, limit = 50, orderBy = 'creation desc' } = {}) {
  const safeStart = Math.max(0, Number.parseInt(start, 10) || 0);
  const safeLimit = Math.min(Math.max(1, Number.parseInt(limit, 10) || 20), 200);
  const body = {
    doctype,
    fields: fields || ['name', 'modified'],
    start: safeStart,
    page_length: safeLimit,
    order_by: orderBy || 'creation desc',
  };
  if (doctype !== 'RQ Worker' && Array.isArray(filters) && filters.length > 0) {
    body.filters = filters;
  }

  const res = await apiRequest('/api/method/frappe.desk.reportview.get_list', {
    method: 'POST',
    body,
  });
  let rows = Array.isArray(res?.message) ? res.message : Array.isArray(res?.data) ? res.data : [];

  const trimmed = String(search || '').trim().toLowerCase();
  if (trimmed) {
    rows = rows.filter((r) =>
      Object.values(r || {}).some((v) => v !== null && v !== undefined && String(v).toLowerCase().includes(trimmed))
    );
  }
  return rows;
}

export async function listDocs(
  doctype,
  { fields, search = '', filters = [], start = 0, limit = 30, orderBy = 'modified desc', isVirtual = false } = {}
) {
  if (isVirtualDoc(doctype, isVirtual)) {
    return listVirtualDocs(doctype, { fields, search, filters, start, limit, orderBy });
  }

  const params = {
    fields: JSON.stringify(fields || ['name', 'modified']),
    order_by: orderBy || 'modified desc',
    limit_start: start,
    limit_page_length: limit,
  };

  if (filters.length > 0) {
    params.filters = JSON.stringify(filters);
  }

  const trimmed = search.trim();
  if (trimmed) {
    const orFilters = [['name', 'like', `%${trimmed}%`]];
    (fields || []).forEach((f) => {
      if (
        !['name', 'modified', 'docstatus', 'creation', 'disabled', '_comments', '_liked_by'].includes(f)
      ) {
        orFilters.push([f, 'like', `%${trimmed}%`]);
      }
    });
    params.or_filters = JSON.stringify(orFilters.slice(0, 4));
  }

  let res;
  try {
    res = await apiRequest(`/api/resource/${encodeURIComponent(doctype)}`, { params });
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    const hasMetaFields = (fields || []).some((f) => f === '_comments' || f === '_liked_by');
    if (hasMetaFields && (msg.includes('_comments') || msg.includes('_liked_by') || err?.status === 417 || err?.status === 403)) {
      const safeFields = (fields || []).filter((f) => f !== '_comments' && f !== '_liked_by');
      return listDocs(doctype, { fields: safeFields, search, filters, start, limit, orderBy, isVirtual });
    }
    if (String(err?.message || '').includes('slice indices') || err?.status >= 500) {
      return listVirtualDocs(doctype, { fields, search, filters, start, limit, orderBy });
    }
    throw err;
  }
  const remoteRows = res?.data || [];
  if (!isSandboxMode()) return remoteRows;

  const merged = mergeSandboxList(doctype, remoteRows);
  if (!trimmed) return merged;
  const q = trimmed.toLowerCase();
  return merged.filter((r) =>
    Object.values(r).some((v) => v !== null && v !== undefined && String(v).toLowerCase().includes(q))
  );
}

export async function getDocCount(doctype, filters = [], { isVirtual = false } = {}) {
  try {
    if (isVirtualDoc(doctype, isVirtual)) {
      const body = { doctype };
      if (doctype !== 'RQ Worker' && Array.isArray(filters) && filters.length > 0) {
        body.filters = filters;
      }
      const res = await apiRequest('/api/method/frappe.desk.reportview.get_count', {
        method: 'POST',
        body,
      });
      return Number(res?.message || 0);
    }

    const res = await apiRequest('/api/method/frappe.client.get_count', {
      params: {
        doctype,
        filters: filters.length > 0 ? JSON.stringify(filters) : undefined,
      },
    });
    const remoteCount = Number(res?.message || 0);
    if (!isSandboxMode()) return remoteCount;
    const localExtra = mergeSandboxList(doctype, []).length;
    return remoteCount + localExtra;
  } catch {
    return null;
  }
}

export async function getDoc(doctype, name) {
  const target = name || doctype;
  if (isSandboxMode()) {
    const localOnly = getSandboxDoc(doctype, target, null);
    try {
      const res = await apiRequest(
        `/api/resource/${encodeURIComponent(doctype)}/${encodeURIComponent(target)}`
      );
      return getSandboxDoc(doctype, target, res?.data || null);
    } catch (err) {
      if (localOnly) return localOnly;
      throw err;
    }
  }

  try {
    const res = await apiRequest(
      `/api/resource/${encodeURIComponent(doctype)}/${encodeURIComponent(target)}`
    );
    return res?.data || null;
  } catch (err) {
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) throw err;
    const docRes = await apiRequest('/api/method/frappe.desk.form.load.getdoc', {
      params: { doctype, name: target },
    });
    return docRes?.docs?.[0] || null;
  }
}

export async function saveDoc(doctype, doc, { isNew = false, isSingle = false } = {}) {
  if (isSandboxMode()) {
    return saveSandboxDoc(doctype, doc, { isNew, isSingle });
  }

  if (isSingle) {
    const res = await apiRequest(
      `/api/resource/${encodeURIComponent(doctype)}/${encodeURIComponent(doctype)}`,
      { method: 'PUT', body: doc }
    );
    triggerLiveSync({ silent: true, source: 'mutation' });
    return res?.data || doc;
  }

  if (isNew) {
    const res = await apiRequest(`/api/resource/${encodeURIComponent(doctype)}`, {
      method: 'POST',
      body: { doctype, ...doc },
    });
    triggerLiveSync({ silent: true, source: 'mutation' });
    return res?.data;
  }

  const res = await apiRequest(
    `/api/resource/${encodeURIComponent(doctype)}/${encodeURIComponent(doc.name)}`,
    { method: 'PUT', body: doc }
  );
  triggerLiveSync({ silent: true, source: 'mutation' });
  return res?.data;
}

export async function submitDoc(doc) {
  if (isSandboxMode()) {
    return submitSandboxDoc(doc.doctype || 'Document', doc);
  }

  const res = await apiRequest('/api/method/frappe.client.submit', {
    method: 'POST',
    body: { doc },
  });
  triggerLiveSync({ silent: true, source: 'mutation' });
  return res?.message || doc;
}

export async function cancelDoc(doctype, name) {
  if (isSandboxMode()) {
    const current = await getDoc(doctype, name).catch(() => ({}));
    return cancelSandboxDoc(doctype, name, current || {});
  }

  const res = await apiRequest('/api/method/frappe.client.cancel', {
    method: 'POST',
    body: { doctype, name },
  });
  triggerLiveSync({ silent: true, source: 'mutation' });
  return res?.message;
}

export async function deleteDoc(doctype, name) {
  if (isSandboxMode()) {
    deleteSandboxDoc(doctype, name);
    return { message: 'ok' };
  }

  const res = await apiRequest(
    `/api/resource/${encodeURIComponent(doctype)}/${encodeURIComponent(name)}`,
    { method: 'DELETE' }
  );
  triggerLiveSync({ silent: true, source: 'mutation' });
  return res;
}

export async function searchLinkOptions(doctype, txt = '', filters = undefined) {
  try {
    const res = await apiRequest('/api/method/frappe.desk.search.search_link', {
      method: 'POST',
      body: {
        doctype,
        txt,
        page_length: 25,
        filters: filters || undefined,
      },
    });
    const remoteOpts = (res?.message || res?.results || []).map((r) => ({
      value: r.value || r.name,
      description: r.description || '',
    }));
    if (!isSandboxMode()) return remoteOpts;

    const merged = mergeSandboxList(doctype, []);
    const localMatches = merged
      .filter((d) => !txt || String(d.name || '').toLowerCase().includes(txt.toLowerCase()))
      .map((d) => ({ value: d.name, description: 'PWA Local' }));
    return [...localMatches, ...remoteOpts];
  } catch {
    const list = await listDocs(doctype, {
      fields: ['name'],
      search: txt,
      limit: 25,
    }).catch(() => []);
    return list.map((d) => ({ value: d.name, description: '' }));
  }
}

export async function getDocAttachments(doctype, name) {
  let remote = [];
  try {
    const res = await apiRequest('/api/resource/File', {
      params: {
        fields: JSON.stringify(['name', 'file_name', 'file_url', 'is_private', 'creation']),
        filters: JSON.stringify([
          ['attached_to_doctype', '=', doctype],
          ['attached_to_name', '=', name],
        ]),
        order_by: 'creation desc',
        limit_page_length: 100,
      },
    });
    remote = res?.data || [];
  } catch {
    remote = [];
  }

  if (remote.length === 0) {
    try {
      const docRes = await apiRequest('/api/method/frappe.desk.form.load.getdoc', {
        params: { doctype, name },
      });
      const attached = docRes?.docinfo?.attachments || [];
      if (Array.isArray(attached) && attached.length > 0) {
        remote = attached;
      }
    } catch {
      // Ignore fallback error
    }
  }

  return isSandboxMode() ? mergeSandboxFiles(doctype, name, remote) : remote;
}

export async function uploadDocFile(doctype, name, file, isPrivate = false) {
  if (isSandboxMode()) {
    return await saveSandboxFile(doctype, name, file);
  }

  const formData = new FormData();
  formData.append('file', file, file.name || `attachment-${Date.now()}`);
  formData.append('doctype', doctype);
  formData.append('docname', name);
  formData.append('is_private', isPrivate ? '1' : '0');
  formData.append('from_form', '1');

  const res = await apiRequest('/api/method/upload_file', {
    method: 'POST',
    body: formData,
    isFormData: true,
  });
  return res?.message || res?.data || res;
}

export async function deleteDocAttachment(doctype, name, file) {
  const fileName = file?.name || '';
  const fileUrl = file?.file_url || '';

  if (isSandboxMode()) {
    deleteSandboxFile(doctype, name, fileName, fileUrl);
    return true;
  }

  if (!fileName || String(fileName).startsWith('primary-')) {
    return true;
  }

  try {
    await apiRequest('/api/method/frappe.desk.form.utils.remove_attach', {
      method: 'POST',
      body: {
        fid: fileName,
        dt: doctype,
        dn: name,
      },
    });
    return true;
  } catch {
    await apiRequest(`/api/resource/File/${encodeURIComponent(fileName)}`, {
      method: 'DELETE',
    });
    return true;
  }
}
