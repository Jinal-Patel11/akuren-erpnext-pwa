export function formatQty(val) {
  const num = Number(val ?? 0);
  if (Number.isNaN(num)) return '0';
  return Number.isInteger(num) ? String(num) : num.toFixed(2);
}

export function formatCurrency(val, currency = 'INR') {
  const num = Number(val ?? 0);
  if (Number.isNaN(num)) return '—';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${currency} ${num.toFixed(2)}`;
  }
}

export function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function docStatusBadge(docstatus) {
  if (docstatus === 1) return { labelKey: 'status.submitted', className: 'badge-success' };
  if (docstatus === 2) return { labelKey: 'status.cancelled', className: 'badge-danger' };
  return { labelKey: 'status.draft', className: 'badge-warning' };
}

export function formatRelativeAge(dateStr) {
  if (!dateStr) return '';
  const ts = new Date(String(dateStr).replace(' ', 'T')).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} d`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks} w`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} M`;
  const years = Math.floor(days / 365);
  return `${years} y`;
}

export function formatListCell(val, fieldtype = 'Data', row = null) {
  if (val === undefined || val === null || val === '') {
    if (fieldtype === 'Check') return '0';
    return '';
  }
  if (fieldtype === 'Currency') return formatCurrency(val, row?.default_currency || row?.currency || 'INR');
  if (fieldtype === 'Float') return formatQty(val);
  if (fieldtype === 'Date') return String(val).slice(0, 10);
  if (fieldtype === 'Datetime') return String(val).slice(0, 16);
  return String(val);
}
