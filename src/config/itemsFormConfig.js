export const ITEMS_MODULE_DOCTYPES = new Set(['Item', 'Price List', 'Pricing Rule']);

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
  return {};
}

function resolveField(metaMap, spec) {
  const fromMeta = metaMap.get(spec.fieldname);
  if (fromMeta) {
    return {
      ...fromMeta,
      ...spec,
      options: spec.options ?? fromMeta.options,
      label: spec.label || fromMeta.label || spec.fieldname,
    };
  }
  return spec;
}

function buildSection(metaMap, cfg) {
  return {
    label: cfg.label || '',
    subtitleKey: cfg.subtitleKey || '',
    learnMoreUrl: cfg.learnMoreUrl || '',
    bannerKey: cfg.bannerKey || '',
    collapsible: Boolean(cfg.collapsible),
    isDividedColumns: true,
    leftFields: (cfg.left || []).map((s) => resolveField(metaMap, s)),
    rightFields: (cfg.right || []).map((s) => resolveField(metaMap, s)),
    fullWidthFields: (cfg.full || []).map((s) => resolveField(metaMap, s)),
    fields: [
      ...(cfg.left || []).map((s) => resolveField(metaMap, s)),
      ...(cfg.right || []).map((s) => resolveField(metaMap, s)),
      ...(cfg.full || []).map((s) => resolveField(metaMap, s)),
    ],
  };
}

export function buildItemsModuleTabs(doctype, meta, metaDerivedTabs = []) {
  const metaMap = new Map((meta?.fields || []).map((f) => [f.fieldname, f]));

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

  return metaDerivedTabs;
}
