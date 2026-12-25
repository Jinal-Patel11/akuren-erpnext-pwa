import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ChevronDown,
  ListFilter,
  Plus,
  Search,
  X,
} from 'lucide-react';
import LinkPickerModal from './LinkPickerModal';
import FrappeDatePicker from './FrappeDatePicker';
import { searchLinkOptions } from '../api/doctype';
import { canCreateDocType } from '../api/permissions';
import { useAuth } from '../hooks/useAuth';
import { translateErpLabel } from '../utils/erpLabels';

const SKIP_FILTER_FIELDTYPES = new Set([
  'Section Break',
  'Column Break',
  'Tab Break',
  'HTML',
  'Table',
  'Table MultiSelect',
  'Button',
  'Attach',
  'Attach Image',
  'Image',
  'Text Editor',
  'Code',
  'HTML Editor',
  'Markdown Editor',
  'Fold',
  'Heading',
]);

const TEXT_LIKE_FIELDTYPES = new Set([
  'Data',
  'Small Text',
  'Text',
  'Long Text',
  'Read Only',
  'Dynamic Link',
  'Int',
  'Float',
  'Currency',
  'Percent',
  'Phone',
]);

const SORTABLE_FIELDTYPES = new Set([
  'Data',
  'Link',
  'Select',
  'Date',
  'Datetime',
  'Currency',
  'Float',
  'Int',
  'Check',
  'Percent',
]);

function coerceAdvValue(val, field) {
  if (field?.fieldtype === 'Check' || field?.fieldname === 'docstatus') {
    const n = Number(val);
    return Number.isNaN(n) ? val : n;
  }
  if (['Int', 'Float', 'Currency', 'Percent'].includes(field?.fieldtype)) {
    const n = Number(val);
    return val !== '' && !Number.isNaN(n) ? n : val;
  }
  return val;
}

export function buildApiFiltersFromBar({ meta, stdValues = {}, advFilters = [] }) {
  const fieldsByName = new Map();
  (meta?.fields || []).forEach((f) => {
    if (f?.fieldname) fieldsByName.set(f.fieldname, f);
  });

  const filters = [];

  const stdMap = new Map();
  Object.entries(stdValues || {}).forEach(([fieldname, entry]) => {
    const rawVal = typeof entry === 'object' ? entry?.value : entry;
    const op = (typeof entry === 'object' ? entry?.op : '=') || '=';
    const strVal = rawVal === undefined || rawVal === null ? '' : String(rawVal).trim();
    if (!strVal) return;

    const field = fieldsByName.get(fieldname);
    if (field?.fieldtype === 'Check') {
      const tuple = [fieldname, '=', Number(strVal) ? 1 : 0];
      stdMap.set(`${fieldname}|=`, true);
      filters.push(tuple);
      return;
    }
    if (op === 'like') {
      const tuple = [fieldname, 'like', strVal.includes('%') ? strVal : `%${strVal}%`];
      stdMap.set(`${fieldname}|like`, true);
      filters.push(tuple);
      return;
    }
    const tuple = [fieldname, '=', coerceAdvValue(strVal, field)];
    stdMap.set(`${fieldname}|=`, true);
    filters.push(tuple);
  });

  (advFilters || []).forEach((row) => {
    const fn = String(row?.fieldname || '').trim();
    const op = row?.op || '=';
    const rawVal = row?.value === undefined || row?.value === null ? '' : String(row.value).trim();
    const rawValTo = row?.valueTo === undefined || row?.valueTo === null ? '' : String(row.valueTo).trim();
    if (!fn) return;
    if (op === '=' && stdMap.has(`${fn}|=`)) return;

    const field = fieldsByName.get(fn);
    if (op === 'is') {
      filters.push([fn, 'is', rawVal === 'not set' ? 'not set' : 'set']);
      return;
    }
    if (!rawVal) return;

    if (op === 'Between') {
      filters.push([fn, 'Between', [rawVal, rawValTo || rawVal]]);
      return;
    }
    if (op === 'in' || op === 'not in') {
      const arr = rawVal
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (arr.length > 0) filters.push([fn, op, arr]);
      return;
    }
    if (op === 'like' || op === 'not like') {
      filters.push([fn, op, rawVal.includes('%') ? rawVal : `%${rawVal}%`]);
      return;
    }
    filters.push([fn, op, coerceAdvValue(rawVal, field)]);
  });

  return filters;
}

export function applyFiltersAndSortLocally(rows = [], filters = [], orderBy = 'modified desc') {
  let out = [...rows];
  (filters || []).forEach((tuple) => {
    if (!Array.isArray(tuple) || tuple.length < 3) return;
    const [fn, op, target] = tuple;
    out = out.filter((r) => {
      const val = r?.[fn];
      const strVal = val === undefined || val === null ? '' : String(val);
      const lowVal = strVal.toLowerCase();
      if (op === '=') return String(target) === strVal || Number(target) === Number(val);
      if (op === '!=') return String(target) !== strVal;
      if (op === 'like') {
        const needle = String(target || '').replace(/%/g, '').toLowerCase();
        return lowVal.includes(needle);
      }
      if (op === 'not like') {
        const needle = String(target || '').replace(/%/g, '').toLowerCase();
        return !lowVal.includes(needle);
      }
      if (op === 'in' && Array.isArray(target)) return target.map(String).includes(strVal);
      if (op === 'not in' && Array.isArray(target)) return !target.map(String).includes(strVal);
      if (op === 'is') return target === 'not set' ? !strVal : Boolean(strVal);
      if (op === '>') return Number(val) > Number(target) || strVal > String(target);
      if (op === '<') return Number(val) < Number(target) || strVal < String(target);
      if (op === '>=') return Number(val) >= Number(target) || strVal >= String(target);
      if (op === '<=') return Number(val) <= Number(target) || strVal <= String(target);
      if (op === 'Between' && Array.isArray(target)) {
        return strVal >= String(target[0]) && strVal <= String(target[1]);
      }
      return true;
    });
  });

  if (orderBy) {
    const [sf, dir = 'desc'] = String(orderBy).trim().split(/\s+/);
    const mult = dir.toLowerCase() === 'asc' ? 1 : -1;
    out.sort((a, b) => {
      const av = a?.[sf] ?? '';
      const bv = b?.[sf] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * mult;
      return String(av).localeCompare(String(bv)) * mult;
    });
  }
  return out;
}

function createEmptyAdvRow() {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    fieldname: '',
    op: '=',
    value: '',
    valueTo: '',
  };
}

export default function ListFilterBar({
  doctype,
  meta,
  customQuickFields = null,
  stdValues = {},
  onStdChange,
  advFilters = [],
  onAdvChange,
  sortField = 'modified',
  sortOrder = 'desc',
  onSortChange,
  onClearAll,
}) {
  const { t, i18n } = useTranslation();
  const { permissions } = useAuth();
  const navigate = useNavigate();

  const [openOpField, setOpenOpField] = useState('');
  const [openLinkField, setOpenLinkField] = useState('');
  const [linkOptions, setLinkOptions] = useState([]);
  const [linkLoading, setLinkLoading] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [openAdvFieldRow, setOpenAdvFieldRow] = useState('');
  const [advFieldQuery, setAdvFieldQuery] = useState('');
  const [advLinkModal, setAdvLinkModal] = useState({
    open: false,
    doctype: '',
    label: '',
    onPick: null,
  });

  const barRef = useRef(null);

  useEffect(() => {
    setOpenOpField('');
    setOpenLinkField('');
    setFilterOpen(false);
    setSortMenuOpen(false);
    setOpenAdvFieldRow('');
    setAdvFieldQuery('');
  }, [doctype]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (barRef.current && !barRef.current.contains(e.target)) {
        setOpenOpField('');
        setOpenLinkField('');
        setFilterOpen(false);
        setSortMenuOpen(false);
        setOpenAdvFieldRow('');
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setOpenOpField('');
        setOpenLinkField('');
        setFilterOpen(false);
        setSortMenuOpen(false);
        setOpenAdvFieldRow('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const normalizeField = useCallback(
    (f) => {
      if (!f) return f;
      if (doctype === 'Customer' && f.fieldname === 'default_currency') {
        return { ...f, label: 'Billing Currency' };
      }
      return f;
    },
    [doctype]
  );

  // Standard Filter fields derived dynamically from DocType metadata (or user-customized Quick Filters)
  const standardFields = useMemo(() => {
    const fields = (meta?.fields || []).map(normalizeField);

    if (Array.isArray(customQuickFields) && customQuickFields.length > 0) {
      const list = [];
      const added = new Set();
      customQuickFields.forEach((fn) => {
        if (added.has(fn)) return;
        if (fn === 'name') {
          added.add('name');
          list.push({ fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true });
          return;
        }
        const matched = fields.find(
          (f) => f?.fieldname === fn && !SKIP_FILTER_FIELDTYPES.has(f.fieldtype)
        );
        if (matched) {
          added.add(fn);
          list.push(matched);
        }
      });
      if (list.length > 0) return list;
    }

    const list = [{ fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true }];
    const added = new Set(['name']);

    if (meta?.title_field && meta.title_field !== 'name') {
      const tf = fields.find(
        (f) =>
          f?.fieldname === meta.title_field &&
          !SKIP_FILTER_FIELDTYPES.has(f.fieldtype) &&
          !f.hidden
      );
      if (tf) {
        added.add(tf.fieldname);
        list.push(tf);
      }
    }

    const metaFields = fields.filter(
      (f) =>
        f?.fieldname &&
        !added.has(f.fieldname) &&
        Boolean(Number(f.in_standard_filter)) &&
        !SKIP_FILTER_FIELDTYPES.has(f.fieldtype) &&
        !f.hidden
    );
    metaFields.slice(0, 6).forEach((f) => {
      added.add(f.fieldname);
      list.push(f);
    });
    if (doctype === 'Quotation' && !added.has('customer_name')) {
      const custField = fields.find((f) => f?.fieldname === 'customer_name') || {
        fieldname: 'customer_name',
        label: 'Customer Name',
        fieldtype: 'Data',
      };
      const dateIdx = list.findIndex((f) => f.fieldname === 'transaction_date');
      if (dateIdx !== -1) {
        list.splice(dateIdx, 0, custField);
      } else {
        list.push(custField);
      }
    }
    if (doctype === 'Sales Order') {
      const requiredSoFilters = [
        {
          fieldname: 'delivery_status',
          label: 'Delivery Status',
          fieldtype: 'Select',
          options: '\nNot Delivered\nFully Delivered\nPartly Delivered\nClosed\nNot Applicable',
        },
        {
          fieldname: 'billing_status',
          label: 'Billing Status',
          fieldtype: 'Select',
          options: '\nNot Billed\nFully Billed\nPartly Billed\nClosed',
        },
        {
          fieldname: 'advance_payment_status',
          label: 'Advance Payment Status',
          fieldtype: 'Select',
          options: '\nNot Requested\nRequested\nPartially Paid\nFully Paid',
        },
      ];
      requiredSoFilters.forEach((fallback) => {
        if (added.has(fallback.fieldname)) return;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        added.add(fallback.fieldname);
        list.push(fromMeta ? { ...fallback, ...fromMeta } : fallback);
      });
    }
    if (doctype === 'Delivery Note') {
      const dnOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'customer', label: 'Customer', fieldtype: 'Link', options: 'Customer' },
        { fieldname: 'customer_name', label: 'Customer Name', fieldtype: 'Data' },
        { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company' },
        {
          fieldname: 'set_target_warehouse',
          label: 'Set Target Warehouse',
          fieldtype: 'Link',
          options: 'Warehouse',
        },
        {
          fieldname: 'status',
          label: 'Status',
          fieldtype: 'Select',
          options: '\nDraft\nTo Bill\nCompleted\nReturn Issued\nCancelled\nClosed',
        },
      ];
      return dnOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fallback, ...fromMeta } : fallback;
      });
    }
    if (doctype === 'Sales Invoice') {
      const siOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company' },
        { fieldname: 'customer', label: 'Customer', fieldtype: 'Link', options: 'Customer' },
        { fieldname: 'customer_name', label: 'Customer Name', fieldtype: 'Data' },
        { fieldname: 'posting_date', label: 'Posting Date', fieldtype: 'Date', isFrappeDatePicker: true },
        {
          fieldname: 'status',
          label: 'Status',
          fieldtype: 'Select',
          options:
            '\nDraft\nReturn\nCredit Note Issued\nSubmitted\nPaid\nPartly Paid\nUnpaid\nUnpaid and Discounted\nPartly Paid and Discounted\nOverdue and Discounted\nOverdue\nCancelled\nInternal Transfer',
        },
      ];
      return siOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fallback, ...fromMeta } : fallback;
      });
    }
    if (doctype === 'Purchase Invoice') {
      const piOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'supplier', label: 'Supplier', fieldtype: 'Link', options: 'Supplier' },
        { fieldname: 'supplier_name', label: 'Supplier Name', fieldtype: 'Data' },
        { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company' },
        { fieldname: 'posting_date', label: 'Posting Date', fieldtype: 'Date', isFrappeDatePicker: true },
        { fieldname: 'bill_no', label: 'Supplier Invoice No', fieldtype: 'Data' },
        {
          fieldname: 'status',
          label: 'Status',
          fieldtype: 'Select',
          options:
            '\nDraft\nReturn\nDebit Note Issued\nSubmitted\nPaid\nPartly Paid\nUnpaid\nOverdue\nCancelled\nInternal Transfer',
        },
      ];
      return piOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fallback, ...fromMeta } : fallback;
      });
    }
    if (doctype === 'Payment Entry') {
      const peOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        {
          fieldname: 'payment_type',
          label: 'Payment Type',
          fieldtype: 'Select',
          options: '\nReceive\nPay\nInternal Transfer',
        },
        { fieldname: 'posting_date', label: 'Posting Date', fieldtype: 'Date', isFrappeDatePicker: true },
        { fieldname: 'party_type', label: 'Party Type', fieldtype: 'Link', options: 'Party Type' },
        { fieldname: 'party', label: 'Party', fieldtype: 'Dynamic Link', options: 'party_type' },
        { fieldname: 'reference_no', label: 'Cheque/Reference No', fieldtype: 'Data' },
        { fieldname: 'title', label: 'Title', fieldtype: 'Data' },
      ];
      return peOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fromMeta, ...fallback } : fallback;
      });
    }
    if (doctype === 'Journal Entry') {
      const jeOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company' },
        {
          fieldname: 'voucher_type',
          label: 'Entry Type',
          fieldtype: 'Select',
          options:
            '\nJournal Entry\nInter Company Journal Entry\nBank Entry\nCash Entry\nCredit Card Entry\nDebit Note\nCredit Note\nContra Entry\nExcise Entry\nWrite Off Entry\nOpening Entry\nDepreciation Entry\nAsset Disposal\nPeriodic Accounting Entry\nExchange Rate Revaluation\nExchange Gain Or Loss\nDeferred Revenue\nDeferred Expense',
        },
        { fieldname: 'title', label: 'Title', fieldtype: 'Data' },
      ];
      return jeOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fromMeta, ...fallback } : fallback;
      });
    }
    if (doctype === 'Item') {
      const itemOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'item_name', label: 'Item Name', fieldtype: 'Data' },
        { fieldname: 'item_group', label: 'Item Group', fieldtype: 'Link', options: 'Item Group' },
        { fieldname: 'variant_of', label: 'Variant Of', fieldtype: 'Link', options: 'Item' },
        { fieldname: 'has_variants', label: 'Has Variants', fieldtype: 'Check', isCheckboxPill: true },
      ];
      return itemOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fromMeta, ...fallback, label: fallback.label } : fallback;
      });
    }
    if (doctype === 'Price List') {
      const plOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'currency', label: 'Currency', fieldtype: 'Link', options: 'Currency' },
      ];
      return plOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fallback, ...fromMeta } : fallback;
      });
    }
    if (doctype === 'Pricing Rule') {
      const prOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'title', label: 'Title', fieldtype: 'Data' },
        {
          fieldname: 'apply_on',
          label: 'Apply On',
          fieldtype: 'Select',
          options: '\nItem Code\nItem Group\nBrand\nTransaction',
        },
      ];
      return prOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fallback, ...fromMeta } : fallback;
      });
    }
    if (doctype === 'POS Profile') {
      return [{ fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true }];
    }
    if (doctype === 'POS Invoice') {
      const posInvOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'customer', label: 'Customer', fieldtype: 'Link', options: 'Customer' },
        { fieldname: 'customer_name', label: 'Customer Name', fieldtype: 'Data' },
        { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company' },
        {
          fieldname: 'status',
          label: 'Status',
          fieldtype: 'Select',
          options:
            '\nDraft\nReturn\nCredit Note Issued\nConsolidated\nPaid\nPartly Paid\nUnpaid\nUnpaid and Discounted\nPartly Paid and Discounted\nOverdue and Discounted\nOverdue\nCancelled',
        },
      ];
      return posInvOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fallback, ...fromMeta } : fallback;
      });
    }
    if (['Territory', 'Sales Person', 'Customer Group', 'Company', 'Branch', 'Designation', 'Role', 'Letter Head'].includes(doctype)) {
      return [{ fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true }];
    }
    if (doctype === 'Print Format') {
      const pfOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'doc_type', label: 'DocType', fieldtype: 'Link', options: 'DocType' },
        { fieldname: 'report', label: 'Report', fieldtype: 'Link', options: 'Report' },
      ];
      return pfOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fromMeta, ...fallback } : fallback;
      });
    }
    if (doctype === 'Email Account') {
      const eaOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'domain', label: 'Domain', fieldtype: 'Link', options: 'Email Domain' },
        { fieldname: 'append_to', label: 'Append To', fieldtype: 'Link', options: 'DocType' },
      ];
      return eaOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fromMeta, ...fallback } : fallback;
      });
    }
    if (doctype === 'Email Template') {
      return [{ fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true }];
    }
    if (doctype === 'Email Digest') {
      const edOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'company', label: 'For Company', fieldtype: 'Link', options: 'Company' },
        { fieldname: 'frequency', label: 'How frequently?', fieldtype: 'Select', options: '\nDaily\nWeekly\nMonthly' },
      ];
      return edOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fromMeta, ...fallback } : fallback;
      });
    }
    if (doctype === 'Data Import') {
      return [{ fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true }];
    }
    if (doctype === 'Bulk Transaction Log') {
      return [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'date', label: 'Date', fieldtype: 'Date', isFrappeDatePicker: true },
      ];
    }
    if (doctype === 'Transaction Deletion Record') {
      return [{ fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true }];
    }
    if (doctype === 'Incoming Call Settings') {
      return [{ fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true }];
    }
    if (doctype === 'Voice Call Settings') {
      return [{ fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true }];
    }
    if (doctype === 'Call Log') {
      return [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'from', label: 'From', fieldtype: 'Data' },
      ];
    }
    if (doctype === 'Telephony Call Type') {
      return [{ fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true }];
    }
    if (doctype === 'Communication Medium') {
      return [{ fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true }];
    }
    if (doctype === 'Code List') {
      return [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'title', label: 'Title', fieldtype: 'Data' },
        { fieldname: 'publisher', label: 'Publisher', fieldtype: 'Data' },
        { fieldname: 'publisher_id', label: 'Publisher ID', fieldtype: 'Data' },
      ];
    }
    if (doctype === 'Common Code') {
      return [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'code_list', label: 'Code List', fieldtype: 'Link', options: 'Code List' },
        { fieldname: 'title', label: 'Title', fieldtype: 'Data' },
        { fieldname: 'common_code', label: 'Common Code', fieldtype: 'Data' },
      ];
    }
    if (doctype === 'Department') {
      const deptOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company' },
      ];
      return deptOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fallback, ...fromMeta } : fallback;
      });
    }
    if (doctype === 'Holiday List') {
      const hlOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        {
          fieldname: 'weekly_off',
          label: 'Weekly Off',
          fieldtype: 'Select',
          options: '\nSunday\nMonday\nTuesday\nWednesday\nThursday\nFriday\nSaturday',
        },
      ];
      return hlOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fallback, ...fromMeta } : fallback;
      });
    }
    if (doctype === 'User Permission') {
      const upOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'user', label: 'User', fieldtype: 'Link', options: 'User' },
        { fieldname: 'allow', label: 'Allow', fieldtype: 'Link', options: 'DocType' },
        { fieldname: 'for_value', label: 'For Value', fieldtype: 'Data' },
      ];
      return upOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fallback, ...fromMeta } : fallback;
      });
    }
    if (doctype === 'Authorization Rule') {
      const arOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        {
          fieldname: 'transaction',
          label: 'Transaction',
          fieldtype: 'Select',
          options:
            '\nSales Order\nPurchase Order\nQuotation\nDelivery Note\nSales Invoice\nPurchase Invoice\nPurchase Receipt',
        },
        {
          fieldname: 'based_on',
          label: 'Based On',
          fieldtype: 'Select',
          options:
            '\nGrand Total\nAverage Discount\nCustomerwise Discount\nItemwise Discount\nItem Group wise Discount\nNot Applicable',
        },
        {
          fieldname: 'system_role',
          label: 'Applicable To (Role)',
          fieldtype: 'Link',
          options: 'Role',
        },
      ];
      return arOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fromMeta, ...fallback } : fallback;
      });
    }
    if (doctype === 'User') {
      const userOrder = [
        { fieldname: 'name', label: 'ID', fieldtype: 'Data', isId: true },
        { fieldname: 'full_name', label: 'Full Name', fieldtype: 'Data' },
        { fieldname: 'username', label: 'Username', fieldtype: 'Data' },
        { fieldname: 'user_type', label: 'User Type', fieldtype: 'Select', options: '\nSystem User\nWebsite User' },
      ];
      return userOrder.map((fallback) => {
        if (fallback.fieldname === 'name') return fallback;
        const fromMeta = fields.find((f) => f?.fieldname === fallback.fieldname);
        return fromMeta ? { ...fallback, ...fromMeta } : fallback;
      });
    }
    return list;
  }, [meta, customQuickFields, normalizeField, doctype]);

  // All filterable fields for Advanced Filter Popover ("Where [Select field] ...")
  const filterableFields = useMemo(() => {
    const seen = new Set([
      'name',
      'creation',
      'modified',
      'owner',
      'modified_by',
      '_assign',
      'idx',
      '_liked_by',
      '_user_tags',
    ]);
    const list = [
      { fieldname: 'name', label: 'ID', fieldtype: 'Data' },
      { fieldname: '_assign', label: 'Assigned To', fieldtype: 'Data' },
      { fieldname: 'owner', label: 'Created By', fieldtype: 'Link', options: 'User' },
      { fieldname: 'creation', label: t('listFilter.createdOn'), fieldtype: 'Datetime', noTranslate: true },
      { fieldname: 'idx', label: 'Index', fieldtype: 'Int' },
      { fieldname: 'modified_by', label: 'Last Updated By', fieldtype: 'Link', options: 'User' },
      { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), fieldtype: 'Datetime', noTranslate: true },
      { fieldname: '_liked_by', label: 'Liked By', fieldtype: 'Data' },
      { fieldname: '_user_tags', label: 'Tags', fieldtype: 'Data' },
    ];
    if (meta?.is_submittable) {
      seen.add('docstatus');
      list.push({
        fieldname: 'docstatus',
        label: t('listFilter.documentStatus'),
        fieldtype: 'Select',
        options: '0\n1\n2',
        noTranslate: true,
      });
    }
    if (doctype === 'Email Template') {
      const etExtras = [
        { fieldname: 'reference_doctype', label: 'Reference DocType', fieldtype: 'Link', options: 'DocType' },
        { fieldname: 'response', label: 'Response', fieldtype: 'Data' },
        { fieldname: 'response_html', label: 'Response', fieldtype: 'Data' },
        { fieldname: 'subject', label: 'Subject', fieldtype: 'Data' },
        { fieldname: 'use_html', label: 'Use HTML', fieldtype: 'Check' },
      ];
      etExtras.forEach((fallback) => {
        if (!seen.has(fallback.fieldname)) {
          seen.add(fallback.fieldname);
          const raw = (meta?.fields || []).find((f) => f?.fieldname === fallback.fieldname);
          list.push(raw ? { ...normalizeField(raw), ...fallback, fieldtype: raw.fieldtype === 'Link' || raw.fieldtype === 'Check' ? raw.fieldtype : 'Data' } : fallback);
        }
      });
      return list;
    }
    if (doctype === 'Bulk Transaction Log') {
      const btlExtras = [
        { fieldname: 'date', label: 'Date', fieldtype: 'Date' },
        { fieldname: 'failed', label: 'Failed', fieldtype: 'Int' },
        { fieldname: 'log_entries', label: 'Log Entries', fieldtype: 'Int' },
        { fieldname: 'succeeded', label: 'Succeeded', fieldtype: 'Int' },
      ];
      btlExtras.forEach((fallback) => {
        if (!seen.has(fallback.fieldname)) {
          seen.add(fallback.fieldname);
          const raw = (meta?.fields || []).find((f) => f?.fieldname === fallback.fieldname);
          list.push(raw ? { ...normalizeField(raw), ...fallback } : fallback);
        }
      });
      return list;
    }
    if (doctype === 'Transaction Deletion Record') {
      const tdrExtras = [
        { fieldname: 'amended_from', label: 'Amended From', fieldtype: 'Link', options: 'Transaction Deletion Record' },
        { fieldname: 'clear_notifications', label: 'Clear Notifications', fieldtype: 'Check' },
        { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company' },
        { fieldname: 'delete_leads_and_addresses', label: 'Delete Leads, Addresses and Contacts', fieldtype: 'Check' },
        { fieldname: 'delete_transactions', label: 'Delete Transactions', fieldtype: 'Check' },
        { fieldname: 'error_log', label: 'Error Log', fieldtype: 'Data' },
        { fieldname: 'status', label: 'Status', fieldtype: 'Select', options: '\nQueued\nRunning\nFailed\nCompleted\nCancelled' },
      ];
      tdrExtras.forEach((fallback) => {
        if (!seen.has(fallback.fieldname)) {
          seen.add(fallback.fieldname);
          const raw = (meta?.fields || []).find((f) => f?.fieldname === fallback.fieldname);
          list.push(raw ? { ...normalizeField(raw), ...fallback } : fallback);
        }
      });
      return list;
    }
    if (doctype === 'Incoming Call Settings') {
      const icsExtras = [
        { fieldname: 'agent_busy_message', label: 'Agent Busy Message', fieldtype: 'Data' },
        { fieldname: 'agent_unavailable_message', label: 'Agent Unavailable Message', fieldtype: 'Data' },
        { fieldname: 'call_routing', label: 'Call Routing', fieldtype: 'Select', options: '\nSequential\nSimultaneous' },
        { fieldname: 'greeting_message', label: 'Greeting Message', fieldtype: 'Data' },
      ];
      icsExtras.forEach((fallback) => {
        if (!seen.has(fallback.fieldname)) {
          seen.add(fallback.fieldname);
          const raw = (meta?.fields || []).find((f) => f?.fieldname === fallback.fieldname);
          list.push(raw ? { ...normalizeField(raw), ...fallback } : fallback);
        }
      });
      const [idField, ...restFields] = list;
      restFields.sort((a, b) =>
        String(a.label || a.fieldname).localeCompare(String(b.label || b.fieldname))
      );
      return [idField, ...restFields];
    }
    if (doctype === 'Call Log') {
      const clExtras = [
        { fieldname: 'call_received_by', label: 'Call Received By', fieldtype: 'Link', options: 'User' },
        { fieldname: 'customer', label: 'Customer', fieldtype: 'Link', options: 'Customer' },
        { fieldname: 'duration', label: 'Duration', fieldtype: 'Int' },
        { fieldname: 'employee_user_id', label: 'Employee User Id', fieldtype: 'Link', options: 'User' },
        { fieldname: 'end_time', label: 'End Time', fieldtype: 'Datetime' },
        { fieldname: 'from', label: 'From', fieldtype: 'Data' },
        { fieldname: 'id', label: 'ID', fieldtype: 'Data' },
        { fieldname: 'medium', label: 'Medium', fieldtype: 'Link', options: 'Communication Medium' },
        { fieldname: 'recording_url', label: 'Recording URL', fieldtype: 'Data' },
        { fieldname: 'start_time', label: 'Start Time', fieldtype: 'Datetime' },
        { fieldname: 'status', label: 'Status', fieldtype: 'Select', options: '\nRinging\nIn Progress\nCompleted\nFailed\nBusy\nNo Answer\nQueued\nCanceled' },
        { fieldname: 'summary', label: 'Summary', fieldtype: 'Data' },
        { fieldname: 'to', label: 'To', fieldtype: 'Data' },
        { fieldname: 'type', label: 'Type', fieldtype: 'Select', options: '\nIncoming\nOutgoing' },
        { fieldname: 'type_of_call', label: 'Type Of Call', fieldtype: 'Link', options: 'Telephony Call Type' },
      ];
      clExtras.forEach((fallback) => {
        if (!seen.has(fallback.fieldname)) {
          seen.add(fallback.fieldname);
          const raw = (meta?.fields || []).find((f) => f?.fieldname === fallback.fieldname);
          list.push(raw ? { ...normalizeField(raw), ...fallback } : fallback);
        }
      });
      return list;
    }
    if (doctype === 'Telephony Call Type') {
      const tctExtras = [
        { fieldname: 'amended_from', label: 'Amended From', fieldtype: 'Link', options: 'Telephony Call Type' },
        { fieldname: 'call_type', label: 'Call Type', fieldtype: 'Data' },
        { fieldname: 'docstatus', label: t('listFilter.documentStatus'), fieldtype: 'Select', options: '0\n1\n2', noTranslate: true },
      ];
      tctExtras.forEach((fallback) => {
        if (!seen.has(fallback.fieldname)) {
          seen.add(fallback.fieldname);
          const raw = (meta?.fields || []).find((f) => f?.fieldname === fallback.fieldname);
          list.push(raw ? { ...normalizeField(raw), ...fallback } : fallback);
        }
      });
      return list;
    }
    if (doctype === 'Communication Medium') {
      const cmExtras = [
        { fieldname: 'catch_all', label: 'Catch All', fieldtype: 'Link', options: 'Employee Group' },
        { fieldname: 'communication_channel', label: 'Communication Channel', fieldtype: 'Select', options: '' },
        { fieldname: 'communication_medium_type', label: 'Communication Medium Type', fieldtype: 'Select', options: '\nVoice\nEmail\nChat' },
        { fieldname: 'disabled', label: 'Disabled', fieldtype: 'Check' },
        { fieldname: 'provider', label: 'Provider', fieldtype: 'Link', options: 'Supplier' },
      ];
      cmExtras.forEach((fallback) => {
        if (!seen.has(fallback.fieldname)) {
          seen.add(fallback.fieldname);
          const raw = (meta?.fields || []).find((f) => f?.fieldname === fallback.fieldname);
          list.push(raw ? { ...normalizeField(raw), ...fallback } : fallback);
        }
      });
      return list;
    }
    if (doctype === 'Code List') {
      const codeListExtras = [
        { fieldname: 'canonical_uri', label: 'Canonical URI', fieldtype: 'Data' },
        { fieldname: 'default_common_code', label: 'Default Common Code', fieldtype: 'Link', options: 'Common Code' },
        { fieldname: 'description', label: 'Description', fieldtype: 'Data' },
        { fieldname: 'publisher', label: 'Publisher', fieldtype: 'Data' },
        { fieldname: 'publisher_id', label: 'Publisher ID', fieldtype: 'Data' },
        { fieldname: 'title', label: 'Title', fieldtype: 'Data' },
        { fieldname: 'url', label: 'URL', fieldtype: 'Data' },
        { fieldname: 'version', label: 'Version', fieldtype: 'Data' },
      ];
      codeListExtras.forEach((fallback) => {
        if (!seen.has(fallback.fieldname)) {
          seen.add(fallback.fieldname);
          const raw = (meta?.fields || []).find((f) => f?.fieldname === fallback.fieldname);
          list.push(raw ? { ...normalizeField(raw), ...fallback } : fallback);
        }
      });
      return list;
    }
    if (doctype === 'Common Code') {
      const commonCodeExtras = [
        { fieldname: 'additional_data', label: 'Additional Data', fieldtype: 'Data' },
        { fieldname: 'canonical_uri', label: 'Canonical URI', fieldtype: 'Data' },
        { fieldname: 'code_list', label: 'Code List', fieldtype: 'Link', options: 'Code List' },
        { fieldname: 'common_code', label: 'Common Code', fieldtype: 'Data' },
        { fieldname: 'description', label: 'Description', fieldtype: 'Data' },
        { fieldname: 'title', label: 'Title', fieldtype: 'Data' },
      ];
      commonCodeExtras.forEach((fallback) => {
        if (!seen.has(fallback.fieldname)) {
          seen.add(fallback.fieldname);
          const raw = (meta?.fields || []).find((f) => f?.fieldname === fallback.fieldname);
          list.push(raw ? { ...normalizeField(raw), ...fallback } : fallback);
        }
      });
      return list;
    }
    if (doctype === 'Voice Call Settings') {
      const vcsExtras = [
        { fieldname: 'agent_busy_message', label: 'Agent Busy Message', fieldtype: 'Data' },
        { fieldname: 'agent_unavailable_message', label: 'Agent Unavailable Message', fieldtype: 'Data' },
        { fieldname: 'call_receiving_device', label: 'Call Receiving Device', fieldtype: 'Select', options: '\nComputer\nPhone' },
        { fieldname: 'greeting_message', label: 'Greeting Message', fieldtype: 'Data' },
        { fieldname: 'user', label: 'User', fieldtype: 'Link', options: 'User' },
      ];
      vcsExtras.forEach((fallback) => {
        if (!seen.has(fallback.fieldname)) {
          seen.add(fallback.fieldname);
          const raw = (meta?.fields || []).find((f) => f?.fieldname === fallback.fieldname);
          list.push(raw ? { ...normalizeField(raw), ...fallback } : fallback);
        }
      });
      const [idField, ...restFields] = list;
      restFields.sort((a, b) =>
        String(a.label || a.fieldname).localeCompare(String(b.label || b.fieldname))
      );
      return [idField, ...restFields];
    }
    if (doctype === 'Call Log') {
      const clExtras = [
        { fieldname: 'call_received_by', label: 'Call Received By', fieldtype: 'Link', options: 'User' },
        { fieldname: 'customer', label: 'Customer', fieldtype: 'Link', options: 'Customer' },
        { fieldname: 'duration', label: 'Duration', fieldtype: 'Int' },
        { fieldname: 'employee_user_id', label: 'Employee User Id', fieldtype: 'Link', options: 'User' },
        { fieldname: 'end_time', label: 'End Time', fieldtype: 'Datetime' },
        { fieldname: 'from', label: 'From', fieldtype: 'Data' },
        { fieldname: 'id', label: 'ID', fieldtype: 'Data' },
        { fieldname: 'medium', label: 'Medium', fieldtype: 'Link', options: 'Communication Medium' },
        { fieldname: 'recording_url', label: 'Recording URL', fieldtype: 'Data' },
        { fieldname: 'start_time', label: 'Start Time', fieldtype: 'Datetime' },
        { fieldname: 'status', label: 'Status', fieldtype: 'Select', options: '\nRinging\nIn Progress\nCompleted\nFailed\nBusy\nNo Answer\nQueued\nCanceled' },
        { fieldname: 'summary', label: 'Summary', fieldtype: 'Data' },
        { fieldname: 'to', label: 'To', fieldtype: 'Data' },
        { fieldname: 'type', label: 'Type', fieldtype: 'Select', options: '\nIncoming\nOutgoing' },
        { fieldname: 'type_of_call', label: 'Type Of Call', fieldtype: 'Link', options: 'Telephony Call Type' },
      ];
      clExtras.forEach((fallback) => {
        if (!seen.has(fallback.fieldname)) {
          seen.add(fallback.fieldname);
          const raw = (meta?.fields || []).find((f) => f?.fieldname === fallback.fieldname);
          list.push(raw ? { ...normalizeField(raw), ...fallback } : fallback);
        }
      });
      return list;
    }
    if (doctype === 'Telephony Call Type') {
      const tctExtras = [
        { fieldname: 'amended_from', label: 'Amended From', fieldtype: 'Link', options: 'Telephony Call Type' },
        { fieldname: 'call_type', label: 'Call Type', fieldtype: 'Data' },
        { fieldname: 'docstatus', label: t('listFilter.documentStatus'), fieldtype: 'Select', options: '0\n1\n2', noTranslate: true },
      ];
      tctExtras.forEach((fallback) => {
        if (!seen.has(fallback.fieldname)) {
          seen.add(fallback.fieldname);
          const raw = (meta?.fields || []).find((f) => f?.fieldname === fallback.fieldname);
          list.push(raw ? { ...normalizeField(raw), ...fallback } : fallback);
        }
      });
      return list;
    }
    if (doctype === 'Communication Medium') {
      const cmExtras = [
        { fieldname: 'catch_all', label: 'Catch All', fieldtype: 'Link', options: 'Employee Group' },
        { fieldname: 'communication_channel', label: 'Communication Channel', fieldtype: 'Select', options: '' },
        { fieldname: 'communication_medium_type', label: 'Communication Medium Type', fieldtype: 'Select', options: '\nVoice\nEmail\nChat' },
        { fieldname: 'disabled', label: 'Disabled', fieldtype: 'Check' },
        { fieldname: 'provider', label: 'Provider', fieldtype: 'Link', options: 'Supplier' },
      ];
      cmExtras.forEach((fallback) => {
        if (!seen.has(fallback.fieldname)) {
          seen.add(fallback.fieldname);
          const raw = (meta?.fields || []).find((f) => f?.fieldname === fallback.fieldname);
          list.push(raw ? { ...normalizeField(raw), ...fallback } : fallback);
        }
      });
      return list;
    }
    if (doctype === 'Code List') {
      const codeListExtras = [
        { fieldname: 'canonical_uri', label: 'Canonical URI', fieldtype: 'Data' },
        { fieldname: 'default_common_code', label: 'Default Common Code', fieldtype: 'Link', options: 'Common Code' },
        { fieldname: 'description', label: 'Description', fieldtype: 'Data' },
        { fieldname: 'publisher', label: 'Publisher', fieldtype: 'Data' },
        { fieldname: 'publisher_id', label: 'Publisher ID', fieldtype: 'Data' },
        { fieldname: 'title', label: 'Title', fieldtype: 'Data' },
        { fieldname: 'url', label: 'URL', fieldtype: 'Data' },
        { fieldname: 'version', label: 'Version', fieldtype: 'Data' },
      ];
      codeListExtras.forEach((fallback) => {
        if (!seen.has(fallback.fieldname)) {
          seen.add(fallback.fieldname);
          const raw = (meta?.fields || []).find((f) => f?.fieldname === fallback.fieldname);
          list.push(raw ? { ...normalizeField(raw), ...fallback } : fallback);
        }
      });
      return list;
    }
    if (doctype === 'Common Code') {
      const commonCodeExtras = [
        { fieldname: 'additional_data', label: 'Additional Data', fieldtype: 'Data' },
        { fieldname: 'canonical_uri', label: 'Canonical URI', fieldtype: 'Data' },
        { fieldname: 'code_list', label: 'Code List', fieldtype: 'Link', options: 'Code List' },
        { fieldname: 'common_code', label: 'Common Code', fieldtype: 'Data' },
        { fieldname: 'description', label: 'Description', fieldtype: 'Data' },
        { fieldname: 'title', label: 'Title', fieldtype: 'Data' },
      ];
      commonCodeExtras.forEach((fallback) => {
        if (!seen.has(fallback.fieldname)) {
          seen.add(fallback.fieldname);
          const raw = (meta?.fields || []).find((f) => f?.fieldname === fallback.fieldname);
          list.push(raw ? { ...normalizeField(raw), ...fallback } : fallback);
        }
      });
      return list;
    }
    (meta?.fields || []).forEach((rawF) => {
      const f = normalizeField(rawF);
      if (!f?.fieldname || seen.has(f.fieldname) || SKIP_FILTER_FIELDTYPES.has(f.fieldtype)) return;
      seen.add(f.fieldname);
      list.push(f);
    });
    return list;
  }, [meta, t, normalizeField, doctype]);

  // Sortable fields for Sort dropdown (Image 3)
  const sortOptions = useMemo(() => {
    if (doctype === 'Company') {
      const companySorts = [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'company_name', label: translateErpLabel('Company', i18n.language), translated: true },
        { fieldname: 'abbr', label: translateErpLabel('Abbr', i18n.language), translated: true },
        { fieldname: 'default_currency', label: translateErpLabel('Default Currency', i18n.language), translated: true },
        { fieldname: 'country', label: translateErpLabel('Country', i18n.language), translated: true },
        { fieldname: 'is_group', label: translateErpLabel('Is Group', i18n.language), translated: true },
        { fieldname: 'enable_perpetual_inventory', label: translateErpLabel('Enable Perpetual Inventory', i18n.language), translated: true },
        { fieldname: 'default_valuation_method', label: translateErpLabel('Default Stock Valuation Method', i18n.language), translated: true },
      ];
      return companySorts;
    }

    if (doctype === 'User') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'full_name', label: translateErpLabel('Full Name', i18n.language), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'email', label: translateErpLabel('Email', i18n.language), translated: true },
        { fieldname: 'first_name', label: translateErpLabel('First Name', i18n.language), translated: true },
        { fieldname: 'last_name', label: translateErpLabel('Last Name', i18n.language), translated: true },
        { fieldname: 'send_welcome_email', label: translateErpLabel('Send Welcome Email', i18n.language), translated: true },
        { fieldname: 'user_type', label: translateErpLabel('User Type', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Branch') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'branch', label: translateErpLabel('Branch', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Department') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'department_name', label: translateErpLabel('Department', i18n.language), translated: true },
        { fieldname: 'parent_department', label: translateErpLabel('Parent Department', i18n.language), translated: true },
        { fieldname: 'company', label: translateErpLabel('Company', i18n.language), translated: true },
        { fieldname: 'is_group', label: translateErpLabel('Is Group', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Designation') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'designation_name', label: translateErpLabel('Designation', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Holiday List') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'holiday_list_name', label: translateErpLabel('Holiday List Name', i18n.language), translated: true },
        { fieldname: 'from_date', label: translateErpLabel('From Date', i18n.language), translated: true },
        { fieldname: 'to_date', label: translateErpLabel('To Date', i18n.language), translated: true },
        { fieldname: 'total_holidays', label: translateErpLabel('Total Holidays', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Role') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'role_name', label: translateErpLabel('Role Name', i18n.language), translated: true },
        { fieldname: 'is_custom', label: translateErpLabel('Is Custom', i18n.language), translated: true },
        { fieldname: 'desk_access', label: translateErpLabel('Desk Access', i18n.language), translated: true },
      ];
    }

    if (doctype === 'User Permission') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'user', label: translateErpLabel('User', i18n.language), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'allow', label: translateErpLabel('Allow', i18n.language), translated: true },
        { fieldname: 'for_value', label: translateErpLabel('For Value', i18n.language), translated: true },
        { fieldname: 'applicable_for', label: translateErpLabel('Applicable For', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Authorization Rule') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'transaction', label: translateErpLabel('Transaction', i18n.language), translated: true },
        { fieldname: 'based_on', label: translateErpLabel('Based On', i18n.language), translated: true },
        {
          fieldname: 'master_name',
          label: translateErpLabel('Customer / Item / Item Group', i18n.language),
          translated: true,
        },
        { fieldname: 'company', label: translateErpLabel('Company', i18n.language), translated: true },
        {
          fieldname: 'system_role',
          label: translateErpLabel('Applicable To (Role)', i18n.language),
          translated: true,
        },
      ];
    }

    if (doctype === 'Letter Head') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        {
          fieldname: 'letter_head_name',
          label: translateErpLabel('Letter Head Name', i18n.language),
          translated: true,
        },
        { fieldname: 'disabled', label: translateErpLabel('Disabled', i18n.language), translated: true },
        {
          fieldname: 'is_default',
          label: translateErpLabel('Default Letter Head', i18n.language),
          translated: true,
        },
      ];
    }

    if (doctype === 'Print Format') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'doc_type', label: translateErpLabel('DocType', i18n.language), translated: true },
        { fieldname: 'report', label: translateErpLabel('Report', i18n.language), translated: true },
        { fieldname: 'standard', label: translateErpLabel('Standard', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Email Account') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'email_id', label: translateErpLabel('Email Address', i18n.language), translated: true },
        { fieldname: 'domain', label: translateErpLabel('Domain', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Email Template') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'subject', label: translateErpLabel('Subject', i18n.language), translated: true },
        { fieldname: 'response', label: translateErpLabel('Response', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Email Digest') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'enabled', label: translateErpLabel('Enabled', i18n.language), translated: true },
        { fieldname: 'company', label: translateErpLabel('For Company', i18n.language), translated: true },
        { fieldname: 'frequency', label: translateErpLabel('How frequently?', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Data Import') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'reference_doctype', label: translateErpLabel('Document Type', i18n.language), translated: true },
        { fieldname: 'import_type', label: translateErpLabel('Import Type', i18n.language), translated: true },
        { fieldname: 'import_file', label: translateErpLabel('Import File', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Bulk Transaction Log') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'date', label: translateErpLabel('Date', i18n.language), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'log_entries', label: translateErpLabel('Log Entries', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Transaction Deletion Record') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'company', label: translateErpLabel('Company', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Incoming Call Settings') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'call_routing', label: translateErpLabel('Call Routing', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Voice Call Settings') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'user', label: translateErpLabel('User', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Call Log') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'from', label: translateErpLabel('From', i18n.language), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'to', label: translateErpLabel('To', i18n.language), translated: true },
        { fieldname: 'status', label: translateErpLabel('Status', i18n.language), translated: true },
        { fieldname: 'duration', label: translateErpLabel('Duration', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Telephony Call Type') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'call_type', label: translateErpLabel('Call Type', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Communication Medium') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'communication_medium_type', label: translateErpLabel('Communication Medium Type', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Code List') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'title', label: translateErpLabel('Title', i18n.language), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'canonical_uri', label: translateErpLabel('Canonical URI', i18n.language), translated: true },
        { fieldname: 'version', label: translateErpLabel('Version', i18n.language), translated: true },
      ];
    }

    if (doctype === 'Common Code') {
      return [
        { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
        { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
        { fieldname: 'title', label: translateErpLabel('Title', i18n.language), translated: true },
        { fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true },
        { fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true },
        { fieldname: 'code_list', label: translateErpLabel('Code List', i18n.language), translated: true },
        { fieldname: 'common_code', label: translateErpLabel('Common Code', i18n.language), translated: true },
        { fieldname: 'description', label: translateErpLabel('Description', i18n.language), translated: true },
      ];
    }

    const base = [
      { fieldname: 'modified', label: t('listFilter.lastUpdatedOn'), translated: true },
      { fieldname: 'creation', label: t('listFilter.createdOn'), translated: true },
    ];
    const seen = new Set(['modified', 'creation']);

    if (meta?.title_field) {
      const tf = normalizeField((meta.fields || []).find((f) => f.fieldname === meta.title_field));
      seen.add(meta.title_field);
      base.push({
        fieldname: meta.title_field,
        label: translateErpLabel(tf?.label || meta.title_field, i18n.language),
        translated: true,
      });
    }

    base.push({ fieldname: 'name', label: translateErpLabel('ID', i18n.language), translated: true });
    seen.add('name');
    base.push({ fieldname: 'idx', label: t('listFilter.mostUsed'), translated: true });
    seen.add('idx');

    const soExcludedSortFields = new Set([
      'delivery_status',
      'billing_status',
      'advance_payment_status',
    ]);
    const soExcludedSortLabels = new Set([
      'delivery status',
      'billing status',
      'advance payment status',
    ]);

    (meta?.fields || []).forEach((rawF) => {
      const f = normalizeField(rawF);
      if (!f?.fieldname || seen.has(f.fieldname)) return;
      if (!SORTABLE_FIELDTYPES.has(f.fieldtype)) return;
      if (!f.in_standard_filter && !f.in_list_view) return;
      if (
        doctype === 'Sales Order' &&
        (soExcludedSortFields.has(f.fieldname) ||
          soExcludedSortLabels.has(String(f.label || '').trim().toLowerCase()))
      ) {
        return;
      }
      seen.add(f.fieldname);
      base.push({
        fieldname: f.fieldname,
        label: translateErpLabel(f.label || f.fieldname, i18n.language),
        translated: true,
      });
    });

    if (doctype === 'Quotation') {
      const extraQuotationSorts = [
        { fieldname: 'naming_series', label: 'Series' },
        { fieldname: 'party_name', label: 'Party' },
        { fieldname: 'currency', label: 'Currency' },
        { fieldname: 'conversion_rate', label: 'Exchange Rate' },
        { fieldname: 'selling_price_list', label: 'Price List' },
        { fieldname: 'price_list_currency', label: 'Price List Currency' },
        { fieldname: 'plc_conversion_rate', label: 'Price List Exchange Rate' },
        { fieldname: 'rounded_total', label: 'Rounded Total' },
      ];
      extraQuotationSorts.forEach(({ fieldname, label }) => {
        if (seen.has(fieldname)) return;
        seen.add(fieldname);
        base.push({
          fieldname,
          label: translateErpLabel(label, i18n.language),
          translated: true,
        });
      });
    }

    if (doctype === 'Sales Order') {
      const extraSoSorts = [
        { fieldname: 'naming_series', label: 'Series' },
        { fieldname: 'order_type', label: 'Order Type' },
        { fieldname: 'currency', label: 'Currency' },
        { fieldname: 'conversion_rate', label: 'Exchange Rate' },
        { fieldname: 'selling_price_list', label: 'Price List' },
        { fieldname: 'price_list_currency', label: 'Price List Currency' },
        { fieldname: 'plc_conversion_rate', label: 'Price List Exchange Rate' },
        { fieldname: 'rounded_total', label: 'Rounded Total' },
      ];
      extraSoSorts.forEach(({ fieldname, label }) => {
        if (seen.has(fieldname)) return;
        seen.add(fieldname);
        base.push({
          fieldname,
          label: translateErpLabel(label, i18n.language),
          translated: true,
        });
      });
    }

    if (doctype === 'Sales Invoice') {
      const extraSalesInvoiceSorts = [
        { fieldname: 'naming_series', label: 'Series' },
        { fieldname: 'customer', label: 'Customer' },
        { fieldname: 'posting_date', label: 'Posting Date' },
        { fieldname: 'due_date', label: 'Payment Due Date' },
        { fieldname: 'currency', label: 'Currency' },
        { fieldname: 'conversion_rate', label: 'Exchange Rate' },
        { fieldname: 'selling_price_list', label: 'Price List' },
        { fieldname: 'price_list_currency', label: 'Price List Currency' },
        { fieldname: 'plc_conversion_rate', label: 'Price List Exchange Rate' },
        { fieldname: 'base_net_total', label: 'Net Total (Company Currency)' },
        { fieldname: 'grand_total', label: 'Grand Total' },
        { fieldname: 'rounded_total', label: 'Rounded Total' },
        { fieldname: 'debit_to', label: 'Debit To' },
        { fieldname: 'status', label: 'Status' },
      ];
      extraSalesInvoiceSorts.forEach(({ fieldname, label }) => {
        if (seen.has(fieldname)) return;
        seen.add(fieldname);
        base.push({
          fieldname,
          label: translateErpLabel(label, i18n.language),
          translated: true,
        });
      });
    }

    if (doctype === 'Purchase Invoice') {
      const extraPurchaseInvoiceSorts = [
        { fieldname: 'naming_series', label: 'Series' },
        { fieldname: 'supplier', label: 'Supplier' },
        { fieldname: 'posting_date', label: 'Posting Date' },
        { fieldname: 'due_date', label: 'Due Date' },
        { fieldname: 'bill_no', label: 'Supplier Invoice No' },
        { fieldname: 'grand_total', label: 'Grand Total' },
        { fieldname: 'credit_to', label: 'Credit To' },
      ];
      extraPurchaseInvoiceSorts.forEach(({ fieldname, label }) => {
        if (seen.has(fieldname)) return;
        seen.add(fieldname);
        base.push({
          fieldname,
          label: translateErpLabel(label, i18n.language),
          translated: true,
        });
      });
    }

    if (doctype === 'Payment Entry') {
      const extraPaymentEntrySorts = [
        { fieldname: 'naming_series', label: 'Series' },
        { fieldname: 'payment_type', label: 'Payment Type' },
        { fieldname: 'posting_date', label: 'Posting Date' },
        { fieldname: 'company', label: 'Company' },
        { fieldname: 'party', label: 'Party' },
        { fieldname: 'paid_from', label: 'Account Paid From' },
        { fieldname: 'paid_from_account_currency', label: 'Account Currency (From)' },
        { fieldname: 'reference_no', label: 'Cheque/Reference No' },
        { fieldname: 'paid_to', label: 'Account Paid To' },
        { fieldname: 'paid_to_account_currency', label: 'Account Currency (To)' },
        { fieldname: 'reference_date', label: 'Cheque/Reference Date' },
        { fieldname: 'paid_amount', label: 'Paid Amount' },
        { fieldname: 'source_exchange_rate', label: 'Source Exchange Rate' },
        { fieldname: 'base_paid_amount', label: 'Paid Amount (Company Currency)' },
        { fieldname: 'received_amount', label: 'Received Amount' },
      ];
      extraPaymentEntrySorts.forEach(({ fieldname, label }) => {
        if (seen.has(fieldname)) return;
        seen.add(fieldname);
        base.push({
          fieldname,
          label: translateErpLabel(label, i18n.language),
          translated: true,
        });
      });
    }

    if (doctype === 'Journal Entry') {
      const extraJournalEntrySorts = [
        { fieldname: 'company', label: 'Company' },
        { fieldname: 'voucher_type', label: 'Entry Type' },
        { fieldname: 'naming_series', label: 'Series' },
        { fieldname: 'posting_date', label: 'Posting Date' },
        { fieldname: 'total_debit', label: 'Total Debit' },
        { fieldname: 'total_amount', label: 'Total Amount' },
      ];
      extraJournalEntrySorts.forEach(({ fieldname, label }) => {
        if (seen.has(fieldname)) return;
        seen.add(fieldname);
        base.push({
          fieldname,
          label: translateErpLabel(label, i18n.language),
          translated: true,
        });
      });
    }

    return base;
  }, [meta, t, i18n.language, normalizeField, doctype]);

  const activeSortLabel = useMemo(() => {
    const hit = sortOptions.find((o) => o.fieldname === sortField);
    return hit?.label || translateErpLabel(sortField || 'modified', i18n.language);
  }, [sortOptions, sortField, i18n.language]);

  const loadLinkSuggestions = (targetDoctype, txt = '') => {
    if (!targetDoctype) return;
    setLinkLoading(true);
    searchLinkOptions(targetDoctype, txt)
      .then((opts) => setLinkOptions(opts || []))
      .catch(() => setLinkOptions([]))
      .finally(() => setLinkLoading(false));
  };

  const activeAdvCount = useMemo(
    () =>
      (advFilters || []).filter(
        (r) => r.fieldname && (r.op === 'is' || String(r.value || '').trim() !== '')
      ).length,
    [advFilters]
  );

  const visibleAdvRows = advFilters.length > 0 ? advFilters : [createEmptyAdvRow()];

  const sortedFilterFields = useMemo(() => {
    const idField = filterableFields.find((f) => f.fieldname === 'name');
    const others = filterableFields
      .filter((f) => f.fieldname !== 'name')
      .map((f) => ({
        ...f,
        displayLabel: f.noTranslate
          ? f.label
          : translateErpLabel(f.label || f.fieldname, i18n.language),
      }))
      .sort((a, b) => a.displayLabel.localeCompare(b.displayLabel));
    return idField
      ? [{ ...idField, displayLabel: translateErpLabel('ID', i18n.language) }, ...others]
      : others;
  }, [filterableFields, i18n.language]);

  const handleOpenFilterPopover = () => {
    setSortMenuOpen(false);
    setOpenOpField('');
    setOpenLinkField('');
    setOpenAdvFieldRow('');
    setAdvFieldQuery('');
    if (!filterOpen && advFilters.length === 0) {
      onAdvChange([createEmptyAdvRow()]);
    }
    setFilterOpen((v) => !v);
  };

  const updateAdvRow = (idx, patch) => {
    const base = advFilters.length > 0 ? [...advFilters] : [createEmptyAdvRow()];
    base[idx] = { ...base[idx], ...patch };
    onAdvChange(base);
  };

  const removeAdvRow = (idx) => {
    const targetRow = visibleAdvRows[idx];
    if (targetRow?.fieldname && stdValues?.[targetRow.fieldname]?.value && onStdChange) {
      onStdChange(targetRow.fieldname, { value: '', op: '=' });
    }
    if (advFilters.length <= 1) {
      onAdvChange([createEmptyAdvRow()]);
      return;
    }
    onAdvChange(advFilters.filter((_, i) => i !== idx));
  };

  const operatorChoices = [
    { val: '=', label: t('listFilter.equals') },
    { val: '!=', label: t('listFilter.notEquals') },
    { val: 'like', label: t('listFilter.like') },
    { val: 'not like', label: t('listFilter.notLike') },
    { val: 'in', label: t('listFilter.in') },
    { val: 'not in', label: t('listFilter.notIn') },
    { val: '>', label: '>' },
    { val: '<', label: '<' },
    { val: '>=', label: '>=' },
    { val: '<=', label: '<=' },
    { val: 'Between', label: t('listFilter.between') },
    { val: 'is', label: t('listFilter.is') },
  ];

  const renderAdvValueControl = (row, idx) => {
    const field = filterableFields.find((f) => f.fieldname === row.fieldname);
    if (row.op === 'is') {
      return (
        <select
          className="flb-adv-select flb-adv-val"
          value={row.value || 'set'}
          onChange={(e) => updateAdvRow(idx, { value: e.target.value })}
        >
          <option value="set">{t('listFilter.set')}</option>
          <option value="not set">{t('listFilter.notSet')}</option>
        </select>
      );
    }
    if (row.op === 'Between') {
      const inputType = field?.fieldtype === 'Date' || field?.fieldtype === 'Datetime' ? 'date' : 'text';
      return (
        <div className="flb-adv-val" style={{ display: 'flex', gap: 5 }}>
          <input
            type={inputType}
            className="flb-adv-input"
            placeholder={t('listFilter.from')}
            value={row.value || ''}
            onChange={(e) => updateAdvRow(idx, { value: e.target.value })}
          />
          <input
            type={inputType}
            className="flb-adv-input"
            placeholder={t('listFilter.to')}
            value={row.valueTo || ''}
            onChange={(e) => updateAdvRow(idx, { valueTo: e.target.value })}
          />
        </div>
      );
    }
    if (field?.fieldtype === 'Check') {
      const normalizedCheckVal =
        row.value === true || row.value === 1 || row.value === '1'
          ? '1'
          : row.value === false || row.value === 0 || row.value === '0'
          ? '0'
          : '';
      return (
        <select
          className="flb-adv-select flb-adv-val"
          value={normalizedCheckVal}
          onChange={(e) => updateAdvRow(idx, { value: e.target.value })}
        >
          <option value="">{t('listFilter.value')}</option>
          <option value="1">{t('common.yes')}</option>
          <option value="0">{t('common.no')}</option>
        </select>
      );
    }
    if (field?.fieldtype === 'Select') {
      const opts = String(field.options || '')
        .split('\n')
        .map((o) => o.trim())
        .filter(Boolean);
      return (
        <select
          className="flb-adv-select flb-adv-val"
          value={row.value}
          onChange={(e) => updateAdvRow(idx, { value: e.target.value })}
        >
          <option value="">{t('listFilter.value')}</option>
          {opts.map((o) => (
            <option key={o} value={o}>
              {field.fieldname === 'docstatus'
                ? o === '0'
                  ? t('status.draft')
                  : o === '1'
                  ? t('status.submitted')
                  : t('status.cancelled')
                : translateErpLabel(o, i18n.language)}
            </option>
          ))}
        </select>
      );
    }
    if (field?.fieldtype === 'Link' && field.options && row.op === '=') {
      return (
        <div className="flb-adv-val" style={{ display: 'flex', gap: 4 }}>
          <input
            type="text"
            className="flb-adv-input"
            placeholder={t('listFilter.value')}
            value={row.value || ''}
            onChange={(e) => updateAdvRow(idx, { value: e.target.value })}
          />
          <button
            type="button"
            className="flb-filter-btn"
            style={{ height: 30, padding: '0 8px' }}
            onClick={() =>
              setAdvLinkModal({
                open: true,
                doctype: field.options,
                label: translateErpLabel(field.label || field.options, i18n.language),
                onPick: (picked) => updateAdvRow(idx, { value: picked }),
              })
            }
            title={t('listFilter.advancedSearch')}
          >
            <Search size={13} />
          </button>
        </div>
      );
    }
    if (field?.fieldtype === 'Date' || field?.fieldtype === 'Datetime') {
      return (
        <input
          type="date"
          className="flb-adv-input flb-adv-val"
          value={row.value || ''}
          onChange={(e) => updateAdvRow(idx, { value: e.target.value })}
        />
      );
    }
    return (
      <input
        type="text"
        className="flb-adv-input flb-adv-val"
        placeholder={t('listFilter.value')}
        value={row.value || ''}
        onChange={(e) => updateAdvRow(idx, { value: e.target.value })}
      />
    );
  };

  const activeExtraStdCount = useMemo(
    () =>
      standardFields.slice(1).filter((f) => {
        const stateVal = stdValues[f.fieldname];
        const raw = typeof stateVal === 'object' ? stateVal?.value : stateVal;
        return raw !== undefined && raw !== null && String(raw).trim() !== '';
      }).length,
    [standardFields, stdValues]
  );

  const mobileBadgeCount = activeAdvCount + activeExtraStdCount;

  const renderStandardControl = (field, extraClassName = '', inPopover = false) => {
    const localizedLabel = translateErpLabel(field.label || field.fieldname, i18n.language);
    const stateVal = stdValues[field.fieldname];
    const val = typeof stateVal === 'object' ? stateVal?.value || '' : stateVal || '';
    const op =
      (typeof stateVal === 'object' ? stateVal?.op : undefined) ||
      (field.isId || TEXT_LIKE_FIELDTYPES.has(field.fieldtype) ? 'like' : '=');

    if (field.fieldtype === 'Select') {
      const opts = String(field.options || '')
        .split('\n')
        .map((o) => o.trim())
        .filter(Boolean);
      return (
        <div key={field.fieldname} className={`flb-std-wrap ${extraClassName}`.trim()}>
          <select
            className={`flb-pill-select ${val ? 'has-value' : ''}`}
            value={val}
            onChange={(e) => onStdChange(field.fieldname, { value: e.target.value, op: '=' })}
            aria-label={localizedLabel}
          >
            <option value="">{localizedLabel}</option>
            {opts.map((o) => (
              <option key={o} value={o}>
                {translateErpLabel(o, i18n.language)}
              </option>
            ))}
          </select>
        </div>
      );
    }

    if (field.fieldtype === 'Check') {
      if (field.isCheckboxPill) {
        const checked = val === '1' || val === 1 || val === true;
        return (
          <div key={field.fieldname} className={`flb-std-wrap ${extraClassName}`.trim()}>
            <label className={`flb-check-pill ${checked ? 'has-value' : ''}`}>
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => onStdChange(field.fieldname, e.target.checked ? { value: '1', op: '=' } : { value: '', op: '=' })}
              />
              <span>{localizedLabel}</span>
            </label>
          </div>
        );
      }
      return (
        <div key={field.fieldname} className={`flb-std-wrap ${extraClassName}`.trim()}>
          <select
            className={`flb-pill-select ${val !== '' ? 'has-value' : ''}`}
            value={val}
            onChange={(e) => onStdChange(field.fieldname, { value: e.target.value, op: '=' })}
            aria-label={localizedLabel}
          >
            <option value="">{localizedLabel}</option>
            <option value="1">{t('common.yes')}</option>
            <option value="0">{t('common.no')}</option>
          </select>
        </div>
      );
    }

    if (field.fieldtype === 'Link' || field.fieldtype === 'Dynamic Link') {
      const isLinkMenuOpen = openLinkField === field.fieldname;
      const targetDt =
        field.fieldtype === 'Dynamic Link'
          ? stdValues[field.options]?.value || (doctype === 'Payment Entry' ? 'Customer' : '')
          : field.options || '';
      const targetDtLabel = translateErpLabel(targetDt, i18n.language);
      return (
        <div key={field.fieldname} className={`flb-std-wrap ${extraClassName}`.trim()}>
          <div className={`flb-pill-group ${val ? 'has-value' : ''}`}>
            <input
              type="text"
              className="flb-pill-input"
              placeholder={localizedLabel}
              value={val}
              onFocus={() => {
                setOpenOpField('');
                if (!inPopover) setFilterOpen(false);
                setSortMenuOpen(false);
                setOpenLinkField(field.fieldname);
                loadLinkSuggestions(targetDt, val);
              }}
              onChange={(e) => {
                const next = e.target.value;
                onStdChange(field.fieldname, { value: next, op: '=' });
                setOpenLinkField(field.fieldname);
                loadLinkSuggestions(targetDt, next);
              }}
            />
            {val && (
              <button
                type="button"
                className="flb-clear-x"
                onClick={() => {
                  onStdChange(field.fieldname, { value: '', op: '=' });
                  setOpenLinkField('');
                }}
                title={t('listFilter.clear')}
              >
                <X size={12} />
              </button>
            )}
          </div>

          {isLinkMenuOpen && targetDt && (
            <div className="flb-menu flb-menu-link">
              {linkLoading ? (
                <div className="flb-menu-item" style={{ color: 'var(--text-muted)' }}>
                  {t('common.loading')}
                </div>
              ) : linkOptions.length === 0 ? (
                <div className="flb-menu-item" style={{ color: 'var(--text-muted)' }}>
                  {t('common.noRecords')}
                </div>
              ) : (
                linkOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`flb-menu-item ${val === opt.value ? 'active' : ''}`}
                    onClick={() => {
                      onStdChange(field.fieldname, { value: opt.value, op: '=' });
                      setOpenLinkField('');
                    }}
                  >
                    <span className="flb-link-title">{opt.value}</span>
                    {opt.description && (
                      <span className="flb-link-desc">{opt.description}</span>
                    )}
                  </button>
                ))
              )}

              <div className="flb-menu-divider" />
              {canCreateDocType(permissions, targetDt) && (
                <button
                  type="button"
                  className="flb-menu-action"
                  onClick={() => {
                    setOpenLinkField('');
                    navigate(`/doctype/${encodeURIComponent(targetDt)}/new`);
                  }}
                >
                  <Plus size={14} />
                  <span>{t('listFilter.createNew', { name: targetDtLabel })}</span>
                </button>
              )}
              <button
                type="button"
                className="flb-menu-action"
                onClick={() => {
                  setOpenLinkField('');
                  setAdvLinkModal({
                    open: true,
                    doctype: targetDt,
                    label: localizedLabel,
                    onPick: (picked) => onStdChange(field.fieldname, { value: picked, op: '=' }),
                  });
                }}
              >
                <Search size={13} />
                <span>{t('listFilter.advancedSearch')}</span>
              </button>
            </div>
          )}
        </div>
      );
    }

    if (field.isFrappeDatePicker) {
      return (
        <div key={field.fieldname} className={`flb-std-wrap ${extraClassName}`.trim()}>
          <div className={`flb-pill-group ${val ? 'has-value' : ''}`}>
            <FrappeDatePicker
              className="flb-pill-input"
              placeholder={localizedLabel}
              value={val}
              onChange={(nextVal) => onStdChange(field.fieldname, { value: nextVal, op: '=' })}
            />
          </div>
        </div>
      );
    }

    if (field.fieldtype === 'Date' || field.fieldtype === 'Datetime') {
      return (
        <div key={field.fieldname} className={`flb-std-wrap ${extraClassName}`.trim()}>
          <div className={`flb-pill-group ${val ? 'has-value' : ''}`}>
            <input
              type={val ? 'date' : 'text'}
              className="flb-pill-input"
              placeholder={localizedLabel}
              title={localizedLabel}
              value={val}
              onFocus={(e) => {
                e.currentTarget.type = 'date';
                if (typeof e.currentTarget.showPicker === 'function') {
                  try {
                    e.currentTarget.showPicker();
                  } catch {
                    // Ignore browser gesture restrictions
                  }
                }
              }}
              onBlur={(e) => {
                if (!e.currentTarget.value) {
                  e.currentTarget.type = 'text';
                }
              }}
              onChange={(e) => onStdChange(field.fieldname, { value: e.target.value, op: '=' })}
            />
            {val && (
              <button
                type="button"
                className="flb-clear-x"
                onClick={() => onStdChange(field.fieldname, { value: '', op: '=' })}
                title={t('listFilter.clear')}
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>
      );
    }

    // Text / ID / Data standard filter with Equals / Like operator toggle (Image 4)
    const isOpOpen = openOpField === field.fieldname;
    return (
      <div key={field.fieldname} className={`flb-std-wrap ${extraClassName}`.trim()}>
        <div className={`flb-pill-group ${val ? 'has-value' : ''}`}>
          <input
            type="text"
            className="flb-pill-input"
            placeholder={localizedLabel}
            value={val}
            onChange={(e) => onStdChange(field.fieldname, { value: e.target.value, op })}
          />
          {val && (
            <button
              type="button"
              className="flb-clear-x"
              onClick={() => onStdChange(field.fieldname, { value: '', op })}
              title={t('listFilter.clear')}
            >
              <X size={12} />
            </button>
          )}
          <button
            type="button"
            className="flb-op-btn"
            onClick={() => {
              setOpenLinkField('');
              if (!inPopover) setFilterOpen(false);
              setSortMenuOpen(false);
              setOpenOpField((prev) => (prev === field.fieldname ? '' : field.fieldname));
            }}
            title={op === 'like' ? t('listFilter.like') : t('listFilter.equals')}
          >
            {op === 'like' ? '≈' : '='}
          </button>
        </div>

        {isOpOpen && (
          <div className="flb-menu" style={{ left: 'auto', right: 0, minWidth: 118 }}>
            <button
              type="button"
              className={`flb-menu-item ${op === '=' ? 'active' : ''}`}
              onClick={() => {
                onStdChange(field.fieldname, { value: val, op: '=' });
                setOpenOpField('');
              }}
            >
              {t('listFilter.equals')}
            </button>
            <button
              type="button"
              className={`flb-menu-item ${op === 'like' ? 'active' : ''}`}
              onClick={() => {
                onStdChange(field.fieldname, { value: val, op: 'like' });
                setOpenOpField('');
              }}
            >
              {t('listFilter.like')}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flb-bar" ref={barRef}>
      <div className="flb-left">
        {standardFields.map((field, idx) =>
          renderStandardControl(field, idx > 0 ? 'flb-std-extra' : '', false)
        )}
      </div>

      <div className="flb-right">
        <button
          type="button"
          className={`flb-filter-btn ${filterOpen || mobileBadgeCount > 0 ? 'active' : ''}`}
          onClick={handleOpenFilterPopover}
        >
          <ListFilter size={14} />
          <span>{t('listFilter.filter')}</span>
          {activeAdvCount > 0 && (
            <span className="flb-count-badge flb-badge-desktop">{activeAdvCount}</span>
          )}
          {mobileBadgeCount > 0 && (
            <span className="flb-count-badge flb-badge-mobile">{mobileBadgeCount}</span>
          )}
        </button>

        <div className="flb-sort-group">
          <button
            type="button"
            className="flb-sort-dir"
            onClick={() => onSortChange(sortField, sortOrder === 'desc' ? 'asc' : 'desc')}
            title={t('listFilter.sortDirection')}
          >
            {sortOrder === 'desc' ? <ArrowDownWideNarrow size={14} /> : <ArrowUpNarrowWide size={14} />}
          </button>
          <button
            type="button"
            className="flb-sort-field"
            onClick={() => {
              setFilterOpen(false);
              setOpenOpField('');
              setOpenLinkField('');
              setSortMenuOpen((v) => !v);
            }}
          >
            <span className="flb-sort-field-text">{activeSortLabel}</span>
            <ChevronDown size={13} />
          </button>

          {sortMenuOpen && (
            <div className="flb-menu flb-menu-right">
              {sortOptions.map((opt) => (
                <button
                  key={opt.fieldname}
                  type="button"
                  className={`flb-menu-item ${sortField === opt.fieldname ? 'active' : ''}`}
                  onClick={() => {
                    onSortChange(opt.fieldname, sortOrder);
                    setSortMenuOpen(false);
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {filterOpen && (
        <div className="flb-popover">
          {standardFields.length > 1 && (
            <div className="flb-mobile-std-section">
              <div className="flb-mobile-std-heading">{t('listFilter.quickFilters')}</div>
              <div className="flb-mobile-std-grid">
                {standardFields.slice(1).map((field) => renderStandardControl(field, '', true))}
              </div>
            </div>
          )}

          <div className="flb-adv-rows">
            {visibleAdvRows.map((row, idx) => {
              const selectedFieldObj = sortedFilterFields.find((f) => f.fieldname === row.fieldname);
              const selectedFieldText = selectedFieldObj
                ? selectedFieldObj.displayLabel
                : t('listFilter.selectField');
              const isFieldMenuOpen = openAdvFieldRow === row.id;
              const q = advFieldQuery.trim().toLowerCase();
              const filteredChoices = q
                ? sortedFilterFields.filter(
                    (f) =>
                      f.displayLabel.toLowerCase().includes(q) ||
                      f.fieldname.toLowerCase().includes(q)
                  )
                : sortedFilterFields;
              return (
              <div key={row.id} className="flb-adv-row">
                <div className="flb-adv-where">
                  <span className="flb-adv-label">
                    {idx === 0 ? t('listFilter.where') : t('listFilter.and')}
                  </span>
                </div>

                <div className="flb-adv-field-wrap">
                  <button
                    type="button"
                    className={`flb-adv-select flb-adv-field-trigger ${!selectedFieldObj ? 'placeholder' : ''}`}
                    onClick={() => {
                      setAdvFieldQuery('');
                      setOpenAdvFieldRow((prev) => (prev === row.id ? '' : row.id));
                    }}
                  >
                    <span className="flb-adv-field-text">{selectedFieldText}</span>
                    <ChevronDown size={13} className="flb-adv-field-chevron" />
                  </button>
                  {isFieldMenuOpen && (
                    <div className="flb-field-menu">
                      <div className="flb-field-search-box">
                        <Search size={13} className="flb-field-search-ico" />
                        <input
                          type="text"
                          className="flb-field-search-input"
                          placeholder={t('listFilter.searchFields')}
                          value={advFieldQuery}
                          onChange={(e) => setAdvFieldQuery(e.target.value)}
                          autoFocus
                        />
                      </div>
                      <div className="flb-field-options">
                        {filteredChoices.length === 0 ? (
                          <div className="flb-menu-item" style={{ color: 'var(--text-muted)' }}>
                            {t('common.noRecords')}
                          </div>
                        ) : (
                          filteredChoices.map((f) => (
                            <button
                              key={f.fieldname}
                              type="button"
                              className={`flb-menu-item ${row.fieldname === f.fieldname ? 'active' : ''}`}
                              onClick={() => {
                                updateAdvRow(idx, { fieldname: f.fieldname, value: '', valueTo: '' });
                                setOpenAdvFieldRow('');
                                setAdvFieldQuery('');
                              }}
                            >
                              {f.displayLabel}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <select
                  className="flb-adv-select"
                  value={row.op}
                  onChange={(e) => updateAdvRow(idx, { op: e.target.value, value: e.target.value === 'is' ? 'set' : row.value })}
                >
                  {operatorChoices.map((o) => (
                    <option key={o.val} value={o.val}>
                      {o.label}
                    </option>
                  ))}
                </select>

                {renderAdvValueControl(row, idx)}

                <button
                  type="button"
                  className="flb-clear-x flb-adv-remove"
                  style={{ width: 24, height: 28 }}
                  onClick={() => removeAdvRow(idx)}
                  title={t('listFilter.clear')}
                >
                  <X size={14} />
                </button>
              </div>
              );
            })}
          </div>

          <div className="flb-popover-footer">
            <button
              type="button"
              className="flb-add-filter-btn"
              onClick={() => onAdvChange([...visibleAdvRows, createEmptyAdvRow()])}
            >
              <Plus size={13} />
              <span>{t('listFilter.addFilter')}</span>
            </button>
            <button
              type="button"
              className="flb-clear-all-btn"
              onClick={() => {
                onAdvChange([createEmptyAdvRow()]);
                if (onClearAll) onClearAll();
              }}
            >
              {t('listFilter.clearAll')}
            </button>
          </div>
        </div>
      )}

      <LinkPickerModal
        isOpen={advLinkModal.open}
        targetDoctype={advLinkModal.doctype}
        label={advLinkModal.label}
        onClose={() => setAdvLinkModal({ open: false, doctype: '', label: '', onPick: null })}
        onSelect={(picked) => {
          if (advLinkModal.onPick) advLinkModal.onPick(picked);
        }}
      />
    </div>
  );
}
