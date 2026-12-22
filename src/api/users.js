import { apiRequest } from './client';
import { getDoc, listDocs, saveDoc } from './doctype';
import { isSandboxMode, saveSandboxDoc } from './sandboxStore';

const AUTOMATIC_ROLES = new Set(['All', 'Guest', 'Administrator', 'Desk User']);

export const DEFAULT_SYSTEM_ROLES = [
  'Academics User',
  'Accounts Manager',
  'Accounts User',
  'Analytics',
  'Auditor',
  'Customer',
  'Dashboard Manager',
  'Delivery Manager',
  'Delivery User',
  'Employee',
  'Fleet Manager',
  'Flow User',
  'Fulfillment User',
  'HR Manager',
  'HR User',
  'Inbox User',
  'Item Manager',
  'Knowledge Base Contributor',
  'Knowledge Base Editor',
  'Maintenance Manager',
  'Maintenance User',
  'Manufacturing Manager',
  'Manufacturing User',
  'Marketing Manager',
  'Newsletter Manager',
  'Prepared Report User',
  'Projects Manager',
  'Projects User',
  'Purchase Manager',
  'Purchase Master Manager',
  'Purchase User',
  'Quality Manager',
  'Report Manager',
  'Sales Manager',
  'Sales Master Manager',
  'Sales User',
  'Script Manager',
  'Stock Manager',
  'Stock User',
  'Studio User',
  'Supplier',
  'Support Team',
  'System Manager',
  'Translator',
  'Website Manager',
  'Workspace Manager',
];

export const DEFAULT_SYSTEM_MODULES = [
  'Accounts',
  'Akuren ERP',
  'Assets',
  'Automation',
  'Build',
  'Bulk Transaction',
  'Buying',
  'Communication',
  'Contacts',
  'Core',
  'CRM',
  'Custom',
  'Data',
  'Desk',
  'EDI',
  'Email',
  'ERPNext Integrations',
  'Flow',
  'Geo',
  'Integrations',
  'Maintenance',
  'Manufacturing',
  'Portal',
  'Printing',
  'Projects',
  'Quality Management',
  'Regional',
  'Selling',
  'Setup',
  'Stock',
  'Studio',
  'Subcontracting',
  'Support',
  'System',
  'Telephony',
  'Users',
  'Utilities',
  'Website',
  'Workflow',
];

export async function getAllSystemRoles() {
  try {
    const res = await apiRequest('/api/method/frappe.core.doctype.user.user.get_all_roles');
    if (Array.isArray(res?.message) && res.message.length > 0) {
      return [...new Set(res.message)].sort((a, b) => a.localeCompare(b));
    }
  } catch {
    // Fallback below
  }
  const rows = await listDocs('Role', {
    fields: ['name'],
    filters: [['disabled', '=', 0]],
    limit: 500,
  }).catch(() => []);
  const fetched = rows
    .map((r) => r.name)
    .filter((n) => n && !AUTOMATIC_ROLES.has(n));
  if (fetched.length > 0) {
    return [...new Set(fetched)].sort((a, b) => a.localeCompare(b));
  }
  return [...DEFAULT_SYSTEM_ROLES];
}

export async function getAllSystemModules() {
  const rows = await listDocs('Module Def', {
    fields: ['name'],
    limit: 500,
  }).catch(() => []);
  const fetched = rows.map((r) => r.name).filter(Boolean);
  if (fetched.length > 0) {
    return [...new Set(fetched)].sort((a, b) => a.localeCompare(b));
  }
  return [...DEFAULT_SYSTEM_MODULES];
}

export async function loadUserFullDoc(userName) {
  try {
    const res = await apiRequest('/api/method/frappe.desk.form.load.getdoc', {
      params: { doctype: 'User', name: userName },
    });
    const doc = Array.isArray(res?.docs) ? res.docs[0] : null;
    if (doc) {
      let mergedDoc = doc;
      if (isSandboxMode()) {
        mergedDoc = await getDoc('User', userName).catch(() => doc);
      }
      const onloadModules = Array.isArray(doc.__onload?.all_modules)
        ? [...new Set(doc.__onload.all_modules)].sort((a, b) => a.localeCompare(b))
        : [];
      return {
        doc: mergedDoc,
        docinfo: res?.docinfo || {},
        allModules: onloadModules.length > 0 ? onloadModules : await getAllSystemModules(),
      };
    }
  } catch {
    // Fallback below
  }

  const doc = await getDoc('User', userName);
  const allModules = await getAllSystemModules();
  return { doc, docinfo: {}, allModules };
}

export async function saveUserDoc(doc, { isNew = false } = {}) {
  if (isSandboxMode()) {
    return saveSandboxDoc('User', doc, { isNew });
  }
  return saveDoc('User', doc, { isNew });
}

export async function getRolePermInfo(role) {
  const res = await apiRequest('/api/method/frappe.core.doctype.user.user.get_perm_info', {
    params: { role },
  });
  return Array.isArray(res?.message) ? res.message : [];
}

export async function getPermissionManagerLists() {
  try {
    const res = await apiRequest(
      '/api/method/frappe.core.page.permission_manager.permission_manager.get_roles_and_doctypes'
    );
    const msg = res?.message || {};
    const doctypes = Array.isArray(msg.doctypes)
      ? msg.doctypes.map((d) => (typeof d === 'string' ? d : d?.value || d?.name)).filter(Boolean)
      : [];
    const roles = Array.isArray(msg.roles)
      ? msg.roles.map((r) => (typeof r === 'string' ? r : r?.value || r?.name)).filter(Boolean)
      : [];
    return { doctypes, roles };
  } catch {
    return { doctypes: [], roles: [] };
  }
}

export async function getPermissionManagerRules({ doctype = '', role = '' } = {}) {
  try {
    const params = {};
    if (doctype) params.doctype = doctype;
    if (role) params.role = role;
    const res = await apiRequest(
      '/api/method/frappe.core.page.permission_manager.permission_manager.get_permissions',
      { params }
    );
    if (Array.isArray(res?.message)) return res.message;
  } catch {
    // Fallback below when only role is supplied
  }
  if (role && !doctype) {
    return getRolePermInfo(role);
  }
  return [];
}

export async function updatePermissionRule({ doctype, role, permlevel = 0, ptype, value, if_owner = 0 }) {
  return apiRequest(
    '/api/method/frappe.core.page.permission_manager.permission_manager.update',
    {
      method: 'POST',
      body: {
        doctype,
        role,
        permlevel,
        ptype,
        value: value ? 1 : 0,
        if_owner: if_owner ? 1 : 0,
      },
    }
  );
}

export async function addPermissionRule({ parent, role, permlevel = 0 }) {
  return apiRequest(
    '/api/method/frappe.core.page.permission_manager.permission_manager.add',
    {
      method: 'POST',
      body: { parent, role, permlevel: Number(permlevel) || 0 },
    }
  );
}

export async function removePermissionRule({ doctype, role, permlevel = 0, if_owner = 0 }) {
  return apiRequest(
    '/api/method/frappe.core.page.permission_manager.permission_manager.remove',
    {
      method: 'POST',
      body: { doctype, role, permlevel, if_owner: if_owner ? 1 : 0 },
    }
  );
}

export async function getRolesForRoleProfiles(profileNames) {
  const unique = new Set();
  for (const name of profileNames || []) {
    if (!name) continue;
    try {
      const rp = await getDoc('Role Profile', name);
      (rp?.roles || []).forEach((r) => {
        if (r.role) unique.add(r.role);
      });
    } catch {
      // Ignore single profile fetch failure
    }
  }
  return Array.from(unique);
}

export async function getModuleProfileBlockedModules(moduleProfile) {
  if (!moduleProfile) return [];
  const res = await apiRequest('/api/method/frappe.core.doctype.user.user.get_module_profile', {
    params: { module_profile: moduleProfile },
  });
  return (res?.message || []).map((r) => r.module).filter(Boolean);
}

export async function getAllTimezones() {
  try {
    const res = await apiRequest('/api/method/frappe.core.doctype.user.user.get_timezones');
    return res?.message?.timezones || [];
  } catch {
    return ['Asia/Kolkata', 'UTC'];
  }
}

export async function getInstalledApps() {
  try {
    const res = await apiRequest('/api/method/frappe.apps.get_apps');
    return Array.isArray(res?.message) ? res.message : [];
  } catch {
    return [];
  }
}

export async function changeUserPassword(user, newPassword, logoutAllSessions = true) {
  return apiRequest('/api/method/frappe.core.doctype.user.user.change_password', {
    method: 'POST',
    body: {
      user,
      new_password: newPassword,
      logout_all_sessions: logoutAllSessions ? 1 : 0,
    },
  });
}

export async function resetUserPassword(user) {
  return apiRequest('/api/method/frappe.core.doctype.user.user.reset_password', {
    method: 'POST',
    body: { user },
  });
}

export async function generateUserApiKeys(user) {
  const res = await apiRequest('/api/method/frappe.core.doctype.user.user.generate_keys', {
    method: 'POST',
    body: { user },
  });
  return res?.message || res;
}

export async function impersonateUser(user, reason) {
  return apiRequest('/api/method/frappe.core.doctype.user.user.impersonate', {
    method: 'POST',
    body: { user, reason },
  });
}

export async function checkUserEmailAccount(email) {
  const res = await apiRequest('/api/method/frappe.core.doctype.user.user.has_email_account', {
    params: { email },
  });
  return Array.isArray(res?.message) ? res.message : [];
}

const USER_CONNECTION_DOCTYPES = [
  'Contact',
  'Access Log',
  'Activity Log',
  'Route History',
  'User Permission',
  'Document Follow',
  'Communication',
  'ToDo',
  'Token Cache',
];

export async function getUserConnectionsCount(userName) {
  try {
    const res = await apiRequest('/api/method/frappe.desk.notifications.get_open_count', {
      params: {
        doctype: 'User',
        name: userName,
        items: JSON.stringify(USER_CONNECTION_DOCTYPES),
      },
    });
    const list = res?.message?.external_links_found || res?.count?.external_links_found || [];
    const map = {};
    list.forEach((entry) => {
      if (entry?.doctype) {
        map[entry.doctype] = {
          count: Number(entry.count || 0),
          openCount: Number(entry.open_count || 0),
          fieldname: entry.fieldname || (entry.doctype === 'ToDo' ? 'allocated_to' : 'user'),
        };
      }
    });
    return map;
  } catch {
    return {};
  }
}

export async function addUserComment(userName, content, commentEmail, commentBy) {
  return apiRequest('/api/method/frappe.desk.form.utils.add_comment', {
    method: 'POST',
    body: {
      reference_doctype: 'User',
      reference_name: userName,
      content,
      comment_email: commentEmail,
      comment_by: commentBy,
    },
  });
}
