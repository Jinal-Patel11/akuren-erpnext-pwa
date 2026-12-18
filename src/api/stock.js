import { apiRequest } from './client';
import { triggerLiveSync } from '../hooks/useLiveSync';
import {
  isSandboxMode,
  mergeSandboxBins,
  mergeSandboxLedger,
  mergeSandboxList,
  saveSandboxDoc,
  submitSandboxDoc,
} from './sandboxStore';

export async function fetchRecentStockEntries(limit = 20) {
  const res = await apiRequest('/api/resource/Stock Entry', {
    params: {
      fields: JSON.stringify([
        'name',
        'stock_entry_type',
        'posting_date',
        'posting_time',
        'from_warehouse',
        'to_warehouse',
        'docstatus',
        'total_amount',
        'modified',
      ]),
      order_by: 'modified desc',
      limit_page_length: limit,
    },
  });
  const remote = res?.data || [];
  return isSandboxMode() ? mergeSandboxList('Stock Entry', remote).slice(0, limit) : remote;
}

export async function createStockEntry({
  stockEntryType,
  company,
  postingDate,
  fromWarehouse,
  toWarehouse,
  remarks,
  items,
  submit = false,
}) {
  const doc = {
    doctype: 'Stock Entry',
    stock_entry_type: stockEntryType,
    company: company || undefined,
    posting_date: postingDate || undefined,
    from_warehouse: fromWarehouse || undefined,
    to_warehouse: toWarehouse || undefined,
    remarks: remarks || undefined,
    items: items.map((line) => ({
      item_code: line.item_code,
      stock_uom: line.stock_uom,
      qty: Number(line.qty),
      s_warehouse: line.s_warehouse || fromWarehouse || undefined,
      t_warehouse: line.t_warehouse || toWarehouse || undefined,
      basic_rate:
        line.basic_rate !== '' && line.basic_rate !== undefined
          ? Number(line.basic_rate)
          : undefined,
      allow_zero_valuation_rate:
        stockEntryType === 'Material Receipt' && (!line.basic_rate || Number(line.basic_rate) === 0)
          ? 1
          : undefined,
    })),
  };

  if (isSandboxMode()) {
    return submit
      ? submitSandboxDoc('Stock Entry', doc)
      : saveSandboxDoc('Stock Entry', { ...doc, docstatus: 0 }, { isNew: true });
  }

  const created = await apiRequest('/api/resource/Stock Entry', {
    method: 'POST',
    body: doc,
  });

  if (submit && created?.data) {
    const submitted = await apiRequest('/api/method/frappe.client.submit', {
      method: 'POST',
      body: { doc: created.data },
    });
    triggerLiveSync({ silent: true, source: 'mutation' });
    return submitted?.message || created.data;
  }

  triggerLiveSync({ silent: true, source: 'mutation' });
  return created?.data;
}

export async function createStockReconciliation({
  company,
  postingDate,
  warehouse,
  items,
  submit = false,
}) {
  const doc = {
    doctype: 'Stock Reconciliation',
    purpose: 'Stock Reconciliation',
    company: company || undefined,
    posting_date: postingDate || undefined,
    set_warehouse: warehouse || undefined,
    items: items.map((line) => ({
      item_code: line.item_code,
      stock_uom: line.stock_uom,
      warehouse: line.warehouse || warehouse,
      qty: Number(line.counted_qty),
      valuation_rate:
        line.valuation_rate !== '' && line.valuation_rate !== undefined
          ? Number(line.valuation_rate)
          : undefined,
    })),
  };

  if (isSandboxMode()) {
    return submit
      ? submitSandboxDoc('Stock Reconciliation', doc)
      : saveSandboxDoc('Stock Reconciliation', { ...doc, docstatus: 0 }, { isNew: true });
  }

  const created = await apiRequest('/api/resource/Stock Reconciliation', {
    method: 'POST',
    body: doc,
  });

  if (submit && created?.data) {
    const submitted = await apiRequest('/api/method/frappe.client.submit', {
      method: 'POST',
      body: { doc: created.data },
    });
    triggerLiveSync({ silent: true, source: 'mutation' });
    return submitted?.message || created.data;
  }

  triggerLiveSync({ silent: true, source: 'mutation' });
  return created?.data;
}

export async function fetchStockLedger({ itemCode = '', warehouse = '', limit = 200 } = {}) {
  const filters = [['is_cancelled', '=', 0]];
  if (itemCode) filters.push(['item_code', '=', itemCode]);
  if (warehouse && warehouse !== 'ALL') filters.push(['warehouse', '=', warehouse]);

  const res = await apiRequest('/api/resource/Stock Ledger Entry', {
    params: {
      fields: JSON.stringify([
        'name',
        'item_code',
        'warehouse',
        'posting_date',
        'posting_time',
        'voucher_type',
        'voucher_no',
        'actual_qty',
        'qty_after_transaction',
        'stock_uom',
      ]),
      filters: JSON.stringify(filters),
      order_by: 'posting_date desc, posting_time desc, creation desc',
      limit_page_length: limit,
    },
  });
  const remote = res?.data || [];
  return isSandboxMode() ? mergeSandboxLedger(remote, { itemCode, warehouse }) : remote;
}

export async function fetchLowStockItems(limit = 200, warehouse = 'ALL') {
  const filters = [['actual_qty', '<=', 5]];
  if (warehouse && warehouse !== 'ALL') {
    filters.push(['warehouse', '=', warehouse]);
  }
  const res = await apiRequest('/api/resource/Bin', {
    params: {
      fields: JSON.stringify([
        'name',
        'item_code',
        'warehouse',
        'actual_qty',
        'reserved_qty',
        'projected_qty',
        'valuation_rate',
        'stock_uom',
      ]),
      filters: JSON.stringify(filters),
      order_by: 'actual_qty asc',
      limit_page_length: limit,
    },
  });
  const remote = res?.data || [];
  if (!isSandboxMode()) return remote;
  return mergeSandboxBins(remote)
    .filter(
      (b) =>
        Number(b.actual_qty || 0) <= 5 &&
        (!warehouse || warehouse === 'ALL' || b.warehouse === warehouse)
    )
    .slice(0, limit);
}
