import { apiRequest } from './client';
import { isSandboxMode } from './sandboxStore';
import { FRAPPE_ICON_TO_LUCIDE, MODULE_FRAPPE_MAP } from './permissions';
import { slugifyDesk } from './workspace';

export function toFrappeAppName(appGroupKey) {
  return appGroupKey === 'framework' || appGroupKey === 'frappe' ? 'frappe' : 'erpnext';
}

export function dockEntryKey(row) {
  return [row?.link_type || '', row?.link_to || '', row?.url || ''].join('|');
}

function getBootDockForApp(permissions, appGroupKey) {
  const appName = toFrappeAppName(appGroupKey);
  return appName === 'frappe' ? permissions?.dockFrappe || [] : permissions?.dockErpnext || [];
}

/**
 * Matches a Frappe dock entry back to a PWA module definition in ERP_MODULES.
 */
export function findPwaModuleForDockRow(row, erpModules = [], appGroupKey = 'erpnext') {
  if (!row || row.link_type !== 'Sidebar' || !row.link_to) return null;
  const targetSidebar = row.link_to;

  const matchingIds = Object.entries(MODULE_FRAPPE_MAP)
    .filter(([, meta]) => meta.sidebarKey === targetSidebar)
    .sort(([, a], [, b]) => {
      const aScore = a.appGroup === appGroupKey ? 0 : 1;
      const bScore = b.appGroup === appGroupKey ? 0 : 1;
      return aScore - bScore;
    });

  for (const [id] of matchingIds) {
    const found = erpModules.find((m) => m.id === id);
    if (found) return found;
  }

  return (
    erpModules.find(
      (m) =>
        m.id === targetSidebar.toLowerCase() ||
        m.label?.toLowerCase() === targetSidebar.toLowerCase()
    ) || null
  );
}

export function buildFrappeRowFromPwaModule(mod, { added = 0, hidden = 0 } = {}) {
  const sidebarKey = MODULE_FRAPPE_MAP[mod?.id]?.sidebarKey || mod?.label || mod?.id || '';
  return {
    link_type: 'Sidebar',
    link_to: sidebarKey,
    url: null,
    icon: null,
    title: mod?.label || sidebarKey,
    added: added ? 1 : 0,
    hidden: hidden ? 1 : 0,
  };
}

/**
 * Converts a Frappe dock row into a clickable PWA dock entry object.
 */
export function mapDockRowToPwaItem(row, erpModules = [], appGroupKey = 'erpnext') {
  const matchedMod = findPwaModuleForDockRow(row, erpModules, appGroupKey);
  if (matchedMod) {
    return {
      ...matchedMod,
      label: row.title || row.label || matchedMod.label,
    };
  }

  const key = dockEntryKey(row);
  const title = row.title || row.label || row.link_to || row.url || '';
  const icon =
    FRAPPE_ICON_TO_LUCIDE[row.icon] ||
    (row.link_type === 'URL' ? 'Globe' : 'LayoutDashboard');

  if (row.link_type === 'URL' && row.url) {
    return {
      id: key,
      label: title,
      icon,
      route: row.url,
      externalUrl: row.url,
    };
  }

  return {
    id: key,
    label: title,
    icon,
    route: `/desk/${slugifyDesk(row.link_to || title)}`,
  };
}

/**
 * Resolves the live ordered & visible dock modules from Frappe `boot.dock` first,
 * falling back to local preferences only when server boot dock data is unavailable.
 */
export function resolveSyncedDockModules({
  appGroupKey = 'erpnext',
  erpModules = [],
  activeGroupModules = [],
  permittedModules = [],
  permissions,
  prefs,
}) {
  const bootDock = getBootDockForApp(permissions, appGroupKey);

  if (permissions?.loaded && Array.isArray(bootDock) && bootDock.length > 0) {
    const resolved = [];
    const seenIds = new Set();

    for (const row of bootDock) {
      if (Number(row?.hidden)) continue;
      const item = mapDockRowToPwaItem(row, erpModules, appGroupKey);
      if (!item?.id || seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      resolved.push(item);
    }

    return resolved;
  }

  // Fallback when offline or boot.dock wasn't supplied
  const visibleSet = new Set(prefs?.dockModules || []);
  const groupMap = new Map(activeGroupModules.map((m) => [m.id, m]));
  const permittedMap = new Map(permittedModules.map((m) => [m.id, m]));
  const groupOrder = prefs?.dockOrderByGroup?.[appGroupKey];
  const legacyOrder = appGroupKey === 'erpnext' ? prefs?.dockOrder : [];
  const savedOrder =
    Array.isArray(groupOrder) && groupOrder.length > 0
      ? groupOrder
      : Array.isArray(legacyOrder) && legacyOrder.length > 0
        ? legacyOrder
        : [];

  const ordered = [];
  const seen = new Set();

  savedOrder.forEach((id) => {
    if (!seen.has(id) && visibleSet.has(id)) {
      const mod = groupMap.get(id) || permittedMap.get(id);
      if (mod) {
        seen.add(id);
        ordered.push(mod);
      }
    }
  });

  activeGroupModules.forEach((m) => {
    if (!seen.has(m.id) && visibleSet.has(m.id)) {
      seen.add(m.id);
      ordered.push(m);
    }
  });

  return ordered;
}

function buildEditorEntries({
  appGroupKey,
  layer,
  layerRows,
  baseRows,
  appDataRows,
  bootDockRows,
  erpModules,
}) {
  const entriesMap = new Map();

  const registerRow = (rawRow) => {
    if (!rawRow || (!rawRow.link_type && !rawRow.link_to && !rawRow.url)) return;
    const key = dockEntryKey(rawRow);
    if (entriesMap.has(key)) return;
    const pwaMod = findPwaModuleForDockRow(rawRow, erpModules, appGroupKey);
    const label = rawRow.title || rawRow.label || pwaMod?.label || rawRow.link_to || rawRow.url || '';
    const icon =
      pwaMod?.icon ||
      FRAPPE_ICON_TO_LUCIDE[rawRow.icon] ||
      (rawRow.link_type === 'URL' ? 'Globe' : 'Package');

    entriesMap.set(key, {
      id: pwaMod?.id || key,
      key,
      label,
      icon,
      frappeRow: {
        link_type: rawRow.link_type || 'Sidebar',
        link_to: rawRow.link_to || null,
        url: rawRow.url || null,
        icon: rawRow.icon || null,
        title: rawRow.title || label,
      },
      mod: pwaMod,
    });
  };

  (appDataRows || []).forEach(registerRow);
  (baseRows || []).forEach(registerRow);
  (layerRows || []).filter((r) => Number(r?.added)).forEach(registerRow);

  const baseHiddenKeys = new Set(
    (baseRows || []).filter((r) => Number(r?.hidden)).map(dockEntryKey)
  );
  const ownAddedKeys = new Set(
    (layerRows || []).filter((r) => Number(r?.added)).map(dockEntryKey)
  );

  // Mirror Frappe DockManager.initial_selection() / unarranged_selection()
  const layerVisibleKeys = (layerRows || [])
    .filter((r) => !Number(r?.hidden) && entriesMap.has(dockEntryKey(r)))
    .map(dockEntryKey);

  let visibleKeys = layerVisibleKeys;
  if (visibleKeys.length === 0) {
    if (layer === 'site') {
      visibleKeys = [...entriesMap.keys()].filter((k) => !baseHiddenKeys.has(k));
    } else {
      const resolvedVisible = (bootDockRows || [])
        .filter((r) => !Number(r?.hidden) && entriesMap.has(dockEntryKey(r)))
        .map(dockEntryKey);
      visibleKeys =
        resolvedVisible.length > 0
          ? resolvedVisible
          : [...entriesMap.keys()].filter((k) => !baseHiddenKeys.has(k));
    }
  }

  const buildListFromSelection = (selectedKeys) => {
    const selectedSet = new Set(selectedKeys);
    const orderedKeys = [
      ...selectedKeys.filter((k) => entriesMap.has(k)),
      ...[...entriesMap.keys()].filter((k) => !selectedSet.has(k)),
    ];
    const seen = new Set();
    const list = [];
    for (const k of orderedKeys) {
      if (seen.has(k)) continue;
      seen.add(k);
      const base = entriesMap.get(k);
      list.push({
        ...base,
        visible: selectedSet.has(k),
        appShipsOff: baseHiddenKeys.has(k),
        added: ownAddedKeys.has(k),
      });
    }
    return list;
  };

  const defaultVisibleKeys =
    layer === 'site'
      ? [...entriesMap.keys()].filter((k) => !baseHiddenKeys.has(k))
      : (() => {
          const siteOrBoot = (bootDockRows || [])
            .filter((r) => !Number(r?.hidden) && entriesMap.has(dockEntryKey(r)))
            .map(dockEntryKey);
          return siteOrBoot.length > 0
            ? siteOrBoot
            : [...entriesMap.keys()].filter((k) => !baseHiddenKeys.has(k));
        })();

  return {
    entries: buildListFromSelection(visibleKeys),
    defaultEntries: buildListFromSelection(defaultVisibleKeys).filter((e) => !e.added),
  };
}

/**
 * Reads live Frappe dock arrangement for the given layer ('site' or 'user').
 */
export async function fetchFrappeDockLayer({
  appGroupKey = 'erpnext',
  layer = 'user',
  erpModules = [],
  permissions,
}) {
  if (isSandboxMode()) {
    throw new Error('Sandbox mode');
  }

  const appName = toFrappeAppName(appGroupKey);
  const layerMethod =
    layer === 'site'
      ? 'frappe.desk.doctype.dock.dock.get_site_dock_layer'
      : 'frappe.desk.doctype.dock.dock.get_user_dock_layer';

  const [layerRes, baseRes] = await Promise.all([
    apiRequest(`/api/method/${layerMethod}`, { params: { app: appName } }),
    apiRequest('/api/method/frappe.desk.doctype.dock.dock.get_app_dock_layer', {
      params: { app: appName },
    }),
  ]);

  const layerRows = Array.isArray(layerRes?.message) ? layerRes.message : [];
  const baseRows = Array.isArray(baseRes?.message) ? baseRes.message : [];
  const appDataRows = permissions?.appDocks?.[appName] || [];
  const bootDockRows = getBootDockForApp(permissions, appGroupKey);

  return buildEditorEntries({
    appGroupKey,
    layer,
    layerRows,
    baseRows,
    appDataRows,
    bootDockRows,
    erpModules,
  });
}

/**
 * Saves dock arrangement to Frappe ('site' for everyone, or 'user' just for me)
 * and returns the newly resolved boot.dock rows.
 */
export async function saveFrappeDockLayer({ appGroupKey = 'erpnext', layer = 'user', entries = [] }) {
  const appName = toFrappeAppName(appGroupKey);
  const saveMethod =
    layer === 'site'
      ? 'frappe.desk.doctype.dock.dock.save_site_dock'
      : 'frappe.desk.doctype.dock.dock.save_user_dock';

  const hasVisible = entries.some((e) => e.visible);
  const rows = hasVisible
    ? entries.map((e) => ({
        link_type: e.frappeRow?.link_type || 'Sidebar',
        link_to: e.frappeRow?.link_to ?? null,
        url: e.frappeRow?.url ?? null,
        icon: e.frappeRow?.icon ?? null,
        title: e.frappeRow?.title || e.label,
        added: e.added ? 1 : 0,
        hidden: e.visible ? 0 : 1,
      }))
    : [];

  const res = await apiRequest(`/api/method/${saveMethod}`, {
    method: 'POST',
    body: {
      app: appName,
      items: JSON.stringify(rows),
    },
  });

  return Array.isArray(res?.message) ? res.message : null;
}

/**
 * Drops every user's + site's arrangement back to app defaults on Frappe server.
 */
export async function resetFrappeDockForEveryone({ appGroupKey = 'erpnext' }) {
  const appName = toFrappeAppName(appGroupKey);
  const res = await apiRequest('/api/method/frappe.desk.doctype.dock.dock.reset_dock_for_everyone', {
    method: 'POST',
    body: { app: appName },
  });
  return Array.isArray(res?.message) ? res.message : null;
}
