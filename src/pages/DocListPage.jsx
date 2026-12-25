import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  BadgePercent,
  Banknote,
  CalendarOff,
  ChevronDown,
  Code,
  Download,
  ExternalLink,
  FileText,
  Heart,
  List as ListIcon,
  Mail,
  MessageSquare,
  Monitor,
  Phone,
  PhoneCall,
  PhoneIncoming,
  Plus,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  SquarePen,
  Store,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import ListFilterBar, { applyFiltersAndSortLocally, buildApiFiltersFromBar } from '../components/ListFilterBar';
import CustomerQuickEntryModal from '../components/CustomerQuickEntryModal';
import ItemQuickEntryModal from '../components/ItemQuickEntryModal';
import UserQuickEntryModal from '../components/UserQuickEntryModal';
import BranchQuickEntryModal, { DesignationQuickEntryModal, RoleQuickEntryModal } from '../components/BranchQuickEntryModal';
import PrintFormatQuickModal from '../components/PrintFormatQuickModal';
import { AddUserPermissionsModal, ClearUserPermissionsModal } from '../components/UserPermissionModals';
import CustomerGroupTreeView, { CustomerGroupQuickModal } from '../components/CustomerGroupTreeView';
import AccountTreeView, { AccountQuickModal, AccountTreeMoreMenu, AccountViewDropdown } from '../components/AccountTreeView';
import DataImportModal from '../components/DataImportModal';
import {
  BulkAddTagsModal,
  BulkAssignModal,
  BulkEditModal,
  BulkExportModal,
  BulkPrintModal,
  ListActionsMenu,
  ListSelectionBar,
  bulkApplyAssignmentRule,
  bulkClearAssignments,
  bulkDeleteRecords,
  bulkSubmitOrCancelRecords,
} from '../components/ListBulkActions';
import {
  CreateKanbanModal,
  CreateLayoutModal,
  CustomerDashboardView,
  DoctypeSettingsModal,
  ListImageView,
  ListKanbanView,
  ListMoreActionsMenu,
  ListReportView,
  ListSettingsModal,
  ListViewSwitcherMenu,
  ManageLayoutsModal,
  QuickFiltersModal,
} from '../components/ListViewControls';
import WorkspacePage from './WorkspacePage';
import { getDocCount, getDocTypeMeta, listDocs, pickListFields } from '../api/doctype';
import { fetchListViewSettings, getSavedQuickFilters, toggleDocLike } from '../api/listTools';
import { canCreateDocType } from '../api/permissions';
import { docStatusBadge, formatRelativeAge } from '../utils/formatters';
import { translateErpLabel } from '../utils/erpLabels';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../hooks/useAuth';
import { useUserPreferences } from '../hooks/useUserPreferences';
import { useLiveSync } from '../hooks/useLiveSync';

function parseJsonArray(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeLayoutToAdv(layoutFilters = []) {
  if (!Array.isArray(layoutFilters)) return [];
  return layoutFilters
    .map((tuple) => {
      if (!Array.isArray(tuple)) return null;
      if (tuple.length >= 4) {
        return { fieldname: tuple[1], op: tuple[2] || '=', value: tuple[3] ?? '' };
      }
      if (tuple.length === 3) {
        return { fieldname: tuple[0], op: tuple[1] || '=', value: tuple[2] ?? '' };
      }
      return null;
    })
    .filter(Boolean);
}

const PAGE_SIZES = [20, 100, 500, 2500];
const NO_AUTO_INTERVAL_DOCTYPES = new Set([
  'RQ Job',
  'RQ Worker',
  'Background Task',
  'Error Log',
  'Activity Log',
  'Access Log',
  'API Request Log',
  'View Log',
  'Patch Log',
  'Version',
  'Scheduled Job Log',
]);

export default function DocListPage() {
  const { doctype: rawDoctype } = useParams();
  const doctype = decodeURIComponent(rawDoctype || '');
  const { t, i18n } = useTranslation();
  const { permissions, user } = useAuth();
  const { prefs, updateSection } = useUserPreferences();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const [meta, setMeta] = useState(null);
  const [fields, setFields] = useState(['name', 'modified']);
  const [docs, setDocs] = useState([]);
  const [totalCount, setTotalCount] = useState(null);
  const [docstatusFilter, setDocstatusFilter] = useState('ALL');
  const [stdValues, setStdValues] = useState({});
  const [advFilters, setAdvFilters] = useState([]);
  const [userSort, setUserSort] = useState(null);
  const [selectedNames, setSelectedNames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [fallbackState, setFallbackState] = useState({ doctype: '', slug: '' });
  const fallbackWorkspaceSlug = fallbackState.doctype === doctype ? fallbackState.slug : '';

  const [viewMode, setViewMode] = useState(
    doctype === 'Customer Group' || doctype === 'Account' ? 'tree' : 'list'
  ); // 'list' | 'tree' | 'report' | 'dashboard' | 'kanban' | 'image'
  const [treeRefreshTick, setTreeRefreshTick] = useState(0);
  const [cgParentModal, setCgParentModal] = useState('');
  const [coaCompany, setCoaCompany] = useState('');
  const [coaParentAccount, setCoaParentAccount] = useState('');
  const [activeLayout, setActiveLayout] = useState(null);
  const [activeBoard, setActiveBoard] = useState(null);
  const [likedOnly, setLikedOnly] = useState(false);
  const [listSettings, setListSettings] = useState({});
  const [customQuickFields, setCustomQuickFields] = useState(() => getSavedQuickFilters(doctype));

  const [addDropdownOpen, setAddDropdownOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [quickEntryOpen, setQuickEntryOpen] = useState(false);
  const [quickFiltersModalOpen, setQuickFiltersModalOpen] = useState(false);
  const [listSettingsModalOpen, setListSettingsModalOpen] = useState(false);
  const [dtSettingsModalOpen, setDtSettingsModalOpen] = useState(false);
  const [createLayoutModal, setCreateLayoutModal] = useState({ open: false, onRefresh: null });
  const [manageLayoutsModal, setManageLayoutsModal] = useState({ open: false, layouts: [], onRefresh: null });
  const [createKanbanModal, setCreateKanbanModal] = useState({ open: false, onRefresh: null });
  const [bulkModal, setBulkModal] = useState(null);
  const [userPermModal, setUserPermModal] = useState(''); // 'add' | 'clear' | '' // 'edit' | 'export' | 'assign' | 'tags' | 'print' | null
  const [actionNotice, setActionNotice] = useState('');

  const addMenuRef = useRef(null);
  const noticeTimerRef = useRef(null);
  const docsRef = useRef([]);
  const errorRef = useRef('');
  const metaRef = useRef(null);
  const selectedNamesRef = useRef([]);
  docsRef.current = docs;
  errorRef.current = error;
  metaRef.current = meta;
  selectedNamesRef.current = selectedNames;

  const pageSize = prefs.lists.pageSize || 20;
  const dtLabel = translateErpLabel(doctype, i18n.language);
  const currentUserEmail = permissions?.email || user?.email || user?.name || '';

  useEffect(() => {
    setDocs([]);
    setTotalCount(null);
    const navAdv = Array.isArray(location.state?.advFilters) ? location.state.advFilters : [];
    const navStd =
      location.state?.stdValues && typeof location.state.stdValues === 'object'
        ? location.state.stdValues
        : {};
    const hasCustomUserNav =
      Boolean(location.state?.advFilters) ||
      Boolean(location.state?.stdValues) ||
      searchParams.toString() !== '';
    if (doctype === 'User' && !hasCustomUserNav) {
      setStdValues({ user_type: { value: 'System User', op: '=' } });
      setAdvFilters([
        { id: 'user-init-type', fieldname: 'user_type', op: '=', value: 'System User', valueTo: '' },
        { id: 'user-init-enabled', fieldname: 'enabled', op: '=', value: '1', valueTo: '' },
      ]);
    } else {
      setStdValues(navStd);
      setAdvFilters(navAdv);
    }
    setDocstatusFilter('ALL');
    setUserSort(null);
    setViewMode(doctype === 'Customer Group' || doctype === 'Account' ? 'tree' : 'list');
    setCgParentModal('');
    setCoaParentAccount('');
    setActiveLayout(null);
    setActiveBoard(null);
    setLikedOnly(false);
    setAddDropdownOpen(false);
    setImportModalOpen(false);
    setQuickEntryOpen(false);
    setBulkModal(null);
    setActionNotice('');
    setCustomQuickFields(getSavedQuickFilters(doctype));
    fetchListViewSettings(doctype).then(setListSettings).catch(() => setListSettings({}));
  }, [doctype, location.key]);

  useEffect(() => {
    if (!addDropdownOpen) return undefined;
    function handleOutside(e) {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target)) {
        setAddDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [addDropdownOpen]);

  useEffect(() => {
    function handleCustomizeShortcut(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        const tag = String(e.target?.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        e.preventDefault();
        navigate(`/settings/Customize%20Form?doc_type=${encodeURIComponent(doctype)}`);
      }
    }
    window.addEventListener('keydown', handleCustomizeShortcut);
    return () => window.removeEventListener('keydown', handleCustomizeShortcut);
  }, [doctype, navigate]);

  const searchParamsKey = searchParams.toString();
  const queryFilters = useMemo(() => {
    const list = [];
    searchParams.forEach((val, key) => {
      if (key && val) list.push([key, '=', val]);
    });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParamsKey]);

  const barFilters = useMemo(
    () => buildApiFiltersFromBar({ meta, stdValues, advFilters }),
    [meta, stdValues, advFilters]
  );
  const barFiltersKey = JSON.stringify(barFilters);

  const buildFilters = useCallback(
    (dtMeta) => {
      const filters = [...queryFilters, ...barFilters];
      if (dtMeta?.is_submittable && docstatusFilter !== 'ALL') {
        filters.push(['docstatus', '=', Number(docstatusFilter)]);
      }
      if (likedOnly && currentUserEmail) {
        filters.push(['_liked_by', 'like', `%${currentUserEmail}%`]);
      }
      return filters;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [docstatusFilter, searchParamsKey, barFiltersKey, likedOnly, currentUserEmail]
  );

  const userSortField = userSort?.doctype === doctype ? userSort.field : '';
  const userSortOrder = userSort?.doctype === doctype ? userSort.order : '';

  const defaultSortField =
    doctype === 'Item'
      ? 'item_name'
      : ['Customer', 'Price List', 'Pricing Rule', 'POS Profile', 'POS Invoice', 'Territory', 'Sales Person', 'Customer Group', 'Company', 'User', 'Branch', 'Department', 'Designation', 'Holiday List', 'Role', 'User Permission', 'Authorization Rule', 'Letter Head', 'Print Format', 'Email Account', 'Email Template', 'Email Digest', 'Data Import', 'Bulk Transaction Log', 'Transaction Deletion Record', 'Incoming Call Settings', 'Voice Call Settings', 'Call Log', 'Telephony Call Type', 'Communication Medium', 'Code List', 'Common Code', 'Purchase Invoice', 'Payment Entry', 'Journal Entry'].includes(doctype)
      ? 'creation'
      : meta?.sort_field && meta.sort_field !== 'idx'
      ? meta.sort_field
      : meta?.is_virtual
      ? 'creation'
      : 'modified';
  const defaultSortOrder =
    doctype === 'Item'
      ? 'asc'
      : ['Customer', 'Price List', 'Pricing Rule', 'POS Profile', 'POS Invoice', 'Territory', 'Sales Person', 'Customer Group', 'Company', 'User', 'Branch', 'Department', 'Designation', 'Holiday List', 'Role', 'User Permission', 'Authorization Rule', 'Letter Head', 'Print Format', 'Email Account', 'Email Template', 'Email Digest', 'Data Import', 'Bulk Transaction Log', 'Transaction Deletion Record', 'Incoming Call Settings', 'Voice Call Settings', 'Call Log', 'Telephony Call Type', 'Communication Medium', 'Code List', 'Common Code', 'Purchase Invoice', 'Payment Entry', 'Journal Entry'].includes(doctype)
      ? 'desc'
      : meta?.sort_field && meta.sort_field !== 'idx'
      ? (meta.sort_order || 'desc').toLowerCase()
      : 'desc';

  const activeSortField = userSortField || defaultSortField;
  const activeSortOrder = userSortOrder || defaultSortOrder;

  const resolveOrderBy = useCallback(
    (dtMeta) => {
      if (userSortField) {
        return `${userSortField} ${userSortOrder || 'desc'}`;
      }
      if (doctype === 'Customer') {
        return 'creation desc';
      }
      const isVirtual = Boolean(dtMeta?.is_virtual);
      if (dtMeta?.sort_field && dtMeta.sort_field !== 'idx') {
        return `${dtMeta.sort_field} ${(dtMeta.sort_order || 'desc').toLowerCase()}`;
      }
      return isVirtual ? 'creation desc' : 'modified desc';
    },
    [userSortField, userSortOrder, doctype]
  );

  const loadList = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const { meta: dtMeta } = await getDocTypeMeta(doctype);
      setMeta((prev) => (prev === dtMeta ? prev : dtMeta));
      setFallbackState((prev) => (!prev.doctype && !prev.slug ? prev : { doctype: '', slug: '' }));

      if (dtMeta?.issingle) {
        navigate(`/settings/${encodeURIComponent(doctype)}`, { replace: true });
        return;
      }

      const isVirtual = Boolean(dtMeta?.is_virtual);
      const orderBy = resolveOrderBy(dtMeta);
      const baseLimit = isVirtual ? Math.min(pageSize, 100) : pageSize;
      const effectiveLimit =
        silent && docsRef.current.length > baseLimit
          ? Math.min(docsRef.current.length, isVirtual ? 200 : docsRef.current.length)
          : baseLimit;

      const listFields = pickListFields(dtMeta);
      setFields(listFields);
      const filters = buildFilters(dtMeta);

      const [rawRows, rawCount] = await Promise.all([
        listDocs(doctype, {
          fields: listFields,
          filters,
          start: 0,
          limit: effectiveLimit,
          orderBy,
          isVirtual,
        }),
        getDocCount(doctype, filters, { isVirtual }),
      ]);
      const rows = doctype === 'RQ Worker' ? applyFiltersAndSortLocally(rawRows, filters, orderBy) : rawRows;
      const count = doctype === 'RQ Worker' && filters.length > 0 ? rows.length : rawCount;
      setDocs(rows);
      setTotalCount(count);
      setError('');
      if (!silent) setSelectedNames([]);
    } catch (err) {
      if (doctype === 'Background Task') {
        setFallbackState({ doctype, slug: 'system' });
        setError('');
        return;
      }
      setError(err?.message || `Unable to load ${doctype}`);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [doctype, pageSize, buildFilters, resolveOrderBy, navigate]);

  useEffect(() => {
    const timer = setTimeout(() => loadList(), 180);
    return () => clearTimeout(timer);
  }, [loadList]);

  useLiveSync((detail) => {
    if (fallbackWorkspaceSlug) return;
    if (detail?.source === 'interval') {
      if (selectedNamesRef.current.length > 0) return;
      if (errorRef.current) return;
      if (docsRef.current.length > pageSize) return;
      if (typeof window !== 'undefined' && window.scrollY > 80) return;
      if (listSettings?.disable_auto_refresh) return;
      if (metaRef.current?.is_virtual || NO_AUTO_INTERVAL_DOCTYPES.has(doctype)) return;
    }
    loadList({ silent: Boolean(detail?.silent) });
  });

  const handleLoadMore = async () => {
    setLoadingMore(true);
    try {
      const filters = buildFilters(meta);
      const isVirtual = Boolean(meta?.is_virtual);
      const orderBy = resolveOrderBy(meta);
      const more = await listDocs(doctype, {
        fields,
        filters,
        start: docs.length,
        limit: isVirtual ? Math.min(pageSize, 100) : pageSize,
        orderBy,
        isVirtual,
      });
      setDocs((prev) => {
        const seen = new Set(prev.map((r) => r.name));
        return [...prev, ...more.filter((m) => !seen.has(m.name))];
      });
    } catch (err) {
      setError(err?.message || t('common.loadError'));
    } finally {
      setLoadingMore(false);
    }
  };

  const titleField = meta?.title_field;

  const toggleSelect = (name) => {
    setSelectedNames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const showActionNotice = useCallback((msg) => {
    setActionNotice(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setActionNotice(''), 2600);
  }, []);

  const handleBulkDelete = async () => {
    if (!selectedNames.length) return;
    if (!window.confirm(t('listTools.confirmBulkDelete', { count: selectedNames.length }))) return;
    setError('');
    try {
      await bulkDeleteRecords(doctype, selectedNames);
      setSelectedNames([]);
      await loadList();
    } catch (err) {
      setError(err?.message || 'Bulk delete failed');
    }
  };

  const handleCopyToClipboard = async () => {
    if (!selectedNames.length) return;
    const selectedSet = new Set(selectedNames);
    const chosen = docs.filter((d) => selectedSet.has(d.name));
    if (chosen.length === 0) return;

    const cols = isCustomerDocType
      ? [
          { label: translateErpLabel('Customer Name', i18n.language), get: (r) => r.customer_name || r.name },
          {
            label: translateErpLabel('Status', i18n.language),
            get: (r) => (Number(r.disabled) === 1 ? t('common.disabled') : t('common.enabled')),
          },
          { label: translateErpLabel('Customer Type', i18n.language), get: (r) => r.customer_type || '' },
          { label: translateErpLabel('Customer Group', i18n.language), get: (r) => r.customer_group || '' },
          { label: translateErpLabel('Territory', i18n.language), get: (r) => r.territory || '' },
          { label: translateErpLabel('Billing Currency', i18n.language), get: (r) => r.default_currency || '' },
          { label: translateErpLabel('ID', i18n.language), get: (r) => r.name },
        ]
      : [
          { label: translateErpLabel('ID', i18n.language), get: (r) => r.name },
          ...extraColumns.map((col) => ({
            label: translateErpLabel(col.replace(/_/g, ' '), i18n.language),
            get: (r) => r[col] ?? '',
          })),
        ];

    const headerLine = cols.map((c) => c.label).join('\t');
    const rowLines = chosen.map((r) =>
      cols.map((c) => String(c.get(r) ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()).join('\t')
    );
    const tsv = [headerLine, ...rowLines].join('\n');

    try {
      await navigator.clipboard.writeText(tsv);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = tsv;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showActionNotice(t('listTools.copiedRows', { count: chosen.length }));
  };

  const handleBulkClearAssignment = async () => {
    if (!selectedNames.length) return;
    setError('');
    try {
      await bulkClearAssignments(doctype, selectedNames);
      setSelectedNames([]);
      showActionNotice(t('listTools.assignmentsCleared'));
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    }
  };

  const handleBulkApplyAssignmentRule = async () => {
    if (!selectedNames.length) return;
    setError('');
    try {
      await bulkApplyAssignmentRule(doctype, selectedNames);
      setSelectedNames([]);
      showActionNotice(t('listTools.assignmentRulesApplied'));
      await loadList();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    }
  };

  const handleBulkSubmitOrCancel = async (action) => {
    if (!selectedNames.length) return;
    const msgKey = action === 'cancel' ? 'listTools.confirmBulkCancel' : 'listTools.confirmBulkSubmit';
    if (!window.confirm(t(msgKey, { count: selectedNames.length }))) return;
    setError('');
    try {
      await bulkSubmitOrCancelRecords(doctype, selectedNames, action);
      setSelectedNames([]);
      await loadList();
    } catch (err) {
      setError(err?.message || t('common.saveError'));
    }
  };

  const isCustomerDocType = doctype === 'Customer';
  const isItemDocType = doctype === 'Item';
  const isPriceListDocType = doctype === 'Price List';
  const isTerritoryDocType = doctype === 'Territory';
  const isSalesPersonDocType = doctype === 'Sales Person';
  const isCustomerGroupDocType = doctype === 'Customer Group';
  const isAccountDocType = doctype === 'Account';
  const isSalesInvoiceDocType = doctype === 'Sales Invoice';
  const isPurchaseInvoiceDocType = doctype === 'Purchase Invoice';
  const isPaymentEntryDocType = doctype === 'Payment Entry';
  const isJournalEntryDocType = doctype === 'Journal Entry';
  const isCompanyDocType = doctype === 'Company';
  const isUserDocType = doctype === 'User';
  const isBranchDocType = doctype === 'Branch';
  const isDepartmentDocType = doctype === 'Department';
  const isDesignationDocType = doctype === 'Designation';
  const isHolidayListDocType = doctype === 'Holiday List';
  const isRoleDocType = doctype === 'Role';
  const isUserPermissionDocType = doctype === 'User Permission';
  const isAuthorizationRuleDocType = doctype === 'Authorization Rule';
  const isLetterHeadDocType = doctype === 'Letter Head';
  const isPrintFormatDocType = doctype === 'Print Format';
  const isEmailAccountDocType = doctype === 'Email Account';
  const isEmailTemplateDocType = doctype === 'Email Template';
  const isEmailDigestDocType = doctype === 'Email Digest';
  const isDataImportDocType = doctype === 'Data Import';
  const isBulkTransactionLogDocType = doctype === 'Bulk Transaction Log';
  const isTransactionDeletionRecordDocType = doctype === 'Transaction Deletion Record';
  const isIncomingCallSettingsDocType = doctype === 'Incoming Call Settings';
  const isVoiceCallSettingsDocType = doctype === 'Voice Call Settings';
  const isCallLogDocType = doctype === 'Call Log';
  const isTelephonyCallTypeDocType = doctype === 'Telephony Call Type';
  const isCommunicationMediumDocType = doctype === 'Communication Medium';
  const isCodeListDocType = doctype === 'Code List';
  const isCommonCodeDocType = doctype === 'Common Code';
  const hasInlineMetaHeader =
    isCustomerDocType ||
    isSalesInvoiceDocType ||
    isPurchaseInvoiceDocType ||
    isPaymentEntryDocType ||
    isJournalEntryDocType ||
    isItemDocType ||
    isPriceListDocType ||
    isTerritoryDocType ||
    isSalesPersonDocType ||
    isCompanyDocType ||
    isUserDocType ||
    isBranchDocType ||
    isDepartmentDocType ||
    isDesignationDocType ||
    isHolidayListDocType ||
    isRoleDocType ||
    isUserPermissionDocType ||
    isAuthorizationRuleDocType ||
    isLetterHeadDocType ||
    isPrintFormatDocType ||
    isEmailAccountDocType ||
    isEmailTemplateDocType ||
    isEmailDigestDocType ||
    isDataImportDocType ||
    isBulkTransactionLogDocType ||
    isTransactionDeletionRecordDocType ||
    isIncomingCallSettingsDocType ||
    isVoiceCallSettingsDocType ||
    isCallLogDocType ||
    isTelephonyCallTypeDocType ||
    isCommunicationMediumDocType ||
    isCodeListDocType ||
    isCommonCodeDocType;

  const handleToggleLike = async (e, row) => {
    e.stopPropagation();
    if (!currentUserEmail) return;
    const likedBy = parseJsonArray(row._liked_by);
    const alreadyLiked = likedBy.includes(currentUserEmail);
    const nextLikedBy = alreadyLiked
      ? likedBy.filter((u) => u !== currentUserEmail)
      : [...likedBy, currentUserEmail];

    setDocs((prev) =>
      prev.map((d) =>
        d.name === row.name ? { ...d, _liked_by: JSON.stringify(nextLikedBy) } : d
      )
    );
    try {
      await toggleDocLike(doctype, row.name, !alreadyLiked);
    } catch {
      setDocs((prev) =>
        prev.map((d) => (d.name === row.name ? { ...d, _liked_by: row._liked_by } : d))
      );
    }
  };

  const handlePrimaryAdd = () => {
    if (isAccountDocType) {
      setCoaParentAccount('');
      setQuickEntryOpen(true);
      return;
    }
    if (isCustomerGroupDocType) {
      setCgParentModal('All Customer Groups');
      setQuickEntryOpen(true);
      return;
    }
    if (isCustomerDocType || isItemDocType || isUserDocType || isBranchDocType || isDesignationDocType || isRoleDocType || isPrintFormatDocType) {
      setQuickEntryOpen(true);
      return;
    }
    const qs = searchParams.toString();
    navigate(`/doctype/${encodeURIComponent(doctype)}/new${qs ? `?${qs}` : ''}`);
  };

  const extraColumns = fields.filter(
    (f) =>
      !['name', 'modified', 'creation', 'docstatus', 'status', 'disabled', '_comments', '_liked_by', 'image', titleField].includes(
        f
      )
  );

  const canLoadMore = totalCount !== null && docs.length < totalCount;
  const allowCreate =
    !meta?.in_create &&
    !['Bulk Transaction Log', 'Transaction Deletion Record', 'Call Log'].includes(doctype) &&
    canCreateDocType(permissions, doctype);

  const headerDisplayTitle =
    viewMode === 'tree'
      ? isAccountDocType
        ? translateErpLabel('Chart of Accounts', i18n.language)
        : `${dtLabel} ${t('setupModule.treeSuffix')}`
      : viewMode === 'dashboard'
      ? `${dtLabel} ${t('listTools.dashboardTitleSuffix')}`
      : viewMode === 'image'
      ? `${dtLabel} ${t('listTools.imagesTitleSuffix')}`
      : dtLabel;

  if (fallbackWorkspaceSlug) {
    return (
      <WorkspacePage
        overrideSlug={fallbackWorkspaceSlug}
        overrideModuleId={fallbackWorkspaceSlug}
      />
    );
  }

  const listViewSwitcher = (
    <ListViewSwitcherMenu
      doctype={doctype}
      dtLabel={dtLabel}
      viewMode={viewMode}
      activeLayoutName={activeLayout?.name || ''}
      activeBoardName={activeBoard?.name || ''}
      supportsTree={isCustomerGroupDocType || isAccountDocType}
      onSelectTreeView={() => setViewMode('tree')}
      onSelectListView={(layout) => {
        setViewMode('list');
        if (!layout) {
          setActiveLayout(null);
          setAdvFilters([]);
        } else {
          setActiveLayout(layout);
          setAdvFilters(normalizeLayoutToAdv(layout.filters));
        }
      }}
      onSelectReportView={() => setViewMode('report')}
      onOpenReport={(reportName) =>
        navigate(`/desk/query-report/${encodeURIComponent(reportName)}`)
      }
      onSelectDashboardView={() => setViewMode('dashboard')}
      onSelectKanbanBoard={(board) => {
        setActiveBoard(board);
        setViewMode('kanban');
      }}
      onSelectImageView={() => setViewMode('image')}
      onOpenCreateLayout={(onRefresh) => setCreateLayoutModal({ open: true, onRefresh })}
      onOpenManageLayouts={(layouts, onRefresh) =>
        setManageLayoutsModal({ open: true, layouts, onRefresh })
      }
      onOpenCreateKanban={(onRefresh) => setCreateKanbanModal({ open: true, onRefresh })}
    />
  );

  return (
    <AppShell title={isAccountDocType && viewMode === 'tree' ? translateErpLabel('Chart of Accounts', i18n.language) : dtLabel}>
      <div className="stack-md">
        <div className="erp-card erp-card-amber doclist-top-card">
          <div
            className={`row-between doclist-header-row ${
              isUserPermissionDocType
                ? 'doclist-header-userperm'
                : isAccountDocType && viewMode === 'tree'
                ? 'doclist-header-account'
                : ''
            }`}
            style={{ marginBottom: viewMode === 'dashboard' ? 0 : 8 }}
          >
            <div className="doclist-title-group">
              <strong className="doclist-title">{headerDisplayTitle}</strong>
              {activeLayout && (
                <button
                  type="button"
                  className="chip active"
                  style={{ minHeight: 24, fontSize: 11.5, padding: '0 8px', gap: 4 }}
                  onClick={() => {
                    setActiveLayout(null);
                    setAdvFilters([]);
                  }}
                >
                  <span>{activeLayout.label}</span>
                  <X size={11} />
                </button>
              )}
              {!hasInlineMetaHeader && viewMode !== 'tree' && !listSettings?.disable_count && (
                <span style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                  {totalCount !== null ? `${docs.length} / ${totalCount}` : docs.length}
                </span>
              )}
            </div>

            <div className="dlv-toolbar-actions">
              {isUserPermissionDocType ? (
                <div className="dlv-userperm-row2">
                  <div className="dlv-userperm-extra-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setUserPermModal('add')}
                    >
                      {t('userPermissionModule.addUpdateBtn')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setUserPermModal('clear')}
                    >
                      {t('userPermissionModule.bulkDeleteBtn')}
                    </button>
                  </div>
                  {listViewSwitcher}
                </div>
              ) : isAccountDocType && viewMode === 'tree' ? (
                <div className="dlv-account-controls">
                  <div className="dlv-account-controls-left">
                    {listViewSwitcher}
                    <AccountViewDropdown company={coaCompany} />
                  </div>
                  <div className="dlv-account-controls-right">
                    <button
                      type="button"
                      className="icon-btn dlv-refresh-btn"
                      onClick={() => setTreeRefreshTick((n) => n + 1)}
                      disabled={loading}
                      title={t('common.refresh')}
                    >
                      <RefreshCw size={15} className={loading ? 'spin' : undefined} />
                    </button>
                    <AccountTreeMoreMenu
                      onRebuildDone={(ok) => {
                        setTreeRefreshTick((n) => n + 1);
                        if (ok) showNotice(t('accountModule.treeRebuilt'));
                      }}
                    />
                  </div>
                </div>
              ) : (
                <>
                  {(isCodeListDocType || isCommonCodeDocType) && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setImportModalOpen(true)}
                    >
                      {t('codeListModule.importGenericodeBtn')}
                    </button>
                  )}
                  {listViewSwitcher}
                </>
              )}

              {!(isAccountDocType && viewMode === 'tree') && (
                <>
                  <button
                    type="button"
                    className="icon-btn dlv-refresh-btn"
                    onClick={() => (viewMode === 'tree' ? setTreeRefreshTick((n) => n + 1) : loadList())}
                    disabled={loading}
                    title={t('common.refresh')}
                  >
                    <RefreshCw size={15} className={loading ? 'spin' : undefined} />
                  </button>

                  <ListMoreActionsMenu
                    doctype={doctype}
                    dtLabel={dtLabel}
                    meta={meta}
                    onOpenQuickFilters={() => setQuickFiltersModalOpen(true)}
                    onOpenListSettings={() => setListSettingsModalOpen(true)}
                    onOpenDoctypeSettings={() => setDtSettingsModalOpen(true)}
                    onOpenCustomize={() =>
                      navigate(`/settings/Customize%20Form?doc_type=${encodeURIComponent(doctype)}`)
                    }
                    onOpenUserPermissions={() =>
                      navigate(`/doctype/User%20Permission?allow=${encodeURIComponent(doctype)}`)
                    }
                    onOpenRolePermissions={() =>
                      navigate(`/page/permission-manager?doctype=${encodeURIComponent(doctype)}`)
                    }
                  />
                </>
              )}

              {selectedNames.length > 0 ? (
                <ListActionsMenu
                  doctype={doctype}
                  meta={meta}
                  permissions={permissions}
                  onCopy={handleCopyToClipboard}
                  onEdit={() => setBulkModal('edit')}
                  onExport={() => setBulkModal('export')}
                  onAssignTo={() => setBulkModal('assign')}
                  onClearAssignment={handleBulkClearAssignment}
                  onApplyAssignmentRule={handleBulkApplyAssignmentRule}
                  onAddTags={() => setBulkModal('tags')}
                  onPrint={() => setBulkModal('print')}
                  onSubmit={() => handleBulkSubmitOrCancel('submit')}
                  onCancel={() => handleBulkSubmitOrCancel('cancel')}
                  onDelete={handleBulkDelete}
                />
              ) : (
                allowCreate &&
                viewMode !== 'dashboard' && (
                  isAccountDocType && viewMode === 'tree' ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm dlv-account-add-btn"
                      onClick={handlePrimaryAdd}
                    >
                      <Plus size={15} />
                      <span>
                        {t('common.add')} {dtLabel}
                      </span>
                    </button>
                  ) : (
                    <div className="dlv-split-wrap" ref={addMenuRef}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm dlv-split-main"
                        onClick={handlePrimaryAdd}
                      >
                        <Plus size={15} />
                        <span className="doclist-add-full">
                          {t('common.add')} {dtLabel}
                        </span>
                        <span className="doclist-add-short">{t('common.add')}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm dlv-split-arrow"
                        onClick={() => setAddDropdownOpen((v) => !v)}
                        aria-label={t('common.moreOptions')}
                        aria-expanded={addDropdownOpen}
                      >
                        <ChevronDown size={14} />
                      </button>
                      {addDropdownOpen && (
                        <div className="dlv-popover dlv-import-popover">
                          <button
                            type="button"
                            className="dlv-import-item"
                            onClick={() => {
                              setAddDropdownOpen(false);
                              setImportModalOpen(true);
                            }}
                          >
                            <Download size={16} className="dlv-muted-icon" />
                            <div>
                              <div className="dlv-import-title">{t('listTools.importAction')}</div>
                              <div className="dlv-import-sub">{t('listTools.importSubtitle')}</div>
                            </div>
                          </button>
                        </div>
                      )}
                    </div>
                  )
                )
              )}
            </div>
          </div>

          {queryFilters.length > 0 && viewMode !== 'dashboard' && (
            <div className="chip-row" style={{ marginBottom: 10 }}>
              {queryFilters.map(([key, , val]) => (
                <button
                  key={key}
                  type="button"
                  className="chip active"
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    next.delete(key);
                    setSearchParams(next);
                  }}
                >
                  {key}: {val} ×
                </button>
              ))}
            </div>
          )}

          {viewMode !== 'dashboard' && viewMode !== 'tree' && (
            <div style={{ marginBottom: meta?.is_submittable ? 10 : 0 }}>
              <ListFilterBar
                doctype={doctype}
                meta={meta}
                customQuickFields={customQuickFields}
                stdValues={stdValues}
                onStdChange={(fieldname, nextVal) =>
                  setStdValues((prev) => ({ ...prev, [fieldname]: nextVal }))
                }
                advFilters={advFilters}
                onAdvChange={(next) => {
                  setActiveLayout(null);
                  setAdvFilters(next);
                }}
                sortField={activeSortField}
                sortOrder={activeSortOrder}
                onSortChange={(nextField, nextOrder) =>
                  setUserSort({ doctype, field: nextField, order: nextOrder })
                }
                onClearAll={() => {
                  setStdValues({});
                  setAdvFilters([]);
                  setDocstatusFilter('ALL');
                  setActiveLayout(null);
                  setLikedOnly(false);
                }}
              />
            </div>
          )}

          {meta?.is_submittable && viewMode !== 'dashboard' ? (
            <div className="chip-row">
              {[
                { val: 'ALL', label: t('common.all') },
                { val: '0', label: t('status.draft') },
                { val: '1', label: t('status.submitted') },
                { val: '2', label: t('status.cancelled') },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  className={`chip ${docstatusFilter === opt.val ? 'active' : ''}`}
                  onClick={() => setDocstatusFilter(opt.val)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {error && <div className="banner banner-danger">{error}</div>}
        {actionNotice && <div className="banner banner-success">{actionNotice}</div>}

        {viewMode === 'tree' && isAccountDocType ? (
          <AccountTreeView
            refreshSignal={treeRefreshTick}
            onCompanyChange={(comp) => setCoaCompany(comp)}
            onAddChildRequested={(parentAcc, comp) => {
              setCoaParentAccount(parentAcc || '');
              if (comp) setCoaCompany(comp);
              setQuickEntryOpen(true);
            }}
          />
        ) : viewMode === 'tree' && isCustomerGroupDocType ? (
          <CustomerGroupTreeView
            refreshSignal={treeRefreshTick}
            onAddChildRequested={(parentName) => {
              setCgParentModal(parentName || 'All Customer Groups');
              setQuickEntryOpen(true);
            }}
          />
        ) : viewMode === 'dashboard' ? (
          <CustomerDashboardView doctype={doctype} />
        ) : viewMode === 'kanban' ? (
          <ListKanbanView
            doctype={doctype}
            board={activeBoard}
            filters={buildFilters(meta)}
            onOpenDoc={(docId) =>
              navigate(`/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(docId)}`)
            }
          />
        ) : loading && docs.length === 0 ? (
          <AkurenLoader size="md" label={t('common.loading')} />
        ) : docs.length === 0 ? (
          ['Quotation', 'Sales Order', 'Delivery Note', 'Sales Invoice', 'Purchase Invoice', 'Payment Entry', 'Journal Entry', 'Pricing Rule', 'POS Profile', 'POS Invoice', 'Branch', 'Holiday List', 'User Permission', 'Authorization Rule', 'Email Digest', 'Bulk Transaction Log', 'Transaction Deletion Record', 'Incoming Call Settings', 'Voice Call Settings', 'Call Log', 'Telephony Call Type', 'Communication Medium', 'Code List', 'Common Code'].includes(doctype) ? (
            <div className="erp-card dlv-empty-state">
              <div className="dlv-empty-icon">
                {doctype === 'Delivery Note' ? (
                  <Truck size={24} />
                ) : doctype === 'Payment Entry' ? (
                  <Banknote size={24} />
                ) : doctype === 'Journal Entry' ? (
                  <SquarePen size={24} />
                ) : doctype === 'Sales Invoice' || doctype === 'Purchase Invoice' || doctype === 'POS Invoice' ? (
                  <ReceiptText size={24} />
                ) : doctype === 'POS Profile' ? (
                  <Monitor size={24} />
                ) : doctype === 'Pricing Rule' ? (
                  <BadgePercent size={24} />
                ) : doctype === 'Branch' ? (
                  <Store size={24} />
                ) : doctype === 'Holiday List' ? (
                  <CalendarOff size={24} />
                ) : doctype === 'Authorization Rule' ? (
                  <ShieldCheck size={24} />
                ) : doctype === 'Email Digest' ? (
                  <Mail size={24} />
                ) : doctype === 'Transaction Deletion Record' ? (
                  <Trash2 size={24} />
                ) : doctype === 'Incoming Call Settings' ? (
                  <PhoneIncoming size={24} />
                ) : doctype === 'Voice Call Settings' ? (
                  <PhoneCall size={24} />
                ) : doctype === 'Call Log' || doctype === 'Communication Medium' ? (
                  <Phone size={24} />
                ) : doctype === 'Telephony Call Type' ? (
                  <Tag size={24} />
                ) : doctype === 'Code List' ? (
                  <ListIcon size={24} />
                ) : doctype === 'Common Code' ? (
                  <Code size={24} />
                ) : (
                  <FileText size={24} />
                )}
              </div>
              <div className="dlv-empty-title">
                {doctype === 'Sales Order'
                  ? t('salesOrder.emptyTitle')
                  : doctype === 'Delivery Note'
                  ? t('deliveryNote.emptyTitle')
                  : doctype === 'Sales Invoice'
                  ? barFilters.length > 0 ||
                    queryFilters.length > 0 ||
                    docstatusFilter !== 'ALL' ||
                    likedOnly
                    ? t('salesInvoice.filteredEmptyTitle')
                    : t('salesInvoice.emptyTitle')
                  : doctype === 'Purchase Invoice'
                  ? barFilters.length > 0 ||
                    queryFilters.length > 0 ||
                    docstatusFilter !== 'ALL' ||
                    likedOnly
                    ? t('purchaseInvoice.filteredEmptyTitle')
                    : t('purchaseInvoice.emptyTitle')
                  : doctype === 'Payment Entry'
                  ? barFilters.length > 0 ||
                    queryFilters.length > 0 ||
                    docstatusFilter !== 'ALL' ||
                    likedOnly
                    ? t('paymentEntry.filteredEmptyTitle')
                    : t('paymentEntry.emptyTitle')
                  : doctype === 'Journal Entry'
                  ? barFilters.length > 0 ||
                    queryFilters.length > 0 ||
                    docstatusFilter !== 'ALL' ||
                    likedOnly
                    ? t('journalEntry.filteredEmptyTitle')
                    : t('journalEntry.emptyTitle')
                  : doctype === 'Pricing Rule'
                  ? t('pricingRule.emptyTitle')
                  : doctype === 'POS Profile'
                  ? t('posProfile.emptyTitle')
                  : doctype === 'POS Invoice'
                  ? t('posInvoice.emptyTitle')
                  : doctype === 'Branch'
                  ? t('branchModule.emptyTitle')
                  : doctype === 'Holiday List'
                  ? t('holidayListModule.emptyTitle')
                  : doctype === 'User Permission'
                  ? t('userPermissionModule.emptyTitle')
                  : doctype === 'Authorization Rule'
                  ? t('authorizationRuleModule.emptyTitle')
                  : doctype === 'Email Digest'
                  ? t('emailDigestModule.emptyTitle')
                  : doctype === 'Bulk Transaction Log'
                  ? t('bulkTransactionLogModule.emptyTitle')
                  : doctype === 'Transaction Deletion Record'
                  ? t('transactionDeletionModule.emptyTitle')
                  : doctype === 'Incoming Call Settings'
                  ? t('incomingCallSettingsModule.emptyTitle')
                  : doctype === 'Voice Call Settings'
                  ? t('voiceCallSettingsModule.emptyTitle')
                  : doctype === 'Call Log'
                  ? t('callLogModule.emptyTitle')
                  : doctype === 'Telephony Call Type'
                  ? t('telephonyCallTypeModule.emptyTitle')
                  : doctype === 'Communication Medium'
                  ? t('communicationMediumModule.emptyTitle')
                  : doctype === 'Code List'
                  ? t('codeListModule.emptyTitle')
                  : doctype === 'Common Code'
                  ? t('commonCodeModule.emptyTitle')
                  : t('quotation.emptyTitle')}
              </div>
              <div className="dlv-empty-sub">
                {doctype === 'Sales Order'
                  ? t('salesOrder.emptySubtitle')
                  : doctype === 'Delivery Note'
                  ? t('deliveryNote.emptySubtitle')
                  : doctype === 'Sales Invoice'
                  ? barFilters.length > 0 ||
                    queryFilters.length > 0 ||
                    docstatusFilter !== 'ALL' ||
                    likedOnly
                    ? t('salesInvoice.filteredEmptySubtitle')
                    : t('salesInvoice.emptySubtitle')
                  : doctype === 'Purchase Invoice'
                  ? barFilters.length > 0 ||
                    queryFilters.length > 0 ||
                    docstatusFilter !== 'ALL' ||
                    likedOnly
                    ? t('purchaseInvoice.filteredEmptySubtitle')
                    : t('purchaseInvoice.emptySubtitle')
                  : doctype === 'Payment Entry'
                  ? barFilters.length > 0 ||
                    queryFilters.length > 0 ||
                    docstatusFilter !== 'ALL' ||
                    likedOnly
                    ? t('paymentEntry.filteredEmptySubtitle')
                    : t('paymentEntry.emptySubtitle')
                  : doctype === 'Journal Entry'
                  ? barFilters.length > 0 ||
                    queryFilters.length > 0 ||
                    docstatusFilter !== 'ALL' ||
                    likedOnly
                    ? t('journalEntry.filteredEmptySubtitle')
                    : t('journalEntry.emptySubtitle')
                  : doctype === 'Pricing Rule'
                  ? t('pricingRule.emptySubtitle')
                  : doctype === 'POS Profile'
                  ? t('posProfile.emptySubtitle')
                  : doctype === 'POS Invoice'
                  ? t('posInvoice.emptySubtitle')
                  : doctype === 'Branch'
                  ? t('branchModule.emptySubtitle')
                  : doctype === 'Holiday List'
                  ? t('holidayListModule.emptySubtitle')
                  : doctype === 'User Permission'
                  ? t('userPermissionModule.emptySubtitle')
                  : doctype === 'Authorization Rule'
                  ? t('authorizationRuleModule.emptySubtitle')
                  : doctype === 'Email Digest'
                  ? t('emailDigestModule.emptySubtitle')
                  : doctype === 'Bulk Transaction Log'
                  ? t('bulkTransactionLogModule.emptySubtitle')
                  : doctype === 'Transaction Deletion Record'
                  ? t('transactionDeletionModule.emptySubtitle')
                  : doctype === 'Incoming Call Settings'
                  ? t('incomingCallSettingsModule.emptySubtitle')
                  : doctype === 'Voice Call Settings'
                  ? t('voiceCallSettingsModule.emptySubtitle')
                  : doctype === 'Call Log'
                  ? t('callLogModule.emptySubtitle')
                  : doctype === 'Telephony Call Type'
                  ? t('telephonyCallTypeModule.emptySubtitle')
                  : doctype === 'Communication Medium'
                  ? t('communicationMediumModule.emptySubtitle')
                  : doctype === 'Code List'
                  ? t('codeListModule.emptySubtitle')
                  : doctype === 'Common Code'
                  ? t('commonCodeModule.emptySubtitle')
                  : t('quotation.emptySubtitle')}
              </div>
              {!['Bulk Transaction Log', 'Transaction Deletion Record', 'Call Log'].includes(doctype) && (
              <div className="dlv-empty-actions">
                {allowCreate && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handlePrimaryAdd}
                  >
                    <Plus size={14} />{' '}
                    {doctype === 'Sales Order'
                      ? t('salesOrder.createBtn')
                      : t('quotation.createBtn')}
                  </button>
                )}
                {!['POS Profile', 'Email Digest', 'Incoming Call Settings', 'Voice Call Settings', 'Telephony Call Type', 'Communication Medium', 'Code List', 'Common Code'].includes(doctype) && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setImportModalOpen(true)}
                  >
                    <Download size={14} /> {t('listTools.importAction')}
                  </button>
                )}
                {!['POS Invoice', 'Incoming Call Settings', 'Voice Call Settings', 'Telephony Call Type', 'Communication Medium', 'Code List', 'Common Code'].includes(doctype) && (
                  <a
                    href={
                      doctype === 'Sales Order'
                        ? 'https://docs.erpnext.com/docs/user/manual/en/selling/sales-order'
                        : doctype === 'Delivery Note'
                        ? 'https://docs.erpnext.com/docs/user/manual/en/stock/delivery-note'
                        : doctype === 'Sales Invoice'
                        ? 'https://docs.erpnext.com/docs/user/manual/en/accounts/sales-invoice'
                        : doctype === 'Purchase Invoice'
                        ? 'https://docs.erpnext.com/docs/user/manual/en/accounts/purchase-invoice'
                        : doctype === 'Payment Entry'
                        ? 'https://docs.erpnext.com/docs/user/manual/en/accounts/payment-entry'
                        : doctype === 'Journal Entry'
                        ? 'https://docs.erpnext.com/docs/user/manual/en/accounts/journal-entry'
                        : doctype === 'Pricing Rule'
                        ? 'https://docs.erpnext.com/docs/user/manual/en/accounts/pricing-rule'
                        : doctype === 'POS Profile'
                        ? 'https://docs.erpnext.com/docs/user/manual/en/accounts/pos-profile'
                        : doctype === 'Branch'
                        ? 'https://docs.erpnext.com/docs/user/manual/en/branch'
                        : doctype === 'Holiday List'
                        ? 'https://docs.erpnext.com/docs/user/manual/en/holiday-list'
                        : doctype === 'User Permission'
                        ? 'https://docs.erpnext.com/docs/user/manual/en/user-permissions'
                        : doctype === 'Authorization Rule'
                        ? 'https://docs.erpnext.com/docs/user/manual/en/authorization-rule'
                        : doctype === 'Email Digest'
                        ? 'https://docs.erpnext.com/docs/user/manual/en/setting-up/email/email-digest'
                        : 'https://docs.erpnext.com/docs/user/manual/en/selling/quotation'
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    <ExternalLink size={14} /> {t('quotation.documentationBtn')}
                  </a>
                )}
              </div>
              )}
            </div>
          ) : (
            <div className="erp-card center-state">
              <span>{t('common.noRecords')}</span>
              {allowCreate && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handlePrimaryAdd}
                >
                  <Plus size={15} /> {t('common.add')} {dtLabel}
                </button>
              )}
            </div>
          )
        ) : viewMode === 'image' ? (
          <>
            {selectedNames.length > 0 && (
              <div className="erp-card" style={{ padding: '6px 10px' }}>
                <ListSelectionBar count={selectedNames.length} onClear={() => setSelectedNames([])} />
              </div>
            )}
            <ListImageView
              doctype={doctype}
              meta={meta}
              docs={docs}
              titleField={titleField || 'name'}
              selectedSet={new Set(selectedNames)}
              onToggleSelect={toggleSelect}
              onOpenDoc={(docId) =>
                navigate(`/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(docId)}`)
              }
              pageSize={pageSize}
              pageSizes={PAGE_SIZES}
              onChangePageSize={(sz) => updateSection('lists', { pageSize: sz })}
              hasMore={canLoadMore}
              loadingMore={loadingMore}
              onLoadMore={handleLoadMore}
            />
          </>
        ) : viewMode === 'report' ? (
          <ListReportView
            doctype={doctype}
            meta={meta}
            docs={docs}
            fields={
              isCustomerDocType
                ? [
                    'customer_name',
                    'customer_type',
                    'customer_group',
                    'territory',
                    'default_currency',
                    'name',
                  ]
                : isItemDocType
                ? ['item_name', 'item_group', 'stock_uom', 'valuation_rate', 'brand', 'name']
                : isPriceListDocType
                ? ['name', 'enabled', 'currency', 'buying', 'selling']
                : isTerritoryDocType
                ? ['name', 'territory_name', 'parent_territory', 'is_group', 'territory_manager']
                : isSalesPersonDocType
                ? ['name', 'enabled', 'sales_person_name', 'parent_sales_person', 'is_group']
                : isCompanyDocType
                ? ['name', 'default_currency', 'country', 'is_group', 'enable_perpetual_inventory']
                : isUserDocType
                ? ['full_name', 'enabled', 'user_type', 'name']
                : isBranchDocType
                ? ['name', 'branch']
                : isDepartmentDocType
                ? ['name', 'disabled', 'department_name', 'parent_department', 'is_group']
                : isDesignationDocType
                ? ['name', 'designation_name']
                : isHolidayListDocType
                ? ['name', 'holiday_list_name', 'from_date', 'to_date', 'total_holidays']
                : isRoleDocType
                ? ['name', 'disabled', 'is_custom', 'desk_access']
                : isUserPermissionDocType
                ? ['name', 'user', 'allow', 'for_value', 'is_default']
                : isAuthorizationRuleDocType
                ? ['name', 'transaction', 'based_on', 'master_name', 'company', 'system_role', 'value']
                : isLetterHeadDocType
                ? ['name', 'disabled', 'letter_head_name', 'is_default']
                : isPrintFormatDocType
                ? ['name', 'disabled', 'doc_type', 'report']
                : isEmailAccountDocType
                ? ['name', 'email_id', 'domain', 'default_outgoing', 'default_incoming']
                : isEmailTemplateDocType
                ? ['name', 'subject', 'response', 'response_html', 'use_html']
                : isEmailDigestDocType
                ? ['name', 'enabled', 'company', 'frequency']
                : isDataImportDocType
                ? ['name', 'status', 'reference_doctype', 'import_type', 'import_file', 'google_sheets_url']
                : isBulkTransactionLogDocType
                ? ['name', 'date', 'log_entries', 'succeeded', 'failed']
                : isTransactionDeletionRecordDocType
                ? ['name', 'status', 'company']
                : isIncomingCallSettingsDocType
                ? ['name', 'call_routing', 'greeting_message']
                : isVoiceCallSettingsDocType
                ? ['name', 'user', 'call_receiving_device']
                : isCallLogDocType
                ? ['name', 'from', 'status', 'to', 'duration']
                : isTelephonyCallTypeDocType
                ? ['name', 'call_type']
                : isCommunicationMediumDocType
                ? ['name', 'communication_medium_type', 'disabled']
                : isCodeListDocType
                ? ['name', 'title', 'canonical_uri', 'version']
                : isCommonCodeDocType
                ? ['name', 'title', 'code_list', 'common_code', 'description']
                : fields.filter((f) => !['_comments', '_liked_by'].includes(f))
            }
            onOpenDoc={(docId) =>
              navigate(`/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(docId)}`)
            }
          />
        ) : isCustomerDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('Customer Name', i18n.language)}</th>
                    <th>{translateErpLabel('Status', i18n.language)}</th>
                    <th>{translateErpLabel('Customer Type', i18n.language)}</th>
                    <th>{translateErpLabel('Customer Group', i18n.language)}</th>
                    <th>{translateErpLabel('Territory', i18n.language)}</th>
                    <th>{translateErpLabel('Billing Currency', i18n.language)}</th>
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const isDisabled = Number(row.disabled) === 1;
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.customer_name || row.name}</strong>
                      </td>
                      <td>
                        <span className={`dlv-status-pill ${isDisabled ? 'disabled' : 'enabled'}`}>
                          {isDisabled ? t('common.disabled') : t('common.enabled')}
                        </span>
                      </td>
                      <td>
                        {row.customer_type ? (
                          <span className="dlv-type-pill">
                            {translateErpLabel(row.customer_type, i18n.language)}
                          </span>
                        ) : (
                          ''
                        )}
                      </td>
                      <td className="dlv-muted-cell">
                        <span className="dlv-ellipsis">{row.customer_group || ''}</span>
                      </td>
                      <td className="dlv-muted-cell">
                        <span className="dlv-ellipsis">{row.territory || ''}</span>
                      </td>
                      <td className="dlv-muted-cell">{row.default_currency || ''}</td>
                      <td className="dlv-id-cell">
                        <span className="dlv-ellipsis">{row.name}</span>
                      </td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isItemDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('Item Name', i18n.language)}</th>
                    <th>{translateErpLabel('Item Group', i18n.language)}</th>
                    <th>{translateErpLabel('Default Unit of Measure', i18n.language)}</th>
                    <th style={{ textAlign: 'right' }}>
                      {translateErpLabel('Valuation Rate', i18n.language)}
                    </th>
                    <th>{translateErpLabel('Brand', i18n.language)}</th>
                    <th>{translateErpLabel('Item Code', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);
                  const valRate = Number(row.valuation_rate) || 0;

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.item_name || row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">
                        <span className="dlv-ellipsis">{row.item_group || ''}</span>
                      </td>
                      <td className="dlv-muted-cell">{row.stock_uom || ''}</td>
                      <td className="dlv-muted-cell" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        ₹ {valRate.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="dlv-muted-cell">
                        <span className="dlv-ellipsis">{row.brand || ''}</span>
                      </td>
                      <td className="dlv-id-cell">
                        <span className="dlv-ellipsis">{row.name}</span>
                      </td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isPriceListDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Status', i18n.language)}</th>
                    <th>{translateErpLabel('Currency', i18n.language)}</th>
                    <th>{translateErpLabel('Buying', i18n.language)}</th>
                    <th>{translateErpLabel('Selling', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const isEnabled = row.enabled === undefined ? true : Number(row.enabled) !== 0;
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td>
                        <span className={`dlv-status-pill ${isEnabled ? 'enabled' : 'disabled'}`}>
                          {isEnabled ? t('common.enabled') : t('common.disabled')}
                        </span>
                      </td>
                      <td className="dlv-muted-cell">{row.currency || ''}</td>
                      <td>
                        <input
                          type="checkbox"
                          className="dlv-cell-check"
                          checked={Boolean(Number(row.buying))}
                          readOnly
                          tabIndex={-1}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => {}}
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          className="dlv-cell-check"
                          checked={Boolean(Number(row.selling))}
                          readOnly
                          tabIndex={-1}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => {}}
                        />
                      </td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isTerritoryDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Territory Name', i18n.language)}</th>
                    <th>{translateErpLabel('Parent Territory', i18n.language)}</th>
                    <th>{translateErpLabel('Is Group', i18n.language)}</th>
                    <th>{translateErpLabel('Territory Manager', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">{row.territory_name || row.name}</td>
                      <td className="dlv-muted-cell">{row.parent_territory || ''}</td>
                      <td>
                        <input
                          type="checkbox"
                          className="dlv-cell-check"
                          checked={Boolean(Number(row.is_group))}
                          readOnly
                          tabIndex={-1}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => {}}
                        />
                      </td>
                      <td className="dlv-muted-cell">{row.territory_manager || ''}</td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isSalesPersonDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Status', i18n.language)}</th>
                    <th>{translateErpLabel('Sales Person Name', i18n.language)}</th>
                    <th>{translateErpLabel('Parent Sales Person', i18n.language)}</th>
                    <th>{translateErpLabel('Is Group', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const isEnabled = row.enabled === undefined ? true : Number(row.enabled) !== 0;
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td>
                        <span className={`dlv-status-pill ${isEnabled ? 'enabled' : 'disabled'}`}>
                          {isEnabled ? t('common.enabled') : t('common.disabled')}
                        </span>
                      </td>
                      <td className="dlv-muted-cell">{row.sales_person_name || row.name}</td>
                      <td className="dlv-muted-cell">{row.parent_sales_person || ''}</td>
                      <td>
                        <input
                          type="checkbox"
                          className="dlv-cell-check"
                          checked={Boolean(Number(row.is_group))}
                          readOnly
                          tabIndex={-1}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => {}}
                        />
                      </td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isCompanyDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Default Currency', i18n.language)}</th>
                    <th>{translateErpLabel('Country', i18n.language)}</th>
                    <th>{translateErpLabel('Is Group', i18n.language)}</th>
                    <th>{translateErpLabel('Enable Perpetual Inventory', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">{row.default_currency || ''}</td>
                      <td className="dlv-muted-cell">{row.country || ''}</td>
                      <td>
                        <input
                          type="checkbox"
                          className="dlv-cell-check"
                          checked={Boolean(Number(row.is_group))}
                          readOnly
                          tabIndex={-1}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => {}}
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          className="dlv-cell-check"
                          checked={Boolean(Number(row.enable_perpetual_inventory))}
                          readOnly
                          tabIndex={-1}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => {}}
                        />
                      </td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isUserDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('Full Name', i18n.language)}</th>
                    <th>{translateErpLabel('Status', i18n.language)}</th>
                    <th>{translateErpLabel('User Type', i18n.language)}</th>
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const isActive = row.enabled === undefined ? true : Number(row.enabled) !== 0;
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.full_name || row.name}</strong>
                      </td>
                      <td>
                        <span className={`dlv-status-pill ${isActive ? 'enabled' : 'disabled'}`}>
                          {translateErpLabel(isActive ? 'Active' : 'Disabled', i18n.language)}
                        </span>
                      </td>
                      <td className="dlv-muted-cell">{row.user_type || ''}</td>
                      <td className="dlv-muted-cell">{row.name}</td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isBranchDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Branch', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">{row.branch || row.name}</td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isDepartmentDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Status', i18n.language)}</th>
                    <th>{translateErpLabel('Department', i18n.language)}</th>
                    <th>{translateErpLabel('Parent Department', i18n.language)}</th>
                    <th>{translateErpLabel('Is Group', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const isEnabled = !Number(row.disabled);
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td>
                        <span className={`dlv-status-pill ${isEnabled ? 'enabled' : 'disabled'}`}>
                          {isEnabled ? t('common.enabled') : t('common.disabled')}
                        </span>
                      </td>
                      <td className="dlv-muted-cell">{row.department_name || row.name}</td>
                      <td className="dlv-muted-cell">{row.parent_department || ''}</td>
                      <td>
                        <input
                          type="checkbox"
                          className="dlv-cell-check"
                          checked={Boolean(Number(row.is_group))}
                          readOnly
                          tabIndex={-1}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => {}}
                        />
                      </td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isDesignationDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Designation', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">{row.designation_name || row.name}</td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isHolidayListDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Holiday List Name', i18n.language)}</th>
                    <th>{translateErpLabel('From Date', i18n.language)}</th>
                    <th>{translateErpLabel('To Date', i18n.language)}</th>
                    <th>{translateErpLabel('Total Holidays', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">{row.holiday_list_name || row.name}</td>
                      <td className="dlv-muted-cell">{row.from_date || ''}</td>
                      <td className="dlv-muted-cell">{row.to_date || ''}</td>
                      <td className="dlv-muted-cell">{row.total_holidays ?? 0}</td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isRoleDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Status', i18n.language)}</th>
                    <th>{translateErpLabel('Is Custom', i18n.language)}</th>
                    <th>{translateErpLabel('Desk Access', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const isEnabled = !Number(row.disabled);
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td>
                        <span className={`dlv-status-pill ${isEnabled ? 'enabled' : 'disabled'}`}>
                          {isEnabled ? t('common.enabled') : t('common.disabled')}
                        </span>
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          className="dlv-cell-check"
                          checked={Boolean(Number(row.is_custom))}
                          readOnly
                          tabIndex={-1}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => {}}
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          className="dlv-cell-check"
                          checked={row.desk_access === undefined ? true : Boolean(Number(row.desk_access))}
                          readOnly
                          tabIndex={-1}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => {}}
                        />
                      </td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isUserPermissionDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('User', i18n.language)}</th>
                    <th>{translateErpLabel('Allow', i18n.language)}</th>
                    <th>{translateErpLabel('For Value', i18n.language)}</th>
                    <th>{translateErpLabel('Is Default', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">{row.user || ''}</td>
                      <td className="dlv-muted-cell">{row.allow || ''}</td>
                      <td className="dlv-muted-cell">{row.for_value || ''}</td>
                      <td>
                        <input
                          type="checkbox"
                          className="dlv-cell-check"
                          checked={Boolean(Number(row.is_default))}
                          readOnly
                          tabIndex={-1}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => {}}
                        />
                      </td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isAuthorizationRuleDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Transaction', i18n.language)}</th>
                    <th>{translateErpLabel('Based On', i18n.language)}</th>
                    <th>{translateErpLabel('Customer / Item / Item Group', i18n.language)}</th>
                    <th>{translateErpLabel('Company', i18n.language)}</th>
                    <th>{translateErpLabel('Applicable To (Role)', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">
                        {row.transaction ? translateErpLabel(row.transaction, i18n.language) : ''}
                      </td>
                      <td className="dlv-muted-cell">
                        {row.based_on ? translateErpLabel(row.based_on, i18n.language) : ''}
                      </td>
                      <td className="dlv-muted-cell">{row.master_name || ''}</td>
                      <td className="dlv-muted-cell">{row.company || ''}</td>
                      <td className="dlv-muted-cell">{row.system_role || ''}</td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isLetterHeadDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Status', i18n.language)}</th>
                    <th>{translateErpLabel('Letter Head Name', i18n.language)}</th>
                    <th>{translateErpLabel('Disabled', i18n.language)}</th>
                    <th>{translateErpLabel('Default Letter Head', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const isEnabled = !Number(row.disabled);
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td>
                        <span className={`dlv-status-pill ${isEnabled ? 'enabled' : 'disabled'}`}>
                          {isEnabled ? t('common.enabled') : t('common.disabled')}
                        </span>
                      </td>
                      <td className="dlv-muted-cell">{row.letter_head_name || row.name || ''}</td>
                      <td>
                        <input
                          type="checkbox"
                          className="dlv-cell-check"
                          checked={Boolean(Number(row.disabled))}
                          readOnly
                          tabIndex={-1}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => {}}
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          className="dlv-cell-check"
                          checked={Boolean(Number(row.is_default))}
                          readOnly
                          tabIndex={-1}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => {}}
                        />
                      </td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isPrintFormatDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Status', i18n.language)}</th>
                    <th>{translateErpLabel('DocType', i18n.language)}</th>
                    <th>{translateErpLabel('Report', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const isEnabled = !Number(row.disabled);
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td>
                        <span className={`dlv-status-pill ${isEnabled ? 'enabled' : 'disabled'}`}>
                          {isEnabled ? t('common.enabled') : t('common.disabled')}
                        </span>
                      </td>
                      <td className="dlv-muted-cell">{row.doc_type || ''}</td>
                      <td className="dlv-muted-cell">{row.report || ''}</td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isEmailAccountDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Status', i18n.language)}</th>
                    <th>{translateErpLabel('Email Address', i18n.language)}</th>
                    <th>{translateErpLabel('Domain', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const isDefaultSending = Boolean(Number(row.default_outgoing));
                  const isDefaultInbox = !isDefaultSending && Boolean(Number(row.default_incoming));
                  const isActive =
                    isDefaultSending ||
                    isDefaultInbox ||
                    Boolean(Number(row.enable_incoming) || Number(row.enable_outgoing));
                  const statusLabel = isDefaultSending
                    ? 'Default Sending'
                    : isDefaultInbox
                    ? 'Default Inbox'
                    : isActive
                    ? 'Active'
                    : 'Inactive';
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td>
                        <span className={`dlv-status-pill ${isActive ? 'enabled' : 'disabled'}`}>
                          {translateErpLabel(statusLabel, i18n.language)}
                        </span>
                      </td>
                      <td className="dlv-muted-cell">{row.email_id || ''}</td>
                      <td className="dlv-muted-cell">{row.domain || ''}</td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isEmailTemplateDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Subject', i18n.language)}</th>
                    <th>{translateErpLabel('Response', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const rawResp = Number(row.use_html)
                    ? row.response_html || row.response || ''
                    : row.response || row.response_html || '';
                  const plainResp = String(rawResp)
                    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
                    .replace(/<[^>]+>/g, ' ')
                    .replace(/&nbsp;/gi, ' ')
                    .replace(/\s+/g, ' ')
                    .trim();
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">
                        <span className="dlv-ellipsis">{row.subject || ''}</span>
                      </td>
                      <td className="dlv-muted-cell">
                        <span className="dlv-ellipsis">{plainResp}</span>
                      </td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isEmailDigestDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Status', i18n.language)}</th>
                    <th>{translateErpLabel('For Company', i18n.language)}</th>
                    <th>{translateErpLabel('How frequently?', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const isEnabled = Boolean(Number(row.enabled));
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td>
                        <span className={`dlv-status-pill ${isEnabled ? 'enabled' : 'disabled'}`}>
                          {translateErpLabel(isEnabled ? 'Enabled' : 'Disabled', i18n.language)}
                        </span>
                      </td>
                      <td className="dlv-muted-cell">{row.company || ''}</td>
                      <td className="dlv-muted-cell">
                        {row.frequency ? translateErpLabel(row.frequency, i18n.language) : ''}
                      </td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isDataImportDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Status', i18n.language)}</th>
                    <th>{translateErpLabel('Document Type', i18n.language)}</th>
                    <th>{translateErpLabel('Import Type', i18n.language)}</th>
                    <th>{translateErpLabel('Import File', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const statusStr = row.status || 'Pending';
                  const statusCls =
                    statusStr === 'Success'
                      ? 'success'
                      : statusStr === 'Error' || statusStr === 'Timed Out'
                      ? 'error'
                      : 'pending';
                  const importTypeShort =
                    row.import_type === 'Update Existing Records'
                      ? 'Update'
                      : row.import_type === 'Insert New Records'
                      ? 'Insert'
                      : row.import_type || '';
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td>
                        <span className={`dlv-di-pill ${statusCls}`}>
                          {translateErpLabel(statusStr, i18n.language)}
                        </span>
                      </td>
                      <td className="dlv-muted-cell">
                        {row.reference_doctype
                          ? translateErpLabel(row.reference_doctype, i18n.language)
                          : ''}
                      </td>
                      <td className="dlv-muted-cell">
                        {importTypeShort ? translateErpLabel(importTypeShort, i18n.language) : ''}
                      </td>
                      <td className="dlv-muted-cell">
                        <span className="dlv-ellipsis">
                          {row.import_file || row.google_sheets_url || ''}
                        </span>
                      </td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isBulkTransactionLogDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Date', i18n.language)}</th>
                    <th>{translateErpLabel('Log Entries', i18n.language)}</th>
                    <th>{translateErpLabel('Succeeded', i18n.language)}</th>
                    <th>{translateErpLabel('Failed', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">{row.date || ''}</td>
                      <td className="dlv-muted-cell">{row.log_entries ?? 0}</td>
                      <td className="dlv-muted-cell">{row.succeeded ?? 0}</td>
                      <td className="dlv-muted-cell">{row.failed ?? 0}</td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isTransactionDeletionRecordDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Status', i18n.language)}</th>
                    <th>{translateErpLabel('Company', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const statusStr = row.status || 'Queued';
                  const statusCls =
                    statusStr === 'Completed'
                      ? 'success'
                      : statusStr === 'Failed' || statusStr === 'Cancelled'
                      ? 'error'
                      : 'pending';
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td>
                        <span className={`dlv-di-pill ${statusCls}`}>
                          {translateErpLabel(statusStr, i18n.language)}
                        </span>
                      </td>
                      <td className="dlv-muted-cell">{row.company || ''}</td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isIncomingCallSettingsDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Call Routing', i18n.language)}</th>
                    <th>{translateErpLabel('Greeting Message', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">
                        {row.call_routing ? translateErpLabel(row.call_routing, i18n.language) : ''}
                      </td>
                      <td className="dlv-muted-cell">{row.greeting_message || ''}</td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isVoiceCallSettingsDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('User', i18n.language)}</th>
                    <th>{translateErpLabel('Call Receiving Device', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">{row.user || ''}</td>
                      <td className="dlv-muted-cell">
                        {row.call_receiving_device
                          ? translateErpLabel(row.call_receiving_device, i18n.language)
                          : ''}
                      </td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isCallLogDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('From', i18n.language)}</th>
                    <th>{translateErpLabel('Status', i18n.language)}</th>
                    <th>{translateErpLabel('To', i18n.language)}</th>
                    <th>{translateErpLabel('Duration', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const statusStr = row.status || 'Completed';
                  const statusCls =
                    statusStr === 'Completed'
                      ? 'success'
                      : ['Failed', 'Busy', 'No Answer', 'Canceled'].includes(statusStr)
                      ? 'error'
                      : 'pending';
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">{row.from || ''}</td>
                      <td>
                        <span className={`dlv-di-pill ${statusCls}`}>
                          {translateErpLabel(statusStr, i18n.language)}
                        </span>
                      </td>
                      <td className="dlv-muted-cell">{row.to || ''}</td>
                      <td className="dlv-muted-cell">{row.duration ?? ''}</td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isTelephonyCallTypeDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Call Type', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">{row.call_type || ''}</td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isCommunicationMediumDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Status', i18n.language)}</th>
                    <th>{translateErpLabel('Communication Medium Type', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const isDisabled = Boolean(Number(row.disabled));
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td>
                        <span className={`dlv-di-pill ${isDisabled ? 'error' : 'success'}`}>
                          {translateErpLabel(isDisabled ? 'Disabled' : 'Enabled', i18n.language)}
                        </span>
                      </td>
                      <td className="dlv-muted-cell">
                        {row.communication_medium_type
                          ? translateErpLabel(row.communication_medium_type, i18n.language)
                          : ''}
                      </td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isCodeListDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Title', i18n.language)}</th>
                    <th>{translateErpLabel('Canonical URI', i18n.language)}</th>
                    <th>{translateErpLabel('Version', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">{row.title || ''}</td>
                      <td className="dlv-muted-cell">{row.canonical_uri || ''}</td>
                      <td className="dlv-muted-cell">{row.version || ''}</td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : isCommonCodeDocType ? (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table dlv-customer-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    <th>{translateErpLabel('Title', i18n.language)}</th>
                    <th>{translateErpLabel('Code List', i18n.language)}</th>
                    <th>{translateErpLabel('Common Code', i18n.language)}</th>
                    <th className="dlv-meta-col-head">
                      <div className="dlv-meta-header-inner">
                        {!listSettings?.disable_count && (
                          <span>
                            {docs.length} {t('listTools.ofCount')} {totalCount ?? docs.length}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`dlv-heart-btn ${likedOnly ? 'liked' : ''}`}
                          onClick={() => setLikedOnly((v) => !v)}
                          title={t('listTools.likedItemsFilter')}
                        >
                          <Heart size={14} fill={likedOnly ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const likedBy = parseJsonArray(row._liked_by);
                  const commentsArr = parseJsonArray(row._comments);
                  const isLiked = Boolean(currentUserEmail && likedBy.includes(currentUserEmail));
                  const ageText = formatRelativeAge(row.creation || row.modified);

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td className="dlv-cust-name-cell">
                        <strong className="dlv-ellipsis">{row.name}</strong>
                      </td>
                      <td className="dlv-muted-cell">{row.title || ''}</td>
                      <td className="dlv-muted-cell">{row.code_list || ''}</td>
                      <td className="dlv-muted-cell">{row.common_code || ''}</td>
                      <td className="dlv-meta-cell" onClick={(e) => e.stopPropagation()}>
                        <div className="dlv-meta-row-inner">
                          {ageText && <span className="dlv-age-text">{ageText}</span>}
                          {!listSettings?.disable_comment_count && (
                            <span className="dlv-comment-count">
                              <MessageSquare size={12} />
                              <span>{commentsArr.length}</span>
                            </span>
                          )}
                          <span className="dlv-dot-sep">·</span>
                          <button
                            type="button"
                            className={`dlv-heart-btn ${isLiked ? 'liked' : ''}`}
                            onClick={(e) => handleToggleLike(e, row)}
                            aria-label="Like"
                          >
                            <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div
            className="erp-card frappe-table-scroll"
            style={{ padding: 0, opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
          >
            <table className="frappe-list-table">
              <thead>
                {prefs.lists.allowBulkActions && selectedNames.length > 0 ? (
                  <tr className="dlv-selection-thead-row">
                    <th colSpan={99}>
                      <ListSelectionBar
                        count={selectedNames.length}
                        onClear={() => setSelectedNames([])}
                      />
                    </th>
                  </tr>
                ) : (
                  <tr>
                    {prefs.lists.allowBulkActions && (
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={docs.length > 0 && selectedNames.length === docs.length}
                          onChange={(e) =>
                            setSelectedNames(e.target.checked ? docs.map((d) => d.name) : [])
                          }
                        />
                      </th>
                    )}
                    <th>{translateErpLabel('ID', i18n.language)}</th>
                    {extraColumns.map((col) => (
                      <th key={col}>{translateErpLabel(col.replace(/_/g, ' '), i18n.language)}</th>
                    ))}
                    {(meta?.is_submittable || fields.includes('status')) && (
                      <th>{translateErpLabel('Status', i18n.language)}</th>
                    )}
                    <th>{translateErpLabel('Modified', i18n.language)}</th>
                  </tr>
                )}
              </thead>
              <tbody>
                {docs.map((row) => {
                  const displayTitle = (titleField && row[titleField]) || row.name;
                  const badge = meta?.is_submittable
                    ? docStatusBadge(row.docstatus)
                    : row.status
                    ? { labelText: translateErpLabel(row.status, i18n.language), className: 'badge-info' }
                    : null;

                  return (
                    <tr
                      key={row.name}
                      onClick={() =>
                        navigate(
                          `/doctype/${encodeURIComponent(doctype)}/${encodeURIComponent(row.name)}`
                        )
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      {prefs.lists.allowBulkActions && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedNames.includes(row.name)}
                            onChange={() => toggleSelect(row.name)}
                          />
                        </td>
                      )}
                      <td>
                        <strong>{displayTitle}</strong>
                        {titleField && row[titleField] && row[titleField] !== row.name && (
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {row.name}
                          </div>
                        )}
                      </td>
                      {extraColumns.map((k) => (
                        <td key={k}>
                          {row[k] !== undefined && row[k] !== null && row[k] !== ''
                            ? String(row[k])
                            : '—'}
                        </td>
                      ))}
                      {(meta?.is_submittable || fields.includes('status')) && (
                        <td>
                          {badge ? (
                            <span className={`badge ${badge.className}`}>
                              {badge.labelKey ? t(badge.labelKey) : badge.labelText}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      )}
                      <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                        {String(row.modified || '').slice(0, 16)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {(viewMode === 'list' || viewMode === 'report') && (
          <div className="erp-card row-between" style={{ padding: '8px 12px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              {PAGE_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`chip ${pageSize === sz ? 'active' : ''}`}
                  style={{ minHeight: 28, fontSize: 12 }}
                  onClick={() => updateSection('lists', { pageSize: sz })}
                >
                  {sz}
                </button>
              ))}
            </div>

            {canLoadMore && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={loadingMore}
                onClick={handleLoadMore}
              >
                {loadingMore
                  ? t('common.loading')
                  : `${t('common.loadMore')} (${docs.length}/${totalCount})`}
              </button>
            )}
          </div>
        )}
      </div>

      {quickEntryOpen && isCustomerDocType && (
        <CustomerQuickEntryModal
          meta={meta}
          initialValues={Object.fromEntries(searchParams.entries())}
          onClose={() => setQuickEntryOpen(false)}
          onSaved={() => {
            setQuickEntryOpen(false);
            loadList();
          }}
          onEditFullForm={(prefill) => {
            setQuickEntryOpen(false);
            const qs = searchParams.toString();
            navigate(`/doctype/Customer/new${qs ? `?${qs}` : ''}`, {
              state: { prefill },
            });
          }}
        />
      )}

      {quickEntryOpen && isItemDocType && (
        <ItemQuickEntryModal
          meta={meta}
          initialValues={Object.fromEntries(searchParams.entries())}
          onClose={() => setQuickEntryOpen(false)}
          onSaved={() => {
            setQuickEntryOpen(false);
            loadList();
          }}
          onEditFullForm={(prefill) => {
            setQuickEntryOpen(false);
            const qs = searchParams.toString();
            navigate(`/doctype/Item/new${qs ? `?${qs}` : ''}`, {
              state: { prefill },
            });
          }}
        />
      )}

      {quickEntryOpen && isUserDocType && (
        <UserQuickEntryModal
          initialValues={Object.fromEntries(searchParams.entries())}
          onClose={() => setQuickEntryOpen(false)}
          onSaved={() => {
            setQuickEntryOpen(false);
            loadList();
          }}
          onEditFullForm={(prefill) => {
            setQuickEntryOpen(false);
            navigate('/doctype/User/new', {
              state: { prefill },
            });
          }}
        />
      )}

      {quickEntryOpen && isBranchDocType && (
        <BranchQuickEntryModal
          initialValues={Object.fromEntries(searchParams.entries())}
          onClose={() => setQuickEntryOpen(false)}
          onSaved={() => {
            setQuickEntryOpen(false);
            loadList();
          }}
          onEditFullForm={(prefill) => {
            setQuickEntryOpen(false);
            navigate('/doctype/Branch/new', {
              state: { prefill },
            });
          }}
        />
      )}

      {quickEntryOpen && isDesignationDocType && (
        <DesignationQuickEntryModal
          initialValues={Object.fromEntries(searchParams.entries())}
          onClose={() => setQuickEntryOpen(false)}
          onSaved={() => {
            setQuickEntryOpen(false);
            loadList();
          }}
          onEditFullForm={(prefill) => {
            setQuickEntryOpen(false);
            navigate('/doctype/Designation/new', {
              state: { prefill },
            });
          }}
        />
      )}

      {quickEntryOpen && isRoleDocType && (
        <RoleQuickEntryModal
          initialValues={Object.fromEntries(searchParams.entries())}
          onClose={() => setQuickEntryOpen(false)}
          onSaved={() => {
            setQuickEntryOpen(false);
            loadList();
          }}
          onEditFullForm={(prefill) => {
            setQuickEntryOpen(false);
            navigate('/doctype/Role/new', {
              state: { prefill },
            });
          }}
        />
      )}

      {quickEntryOpen && isPrintFormatDocType && (
        <PrintFormatQuickModal
          initialValues={Object.fromEntries(searchParams.entries())}
          onClose={() => setQuickEntryOpen(false)}
          onSaved={(created) => {
            setQuickEntryOpen(false);
            if (created?.name) {
              navigate(`/doctype/${encodeURIComponent('Print Format')}/${encodeURIComponent(created.name)}`);
            } else {
              loadList();
            }
          }}
        />
      )}

      {quickEntryOpen && isAccountDocType && (
        <AccountQuickModal
          company={coaCompany}
          parentAccount={coaParentAccount}
          onClose={() => setQuickEntryOpen(false)}
          onCreated={() => {
            setQuickEntryOpen(false);
            setTreeRefreshTick((n) => n + 1);
            loadList();
          }}
        />
      )}

      {quickEntryOpen && isCustomerGroupDocType && (
        <CustomerGroupQuickModal
          parentGroup={cgParentModal || 'All Customer Groups'}
          onClose={() => setQuickEntryOpen(false)}
          onCreated={() => {
            setQuickEntryOpen(false);
            setTreeRefreshTick((n) => n + 1);
            loadList();
          }}
        />
      )}

      {importModalOpen && (
        <DataImportModal
          doctype={doctype}
          onClose={() => setImportModalOpen(false)}
          onImported={() => loadList()}
        />
      )}

      {quickFiltersModalOpen && (
        <QuickFiltersModal
          doctype={doctype}
          meta={meta}
          currentFields={customQuickFields || ['name', meta?.title_field].filter(Boolean)}
          onClose={() => setQuickFiltersModalOpen(false)}
          onSaved={(nextFields) => setCustomQuickFields(nextFields)}
        />
      )}

      {listSettingsModalOpen && (
        <ListSettingsModal
          doctype={doctype}
          onClose={() => setListSettingsModalOpen(false)}
          onSaved={(nextSettings) => setListSettings(nextSettings)}
        />
      )}

      {dtSettingsModalOpen && (
        <DoctypeSettingsModal
          doctype={doctype}
          dtLabel={dtLabel}
          meta={meta}
          onClose={() => setDtSettingsModalOpen(false)}
          onOpenFullDocType={(dt) => navigate(`/doctype/DocType/${encodeURIComponent(dt)}`)}
        />
      )}

      {createLayoutModal.open && (
        <CreateLayoutModal
          doctype={doctype}
          currentFilters={barFilters.map((f) => [doctype, f[0], f[1], f[2]])}
          onClose={() => setCreateLayoutModal({ open: false, onRefresh: null })}
          onCreated={() => createLayoutModal.onRefresh?.()}
        />
      )}

      {manageLayoutsModal.open && (
        <ManageLayoutsModal
          layouts={manageLayoutsModal.layouts}
          onApply={(layout) => {
            setActiveLayout(layout);
            setAdvFilters(normalizeLayoutToAdv(layout.filters));
            setViewMode('list');
          }}
          onDeleted={() => manageLayoutsModal.onRefresh?.()}
          onClose={() => setManageLayoutsModal({ open: false, layouts: [], onRefresh: null })}
        />
      )}

      {createKanbanModal.open && (
        <CreateKanbanModal
          doctype={doctype}
          meta={meta}
          onClose={() => setCreateKanbanModal({ open: false, onRefresh: null })}
          onCreated={(board) => {
            createKanbanModal.onRefresh?.();
            setActiveBoard(board);
            setViewMode('kanban');
          }}
        />
      )}

      {bulkModal === 'edit' && (
        <BulkEditModal
          doctype={doctype}
          meta={meta}
          docnames={selectedNames}
          onClose={() => setBulkModal(null)}
          onUpdated={() => {
            setSelectedNames([]);
            showActionNotice(t('listTools.bulkUpdated'));
            loadList();
          }}
        />
      )}

      {bulkModal === 'export' && (
        <BulkExportModal
          doctype={doctype}
          dtLabel={dtLabel}
          meta={meta}
          docnames={selectedNames}
          onClose={() => setBulkModal(null)}
        />
      )}

      {bulkModal === 'assign' && (
        <BulkAssignModal
          doctype={doctype}
          docnames={selectedNames}
          currentUserEmail={currentUserEmail}
          onClose={() => setBulkModal(null)}
          onAssigned={() => {
            setSelectedNames([]);
            showActionNotice(t('listTools.assignedSuccess'));
          }}
        />
      )}

      {bulkModal === 'tags' && (
        <BulkAddTagsModal
          doctype={doctype}
          docnames={selectedNames}
          onClose={() => setBulkModal(null)}
          onAdded={() => {
            setSelectedNames([]);
            showActionNotice(t('listTools.tagsAdded'));
            loadList();
          }}
        />
      )}

      {bulkModal === 'print' && (
        <BulkPrintModal
          doctype={doctype}
          docnames={selectedNames}
          onClose={() => setBulkModal(null)}
        />
      )}

      {userPermModal === 'add' && (
        <AddUserPermissionsModal
          onClose={() => setUserPermModal('')}
          onSuccess={() => {
            setUserPermModal('');
            showActionNotice(t('listTools.bulkUpdated'));
            loadList();
          }}
        />
      )}

      {userPermModal === 'clear' && (
        <ClearUserPermissionsModal
          onClose={() => setUserPermModal('')}
          onSuccess={() => {
            setUserPermModal('');
            showActionNotice(t('listTools.bulkUpdated'));
            loadList();
          }}
        />
      )}
    </AppShell>
  );
}
