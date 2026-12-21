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
          'public',
          'for_user',
          'is_standard',
          'content',
        ]),
        filters: JSON.stringify([['is_hidden', '=', 0]]),
        order_by: 'sequence_id asc, name asc',
        limit_page_length: 120,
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
        public: Number(p.public ?? 1),
        for_user: p.for_user || '',
        standard: Number(p.is_standard || 0),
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

function buildHomeWorkspaceFallback() {
  const shortcuts = [
    { label: 'New Sales Invoice', type: 'DocType', link_to: 'Sales Invoice', doc_view: 'New' },
    { label: 'New Purchase Invoice', type: 'DocType', link_to: 'Purchase Invoice', doc_view: 'New' },
    { label: 'New Payment Entry', type: 'DocType', link_to: 'Payment Entry', doc_view: 'New' },
    { label: 'New Journal Entry', type: 'DocType', link_to: 'Journal Entry', doc_view: 'New' },
    { label: 'New Customer', type: 'DocType', link_to: 'Customer', doc_view: 'New' },
    { label: 'New Item', type: 'DocType', link_to: 'Item', doc_view: 'New' },
  ];
  const charts = [
    { chart_name: 'Profit and Loss', label: 'Profit and Loss', width: 'Half' },
    { chart_name: 'Bank Balance', label: 'Bank Balance', width: 'Half' },
  ];
  const midNumberCards = [
    { number_card_name: 'Sales Invoiced', label: 'Sales Invoiced' },
    { number_card_name: 'Payments Received', label: 'Payments Received' },
    { number_card_name: 'Purchases Billed', label: 'Purchases Billed' },
    { number_card_name: 'Payments Made', label: 'Payments Made' },
    { number_card_name: 'Orders to Deliver', label: 'Orders to Deliver' },
    { number_card_name: 'Orders to Bill', label: 'Orders to Bill' },
    { number_card_name: 'Purchases to Receive', label: 'Purchases to Receive' },
    { number_card_name: 'Purchases to Bill', label: 'Purchases to Bill' },
    { number_card_name: 'Active Customers', label: 'Active Customers' },
    { number_card_name: 'Active Suppliers', label: 'Active Suppliers' },
    { number_card_name: 'Total Active Items', label: 'Total Active Items' },
    { number_card_name: 'Total Stock Value', label: 'Total Stock Value' },
  ];
  const quickLists = [
    {
      label: 'Overdue Sales Invoices',
      document_type: 'Sales Invoice',
      quick_list_filter: '[["Sales Invoice","status","=","Overdue"]]',
    },
    {
      label: 'Open ToDos',
      document_type: 'ToDo',
      quick_list_filter: '[["ToDo","status","=","Open"]]',
    },
  ];
  const bottomNumberCards = [
    { number_card_name: 'Users', label: 'Users' },
    { number_card_name: 'Error Logs', label: 'Error Logs' },
    { number_card_name: 'Failed Scheduled Jobs', label: 'Failed Scheduled Jobs' },
  ];

  const contentBlocks = [
    ...shortcuts.map((s, idx) => ({ id: `home-sc-${idx}`, type: 'shortcut', data: { shortcut_name: s.label, col: 4 } })),
    ...charts.map((c, idx) => ({ id: `home-ch-${idx}`, type: 'chart', data: { chart_name: c.chart_name, col: 6 } })),
    ...midNumberCards.map((n, idx) => ({ id: `home-nc-${idx}`, type: 'number_card', data: { number_card_name: n.label, col: 3 } })),
    ...quickLists.map((q, idx) => ({ id: `home-ql-${idx}`, type: 'quick_list', data: { quick_list_name: q.label, col: 6 } })),
    ...bottomNumberCards.map((n, idx) => ({ id: `home-sys-${idx}`, type: 'number_card', data: { number_card_name: n.label, col: 4 } })),
  ];

  return {
    workspace: { name: 'Home', title: 'Home', label: 'Home', slug: 'home', module: 'Setup' },
    contentBlocks,
    shortcuts,
    cards: [],
    charts,
    quickLists,
    numberCards: [...midNumberCards, ...bottomNumberCards],
  };
}

export async function fetchWorkspacePage(workspaceNameOrSlug) {
  const list = await fetchWorkspaces();
  const targetSlug = slugifyDesk(workspaceNameOrSlug || 'home');
  const match =
    list.find(
      (w) =>
        w.slug === targetSlug ||
        w.name.toLowerCase() === String(workspaceNameOrSlug).toLowerCase()
    ) || null;

  const pageName = match?.name || (targetSlug === 'home' ? 'Home' : workspaceNameOrSlug || 'Home');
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
    const hasServerWidgets =
      msg &&
      typeof msg === 'object' &&
      ((msg.charts?.items?.length || 0) > 0 ||
        (msg.number_cards?.items?.length || 0) > 0 ||
        (msg.shortcuts?.items?.length || 0) > 0 ||
        (msg.cards?.items?.length || 0) > 0);
    if (hasServerWidgets) {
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

      const hasResourceWidgets =
        contentBlocks.length > 0 ||
        (doc.shortcuts?.length || 0) > 0 ||
        (doc.charts?.length || 0) > 0 ||
        (doc.number_cards?.length || 0) > 0 ||
        cards.length > 0;

      if (hasResourceWidgets) {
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
    }
  } catch {
    // Ignore
  }

  if (targetSlug === 'home') {
    return buildHomeWorkspaceFallback();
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
const reportScriptCache = {};
let cachedChartConfigMap = null;
let cachedChartConfigLoadedAt = 0;

export function clearWorkspaceCaches() {
  cachedWorkspaces = null;
}

export async function fetchDashboardChartSettings(force = false) {
  if (!force && cachedChartConfigMap && Date.now() - cachedChartConfigLoadedAt < 20000) {
    return cachedChartConfigMap;
  }
  try {
    const res = await apiRequest('/api/method/frappe.client.get_list', {
      params: {
        doctype: 'Dashboard Settings',
        fields: JSON.stringify(['name', 'chart_config']),
        limit_page_length: 1,
      },
    });
    const row = Array.isArray(res?.message) ? res.message[0] : null;
    const parsed = row?.chart_config ? JSON.parse(row.chart_config) : {};
    cachedChartConfigMap = parsed && typeof parsed === 'object' ? parsed : {};
    cachedChartConfigLoadedAt = Date.now();
    return cachedChartConfigMap;
  } catch {
    cachedChartConfigMap = cachedChartConfigMap || {};
    return cachedChartConfigMap;
  }
}

export async function saveDashboardChartConfig(chartName, config = {}, reset = false) {
  if (!chartName) return null;
  const payloadConfig = reset ? {} : config;
  const res = await apiRequest(
    '/api/method/frappe.desk.doctype.dashboard_settings.dashboard_settings.save_chart_config',
    {
      method: 'POST',
      body: {
        reset: reset ? 1 : 0,
        config: JSON.stringify(payloadConfig),
        chart_name: chartName,
      },
    }
  );
  if (!cachedChartConfigMap) cachedChartConfigMap = {};
  if (reset) {
    delete cachedChartConfigMap[chartName];
  } else {
    cachedChartConfigMap[chartName] = {
      ...(cachedChartConfigMap[chartName] || {}),
      ...payloadConfig,
    };
  }
  cachedChartConfigLoadedAt = Date.now();
  return res?.message ?? true;
}

export async function getDoctypeFieldsMeta(doctype) {
  if (!doctype) return [];
  try {
    if (!doctypeMetaCache[doctype]) {
      const res = await apiRequest('/api/method/frappe.desk.form.load.getdoctype', {
        params: { doctype },
      });
      const dtMeta = (res?.docs || []).find((d) => d.doctype === 'DocType' && d.name === doctype);
      doctypeMetaCache[doctype] = dtMeta?.fields || [];
    }
    return doctypeMetaCache[doctype];
  } catch {
    return [];
  }
}

async function getFieldMeta(doctype, fieldname) {
  if (!doctype || !fieldname) return null;
  const fields = await getDoctypeFieldsMeta(doctype);
  return fields.find((f) => f.fieldname === fieldname) || null;
}

function stripJsComments(code = '') {
  let out = '';
  let quote = '';
  let esc = false;
  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    const next = code[i + 1];
    if (quote) {
      out += ch;
      if (esc) {
        esc = false;
      } else if (ch === '\\') {
        esc = true;
      } else if (ch === quote) {
        quote = '';
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      out += ch;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < code.length && code[i] !== '\n') i += 1;
      out += '\n';
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < code.length && !(code[i] === '*' && code[i + 1] === '/')) i += 1;
      i += 1;
      out += ' ';
      continue;
    }
    out += ch;
  }
  return out;
}

function extractBalanced(src, openIdx, openChar = '[', closeChar = ']') {
  let depth = 0;
  let quote = '';
  let esc = false;
  for (let i = openIdx; i < src.length; i += 1) {
    const ch = src[i];
    if (quote) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === openChar) depth += 1;
    else if (ch === closeChar) {
      depth -= 1;
      if (depth === 0) return src.slice(openIdx, i + 1);
    }
  }
  return '';
}

function splitTopLevelObjects(arraySource) {
  const inner = arraySource.trim().replace(/^\[/, '').replace(/\]$/, '');
  const objs = [];
  let i = 0;
  while (i < inner.length) {
    if (inner[i] === '{') {
      const chunk = extractBalanced(inner, i, '{', '}');
      if (!chunk) break;
      objs.push(chunk);
      i += chunk.length;
    } else {
      i += 1;
    }
  }
  return objs;
}

function splitTopLevelProps(objSource) {
  const body = objSource.trim().replace(/^\{/, '').replace(/\}$/, '');
  const props = [];
  let cur = '';
  let quote = '';
  let esc = false;
  let parenDepth = 0;
  let braceDepth = 0;
  let bracketDepth = 0;
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (quote) {
      cur += ch;
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '(') parenDepth += 1;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '{') braceDepth += 1;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
    else if (ch === '[') bracketDepth += 1;
    else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);

    if (ch === ',' && parenDepth === 0 && braceDepth === 0 && bracketDepth === 0) {
      if (cur.trim()) props.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) props.push(cur.trim());
  return props;
}

function decodeJsLiteralValue(rawVal, ctx) {
  const val = String(rawVal || '').trim();
  if (!val) return '';

  // Unwrap __("Label") or __('Label')
  const transMatch = val.match(/^__\s*\(\s*(['"`])([\s\S]*)\1(?:\s*,[\s\S]*)?\)$/);
  if (transMatch) {
    return transMatch[2];
  }

  // Quoted literal string
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'")) ||
    (val.startsWith('`') && val.endsWith('`'))
  ) {
    return val
      .slice(1, -1)
      .replace(/\\n/g, '\n')
      .replace(/\\'/g, "'")
      .replace(/\\"/g, '"');
  }

  // Array literal e.g. ["To Bill", "To Deliver"]
  if (val.startsWith('[') && val.endsWith(']')) {
    const inner = val.slice(1, -1).trim();
    if (!inner) return [];
    const items = [];
    let part = '';
    let q = '';
    let esc = false;
    for (let i = 0; i < inner.length; i += 1) {
      const ch = inner[i];
      if (q) {
        part += ch;
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === q) q = '';
      } else if (ch === '"' || ch === "'") {
        q = ch;
        part += ch;
      } else if (ch === ',') {
        if (part.trim()) items.push(decodeJsLiteralValue(part, ctx));
        part = '';
      } else {
        part += ch;
      }
    }
    if (part.trim()) items.push(decodeJsLiteralValue(part, ctx));
    return items;
  }

  if (val === 'true') return true;
  if (val === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(val)) return Number(val);

  if (val.includes('month_start')) return `${ctx.today.slice(0, 7)}-01`;
  if (val.includes('year_start')) return ctx.yearStartDate;
  if (val.includes('year_end')) return ctx.yearEndDate;
  if (val.includes('sys_defaults.company') || val.includes('get_default("company")')) {
    return ctx.company || '';
  }

  const evaled = evalDynamicExpression(val, ctx);
  if (evaled !== val) return evaled;
  if (val.startsWith('frappe.') || val.startsWith('erpnext.') || val.includes('=>') || val.startsWith('function')) {
    return '';
  }
  return val;
}

export function parseReportFiltersFromScript(scriptText, ctx) {
  if (!scriptText || typeof scriptText !== 'string') return [];
  const clean = stripJsComments(scriptText);
  const match = clean.match(/\bfilters\s*:\s*\[/);
  if (!match) return [];

  const bracketIdx = clean.indexOf('[', match.index);
  const arrSrc = extractBalanced(clean, bracketIdx, '[', ']');
  if (!arrSrc) return [];

  const rawObjects = splitTopLevelObjects(arrSrc);
  const fields = [];

  for (const objSrc of rawObjects) {
    const props = splitTopLevelProps(objSrc);
    const parsed = {};
    for (const prop of props) {
      const colonIdx = prop.indexOf(':');
      if (colonIdx === -1) continue;
      const key = prop
        .slice(0, colonIdx)
        .trim()
        .replace(/^['"]|['"]$/g, '');
      const rawValue = prop.slice(colonIdx + 1).trim();
      if (!key) continue;
      parsed[key] = decodeJsLiteralValue(rawValue, ctx);
    }
    if (parsed.fieldname) {
      fields.push({
        fieldname: String(parsed.fieldname),
        label: String(parsed.label || parsed.fieldname),
        fieldtype: String(parsed.fieldtype || 'Data'),
        options: parsed.options ?? '',
        default: parsed.default ?? '',
        reqd: Boolean(parsed.reqd),
        hidden: Boolean(parsed.hidden),
      });
    }
  }
  return fields;
}

function inferFilterFieldsFromValues(filtersObj = {}) {
  if (!filtersObj || Array.isArray(filtersObj) || typeof filtersObj !== 'object') return [];
  return Object.entries(filtersObj).map(([k, v]) => {
    const lower = k.toLowerCase();
    let fieldtype = 'Data';
    let options = '';
    if (Array.isArray(v)) {
      fieldtype = 'MultiSelectList';
      options = v;
    } else if (typeof v === 'boolean' || lower.startsWith('group_by') || lower.startsWith('show_')) {
      fieldtype = 'Check';
    } else if (lower.includes('date')) {
      fieldtype = 'Date';
    } else if (lower === 'company') {
      fieldtype = 'Link';
      options = 'Company';
    } else if (lower === 'warehouse') {
      fieldtype = 'Link';
      options = 'Warehouse';
    } else if (lower === 'customer') {
      fieldtype = 'Link';
      options = 'Customer';
    } else if (lower === 'supplier') {
      fieldtype = 'Link';
      options = 'Supplier';
    } else if (lower === 'item_code' || lower === 'item') {
      fieldtype = 'Link';
      options = 'Item';
    }
    const label = k
      .split('_')
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
      .join(' ');
    return {
      fieldname: k,
      label,
      fieldtype,
      options,
      default: v,
      reqd: false,
      hidden: false,
    };
  });
}

export async function fetchChartFilterSchema(chartDoc, currentFilters) {
  const ctx = await fetchDashboardContext();
  if (!chartDoc) return { mode: 'none', fields: [] };

  if (
    chartDoc.report_name === 'Profit and Loss Statement' ||
    chartDoc.chart_name === 'Profit and Loss' ||
    chartDoc.name === 'Profit and Loss'
  ) {
    const fy = ctx.fiscalYear || `${ctx.today.slice(0, 4)}-${Number(ctx.today.slice(0, 4)) + 1}`;
    return {
      mode: 'report',
      dividerBefore: 'project',
      hasMidSetButton: true,
      fields: [
        { fieldname: 'company', label: 'Company', fieldtype: 'Link', options: 'Company', default: ctx.company, reqd: true },
        { fieldname: 'finance_book', label: 'Finance Book', fieldtype: 'Link', options: 'Finance Book', default: '' },
        { fieldname: 'filter_based_on', label: 'Filter Based On', fieldtype: 'Select', options: 'Fiscal Year\nDate Range', default: 'Fiscal Year', reqd: true },
        { fieldname: 'from_fiscal_year', label: 'Start Year', fieldtype: 'Link', options: 'Fiscal Year', default: fy, reqd: true },
        { fieldname: 'to_fiscal_year', label: 'End Year', fieldtype: 'Link', options: 'Fiscal Year', default: fy, reqd: true },
        { fieldname: 'periodicity', label: 'Periodicity', fieldtype: 'Select', options: 'Monthly\nQuarterly\nHalf-Yearly\nYearly', default: 'Yearly', reqd: true },
        { fieldname: 'presentation_currency', label: 'Currency', fieldtype: 'Link', options: 'Currency', default: '' },
        { fieldname: 'project', label: 'Project', fieldtype: 'Link', options: 'Project', default: '' },
        { fieldname: 'group_by_dimension', label: 'Group by Dimension', fieldtype: 'Select', options: '\nCost Center\nProject', default: '' },
        { fieldname: 'report_template', label: 'Report Template', fieldtype: 'Link', options: 'Report Template', default: '' },
        { fieldname: 'selected_view', label: 'Select View', fieldtype: 'Select', options: 'Report View\nGrowth View\nMargin View', default: 'Report View', reqd: true },
        { fieldname: 'accumulated_values', label: 'Accumulated Values', fieldtype: 'Check', default: 0 },
        { fieldname: 'include_default_book_entries', label: 'Include Default FB Entries', fieldtype: 'Check', default: 1 },
        { fieldname: 'show_zero_values', label: 'Show zero values', fieldtype: 'Check', default: 0 },
      ],
    };
  }

  if (chartDoc.chart_type !== 'Report' && chartDoc.chart_type !== 'Custom' && chartDoc.document_type) {
    const fields = await getDoctypeFieldsMeta(chartDoc.document_type);
    return { mode: 'doctype', doctype: chartDoc.document_type, fields };
  }

  let scriptFields = [];
  if (chartDoc.chart_type === 'Report' && chartDoc.report_name) {
    try {
      let msg = reportScriptCache[chartDoc.report_name];
      if (!msg) {
        const res = await apiRequest('/api/method/frappe.desk.query_report.get_script', {
          params: { report_name: chartDoc.report_name },
        });
        msg = res?.message || {};
        reportScriptCache[chartDoc.report_name] = msg;
      }
      if (Array.isArray(msg.filters) && msg.filters.length > 0) {
        scriptFields = msg.filters.filter((f) => f?.fieldname);
      } else if (msg.script) {
        scriptFields = parseReportFiltersFromScript(msg.script, ctx);
      }
    } catch {
      scriptFields = [];
    }
  } else if (chartDoc.chart_type === 'Custom' && chartDoc.source) {
    try {
      const cfgRes = await apiRequest(
        '/api/method/frappe.desk.doctype.dashboard_chart_source.dashboard_chart_source.get_config',
        { params: { name: chartDoc.source } }
      );
      scriptFields = parseReportFiltersFromScript(String(cfgRes?.message || ''), ctx);
    } catch {
      scriptFields = [];
    }
  }

  if (scriptFields.length === 0 && currentFilters && !Array.isArray(currentFilters)) {
    scriptFields = inferFilterFieldsFromValues(currentFilters);
  }

  return { mode: 'report', fields: scriptFields };
}

export async function getAssignableModules() {
  const res = await apiRequest('/api/method/frappe.desk.doctype.workspace.workspace.get_assignable_modules');
  return Array.isArray(res?.message) ? res.message : [];
}

export async function getManageableWorkspaces() {
  const res = await apiRequest('/api/method/frappe.desk.doctype.workspace.workspace.get_manageable_workspaces');
  return Array.isArray(res?.message) ? res.message : [];
}

export async function getWorkspaceSettingsApi(name) {
  const res = await apiRequest('/api/method/frappe.desk.doctype.workspace.workspace.get_workspace_settings', {
    params: { name },
  });
  return res?.message || null;
}

export async function createWorkspacePage(newPage) {
  const res = await apiRequest('/api/method/frappe.desk.doctype.workspace.workspace.new_page', {
    method: 'POST',
    body: { new_page: JSON.stringify(newPage) },
  });
  clearWorkspaceCaches();
  return res?.message || null;
}

export async function saveWorkspaceLayout({ name, public: isPublic = 1, blocks = [], newWidgets = {} }) {
  const res = await apiRequest('/api/method/frappe.desk.doctype.workspace.workspace.save_page', {
    method: 'POST',
    body: {
      name,
      public: isPublic ? 1 : 0,
      new_widgets: newWidgets,
      blocks: JSON.stringify(blocks),
    },
  });
  clearWorkspaceCaches();
  return res?.message ?? true;
}

export async function updateWorkspaceSettingsApi({ name, title, icon, access, roles = [], module }) {
  const res = await apiRequest('/api/method/frappe.desk.doctype.workspace.workspace.update_workspace_settings', {
    method: 'POST',
    body: { name, title, icon, access, roles, module },
  });
  clearWorkspaceCaches();
  return res?.message || null;
}

export async function deleteWorkspacePage(name) {
  const res = await apiRequest('/api/method/frappe.desk.doctype.workspace.workspace.delete_page', {
    method: 'POST',
    body: { name },
  });
  clearWorkspaceCaches();
  return res?.message || null;
}

export async function resetWorkspaceCustomization(workspaceName) {
  const res = await apiRequest(
    '/api/method/frappe.desk.doctype.custom_workspace.custom_workspace.reset_workspace_customization',
    {
      method: 'POST',
      body: { workspace: workspaceName },
    }
  );
  clearWorkspaceCaches();
  return res?.message ?? true;
}

export async function fetchNumberCardWidgetData(cardName, displayLabel = '') {
  const ctx = await fetchDashboardContext();
  let doc = null;
  try {
    const cardRes = await apiRequest(`/api/resource/Number Card/${encodeURIComponent(cardName)}`);
    doc = cardRes?.data || null;
  } catch {
    const targetLabel = displayLabel || cardName;
    const foundRes = await apiRequest('/api/resource/Number Card', {
      params: {
        fields: JSON.stringify(['name']),
        filters: JSON.stringify([['label', '=', targetLabel]]),
        limit_page_length: 1,
      },
    }).catch(() => null);
    const matchedName = foundRes?.data?.[0]?.name;
    if (matchedName) {
      const cardRes2 = await apiRequest(`/api/resource/Number Card/${encodeURIComponent(matchedName)}`).catch(() => null);
      doc = cardRes2?.data || null;
    }
  }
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
  const [ctx, res, savedChartMap] = await Promise.all([
    fetchDashboardContext(),
    apiRequest(`/api/resource/Dashboard Chart/${encodeURIComponent(chartName)}`),
    overrides.ignoreSavedConfig ? Promise.resolve({}) : fetchDashboardChartSettings(),
  ]);
  const doc = res?.data;
  if (!doc) throw new Error(`Dashboard Chart ${chartName} not found`);

  const savedCfg = savedChartMap?.[doc.name] || savedChartMap?.[chartName] || {};
  const baseFilters = resolveWidgetFilters(doc.filters_json, doc.dynamic_filters_json, ctx);
  const filters =
    overrides.filters !== undefined
      ? overrides.filters
      : savedCfg.filters !== undefined && savedCfg.filters !== null
        ? savedCfg.filters
        : baseFilters;
  const timespan = overrides.timespan || savedCfg.timespan || doc.timespan || 'Last Year';
  const timeInterval =
    overrides.time_interval || savedCfg.time_interval || doc.time_interval || 'Monthly';
  const hasUserConfig = Boolean(
    overrides.filters !== undefined ||
      (savedCfg && (savedCfg.filters !== undefined || savedCfg.timespan || savedCfg.time_interval))
  );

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
    hasUserConfig,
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
