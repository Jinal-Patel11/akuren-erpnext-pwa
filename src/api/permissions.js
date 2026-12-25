import { apiRequest, buildApiUrl } from './client';

/**
 * Extracts window.frappe.boot JSON embedded in Desk HTML (/frappe-home -> /).
 */
export function extractFrappeBoot(html) {
  if (!html || typeof html !== 'string') return null;
  const marker = 'frappe.boot';
  const idx = html.indexOf(marker);
  if (idx === -1) return null;

  const eqIdx = html.indexOf('=', idx);
  if (eqIdx === -1) return null;

  const braceStart = html.indexOf('{', eqIdx);
  if (braceStart === -1) return null;

  // Try fast single-line parse first (standard Frappe v16 format)
  const lineEnd = html.indexOf('\n', braceStart);
  const candidateLine = (lineEnd === -1 ? html.slice(braceStart) : html.slice(braceStart, lineEnd))
    .trim()
    .replace(/;+\s*$/, '');
  try {
    return JSON.parse(candidateLine);
  } catch {
    // Fallback brace-balanced extraction
  }

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = braceStart; i < html.length; i += 1) {
    const ch = html[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(braceStart, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

export const MODULE_FRAPPE_MAP = {
  // ERPNext App Modules
  setup: {
    appGroup: 'erpnext',
    sidebarKey: 'Setup',
    frappeModules: [
      'Setup',
      'Core',
      'Akuren ERP',
      'Email',
      'Printing',
      'Data',
      'Integrations',
      'ERPNext Integrations',
      'Communication',
      'Bulk Transaction',
      'EDI',
      'Regional',
      'Telephony',
      'Utilities',
      'Desk',
    ],
  },
  accounts: {
    appGroup: 'erpnext',
    sidebarKey: 'Accounts',
    frappeModules: ['Accounts', 'Regional', 'EDI'],
  },
  selling: {
    appGroup: 'erpnext',
    sidebarKey: 'Selling',
    frappeModules: ['Selling', 'CRM'],
  },
  buying: {
    appGroup: 'erpnext',
    sidebarKey: 'Buying',
    frappeModules: ['Buying'],
  },
  stock: {
    appGroup: 'erpnext',
    sidebarKey: 'Stock',
    frappeModules: ['Stock'],
  },
  manufacturing: {
    appGroup: 'erpnext',
    sidebarKey: 'Manufacturing',
    frappeModules: ['Manufacturing', 'Subcontracting'],
  },
  projects: {
    appGroup: 'erpnext',
    sidebarKey: 'Projects',
    frappeModules: ['Projects'],
  },
  assets: {
    appGroup: 'erpnext',
    sidebarKey: 'Assets',
    frappeModules: ['Assets'],
  },
  quality: {
    appGroup: 'erpnext',
    sidebarKey: 'Quality',
    frappeModules: ['Quality Management', 'Maintenance'],
  },
  crm: {
    appGroup: 'erpnext',
    sidebarKey: 'CRM',
    frappeModules: ['CRM', 'Maintenance'],
  },
  support: {
    appGroup: 'erpnext',
    sidebarKey: 'Support',
    frappeModules: ['Support', 'Maintenance'],
  },
  portal: {
    appGroup: 'erpnext',
    sidebarKey: 'Portal',
    frappeModules: ['Portal', 'Website'],
  },
  // Frappe Framework Modules
  build: {
    appGroup: 'framework',
    sidebarKey: 'Build',
    frappeModules: ['Build', 'Custom', 'Core', 'Desk', 'Akuren ERP'],
  },
  studio: {
    appGroup: 'framework',
    sidebarKey: 'Studio',
    frappeModules: ['Studio'],
  },
  flow: {
    appGroup: 'framework',
    sidebarKey: 'Flow',
    frappeModules: ['Flow'],
  },
  users: {
    appGroup: 'framework',
    sidebarKey: 'Users',
    frappeModules: ['Users', 'Core'],
  },
  email: {
    appGroup: 'framework',
    sidebarKey: 'Email',
    frappeModules: ['Email', 'Communication'],
  },
  website: {
    appGroup: 'framework',
    sidebarKey: 'Website',
    frappeModules: ['Website', 'Portal'],
  },
  data: {
    appGroup: 'framework',
    sidebarKey: 'Data',
    frappeModules: ['Data', 'Bulk Transaction', 'Utilities'],
  },
  workflow: {
    appGroup: 'framework',
    sidebarKey: 'Workflow',
    frappeModules: ['Workflow'],
  },
  printing: {
    appGroup: 'framework',
    sidebarKey: 'Printing',
    frappeModules: ['Printing'],
  },
  integrations: {
    appGroup: 'framework',
    sidebarKey: 'Integrations',
    frappeModules: ['Integrations', 'ERPNext Integrations', 'Telephony', 'Communication'],
  },
  contacts: {
    appGroup: 'framework',
    sidebarKey: 'Contacts',
    frappeModules: ['Contacts'],
  },
  automation: {
    appGroup: 'framework',
    sidebarKey: 'Automation',
    frappeModules: ['Automation'],
  },
  geo: {
    appGroup: 'framework',
    sidebarKey: 'Geo',
    frappeModules: ['Geo'],
  },
  system: {
    appGroup: 'framework',
    sidebarKey: 'System',
    frappeModules: ['System', 'Core', 'Utilities', 'Desk'],
  },
};

export const DOCTYPE_PWA_ROUTES = {
  Item: '/parts',
  Warehouse: '/warehouses',
  'Stock Entry': '/stock',
  'Stock Reconciliation': '/stock/count',
};

export const FRAPPE_ICON_TO_LUCIDE = {
  house: 'Home',
  home: 'Home',
  'chart-column': 'LayoutDashboard',
  'bar-chart': 'BarChart3',
  package: 'Package',
  warehouse: 'Boxes',
  'file-text': 'FileText',
  'arrow-left-right': 'ArrowLeftRight',
  truck: 'Truck',
  receipt: 'Receipt',
  scale: 'Scale',
  wrench: 'Wrench',
  layers: 'Layers',
  database: 'Database',
  settings: 'Settings',
  users: 'Users',
  building: 'Building2',
  'shopping-cart': 'ShoppingCart',
  'shopping-bag': 'ShoppingBag',
  factory: 'Factory',
  shield: 'ShieldCheck',
  printer: 'Printer',
  mail: 'Mail',
  plug: 'Plug',
  'clipboard-check': 'ClipboardCheck',
  tag: 'Tag',
  code: 'Code2',
  'git-branch': 'GitBranch',
  workflow: 'Workflow',
  globe: 'Globe',
  sliders: 'SlidersHorizontal',
  calendar: 'Calendar',
  cpu: 'Cpu',
  activity: 'Activity',
  book: 'BookOpen',
  folder: 'FolderOpen',
  zap: 'Zap',
  'map-pin': 'MapPin',
  link: 'Link2',
  repeat: 'Repeat',
  headset: 'Headset',
  handshake: 'HeartHandshake',
  sparkles: 'Sparkles',
  flame: 'Flame',
};

const GROUP_ICON_MAP = {
  Reports: 'BarChart3',
  Tools: 'Wrench',
  'Serial & Batch': 'Layers',
  Setup: 'Database',
  Organization: 'Building2',
  Access: 'ShieldCheck',
  Printing: 'Printer',
  Email: 'Mail',
  Data: 'Database',
  Integrations: 'Plug',
  Settings: 'Settings',
  Transactions: 'FileText',
  Masters: 'Package',
  Customization: 'SlidersHorizontal',
  Scripting: 'Code2',
  Views: 'LayoutDashboard',
  Desk: 'Monitor',
  Modules: 'Boxes',
  Packages: 'Package',
  Agents: 'Bot',
  Knowledge: 'FileText',
  Conversations: 'Mail',
  Configuration: 'Settings',
  Google: 'Globe',
  Authentication: 'ShieldCheck',
  Naming: 'Tag',
  Jobs: 'Clock',
  Logs: 'FileText',
  Profiles: 'Users',
  Permissions: 'ShieldCheck',
  Customize: 'SlidersHorizontal',
  'Sales Pipeline': 'HeartHandshake',
  Campaign: 'Mail',
  'Value Changes': 'SlidersHorizontal',
  Maintenance: 'Wrench',
  'Meetings & Feedback': 'Users',
  Subcontracting: 'ShoppingBag',
};

function slugify(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function createEmptyPermissions() {
  return {
    loaded: false,
    email: '',
    isAdmin: false,
    roles: [],
    allowModules: [],
    dockErpnext: [],
    dockFrappe: [],
    appDocks: {},
    moduleSidebars: {},
    singleTypes: new Set(),
    canRead: new Set(),
    canCreate: new Set(),
    canWrite: new Set(),
    canDelete: new Set(),
    canSubmit: new Set(),
    canCancel: new Set(),
    canExport: new Set(),
    canPrint: new Set(),
    canGetReport: new Set(),
    userPermissions: {},
    defaultWorkspace: '',
    userInfo: {},
    abbr: '',
    fullName: '',
    userImage: '',
  };
}

/**
 * Fetches live Frappe boot & permission matrix for the currently logged-in user.
 */
export async function fetchUserPermissions(email) {
  if (!email || email === 'Guest') {
    return createEmptyPermissions();
  }

  let boot = null;
  for (const bootPath of ['/frappe-desk', '/frappe-home']) {
    try {
      const res = await fetch(buildApiUrl(bootPath), {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
      });
      if (res.ok) {
        const html = await res.text();
        const extracted = extractFrappeBoot(html);
        if (extracted?.user) {
          boot = extracted;
          break;
        }
      }
    } catch {
      // Try next endpoint
    }
  }

  if (boot?.user) {
    const userBoot = boot.user;
    const info = boot.user_info?.[email] || boot.user_info?.[userBoot.name] || {};
    const appDocks = {};
    if (Array.isArray(boot.app_data)) {
      boot.app_data.forEach((appItem) => {
        if (appItem?.app_name && Array.isArray(appItem.dock)) {
          appDocks[appItem.app_name] = appItem.dock;
        }
      });
    }
    return {
      loaded: true,
      email: userBoot.name || email,
      isAdmin: (userBoot.name || email) === 'Administrator',
      roles: Array.isArray(userBoot.roles) ? userBoot.roles : [],
      allowModules: Array.isArray(userBoot.allow_modules) ? userBoot.allow_modules : [],
      dockErpnext: Array.isArray(boot.dock?.erpnext) ? boot.dock.erpnext : [],
      dockFrappe: Array.isArray(boot.dock?.frappe) ? boot.dock.frappe : [],
      appDocks,
      moduleSidebars: boot.module_sidebars || {},
      singleTypes: new Set(boot.single_types || []),
      canRead: new Set(userBoot.can_read || []),
      canCreate: new Set(userBoot.can_create || []),
      canWrite: new Set(userBoot.can_write || []),
      canDelete: new Set(userBoot.can_delete || []),
      canSubmit: new Set(userBoot.can_submit || []),
      canCancel: new Set(userBoot.can_cancel || []),
      canExport: new Set(userBoot.can_export || []),
      canPrint: new Set(userBoot.can_print || []),
      canGetReport: new Set(userBoot.can_get_report || []),
      userPermissions: userBoot.user_permissions || {},
      defaultWorkspace: userBoot.default_workspace?.name || '',
      userInfo: boot.user_info || {},
      abbr: info.abbr || '',
      fullName: info.fullname || '',
      userImage: info.image || '',
    };
  }

  // Fallback for Portal-only users or environments where /frappe-home lacks boot HTML
  let roles = [];
  let allowModules = [];
  let fullName = '';
  let userImage = '';

  try {
    const rolesRes = await apiRequest('/api/method/frappe.core.doctype.user.user.get_current_user_roles');
    if (Array.isArray(rolesRes?.message)) {
      roles = rolesRes.message;
    }
  } catch {
    // Ignore
  }

  try {
    const [userRes, modsRes] = await Promise.all([
      apiRequest(`/api/resource/User/${encodeURIComponent(email)}`),
      apiRequest('/api/resource/Module%20Def', {
        params: { fields: JSON.stringify(['name']), limit_page_length: 100 },
      }).catch(() => ({ data: [] })),
    ]);
    const userDoc = userRes?.data;
    if (userDoc) {
      fullName = userDoc.full_name || '';
      userImage = userDoc.user_image || '';
      const blocked = new Set((userDoc.block_modules || []).map((b) => b.module));
      const allModNames = (modsRes?.data || []).map((m) => m.name);
      if (allModNames.length > 0) {
        allowModules = allModNames.filter((m) => !blocked.has(m));
      }
      if (roles.length === 0 && Array.isArray(userDoc.roles)) {
        roles = userDoc.roles.map((r) => r.role);
      }
    }
  } catch {
    // Ignore
  }

  return {
    ...createEmptyPermissions(),
    loaded: true,
    email,
    isAdmin: email === 'Administrator',
    roles,
    allowModules,
    fullName,
    userImage,
  };
}

export function getUserAbbr(user, permissions) {
  if (permissions?.abbr) return permissions.abbr.toUpperCase();
  const raw = (user?.full_name || permissions?.fullName || user?.name || 'A').trim();
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0]?.[0] || 'A').toUpperCase();
}

export function hasRole(permissions, roleName) {
  if (!permissions?.loaded || permissions.isAdmin) return true;
  if ((permissions.roles || []).includes('System Manager')) {
    return (permissions.roles || []).includes(roleName) || roleName === 'System Manager';
  }
  return (permissions.roles || []).includes(roleName);
}

export function canEditUsers(permissions) {
  if (!permissions?.loaded) return false;
  if (permissions.isAdmin) return true;
  return (
    (permissions.roles || []).includes('System Manager') &&
    (permissions.canWrite?.size === 0 || permissions.canWrite.has('User'))
  );
}

export function canManageDockEveryone(permissions) {
  if (!permissions?.loaded) return false;
  if (permissions.isAdmin) return true;
  return (permissions.roles || []).includes('Workspace Manager');
}

export function canReadDocType(permissions, doctype) {
  if (!doctype) return true;
  if (!permissions?.loaded || permissions.isAdmin) return true;
  if (permissions.canRead?.size > 0) return permissions.canRead.has(doctype);
  return true;
}

export function canCreateDocType(permissions, doctype) {
  if (!doctype) return true;
  if (!permissions?.loaded || permissions.isAdmin) return true;
  if (permissions.canCreate?.size > 0) return permissions.canCreate.has(doctype);
  return canReadDocType(permissions, doctype);
}

export function canWriteDocType(permissions, doctype) {
  if (!doctype) return true;
  if (!permissions?.loaded || permissions.isAdmin) return true;
  if (permissions.canWrite?.size > 0) return permissions.canWrite.has(doctype);
  return canReadDocType(permissions, doctype);
}

export function canDeleteDocType(permissions, doctype) {
  if (!doctype) return true;
  if (!permissions?.loaded || permissions.isAdmin) return true;
  if (permissions.canDelete?.size > 0) return permissions.canDelete.has(doctype);
  return false;
}

export function canSubmitDocType(permissions, doctype) {
  if (!doctype) return true;
  if (!permissions?.loaded || permissions.isAdmin) return true;
  if (permissions.canSubmit?.size > 0) return permissions.canSubmit.has(doctype);
  return false;
}

export function canCancelDocType(permissions, doctype) {
  if (!doctype) return true;
  if (!permissions?.loaded || permissions.isAdmin) return true;
  if (permissions.canCancel?.size > 0) return permissions.canCancel.has(doctype);
  return false;
}

export function canExportDocType(permissions, doctype) {
  if (!doctype) return true;
  if (!permissions?.loaded || permissions.isAdmin) return true;
  if (permissions.canExport?.size > 0) return permissions.canExport.has(doctype);
  return canReadDocType(permissions, doctype);
}

export function canPrintDocType(permissions, doctype) {
  if (!doctype) return true;
  if (!permissions?.loaded || permissions.isAdmin) return true;
  if (permissions.canPrint?.size > 0) return permissions.canPrint.has(doctype);
  return canReadDocType(permissions, doctype);
}

export function canAccessReport(permissions, reportName) {
  if (!reportName) return true;
  if (!permissions?.loaded || permissions.isAdmin) return true;
  if (permissions.canGetReport?.size > 0) return permissions.canGetReport.has(reportName);
  return true;
}

export function isModulePermitted(moduleId, permissions) {
  if (!permissions?.loaded || permissions.isAdmin) return true;
  const mapping = MODULE_FRAPPE_MAP[moduleId];
  if (!mapping) return false;

  // Enforce User's Allow Modules / Block Modules directly first
  if (Array.isArray(permissions.allowModules) && permissions.allowModules.length > 0) {
    const moduleAllowed = mapping.frappeModules.some((m) => permissions.allowModules.includes(m));
    if (!moduleAllowed) return false;
  }

  // Prefer server-resolved dock + module_sidebars when present (Frappe v16 truth)
  const dockList =
    mapping.appGroup === 'framework'
      ? permissions.dockFrappe || []
      : permissions.dockErpnext || [];
  const hasServerSidebars =
    permissions.moduleSidebars && Object.keys(permissions.moduleSidebars).length > 0;

  if (hasServerSidebars && permissions.moduleSidebars[mapping.sidebarKey]) {
    return true;
  }

  if (Array.isArray(dockList) && dockList.length > 0) {
    const inDock = dockList.some(
      (d) =>
        !Number(d.hidden) &&
        (d.link_to === mapping.sidebarKey || d.title === mapping.sidebarKey)
    );
    if (inDock) return true;
    if (hasServerSidebars) return false;
  }

  if (hasServerSidebars) {
    return Boolean(permissions.moduleSidebars[mapping.sidebarKey]);
  }

  return true;
}

export function getPermittedModules(erpModules, permissions) {
  if (!permissions?.loaded || permissions.isAdmin) return erpModules;
  const filtered = erpModules.filter((m) => isModulePermitted(m.id, permissions));
  return filtered;
}

function mapFrappeSidebarItem(item, moduleDef, permissions) {
  const linkType = item.link_type || '';
  const linkTo = item.link_to || '';
  const label = item.label || linkTo;
  const mappedIcon = FRAPPE_ICON_TO_LUCIDE[item.icon] || undefined;

  if (linkType === 'Workspace') {
    const route = linkTo === 'Home' ? '/desk/home' : `/desk/${slugify(linkTo)}`;
    return { label, route, icon: mappedIcon || 'Home' };
  }

  if (linkType === 'Dashboard') {
    if (moduleDef?.id === 'accounts' && linkTo) {
      return {
        label,
        route: `/desk/dashboard-view/${encodeURIComponent(linkTo)}`,
        icon: mappedIcon || 'LayoutDashboard',
      };
    }
    return { label, route: '/dashboard', icon: mappedIcon || 'LayoutDashboard' };
  }

  if (linkType === 'Report') {
    return {
      label,
      report: linkTo,
      route: `/desk/query-report/${encodeURIComponent(linkTo)}`,
      icon: mappedIcon || 'BarChart3',
    };
  }

  if (linkType === 'Page') {
    const normalizedPage = String(linkTo || '').trim().toLowerCase();
    if (normalizedPage === 'point-of-sale' || normalizedPage === 'point of sale' || label === 'POS') {
      return {
        label,
        page: linkTo,
        route: '/point-of-sale',
        icon: mappedIcon || 'ShieldCheck',
      };
    }
    return {
      label,
      page: linkTo,
      route: `/page/${encodeURIComponent(linkTo)}`,
      icon: mappedIcon || 'ShieldCheck',
    };
  }

  if (linkType === 'URL' && String(item.url || '').toLowerCase().includes('point-of-sale')) {
    return {
      label,
      page: 'point-of-sale',
      route: '/point-of-sale',
      icon: mappedIcon || 'ShieldCheck',
    };
  }

  if (linkType === 'DocType' && linkTo) {
    // Preserve PWA-enhanced views inside Stock while using standard DocType routes elsewhere
    if (moduleDef.id === 'stock' && DOCTYPE_PWA_ROUTES[linkTo]) {
      return {
        label,
        doctype: linkTo,
        route: DOCTYPE_PWA_ROUTES[linkTo],
        icon: mappedIcon || 'FileText',
      };
    }

    if (moduleDef.id === 'system' && linkTo === 'System Health Report') {
      return {
        label,
        doctype: linkTo,
        isSingle: true,
        route: '/desk/system/system-health-report',
        icon: mappedIcon || 'Activity',
      };
    }

    const NON_SINGLE_SETTINGS_DOCTYPES = new Set(['Incoming Call Settings', 'Voice Call Settings']);
    const isSingle =
      !NON_SINGLE_SETTINGS_DOCTYPES.has(linkTo) &&
      (permissions?.singleTypes?.has(linkTo) ||
        linkTo.endsWith(' Settings') ||
        linkTo === 'Global Defaults');
    return {
      label,
      doctype: linkTo,
      isSingle,
      route: isSingle
        ? `/settings/${encodeURIComponent(linkTo)}`
        : `/doctype/${encodeURIComponent(linkTo)}`,
      icon: mappedIcon || (isSingle ? 'Settings' : 'FileText'),
    };
  }

  return null;
}

/**
 * Resolves a module's sidebar items using Frappe boot.module_sidebars (server-filtered)
 * or falling back cleanly to static ERP_MODULES filtered by canRead/canGetReport.
 */
export function resolveModuleWithPermissions(moduleDef, permissions) {
  if (!moduleDef) return null;

  const mapping = MODULE_FRAPPE_MAP[moduleDef.id];
  const bootSidebar = mapping ? permissions?.moduleSidebars?.[mapping.sidebarKey] : null;

  if (bootSidebar && Array.isArray(bootSidebar.items) && bootSidebar.items.length > 0) {
    const topLinks = [];
    const groups = [];
    const bottomLinks = [];
    let currentGroup = null;
    let seenGroup = false;

    for (const rawItem of bootSidebar.items) {
      if (rawItem.type === 'Section Break') {
        seenGroup = true;
        currentGroup = {
          title: rawItem.label || 'More',
          icon: GROUP_ICON_MAP[rawItem.label] || 'FolderOpen',
          defaultOpen: moduleDef.id === 'system',
          items: [],
        };
        groups.push(currentGroup);
        continue;
      }

      const mapped = mapFrappeSidebarItem(rawItem, moduleDef, permissions);
      if (!mapped) continue;

      if (Number(rawItem.child)) {
        if (!currentGroup) {
          currentGroup = { title: 'More', icon: 'FolderOpen', defaultOpen: false, items: [] };
          groups.push(currentGroup);
        }
        currentGroup.items.push(mapped);
      } else if (seenGroup) {
        currentGroup = null;
        bottomLinks.push(mapped);
      } else {
        topLinks.push(mapped);
      }
    }

    return {
      ...moduleDef,
      topLinks,
      groups: groups.filter((g) => g.items.length > 0),
      bottomLinks,
    };
  }

  if (!permissions?.loaded || permissions.isAdmin) {
    return moduleDef;
  }

  const filterItem = (item) => {
    if (item.doctype && !canReadDocType(permissions, item.doctype)) return false;
    if (item.route?.startsWith('/desk/query-report/')) {
      const rpt = decodeURIComponent(item.route.replace('/desk/query-report/', ''));
      if (!canAccessReport(permissions, rpt)) return false;
    }
    return true;
  };

  return {
    ...moduleDef,
    topLinks: (moduleDef.topLinks || []).filter(filterItem),
    groups: (moduleDef.groups || [])
      .map((g) => ({ ...g, items: (g.items || []).filter(filterItem) }))
      .filter((g) => g.items.length > 0),
    bottomLinks: (moduleDef.bottomLinks || []).filter(filterItem),
  };
}
