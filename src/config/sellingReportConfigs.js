import { getTodayIso } from '../utils/formatters';

function getFiscalYearRange() {
  const d = new Date();
  const yr = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return {
    fromDate: `${yr}-04-01`,
    toDate: `${yr + 1}-03-31`,
  };
}

function getFiscalYearName() {
  const d = new Date();
  const yr = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return `${yr}-${yr + 1}`;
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

  'General Ledger': {
    hasPrint: true,
    collapsibleFilters: true,
    separateCheckFilters: true,
    primaryFilterCount: 6,
    docsUrl: 'https://docs.erpnext.com/docs/user/manual/en/accounts/general-ledger',
    filters: [
      {
        fieldname: 'company',
        label: 'Company',
        fieldtype: 'Link',
        options: 'Company',
        useCompanyDefault: true,
        reqd: true,
      },
      {
        fieldname: 'finance_book',
        label: 'Finance Book',
        fieldtype: 'Link',
        options: 'Finance Book',
      },
      {
        fieldname: 'from_date',
        label: 'From Date',
        fieldtype: 'Date',
        defaultFn: getMonthAgoIso,
        reqd: true,
      },
      {
        fieldname: 'to_date',
        label: 'To Date',
        fieldtype: 'Date',
        defaultFn: getTodayIso,
        reqd: true,
      },
      {
        fieldname: 'account',
        label: 'Account',
        fieldtype: 'MultiSelectList',
        options: 'Account',
        companyFilter: true,
      },
      {
        fieldname: 'voucher_no',
        label: 'Voucher No',
        fieldtype: 'Data',
        setCategorizeOnInput: 'Categorize by Voucher (Consolidated)',
      },
      {
        fieldname: 'against_voucher_no',
        label: 'Against Voucher No',
        fieldtype: 'Data',
      },
      {
        fieldname: 'party_type',
        label: 'Party Type',
        fieldtype: 'Link',
        options: 'Party Type',
        clearsField: 'party',
      },
      {
        fieldname: 'party',
        label: 'Party',
        fieldtype: 'MultiSelectList',
        dynamicSourceField: 'party_type',
      },
      {
        fieldname: 'categorize_by',
        label: 'Categorize by',
        fieldtype: 'Select',
        options: [
          '',
          'Categorize by Voucher',
          'Categorize by Voucher (Consolidated)',
          'Categorize by Account',
          'Categorize by Party',
        ],
        defaultValue: 'Categorize by Voucher (Consolidated)',
      },
      {
        fieldname: 'presentation_currency',
        label: 'Currency',
        fieldtype: 'Select',
        options: ['', 'INR', 'USD', 'EUR', 'GBP', 'AED', 'AUD', 'CAD', 'SGD', 'JPY', 'CHF', 'CNY'],
        dynamicDoctype: 'Currency',
      },
      {
        fieldname: 'cost_center',
        label: 'Cost Center',
        fieldtype: 'MultiSelectList',
        options: 'Cost Center',
        companyFilter: true,
      },
      {
        fieldname: 'project',
        label: 'Project',
        fieldtype: 'MultiSelectList',
        options: 'Project',
        companyFilter: true,
      },
      {
        fieldname: 'include_dimensions',
        label: 'Consider Accounting Dimensions',
        fieldtype: 'Check',
        defaultValue: 1,
      },
      {
        fieldname: 'disable_opening_balance_calculation',
        label: 'Disable Opening Balance Calculation',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'show_opening_entries',
        label: 'Show Opening Entries',
        fieldtype: 'Check',
        defaultValue: 0,
        hideWhenCheckedField: 'disable_opening_balance_calculation',
      },
      {
        fieldname: 'include_default_book_entries',
        label: 'Include Default FB Entries',
        fieldtype: 'Check',
        defaultValue: 1,
      },
      {
        fieldname: 'show_cancelled_entries',
        label: 'Show Cancelled Entries',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'show_net_values_in_party_account',
        label: 'Show Net Values in Party Account',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'show_amount_in_company_currency',
        label: 'Show Credit / Debit in Company Currency',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'add_values_in_transaction_currency',
        label: 'Add Columns in Transaction Currency',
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
        fieldname: 'ignore_err',
        label: 'Ignore Exchange Rate Revaluation and Gain / Loss Journals',
        fieldtype: 'Check',
        defaultValue: 0,
      },
      {
        fieldname: 'ignore_cr_dr_notes',
        label: 'Ignore System Generated Credit / Debit Notes',
        fieldtype: 'Check',
        defaultValue: 0,
      },
    ],
  },

  'Trial Balance': {
    hasPrint: true,
    treeReport: true,
    initialDepth: 3,
    docsUrl: 'https://docs.erpnext.com/docs/user/manual/en/accounts/trial-balance',
    filters: [
      {
        fieldname: 'company',
        label: 'Company',
        fieldtype: 'Link',
        options: 'Company',
        useCompanyDefault: true,
        reqd: true,
      },
      {
        fieldname: 'fiscal_year',
        label: 'Fiscal Year',
        fieldtype: 'Link',
        options: 'Fiscal Year',
        defaultFn: getFiscalYearName,
        reqd: true,
        syncFiscalYearDates: true,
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
        fieldname: 'cost_center',
        label: 'Cost Center',
        fieldtype: 'MultiSelectList',
        options: 'Cost Center',
        companyFilter: true,
      },
      {
        fieldname: 'project',
        label: 'Project',
        fieldtype: 'MultiSelectList',
        options: 'Project',
        companyFilter: true,
      },
      {
        fieldname: 'finance_book',
        label: 'Finance Book',
        fieldtype: 'Link',
        options: 'Finance Book',
      },
      {
        fieldname: 'presentation_currency',
        label: 'Currency',
        fieldtype: 'Select',
        options: ['', 'AED', 'AUD', 'CHF', 'CNY', 'EUR', 'GBP', 'INR', 'JPY', 'USD'],
        dynamicDoctype: 'Currency',
      },
      {
        fieldname: 'with_period_closing_entry_for_opening',
        label: 'With Period Closing Entry For Opening Balances',
        fieldtype: 'Check',
        defaultValue: 1,
        hidden: true,
      },
      {
        fieldname: 'with_period_closing_entry_for_current_period',
        label: 'Period Closing Entry For Current Period',
        fieldtype: 'Check',
        defaultValue: 1,
        hidden: true,
      },
      {
        fieldname: 'show_zero_values',
        label: 'Show zero values',
        fieldtype: 'Check',
        defaultValue: 0,
        hidden: true,
      },
      {
        fieldname: 'show_unclosed_fy_pl_balances',
        label: "Show unclosed fiscal year's P&L balances",
        fieldtype: 'Check',
        defaultValue: 0,
        hidden: true,
      },
      {
        fieldname: 'include_default_book_entries',
        label: 'Include Default FB Entries',
        fieldtype: 'Check',
        defaultValue: 1,
        hidden: true,
      },
      {
        fieldname: 'show_net_values',
        label: 'Show net values in opening and closing columns',
        fieldtype: 'Check',
        defaultValue: 1,
        hidden: true,
      },
      {
        fieldname: 'show_group_accounts',
        label: 'Show Group Accounts',
        fieldtype: 'Check',
        defaultValue: 1,
        hidden: true,
      },
    ],
  },

  'Trial Balance for Party': {
    hasPrint: true,
    docsUrl: 'https://docs.erpnext.com/docs/user/manual/en/accounts/trial-balance-for-party',
    filters: [
      {
        fieldname: 'company',
        label: 'Company',
        fieldtype: 'Link',
        options: 'Company',
        useCompanyDefault: true,
        reqd: true,
      },
      {
        fieldname: 'fiscal_year',
        label: 'Fiscal Year',
        fieldtype: 'Link',
        options: 'Fiscal Year',
        defaultFn: getFiscalYearName,
        reqd: true,
        syncFiscalYearDates: true,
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
        fieldname: 'party_type',
        label: 'Party Type',
        fieldtype: 'Link',
        options: 'Party Type',
        defaultValue: 'Customer',
        reqd: true,
        clearsField: 'party',
        clearEmptyValue: '',
      },
      {
        fieldname: 'party',
        label: 'Party',
        fieldtype: 'Dynamic Link',
        dynamicSourceField: 'party_type',
      },
      {
        fieldname: 'account',
        label: 'Account',
        fieldtype: 'MultiSelectList',
        options: 'Account',
        companyFilter: true,
      },
      {
        fieldname: 'finance_book',
        label: 'Finance Book',
        fieldtype: 'Link',
        options: 'Finance Book',
      },
      {
        fieldname: 'include_default_book_entries',
        label: 'Include Default FB Entries',
        fieldtype: 'Check',
        defaultValue: 1,
        hidden: true,
      },
      {
        fieldname: 'show_zero_values',
        label: 'Show zero values',
        fieldtype: 'Check',
        defaultValue: 0,
        hidden: true,
      },
      {
        fieldname: 'exclude_zero_balance_parties',
        label: 'Exclude Zero Balance Parties',
        fieldtype: 'Check',
        defaultValue: 1,
        hidden: true,
      },
    ],
  },

  'Profit and Loss Statement': buildFinancialStatementConfig({
    reportType: 'Profit and Loss Statement',
    filterHintKey: 'queryReport.plTemplateFilterHint',
    docsUrl: 'https://docs.erpnext.com/docs/user/manual/en/accounts/profit-and-loss-statement',
    includeMarginView: true,
    accumulatedDefault: 0,
    financialStatementsMenu: [
      { label: 'Balance Sheet', route: '/desk/query-report/Balance%20Sheet' },
      { label: 'Cash Flow Statement', route: '/desk/query-report/Cash%20Flow' },
    ],
  }),

  'Balance Sheet': buildFinancialStatementConfig({
    reportType: 'Balance Sheet',
    filterHintKey: 'queryReport.bsTemplateFilterHint',
    docsUrl: 'https://docs.erpnext.com/docs/user/manual/en/accounts/balance-sheet',
    includeMarginView: false,
    accumulatedDefault: 1,
    financialStatementsMenu: [
      { label: 'Profit and Loss', route: '/desk/query-report/Profit%20and%20Loss%20Statement' },
      { label: 'Cash Flow Statement', route: '/desk/query-report/Cash%20Flow' },
    ],
  }),
};

function buildFinancialStatementConfig({
  reportType,
  filterHintKey,
  docsUrl,
  includeMarginView = false,
  accumulatedDefault = 0,
  financialStatementsMenu = [],
}) {
  const viewOptions = [
    { value: 'Report', label: 'Report View' },
    { value: 'Growth', label: 'Growth View' },
  ];
  if (includeMarginView) {
    viewOptions.push({ value: 'Margin', label: 'Margin View' });
  }
  return {
    hasPrint: true,
    treeReport: true,
    initialDepth: 99,
    defaultLevelInput: '2',
    showSummaryBar: true,
    showInlineChart: true,
    financialStatementsMenu,
    docsUrl,
    filters: [
      {
        fieldname: 'company',
        label: 'Company',
        fieldtype: 'Link',
        options: 'Company',
        useCompanyDefault: true,
        reqd: true,
      },
      {
        fieldname: 'finance_book',
        label: 'Finance Book',
        fieldtype: 'Link',
        options: 'Finance Book',
      },
      {
        fieldname: 'filter_based_on',
        label: 'Filter Based On',
        fieldtype: 'Select',
        options: ['Fiscal Year', 'Date Range'],
        defaultValue: 'Fiscal Year',
        reqd: true,
      },
      {
        fieldname: 'from_fiscal_year',
        label: 'Start Year',
        fieldtype: 'Link',
        options: 'Fiscal Year',
        defaultFn: getFiscalYearName,
        reqd: true,
        showWhenValues: { fieldname: 'filter_based_on', values: ['Fiscal Year'] },
      },
      {
        fieldname: 'to_fiscal_year',
        label: 'End Year',
        fieldtype: 'Link',
        options: 'Fiscal Year',
        defaultFn: getFiscalYearName,
        reqd: true,
        showWhenValues: { fieldname: 'filter_based_on', values: ['Fiscal Year'] },
      },
      {
        fieldname: 'period_start_date',
        label: 'Start Date',
        fieldtype: 'Date',
        defaultFn: () => getFiscalYearRange().fromDate,
        reqd: true,
        showWhenValues: { fieldname: 'filter_based_on', values: ['Date Range'] },
      },
      {
        fieldname: 'period_end_date',
        label: 'End Date',
        fieldtype: 'Date',
        defaultFn: () => getFiscalYearRange().toDate,
        reqd: true,
        showWhenValues: { fieldname: 'filter_based_on', values: ['Date Range'] },
      },
      {
        fieldname: 'periodicity',
        label: 'Periodicity',
        fieldtype: 'Select',
        options: ['Monthly', 'Quarterly', 'Half-Yearly', 'Yearly'],
        defaultValue: 'Yearly',
        reqd: true,
      },
      {
        fieldname: 'presentation_currency',
        label: 'Currency',
        fieldtype: 'Select',
        options: ['', 'AED', 'AUD', 'CHF', 'CNY', 'EUR', 'GBP', 'INR', 'JPY', 'USD'],
        dynamicDoctype: 'Currency',
        hideWhenFieldSet: 'report_template',
      },
      {
        fieldname: 'cost_center',
        label: 'Cost Center',
        fieldtype: 'MultiSelectList',
        options: 'Cost Center',
        companyFilter: true,
      },
      {
        fieldname: 'project',
        label: 'Project',
        fieldtype: 'MultiSelectList',
        options: 'Project',
        companyFilter: true,
      },
      {
        fieldname: 'group_by_dimension',
        label: 'Group by Dimension',
        fieldtype: 'Select',
        options: ['', 'Cost Center', 'Project'],
        hideWhenFieldSet: 'report_template',
      },
      {
        fieldname: 'report_template',
        label: 'Report Template',
        fieldtype: 'Link',
        options: 'Financial Report Template',
        linkFilters: { report_type: reportType, disabled: 0 },
        filterHintKey,
      },
      {
        fieldname: 'selected_view',
        label: 'Select View',
        fieldtype: 'Select',
        options: viewOptions,
        defaultValue: 'Report',
        reqd: true,
      },
      {
        fieldname: 'accumulated_values',
        label: 'Accumulated Values',
        fieldtype: 'Check',
        defaultValue: accumulatedDefault,
        hidden: true,
      },
      {
        fieldname: 'include_default_book_entries',
        label: 'Include Default FB Entries',
        fieldtype: 'Check',
        defaultValue: 1,
        hidden: true,
      },
      {
        fieldname: 'show_zero_values',
        label: 'Show zero values',
        fieldtype: 'Check',
        defaultValue: 0,
        hidden: true,
      },
    ],
  };
}

export function getInitialSellingFilters(reportName, companyName = '') {
  const cfg = SELLING_REPORT_CONFIGS[reportName];
  if (!cfg) return null;
  const out = {};
  cfg.filters.forEach((f) => {
    if (f.fieldtype === 'MultiSelectList') {
      out[f.fieldname] = Array.isArray(f.defaultValue) ? f.defaultValue : [];
    } else if (f.useCompanyDefault) {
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
    if (
      f.showWhenValues &&
      !f.showWhenValues.values.includes(String(filterValues[f.showWhenValues.fieldname] ?? ''))
    ) {
      return;
    }
    if (f.hideWhenFieldSet && String(filterValues[f.hideWhenFieldSet] ?? '').trim()) {
      return;
    }
    const raw = filterValues[f.fieldname];
    if (f.fieldtype === 'Check') {
      if (Number(raw) === 1) {
        payload[f.fieldname] = 1;
      } else if (f.defaultValue === 1) {
        payload[f.fieldname] = 0;
      }
      return;
    }
    if (f.fieldtype === 'MultiSelectList') {
      if (Array.isArray(raw) && raw.length > 0) {
        payload[f.fieldname] = raw;
      }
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
