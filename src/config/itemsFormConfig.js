export const ITEMS_MODULE_DOCTYPES = new Set([
  'Item',
  'Price List',
  'Pricing Rule',
  'POS Profile',
  'POS Settings',
  'Territory',
  'Sales Person',
  'Selling Settings',
  'Company',
  'Branch',
  'Department',
  'Designation',
  'Holiday List',
  'Role',
  'User Permission',
  'Authorization Rule',
  'Letter Head',
  'Print Settings',
  'Email Account',
  'Email Template',
  'Email Digest',
  'Bulk Transaction Log',
  'Transaction Deletion Record',
  'Incoming Call Settings',
  'Voice Call Settings',
  'Call Log',
  'Telephony Call Type',
  'Communication Medium',
  'Code List',
  'Common Code',
  'System Settings',
  'Global Defaults',
  'Journal Entry',
]);

export const ITEMS_CHILD_TABLE_COLUMNS = {
  // Item
  item_defaults: [
    { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company', reqd: 1 },
    { fieldname: 'default_warehouse', label: 'Default Warehouse', fieldtype: 'Link', options: 'Warehouse' },
    { fieldname: 'default_price_list', label: 'Default Price List', fieldtype: 'Link', options: 'Price List' },
  ],
  uoms: [
    { fieldname: 'uom', label: 'UOM', fieldtype: 'Link', options: 'UOM', reqd: 1 },
    { fieldname: 'conversion_factor', label: 'Conversion Factor', fieldtype: 'Float' },
  ],
  taxes: [
    { fieldname: 'item_tax_template', label: 'Item Tax Template', fieldtype: 'Link', options: 'Item Tax Template', reqd: 1 },
    { fieldname: 'tax_category', label: 'Tax Category', fieldtype: 'Link', options: 'Tax Category' },
    { fieldname: 'valid_from', label: 'Valid From', fieldtype: 'Date' },
    { fieldname: 'minimum_net_rate', label: 'Minimum Net Rate', fieldtype: 'Float' },
    { fieldname: 'maximum_net_rate', label: 'Maximum Net Rate', fieldtype: 'Float' },
  ],
  barcodes: [
    { fieldname: 'barcode', label: 'Barcode', fieldtype: 'Data', reqd: 1 },
    { fieldname: 'barcode_type', label: 'Barcode Type', fieldtype: 'Select', options: '\nEAN\nUPC-A\nCODE-39\nCODE-128' },
    { fieldname: 'uom', label: 'UOM', fieldtype: 'Link', options: 'UOM' },
  ],
  reorder_levels: [
    { fieldname: 'warehouse_group', label: 'Request for', fieldtype: 'Link', options: 'Warehouse', reqd: 1 },
    { fieldname: 'warehouse', label: 'Check Availability in Warehouse', fieldtype: 'Link', options: 'Warehouse' },
    { fieldname: 'warehouse_reorder_level', label: 'Re-order Level', fieldtype: 'Float' },
    { fieldname: 'warehouse_reorder_qty', label: 'Re-order Qty', fieldtype: 'Float' },
    { fieldname: 'material_request_type', label: 'Material Request Type', fieldtype: 'Select', options: 'Purchase\nMaterial Transfer\nMaterial Issue\nManufacture' },
  ],
  supplier_items: [
    { fieldname: 'supplier', label: 'Supplier', fieldtype: 'Link', options: 'Supplier', reqd: 1 },
    { fieldname: 'supplier_part_no', label: 'Supplier Part Number', fieldtype: 'Data' },
  ],
  customer_items: [
    { fieldname: 'customer_name', label: 'Customer Name', fieldtype: 'Link', options: 'Customer' },
    { fieldname: 'customer_group', label: 'Customer Group', fieldtype: 'Link', options: 'Customer Group' },
    { fieldname: 'ref_code', label: 'Ref Code', fieldtype: 'Data', reqd: 1 },
  ],
  // Price List
  countries: [
    { fieldname: 'country', label: 'Country', fieldtype: 'Link', options: 'Country', reqd: 1 },
  ],
  // Pricing Rule
  items: [
    { fieldname: 'item_code', label: 'Item Code', fieldtype: 'Link', options: 'Item' },
    { fieldname: 'uom', label: 'UOM', fieldtype: 'Link', options: 'UOM' },
  ],
  // POS Profile
  payments: [
    { fieldname: 'default', label: 'Default', fieldtype: 'Check' },
    { fieldname: 'allow_in_returns', label: 'Allow In Returns', fieldtype: 'Check' },
    { fieldname: 'mode_of_payment', label: 'Mode of Payment', fieldtype: 'Link', options: 'Mode of Payment', reqd: 1 },
  ],
  applicable_for_users: [
    { fieldname: 'default', label: 'Default', fieldtype: 'Check' },
    { fieldname: 'user', label: 'User', fieldtype: 'Link', options: 'User', reqd: 1 },
  ],
  item_groups: [
    { fieldname: 'item_group', label: 'Item Group', fieldtype: 'Link', options: 'Item Group', reqd: 1 },
  ],
  customer_groups: [
    { fieldname: 'customer_group', label: 'Customer Group', fieldtype: 'Link', options: 'Customer Group', reqd: 1 },
  ],
  holidays: [
    { fieldname: 'holiday_date', label: 'Date', fieldtype: 'Date', reqd: 1 },
    { fieldname: 'description', label: 'Description', fieldtype: 'Text', reqd: 1 },
    { fieldname: 'is_half_day', label: 'Is Half Day', fieldtype: 'Check' },
  ],
  reply_to_addresses: [
    { fieldname: 'sender_name', label: 'Name', fieldtype: 'Data' },
    { fieldname: 'email', label: 'Email', fieldtype: 'Data', reqd: 1 },
  ],
  log_data: [
    { fieldname: 'transaction_name', label: 'Transaction Name', fieldtype: 'Data' },
    { fieldname: 'transaction_type', label: 'Transaction Type', fieldtype: 'Data' },
    { fieldname: 'transaction_status', label: 'Transaction Status', fieldtype: 'Data' },
    { fieldname: 'retried', label: 'Retried', fieldtype: 'Int' },
    { fieldname: 'error_description', label: 'Error Description', fieldtype: 'Text' },
  ],
  doctypes: [
    { fieldname: 'doctype_name', label: 'DocType', fieldtype: 'Link', options: 'DocType' },
    { fieldname: 'no_of_docs', label: 'No of Docs', fieldtype: 'Int' },
    { fieldname: 'done', label: 'Done', fieldtype: 'Check' },
  ],
  call_handling_schedule: [
    {
      fieldname: 'day_of_week',
      label: 'Day Of Week',
      fieldtype: 'Select',
      options: 'Monday\nTuesday\nWednesday\nThursday\nFriday\nSaturday\nSunday',
      reqd: 1,
    },
    { fieldname: 'from_time', label: 'From Time', fieldtype: 'Time', reqd: 1 },
    { fieldname: 'to_time', label: 'To Time', fieldtype: 'Time', reqd: 1 },
    { fieldname: 'agent_group', label: 'Agent Group', fieldtype: 'Link', options: 'Employee Group', reqd: 1 },
  ],
  links: [
    { fieldname: 'link_doctype', label: 'Link DocType', fieldtype: 'Link', options: 'DocType', reqd: 1 },
    { fieldname: 'link_name', label: 'Link Name', fieldtype: 'Dynamic Link', options: 'link_doctype', reqd: 1 },
  ],
  timeslots: [
    {
      fieldname: 'day_of_week',
      label: 'Day of Week',
      fieldtype: 'Select',
      options: 'Monday\nTuesday\nWednesday\nThursday\nFriday\nSaturday\nSunday',
      reqd: 1,
    },
    { fieldname: 'from_time', label: 'From Time', fieldtype: 'Time', reqd: 1 },
    { fieldname: 'to_time', label: 'To Time', fieldtype: 'Time', reqd: 1 },
    { fieldname: 'employee_group', label: 'Employee Group', fieldtype: 'Link', options: 'Employee Group', reqd: 1 },
  ],
  applies_to: [
    { fieldname: 'link_doctype', label: 'Link Document Type', fieldtype: 'Link', options: 'DocType', reqd: 1 },
    { fieldname: 'link_name', label: 'Link Name', fieldtype: 'Dynamic Link', options: 'link_doctype', reqd: 1 },
    { fieldname: 'link_title', label: 'Link Title', fieldtype: 'Data', read_only: 1 },
  ],
};

export function getItemsModuleDefaults(doctype, todayIso) {
  if (doctype === 'Item') {
    return {
      stock_uom: 'Nos',
      is_stock_item: 1,
      is_sales_item: 1,
      is_purchase_item: 1,
      end_of_life: '2099-12-31',
      default_material_request_type: 'Purchase',
      min_order_qty: 0,
      country_of_origin: 'India',
      grant_commission: 1,
      include_item_in_manufacturing: 1,
    };
  }
  if (doctype === 'Price List') {
    return {
      enabled: 1,
      currency: 'INR',
    };
  }
  if (doctype === 'Pricing Rule') {
    return {
      naming_series: 'PRLE-.####',
      apply_on: 'Item Code',
      price_or_product_discount: 'Price',
      valid_from: todayIso || '',
      currency: 'INR',
      margin_type: 'Percentage',
      margin_rate_or_amount: 0,
      rate_or_discount: 'Discount Percentage',
      min_amt: 0,
      max_amt: 0,
    };
  }
  if (doctype === 'POS Profile') {
    return {
      country: 'India',
      currency: 'INR',
      selling_price_list: 'Standard Selling',
      write_off_limit: 1,
      apply_discount_on: 'Grand Total',
      action_on_new_invoice: 'Always Ask',
      letter_head: 'Company Letterhead',
      payments: [{ doctype: 'POS Payment Method', default: 0, allow_in_returns: 0, mode_of_payment: '' }],
    };
  }
  if (doctype === 'POS Settings') {
    return {
      invoice_type: 'Sales Invoice',
    };
  }
  if (doctype === 'Sales Person') {
    return {
      enabled: 1,
    };
  }
  if (doctype === 'Company') {
    return {
      country: 'India',
      default_letter_head: 'Default Letter Head',
      reconciliation_takes_effect_on: 'Oldest Of Invoice Or Advance',
      auto_err_frequency: 'Daily',
    };
  }
  if (doctype === 'Holiday List') {
    return {
      total_holidays: 0,
      holidays: [],
    };
  }
  if (doctype === 'Role') {
    return {
      disabled: 0,
      is_custom: 0,
      desk_access: 1,
      two_factor_auth: 0,
    };
  }
  if (doctype === 'User Permission') {
    return {
      is_default: 0,
      apply_to_all_document_types: 1,
      hide_descendants: 0,
    };
  }
  if (doctype === 'Letter Head') {
    return {
      source: 'Image',
      footer_source: 'HTML',
      align: 'Left',
      footer_align: 'Left',
      disabled: 0,
      is_default: 0,
      image_height: 0,
      image_width: 0,
      footer_image_height: 0,
      footer_image_width: 0,
    };
  }
  if (doctype === 'Print Settings') {
    return {
      send_print_as_pdf: 1,
      repeat_header_footer: 1,
      print_the_pdf: 0,
      pdf_generator: 'chrome',
      pdf_page_size: 'A4',
      max_bulk_print_documents: 100,
      max_concurrent_bulk_exports_per_user: 5,
      with_letterhead: 1,
      compact_item_print: 0,
      print_uom_after_quantity: 0,
      allow_print_for_draft: 1,
      add_draft_heading: 1,
      allow_page_break_inside_tables: 0,
      allow_print_for_cancelled: 0,
      print_taxes_with_zero_amount: 0,
      enable_raw_printing: 0,
      print_style: 'Redesign',
      font: 'Default',
      font_size: 0,
    };
  }
  if (doctype === 'Email Account') {
    return {
      auth_method: 'Basic',
      enable_incoming: 0,
      enable_outgoing: 0,
      use_different_email_id: 0,
      awaiting_password: 0,
      ascii_encode_password: 0,
      email_sync_option: 'UNSEEN',
      initial_sync_count: '100',
      send_unsubscribe_link: 1,
    };
  }
  if (doctype === 'Email Template') {
    return {
      use_html: 0,
    };
  }
  if (doctype === 'Email Digest') {
    return {
      enabled: 0,
      frequency: 'Daily',
    };
  }
  if (doctype === 'Incoming Call Settings') {
    return {
      call_routing: 'Sequential',
      call_handling_schedule: [
        {
          doctype: 'Incoming Call Handling Schedule',
          day_of_week: 'Monday',
          from_time: '09:00:00',
          to_time: '17:00:00',
          agent_group: '',
        },
      ],
    };
  }
  if (doctype === 'Voice Call Settings') {
    return {
      call_receiving_device: 'Computer',
    };
  }
  if (doctype === 'Communication Medium') {
    return {
      communication_medium_type: 'Voice',
      disabled: 0,
      timeslots: [],
    };
  }
  if (doctype === 'System Settings') {
    return {
      country: 'India',
      time_zone: 'Asia/Kolkata',
      language: 'English',
      currency: 'INR',
      enable_onboarding: 1,
      disable_document_sharing: 0,
      date_format: 'dd-mm-yyyy',
      time_format: 'HH:mm:ss',
      number_format: '#,##,###.##',
      use_number_format_from_currency: 0,
      first_day_of_the_week: 'Sunday',
      float_precision: '3',
      rounding_method: "Banker's Rounding",
      show_absolute_datetime_in_timeline: 0,
      apply_strict_user_permissions: 0,
      show_external_link_warning: 'Never',
      session_expiry: '170:00',
      document_share_key_expiry: 30,
      allow_only_one_session_per_user: 0,
      disable_user_pass_login: 0,
      max_signups_allowed_per_hour: 300,
      allow_login_using_mobile_number: 1,
      allow_login_using_user_name: 1,
      login_with_email_link: 1,
      login_with_email_link_expiry: 10,
      rate_limit_for_email_link_login: 0,
      allow_consecutive_login_attempts: 10,
      allow_login_after_fail: 60,
      enable_two_factor_auth: 0,
      logout_on_password_reset: 1,
      force_user_to_reset_password: 0,
      reset_password_link_expiry_duration: '20m',
      password_reset_limit: 3,
      enable_password_policy: 1,
      minimum_password_score: '2',
      email_retry_limit: 3,
      attach_view_link: 1,
      store_attached_pdf_document: 1,
      max_file_size: 0,
      max_zip_extract_size: 0,
      strip_exif_metadata_from_uploaded_images: 1,
      delete_background_exported_reports_after: 48,
      default_app: 'erpnext',
      dashboards: 'Insights',
      hide_empty_read_only_fields: 1,
      number_of_backups: 3,
      max_auto_email_report_per_user: 20,
      max_report_rows: 100000,
      submission_queue_timeout: 600,
      run_jobs_only_daily_if_inactive_for: 4,
      enable_telemetry: 1,
      link_field_results_limit: 10,
      enable_mcp: 1,
    };
  }
  if (doctype === 'Global Defaults') {
    return {
      country: 'India',
      default_currency: 'INR',
      hide_currency_symbol: 'No',
      disable_rounded_total: 0,
      disable_in_words: 0,
      use_posting_datetime_for_naming_documents: 0,
      enable_item_search_index: 0,
    };
  }
  if (doctype === 'Journal Entry') {
    return {
      naming_series: 'ACC-JV-.YYYY.-',
      voucher_type: 'Journal Entry',
      posting_date: todayIso || '',
      multi_currency: 0,
      total_debit: 0,
      total_credit: 0,
      letter_head: 'Company Letterhead',
      is_opening: 'No',
      custom_remark: 0,
      accounts: [
        {
          doctype: 'Journal Entry Account',
          account: '',
          party_type: '',
          party: '',
          debit_in_account_currency: 0,
          credit_in_account_currency: 0,
          debit: 0,
          credit: 0,
        },
      ],
    };
  }
  return {};
}

function resolveField(metaMap, spec, metaFields = []) {
  const fromMeta =
    metaMap.get(spec.fieldname) ||
    (spec.label
      ? metaFields.find(
          (f) =>
            String(f.label || '').trim().toLowerCase() === String(spec.label).trim().toLowerCase()
        )
      : null);
  if (fromMeta) {
    return {
      ...fromMeta,
      ...spec,
      fieldname: spec.preserveFieldname ? spec.fieldname : fromMeta.fieldname,
      options: fromMeta.options || spec.options,
      label: spec.label || fromMeta.label || spec.fieldname,
    };
  }
  return spec;
}

function buildSection(metaMap, cfg, metaFields = []) {
  const topFullFields = (cfg.top || []).map((s) => resolveField(metaMap, s, metaFields));
  const leftFields = (cfg.left || []).map((s) => resolveField(metaMap, s, metaFields));
  const midFields = (cfg.mid || []).map((s) => resolveField(metaMap, s, metaFields));
  const rightFields = (cfg.right || []).map((s) => resolveField(metaMap, s, metaFields));
  const fullWidthFields = (cfg.full || []).map((s) => resolveField(metaMap, s, metaFields));
  return {
    label: cfg.label || '',
    subtitleKey: cfg.subtitleKey || '',
    learnMoreUrl: cfg.learnMoreUrl || '',
    bannerKey: cfg.bannerKey || '',
    collapsible: Boolean(cfg.collapsible),
    twoColLayout: Boolean(cfg.twoColLayout),
    showSectionWhenValues: cfg.showSectionWhenValues || null,
    showSectionWhenCheckedField: cfg.showSectionWhenCheckedField || '',
    isLetterHeadScriptsHelp: Boolean(cfg.isLetterHeadScriptsHelp),
    isEmailTemplateHelp: Boolean(cfg.isEmailTemplateHelp),
    isFrappectlHelp: Boolean(cfg.isFrappectlHelp),
    isPrintStylePreview: Boolean(cfg.isPrintStylePreview),
    roleInfoKey: cfg.roleInfoKey || '',
    isDividedColumns: true,
    leftTitle: cfg.leftTitle || '',
    midTitle: cfg.midTitle || '',
    rightTitle: cfg.rightTitle || '',
    topFullFields,
    leftFields,
    midFields,
    rightFields,
    fullWidthFields,
    fields: [...topFullFields, ...leftFields, ...midFields, ...rightFields, ...fullWidthFields],
  };
}

export function buildItemsModuleTabs(doctype, meta, metaDerivedTabs = [], isNew = false) {
  const metaFields = meta?.fields || [];
  const metaMap = new Map(metaFields.map((f) => [f.fieldname, f]));

  if (doctype === 'Item') {
    const purchaseTdsName = metaMap.has('purchase_tax_withholding_category')
      ? 'purchase_tax_withholding_category'
      : 'tax_withholding_category';
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'item_code', label: 'Item Code', fieldtype: 'Data', reqd: 1 },
              { fieldname: 'item_name', label: 'Item Name', fieldtype: 'Data' },
              { fieldname: 'item_group', label: 'Item Group', fieldtype: 'Link', options: 'Item Group', reqd: 1 },
              { fieldname: 'stock_uom', label: 'Default Unit of Measure', fieldtype: 'Link', options: 'UOM', reqd: 1 },
            ],
            right: [
              { fieldname: 'is_stock_item', label: 'Maintain Stock', fieldtype: 'Check', helperKey: 'itemsModule.maintainStockHelp' },
              { fieldname: 'is_fixed_asset', label: 'Is Fixed Asset', fieldtype: 'Check', helperKey: 'itemsModule.isFixedAssetHelp' },
            ],
          }),
          buildSection(metaMap, {
            label: 'Item Attributes',
            left: [
              { fieldname: 'is_sales_item', label: 'Allow Sales', fieldtype: 'Check', infoTipKey: 'itemsModule.allowSalesTip' },
              { fieldname: 'allow_alternative_item', label: 'Allow Alternative Item', fieldtype: 'Check', infoTipKey: 'itemsModule.allowAlternativeTip' },
              { fieldname: 'has_variants', label: 'Has Variants', fieldtype: 'Check', infoTipKey: 'itemsModule.hasVariantsTip' },
            ],
            right: [
              { fieldname: 'is_purchase_item', label: 'Allow Purchase', fieldtype: 'Check', infoTipKey: 'itemsModule.allowPurchaseTip' },
              { fieldname: 'is_customer_provided_item', label: 'Is Customer Provided Item', fieldtype: 'Check', infoTipKey: 'itemsModule.customerProvidedTip' },
            ],
          }),
          buildSection(metaMap, {
            left: [
              { fieldname: 'standard_rate', label: 'Standard Selling Rate', fieldtype: 'Currency', helperKey: 'itemsModule.standardRateHelp' },
            ],
          }),
          buildSection(metaMap, {
            label: 'Company Restrictions',
            left: [
              { fieldname: 'restrict_to_companies', label: 'Restrict to Companies', fieldtype: 'Check', helperKey: 'itemsModule.restrictCompaniesHelp' },
            ],
          }),
          buildSection(metaMap, {
            label: 'Description',
            collapsible: true,
            left: [
              { fieldname: 'brand', label: 'Brand', fieldtype: 'Link', options: 'Brand' },
            ],
            full: [
              { fieldname: 'description', label: 'Description', fieldtype: 'Text Editor' },
            ],
          }),
        ],
      },
      {
        label: 'Accounting',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            full: [
              { fieldname: 'item_defaults', label: 'Item Defaults', fieldtype: 'Table', options: 'Item Default', isGridTable: true },
            ],
          }),
          buildSection(metaMap, {
            label: 'Deferred Accounting',
            left: [
              { fieldname: 'enable_deferred_expense', label: 'Enable Deferred Expense', fieldtype: 'Check', helperKey: 'itemsModule.deferredExpenseHelp' },
            ],
            right: [
              { fieldname: 'enable_deferred_revenue', label: 'Enable Deferred Revenue', fieldtype: 'Check', helperKey: 'itemsModule.deferredRevenueHelp' },
            ],
          }),
        ],
      },
      {
        label: 'UOM',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'UOM Conversion Details',
            subtitleKey: 'itemsModule.uomConversionHelp',
            learnMoreUrl: 'https://docs.erpnext.com/docs/user/manual/en/stock/uom',
            full: [
              { fieldname: 'uoms', label: '', fieldtype: 'Table', options: 'UOM Conversion Detail', isGridTable: true },
            ],
          }),
        ],
      },
      {
        label: 'Tax',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'Taxes',
            subtitleKey: 'itemsModule.taxesSubtitle',
            full: [
              { fieldname: 'taxes', label: '', fieldtype: 'Table', options: 'Item Tax', isGridTable: true },
            ],
            left: [
              { fieldname: purchaseTdsName, label: 'Purchase Tax Withholding Category', fieldtype: 'Link', options: 'Tax Withholding Category' },
            ],
            right: [
              { fieldname: 'sales_tax_withholding_category', label: 'Sales Tax Withholding Category', fieldtype: 'Link', options: 'Tax Withholding Category' },
            ],
          }),
        ],
      },
      {
        label: 'Inventory',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'Inventory Valuation',
            left: [
              { fieldname: 'valuation_method', label: 'Valuation Method', fieldtype: 'Select', options: '\nFIFO\nMoving Average\nLIFO', infoTipKey: 'itemsModule.valuationMethodTip', helperKey: 'itemsModule.valuationMethodHelp' },
            ],
            right: [
              { fieldname: 'valuation_rate', label: 'Valuation Rate', fieldtype: 'Currency' },
            ],
          }),
          buildSection(metaMap, {
            label: 'Inventory Settings',
            left: [
              { fieldname: 'end_of_life', label: 'End of Life', fieldtype: 'Date', infoTipKey: 'itemsModule.endOfLifeTip' },
              { fieldname: 'default_material_request_type', label: 'Default Material Request Type', fieldtype: 'Select', options: 'Purchase\nMaterial Transfer\nMaterial Issue\nManufacture\nCustomer Provided' },
            ],
            right: [
              { fieldname: 'warranty_period', label: 'Warranty Period (in days)', fieldtype: 'Data' },
              { fieldname: 'weight_per_unit', label: 'Weight Per Unit', fieldtype: 'Float' },
              { fieldname: 'weight_uom', label: 'Weight UOM', fieldtype: 'Link', options: 'UOM' },
              { fieldname: 'allow_negative_stock', label: 'Allow Negative Stock', fieldtype: 'Check', helperKey: 'itemsModule.allowNegativeStockHelp' },
            ],
          }),
          buildSection(metaMap, {
            label: 'Barcodes',
            full: [
              { fieldname: 'barcodes', label: 'Barcodes', fieldtype: 'Table', options: 'Item Barcode', isGridTable: true },
            ],
          }),
          buildSection(metaMap, {
            label: 'Auto re-order',
            collapsible: true,
            subtitleKey: 'itemsModule.autoReorderSubtitle',
            full: [
              { fieldname: 'reorder_levels', label: '', fieldtype: 'Table', options: 'Item Reorder', isGridTable: true },
            ],
          }),
          buildSection(metaMap, {
            label: 'Serial Nos / Batches',
            collapsible: true,
            bannerKey: 'itemsModule.serialBatchBanner',
            left: [
              { fieldname: 'has_batch_no', label: 'Has Batch No', fieldtype: 'Check', infoTipKey: 'itemsModule.hasBatchTip' },
            ],
            right: [
              { fieldname: 'has_serial_no', label: 'Has Serial No', fieldtype: 'Check', infoTipKey: 'itemsModule.hasSerialTip' },
            ],
          }),
        ],
      },
      {
        label: 'Purchasing',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'purchase_uom', label: 'Default Purchase Unit of Measure', fieldtype: 'Link', options: 'UOM' },
              { fieldname: 'min_order_qty', label: 'Minimum Order Qty', fieldtype: 'Float', helperKey: 'itemsModule.minOrderQtyHelp' },
              { fieldname: 'safety_stock', label: 'Safety Stock', fieldtype: 'Float', helperKey: 'itemsModule.safetyStockHelp' },
            ],
            right: [
              { fieldname: 'lead_time_days', label: 'Lead Time in days', fieldtype: 'Int', helperKey: 'itemsModule.leadTimeHelp' },
            ],
          }),
          buildSection(metaMap, {
            label: 'Supplier Details',
            left: [
              { fieldname: 'delivered_by_supplier', label: 'Delivered by Supplier (Drop Ship)', fieldtype: 'Check', helperKey: 'itemsModule.dropShipHelp' },
            ],
            full: [
              { fieldname: 'supplier_items', label: 'Item Supplier', fieldtype: 'Table', options: 'Item Supplier', isGridTable: true },
            ],
          }),
          buildSection(metaMap, {
            label: 'Foreign Trade Details',
            collapsible: true,
            left: [
              { fieldname: 'country_of_origin', label: 'Country of Origin', fieldtype: 'Link', options: 'Country' },
            ],
            right: [
              { fieldname: 'customs_tariff_number', label: 'Customs Tariff Number', fieldtype: 'Link', options: 'Customs Tariff Number' },
            ],
          }),
        ],
      },
      {
        label: 'Sales',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'sales_uom', label: 'Default Sales Unit of Measure', fieldtype: 'Link', options: 'UOM' },
              { fieldname: 'grant_commission', label: 'Grant Commission', fieldtype: 'Check', infoTipKey: 'itemsModule.grantCommissionTip' },
            ],
            right: [
              { fieldname: 'max_discount', label: 'Max Discount (%)', fieldtype: 'Float', helperKey: 'itemsModule.maxDiscountHelp' },
            ],
          }),
          buildSection(metaMap, {
            label: 'Customer Details',
            full: [
              { fieldname: 'customer_items', label: 'Customer Items', fieldtype: 'Table', options: 'Item Customer Detail', isGridTable: true },
            ],
          }),
        ],
      },
      {
        label: 'Manufacturing',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'include_item_in_manufacturing', label: 'Include Item In Manufacturing', fieldtype: 'Check', helperKey: 'itemsModule.includeManufacturingHelp' },
              { fieldname: 'is_subcontracted_item', label: 'Is Subcontracted Item', fieldtype: 'Check', helperKey: 'itemsModule.subcontractedHelp' },
            ],
          }),
        ],
      },
      {
        label: 'Quality',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'inspection_required_before_purchase', label: 'Inspection Required before Purchase', fieldtype: 'Check', infoTipKey: 'itemsModule.inspectionPurchaseTip' },
              { fieldname: 'inspection_required_before_delivery', label: 'Inspection Required before Delivery', fieldtype: 'Check', infoTipKey: 'itemsModule.inspectionDeliveryTip' },
            ],
            right: [
              { fieldname: 'quality_inspection_template', label: 'Quality Inspection Template', fieldtype: 'Link', options: 'Quality Inspection Template' },
            ],
          }),
        ],
      },
    ];
  }

  if (doctype === 'Price List') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [{ fieldname: 'enabled', label: 'Enabled', fieldtype: 'Check' }],
          }),
          buildSection(metaMap, {
            left: [
              { fieldname: 'price_list_name', label: 'Price List Name', fieldtype: 'Data', reqd: 1 },
              { fieldname: 'currency', label: 'Currency', fieldtype: 'Link', options: 'Currency', reqd: 1 },
              { fieldname: 'buying', label: 'Buying', fieldtype: 'Check' },
              { fieldname: 'selling', label: 'Selling', fieldtype: 'Check' },
              { fieldname: 'price_not_uom_dependent', label: 'Price Not UOM Dependent', fieldtype: 'Check' },
            ],
            right: [
              { fieldname: 'countries', label: 'Applicable for Countries', fieldtype: 'Table', options: 'Price List Country', isGridTable: true },
            ],
          }),
        ],
      },
    ];
  }

  if (doctype === 'Pricing Rule') {
    const detailsTab = {
      label: 'Details',
      isDividedCard: true,
      sections: [
        buildSection(metaMap, {
          left: [
            { fieldname: 'naming_series', label: 'Naming Series', fieldtype: 'Select', options: 'PRLE-.####' },
            { fieldname: 'title', label: 'Title', fieldtype: 'Data', reqd: 1 },
            { fieldname: 'disable', label: 'Disable', fieldtype: 'Check' },
            { fieldname: 'apply_on', label: 'Apply On', fieldtype: 'Select', options: 'Item Code\nItem Group\nBrand\nTransaction', reqd: 1 },
            { fieldname: 'price_or_product_discount', label: 'Price or Product Discount', fieldtype: 'Select', options: 'Price\nProduct', reqd: 1 },
            { fieldname: 'warehouse', label: 'Warehouse', fieldtype: 'Link', options: 'Warehouse' },
          ],
          right: [
            { fieldname: 'items', label: 'Apply Rule On Item Code', fieldtype: 'Table', options: 'Pricing Rule Item Code', isGridTable: true },
            { fieldname: 'mixed_conditions', label: 'Mixed Conditions', fieldtype: 'Check', helperKey: 'itemsModule.mixedConditionsHelp' },
            { fieldname: 'is_cumulative', label: 'Is Cumulative', fieldtype: 'Check' },
            { fieldname: 'coupon_code_based', label: 'Coupon Code Based', fieldtype: 'Check' },
          ],
        }),
        buildSection(metaMap, {
          label: 'Discount on Other Item',
          collapsible: true,
          left: [
            { fieldname: 'apply_rule_on_other', label: 'Apply Rule On Other', fieldtype: 'Select', options: '\nItem Code\nItem Group\nBrand' },
          ],
        }),
        buildSection(metaMap, {
          label: 'Party Information',
          left: [
            { fieldname: 'selling', label: 'Selling', fieldtype: 'Check' },
            { fieldname: 'buying', label: 'Buying', fieldtype: 'Check' },
          ],
        }),
        buildSection(metaMap, {
          label: 'Quantity and Amount',
          left: [
            { fieldname: 'min_qty', label: 'Min Qty (As Per Stock UOM)', fieldtype: 'Float' },
            { fieldname: 'max_qty', label: 'Max Qty (As Per Stock UOM)', fieldtype: 'Float' },
          ],
          right: [
            { fieldname: 'min_amt', label: 'Min Amt', fieldtype: 'Currency' },
            { fieldname: 'max_amt', label: 'Max Amt', fieldtype: 'Currency' },
          ],
        }),
        buildSection(metaMap, {
          label: 'Period Settings',
          left: [
            { fieldname: 'valid_from', label: 'Valid From', fieldtype: 'Date' },
            { fieldname: 'valid_up_to', label: 'Valid Up To', fieldtype: 'Date' },
          ],
          right: [
            { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company' },
            { fieldname: 'currency', label: 'Currency', fieldtype: 'Link', options: 'Currency', reqd: 1 },
          ],
        }),
        buildSection(metaMap, {
          label: 'Margin',
          left: [
            { fieldname: 'margin_type', label: 'Margin Type', fieldtype: 'Select', options: 'Percentage\nAmount' },
          ],
          right: [
            { fieldname: 'margin_rate_or_amount', label: 'Margin Rate or Amount', fieldtype: 'Float' },
          ],
        }),
        buildSection(metaMap, {
          label: 'Price Discount Scheme',
          left: [
            { fieldname: 'rate_or_discount', label: 'Rate or Discount', fieldtype: 'Select', options: 'Rate\nDiscount Percentage\nDiscount Amount' },
          ],
          right: [
            { fieldname: 'discount_percentage', label: 'Discount Percentage', fieldtype: 'Percent' },
            { fieldname: 'for_price_list', label: 'For Price List', fieldtype: 'Link', options: 'Price List' },
          ],
        }),
      ],
    };

    const dynamicConditionTab = {
      label: 'Dynamic Condition',
      isDividedCard: true,
      sections: [
        buildSection(metaMap, {
          full: [
            {
              fieldname: 'condition',
              label: 'Condition',
              fieldtype: 'Code',
              isCodeEditor: true,
              helperKey: 'itemsModule.conditionPythonHelp',
            },
          ],
        }),
      ],
    };

    const advancedSettingsTab = {
      label: 'Advanced Settings',
      isDividedCard: true,
      sections: [
        buildSection(metaMap, {
          left: [
            {
              fieldname: 'apply_multiple_pricing_rules',
              label: 'Apply Multiple Pricing Rules',
              fieldtype: 'Check',
            },
          ],
          right: [
            {
              fieldname: 'threshold_for_suggestion',
              label: 'Threshold for Suggestion (In Percentage)',
              fieldtype: 'Percent',
              helperKey: 'itemsModule.thresholdSuggestionHelp',
            },
          ],
        }),
        buildSection(metaMap, {
          label: 'Validate Pricing Rule',
          left: [
            {
              fieldname: 'validate_applied_rule',
              label: 'Validate Applied Rule',
              fieldtype: 'Check',
              helperKey: 'itemsModule.validateAppliedRuleHelp',
            },
          ],
        }),
        buildSection(metaMap, {
          label: 'Priority',
          left: [
            {
              fieldname: 'has_priority',
              label: 'Has Priority',
              fieldtype: 'Check',
              helperKey: 'itemsModule.hasPriorityHelp',
            },
          ],
        }),
      ],
    };

    const helpArticleTab = {
      label: 'Help Article',
      isDividedCard: true,
      isPricingRuleHelpArticle: true,
      sections: [],
    };

    return [detailsTab, dynamicConditionTab, advancedSettingsTab, helpArticleTab];
  }

  if (doctype === 'POS Profile') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: isNew ? '__newname' : 'name', preserveFieldname: true, label: 'Name', fieldtype: 'Data', reqd: 1, read_only: !isNew ? 1 : 0 },
              { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company', reqd: 1 },
              { fieldname: 'customer', label: 'Customer', fieldtype: 'Link', options: 'Customer' },
              { fieldname: 'country', label: 'Country', fieldtype: 'Link', options: 'Country' },
              { fieldname: 'disabled', label: 'Disabled', fieldtype: 'Check' },
            ],
            right: [
              { fieldname: 'warehouse', label: 'Warehouse', fieldtype: 'Link', options: 'Warehouse', reqd: 1 },
              { fieldname: 'company_address', label: 'Company Address', fieldtype: 'Link', options: 'Address' },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Accounting',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'Payment Methods',
            full: [
              { fieldname: 'payments', label: 'Payment Methods', fieldtype: 'Table', options: 'Sales Invoice Payment', isGridTable: true },
              { fieldname: 'set_grand_total_to_default_payment_method', label: 'Set Grand Total to Default Payment Method', fieldtype: 'Check' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Price List & Currency',
            left: [
              { fieldname: 'currency', label: 'Currency', fieldtype: 'Link', options: 'Currency', reqd: 1 },
            ],
            right: [
              { fieldname: 'selling_price_list', label: 'Price List', fieldtype: 'Link', options: 'Price List' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Write Off',
            left: [
              { fieldname: 'write_off_account', label: 'Write Off Account', fieldtype: 'Link', options: 'Account', reqd: 1 },
            ],
            mid: [
              { fieldname: 'write_off_cost_center', label: 'Write Off Cost Center', fieldtype: 'Link', options: 'Cost Center', reqd: 1 },
            ],
            right: [
              { fieldname: 'write_off_limit', label: 'Write Off Limit', fieldtype: 'Currency', reqd: 1, helperKey: 'posModule.writeOffLimitHelp' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Income and Expense',
            left: [
              { fieldname: 'income_account', label: 'Income Account', fieldtype: 'Link', options: 'Account' },
            ],
            right: [
              { fieldname: 'expense_account', label: 'Expense Account', fieldtype: 'Link', options: 'Account' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Taxes',
            left: [
              { fieldname: 'taxes_and_charges', label: 'Taxes and Charges', fieldtype: 'Link', options: 'Sales Taxes and Charges Template' },
            ],
            right: [
              { fieldname: 'tax_category', label: 'Tax Category', fieldtype: 'Link', options: 'Tax Category' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Miscellaneous',
            left: [
              { fieldname: 'account_for_change_amount', label: 'Account for Change Amount', fieldtype: 'Link', options: 'Account' },
              { fieldname: 'disable_rounded_total', label: 'Disable Rounded Total', fieldtype: 'Check', helperKey: 'posModule.disableRoundedHelp' },
            ],
            right: [
              { fieldname: 'apply_discount_on', label: 'Apply Discount On', fieldtype: 'Select', options: 'Grand Total\nNet Total' },
              { fieldname: 'allow_partial_payment', label: 'Allow Partial Payment', fieldtype: 'Check', helperKey: 'posModule.allowPartialPaymentHelp' },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'POS Configurations',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'action_on_new_invoice', label: 'Action on New Invoice', fieldtype: 'Select', options: 'Always Ask\nSave Changes to the Current Invoice\nStart a New Invoice' },
              { fieldname: 'validate_stock_on_save', label: 'Validate Stock on Save', fieldtype: 'Check' },
            ],
            right: [
              { fieldname: 'ignore_pricing_rule', label: 'Ignore Pricing Rule', fieldtype: 'Check' },
              { fieldname: 'print_receipt_on_order_complete', label: 'Print Receipt on Order Complete', fieldtype: 'Check' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'POS Item Selector',
            left: [{ fieldname: 'hide_images', label: 'Hide Images', fieldtype: 'Check' }],
            mid: [{ fieldname: 'hide_unavailable_items', label: 'Hide Unavailable Items', fieldtype: 'Check' }],
            right: [{ fieldname: 'auto_add_item_to_cart', label: 'Automatically Add Filtered Item To Cart', fieldtype: 'Check' }],
          }, metaFields),
          buildSection(metaMap, {
            label: 'POS Item Details',
            left: [{ fieldname: 'allow_rate_change', label: 'Allow User to Edit Rate', fieldtype: 'Check' }],
            right: [{ fieldname: 'allow_discount_change', label: 'Allow User to Edit Discount', fieldtype: 'Check' }],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Applicable for Users',
            full: [
              { fieldname: 'applicable_for_users', label: 'Applicable for Users', fieldtype: 'Table', options: 'POS Profile User', isGridTable: true },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Filters',
            left: [
              { fieldname: 'item_groups', label: 'Item Groups', fieldtype: 'Table', options: 'POS Item Group', isGridTable: true, subtitleKey: 'posModule.itemGroupsHelp' },
            ],
            right: [
              { fieldname: 'customer_groups', label: 'Customer Groups', fieldtype: 'Table', options: 'POS Customer Group', isGridTable: true, subtitleKey: 'posModule.customerGroupsHelp' },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'More Info',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'Print Settings',
            collapsible: true,
            left: [
              { fieldname: 'print_format', label: 'Print Format', fieldtype: 'Link', options: 'Print Format' },
              { fieldname: 'letter_head', label: 'Letter Head', fieldtype: 'Link', options: 'Letter Head' },
            ],
            right: [
              { fieldname: 'tc_name', label: 'Terms and Conditions', fieldtype: 'Link', options: 'Terms and Conditions' },
              { fieldname: 'select_print_heading', label: 'Print Heading', fieldtype: 'Link', options: 'Print Heading' },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'POS Settings') {
    const posAdditionalCols = [
      { fieldname: 'fieldname', label: 'Fieldname', fieldtype: 'Data' },
      { fieldname: 'label', label: 'Label', fieldtype: 'Data' },
      { fieldname: 'fieldtype', label: 'Fieldtype', fieldtype: 'Data' },
      { fieldname: 'options', label: 'Options', fieldtype: 'Data' },
    ];
    const posSearchCols = [
      { fieldname: 'field', label: 'Field', fieldtype: 'Select', reqd: 1 },
      { fieldname: 'fieldname', label: 'Fieldname', fieldtype: 'Data' },
    ];
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              {
                fieldname: 'invoice_type',
                label: 'Invoice Type Created via POS Screen',
                fieldtype: 'Select',
                options: 'POS Invoice\nSales Invoice',
                helperKey: 'posModule.invoiceTypeHelp',
              },
            ],
            right: [
              {
                fieldname: 'create_ledger_entries_for_change_amount',
                label: 'Create Ledger Entries for Change Amount',
                fieldtype: 'Check',
                helperKey: 'posModule.changeLedgerHelp',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            full: [
              {
                fieldname: 'pos_additional_fields',
                label: 'POS Additional Fields',
                fieldtype: 'Table',
                options: 'POS Field',
                isGridTable: true,
                gridColumns: posAdditionalCols,
              },
              {
                fieldname: 'pos_search_fields',
                label: 'POS Search Fields',
                fieldtype: 'Table',
                options: 'POS Search Fields',
                isGridTable: true,
                gridColumns: posSearchCols,
              },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Territory') {
    const targetCols = [
      { fieldname: 'item_group', label: 'Item Group', fieldtype: 'Link', options: 'Item Group' },
      { fieldname: 'fiscal_year', label: 'Fiscal Year', fieldtype: 'Link', options: 'Fiscal Year', reqd: 1 },
      { fieldname: 'target_qty', label: 'Target Qty', fieldtype: 'Float' },
      { fieldname: 'target_amount', label: 'Target Amount', fieldtype: 'Currency' },
      { fieldname: 'distribution_id', label: 'Target Distribution', fieldtype: 'Link', options: 'Monthly Distribution', reqd: 1 },
    ];
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'territory_name', label: 'Territory Name', fieldtype: 'Data', reqd: 1 },
              { fieldname: 'parent_territory', label: 'Parent Territory', fieldtype: 'Link', options: 'Territory' },
              { fieldname: 'is_group', label: 'Is Group', fieldtype: 'Check', helperKey: 'setupModule.isGroupLeafHelp' },
            ],
            right: [
              { fieldname: 'territory_manager', label: 'Territory Manager', fieldtype: 'Link', options: 'Sales Person', helperKey: 'setupModule.forReferenceHelp' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Territory Targets',
            subtitleKey: 'setupModule.territoryTargetsHelp',
            full: [
              {
                fieldname: 'targets',
                label: 'Targets',
                fieldtype: 'Table',
                options: 'Target Detail',
                isGridTable: true,
                gridColumns: targetCols,
              },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Sales Person') {
    const targetCols = [
      { fieldname: 'item_group', label: 'Item Group', fieldtype: 'Link', options: 'Item Group' },
      { fieldname: 'fiscal_year', label: 'Fiscal Year', fieldtype: 'Link', options: 'Fiscal Year', reqd: 1 },
      { fieldname: 'target_qty', label: 'Target Qty', fieldtype: 'Float' },
      { fieldname: 'target_amount', label: 'Target Amount', fieldtype: 'Currency' },
      { fieldname: 'distribution_id', label: 'Target Distribution', fieldtype: 'Link', options: 'Monthly Distribution', reqd: 1 },
    ];
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'Name and Employee ID',
            left: [
              { fieldname: 'sales_person_name', label: 'Sales Person Name', fieldtype: 'Data', reqd: 1 },
              { fieldname: 'parent_sales_person', label: 'Parent Sales Person', fieldtype: 'Link', options: 'Sales Person', helperKey: 'setupModule.selectCompanyFirstHelp' },
              { fieldname: 'commission_rate', label: 'Commission Rate', fieldtype: 'Data' },
              { fieldname: 'is_group', label: 'Is Group', fieldtype: 'Check' },
              { fieldname: 'enabled', label: 'Enabled', fieldtype: 'Check' },
            ],
            right: [
              { fieldname: 'employee', label: 'Employee', fieldtype: 'Link', options: 'Employee' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Sales Person Targets',
            subtitleKey: 'setupModule.salesPersonTargetsHelp',
            full: [
              {
                fieldname: 'targets',
                label: 'Targets',
                fieldtype: 'Table',
                options: 'Target Detail',
                isGridTable: true,
                gridColumns: targetCols,
              },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Selling Settings') {
    return [
      {
        label: 'Customer Defaults',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              {
                fieldname: 'cust_master_name',
                label: 'Customer Naming By',
                fieldtype: 'Select',
                options: 'Customer Name\nNaming Series\nAuto Name',
              },
            ],
            right: [
              {
                fieldname: 'customer_group',
                label: 'Default Customer Group',
                fieldtype: 'Link',
                options: 'Customer Group',
                infoTipKey: 'setupModule.defaultCustomerGroupTip',
              },
              {
                fieldname: 'territory',
                label: 'Default Territory',
                fieldtype: 'Link',
                options: 'Territory',
                infoTipKey: 'setupModule.defaultTerritoryTip',
              },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Pricing',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'selling_price_list', label: 'Default Price List', fieldtype: 'Link', options: 'Price List' },
              { fieldname: 'fallback_to_default_price_list', label: 'Use prices from Default Price List as fallback', fieldtype: 'Check', helperKey: 'setupModule.fallbackPriceHelp' },
              { fieldname: 'editable_price_list_rate', label: 'Allow editing Price List rate in transactions', fieldtype: 'Check' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            left: [
              { fieldname: 'maintain_same_sales_rate', label: 'Maintain same rate throughout sales cycle', fieldtype: 'Check', helperKey: 'setupModule.maintainSameRateHelp' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            left: [
              { fieldname: 'validate_selling_price', label: 'Validate selling price for Item against purchase or valuation rate', fieldtype: 'Check', helperKey: 'setupModule.validateSellingPriceHelp' },
              { fieldname: 'editable_bundle_item_rates', label: "Calculate Product Bundle price based on child Item's rates", fieldtype: 'Check', infoTipKey: 'setupModule.bundlePriceTip' },
              { fieldname: 'allow_negative_rates_for_items', label: 'Allow negative rates for Items', fieldtype: 'Check', infoTipKey: 'setupModule.negativeRatesTip' },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Transaction',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'Transaction Settings',
            left: [
              { fieldname: 'so_required', label: 'Is Sales Order required to create Sales Invoice/Delivery Note?', fieldtype: 'Select', options: 'No\nYes' },
              { fieldname: 'dn_required', label: 'Is Delivery Note required to create Sales Invoice?', fieldtype: 'Select', options: 'No\nYes' },
              { fieldname: 'sales_update_frequency', label: 'How often should sales data be updated in Company/Project?', fieldtype: 'Select', options: 'Each Transaction\nDaily\nMonthly', reqd: 1, helperKey: 'setupModule.salesUpdateFreqHelp' },
            ],
            right: [
              { fieldname: 'allow_multiple_items', label: 'Allow same Item to be added multiple times in a transaction', fieldtype: 'Check' },
              { fieldname: 'allow_against_multiple_purchase_orders', label: "Allow multiple Sales Orders against a customer's Purchase Order", fieldtype: 'Check' },
              { fieldname: 'hide_tax_id', label: "Hide Customer's Tax ID from sales transactions", fieldtype: 'Check', infoTipKey: 'setupModule.hideTaxIdTip' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            left: [
              { fieldname: 'allow_sales_order_creation_for_expired_quotation', label: 'Allow Sales Order creation for expired Quotation', fieldtype: 'Check', helperKey: 'setupModule.expiredQuotationHelp' },
              { fieldname: 'dont_reserve_sales_order_qty_on_sales_return', label: "Don't reserve Sales Order qty on sales return", fieldtype: 'Check', helperKey: 'setupModule.dontReserveReturnHelp' },
              { fieldname: 'enable_cutoff_date_on_bulk_delivery_note_creation', label: 'Enable cut-off date on creating bulk Delivery Notes', fieldtype: 'Check', helperKey: 'setupModule.cutoffBulkDnHelp' },
              { fieldname: 'set_zero_rate_for_expired_batch', label: 'Set incoming rate as zero for expired Batch', fieldtype: 'Check', helperKey: 'setupModule.zeroExpiredBatchHelp' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Zero-Quantity Line Items',
            subtitleKey: 'setupModule.zeroQtyHelp',
            left: [
              { fieldname: 'allow_zero_qty_in_quotation', label: 'Allow Quotation with zero quantity', fieldtype: 'Check' },
            ],
            right: [
              { fieldname: 'allow_zero_qty_in_sales_order', label: 'Allow Sales Order with zero quantity', fieldtype: 'Check' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Blanket Orders',
            left: [
              { fieldname: 'blanket_order_allowance', label: 'Blanket Order Allowance (%)', fieldtype: 'Float', helperKey: 'setupModule.blanketAllowanceHelp' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Proforma Invoice',
            left: [
              { fieldname: 'enable_proforma_invoice', label: 'Enable Proforma Invoice', fieldtype: 'Check', helperKey: 'setupModule.proformaInvoiceHelp' },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Advanced Features',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'enable_tracking_sales_commissions', label: 'Enable tracking sales commissions', fieldtype: 'Check', helperKey: 'setupModule.trackingCommissionsHelp' },
              { fieldname: 'enable_discount_accounting', label: 'Enable discount accounting for selling', fieldtype: 'Check', helperKey: 'setupModule.discountAccountingHelp' },
              { fieldname: 'enable_utm', label: 'Enable UTM', fieldtype: 'Check', infoTipKey: 'setupModule.utmTip', helperKey: 'setupModule.utmHelp' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Experimental',
            left: [
              { fieldname: 'use_legacy_js_reactivity', label: 'Use Legacy (Client side) Reactivity', fieldtype: 'Check' },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Subcontracting Inward',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'allow_delivery_of_overproduced_qty', label: 'Allow delivery of overproduced quantity', fieldtype: 'Check', helperKey: 'setupModule.overproducedQtyHelp' },
            ],
            right: [
              { fieldname: 'deliver_secondary_items', label: 'Deliver secondary Items', fieldtype: 'Check', helperKey: 'setupModule.secondaryItemsHelp' },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Document Naming',
        isDividedCard: true,
        isDocumentNamingTab: true,
        sections: [],
      },
    ];
  }

  if (doctype === 'Company') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'company_name', label: 'Company', fieldtype: 'Data', reqd: 1 },
              { fieldname: 'abbr', label: 'Abbr', fieldtype: 'Data', reqd: 1 },
              { fieldname: 'default_currency', label: 'Default Currency', fieldtype: 'Link', options: 'Currency', reqd: 1 },
              { fieldname: 'country', label: 'Country', fieldtype: 'Link', options: 'Country', reqd: 1 },
              { fieldname: 'is_group', label: 'Is Group', fieldtype: 'Check' },
              { fieldname: 'default_holiday_list', label: 'Default Holiday List', fieldtype: 'Link', options: 'Holiday List' },
            ],
            right: [
              { fieldname: 'default_letter_head', label: 'Default Letter Head', fieldtype: 'Link', options: 'Letter Head' },
              { fieldname: 'tax_id', label: 'Tax ID', fieldtype: 'Data' },
              { fieldname: 'domain', label: 'Domain', fieldtype: 'Link', options: 'Domain' },
              { fieldname: 'date_of_establishment', label: 'Date of Establishment', fieldtype: 'Date' },
              { fieldname: 'parent_company', label: 'Parent Company', fieldtype: 'Link', options: 'Company' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            full: [
              {
                fieldname: 'registration_details',
                label: 'Registration Details',
                fieldtype: 'Code',
                isCodeEditor: true,
                helperKey: 'companyModule.registrationDetailsHelp',
              },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Accounts',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'Chart of Accounts',
            left: [
              {
                fieldname: 'create_chart_of_accounts_based_on',
                label: 'Create Chart Of Accounts Based On',
                fieldtype: 'Select',
                options: '\nStandard Template\nExisting Company',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Default Accounts',
            left: [],
            right: [
              { fieldname: 'payment_terms', label: 'Default Payment Terms Template', fieldtype: 'Link', options: 'Payment Terms Template' },
              { fieldname: 'default_finance_book', label: 'Default Finance Book', fieldtype: 'Link', options: 'Finance Book' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Advance Payments',
            left: [
              {
                fieldname: 'book_advance_payments_in_separate_party_account',
                label: 'Book Advance Payments in Separate Party Account',
                fieldtype: 'Check',
                helperKey: 'companyModule.bookAdvancePaymentsHelp',
              },
              {
                fieldname: 'reconciliation_takes_effect_on',
                label: 'Reconciliation Takes Effect On',
                fieldtype: 'Select',
                options: 'Oldest Of Invoice Or Advance\nReconciliation Date',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Exchange Rate Revaluation Settings',
            left: [
              {
                fieldname: 'auto_create_exchange_rate_revaluation',
                label: 'Auto Create Exchange Rate Revaluation',
                fieldtype: 'Check',
              },
              {
                fieldname: 'auto_err_frequency',
                label: 'Frequency',
                fieldtype: 'Select',
                options: 'Daily\nWeekly\nMonthly',
              },
              {
                fieldname: 'submit_err_jv',
                label: 'Submit ERR Journals?',
                fieldtype: 'Check',
                helperKey: 'companyModule.submitErrJvHelp',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Budget Detail',
            left: [
              {
                fieldname: 'exception_budget_approver_role',
                label: 'Exception Budget Approver Role',
                fieldtype: 'Link',
                options: 'Role',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Fixed Asset Defaults',
            left: [
              {
                fieldname: 'series_for_depreciation_entry',
                label: 'Series for Asset Depreciation Entry (Journal Entry)',
                fieldtype: 'Data',
              },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Accounts Closing',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              {
                fieldname: 'accounts_frozen_till_date',
                label: 'Accounts Frozen Till Date',
                fieldtype: 'Date',
                helperKey: 'companyModule.accountsFrozenTillDateHelp',
              },
            ],
            right: [
              {
                fieldname: 'role_allowed_for_frozen_entries',
                label: 'Roles Allowed to Set and Edit Frozen Account Entries',
                fieldtype: 'Link',
                options: 'Role',
              },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Buying and Selling',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'Buying & Selling Settings',
            left: [
              { fieldname: 'default_buying_terms', label: 'Default Buying Terms', fieldtype: 'Link', options: 'Terms and Conditions' },
              { fieldname: 'monthly_sales_target', label: 'Monthly Sales Target', fieldtype: 'Currency' },
            ],
            right: [
              { fieldname: 'default_selling_terms', label: 'Default Selling Terms', fieldtype: 'Link', options: 'Terms and Conditions' },
              { fieldname: 'default_sales_contact', label: 'Default Sales Contact', fieldtype: 'Link', options: 'Contact' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Purchase Expense',
            left: [
              { fieldname: 'default_purchase_expense_account', label: 'Purchase Expense Account', fieldtype: 'Link', options: 'Account' },
              {
                fieldname: 'service_expense_account',
                label: 'Service Expense Account',
                fieldtype: 'Link',
                options: 'Account',
                helperKey: 'companyModule.serviceExpenseAccountHelp',
              },
            ],
            right: [
              { fieldname: 'purchase_expense_contra_account', label: 'Purchase Expense Contra Account', fieldtype: 'Link', options: 'Account' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Stock Expense',
            left: [
              { fieldname: 'expenses_included_in_valuation', label: 'Expenses Added To Stock Account', fieldtype: 'Link', options: 'Account' },
            ],
            right: [
              { fieldname: 'expenses_added_to_stock_contra_account', label: 'Expenses Added To Stock Contra Account', fieldtype: 'Link', options: 'Account' },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Stock and Manufacturing',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'Manufacturing',
            left: [
              { fieldname: 'default_operating_cost_account', label: 'Default Operating Cost Account', fieldtype: 'Link', options: 'Account' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Warehouse Defaults',
            left: [
              { fieldname: 'default_warehouse', label: 'Default Warehouse', fieldtype: 'Link', options: 'Warehouse' },
              {
                fieldname: 'sample_retention_warehouse',
                label: 'Sample Retention Warehouse',
                fieldtype: 'Link',
                options: 'Warehouse',
                infoTipKey: 'companyModule.sampleRetentionWarehouseTip',
              },
              { fieldname: 'default_in_transit_warehouse', label: 'Default In-Transit Warehouse', fieldtype: 'Link', options: 'Warehouse' },
            ],
            right: [
              { fieldname: 'default_warehouse_for_sales_return', label: 'Default Warehouse for Sales Return', fieldtype: 'Link', options: 'Warehouse' },
              { fieldname: 'default_wip_warehouse', label: 'Default Work In Progress Warehouse', fieldtype: 'Link', options: 'Warehouse' },
              { fieldname: 'default_fg_warehouse', label: 'Default Finished Goods Warehouse', fieldtype: 'Link', options: 'Warehouse' },
              { fieldname: 'default_scrap_warehouse', label: 'Default Scrap Warehouse', fieldtype: 'Link', options: 'Warehouse' },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Branch') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            twoColLayout: true,
            left: [
              { fieldname: 'branch', label: 'Branch', fieldtype: 'Data', reqd: 1 },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Designation') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            twoColLayout: true,
            left: [
              { fieldname: 'designation_name', label: 'Designation', fieldtype: 'Data', reqd: 1 },
            ],
            full: [
              { fieldname: 'description', label: 'Description', fieldtype: 'Text' },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Department') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'department_name', label: 'Department', fieldtype: 'Data', reqd: 1 },
              { fieldname: 'parent_department', label: 'Parent Department', fieldtype: 'Link', options: 'Department' },
            ],
            right: [
              { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company', reqd: 1 },
              { fieldname: 'is_group', label: 'Is Group', fieldtype: 'Check' },
              { fieldname: 'disabled', label: 'Disabled', fieldtype: 'Check' },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Holiday List') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'holiday_list_name', label: 'Holiday List Name', fieldtype: 'Data', reqd: 1 },
              { fieldname: 'from_date', label: 'From Date', fieldtype: 'Date', reqd: 1 },
              { fieldname: 'to_date', label: 'To Date', fieldtype: 'Date', reqd: 1 },
            ],
            right: [
              { fieldname: 'total_holidays', label: 'Total Holidays', fieldtype: 'Int', read_only: 1 },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Holidays',
            full: [
              {
                fieldname: 'holidays',
                label: 'Holidays',
                fieldtype: 'Table',
                options: 'Holiday',
                isGridTable: true,
                hasClearTable: true,
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            twoColLayout: true,
            left: [
              {
                fieldname: 'color',
                label: 'Color',
                fieldtype: 'Color',
                isColorPicker: true,
              },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Role') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'role_name', label: 'Role Name', fieldtype: 'Data', reqd: 1 },
              {
                fieldname: 'home_page',
                label: 'Home Page',
                fieldtype: 'Data',
                helperKey: 'roleModule.homePageHelp',
              },
              {
                fieldname: 'restrict_to_domain',
                label: 'Restrict To Domain',
                fieldtype: 'Link',
                options: 'Domain',
              },
            ],
            right: [
              {
                fieldname: 'disabled',
                label: 'Disabled',
                fieldtype: 'Check',
                helperKey: 'roleModule.disabledRoleHelp',
              },
              { fieldname: 'is_custom', label: 'Is Custom', fieldtype: 'Check' },
              { fieldname: 'desk_access', label: 'Desk Access', fieldtype: 'Check' },
              { fieldname: 'two_factor_auth', label: 'Two Factor Authentication', fieldtype: 'Check' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Role Profiles',
            roleInfoKey: 'role_profiles',
          }, metaFields),
        ],
      },
      { label: 'Users', isRoleInfoTab: 'users', sections: [] },
      { label: 'Documents', isRoleInfoTab: 'documents', sections: [] },
      { label: 'Reports', isRoleInfoTab: 'reports', sections: [] },
      { label: 'Pages', isRoleInfoTab: 'pages', sections: [] },
      { label: 'Workspaces', isRoleInfoTab: 'workspaces', sections: [] },
    ];
  }

  if (doctype === 'User Permission') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'user', label: 'User', fieldtype: 'Link', options: 'User', reqd: 1 },
              { fieldname: 'allow', label: 'Allow', fieldtype: 'Link', options: 'DocType', reqd: 1 },
              { fieldname: 'for_value', label: 'For Value', fieldtype: 'Dynamic Link', options: 'allow', reqd: 1 },
            ],
            right: [
              { fieldname: 'is_default', label: 'Is Default', fieldtype: 'Check' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Advanced Control',
            left: [
              { fieldname: 'apply_to_all_document_types', label: 'Apply To All Document Types', fieldtype: 'Check' },
              { fieldname: 'applicable_for', label: 'Applicable For', fieldtype: 'Link', options: 'DocType', showWhenUncheckedField: 'apply_to_all_document_types' },
              { fieldname: 'hide_descendants', label: 'Hide Descendants', fieldtype: 'Check', showWhenUncheckedField: 'apply_to_all_document_types' },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Authorization Rule') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              {
                fieldname: 'transaction',
                label: 'Transaction',
                fieldtype: 'Select',
                options:
                  '\nSales Order\nPurchase Order\nQuotation\nDelivery Note\nSales Invoice\nPurchase Invoice\nPurchase Receipt',
                reqd: 1,
              },
              {
                fieldname: 'based_on',
                label: 'Based On',
                fieldtype: 'Select',
                options:
                  '\nGrand Total\nAverage Discount\nCustomerwise Discount\nItemwise Discount\nItem Group wise Discount\nNot Applicable',
                reqd: 1,
              },
              {
                fieldname: 'master_name',
                label: 'Customer / Item / Item Group',
                fieldtype: 'Dynamic Link',
                dynamicTargetSource: 'based_on',
                dynamicTargetMap: {
                  'Customerwise Discount': 'Customer',
                  'Itemwise Discount': 'Item',
                  'Item Group wise Discount': 'Item Group',
                },
                showWhenValues: {
                  fieldname: 'based_on',
                  values: ['Customerwise Discount', 'Itemwise Discount', 'Item Group wise Discount'],
                },
              },
            ],
            right: [
              { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            twoColLayout: true,
            left: [
              {
                fieldname: 'value',
                label: 'Authorized Value',
                fieldtype: 'Float',
                hideWhenValues: {
                  fieldname: 'based_on',
                  values: ['Not Applicable'],
                },
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            left: [
              { fieldname: 'system_role', label: 'Applicable To (Role)', fieldtype: 'Link', options: 'Role' },
              {
                fieldname: 'to_emp',
                label: 'Applicable To (Employee)',
                fieldtype: 'Link',
                options: 'Employee',
                showWhenValues: {
                  fieldname: 'based_on',
                  values: ['Not Applicable'],
                },
              },
            ],
            right: [
              { fieldname: 'system_user', label: 'Applicable To (User)', fieldtype: 'Link', options: 'User' },
              {
                fieldname: 'to_designation',
                label: 'Applicable To (Designation)',
                fieldtype: 'Link',
                options: 'Designation',
                showWhenValues: {
                  fieldname: 'based_on',
                  values: ['Not Applicable'],
                },
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            left: [
              {
                fieldname: 'approving_role',
                label: 'Approving Role (above authorized value)',
                fieldtype: 'Link',
                options: 'Role',
              },
            ],
            right: [
              {
                fieldname: 'approving_user',
                label: 'Approving User (above authorized value)',
                fieldtype: 'Link',
                options: 'User',
              },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Letter Head') {
    if (isNew) {
      return [
        {
          label: 'Details',
          isDividedCard: true,
          sections: [
            buildSection(metaMap, {
              twoColLayout: true,
              left: [
                { fieldname: 'letter_head_name', label: 'Letter Head Name', fieldtype: 'Data', reqd: 1 },
              ],
            }, metaFields),
          ],
        },
      ];
    }

    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              {
                fieldname: 'source',
                label: 'Letter Head Based On',
                fieldtype: 'Select',
                options: 'Image\nHTML',
              },
              {
                fieldname: 'footer_source',
                label: 'Footer Based On',
                fieldtype: 'Select',
                options: 'HTML\nImage',
              },
            ],
            right: [
              { fieldname: 'disabled', label: 'Disabled', fieldtype: 'Check' },
              { fieldname: 'is_default', label: 'Default Letter Head', fieldtype: 'Check' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Letter Head Image',
            twoColLayout: true,
            showSectionWhenValues: { fieldname: 'source', values: ['Image'] },
            left: [
              { fieldname: 'image', label: 'Image', fieldtype: 'Attach Image' },
              { fieldname: 'image_height', label: 'Image Height (px)', fieldtype: 'Float' },
              { fieldname: 'image_width', label: 'Image Width (px)', fieldtype: 'Float' },
              {
                fieldname: 'align',
                label: 'Align',
                fieldtype: 'Select',
                options: 'Left\nCenter\nRight',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Header',
            showSectionWhenValues: { fieldname: 'source', values: ['HTML'] },
            full: [
              {
                fieldname: 'content',
                label: 'Header HTML',
                fieldtype: 'Code',
                isCodeEditor: true,
                hasCodePreview: true,
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Footer',
            twoColLayout: true,
            left: [
              {
                fieldname: 'footer_image',
                label: 'Footer Image',
                fieldtype: 'Attach Image',
                showWhenValues: { fieldname: 'footer_source', values: ['Image'] },
              },
              {
                fieldname: 'footer_image_height',
                label: 'Image Height (px)',
                fieldtype: 'Float',
                showWhenValues: { fieldname: 'footer_source', values: ['Image'] },
              },
              {
                fieldname: 'footer_image_width',
                label: 'Image Width (px)',
                fieldtype: 'Float',
                showWhenValues: { fieldname: 'footer_source', values: ['Image'] },
              },
              {
                fieldname: 'footer_align',
                label: 'Align',
                fieldtype: 'Select',
                options: 'Left\nCenter\nRight',
                showWhenValues: { fieldname: 'footer_source', values: ['Image'] },
              },
            ],
            full: [
              {
                fieldname: 'footer',
                label: 'Footer HTML',
                fieldtype: 'Code',
                isCodeEditor: true,
                hasCodePreview: true,
                helperKey: 'letterHeadModule.footerPdfHelp',
                showWhenValues: { fieldname: 'footer_source', values: ['HTML'] },
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Scripts',
            collapsible: true,
            isLetterHeadScriptsHelp: true,
            full: [
              {
                fieldname: 'header_script',
                label: 'Header Script',
                fieldtype: 'Code',
                isCodeEditor: true,
                showWhenValues: { fieldname: 'source', values: ['HTML'] },
              },
              {
                fieldname: 'footer_script',
                label: 'Footer Script',
                fieldtype: 'Code',
                isCodeEditor: true,
                showWhenValues: { fieldname: 'footer_source', values: ['HTML'] },
              },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Print Settings') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'PDF Settings',
            left: [
              {
                fieldname: 'send_print_as_pdf',
                label: 'Send Print as PDF',
                fieldtype: 'Check',
                helperKey: 'printSettingsModule.sendPdfHelp',
              },
              {
                fieldname: 'repeat_header_footer',
                label: 'Repeat Header and Footer',
                fieldtype: 'Check',
              },
              {
                fieldname: 'print_the_pdf',
                label: 'Print the PDF',
                fieldtype: 'Check',
                helperKey: 'printSettingsModule.printPdfHelp',
              },
              {
                fieldname: 'pdf_generator',
                label: 'PDF Generator',
                fieldtype: 'Select',
                options: 'chrome\nwkhtmltopdf',
                helperKey: 'printSettingsModule.pdfGenHelp',
              },
              {
                fieldname: 'max_bulk_print_documents',
                label: 'Max Bulk Print Documents',
                fieldtype: 'Int',
                helperKey: 'printSettingsModule.maxBulkHelp',
              },
              {
                fieldname: 'max_concurrent_bulk_exports_per_user',
                label: 'Max Concurrent Bulk Exports Per User',
                fieldtype: 'Int',
                helperKey: 'printSettingsModule.maxConcurrentHelp',
              },
            ],
            right: [
              {
                fieldname: 'pdf_page_size',
                label: 'PDF Page Size',
                fieldtype: 'Select',
                options:
                  'A0\nA1\nA2\nA3\nA4\nA5\nA6\nA7\nA8\nA9\nB0\nB1\nB2\nB3\nB4\nB5\nB6\nB7\nB8\nB9\nB10\nC5E\nComm10E\nDLE\nExecutive\nFolio\nLedger\nLegal\nLetter\nTabloid\nCustom',
              },
              {
                fieldname: 'pdf_page_height',
                label: 'Page Height (mm)',
                fieldtype: 'Float',
                showWhenValues: { fieldname: 'pdf_page_size', values: ['Custom'] },
              },
              {
                fieldname: 'pdf_page_width',
                label: 'Page Width (mm)',
                fieldtype: 'Float',
                showWhenValues: { fieldname: 'pdf_page_size', values: ['Custom'] },
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Page Settings',
            left: [
              { fieldname: 'with_letterhead', label: 'Print with letterhead', fieldtype: 'Check' },
              { fieldname: 'compact_item_print', label: 'Compact Item Print', fieldtype: 'Check' },
              { fieldname: 'print_uom_after_quantity', label: 'Print UOM after Quantity', fieldtype: 'Check' },
              { fieldname: 'allow_print_for_draft', label: 'Allow Print for Draft', fieldtype: 'Check' },
              {
                fieldname: 'add_draft_heading',
                label: 'Always add "Draft" Heading for printing draft documents',
                fieldtype: 'Check',
              },
            ],
            right: [
              {
                fieldname: 'allow_page_break_inside_tables',
                label: 'Allow page break inside tables',
                fieldtype: 'Check',
              },
              { fieldname: 'allow_print_for_cancelled', label: 'Allow Print for Cancelled', fieldtype: 'Check' },
              {
                fieldname: 'print_taxes_with_zero_amount',
                label: 'Print taxes with zero amount',
                fieldtype: 'Check',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Raw Printing',
            twoColLayout: true,
            left: [
              { fieldname: 'enable_raw_printing', label: 'Enable Raw Printing', fieldtype: 'Check' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Print Style',
            twoColLayout: true,
            isPrintStylePreview: true,
            left: [
              { fieldname: 'print_style', label: 'Print Style', fieldtype: 'Link', options: 'Print Style' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Fonts',
            twoColLayout: true,
            left: [
              {
                fieldname: 'font',
                label: 'Font',
                fieldtype: 'Select',
                options: 'Default\nHelvetica\nHelvetica Neue\nArial\nVerdana\nTimes New Roman\nCourier New\nMonospace',
              },
              {
                fieldname: 'font_size',
                label: 'Font Size',
                fieldtype: 'Float',
                helperKey: 'printSettingsModule.fontSizeHelp',
              },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Email Account') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'Account',
            left: [
              { fieldname: 'email_id', label: 'Email Address', fieldtype: 'Data', reqd: 1 },
              { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company' },
              {
                fieldname: 'email_account_name',
                label: 'Email Account Name',
                fieldtype: 'Data',
                showOnlyWhenNew: true,
                helperKey: 'emailAccountModule.accountNameHelp',
              },
              { fieldname: 'enable_incoming', label: 'Enable Incoming', fieldtype: 'Check' },
              { fieldname: 'enable_outgoing', label: 'Enable Outgoing', fieldtype: 'Check' },
            ],
            right: [
              {
                fieldname: 'service',
                label: 'Service',
                fieldtype: 'Select',
                hideWhenFieldSet: 'domain',
                options: '\nFrappe Mail\nGMail\nSendgrid\nSparkPost\nYahoo Mail\nOutlook.com\nYandex.Mail',
              },
              { fieldname: 'domain', label: 'Domain', fieldtype: 'Link', options: 'Email Domain' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Authentication',
            left: [
              {
                fieldname: 'auth_method',
                label: 'Method',
                fieldtype: 'Select',
                options: 'Basic\nOAuth',
              },
              {
                fieldname: 'password',
                label: 'Password',
                fieldtype: 'Password',
                showWhenValues: { fieldname: 'auth_method', values: ['Basic', ''] },
              },
              {
                fieldname: 'awaiting_password',
                label: 'Awaiting password',
                fieldtype: 'Check',
                showWhenValues: { fieldname: 'auth_method', values: ['Basic', ''] },
              },
              {
                fieldname: 'ascii_encode_password',
                label: 'Use ASCII encoding for password',
                fieldtype: 'Check',
                showWhenValues: { fieldname: 'auth_method', values: ['Basic', ''] },
              },
              {
                fieldname: 'connected_app',
                label: 'Connected App',
                fieldtype: 'Link',
                options: 'Connected App',
                showWhenValues: { fieldname: 'auth_method', values: ['OAuth'] },
              },
            ],
            right: [
              { fieldname: 'use_different_email_id', label: 'Use different Email ID', fieldtype: 'Check' },
              {
                fieldname: 'login_id',
                label: 'Email ID',
                fieldtype: 'Data',
                showWhenCheckedField: 'use_different_email_id',
              },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Incoming',
        isDividedCard: true,
        showTabWhenCheckedField: 'enable_incoming',
        sections: [
          buildSection(metaMap, {
            label: 'Incoming (POP/IMAP) Settings',
            left: [
              { fieldname: 'use_imap', label: 'Use IMAP', fieldtype: 'Check' },
              { fieldname: 'email_server', label: 'Email Server', fieldtype: 'Data' },
              { fieldname: 'use_ssl', label: 'Use SSL', fieldtype: 'Check' },
              { fieldname: 'attachment_limit', label: 'Attachment Limit (MB)', fieldtype: 'Int' },
              { fieldname: 'use_starttls', label: 'Use STARTTLS', fieldtype: 'Check' },
            ],
            right: [
              {
                fieldname: 'email_sync_option',
                label: 'Email Sync Option',
                fieldtype: 'Select',
                options: 'ALL\nUNSEEN',
              },
              {
                fieldname: 'initial_sync_count',
                label: 'Initial Sync Count',
                fieldtype: 'Select',
                options: '100\n250\n500',
              },
              { fieldname: 'append_to', label: 'Append To', fieldtype: 'Link', options: 'DocType' },
              { fieldname: 'default_incoming', label: 'Default Incoming', fieldtype: 'Check' },
              { fieldname: 'enable_auto_reply', label: 'Enable Auto Reply', fieldtype: 'Check' },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Outgoing',
        isDividedCard: true,
        showTabWhenCheckedField: 'enable_outgoing',
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              {
                fieldname: 'default_outgoing',
                label: 'Default Outgoing',
                fieldtype: 'Check',
                helperKey: 'emailAccountModule.defaultOutgoingHelp',
              },
            ],
            right: [
              {
                fieldname: 'always_use_account_email_id_as_sender',
                label: 'Always use this email address as sender address',
                fieldtype: 'Check',
              },
              {
                fieldname: 'always_use_account_name_as_sender_name',
                label: 'Always use this name as sender name',
                fieldtype: 'Check',
              },
              {
                fieldname: 'send_unsubscribe_link',
                label: 'Send unsubscribe message in email',
                fieldtype: 'Check',
              },
              {
                fieldname: 'track_email_status',
                label: 'Track Email Status',
                fieldtype: 'Check',
                helperKey: 'emailAccountModule.trackEmailStatusHelp',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Headers',
            collapsible: true,
            full: [
              {
                fieldname: 'add_x_original_from_header',
                label: 'Add X-Original-From header',
                fieldtype: 'Check',
              },
              {
                fieldname: 'add_reply_to_header',
                label: 'Add Reply-To header',
                fieldtype: 'Check',
              },
              {
                fieldname: 'reply_to_addresses',
                label: 'Reply-To Addresses',
                fieldtype: 'Table',
                options: 'Email Reply To',
                isGridTable: true,
                subtitleKey: 'emailAccountModule.replyToAddressesHelp',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Outgoing (SMTP) Settings',
            twoColLayout: true,
            left: [
              { fieldname: 'use_tls', label: 'Use TLS', fieldtype: 'Check' },
              { fieldname: 'use_ssl_for_outgoing', label: 'Use SSL', fieldtype: 'Check' },
              {
                fieldname: 'smtp_server',
                label: 'Outgoing Server',
                fieldtype: 'Data',
                helperKey: 'emailAccountModule.smtpServerHelp',
              },
              {
                fieldname: 'smtp_port',
                label: 'Port',
                fieldtype: 'Data',
                helperKey: 'emailAccountModule.smtpPortHelp',
              },
            ],
            right: [
              {
                fieldname: 'no_smtp_authentication',
                label: 'Disable SMTP server authentication',
                fieldtype: 'Check',
              },
              {
                fieldname: 'delivery_status_notification_type',
                label: 'Delivery Status Notification Type',
                fieldtype: 'Select',
                options: '\nNEVER\nSUCCESS\nFAILURE\nSUCCESS,FAILURE',
                helperKey: 'emailAccountModule.dsnHelp',
              },
              {
                fieldname: 'always_bcc',
                label: 'Always BCC Address',
                fieldtype: 'Data',
                helperKey: 'emailAccountModule.alwaysBccHelp',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Signature',
            collapsible: true,
            full: [
              { fieldname: 'add_signature', label: 'Add Signature', fieldtype: 'Check' },
              {
                fieldname: 'signature',
                label: 'Signature',
                fieldtype: 'Text Editor',
                showWhenCheckedField: 'add_signature',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Footer',
            collapsible: true,
            full: [
              { fieldname: 'footer', label: 'Footer Content', fieldtype: 'Text Editor' },
              { fieldname: 'brand_logo', label: 'Brand Logo', fieldtype: 'Attach Image' },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Email Template') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            full: [
              {
                fieldname: '__newname',
                label: 'Name',
                fieldtype: 'Data',
                reqd: 1,
                showOnlyWhenNew: true,
              },
              { fieldname: 'subject', label: 'Subject', fieldtype: 'Data', reqd: 1 },
              {
                fieldname: 'reference_doctype',
                label: 'Reference DocType',
                fieldtype: 'Link',
                options: 'DocType',
              },
              { fieldname: 'use_html', label: 'Use HTML', fieldtype: 'Check' },
              {
                fieldname: 'response',
                label: 'Response',
                fieldtype: 'Text Editor',
                reqd: 1,
                showWhenUncheckedField: 'use_html',
              },
              {
                fieldname: 'response_html',
                label: 'Response',
                fieldtype: 'Code',
                reqd: 1,
                isCodeEditor: true,
                showWhenCheckedField: 'use_html',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: '',
            isEmailTemplateHelp: true,
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Email Digest') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            full: [
              {
                fieldname: '__newname',
                label: 'Name',
                fieldtype: 'Data',
                reqd: 1,
                showOnlyWhenNew: true,
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Email Digest Settings',
            twoColLayout: true,
            left: [
              { fieldname: 'enabled', label: 'Enabled', fieldtype: 'Check' },
              { fieldname: 'company', label: 'For Company', fieldtype: 'Link', options: 'Company', reqd: 1 },
              {
                fieldname: 'frequency',
                label: 'How frequently?',
                fieldtype: 'Select',
                options: 'Daily\nWeekly\nMonthly',
                reqd: 1,
              },
            ],
            right: [
              {
                fieldname: 'recipient_list',
                label: 'Recipients',
                fieldtype: 'Text',
                reqd: 1,
                helperKey: 'emailDigestModule.recipientsHelp',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Accounts',
            twoColLayout: true,
            leftTitle: 'Balance Sheet',
            rightTitle: 'Work in Progress',
            left: [
              { fieldname: 'bank_balance', label: 'Bank Balance', fieldtype: 'Check' },
              { fieldname: 'credit_card_balance', label: 'Bank Credit Balance', fieldtype: 'Check' },
              { fieldname: 'invoiced_amount', label: 'Receivables', fieldtype: 'Check' },
              { fieldname: 'payables', label: 'Payables', fieldtype: 'Check' },
            ],
            right: [
              { fieldname: 'sales_orders_to_bill', label: 'Sales Orders to Bill', fieldtype: 'Check' },
              { fieldname: 'purchase_orders_to_bill', label: 'Purchase Orders to Bill', fieldtype: 'Check' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Operations',
            twoColLayout: true,
            left: [
              { fieldname: 'new_sales_orders', label: 'New Sales Orders', fieldtype: 'Check' },
              { fieldname: 'new_purchase_orders', label: 'New Purchase Orders', fieldtype: 'Check' },
              { fieldname: 'sales_orders_to_deliver', label: 'Sales Orders to Deliver', fieldtype: 'Check' },
              { fieldname: 'purchase_orders_to_receive', label: 'Purchase Orders to Receive', fieldtype: 'Check' },
              { fieldname: 'new_sales_invoice', label: 'New Sales Invoice', fieldtype: 'Check' },
              { fieldname: 'new_purchase_invoice', label: 'New Purchase Invoice', fieldtype: 'Check' },
            ],
            right: [
              { fieldname: 'new_quotations', label: 'New Quotations', fieldtype: 'Check' },
              { fieldname: 'open_quotations', label: 'Open Quotations', fieldtype: 'Check' },
              { fieldname: 'issue', label: 'Open Issues', fieldtype: 'Check' },
              { fieldname: 'project', label: 'Open Projects', fieldtype: 'Check' },
              { fieldname: 'purchase_orders_items_overdue', label: 'Purchase Orders Items Overdue', fieldtype: 'Check' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Other',
            twoColLayout: true,
            leftTitle: 'Tools',
            left: [
              { fieldname: 'calendar_events', label: 'Upcoming Calendar Events', fieldtype: 'Check' },
              { fieldname: 'todo_list', label: 'Open To Do', fieldtype: 'Check' },
              { fieldname: 'notifications', label: 'Open Notifications', fieldtype: 'Check' },
            ],
            right: [
              { fieldname: 'add_quote', label: 'Add Quote', fieldtype: 'Check' },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Bulk Transaction Log') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              { fieldname: 'date', label: 'Date', fieldtype: 'Date', read_only: 1 },
              { fieldname: 'log_entries', label: 'Log Entries', fieldtype: 'Int', read_only: 1 },
            ],
            right: [
              { fieldname: 'succeeded', label: 'Succeeded', fieldtype: 'Int', read_only: 1 },
              { fieldname: 'failed', label: 'Failed', fieldtype: 'Int', read_only: 1 },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: '',
            full: [
              {
                fieldname: 'log_data',
                label: 'Bulk Transaction Log Detail',
                fieldtype: 'Table',
                options: 'Bulk Transaction Log Detail',
                isGridTable: true,
                read_only: 1,
              },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Transaction Deletion Record') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company', reqd: 1 },
              { fieldname: 'status', label: 'Status', fieldtype: 'Select', options: 'Queued\nRunning\nFailed\nCompleted\nCancelled', read_only: 1 },
            ],
            right: [
              { fieldname: 'clear_notifications', label: 'Clear Notifications', fieldtype: 'Check' },
              { fieldname: 'delete_transactions', label: 'Delete Transactions', fieldtype: 'Check' },
              { fieldname: 'delete_leads_and_addresses', label: 'Delete Leads, Addresses and Contacts', fieldtype: 'Check' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Transactions to be Deleted',
            full: [
              {
                fieldname: 'doctypes',
                label: 'Transactions to be Deleted',
                fieldtype: 'Table',
                options: 'Transaction Deletion Record Item',
                isGridTable: true,
                read_only: 1,
              },
              { fieldname: 'error_log', label: 'Error Log', fieldtype: 'Text', read_only: 1 },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Incoming Call Settings') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              {
                fieldname: '__newname',
                label: 'Name',
                fieldtype: 'Data',
                reqd: 1,
                showOnlyWhenNew: true,
              },
              {
                fieldname: 'call_routing',
                label: 'Call Routing',
                fieldtype: 'Select',
                options: 'Sequential\nSimultaneous',
              },
            ],
            right: [
              { fieldname: 'greeting_message', label: 'Greeting Message', fieldtype: 'Data' },
              { fieldname: 'agent_busy_message', label: 'Agent Busy Message', fieldtype: 'Data' },
              { fieldname: 'agent_unavailable_message', label: 'Agent Unavailable Message', fieldtype: 'Data' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: '',
            full: [
              {
                fieldname: 'call_handling_schedule',
                label: 'Call Handling Schedule',
                fieldtype: 'Table',
                options: 'Incoming Call Handling Schedule',
                isGridTable: true,
              },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Voice Call Settings') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              {
                fieldname: 'user',
                label: 'User',
                fieldtype: 'Link',
                options: 'User',
                reqd: 1,
              },
              {
                fieldname: 'call_receiving_device',
                label: 'Call Receiving Device',
                fieldtype: 'Select',
                options: 'Computer\nPhone',
              },
            ],
            right: [
              { fieldname: 'greeting_message', label: 'Greeting Message', fieldtype: 'Data' },
              { fieldname: 'agent_busy_message', label: 'Agent Busy Message', fieldtype: 'Data' },
              { fieldname: 'agent_unavailable_message', label: 'Agent Unavailable Message', fieldtype: 'Data' },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Call Log') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              { fieldname: 'id', label: 'ID', fieldtype: 'Data', read_only: 1 },
              { fieldname: 'from', label: 'From', fieldtype: 'Data', read_only: 1 },
              { fieldname: 'to', label: 'To', fieldtype: 'Data', read_only: 1 },
              { fieldname: 'type', label: 'Type', fieldtype: 'Select', options: 'Incoming\nOutgoing', read_only: 1 },
              { fieldname: 'status', label: 'Status', fieldtype: 'Select', options: 'Ringing\nIn Progress\nCompleted\nFailed\nBusy\nNo Answer\nQueued\nCanceled', read_only: 1 },
              { fieldname: 'duration', label: 'Duration', fieldtype: 'Int', read_only: 1 },
            ],
            right: [
              { fieldname: 'start_time', label: 'Start Time', fieldtype: 'Datetime', read_only: 1 },
              { fieldname: 'end_time', label: 'End Time', fieldtype: 'Datetime', read_only: 1 },
              { fieldname: 'call_received_by', label: 'Call Received By', fieldtype: 'Link', options: 'User', read_only: 1 },
              { fieldname: 'employee_user_id', label: 'Employee User Id', fieldtype: 'Link', options: 'User', read_only: 1 },
              { fieldname: 'medium', label: 'Medium', fieldtype: 'Link', options: 'Communication Medium', read_only: 1 },
              { fieldname: 'type_of_call', label: 'Type Of Call', fieldtype: 'Link', options: 'Telephony Call Type', read_only: 1 },
              { fieldname: 'customer', label: 'Customer', fieldtype: 'Link', options: 'Customer', read_only: 1 },
              { fieldname: 'recording_url', label: 'Recording URL', fieldtype: 'Data', read_only: 1 },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: '',
            full: [
              { fieldname: 'summary', label: 'Summary', fieldtype: 'Small Text', read_only: 1 },
              { fieldname: 'links', label: 'Links', fieldtype: 'Table', options: 'Dynamic Link', isGridTable: true, read_only: 1 },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Telephony Call Type') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            full: [
              { fieldname: 'call_type', label: 'Call Type', fieldtype: 'Data', reqd: 1 },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Communication Medium') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              {
                fieldname: '__newname',
                label: 'Name',
                fieldtype: 'Data',
                reqd: 1,
                showOnlyWhenNew: true,
              },
              {
                fieldname: 'communication_channel',
                label: 'Communication Channel',
                fieldtype: 'Select',
                options: '',
              },
              {
                fieldname: 'communication_medium_type',
                label: 'Communication Medium Type',
                fieldtype: 'Select',
                options: 'Voice\nEmail\nChat',
                reqd: 1,
              },
            ],
            right: [
              {
                fieldname: 'catch_all',
                label: 'Catch All',
                fieldtype: 'Link',
                options: 'Employee Group',
                helperKey: 'communicationMediumModule.catchAllHelp',
              },
              { fieldname: 'provider', label: 'Provider', fieldtype: 'Link', options: 'Supplier' },
              { fieldname: 'disabled', label: 'Disabled', fieldtype: 'Check' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Timeslots',
            full: [
              {
                fieldname: 'timeslots',
                label: 'Timeslots',
                fieldtype: 'Table',
                options: 'Communication Medium Timeslot',
                isGridTable: true,
              },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Code List') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              {
                fieldname: '__newname',
                label: 'Name',
                fieldtype: 'Data',
                reqd: 1,
                showOnlyWhenNew: true,
              },
              { fieldname: 'title', label: 'Title', fieldtype: 'Data' },
              { fieldname: 'canonical_uri', label: 'Canonical URI', fieldtype: 'Data' },
              { fieldname: 'url', label: 'URL', fieldtype: 'Data' },
              {
                fieldname: 'default_common_code',
                label: 'Default Common Code',
                fieldtype: 'Link',
                options: 'Common Code',
                helperKey: 'codeListModule.defaultCommonCodeHelp',
              },
            ],
            right: [
              { fieldname: 'version', label: 'Version', fieldtype: 'Data' },
              { fieldname: 'publisher', label: 'Publisher', fieldtype: 'Data' },
              { fieldname: 'publisher_id', label: 'Publisher ID', fieldtype: 'Data' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: '',
            full: [
              { fieldname: 'description', label: 'Description', fieldtype: 'Small Text' },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Common Code') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            full: [
              { fieldname: 'code_list', label: 'Code List', fieldtype: 'Link', options: 'Code List', reqd: 1 },
              { fieldname: 'canonical_uri', label: 'Canonical URI', fieldtype: 'Data' },
              { fieldname: 'title', label: 'Title', fieldtype: 'Data', reqd: 1 },
              { fieldname: 'common_code', label: 'Common Code', fieldtype: 'Data', reqd: 1 },
              { fieldname: 'description', label: 'Description', fieldtype: 'Small Text' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Applies To',
            full: [
              {
                fieldname: 'applies_to',
                label: 'Applies To',
                fieldtype: 'Table',
                options: 'Dynamic Link',
                isGridTable: true,
              },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'System Settings') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              { fieldname: 'country', label: 'Country', fieldtype: 'Link', options: 'Country' },
              { fieldname: 'language', label: 'Language', fieldtype: 'Link', options: 'Language', reqd: 1 },
            ],
            right: [
              {
                fieldname: 'time_zone',
                label: 'Time Zone',
                fieldtype: 'Select',
                options: 'Asia/Kolkata\nUTC\nAmerica/New_York\nEurope/London\nAsia/Dubai\nAsia/Singapore\nAustralia/Sydney',
                reqd: 1,
              },
              {
                fieldname: 'currency',
                label: 'Currency',
                fieldtype: 'Link',
                options: 'Currency',
                helperKey: 'systemSettingsModule.currencyHelp',
              },
              { fieldname: 'enable_onboarding', label: 'Enable Onboarding', fieldtype: 'Check' },
              { fieldname: 'disable_document_sharing', label: 'Disable Document Sharing', fieldtype: 'Check' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Date and Number Format',
            twoColLayout: true,
            left: [
              {
                fieldname: 'date_format',
                label: 'Date Format',
                fieldtype: 'Select',
                options: 'yyyy-mm-dd\ndd-mm-yyyy\ndd/mm/yyyy\ndd.mm.yyyy\nmm/dd/yyyy\nmm-dd-yyyy',
                reqd: 1,
              },
              {
                fieldname: 'time_format',
                label: 'Time Format',
                fieldtype: 'Select',
                options: 'HH:mm:ss\nHH:mm',
                reqd: 1,
              },
              {
                fieldname: 'number_format',
                label: 'Number Format',
                fieldtype: 'Select',
                options: '#,###.##\n#.###,##\n# ###.##\n# ###,##\n#\'###.##\n#, ###.##\n#,##,###.##\n#,###.###\n#.###\n#,###',
                reqd: 1,
              },
              {
                fieldname: 'use_number_format_from_currency',
                label: 'Use Number Format from Currency',
                fieldtype: 'Check',
              },
              {
                fieldname: 'first_day_of_the_week',
                label: 'First Day of the Week',
                fieldtype: 'Select',
                options: 'Sunday\nMonday\nTuesday\nWednesday\nThursday\nFriday\nSaturday',
              },
            ],
            right: [
              {
                fieldname: 'float_precision',
                label: 'Float Precision',
                fieldtype: 'Select',
                options: '\n2\n3\n4\n5\n6\n7\n8\n9',
              },
              {
                fieldname: 'currency_precision',
                label: 'Currency Precision',
                fieldtype: 'Select',
                options: '\n0\n1\n2\n3\n4\n5\n6\n7\n8\n9',
                helperKey: 'systemSettingsModule.currencyPrecisionHelp',
              },
              {
                fieldname: 'rounding_method',
                label: 'Rounding Method',
                fieldtype: 'Select',
                options: "Banker's Rounding (legacy)\nBanker's Rounding\nCommercial Rounding",
              },
              {
                fieldname: 'show_absolute_datetime_in_timeline',
                label: 'Show Absolute Datetime in Timeline',
                fieldtype: 'Check',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Permissions',
            twoColLayout: true,
            left: [
              {
                fieldname: 'apply_strict_user_permissions',
                label: 'Apply Strict User Permissions',
                fieldtype: 'Check',
                helperKey: 'systemSettingsModule.strictPermissionsHelp',
              },
            ],
            right: [
              {
                fieldname: 'show_external_link_warning',
                label: 'Show External Link Warning',
                fieldtype: 'Select',
                options: 'Always\nAsk\nNever',
              },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Login',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              {
                fieldname: 'session_expiry',
                label: 'Session Expiry (idle timeout)',
                fieldtype: 'Data',
                helperKey: 'systemSettingsModule.sessionExpiryHelp',
              },
              {
                fieldname: 'document_share_key_expiry',
                label: 'Document Share Key Expiry (in Days)',
                fieldtype: 'Int',
                helperKey: 'systemSettingsModule.shareKeyExpiryHelp',
              },
            ],
            right: [
              {
                fieldname: 'allow_only_one_session_per_user',
                label: 'Allow only one session per user',
                fieldtype: 'Check',
                helperKey: 'systemSettingsModule.oneSessionHelp',
              },
              {
                fieldname: 'disable_user_pass_login',
                label: 'Disable Username/Password Login',
                fieldtype: 'Check',
                helperKey: 'systemSettingsModule.disableUserPassHelp',
              },
              {
                fieldname: 'max_signups_allowed_per_hour',
                label: 'Max signups allowed per hour',
                fieldtype: 'Int',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Login Methods',
            twoColLayout: true,
            left: [
              {
                fieldname: 'allow_login_using_mobile_number',
                label: 'Allow Login using Mobile Number',
                fieldtype: 'Check',
                helperKey: 'systemSettingsModule.loginMobileHelp',
              },
              {
                fieldname: 'allow_login_using_user_name',
                label: 'Allow Login using User Name',
                fieldtype: 'Check',
                helperKey: 'systemSettingsModule.loginUsernameHelp',
              },
            ],
            right: [
              {
                fieldname: 'login_with_email_link',
                label: 'Login with email link',
                fieldtype: 'Check',
                helperKey: 'systemSettingsModule.loginEmailLinkHelp',
              },
              {
                fieldname: 'login_with_email_link_expiry',
                label: 'Login with email link expiry (in minutes)',
                fieldtype: 'Int',
              },
              {
                fieldname: 'rate_limit_for_email_link_login',
                label: 'Rate limit for email link login',
                fieldtype: 'Int',
                helperKey: 'systemSettingsModule.emailLinkRateLimitHelp',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Brute Force Security',
            twoColLayout: true,
            left: [
              {
                fieldname: 'allow_consecutive_login_attempts',
                label: 'Allow Consecutive Login Attempts',
                fieldtype: 'Int',
              },
            ],
            right: [
              {
                fieldname: 'allow_login_after_fail',
                label: 'Allow Login After Fail',
                fieldtype: 'Int',
                helperKey: 'systemSettingsModule.inSecondsHelp',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Two Factor Authentication',
            twoColLayout: true,
            left: [
              { fieldname: 'enable_two_factor_auth', label: 'Enable Two Factor Auth', fieldtype: 'Check' },
              {
                fieldname: 'bypass_2fa_for_retricted_ip_users',
                label: 'Bypass Two Factor Auth for users who login from restricted IP Address',
                fieldtype: 'Check',
                showWhenCheckedField: 'enable_two_factor_auth',
              },
              {
                fieldname: 'bypass_restrict_ip_check_if_2fa_enabled',
                label: 'Bypass Restrict IP Address check If Two Factor Auth Enabled',
                fieldtype: 'Check',
                showWhenCheckedField: 'enable_two_factor_auth',
              },
            ],
            right: [
              {
                fieldname: 'two_factor_method',
                label: 'Two Factor Method',
                fieldtype: 'Select',
                options: 'OTP App\nEmail\nAll',
                showWhenCheckedField: 'enable_two_factor_auth',
              },
              {
                fieldname: 'lifespan_qrcode_image',
                label: 'Lifespan of QR Code Image',
                fieldtype: 'Int',
                showWhenCheckedField: 'enable_two_factor_auth',
              },
              {
                fieldname: 'otp_issuer_name',
                label: 'OTP Issuer Name',
                fieldtype: 'Data',
                showWhenCheckedField: 'enable_two_factor_auth',
              },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Password',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'Password',
            twoColLayout: true,
            left: [
              {
                fieldname: 'logout_on_password_reset',
                label: 'Logout All Sessions on Password Reset',
                fieldtype: 'Check',
              },
              {
                fieldname: 'force_user_to_reset_password',
                label: 'Force User to Reset Password',
                fieldtype: 'Int',
                helperKey: 'systemSettingsModule.inDaysHelp',
              },
              {
                fieldname: 'reset_password_link_expiry_duration',
                label: 'Reset Password Link Expiry Duration',
                fieldtype: 'Data',
                preserveFieldname: true,
              },
              {
                fieldname: 'password_reset_limit',
                label: 'Password Reset Link Generation Limit',
                fieldtype: 'Int',
                helperKey: 'systemSettingsModule.resetLimitHelp',
              },
            ],
            right: [
              {
                fieldname: 'enable_password_policy',
                label: 'Enable Password Policy',
                fieldtype: 'Check',
                helperKey: 'systemSettingsModule.passwordPolicyHelp',
              },
              {
                fieldname: 'minimum_password_score',
                label: 'Minimum Password Score',
                fieldtype: 'Select',
                options: '0\n1\n2\n3\n4',
                helperKey: 'systemSettingsModule.minScoreHelp',
              },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Email',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              {
                fieldname: 'email_footer_address',
                label: 'Email Footer Address',
                fieldtype: 'Small Text',
                helperKey: 'systemSettingsModule.emailFooterHelp',
              },
              { fieldname: 'email_retry_limit', label: 'Email Retry Limit', fieldtype: 'Int' },
            ],
            right: [
              {
                fieldname: 'disable_standard_email_footer',
                label: 'Disable Standard Email Footer',
                fieldtype: 'Check',
              },
              {
                fieldname: 'hide_footer_in_auto_email_reports',
                label: 'Hide footer in auto email reports',
                fieldtype: 'Check',
              },
              {
                fieldname: 'attach_view_link',
                label: 'Include Web View Link in Email',
                fieldtype: 'Check',
              },
              {
                fieldname: 'store_attached_pdf_document',
                label: 'Store Attached PDF Document',
                fieldtype: 'Check',
                helperKey: 'systemSettingsModule.storePdfHelp',
              },
              {
                fieldname: 'welcome_email_template',
                label: 'Welcome Email Template',
                fieldtype: 'Link',
                options: 'Email Template',
              },
              {
                fieldname: 'reset_password_template',
                label: 'Reset Password Template',
                fieldtype: 'Link',
                options: 'Email Template',
              },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Files',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              { fieldname: 'max_file_size', label: 'Max File Size (MB)', fieldtype: 'Int' },
              {
                fieldname: 'max_zip_extract_size',
                label: 'Max Zip Extract Size (MB)',
                fieldtype: 'Int',
                helperKey: 'systemSettingsModule.maxZipHelp',
              },
              {
                fieldname: 'allow_guests_to_upload_files',
                label: 'Allow Guests to Upload Files',
                fieldtype: 'Check',
                helperKey: 'systemSettingsModule.guestUploadHelp',
              },
              {
                fieldname: 'force_web_capture_mode_for_uploads',
                label: 'Force Web Capture Mode for Uploads',
                fieldtype: 'Check',
                helperKey: 'systemSettingsModule.webCaptureHelp',
              },
              {
                fieldname: 'strip_exif_metadata_from_uploaded_images',
                label: 'Strip EXIF tags from uploaded images',
                fieldtype: 'Check',
              },
              {
                fieldname: 'only_allow_system_managers_to_upload_public_files',
                label: 'Only allow System Managers to upload public files',
                fieldtype: 'Check',
                helperKey: 'systemSettingsModule.publicFilesHelp',
              },
              {
                fieldname: 'delete_background_exported_reports_after',
                label: 'Delete Background Exported Reports After (Hours)',
                fieldtype: 'Int',
                helperKey: 'systemSettingsModule.deleteReportsHelp',
              },
            ],
            right: [
              {
                fieldname: 'allowed_file_extensions',
                label: 'Allowed File Extensions',
                fieldtype: 'Small Text',
                helperKey: 'systemSettingsModule.allowedExtHelp',
              },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'App',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              {
                fieldname: 'default_app',
                label: 'Default App',
                fieldtype: 'Select',
                options: 'frappe\nerpnext\ntelephony',
                helperKey: 'systemSettingsModule.defaultAppHelp',
              },
              {
                fieldname: 'dashboards',
                label: 'Dashboards',
                fieldtype: 'Select',
                options: 'Insights\nClassic',
                helperKey: 'systemSettingsModule.dashboardsHelp',
              },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Display',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              {
                fieldname: 'disable_system_update_notification',
                label: 'Disable System Update Notification',
                fieldtype: 'Check',
              },
              {
                fieldname: 'disable_changelog_notification',
                label: 'Disable Change Log Notification',
                fieldtype: 'Check',
              },
            ],
            right: [
              {
                fieldname: 'hide_empty_read_only_fields',
                label: 'Hide Empty Read-Only Fields',
                fieldtype: 'Check',
              },
              {
                fieldname: 'disable_product_suggestion',
                label: 'Disable Product Suggestion',
                fieldtype: 'Check',
              },
              {
                fieldname: 'use_classic_charts',
                label: 'Use Classic Charts',
                fieldtype: 'Check',
                helperKey: 'systemSettingsModule.classicChartsHelp',
              },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Backups',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              {
                fieldname: 'number_of_backups',
                label: 'Number of Backups',
                fieldtype: 'Int',
                helperKey: 'systemSettingsModule.backupsHelp',
              },
              { fieldname: 'encrypt_backup', label: 'Encrypt Backups', fieldtype: 'Check' },
              {
                fieldname: 'backup_encryption_key',
                label: 'Backup Encryption Key',
                fieldtype: 'Data',
                showWhenCheckedField: 'encrypt_backup',
              },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'Advanced',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'Reports',
            twoColLayout: true,
            left: [
              {
                fieldname: 'max_auto_email_report_per_user',
                label: 'Max auto email report per user',
                fieldtype: 'Int',
              },
              {
                fieldname: 'max_report_rows',
                label: 'Max Report Rows',
                fieldtype: 'Int',
                helperKey: 'systemSettingsModule.maxReportRowsHelp',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Snapshot Reports',
            twoColLayout: true,
            left: [
              {
                fieldname: 'enable_snapshot_reports',
                label: 'Enable Snapshot Reports',
                fieldtype: 'Check',
                infoTipKey: 'systemSettingsModule.snapshotReportsTip',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Background Workers',
            twoColLayout: true,
            left: [
              {
                fieldname: 'dormant_background_workers_timeout',
                label: 'Submission Queue Timeout',
                fieldtype: 'Int',
                infoTipKey: 'systemSettingsModule.submissionTimeoutTip',
              },
              {
                fieldname: 'run_jobs_only_daily_if_inactive_for',
                label: 'Run Jobs only Daily if Inactive For (Days)',
                fieldtype: 'Int',
                helperKey: 'systemSettingsModule.inactiveJobsHelp',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Telemetry',
            twoColLayout: true,
            left: [
              {
                fieldname: 'enable_telemetry',
                label: 'Show Full Error and Allow Reporting of Issues to the Developer',
                fieldtype: 'Check',
              },
              {
                fieldname: 'allow_sending_usage_data',
                label: 'Allow Sending Usage Data for Improving Applications',
                fieldtype: 'Check',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Search',
            twoColLayout: true,
            left: [
              {
                fieldname: 'link_field_results_limit',
                label: 'Link Field Results Limit',
                fieldtype: 'Int',
              },
            ],
            right: [
              {
                fieldname: 'allow_clearing_link_fields',
                label: 'Allow Clearing Link Fields',
                fieldtype: 'Check',
                helperKey: 'systemSettingsModule.clearLinkFieldsHelp',
              },
              {
                fieldname: 'enable_combobox_fields',
                label: 'Enable Combobox Fields (Beta)',
                fieldtype: 'Check',
                helperKey: 'systemSettingsModule.comboboxHelp',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'API Logging',
            twoColLayout: true,
            left: [
              { fieldname: 'log_api_requests', label: 'Log API Requests', fieldtype: 'Check' },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'AI Agents',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'MCP Settings',
            twoColLayout: true,
            left: [
              {
                fieldname: 'enable_mcp',
                label: 'Enable MCP',
                fieldtype: 'Check',
                helperKey: 'systemSettingsModule.enableMcpHelp',
              },
              {
                fieldname: 'additional_allowed_mcp_roles',
                label: 'Additional Allowed MCP Roles',
                fieldtype: 'Data',
                preserveFieldname: true,
                helperKey: 'systemSettingsModule.mcpRolesHelp',
              },
              {
                fieldname: 'mcp_server_name',
                label: 'Server Name',
                fieldtype: 'Data',
                helperKey: 'systemSettingsModule.serverNameHelp',
              },
              {
                fieldname: 'agent_instructions',
                label: 'Agent Instructions',
                fieldtype: 'Small Text',
                helperKey: 'systemSettingsModule.agentInstructionsHelp',
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'frappectl',
            isFrappectlHelp: true,
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Global Defaults') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: '',
            twoColLayout: true,
            left: [
              { fieldname: 'default_company', label: 'Default Company', fieldtype: 'Link', options: 'Company' },
              { fieldname: 'country', label: 'Country', fieldtype: 'Link', options: 'Country' },
              { fieldname: 'default_distance_unit', label: 'Default Distance Unit', fieldtype: 'Link', options: 'UOM' },
            ],
            right: [
              { fieldname: 'default_currency', label: 'Default Currency', fieldtype: 'Link', options: 'Currency', reqd: 1 },
              {
                fieldname: 'hide_currency_symbol',
                label: 'Hide Currency Symbol',
                fieldtype: 'Select',
                options: 'No\nYes',
                helperKey: 'globalDefaultsModule.hideCurrencySymbolHelp',
              },
              {
                fieldname: 'disable_rounded_total',
                label: 'Disable Rounded Total',
                fieldtype: 'Check',
                helperKey: 'globalDefaultsModule.disableRoundedTotalHelp',
              },
              {
                fieldname: 'disable_in_words',
                label: 'Disable In Words',
                fieldtype: 'Check',
                helperKey: 'globalDefaultsModule.disableInWordsHelp',
              },
              {
                fieldname: 'use_posting_datetime_for_naming_documents',
                label: 'Use Posting Datetime for Naming Documents',
                fieldtype: 'Check',
                helperKey: 'globalDefaultsModule.usePostingDatetimeHelp',
              },
              {
                fieldname: 'enable_item_search_index',
                label: 'Enable Item Search Index',
                fieldtype: 'Check',
                infoTipKey: 'globalDefaultsModule.enableItemSearchIndexTip',
              },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  if (doctype === 'Journal Entry') {
    return [
      {
        label: 'Details',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            left: [
              { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company', reqd: 1 },
              {
                fieldname: 'voucher_type',
                label: 'Entry Type',
                fieldtype: 'Select',
                reqd: 1,
                options:
                  'Journal Entry\nInter Company Journal Entry\nBank Entry\nCash Entry\nCredit Card Entry\nDebit Note\nCredit Note\nContra Entry\nExcise Entry\nWrite Off Entry\nOpening Entry\nDepreciation Entry\nAsset Disposal\nPeriodic Accounting Entry\nExchange Rate Revaluation\nExchange Gain Or Loss\nDeferred Revenue\nDeferred Expense',
              },
            ],
            right: [
              {
                fieldname: 'naming_series',
                label: 'Series',
                fieldtype: 'Select',
                reqd: 1,
                options: 'ACC-JV-.YYYY.-',
              },
              { fieldname: 'posting_date', label: 'Posting Date', fieldtype: 'Date', reqd: 1 },
              { fieldname: 'multi_currency', label: 'Multi Currency', fieldtype: 'Check' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            top: [
              {
                fieldname: 'accounts',
                label: 'Accounting Entries',
                fieldtype: 'Table',
                options: 'Journal Entry Account',
                isGridTable: true,
              },
            ],
            left: [
              {
                fieldname: 'total_debit',
                label: 'Total Debit',
                fieldtype: 'Currency',
                read_only: 1,
                isReadOnlyCurrency: true,
              },
            ],
            right: [
              {
                fieldname: 'total_credit',
                label: 'Total Credit',
                fieldtype: 'Currency',
                read_only: 1,
                isReadOnlyCurrency: true,
              },
            ],
          }, metaFields),
          buildSection(metaMap, {
            twoColLayout: true,
            left: [
              { fieldname: 'cheque_no', label: 'Reference Number', fieldtype: 'Data' },
              { fieldname: 'cheque_date', label: 'Reference Date', fieldtype: 'Date' },
            ],
          }, metaFields),
        ],
      },
      {
        label: 'More Info',
        isDividedCard: true,
        sections: [
          buildSection(metaMap, {
            label: 'Reference',
            collapsible: true,
            twoColLayout: true,
            left: [
              { fieldname: 'bill_no', label: 'Bill No', fieldtype: 'Data' },
              { fieldname: 'bill_date', label: 'Bill Date', fieldtype: 'Date' },
              { fieldname: 'due_date', label: 'Due Date', fieldtype: 'Date' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Printing Settings',
            collapsible: true,
            twoColLayout: true,
            left: [
              { fieldname: 'pay_to_recd_from', label: 'Pay To / Recd From', fieldtype: 'Data' },
              { fieldname: 'letter_head', label: 'Letter Head', fieldtype: 'Link', options: 'Letter Head' },
              { fieldname: 'select_print_heading', label: 'Print Heading', fieldtype: 'Link', options: 'Print Heading' },
            ],
          }, metaFields),
          buildSection(metaMap, {
            label: 'Additional Info',
            collapsible: true,
            left: [
              { fieldname: 'is_opening', label: 'Is Opening', fieldtype: 'Select', options: 'No\nYes' },
              { fieldname: 'from_template', label: 'From Template', fieldtype: 'Link', options: 'Journal Entry Template' },
            ],
            right: [
              { fieldname: 'custom_remark', label: 'Custom Remark', fieldtype: 'Check' },
              {
                fieldname: 'user_remark',
                label: 'User Remark',
                fieldtype: 'Small Text',
                showWhenCheckedField: 'custom_remark',
              },
              { fieldname: 'mode_of_payment', label: 'Mode of Payment', fieldtype: 'Link', options: 'Mode of Payment' },
            ],
          }, metaFields),
        ],
      },
    ];
  }

  return metaDerivedTabs;
}
