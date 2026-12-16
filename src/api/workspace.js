import { apiRequest } from './client';
import { ERP_MODULES } from '../config/erpModules';

export function slugifyDesk(name = '') {
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function deskRouteForLink(link) {
  if (!link) return '/';
  const type = String(link.type || link.link_type || '').toLowerCase();
  const docView = String(link.doc_view || '').toLowerCase();
  const target = link.link_to || link.name || link.label || '';

  if (type === 'url' && link.url) {
    return link.url;
  }
  if (type === 'report') {
    return `/desk/query-report/${encodeURIComponent(target)}`;
  }
  if (type === 'page') {
    const slug = slugifyDesk(target);
    if (slug === 'stock-balance' || slug === 'stock-ledger') return `/reports`;
    return `/desk/${slug}`;
  }
  if (type === 'workspace') {
    return `/desk/${slugifyDesk(target)}`;
  }
  if (target) {
    if (docView === 'new') {
      return target === 'Item' ? '/parts/new' : `/doctype/${encodeURIComponent(target)}/new`;
    }
    return target === 'Item' ? '/parts' : `/doctype/${encodeURIComponent(target)}`;
  }
  return '/';
}

let cachedWorkspaces = null;
let cachedDashboardContext = null;

function formatIsoDate(d) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function addMonthsIso(dateStr, months) {
  const base = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
  const targetMonth = base.getMonth() + Number(months || 0);
  const d = new Date(base.getFullYear(), targetMonth, base.getDate());
  return formatIsoDate(d);
}

export async function fetchDashboardContext(force = false) {
  if (cachedDashboardContext && !force) return cachedDashboardContext;
  const today = formatIsoDate(new Date());

  const [companies, fiscalYears] = await Promise.all([
    apiRequest('/api/resource/Company', {
      params: {
        fields: JSON.stringify(['name', 'company_name', 'default_currency', 'default_bank_account']),
        order_by: 'creation asc',
        limit_page_length: 5,
      },
    })
      .then((r) => r?.data || [])
      .catch(() => []),
    apiRequest('/api/resource/Fiscal Year', {
      params: {
        fields: JSON.stringify(['name', 'year_start_date', 'year_end_date']),
        filters: JSON.stringify([['disabled', '=', 0]]),
        order_by: 'year_start_date desc',
        limit_page_length: 10,
      },
    })
      .then((r) => r?.data || [])
      .catch(() => []),
  ]);

  const companyDoc = companies[0] || null;
  const activeFy =
    fiscalYears.find(
      (fy) =>
        fy.year_start_date &&
        fy.year_end_date &&
        fy.year_start_date <= today &&
        today <= fy.year_end_date
    ) ||
    fiscalYears[0] ||
    null;

  const yearStart = activeFy?.year_start_date || `${today.slice(0, 4)}-04-01`;
  const yearEnd = activeFy?.year_end_date || `${Number(today.slice(0, 4)) + 1}-03-31`;

  cachedDashboardContext = {
    today,
    company: companyDoc?.name || '',
    companyDoc,
    currency: companyDoc?.default_currency || 'INR',
    defaultBankAccount: companyDoc?.default_bank_account || '',
    fiscalYear: activeFy?.name || '',
    yearStartDate: yearStart,
    yearEndDate: yearEnd,
  };
  return cachedDashboardContext;
}

function evalDynamicExpression(expr, ctx) {
  if (typeof expr !== 'string') return expr;
  const s = expr.trim();
  if (!s) return s;

  if (s.includes('default_bank_account')) {
    return ctx.defaultBankAccount || '';
  }
  if (s.includes('get_user_default("Company")') || s.includes("get_user_default('Company')")) {
    return ctx.company || '';
  }
  if (s.includes('year_start_date')) {
    return ctx.yearStartDate;
  }
  if (s.includes('year_end_date')) {
    return ctx.yearEndDate;
  }
  if (s.includes('current_fiscal_year') && s.includes('.slice(1)')) {
    return [ctx.yearStartDate, ctx.yearEndDate];
  }
  if (s.includes('get_fiscal_year') || s.includes('sys_defaults.fiscal_year')) {
    return ctx.fiscalYear || '';
  }
  const addMonthsMatch = s.match(/add_months\s*\([^,]+,\s*(-?\d+)\s*\)/);
  if (addMonthsMatch) {
    return addMonthsIso(ctx.today, Number(addMonthsMatch[1]));
  }
  if (s.includes('nowdate()') || s.includes('get_today()')) {
    return ctx.today;
  }
  return s;
}

export function resolveWidgetFilters(filtersJson, dynamicFiltersJson, ctx) {
  let staticFilters = null;
  let dynamicFilters = null;
  try {
    staticFilters = filtersJson ? JSON.parse(filtersJson) : null;
  } catch {
    staticFilters = null;
  }
  try {
    dynamicFilters = dynamicFiltersJson ? JSON.parse(dynamicFiltersJson) : null;
  } catch {
    dynamicFilters = null;
  }

  const hasDynamic = Array.isArray(dynamicFilters)
    ? dynamicFilters.length > 0
    : Boolean(dynamicFilters && Object.keys(dynamicFilters).length > 0);

  if (!hasDynamic) {
    return staticFilters;
  }

  if (!Array.isArray(dynamicFilters)) {
    const resolvedObj = {};
    Object.entries(dynamicFilters).forEach(([k, v]) => {
      resolvedObj[k] = evalDynamicExpression(v, ctx);
    });
    return staticFilters && !Array.isArray(staticFilters)
      ? { ...staticFilters, ...resolvedObj }
      : resolvedObj;
  }

  const resolvedArr = dynamicFilters
    .map((row) => {
      if (!Array.isArray(row)) return row;
      const copy = [...row];
      copy[3] = evalDynamicExpression(copy[3], ctx);
      return copy;
    })
    .filter((row) => !(Array.isArray(row) && row[2] === '=' && row[3] === ''));

  if (!staticFilters) return resolvedArr;
  if (Array.isArray(staticFilters)) {
    return [...staticFilters, ...resolvedArr];
  }
  return resolvedArr;
}

export async function fetchWorkspaces(force = false) {
  if (cachedWorkspaces && !force) return cachedWorkspaces;

  try {
    const res = await apiRequest('/api/resource/Workspace', {
      params: {
        fields: JSON.stringify([
          'name',
          'title',
          'label',
          'module',
          'icon',
          'parent_page',
          'sequence_id',
          'is_hidden',
          'content',
        ]),
        filters: JSON.stringify([['is_hidden', '=', 0], ['public', '=', 1]]),
        order_by: 'sequence_id asc, name asc',
        limit_page_length: 100,
      },
    });
    const list = res?.data || [];
    if (list.length > 0) {
      cachedWorkspaces = list.map((p) => ({
        name: p.name,
        title: p.title || p.label || p.name,
        label: p.label || p.title || p.name,
        slug: slugifyDesk(p.name),
        module: p.module || '',
        icon: p.icon || '',
        parent_page: p.parent_page || '',
        content: p.content || '',
      }));
      return cachedWorkspaces;
    }
  } catch {
    // Fallback to static ERP_MODULES
  }

  cachedWorkspaces = ERP_MODULES.map((m) => ({
    name: m.label,
    title: m.label,
    label: m.label,
    slug: m.id,
    module: m.label,
    fallbackRoute: m.route,
    content: '',
  }));
  return cachedWorkspaces;
}

function parseWorkspaceContent(rawContent) {
  if (!rawContent) return [];
  if (Array.isArray(rawContent)) return rawContent;
  try {
    const parsed = JSON.parse(rawContent);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function fetchWorkspacePage(workspaceNameOrSlug) {
  const list = await fetchWorkspaces();
  const targetSlug = slugifyDesk(workspaceNameOrSlug || 'home');
  const match =
    list.find(
      (w) =>
        w.slug === targetSlug ||
        w.name.toLowerCase() === String(workspaceNameOrSlug).toLowerCase()
    ) ||
    list.find((w) => w.slug === 'home') ||
    list[0];

  const pageName = match?.name || workspaceNameOrSlug || 'Home';
  let contentBlocks = parseWorkspaceContent(match?.content);

  try {
    const [desktopRes, docContentRes] = await Promise.all([
      apiRequest('/api/method/frappe.desk.desktop.get_desktop_page', {
        method: 'POST',
        body: {
          page: JSON.stringify({ name: pageName, title: match?.title || pageName }),
        },
      }),
      contentBlocks.length > 0
        ? Promise.resolve(null)
        : apiRequest(`/api/resource/Workspace/${encodeURIComponent(pageName)}`, {
            params: { fields: JSON.stringify(['name', 'content']) },
          }).catch(() => null),
    ]);
    if (contentBlocks.length === 0 && docContentRes?.data?.content) {
      contentBlocks = parseWorkspaceContent(docContentRes.data.content);
    }
    const msg = desktopRes?.message;
    if (msg && typeof msg === 'object') {
      return {
        workspace: match || { name: pageName, title: pageName, slug: targetSlug },
        contentBlocks,
        shortcuts: msg.shortcuts?.items || [],
        cards: msg.cards?.items || [],
        charts: msg.charts?.items || [],
        quickLists: msg.quick_lists?.items || [],
        numberCards: msg.number_cards?.items || [],
      };
    }
  } catch {
    // Fallback to Workspace resource
  }

  try {
    const res = await apiRequest(`/api/resource/Workspace/${encodeURIComponent(pageName)}`);
    const doc = res?.data;
    if (doc) {
      if (contentBlocks.length === 0) {
        contentBlocks = parseWorkspaceContent(doc.content);
      }
      const cards = [];
      let currentCard = null;
      (doc.links || []).forEach((l) => {
        if (l.type === 'Card Break') {
          currentCard = { label: l.label, links: [] };
          cards.push(currentCard);
        } else if (l.type === 'Link') {
          if (!currentCard) {
            currentCard = { label: doc.title || doc.name, links: [] };
            cards.push(currentCard);
          }
          currentCard.links.push({
            label: l.label || l.link_to,
            type: l.link_type,
            link_to: l.link_to,
            dependencies: l.dependencies,
          });
        }
      });

      return {
        workspace: match || { name: doc.name, title: doc.title || doc.name, slug: targetSlug },
        contentBlocks,
        shortcuts: (doc.shortcuts || []).map((s) => ({
          label: s.label || s.link_to,
          type: s.type,
          link_to: s.link_to,
          doc_view: s.doc_view,
          url: s.url,
          color: s.color,
          stats_filter: s.stats_filter,
        })),
        cards,
        charts: doc.charts || [],
        quickLists: doc.quick_lists || [],
        numberCards: doc.number_cards || [],
      };
    }
  } catch {
    // Ignore
  }

  return null;
}

const KNOWN_CUSTOM_CHART_METHODS = {
  'Stock Value by Item Group':
    'erpnext.stock.dashboard_chart_source.stock_value_by_item_group.stock_value_by_item_group.get',
  'Warehouse wise Stock Value':
    'erpnext.stock.dashboard_chart_source.warehouse_wise_stock_value.warehouse_wise_stock_value.get',
  'Account Balance Timeline':
    'erpnext.accounts.dashboard_chart_source.account_balance_timeline.account_balance_timeline.get',
};

const customChartMethodCache = { ...KNOWN_CUSTOM_CHART_METHODS };
const doctypeMetaCache = {};

async function getFieldMeta(doctype, fieldname) {
  if (!doctype || !fieldname) return null;
  try {
    if (!doctypeMetaCache[doctype]) {
      const res = await apiRequest('/api/method/frappe.desk.form.load.getdoctype', {
        params: { doctype },
      });
      const dtMeta = (res?.docs || []).find((d) => d.doctype === 'DocType' && d.name === doctype);
      doctypeMetaCache[doctype] = dtMeta?.fields || [];
    }
    return doctypeMetaCache[doctype].find((f) => f.fieldname === fieldname) || null;
  } catch {
    return null;
  }
}

export async function fetchNumberCardWidgetData(cardName, displayLabel = '') {
  const ctx = await fetchDashboardContext();
  const cardRes = await apiRequest(`/api/resource/Number Card/${encodeURIComponent(cardName)}`);
  const doc = cardRes?.data;
  if (!doc) throw new Error(`Number Card ${cardName} not found`);

  const cardType = doc.type || 'Document Type';
  const filters = resolveWidgetFilters(doc.filters_json, doc.dynamic_filters_json, ctx);

  let numericValue = 0;
  let fieldtype = 'Int';
  let currencyCode = doc.currency || ctx.currency || 'INR';

  if (cardType === 'Custom' && doc.method) {
    const res = await apiRequest(`/api/method/${doc.method}`, {
      method: 'POST',
      body: { filters: filters || {} },
    });
    const msg = res?.message;
    if (msg && typeof msg === 'object') {
      numericValue = Number(msg.value ?? 0);
      if (msg.fieldtype) fieldtype = msg.fieldtype;
    } else {
      numericValue = Number(msg ?? 0);
    }
  } else if (cardType === 'Report' && doc.report_name) {
    const res = await apiRequest('/api/method/frappe.desk.query_report.run', {
      method: 'POST',
      body: {
        report_name: doc.report_name,
        filters: filters || {},
        ignore_prepared_report: 1,
      },
    });
    const msg = res?.message || {};
    const rows = Array.isArray(msg.result) ? msg.result : [];
    const field = doc.report_field;
    const col = (msg.columns || []).find((c) => c?.fieldname === field);
    if (col?.fieldtype) fieldtype = col.fieldtype;
    const vals = rows
      .filter((r) => r && !Array.isArray(r) && r[field] !== undefined && r[field] !== null)
      .map((r) => Number(r[field] || 0));
    const fn = doc.report_function || 'Sum';
    if (fn === 'Average' && vals.length) {
      numericValue = vals.reduce((a, b) => a + b, 0) / vals.length;
    } else if (fn === 'Minimum' && vals.length) {
      numericValue = Math.min(...vals);
    } else if (fn === 'Maximum' && vals.length) {
      numericValue = Math.max(...vals);
    } else {
      numericValue = vals.reduce((a, b) => a + b, 0);
    }
  } else {
    const res = await apiRequest('/api/method/frappe.desk.doctype.number_card.number_card.get_result', {
      method: 'POST',
      body: { doc, filters: filters || [] },
    });
    numericValue = Number(res?.message ?? 0);
    if ((doc.function || 'Count') !== 'Count' && doc.aggregate_function_based_on) {
      const df = await getFieldMeta(doc.document_type, doc.aggregate_function_based_on);
      if (df?.fieldtype) fieldtype = df.fieldtype;
    }
  }

  let percentageDiff = null;
  if (cardType === 'Document Type' && Number(doc.show_percentage_stats)) {
    try {
      const diffRes = await apiRequest(
        '/api/method/frappe.desk.doctype.number_card.number_card.get_percentage_difference',
        {
          method: 'POST',
          body: { doc, filters: filters || [], result: numericValue },
        }
      );
      if (diffRes?.message !== undefined && diffRes?.message !== null && !Number.isNaN(Number(diffRes.message))) {
        percentageDiff = Number(diffRes.message);
      }
    } catch {
      percentageDiff = null;
    }
  }

  return {
    name: doc.name,
    label: displayLabel || doc.label || doc.name,
    doc,
    filters,
    value: numericValue,
    isCount: (doc.function || 'Count') === 'Count' && cardType === 'Document Type',
    fieldtype,
    currency: currencyCode,
    color: doc.color || '',
    percentageDiff,
    statsInterval: doc.stats_time_interval || 'Monthly',
  };
}

function extractFrappeErrorMsg(err) {
  const srv = err?.payload?._server_messages;
  if (srv) {
    try {
      const arr = JSON.parse(srv);
      if (Array.isArray(arr) && arr[0]) {
        const inner = JSON.parse(arr[0]);
        if (inner?.message) return String(inner.message).replace(/<[^>]+>/g, '');
      }
    } catch {
      // ignore parse issue
    }
  }
  return err?.message || '';
}

export async function fetchChartWidgetData(chartName, overrides = {}) {
  const ctx = await fetchDashboardContext();
  const res = await apiRequest(`/api/resource/Dashboard Chart/${encodeURIComponent(chartName)}`);
  const doc = res?.data;
  if (!doc) throw new Error(`Dashboard Chart ${chartName} not found`);

  const baseFilters = resolveWidgetFilters(doc.filters_json, doc.dynamic_filters_json, ctx);
  const filters = overrides.filters !== undefined ? overrides.filters : baseFilters;
  const timespan = overrides.timespan || doc.timespan || 'Last Year';
  const timeInterval = overrides.time_interval || doc.time_interval || 'Monthly';

  let chartData = null;
  let chartType = doc.type || 'Bar';
  let chartColors = doc.color ? [doc.color] : null;
  let fieldtype = doc.currency ? 'Currency' : 'Float';
  let warningMessage = '';

  try {
    if (doc.chart_type === 'Report' && doc.report_name) {
      const repRes = await apiRequest('/api/method/frappe.desk.query_report.run', {
        method: 'POST',
        body: {
          report_name: doc.report_name,
          filters: filters || {},
          ignore_prepared_report: 1,
        },
      });
      const msg = repRes?.message || {};
      const repChart = msg.chart;
      if (repChart && typeof repChart === 'object' && !Array.isArray(repChart)) {
        chartData = repChart.data || null;
        if (repChart.type) {
          chartType = repChart.type.charAt(0).toUpperCase() + repChart.type.slice(1);
        }
        if (repChart.fieldtype) fieldtype = repChart.fieldtype;
        if (Array.isArray(repChart.colors) && repChart.colors.length > 0) {
          chartColors = repChart.colors;
        }
      }
    } else if (doc.chart_type === 'Custom' && doc.source) {
      let methodPath = customChartMethodCache[doc.source];
      if (!methodPath) {
        try {
          const cfgRes = await apiRequest(
            '/api/method/frappe.desk.doctype.dashboard_chart_source.dashboard_chart_source.get_config',
            { params: { name: doc.source } }
          );
          const m = String(cfgRes?.message || '').match(/method\s*:\s*["']([^"']+)["']/);
          if (m?.[1]) {
            methodPath = m[1];
            customChartMethodCache[doc.source] = methodPath;
          }
        } catch {
          // ignore
        }
      }
      const endpoint = methodPath
        ? `/api/method/${methodPath}`
        : '/api/method/frappe.desk.doctype.dashboard_chart.dashboard_chart.get';
      const cRes = await apiRequest(endpoint, {
        method: 'POST',
        body: {
          chart_name: doc.name,
          filters: filters || {},
          refresh: overrides.refresh ? 1 : 0,
          time_interval: timeInterval,
          timespan,
        },
      });
      chartData = cRes?.message || null;
    } else {
      const gRes = await apiRequest(
        '/api/method/frappe.desk.doctype.dashboard_chart.dashboard_chart.get',
        {
          method: 'POST',
          body: {
            chart_name: doc.name,
            filters: filters || [],
            refresh: overrides.refresh ? 1 : 0,
            time_interval: doc.timeseries ? timeInterval : null,
            timespan: doc.timeseries ? timespan : null,
          },
        }
      );
      chartData = gRes?.message || null;
    }
  } catch (err) {
    warningMessage = extractFrappeErrorMsg(err) || "This chart couldn't load";
  }

  let customOptions = {};
  if (doc.custom_options) {
    try {
      customOptions = JSON.parse(doc.custom_options) || {};
      if (customOptions.type) {
        chartType = customOptions.type.charAt(0).toUpperCase() + customOptions.type.slice(1);
      }
    } catch {
      customOptions = {};
    }
  }

  return {
    name: doc.name,
    title: doc.chart_name || doc.name,
    doc,
    chartType,
    colors: Array.isArray(customOptions.colors) && customOptions.colors.length ? customOptions.colors : chartColors,
    fieldtype,
    currency: doc.currency || ctx.currency || 'INR',
    isCount: doc.chart_type === 'Count' || (doc.chart_type === 'Group By' && doc.group_by_type === 'Count'),
    filters,
    timespan,
    timeInterval,
    customOptions,
    data: chartData,
    warningMessage,
    emptyStateMessage: doc.empty_state_message || 'No data yet',
    lastSyncedOn: doc.last_synced_on || null,
  };
}

export async function fetchNotifications(limit = 15) {
  try {
    const res = await apiRequest('/api/resource/Notification Log', {
      params: {
        fields: JSON.stringify(['name', 'subject', 'email_content', 'document_type', 'document_name', 'read', 'creation']),
        order_by: 'creation desc',
        limit_page_length: limit,
      },
    });
    return res?.data || [];
  } catch {
    return [];
  }
}

export async function runGlobalSearch(text, limit = 15) {
  const q = String(text || '').trim();
  if (!q) return [];
  try {
    const res = await apiRequest('/api/method/frappe.utils.global_search.search', {
      params: { text: q, start: 0, limit },
    });
    const list = res?.message || res || [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
