const BASE_STORAGE_KEY = 'akuren_erp_pwa_sandbox_v1';
let activeSandboxUser = 'guest';

export function setSandboxUser(email) {
  activeSandboxUser = (email && String(email).trim().toLowerCase()) || 'guest';
}

function getStorageKey() {
  return `${BASE_STORAGE_KEY}::${activeSandboxUser}`;
}

export function isSandboxMode() {
  return String(import.meta.env.VITE_PWA_SANDBOX_MODE || '').toLowerCase() === 'true';
}

function emptyState() {
  return {
    docs: {}, // { [doctype]: { created: [], updated: {}, deleted: [] } }
    binDeltas: {}, // { "item_code::warehouse": number }
    binOverrides: {}, // { "item_code::warehouse": number }
    ledgerEntries: [], // Stock Ledger Entry rows created locally
    files: [], // Attached files saved as data URLs
    deletedFiles: [], // { name, file_url, doctype, docname } deleted in sandbox
    counters: {}, // Auto-increment counters per doctype
  };
}

export function loadSandboxState() {
  try {
    const raw = localStorage.getItem(getStorageKey());
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw);
    return { ...emptyState(), ...parsed };
  } catch {
    return emptyState();
  }
}

export function saveSandboxState(state) {
  localStorage.setItem(getStorageKey(), JSON.stringify(state));
}

export function resetSandboxState() {
  localStorage.removeItem(getStorageKey());
}

export function clearAllSandboxStates() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const keysToRemove = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(BASE_STORAGE_KEY)) keysToRemove.push(k);
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage access failures
  }
}

export function getSandboxSummary() {
  const state = loadSandboxState();
  let changeCount = 0;
  Object.values(state.docs).forEach((bucket) => {
    changeCount += (bucket.created?.length || 0) + Object.keys(bucket.updated || {}).length + (bucket.deleted?.length || 0);
  });
  changeCount += state.files.length + state.ledgerEntries.length;
  return {
    changeCount,
    filesCount: state.files.length,
    ledgerCount: state.ledgerEntries.length,
  };
}

function ensureBucket(state, doctype) {
  if (!state.docs[doctype]) {
    state.docs[doctype] = { created: [], updated: {}, deleted: [] };
  }
  return state.docs[doctype];
}

function nextLocalName(state, doctype) {
  const count = (state.counters[doctype] || 0) + 1;
  state.counters[doctype] = count;
  const prefix = doctype
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase()
    .slice(0, 4);
  return `PWA-${prefix || 'DOC'}-${String(count).padStart(4, '0')}`;
}

function nowTimestamp() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

export function mergeSandboxList(doctype, remoteRows = []) {
  const state = loadSandboxState();
  const bucket = state.docs[doctype];
  if (!bucket) return remoteRows;

  const deletedSet = new Set(bucket.deleted || []);
  const updatedMap = bucket.updated || {};

  const mergedRemote = remoteRows
    .filter((r) => !deletedSet.has(r.name))
    .map((r) => (updatedMap[r.name] ? { ...r, ...updatedMap[r.name] } : r));

  const created = (bucket.created || []).filter((r) => !deletedSet.has(r.name));
  return [...created, ...mergedRemote];
}

export function getSandboxDoc(doctype, name, remoteDoc = null) {
  const state = loadSandboxState();
  const bucket = state.docs[doctype];
  if (!bucket) return remoteDoc;
  if ((bucket.deleted || []).includes(name)) return null;

  const created = (bucket.created || []).find((d) => d.name === name);
  if (created) return created;

  if (remoteDoc && bucket.updated?.[name]) {
    return { ...remoteDoc, ...bucket.updated[name] };
  }
  if (!remoteDoc && bucket.updated?.[name]) {
    return bucket.updated[name];
  }
  return remoteDoc;
}

export function saveSandboxDoc(doctype, doc, { isNew = false, isSingle = false } = {}) {
  const state = loadSandboxState();
  const bucket = ensureBucket(state, doctype);
  const ts = nowTimestamp();

  if (isSingle) {
    const updated = { ...doc, name: doctype, doctype, modified: ts };
    bucket.updated[doctype] = updated;
    saveSandboxState(state);
    return updated;
  }

  if (isNew || !doc.name) {
    const assignedName =
      doc.name ||
      (doctype === 'Item' && doc.item_code ? doc.item_code : nextLocalName(state, doctype));
    const createdDoc = {
      ...doc,
      doctype,
      name: assignedName,
      creation: ts,
      modified: ts,
      docstatus: doc.docstatus ?? 0,
    };
    bucket.created = [createdDoc, ...(bucket.created || []).filter((d) => d.name !== assignedName)];
    bucket.deleted = (bucket.deleted || []).filter((n) => n !== assignedName);
    saveSandboxState(state);
    return createdDoc;
  }

  const createdIdx = (bucket.created || []).findIndex((d) => d.name === doc.name);
  const updatedDoc = { ...doc, doctype, modified: ts };
  if (createdIdx >= 0) {
    bucket.created[createdIdx] = updatedDoc;
  } else {
    bucket.updated[doc.name] = updatedDoc;
  }
  saveSandboxState(state);
  return updatedDoc;
}

export function submitSandboxDoc(doctype, doc) {
  const saved = saveSandboxDoc(doctype, { ...doc, docstatus: 1 }, { isNew: !doc.name });
  if (doctype === 'Stock Entry') {
    applyStockEntryToSandboxBins(saved);
  } else if (doctype === 'Stock Reconciliation') {
    applyStockReconToSandboxBins(saved);
  }
  return saved;
}

export function cancelSandboxDoc(doctype, name, currentDoc = {}) {
  return saveSandboxDoc(doctype, { ...currentDoc, name, docstatus: 2 }, { isNew: false });
}

export function deleteSandboxDoc(doctype, name) {
  const state = loadSandboxState();
  const bucket = ensureBucket(state, doctype);
  bucket.created = (bucket.created || []).filter((d) => d.name !== name);
  delete bucket.updated[name];
  if (!bucket.deleted.includes(name)) {
    bucket.deleted.push(name);
  }
  saveSandboxState(state);
}

function binKey(itemCode, warehouse) {
  return `${itemCode}::${warehouse}`;
}

function applyStockEntryToSandboxBins(entry) {
  const state = loadSandboxState();
  const postingDate = entry.posting_date || new Date().toISOString().slice(0, 10);
  const postingTime = entry.posting_time || new Date().toTimeString().slice(0, 8);

  (entry.items || []).forEach((line, idx) => {
    const qty = Number(line.qty || 0);
    if (!qty || !line.item_code) return;

    if (line.s_warehouse) {
      const k = binKey(line.item_code, line.s_warehouse);
      state.binDeltas[k] = (state.binDeltas[k] || 0) - qty;
      state.ledgerEntries.unshift({
        name: `PWA-SLE-${Date.now()}-${idx}-S`,
        item_code: line.item_code,
        warehouse: line.s_warehouse,
        posting_date: postingDate,
        posting_time: postingTime,
        voucher_type: 'Stock Entry',
        voucher_no: entry.name,
        actual_qty: -qty,
        qty_after_transaction: state.binDeltas[k],
        stock_uom: line.stock_uom || 'Nos',
      });
    }

    if (line.t_warehouse) {
      const k = binKey(line.item_code, line.t_warehouse);
      state.binDeltas[k] = (state.binDeltas[k] || 0) + qty;
      state.ledgerEntries.unshift({
        name: `PWA-SLE-${Date.now()}-${idx}-T`,
        item_code: line.item_code,
        warehouse: line.t_warehouse,
        posting_date: postingDate,
        posting_time: postingTime,
        voucher_type: 'Stock Entry',
        voucher_no: entry.name,
        actual_qty: qty,
        qty_after_transaction: state.binDeltas[k],
        stock_uom: line.stock_uom || 'Nos',
      });
    }
  });

  saveSandboxState(state);
}

function applyStockReconToSandboxBins(recon) {
  const state = loadSandboxState();
  const postingDate = recon.posting_date || new Date().toISOString().slice(0, 10);
  const postingTime = new Date().toTimeString().slice(0, 8);

  (recon.items || []).forEach((line, idx) => {
    const wh = line.warehouse || recon.set_warehouse;
    if (!line.item_code || !wh) return;
    const qty = Number(line.qty ?? 0);
    const k = binKey(line.item_code, wh);
    state.binOverrides[k] = qty;
    delete state.binDeltas[k];

    state.ledgerEntries.unshift({
      name: `PWA-SLE-${Date.now()}-${idx}-R`,
      item_code: line.item_code,
      warehouse: wh,
      posting_date: postingDate,
      posting_time: postingTime,
      voucher_type: 'Stock Reconciliation',
      voucher_no: recon.name,
      actual_qty: qty,
      qty_after_transaction: qty,
      stock_uom: line.stock_uom || 'Nos',
    });
  });

  saveSandboxState(state);
}

export function mergeSandboxBins(remoteBins = [], { itemCode = '', warehouse = '' } = {}) {
  const state = loadSandboxState();
  const map = new Map();

  remoteBins.forEach((b) => {
    map.set(binKey(b.item_code, b.warehouse), { ...b });
  });

  const allKeys = new Set([
    ...Object.keys(state.binOverrides || {}),
    ...Object.keys(state.binDeltas || {}),
  ]);

  allKeys.forEach((k) => {
    const [ic, wh] = k.split('::');
    if (itemCode && ic !== itemCode) return;
    if (warehouse && warehouse !== 'ALL' && wh !== warehouse) return;

    const existing = map.get(k) || {
      name: `PWA-BIN-${k}`,
      item_code: ic,
      warehouse: wh,
      actual_qty: 0,
      reserved_qty: 0,
      ordered_qty: 0,
      projected_qty: 0,
      stock_uom: 'Nos',
    };

    let nextQty = Number(existing.actual_qty || 0);
    if (state.binOverrides && Object.prototype.hasOwnProperty.call(state.binOverrides, k)) {
      nextQty = Number(state.binOverrides[k]);
    } else if (state.binDeltas && Object.prototype.hasOwnProperty.call(state.binDeltas, k)) {
      nextQty += Number(state.binDeltas[k]);
    }

    map.set(k, {
      ...existing,
      actual_qty: nextQty,
      projected_qty: nextQty - Number(existing.reserved_qty || 0) + Number(existing.ordered_qty || 0),
    });
  });

  return Array.from(map.values()).sort((a, b) => Number(b.actual_qty || 0) - Number(a.actual_qty || 0));
}

export function mergeSandboxLedger(remoteLedger = [], { itemCode = '', warehouse = '' } = {}) {
  const state = loadSandboxState();
  const local = (state.ledgerEntries || []).filter((row) => {
    if (itemCode && row.item_code !== itemCode) return false;
    if (warehouse && warehouse !== 'ALL' && row.warehouse !== warehouse) return false;
    return true;
  });
  return [...local, ...remoteLedger];
}

export async function saveSandboxFile(doctype, docname, file) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const state = loadSandboxState();
  const entry = {
    name: `PWA-FILE-${Date.now()}`,
    file_name: file.name || `photo-${Date.now()}.jpg`,
    file_url: dataUrl,
    attached_to_doctype: doctype,
    attached_to_name: docname,
    is_private: 0,
    creation: nowTimestamp(),
  };
  state.files.unshift(entry);
  saveSandboxState(state);
  return entry;
}

export function mergeSandboxFiles(doctype, docname, remoteFiles = []) {
  const state = loadSandboxState();
  const deleted = (state.deletedFiles || []).filter(
    (d) => d.doctype === doctype && d.docname === docname
  );
  const deletedNames = new Set(deleted.map((d) => d.name).filter(Boolean));
  const deletedUrls = new Set(deleted.map((d) => d.file_url).filter(Boolean));

  const filteredRemote = remoteFiles.filter(
    (f) => !deletedNames.has(f.name) && !(f.file_url && deletedUrls.has(f.file_url))
  );
  const local = (state.files || []).filter(
    (f) =>
      f.attached_to_doctype === doctype &&
      f.attached_to_name === docname &&
      !deletedNames.has(f.name) &&
      !(f.file_url && deletedUrls.has(f.file_url))
  );
  return [...local, ...filteredRemote];
}

export function deleteSandboxFile(doctype, docname, fileName, fileUrl = '') {
  const state = loadSandboxState();
  state.files = (state.files || []).filter((f) => {
    if (f.attached_to_doctype !== doctype || f.attached_to_name !== docname) return true;
    if (fileName && f.name === fileName) return false;
    if (fileUrl && f.file_url === fileUrl) return false;
    return true;
  });

  if (fileName && !String(fileName).startsWith('PWA-FILE-')) {
    state.deletedFiles = state.deletedFiles || [];
    state.deletedFiles.push({
      name: fileName,
      file_url: fileUrl || '',
      doctype,
      docname,
    });
  }
  saveSandboxState(state);
}
