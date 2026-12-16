import { apiRequest } from './client';
import { triggerLiveSync } from '../hooks/useLiveSync';
import { deleteDocAttachment } from './doctype';
import {
  getSandboxDoc,
  isSandboxMode,
  mergeSandboxBins,
  mergeSandboxFiles,
  mergeSandboxList,
  saveSandboxDoc,
  saveSandboxFile,
} from './sandboxStore';

const ITEM_LIST_FIELDS = [
  'name',
  'item_code',
  'item_name',
  'item_group',
  'stock_uom',
  'image',
  'is_stock_item',
  'safety_stock',
  'standard_rate',
  'valuation_rate',
  'disabled',
  'modified',
];

export function resolveItemGroupDescendants(groupName, groups = []) {
  if (!groupName || groupName === 'ALL') return [];
  const childrenMap = new Map();
  (groups || []).forEach((g) => {
    if (!g?.name || !g?.parent_item_group) return;
    if (!childrenMap.has(g.parent_item_group)) {
      childrenMap.set(g.parent_item_group, []);
    }
    childrenMap.get(g.parent_item_group).push(g.name);
  });

  const visited = new Set([groupName]);
  const queue = [groupName];
  while (queue.length > 0) {
    const current = queue.shift();
    const children = childrenMap.get(current) || [];
    children.forEach((child) => {
      if (!visited.has(child)) {
        visited.add(child);
        queue.push(child);
      }
    });
  }
  return Array.from(visited);
}

export async function fetchItems({
  search = '',
  itemGroup = '',
  itemGroups = null,
  extraFilters = [],
  orderBy = 'modified desc',
  limit = 40,
  start = 0,
} = {}) {
  const hasDisabledFilter = (extraFilters || []).some(
    (f) => Array.isArray(f) && f[0] === 'disabled'
  );
  const filters = hasDisabledFilter ? [] : [['disabled', '=', 0]];
  let targetGroups = null;
  if (itemGroup && itemGroup !== 'ALL') {
    targetGroups = Array.isArray(itemGroups)
      ? resolveItemGroupDescendants(itemGroup, itemGroups)
      : [itemGroup];
    if (targetGroups.length > 1) {
      filters.push(['item_group', 'in', targetGroups]);
    } else {
      filters.push(['item_group', '=', itemGroup]);
    }
  }
  if (Array.isArray(extraFilters) && extraFilters.length > 0) {
    filters.push(...extraFilters);
  }

  const trimmed = search.trim();
  const params = {
    fields: JSON.stringify(ITEM_LIST_FIELDS),
    filters: JSON.stringify(filters),
    order_by: orderBy || 'modified desc',
    limit_start: start,
    limit_page_length: limit,
  };

  if (trimmed) {
    params.or_filters = JSON.stringify([
      ['item_code', 'like', `%${trimmed}%`],
      ['item_name', 'like', `%${trimmed}%`],
      ['description', 'like', `%${trimmed}%`],
    ]);
  }

  const res = await apiRequest('/api/resource/Item', { params });
  const remote = res?.data || [];
  if (!isSandboxMode()) return remote;

  let merged = mergeSandboxList('Item', remote);
  if (targetGroups && targetGroups.length > 0) {
    const groupSet = new Set(targetGroups);
    merged = merged.filter((it) => groupSet.has(it.item_group));
  }
  if (trimmed) {
    const q = trimmed.toLowerCase();
    merged = merged.filter(
      (it) =>
        String(it.item_code || '').toLowerCase().includes(q) ||
        String(it.item_name || '').toLowerCase().includes(q) ||
        String(it.description || '').toLowerCase().includes(q) ||
        (it.barcodes || []).some((b) => String(b.barcode || '').toLowerCase().includes(q))
    );
  }
  return merged;
}

export async function fetchItemGroups() {
  const res = await apiRequest('/api/resource/Item Group', {
    params: {
      fields: JSON.stringify(['name', 'parent_item_group', 'is_group']),
      order_by: 'name asc',
      limit_page_length: 500,
    },
  });
  const remote = res?.data || [];
  return isSandboxMode() ? mergeSandboxList('Item Group', remote) : remote;
}

export async function fetchUoms() {
  const res = await apiRequest('/api/resource/UOM', {
    params: {
      fields: JSON.stringify(['name']),
      filters: JSON.stringify([['enabled', '=', 1]]),
      order_by: 'name asc',
      limit_page_length: 500,
    },
  });
  return res?.data || [];
}

export async function fetchItemDetail(itemCode) {
  if (isSandboxMode()) {
    const localOnly = getSandboxDoc('Item', itemCode, null);
    try {
      const res = await apiRequest(`/api/resource/Item/${encodeURIComponent(itemCode)}`);
      return getSandboxDoc('Item', itemCode, res?.data || null);
    } catch (err) {
      if (localOnly) return localOnly;
      throw err;
    }
  }

  const res = await apiRequest(`/api/resource/Item/${encodeURIComponent(itemCode)}`);
  return res?.data || null;
}

export async function createItem(payload) {
  if (isSandboxMode()) {
    return saveSandboxDoc(
      'Item',
      {
        ...payload,
        name: payload.item_code,
        disabled: 0,
      },
      { isNew: true }
    );
  }

  const res = await apiRequest('/api/resource/Item', {
    method: 'POST',
    body: payload,
  });
  triggerLiveSync({ silent: true, source: 'mutation' });
  return res?.data || null;
}

export async function updateItem(itemCode, payload) {
  if (isSandboxMode()) {
    const existing = await fetchItemDetail(itemCode).catch(() => ({ item_code: itemCode }));
    return saveSandboxDoc('Item', { ...existing, ...payload, name: itemCode }, { isNew: false });
  }

  const res = await apiRequest(`/api/resource/Item/${encodeURIComponent(itemCode)}`, {
    method: 'PUT',
    body: payload,
  });
  triggerLiveSync({ silent: true, source: 'mutation' });
  return res?.data || null;
}

export async function fetchItemBins(itemCode) {
  let remote = [];
  try {
    const res = await apiRequest('/api/resource/Bin', {
      params: {
        fields: JSON.stringify([
          'name',
          'item_code',
          'warehouse',
          'actual_qty',
          'reserved_qty',
          'ordered_qty',
          'projected_qty',
          'stock_uom',
          'valuation_rate',
        ]),
        filters: JSON.stringify([['item_code', '=', itemCode]]),
        order_by: 'actual_qty desc',
        limit_page_length: 100,
      },
    });
    remote = res?.data || [];
  } catch {
    remote = [];
  }
  return isSandboxMode() ? mergeSandboxBins(remote, { itemCode }) : remote;
}

export async function fetchItemAttachments(itemCode) {
  let remote = [];
  try {
    const res = await apiRequest('/api/resource/File', {
      params: {
        fields: JSON.stringify(['name', 'file_name', 'file_url', 'is_private', 'creation']),
        filters: JSON.stringify([
          ['attached_to_doctype', '=', 'Item'],
          ['attached_to_name', '=', itemCode],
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
        params: { doctype: 'Item', name: itemCode },
      });
      const attached = docRes?.docinfo?.attachments || [];
      if (Array.isArray(attached) && attached.length > 0) {
        remote = attached;
      }
    } catch {
      // Ignore fallback failure if offline or unauthorized
    }
  }

  return isSandboxMode() ? mergeSandboxFiles('Item', itemCode, remote) : remote;
}

export async function uploadItemPhoto(itemCode, file, isPrivate = false) {
  if (isSandboxMode()) {
    return await saveSandboxFile('Item', itemCode, file);
  }

  const fileName = file?.name || `part-${Date.now()}.jpg`;
  const formData = new FormData();
  formData.append('file', file, fileName);
  formData.append('doctype', 'Item');
  formData.append('docname', itemCode);
  formData.append('is_private', isPrivate ? '1' : '0');
  formData.append('from_form', '1');

  const res = await apiRequest('/api/method/upload_file', {
    method: 'POST',
    body: formData,
    isFormData: true,
  });
  triggerLiveSync({ silent: true, source: 'mutation' });
  return res?.message || res?.data || res;
}

export async function deleteItemPhoto(itemCode, file, isPrimary = false, nextPrimaryUrl = '') {
  await deleteDocAttachment('Item', itemCode, file);
  if (isPrimary) {
    return await updateItem(itemCode, { image: nextPrimaryUrl || '' });
  }
  triggerLiveSync({ silent: true, source: 'mutation' });
  return null;
}

export async function lookupItemByBarcode(barcode) {
  const code = String(barcode || '').trim();
  if (!code) return null;

  if (isSandboxMode()) {
    const localItems = mergeSandboxList('Item', []);
    const localHit = localItems.find(
      (it) =>
        it.item_code === code ||
        (it.barcodes || []).some((b) => String(b.barcode || '') === code)
    );
    if (localHit) return localHit;
  }

  try {
    const scanRes = await apiRequest('/api/method/erpnext.stock.utils.scan_barcode', {
      params: { search_value: code },
    });
    if (scanRes?.message?.item_code) {
      return await fetchItemDetail(scanRes.message.item_code);
    }
  } catch {
    // Fallback below
  }

  try {
    return await fetchItemDetail(code);
  } catch {
    const matches = await fetchItems({ search: code, limit: 5 });
    return matches[0] || null;
  }
}

export async function fetchTotalItemCount() {
  try {
    const res = await apiRequest('/api/method/frappe.client.get_count', {
      params: {
        doctype: 'Item',
        filters: JSON.stringify({ disabled: 0 }),
      },
    });
    const remoteCount = Number(res?.message || 0);
    if (!isSandboxMode()) return remoteCount;
    const localCreated = mergeSandboxList('Item', []);
    return remoteCount + localCreated.length;
  } catch {
    return null;
  }
}

async function fetchNonZeroBins(fields = ['item_code', 'actual_qty']) {
  const pageSize = 1000;
  const remoteBins = [];
  for (let page = 0; page < 15; page += 1) {
    const res = await apiRequest('/api/resource/Bin', {
      params: {
        fields: JSON.stringify(fields),
        filters: JSON.stringify([['actual_qty', '!=', 0]]),
        order_by: 'name asc',
        limit_start: page * pageSize,
        limit_page_length: pageSize,
      },
    });
    const batch = res?.data || [];
    remoteBins.push(...batch);
    if (batch.length < pageSize) break;
  }
  return isSandboxMode() ? mergeSandboxBins(remoteBins) : remoteBins;
}

export async function fetchItemStockTotals() {
  try {
    const bins = await fetchNonZeroBins(['item_code', 'actual_qty']);
    const byItem = {};
    bins.forEach((bin) => {
      if (!bin?.item_code) return;
      byItem[bin.item_code] = (byItem[bin.item_code] || 0) + Number(bin.actual_qty || 0);
    });
    return { byItem, available: true };
  } catch {
    return { byItem: {}, available: false };
  }
}

export async function fetchItemMetaByCodes(itemCodes = []) {
  const uniqueCodes = Array.from(new Set(itemCodes.filter(Boolean)));
  if (uniqueCodes.length === 0) return {};

  const map = {};
  if (isSandboxMode()) {
    mergeSandboxList('Item', []).forEach((it) => {
      if (it?.item_code) {
        map[it.item_code] = {
          item_name: it.item_name || '',
          item_group: it.item_group || '',
        };
      }
    });
  }

  try {
    const chunkSize = 50;
    const chunks = [];
    for (let i = 0; i < uniqueCodes.length; i += chunkSize) {
      chunks.push(uniqueCodes.slice(i, i + chunkSize));
    }

    const responses = await Promise.all(
      chunks.map((chunk) =>
        apiRequest('/api/resource/Item', {
          params: {
            fields: JSON.stringify(['item_code', 'item_name', 'item_group']),
            filters: JSON.stringify([['item_code', 'in', chunk]]),
            limit_page_length: chunk.length,
          },
        }).catch(() => null)
      )
    );

    responses.forEach((res) => {
      (res?.data || []).forEach((item) => {
        if (item?.item_code && !map[item.item_code]) {
          map[item.item_code] = {
            item_name: item.item_name || '',
            item_group: item.item_group || '',
          };
        }
      });
    });
  } catch {
    // Keep partial or empty map safely
  }
  return map;
}

export async function fetchItemNamesByCodes(itemCodes = []) {
  const meta = await fetchItemMetaByCodes(itemCodes);
  const names = {};
  Object.entries(meta).forEach(([code, info]) => {
    if (info?.item_name) {
      names[code] = info.item_name;
    }
  });
  return names;
}

export async function fetchCategoryBifurcationSummary(existingGroups = null) {
  const pageSize = 1000;
  const groupsPromise = Array.isArray(existingGroups)
    ? Promise.resolve(existingGroups)
    : fetchItemGroups().catch(() => []);

  const fetchAllActiveItems = async () => {
    const remoteItems = [];
    for (let page = 0; page < 15; page += 1) {
      const res = await apiRequest('/api/resource/Item', {
        params: {
          fields: JSON.stringify(['item_code', 'item_group', 'is_stock_item', 'safety_stock']),
          filters: JSON.stringify([['disabled', '=', 0]]),
          order_by: 'item_code asc',
          limit_start: page * pageSize,
          limit_page_length: pageSize,
        },
      });
      const batch = res?.data || [];
      remoteItems.push(...batch);
      if (batch.length < pageSize) break;
    }
    return isSandboxMode() ? mergeSandboxList('Item', remoteItems) : remoteItems;
  };

  let binsAvailable = true;
  const [groups, allItems, allBins] = await Promise.all([
    groupsPromise,
    fetchAllActiveItems(),
    fetchNonZeroBins(['item_code', 'actual_qty', 'valuation_rate']).catch(() => {
      binsAvailable = false;
      return [];
    }),
  ]);

  const stockByItem = {};
  const valueByItem = {};
  allBins.forEach((bin) => {
    const code = bin?.item_code;
    if (!code) return;
    const qty = Number(bin.actual_qty || 0);
    const valRate = Number(bin.valuation_rate || 0);
    stockByItem[code] = (stockByItem[code] || 0) + qty;
    valueByItem[code] = (valueByItem[code] || 0) + qty * valRate;
  });

  const groupMetaMap = new Map();
  (groups || []).forEach((g) => {
    if (g?.name) groupMetaMap.set(g.name, g);
  });

  const exactStats = new Map();
  const ensureStat = (name) => {
    if (!exactStats.has(name)) {
      const meta = groupMetaMap.get(name);
      exactStats.set(name, {
        name,
        parentGroup: meta?.parent_item_group || '',
        isGroup: Number(meta?.is_group || 0),
        itemCount: 0,
        totalQty: 0,
        totalValue: 0,
        lowStockCount: 0,
      });
    }
    return exactStats.get(name);
  };

  allItems.forEach((it) => {
    const grpName = it?.item_group || 'Uncategorized';
    const stat = ensureStat(grpName);
    stat.itemCount += 1;
    const qty = Number(stockByItem[it.item_code] || 0);
    const val = Number(valueByItem[it.item_code] || 0);
    stat.totalQty += qty;
    stat.totalValue += val;
    if (it.is_stock_item !== 0) {
      const threshold = Number(it.safety_stock) > 0 ? Number(it.safety_stock) : 5;
      if (qty <= threshold) {
        stat.lowStockCount += 1;
      }
    }
  });

  const countsByGroup = {};
  (groups || []).forEach((g) => {
    if (!g?.name) return;
    const descendants = resolveItemGroupDescendants(g.name, groups);
    let total = 0;
    descendants.forEach((d) => {
      total += exactStats.get(d)?.itemCount || 0;
    });
    countsByGroup[g.name] = total;
  });
  exactStats.forEach((stat, grpName) => {
    if (countsByGroup[grpName] === undefined) {
      countsByGroup[grpName] = stat.itemCount;
    }
  });

  const categories = Array.from(exactStats.values())
    .filter((c) => c.itemCount > 0 || c.totalQty !== 0)
    .sort((a, b) => b.itemCount - a.itemCount || a.name.localeCompare(b.name));

  return {
    categories,
    countsByGroup,
    totalItems: allItems.length,
    groups,
    stockTotals: { byItem: stockByItem, available: binsAvailable },
  };
}
