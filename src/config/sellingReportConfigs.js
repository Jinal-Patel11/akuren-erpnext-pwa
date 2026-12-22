import { getTodayIso } from '../utils/formatters';

function getFiscalYearRange() {
  const d = new Date();
  const yr = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return {
    fromDate: `${yr}-04-01`,
    toDate: `${yr + 1}-03-31`,
  };
}

function getMonthAgoIso() {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const SELLING_REPORT_CONFIGS = {
  'Sales Analytics': {
    hasPrint: false,
    docsUrl: 'https://docs.erpnext.com/docs/user/manual/en/selling/articles/sales-analytics',
    filters: [
      {
        fieldname: 'tree_type',
        label: 'Tree Type',
        fieldtype: 'Select',
        options: ['Customer Group', 'Customer', 'Item Group', 'Item', 'Territory', 'Order Type', 'Project'],
        defaultValue: 'Customer',
      },
      {
        fieldname: 'entity',
        label: 'Entity',
        fieldtype: 'Data',
        placeholder: 'Entity',
      },
      {
        fieldname: 'doc_type',
        label: 'Based On',
        fieldtype: 'Select',
        options: ['Sales Invoice', 'Sales Order', 'Delivery Note'],
        defaultValue: 'Sales Invoice',
      },
      {
        fieldname: 'value_quantity',
        label: 'Value or Qty',
        fieldtype: 'Select',
        options: ['Value', 'Quantity'],
        defaultValue: 'Value',
      },
      {
        fieldname: 'from_date',
        label: 'From Date',
        fieldtype: 'Date',
        defaultFn: () => getFiscalYearRange().fromDate,
      },
      {
        fieldname: 'to_date',
        label: 'To Date',
        fieldtype: 'Date',
        defaultFn: () => getFiscalYearRange().toDate,
      },
      {
        fieldname: 'company',
        label: 'Company',
        fieldtype: 'Link',
        options: 'Company',
        useCompanyDefault: true,
      },
      {
        fieldname: 'range',
        label: 'Range',
        fieldtype: 'Select',
        options: ['Weekly', 'Monthly', 'Quarterly', 'Yearly'],
        defaultValue: 'Monthly',
      },
      {
        fieldname: 'customer_group',
        label: 'Select',
        fieldtype: 'Select',
        options: ['', 'All Customer Groups', 'Commercial', 'Individual', 'Government', 'Non Profit'],
        defaultValue: '',
      },
      {
        fieldname: 'show_aggregate_value_from_subsidiary_companies',
        label: 'Show Aggregate Value from Subsidiary Companies',
        fieldtype: 'Check',
        defaultValue: 0,
      },
    ],
  },

  'Sales Register': {
    hasPrint: true,
    docsUrl: 'https://docs.erpnext.com/docs/user/manual/en/accounts/sales-register',
    filters: [
      {
        fieldname: 'from_date',
        label: 'From Date',
        fieldtype: 'Date',
        defaultFn: getMonthAgoIso,
      },
      {
        fieldname: 'to_date',
        label: 'To Date',
        fieldtype: 'Date',
        defaultFn: getTodayIso,
      },
      {
        fieldname: 'customer',
        label: 'Customer',
        fieldtype: 'Link',
        options: 'Customer',
      },
      {
        fieldname: 'customer_group',
        label: 'Customer Group',
        fieldtype: 'Link',
        options: 'Customer Group',
      },
      {
        fieldname: 'company',
        label: 'Company',
        fieldtype: 'Link',
        options: 'Company',
        useCompanyDefault: true,
      },
      {
        fieldname: 'mode_of_payment',
        label: 'Mode of Payment',
        fieldtype: 'Link',
        options: 'Mode of Payment',
      },
      {
        fieldname: 'owner',
        label: 'Owner',
        fieldtype: 'Link',
        options: 'User',
      },
      {
        fieldname: 'cost_center',
        label: 'Cost Center',
        fieldtype: 'Link',
        options: 'Cost Center',
      },
      {
        fieldname: 'warehouse',
        label: 'Warehouse',
        fieldtype: 'Link',
        options: 'Warehouse',
      },
      {
        fieldname: 'brand',
        label: 'Brand',
        fieldtype: 'Link',
        options: 'Brand',
      },
      {
        fieldname: 'item_group',
        label: 'Item Group',
        fieldtype: 'Link',
        options: 'Item Group',
      },
      {
        fieldname: 'include_payments',
        label: 'Show Ledger View',
        fieldtype: 'Check',
        defaultValue: 0,
      },
    ],
  },

  'Accounts Receivable': {
    hasPrint: true,
    shortcutReport: {
      label: 'Accounts Receivable Summary',
      route: '/desk/query-report/Accounts%20Receivable%20Summary',
    },
    docsUrl: 'https://docs.erpnext.com/docs/user/manual/en/accounts/accounts-receivable',
    filters: [
      {
        fieldname: 'company',
        label: 'Company',
        fieldtype: 'Link',
        options: 'Company',
        useCompanyDefault: true,
      },
      {
        fieldname: 'report_date',
        label: 'Report Date',
        fieldtype: 'Date',
        defaultFn: getTodayIso,
      },
      {
        fieldname: 'finance_book',
        label: 'Finance Book',
        fieldtype: 'Link',
        options: 'Finance Book',
      },
      {
        fieldname: 'cost_center',
        label: 'Cost Center',
        fieldtype: 'Link',
        options: 'Cost Center',
      },
      {
        fieldname: 'project',
        label: 'Project',
        fieldtype: 'Link',
        options: 'Project',
      },
      {
        fieldname: 'party_type',
        label: 'Party Type',
        fieldtype: 'Select',
        options: ['', 'Customer', 'Employee', 'Shareholder'],
        defaultValue: '',
      },
      {
        fieldname: 'party',
        label: 'Party',
        fieldtype: 'Link',
        options: 'Customer',
      },
      {
        fieldname: 'receivable_account',
        label: 'Receivable Account',
        fieldtype: 'Link',
        options: 'Account',
      },
      {
        fieldname: 'ageing_based_on',
        label: 'Ageing Based On',
        fieldtype: 'Select',
        options: ['Posting Date', 'Due Date', 'Supplier Invoice Date'],
        defaultValue: 'Due Date',
      },
      {
        fieldname: 'calculate_ageing_with',
        label: 'Calculate Ageing With',
        fieldtype: 'Select',
        options: ['Report Date', 'Today Date'],
        defaultValue: 'Report Date',
      },
      {
        fieldname: 'range',
        label: 'Ageing Range',
        fieldtype: 'Data',
        defaultValue: '30, 60, 90, 120',
      },
      {
        fieldname: 'customer_group',
        label: 'Customer Group',
        fieldtype: 'Link',
        options: 'Customer Group',
      },
      {
        fieldname: 'payment_terms_template',
        label: 'Payment Terms Template',
        fieldtype: 'Link',
        options: 'Payment Terms Template',
      },
      {
        fieldname: 'sales_partner',
        label: 'Sales Partner',
        fieldtype: 'Link',
        options: 'Sales Partner',
      },
      {
        fieldname: 'sales_person',
        label: 'Sales Person',
        fieldtype: 'Link',
        options: 'Sales Person',
      },
      {
        fieldname: 'territory',
        label: 'Territory',
        fieldtype: 'Link',
        options: 'Territory',
      },
      {
        fieldname: 'group_by_party',
        label: 'Group By Customer',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'based_on_payment_terms',
        label: 'Based On Payment Terms',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'show_future_payments',
        label: 'Show Future Payments',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'show_delivery_notes',
        label: 'Show Linked Delivery Notes',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'show_sales_person',
        label: 'Show Sales Person',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'show_remarks',
        label: 'Show Remarks',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'in_party_currency',
        label: 'In Party Currency',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'for_revaluation_journals',
        label: 'Include Revaluation Journals',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'group_by_voucher',
        label: 'Group by Voucher',
        fieldtype: 'Check',
        defaultValue: 0,
      },
    ],
  },

  'Accounts Receivable Summary': {
    hasPrint: true,
    shortcutReport: {
      label: 'Accounts Receivable',
      route: '/desk/query-report/Accounts%20Receivable',
    },
    docsUrl: 'https://docs.erpnext.com/docs/user/manual/en/accounts/accounts-receivable',
    filters: [
      {
        fieldname: 'company',
        label: 'Company',
        fieldtype: 'Link',
        options: 'Company',
        useCompanyDefault: true,
      },
      {
        fieldname: 'report_date',
        label: 'Report Date',
        fieldtype: 'Date',
        defaultFn: getTodayIso,
      },
      {
        fieldname: 'ageing_based_on',
        label: 'Ageing Based On',
        fieldtype: 'Select',
        options: ['Posting Date', 'Due Date'],
        defaultValue: 'Due Date',
      },
      {
        fieldname: 'calculate_ageing_with',
        label: 'Calculate Ageing With',
        fieldtype: 'Select',
        options: ['Report Date', 'Today Date'],
        defaultValue: 'Report Date',
      },
      {
        fieldname: 'range',
        label: 'Ageing Range',
        fieldtype: 'Data',
        defaultValue: '30, 60, 90, 120',
      },
      {
        fieldname: 'finance_book',
        label: 'Finance Book',
        fieldtype: 'Link',
        options: 'Finance Book',
      },
      {
        fieldname: 'cost_center',
        label: 'Cost Center',
        fieldtype: 'Link',
        options: 'Cost Center',
      },
      {
        fieldname: 'project',
        label: 'Project',
        fieldtype: 'Link',
        options: 'Project',
      },
      {
        fieldname: 'party_type',
        label: 'Party Type',
        fieldtype: 'Select',
        options: ['', 'Customer', 'Employee'],
        defaultValue: '',
      },
      {
        fieldname: 'party',
        label: 'Party',
        fieldtype: 'Link',
        options: 'Customer',
      },
      {
        fieldname: 'customer_group',
        label: 'Customer Group',
        fieldtype: 'Link',
        options: 'Customer Group',
      },
      {
        fieldname: 'payment_terms_template',
        label: 'Payment Terms Template',
        fieldtype: 'Link',
        options: 'Payment Terms Template',
      },
      {
        fieldname: 'territory',
        label: 'Territory',
        fieldtype: 'Link',
        options: 'Territory',
      },
      {
        fieldname: 'sales_partner',
        label: 'Sales Partner',
        fieldtype: 'Link',
        options: 'Sales Partner',
      },
      {
        fieldname: 'sales_person',
        label: 'Sales Person',
        fieldtype: 'Link',
        options: 'Sales Person',
      },
      {
        fieldname: 'based_on_payment_terms',
        label: 'Based On Payment Terms',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'show_future_payments',
        label: 'Show Future Payments',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'show_gl_balance',
        label: 'Show GL Balance',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'for_revaluation_journals',
        label: 'Include Revaluation Journals',
        fieldtype: 'Check',
        defaultValue: 0,
      },
    ],
  },

  'Gross Profit': {
    hasPrint: true,
    docsUrl: 'https://docs.erpnext.com/docs/user/manual/en/accounts/gross-profit',
    filters: [
      {
        fieldname: 'company',
        label: 'Company',
        fieldtype: 'Link',
        options: 'Company',
        useCompanyDefault: true,
      },
      {
        fieldname: 'from_date',
        label: 'From Date',
        fieldtype: 'Date',
        defaultFn: () => getFiscalYearRange().fromDate,
      },
      {
        fieldname: 'to_date',
        label: 'To Date',
        fieldtype: 'Date',
        defaultFn: () => getFiscalYearRange().toDate,
      },
      {
        fieldname: 'sales_invoice',
        label: 'Sales Invoice',
        fieldtype: 'Link',
        options: 'Sales Invoice',
      },
      {
        fieldname: 'group_by',
        label: 'Group By',
        fieldtype: 'Select',
        options: [
          'Invoice',
          'Item Code',
          'Item Group',
          'Brand',
          'Warehouse',
          'Customer',
          'Customer Group',
          'Territory',
          'Sales Person',
          'Project',
        ],
        defaultValue: 'Invoice',
      },
      {
        fieldname: 'item_group',
        label: 'Item Group',
        fieldtype: 'Link',
        options: 'Item Group',
      },
      {
        fieldname: 'sales_person',
        label: 'Sales Person',
        fieldtype: 'Link',
        options: 'Sales Person',
      },
      {
        fieldname: 'warehouse',
        label: 'Warehouse',
        fieldtype: 'Link',
        options: 'Warehouse',
      },
      {
        fieldname: 'cost_center',
        label: 'Cost Center',
        fieldtype: 'Link',
        options: 'Cost Center',
      },
      {
        fieldname: 'project',
        label: 'Project',
        fieldtype: 'Link',
        options: 'Project',
      },
      {
        fieldname: 'include_returned_invoices',
        label: 'Include Returned Invoices (Stand-alone)',
        fieldtype: 'Check',
        defaultValue: 1,
      },
    ],
  },

  'Permitted Documents For User': {
    hasPrint: true,
    hideActions: true,
    filters: [
      {
        fieldname: 'user',
        label: 'User',
        fieldtype: 'Link',
        options: 'User',
        reqd: true,
      },
      {
        fieldname: 'doctype',
        label: 'DocType',
        fieldtype: 'Link',
        options: 'DocType',
        reqd: true,
      },
      {
        fieldname: 'show_permissions',
        label: 'Show Permissions',
        fieldtype: 'Check',
        defaultValue: 0,
      },
    ],
  },
};

export function getInitialSellingFilters(reportName, companyName = '') {
  const cfg = SELLING_REPORT_CONFIGS[reportName];
  if (!cfg) return null;
  const out = {};
  cfg.filters.forEach((f) => {
    if (f.useCompanyDefault) {
      out[f.fieldname] = companyName || '';
    } else if (typeof f.defaultFn === 'function') {
      out[f.fieldname] = f.defaultFn();
    } else if (f.defaultValue !== undefined) {
      out[f.fieldname] = f.defaultValue;
    } else {
      out[f.fieldname] = '';
    }
  });
  return out;
}

export function buildSellingFilterPayload(reportName, filterValues = {}, fallbackCompany = '') {
  const cfg = SELLING_REPORT_CONFIGS[reportName];
  if (!cfg) return null;
  const payload = {};
  cfg.filters.forEach((f) => {
    const raw = filterValues[f.fieldname];
    if (f.fieldtype === 'Check') {
      if (Number(raw) === 1) payload[f.fieldname] = 1;
      return;
    }
    if (f.useCompanyDefault) {
      const comp = String(raw || fallbackCompany || '').trim();
      if (comp) payload[f.fieldname] = comp;
      return;
    }
    const str = String(raw ?? '').trim();
    if (str !== '') {
      payload[f.fieldname] = str;
    }
  });
  return payload;
}
