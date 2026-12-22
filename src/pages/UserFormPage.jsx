import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  Mail,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings,
  Shield,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import AkurenLoader from '../components/AkurenLoader';
import LinkPickerModal from '../components/LinkPickerModal';
import RichTextEditor from '../components/RichTextEditor';
import FrappeFileUploaderModal from '../components/FrappeFileUploaderModal';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from 'react-i18next';
import {
  addUserComment,
  changeUserPassword,
  checkUserEmailAccount,
  generateUserApiKeys,
  getAllSystemModules,
  getAllSystemRoles,
  getAllTimezones,
  getInstalledApps,
  getModuleProfileBlockedModules,
  getRolePermInfo,
  getRolesForRoleProfiles,
  getUserConnectionsCount,
  impersonateUser,
  loadUserFullDoc,
  resetUserPassword,
  saveUserDoc,
} from '../api/users';
import { deleteDoc, deleteDocAttachment, getDocAttachments, uploadDocFile } from '../api/doctype';
import { buildApiUrl, resolveFileUrl } from '../api/client';
import { canEditUsers, getUserAbbr } from '../api/permissions';
import { compressImageFile } from '../utils/image';
import { translateErpLabel } from '../utils/erpLabels';

function isImageAttachment(file) {
  const url = String(file?.file_url || file?.file_name || '').toLowerCase();
  return /\.(png|jpe?g|webp|gif|bmp|svg)(\?|$)/.test(url) || url.startsWith('data:image/');
}

const TABS = [
  { id: 'details', label: 'User Details' },
  { id: 'roles', label: 'Roles & Permissions' },
  { id: 'more', label: 'More Information' },
  { id: 'settings', label: 'Settings' },
  { id: 'connections', label: 'Connections' },
];

const CONNECTION_GROUPS = [
  {
    group: 'Profile',
    items: [{ doctype: 'Contact', fieldname: 'user', allowNew: true }],
  },
  {
    group: 'Logs',
    items: [
      { doctype: 'Access Log', fieldname: 'user', allowNew: false },
      { doctype: 'Activity Log', fieldname: 'user', allowNew: false },
      { doctype: 'Route History', fieldname: 'user', allowNew: false },
    ],
  },
  {
    group: 'Settings',
    items: [
      { doctype: 'User Permission', fieldname: 'user', allowNew: true },
      { doctype: 'Document Follow', fieldname: 'user', allowNew: false },
    ],
  },
  {
    group: 'Activity',
    items: [
      { doctype: 'Communication', fieldname: 'user', allowNew: true },
      { doctype: 'ToDo', fieldname: 'allocated_to', allowNew: true },
    ],
  },
  {
    group: 'Integrations',
    items: [{ doctype: 'Token Cache', fieldname: 'user', allowNew: false }],
  },
];

function createNewUserTemplate() {
  return {
    doctype: 'User',
    enabled: 1,
    email: '',
    first_name: '',
    middle_name: '',
    last_name: '',
    username: '',
    language: 'en',
    time_zone: 'Asia/Kolkata',
    send_welcome_email: 1,
    unsubscribed: 0,
    user_type: 'System User',
    role_profiles: [],
    roles: [],
    module_profile: '',
    block_modules: [],
    desk_theme: 'Light',
    code_editor_type: 'vscode',
    dock_mode: 'Pinned',
    search_bar: 1,
    notifications: 1,
    bulk_actions: 1,
    view_switcher: 1,
    form_sidebar: 1,
    form_navigation_buttons: 1,
    timeline: 1,
    dashboard: 1,
    report_split_view: 1,
    document_follow_frequency: 'Daily',
    document_follow_notify: 0,
    thread_notify: 1,
    send_me_a_copy: 0,
    send_read_receipt: 0,
    allowed_in_mentions: 1,
    user_emails: [],
    social_logins: [],
    simultaneous_sessions: 2,
    new_password: '',
  };
}

function stripHtmlTags(raw) {
  if (!raw) return '';
  return String(raw).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function formatVersionEntry(ver) {
  try {
    const data = typeof ver.data === 'string' ? JSON.parse(ver.data) : ver.data || {};
    const parts = [];
    if (Array.isArray(data.changed) && data.changed.length > 0) {
      const preview = data.changed
        .slice(0, 2)
        .map(([field, fromVal, toVal]) => `${field}: ${fromVal ?? 'null'} → ${toVal ?? 'null'}`)
        .join(', ');
      parts.push(
        `${ver.owner || 'User'} changed ${preview}${
          data.changed.length > 2 ? ` +${data.changed.length - 2} more` : ''
        }`
      );
    }
    if (Array.isArray(data.added) && data.added.length > 0) {
      parts.push(`${ver.owner || 'User'} added ${data.added.length} item(s)`);
    }
    if (Array.isArray(data.removed) && data.removed.length > 0) {
      parts.push(`${ver.owner || 'User'} removed ${data.removed.length} item(s)`);
    }
    return parts.join(' | ') || `${ver.owner || 'User'} edited this record`;
  } catch {
    return `${ver.owner || 'User'} updated this record`;
  }
}

export default function UserFormPage() {
  const { name: rawName } = useParams();
  const userName = decodeURIComponent(rawName || 'new');
  const isNew = userName === 'new';

  const { t, i18n } = useTranslation();
  const { user: currentUser, permissions, refreshSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [doc, setDoc] = useState(() => createNewUserTemplate());
  const [docinfo, setDocinfo] = useState({});
  const [allRoles, setAllRoles] = useState([]);
  const [allModules, setAllModules] = useState([]);
  const [timezones, setTimezones] = useState(['Asia/Kolkata', 'UTC']);
  const [installedApps, setInstalledApps] = useState(['erpnext', 'frappe']);
  const [attachments, setAttachments] = useState([]);
  const [connectionsCount, setConnectionsCount] = useState({});

  const [activeTab, setActiveTab] = useState('details');
  const [roleSearch, setRoleSearch] = useState('');
  const [moduleSearch, setModuleSearch] = useState('');
  const [dirty, setDirty] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Dropdown menus
  const [permMenuOpen, setPermMenuOpen] = useState(false);
  const [pwMenuOpen, setPwMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  // Modals
  const [linkModal, setLinkModal] = useState({ open: false, doctype: '', field: '', multi: false, label: '' });
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [pwInput, setPwInput] = useState('');
  const [pwVisible, setPwVisible] = useState(false);
  const [pwLogoutAll, setPwLogoutAll] = useState(true);

  const [impersonateModalOpen, setImpersonateModalOpen] = useState(false);
  const [impersonateReason, setImpersonateReason] = useState('');

  const [roleInfoModal, setRoleInfoModal] = useState({ open: false, role: '', loading: false, perms: [] });
  const [apiKeysModal, setApiKeysModal] = useState({ open: false, apiKey: '', apiSecret: '' });
  const [msgModal, setMsgModal] = useState({ open: false, title: 'Message', message: '' });
  const [bannerUploaderOpen, setBannerUploaderOpen] = useState(false);
  const [langFocused, setLangFocused] = useState(false);
  const [showNewUserRoleMatrix, setShowNewUserRoleMatrix] = useState(false);
  const [collapsedSettings, setCollapsedSettings] = useState({});
  const [selectedUserEmailRows, setSelectedUserEmailRows] = useState([]);
  const [selectedSocialLoginRows, setSelectedSocialLoginRows] = useState([]);

  const toggleSettingsSection = (secKey) => {
    setCollapsedSettings((prev) => ({ ...prev, [secKey]: !prev[secKey] }));
  };

  // Comments & attachments
  const [commentText, setCommentText] = useState('');
  const fileRef = useRef(null);
  const cameraRef = useRef(null);

  const canManageUsers = canEditUsers(permissions);
  const isSelf = !isNew && currentUser?.name === doc.name;

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rolesList, tzList, appsList] = await Promise.all([
        getAllSystemRoles().catch(() => []),
        getAllTimezones().catch(() => ['Asia/Kolkata', 'UTC']),
        getInstalledApps().catch(() => []),
      ]);
      setAllRoles(rolesList);
      if (tzList.length > 0) setTimezones(tzList);
      if (appsList.length > 0) {
        setInstalledApps(appsList.map((a) => a.name).filter(Boolean));
      }

      if (isNew) {
        const modList = await getAllSystemModules().catch(() => []);
        setAllModules(modList);
        const prefill = location.state?.prefill;
        const baseDoc = createNewUserTemplate();
        if (prefill && typeof prefill === 'object') {
          Object.assign(baseDoc, prefill);
          baseDoc.full_name = [baseDoc.first_name, baseDoc.middle_name, baseDoc.last_name]
            .filter((x) => String(x || '').trim())
            .join(' ');
        }
        setDoc(baseDoc);
        setDocinfo({});
        setAttachments([]);
        setConnectionsCount({});
        setDirty(true);
      } else {
        const [fullRes, files, connMap] = await Promise.all([
          loadUserFullDoc(userName),
          getDocAttachments('User', userName).catch(() => []),
          getUserConnectionsCount(userName).catch(() => ({})),
        ]);
        let modList = fullRes.allModules || [];
        if (modList.length === 0) {
          modList = await getAllSystemModules().catch(() => []);
        }
        setDoc(fullRes.doc || {});
        setDocinfo(fullRes.docinfo || {});
        setAllModules(modList);
        setAttachments(files);
        setConnectionsCount(connMap);
        setDirty(false);
      }
    } catch (err) {
      setError(err?.message || 'Failed to load User record');
    } finally {
      setLoading(false);
    }
  }, [isNew, userName]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const closeMenus = () => {
      setPermMenuOpen(false);
      setPwMenuOpen(false);
      setMoreMenuOpen(false);
    };
    window.addEventListener('click', closeMenus);
    return () => window.removeEventListener('click', closeMenus);
  }, []);

  const updateField = (fieldname, val) => {
    setDirty(true);
    setDoc((prev) => {
      const next = { ...prev, [fieldname]: val };
      if (['first_name', 'middle_name', 'last_name'].includes(fieldname)) {
        next.full_name = [next.first_name, next.middle_name, next.last_name]
          .filter((x) => String(x || '').trim())
          .join(' ');
      }
      return next;
    });
  };

  // Active Role Set & Blocked Modules Set
  const checkedRolesSet = useMemo(
    () => new Set((doc.roles || []).map((r) => r.role).filter(Boolean)),
    [doc.roles]
  );

  const blockedModulesSet = useMemo(
    () => new Set((doc.block_modules || []).map((m) => m.module).filter(Boolean)),
    [doc.block_modules]
  );

  const activeRoleProfiles = useMemo(
    () => (doc.role_profiles || []).map((rp) => rp.role_profile).filter(Boolean),
    [doc.role_profiles]
  );
  const rolesLockedByProfile = activeRoleProfiles.length > 0;
  const modulesLockedByProfile = Boolean(doc.module_profile);

  const setRolesFromArray = (roleNames) => {
    setDirty(true);
    setDoc((prev) => ({
      ...prev,
      roles: Array.from(new Set(roleNames)).map((role) => ({ doctype: 'Has Role', role })),
    }));
  };

  const toggleRole = (roleName) => {
    if (rolesLockedByProfile) return;
    const next = new Set(checkedRolesSet);
    if (next.has(roleName)) next.delete(roleName);
    else next.add(roleName);
    setRolesFromArray(Array.from(next));
  };

  const toggleModuleAllowed = (modName) => {
    if (modulesLockedByProfile) return;
    setDirty(true);
    const nextBlocked = new Set(blockedModulesSet);
    if (nextBlocked.has(modName)) {
      nextBlocked.delete(modName); // allow module
    } else {
      nextBlocked.add(modName); // block module
    }
    setDoc((prev) => ({
      ...prev,
      block_modules: Array.from(nextBlocked).map((m) => ({
        doctype: 'Block Module',
        module: m,
      })),
    }));
  };

  const allowAllModules = () => {
    if (modulesLockedByProfile) return;
    setDirty(true);
    setDoc((prev) => ({ ...prev, block_modules: [] }));
  };

  const unselectAllModules = () => {
    if (modulesLockedByProfile) return;
    setDirty(true);
    setDoc((prev) => ({
      ...prev,
      block_modules: allModules.map((m) => ({ doctype: 'Block Module', module: m })),
    }));
  };

  const handleLinkPicked = async (value) => {
    const { field, multi } = linkModal;
    setLinkModal({ open: false, doctype: '', field: '', multi: false, label: '' });
    if (!value) return;

    if (field === 'role_profiles' && multi) {
      const current = (doc.role_profiles || []).map((r) => r.role_profile);
      if (current.includes(value)) return;
      const updatedProfiles = [...current, value];
      const profileRows = updatedProfiles.map((rp) => ({
        doctype: 'User Role Profile',
        role_profile: rp,
      }));
      const profileRoles = await getRolesForRoleProfiles(updatedProfiles);
      setDirty(true);
      setDoc((prev) => ({
        ...prev,
        role_profiles: profileRows,
        roles: profileRoles.map((r) => ({ doctype: 'Has Role', role: r })),
      }));
      return;
    }

    if (field === 'module_profile') {
      updateField('module_profile', value);
      try {
        const blocked = await getModuleProfileBlockedModules(value);
        setDirty(true);
        setDoc((prev) => ({
          ...prev,
          module_profile: value,
          block_modules: blocked.map((m) => ({ doctype: 'Block Module', module: m })),
        }));
      } catch (err) {
        setError(err?.message || 'Failed to load Module Profile');
      }
      return;
    }

    updateField(field, value);
  };

  const removeRoleProfile = async (rpName) => {
    const updatedProfiles = activeRoleProfiles.filter((rp) => rp !== rpName);
    const profileRows = updatedProfiles.map((rp) => ({
      doctype: 'User Role Profile',
      role_profile: rp,
    }));
    const profileRoles = updatedProfiles.length
      ? await getRolesForRoleProfiles(updatedProfiles)
      : (doc.roles || []).map((r) => r.role);
    setDirty(true);
    setDoc((prev) => ({
      ...prev,
      role_profiles: profileRows,
      roles: profileRoles.map((r) => ({ doctype: 'Has Role', role: r })),
    }));
  };

  const handleSave = async () => {
    if (isNew && !String(doc.email || '').trim()) {
      setError('Email is required to create a new User.');
      return;
    }
    if (!String(doc.first_name || '').trim()) {
      setError('First Name is required.');
      return;
    }
    setSaving(true);
    setError('');
    setToast('');
    try {
      const payload = { ...doc };
      if (!payload.new_password) {
        delete payload.new_password;
      }
      const saved = await saveUserDoc(payload, { isNew });
      setDirty(false);
      setToast('User saved successfully.');
      if (isNew && saved?.name) {
        navigate(`/doctype/User/${encodeURIComponent(saved.name)}`, { replace: true });
      } else {
        await loadData();
        if (isSelf) {
          await refreshSession({ silent: true });
        }
      }
    } catch (err) {
      setError(err?.message || 'Failed to save User');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!pwInput.trim()) {
      setError('Please enter a new password.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await changeUserPassword(doc.name, pwInput, pwLogoutAll);
      setPwModalOpen(false);
      setPwInput('');
      setToast('Password changed successfully.');
      await loadData();
    } catch (err) {
      setError(err?.message || 'Failed to change password');
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async () => {
    setSaving(true);
    setError('');
    try {
      await resetUserPassword(doc.name);
      setToast('Password reset email instructions processed.');
    } catch (err) {
      setError(err?.message || 'Failed to trigger reset password');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateUserEmail = async () => {
    if (!doc.email?.trim()) {
      setMsgModal({
        open: true,
        title: translateErpLabel('Message', i18n.language),
        message: t('userModule.emailMandatoryForUserEmail'),
      });
      return;
    }
    try {
      const existing = await checkUserEmailAccount(doc.email);
      if (Array.isArray(existing) && existing.length > 0 && existing[0]?.name) {
        navigate(`/doctype/Email%20Account/${encodeURIComponent(existing[0].name)}`);
      } else {
        navigate(`/doctype/Email%20Account/new?email_id=${encodeURIComponent(doc.email)}`);
      }
    } catch {
      navigate(`/doctype/Email%20Account/new?email_id=${encodeURIComponent(doc.email)}`);
    }
  };

  const handleImpersonate = async (e) => {
    e.preventDefault();
    if (!impersonateReason.trim()) return;
    setSaving(true);
    setError('');
    try {
      await impersonateUser(doc.name, impersonateReason.trim());
      setImpersonateModalOpen(false);
      setImpersonateReason('');
      await refreshSession();
      navigate('/');
    } catch (err) {
      setError(err?.message || 'Unable to impersonate user');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateKeys = async () => {
    if (isNew) {
      setMsgModal({
        open: true,
        title: translateErpLabel('Message', i18n.language),
        message: t('userModule.saveBeforeKeysMsg'),
      });
      return;
    }
    setSaving(true);
    setError('');
    try {
      const keys = await generateUserApiKeys(doc.name);
      setApiKeysModal({
        open: true,
        apiKey: keys?.api_key || '',
        apiSecret: keys?.api_secret || '',
      });
      await loadData();
    } catch (err) {
      setError(err?.message || 'Failed to generate API keys');
    } finally {
      setSaving(false);
    }
  };

  const inspectRolePermissions = async (roleName) => {
    setRoleInfoModal({ open: true, role: roleName, loading: true, perms: [] });
    try {
      const perms = await getRolePermInfo(roleName);
      setRoleInfoModal({ open: true, role: roleName, loading: false, perms });
    } catch {
      setRoleInfoModal({ open: true, role: roleName, loading: false, perms: [] });
    }
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length || isNew) return;
    setSaving(true);
    setError('');
    try {
      for (const f of files) {
        const prepared = f.type.startsWith('image/') ? await compressImageFile(f) : f;
        await uploadDocFile('User', doc.name, prepared, false);
      }
      const latest = await getDocAttachments('User', doc.name);
      setAttachments(latest);
      setToast(`${files.length} file(s) attached.`);
    } catch (err) {
      setError(err?.message || 'Failed to upload attachment');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveAttachment = async (file) => {
    try {
      await deleteDocAttachment('User', doc.name, file);
      setAttachments((prev) =>
        prev.filter((a) =>
          a.name && file.name ? a.name !== file.name : a.file_url !== file.file_url
        )
      );
      if (doc.user_image && file?.file_url && doc.user_image === file.file_url) {
        updateField('user_image', '');
      }
      setToast('Attachment removed.');
    } catch (err) {
      setError(err?.message || 'Failed to remove attachment');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || isNew) return;
    try {
      await addUserComment(
        doc.name,
        commentText.trim(),
        currentUser?.email || currentUser?.name,
        currentUser?.full_name || currentUser?.name
      );
      setCommentText('');
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to post comment');
    }
  };

  const handleDeleteUser = async () => {
    if (doc.name === 'Administrator' || isNew) return;
    if (!window.confirm(`Delete User "${doc.full_name || doc.name}"?`)) return;
    setSaving(true);
    try {
      await deleteDoc('User', doc.name);
      navigate('/doctype/User', { replace: true });
    } catch (err) {
      setError(err?.message || 'Failed to delete User');
    } finally {
      setSaving(false);
    }
  };

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    if (!q) return allRoles;
    return allRoles.filter((r) => r.toLowerCase().includes(q));
  }, [allRoles, roleSearch]);

  const filteredModules = useMemo(() => {
    const q = moduleSearch.trim().toLowerCase();
    if (!q) return allModules;
    return allModules.filter((m) => m.toLowerCase().includes(q));
  }, [allModules, moduleSearch]);

  const timelineItems = useMemo(() => {
    const items = [];
    (docinfo.comments || []).forEach((c) => {
      items.push({
        id: `c-${c.name}`,
        kind: 'comment',
        text: `${c.comment_by || c.owner}: ${stripHtmlTags(c.content)}`,
        date: c.creation,
      });
    });
    (docinfo.versions || []).forEach((v) => {
      items.push({
        id: `v-${v.name}`,
        kind: 'version',
        text: formatVersionEntry(v),
        date: v.creation,
      });
    });
    return items.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [docinfo]);

  const displayTitle = isNew ? translateErpLabel('New User', i18n.language) : doc.full_name || doc.name || userName;
  const userInitials = getUserAbbr(
    { full_name: doc.full_name || displayTitle, name: doc.name },
    null
  );

  return (
    <AppShell
      title={`${translateErpLabel('User', i18n.language)} / ${displayTitle}`}
      subtitle={doc.email || translateErpLabel('Setup > Users', i18n.language)}
      showBack
      activeModule="setup"
    >
      <div className="stack-md">
        {loading ? (
          <AkurenLoader size="lg" label={translateErpLabel('Loading User profile...', i18n.language)} />
        ) : (
          <>
            {/* Top ERPNext Form Action Bar */}
            <div className="erp-card erp-card-amber" style={{ padding: '12px 14px' }}>
              <div className="row-between" style={{ gap: 10, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 16 }}>
                    {translateErpLabel('User', i18n.language)} / {displayTitle}
                  </strong>
                  {!isNew ? (
                    Number(doc.enabled) ? (
                      <span className="badge badge-success">{translateErpLabel('Active', i18n.language)}</span>
                    ) : (
                      <span className="badge badge-danger">{translateErpLabel('Disabled', i18n.language)}</span>
                    )
                  ) : (
                    <span className="badge badge-warning">{translateErpLabel('Not Saved', i18n.language)}</span>
                  )}
                  {dirty && !isNew && (
                    <span className="badge badge-warning">{translateErpLabel('Unsaved Changes', i18n.language)}</span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {/* Permissions Dropdown */}
                  {!isNew && canManageUsers && (
                    <div style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setPermMenuOpen((v) => !v);
                          setPwMenuOpen(false);
                          setMoreMenuOpen(false);
                        }}
                      >
                        <Shield size={14} />
                        <span>{translateErpLabel('Permissions', i18n.language)}</span>
                        <ChevronDown size={13} />
                      </button>
                      {permMenuOpen && (
                        <div className="popover-menu" style={{ left: 0, right: 'auto', minWidth: 225, zIndex: 45 }}>
                          <button
                            type="button"
                            className="popover-item"
                            onClick={() => {
                              setPermMenuOpen(false);
                              navigate(`/doctype/User%20Permission?user=${encodeURIComponent(doc.name)}`);
                            }}
                          >
                            {translateErpLabel('Set User Permissions', i18n.language)}
                          </button>
                          <button
                            type="button"
                            className="popover-item"
                            onClick={() => {
                              setPermMenuOpen(false);
                              navigate(
                                `/desk/query-report/Permitted%20Documents%20For%20User?user=${encodeURIComponent(
                                  doc.name
                                )}&doctype=Item`
                              );
                            }}
                          >
                            {translateErpLabel('View Permitted Documents', i18n.language)}
                          </button>
                          <button
                            type="button"
                            className="popover-item"
                            onClick={() => {
                              setPermMenuOpen(false);
                              navigate(
                                `/desk/query-report/User%20Doctype%20Permissions?user=${encodeURIComponent(doc.name)}`
                              );
                            }}
                          >
                            {translateErpLabel('View Doctype Permissions', i18n.language)}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Password Dropdown */}
                  {!isNew && (canManageUsers || isSelf) && (
                    <div style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setPwMenuOpen((v) => !v);
                          setPermMenuOpen(false);
                          setMoreMenuOpen(false);
                        }}
                      >
                        <KeyRound size={14} />
                        <span>{translateErpLabel('Password', i18n.language)}</span>
                        <ChevronDown size={13} />
                      </button>
                      {pwMenuOpen && (
                        <div className="popover-menu" style={{ left: 0, right: 'auto', minWidth: 185, zIndex: 45 }}>
                          {Boolean(Number(doc.enabled)) && (
                            <button
                              type="button"
                              className="popover-item"
                              onClick={() => {
                                setPwMenuOpen(false);
                                setPwModalOpen(true);
                              }}
                            >
                              {translateErpLabel('Change Password', i18n.language)}
                            </button>
                          )}
                          <button
                            type="button"
                            className="popover-item"
                            onClick={() => {
                              setPwMenuOpen(false);
                              handleResetPassword();
                            }}
                          >
                            {translateErpLabel('Reset Password', i18n.language)}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {canManageUsers && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleCreateUserEmail}
                    >
                      <span>{translateErpLabel('Create User Email', i18n.language)}</span>
                    </button>
                  )}

                  {!isNew && canManageUsers && doc.name !== currentUser?.name && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        if (doc.restrict_ip) {
                          setError("There's IP restriction for this user; cannot impersonate.");
                          return;
                        }
                        setImpersonateModalOpen(true);
                      }}
                    >
                      <UserCheck size={14} />
                      <span>{translateErpLabel('Impersonate', i18n.language)}</span>
                    </button>
                  )}

                  {!isNew && (
                    <div style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setMoreMenuOpen((v) => !v);
                          setPermMenuOpen(false);
                          setPwMenuOpen(false);
                        }}
                        title={translateErpLabel('More options', i18n.language)}
                      >
                        <MoreHorizontal size={15} />
                      </button>
                      {moreMenuOpen && (
                        <div className="popover-menu" style={{ right: 0, minWidth: 170, zIndex: 45 }}>
                          <button
                            type="button"
                            className="popover-item"
                            onClick={() => {
                              setMoreMenuOpen(false);
                              loadData();
                            }}
                          >
                            <RefreshCw size={14} />
                            <span>{translateErpLabel('Reload', i18n.language)}</span>
                          </button>
                          <button
                            type="button"
                            className="popover-item"
                            onClick={() => {
                              setMoreMenuOpen(false);
                              navigate('/doctype/User');
                            }}
                          >
                            <span>{translateErpLabel('Users List', i18n.language)}</span>
                          </button>
                          {doc.name !== 'Administrator' && (
                            <button
                              type="button"
                              className="popover-item"
                              style={{ color: 'var(--status-danger-text)' }}
                              onClick={() => {
                                setMoreMenuOpen(false);
                                handleDeleteUser();
                              }}
                            >
                              <Trash2 size={14} />
                              <span>{t('common.delete')}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={saving}
                    onClick={handleSave}
                  >
                    <Save size={15} />
                    <span>{saving ? t('common.saving') : t('common.save')}</span>
                  </button>
                </div>
              </div>
            </div>

            {error && <div className="banner banner-danger">{error}</div>}
            {toast && <div className="banner banner-success">{toast}</div>}

            <div className="user-form-shell">
              {/* Left Main Column: Tabs + Content + Comments/Activity */}
              <div className="stack-md" style={{ minWidth: 0 }}>
                {/* Tab Bar */}
                <div className="erp-card" style={{ padding: '0 14px' }}>
                  <div className="erp-tabs-bar" role="tablist">
                    {TABS.filter((tb) => !(isNew && tb.id === 'connections')).map((tb) => (
                      <button
                        key={tb.id}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === tb.id}
                        className={`erp-tab-btn ${activeTab === tb.id ? 'active' : ''}`}
                        onClick={() => setActiveTab(tb.id)}
                      >
                        {translateErpLabel(tb.label, i18n.language)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* TAB 1: User Details */}
                {activeTab === 'details' && (
                  <div className="erp-card qtn-addr-card">
                    <div className="qtn-addr-section">
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 500, fontSize: 13 }}>
                        <input
                          type="checkbox"
                          checked={Boolean(Number(doc.enabled))}
                          onChange={(e) => updateField('enabled', e.target.checked ? 1 : 0)}
                          disabled={doc.name === 'Administrator'}
                          style={{ width: 15, height: 15, accentColor: 'var(--text-primary)' }}
                        />
                        <span>{translateErpLabel('Enabled', i18n.language)}</span>
                      </label>
                    </div>

                    <div className="qtn-addr-section">
                      <div className="user-section-heading">{translateErpLabel('Basic Info', i18n.language)}</div>
                      <div className="user-cols-3">
                        <div className="user-col-stack">
                          <div>
                            <label className="form-label">
                              {translateErpLabel('Email', i18n.language)} <span className="qe-req">*</span>
                            </label>
                            <input
                              type="email"
                              className="form-input"
                              value={doc.email || ''}
                              readOnly={!isNew && doc.name !== 'Administrator'}
                              onChange={(e) => updateField('email', e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="form-label">
                              {translateErpLabel('First Name', i18n.language)} <span className="qe-req">*</span>
                            </label>
                            <input
                              type="text"
                              className="form-input"
                              value={doc.first_name || ''}
                              onChange={(e) => updateField('first_name', e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="form-label">{translateErpLabel('Middle Name', i18n.language)}</label>
                            <input
                              type="text"
                              className="form-input"
                              value={doc.middle_name || ''}
                              onChange={(e) => updateField('middle_name', e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="form-label">{translateErpLabel('Last Name', i18n.language)}</label>
                            <input
                              type="text"
                              className="form-input"
                              value={doc.last_name || ''}
                              onChange={(e) => updateField('last_name', e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="user-col-stack">
                          <div>
                            <label className="form-label">{translateErpLabel('Username', i18n.language)}</label>
                            <input
                              type="text"
                              className="form-input"
                              value={doc.username || ''}
                              onChange={(e) => updateField('username', e.target.value)}
                            />
                          </div>
                          {!isNew && (
                            <div>
                              <label className="form-label">{translateErpLabel('Full Name', i18n.language)}</label>
                              <input
                                type="text"
                                className="form-input"
                                value={doc.full_name || ''}
                                readOnly
                                style={{ background: 'var(--bg-subtle)' }}
                              />
                            </div>
                          )}
                        </div>

                        <div className="user-col-stack">
                          <div>
                            <label className="form-label">{translateErpLabel('Language', i18n.language)}</label>
                            <input
                              type="text"
                              className="form-input"
                              value={!langFocused && doc.language === 'en' ? 'English' : (doc.language || '')}
                              onFocus={() => setLangFocused(true)}
                              onBlur={() => setLangFocused(false)}
                              onChange={(e) => updateField('language', e.target.value)}
                              onClick={() =>
                                setLinkModal({
                                  open: true,
                                  doctype: 'Language',
                                  field: 'language',
                                  multi: false,
                                  label: translateErpLabel('Select Language', i18n.language),
                                })
                              }
                            />
                          </div>
                          <div>
                            <label className="form-label">{t('mySettings.timezone')}</label>
                            <select
                              className="form-select"
                              value={doc.time_zone || ''}
                              onChange={(e) => updateField('time_zone', e.target.value)}
                            >
                              <option value="">{translateErpLabel('Select Time Zone...', i18n.language)}</option>
                              {timezones.map((tz) => (
                                <option key={tz} value={tz}>
                                  {tz}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div style={{ paddingTop: 6 }}>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={Boolean(Number(doc.send_welcome_email))}
                                onChange={(e) => updateField('send_welcome_email', e.target.checked ? 1 : 0)}
                                style={{ width: 15, height: 15 }}
                              />
                              <span style={{ fontSize: 13 }}>{translateErpLabel('Send Welcome Email', i18n.language)}</span>
                            </label>
                          </div>
                          {!isNew && (
                            <div>
                              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={Boolean(Number(doc.unsubscribed))}
                                  onChange={(e) => updateField('unsubscribed', e.target.checked ? 1 : 0)}
                                  style={{ width: 15, height: 15 }}
                                />
                                <span style={{ fontSize: 13 }}>{translateErpLabel('Unsubscribed', i18n.language)}</span>
                              </label>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: Roles & Permissions */}
                {activeTab === 'roles' && (
                  <div className="erp-card qtn-addr-card">
                    {/* Roles Section */}
                    <div className="qtn-addr-section stack-sm">
                      <div className="user-section-heading" style={{ marginBottom: 4 }}>{translateErpLabel('Roles', i18n.language)}</div>

                      <div>
                        <label className="form-label">{translateErpLabel('Role Profiles', i18n.language)}</label>
                        <div
                          className="user-rp-input-box"
                          onClick={() =>
                            setLinkModal({
                              open: true,
                              doctype: 'Role Profile',
                              field: 'role_profiles',
                              multi: true,
                              label: translateErpLabel('Add Role Profile', i18n.language),
                            })
                          }
                        >
                          {activeRoleProfiles.map((rp) => (
                            <span key={rp} className="qe-ms-chip" onClick={(e) => e.stopPropagation()}>
                              <span>{rp}</span>
                              <button
                                type="button"
                                className="qe-ms-chip-x"
                                onClick={() => removeRoleProfile(rp)}
                                title={translateErpLabel('Remove Role Profile', i18n.language)}
                              >
                                <X size={11} />
                              </button>
                            </span>
                          ))}
                        </div>
                        {rolesLockedByProfile && (
                          <div className="banner banner-info" style={{ fontSize: 12, marginTop: 8 }}>
                            Roles are currently populated from Role Profile ({activeRoleProfiles.join(', ')}). Remove the Role Profile to edit individual roles.
                          </div>
                        )}
                      </div>

                      {isNew && (
                        <div style={{ paddingTop: 2 }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setShowNewUserRoleMatrix((v) => !v)}
                          >
                            {showNewUserRoleMatrix
                              ? translateErpLabel('Hide individual Roles & Modules', i18n.language)
                              : t('userModule.customizeRolesToggle')}
                          </button>
                        </div>
                      )}

                      {(!isNew || showNewUserRoleMatrix) && (
                        <>
                          <div className="row-between" style={{ gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                            <div style={{ display: 'flex', gap: 8 }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={rolesLockedByProfile}
                                onClick={() => setRolesFromArray(allRoles)}
                              >
                                {translateErpLabel('Select All', i18n.language)}
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={rolesLockedByProfile}
                                onClick={() => setRolesFromArray([])}
                              >
                                {translateErpLabel('Unselect All', i18n.language)}
                              </button>
                              <span style={{ fontSize: 12, color: 'var(--text-muted)', alignSelf: 'center' }}>
                                {checkedRolesSet.size} / {allRoles.length} {translateErpLabel('selected', i18n.language)}
                              </span>
                            </div>
                            <input
                              type="text"
                              className="form-input"
                              value={roleSearch}
                              onChange={(e) => setRoleSearch(e.target.value)}
                              placeholder={translateErpLabel('Filter roles...', i18n.language)}
                              style={{ maxWidth: 220, minHeight: 34 }}
                            />
                          </div>

                          <div className="perm-checkbox-grid">
                            {filteredRoles.map((role) => {
                              const checked = checkedRolesSet.has(role);
                              return (
                                <div key={role} className={`perm-checkbox-item ${checked ? 'checked' : ''}`}>
                                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, cursor: rolesLockedByProfile ? 'not-allowed' : 'pointer' }}>
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      disabled={rolesLockedByProfile}
                                      onChange={() => toggleRole(role)}
                                      style={{ width: 15, height: 15, accentColor: 'var(--akuren-maroon)', flexShrink: 0 }}
                                    />
                                    <span style={{ fontSize: 13, fontWeight: checked ? 600 : 400, overflowWrap: 'anywhere' }}>
                                      {translateErpLabel(role, i18n.language)}
                                    </span>
                                  </label>
                                  <button
                                    type="button"
                                    className="icon-btn"
                                    style={{ width: 24, height: 24, border: 'none', background: 'transparent' }}
                                    onClick={() => inspectRolePermissions(role)}
                                    title={`View permissions for ${role}`}
                                  >
                                    <Info size={13} color="var(--text-muted)" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Allow Modules Section */}
                    <div className="qtn-addr-section stack-sm">
                      <div className="user-section-heading" style={{ marginBottom: 4 }}>{translateErpLabel('Allow Modules', i18n.language)}</div>

                      <div>
                        <label className="form-label">{translateErpLabel('Module Profile', i18n.language)}</label>
                        <div style={{ display: 'flex', gap: 6, maxWidth: 380 }}>
                          <input
                            type="text"
                            className="form-input"
                            value={doc.module_profile || ''}
                            readOnly
                            onClick={() =>
                              setLinkModal({
                                open: true,
                                doctype: 'Module Profile',
                                field: 'module_profile',
                                multi: false,
                                label: translateErpLabel('Select Module Profile', i18n.language),
                              })
                            }
                            style={{ cursor: 'pointer' }}
                          />
                          {doc.module_profile && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => updateField('module_profile', '')}
                              title="Clear Module Profile"
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>
                        {modulesLockedByProfile && (
                          <div className="banner banner-info" style={{ fontSize: 12, marginTop: 8 }}>
                            Allowed Modules are managed by Module Profile ({doc.module_profile}). Clear it to customize individual modules.
                          </div>
                        )}
                      </div>

                      {(!isNew || showNewUserRoleMatrix) && (
                        <>
                          <div className="row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', gap: 8 }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={modulesLockedByProfile}
                                onClick={allowAllModules}
                              >
                                {translateErpLabel('Select All', i18n.language)}
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={modulesLockedByProfile}
                                onClick={unselectAllModules}
                              >
                                {translateErpLabel('Unselect All', i18n.language)}
                              </button>
                              <span style={{ fontSize: 12, color: 'var(--text-muted)', alignSelf: 'center' }}>
                                {Math.max(0, allModules.length - blockedModulesSet.size)} / {allModules.length} {translateErpLabel('allowed', i18n.language)}
                              </span>
                            </div>
                            <input
                              type="text"
                              className="form-input"
                              value={moduleSearch}
                              onChange={(e) => setModuleSearch(e.target.value)}
                              placeholder={translateErpLabel('Filter modules...', i18n.language)}
                              style={{ maxWidth: 220, minHeight: 34 }}
                            />
                          </div>

                          <div className="perm-checkbox-grid">
                            {filteredModules.map((modName) => {
                              const allowed = !blockedModulesSet.has(modName);
                              return (
                                <label
                                  key={modName}
                                  className={`perm-checkbox-item ${allowed ? 'checked' : ''}`}
                                  style={{ cursor: modulesLockedByProfile ? 'not-allowed' : 'pointer' }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={allowed}
                                    disabled={modulesLockedByProfile}
                                    onChange={() => toggleModuleAllowed(modName)}
                                    style={{ width: 15, height: 15, accentColor: 'var(--akuren-maroon)', flexShrink: 0 }}
                                  />
                                  <span style={{ fontSize: 13, fontWeight: allowed ? 600 : 400, overflowWrap: 'anywhere' }}>
                                    {translateErpLabel(modName, i18n.language)}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 3: More Information */}
                {activeTab === 'more' && (
                  <div className="erp-card qtn-addr-card">
                    <div className="qtn-addr-section">
                      <div className="user-cols-3">
                        <div className="user-col-stack">
                          <div>
                            <label className="form-label">{translateErpLabel('Gender', i18n.language)}</label>
                            <input
                              type="text"
                              className="form-input"
                              value={doc.gender || ''}
                              onChange={(e) => updateField('gender', e.target.value)}
                              onClick={() =>
                                setLinkModal({
                                  open: true,
                                  doctype: 'Gender',
                                  field: 'gender',
                                  multi: false,
                                  label: translateErpLabel('Select Gender', i18n.language),
                                })
                              }
                            />
                          </div>
                          <div>
                            <label className="form-label">{translateErpLabel('Birth Date', i18n.language)}</label>
                            <input
                              type="date"
                              className="form-input"
                              value={doc.birth_date || ''}
                              onChange={(e) => updateField('birth_date', e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="form-label">{translateErpLabel('Interests', i18n.language)}</label>
                            <textarea
                              className="form-input"
                              rows={5}
                              value={doc.interest || ''}
                              onChange={(e) => updateField('interest', e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="user-col-stack">
                          <div>
                            <label className="form-label">{translateErpLabel('Phone', i18n.language)}</label>
                            <input
                              type="text"
                              className="form-input"
                              value={doc.phone || ''}
                              onChange={(e) => updateField('phone', e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="form-label">{translateErpLabel('Location', i18n.language)}</label>
                            <input
                              type="text"
                              className="form-input"
                              value={doc.location || ''}
                              onChange={(e) => updateField('location', e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="form-label">{translateErpLabel('Bio', i18n.language)}</label>
                            <textarea
                              className="form-input"
                              rows={5}
                              value={doc.bio || ''}
                              onChange={(e) => updateField('bio', e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="user-col-stack">
                          <div>
                            <label className="form-label">{translateErpLabel('Mobile No', i18n.language)}</label>
                            <input
                              type="text"
                              className="form-input"
                              value={doc.mobile_no || ''}
                              onChange={(e) => updateField('mobile_no', e.target.value)}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 4: Settings */}
                {activeTab === 'settings' && (
                  <div className="erp-card qtn-addr-card">
                    {/* Desk Settings */}
                    <div className="qtn-addr-section user-settings-section">
                      <button
                        type="button"
                        className="user-settings-heading-btn"
                        onClick={() => toggleSettingsSection('desk')}
                      >
                        <span>{translateErpLabel('Desk Settings', i18n.language)}</span>
                        {collapsedSettings.desk ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                      {!collapsedSettings.desk && (
                        <div className="user-settings-stack">
                          <label className="user-check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(Number(doc.mute_sounds))}
                              onChange={(e) => updateField('mute_sounds', e.target.checked ? 1 : 0)}
                            />
                            <span>{translateErpLabel('Mute Sounds', i18n.language)}</span>
                          </label>
                          <div className="user-setting-field">
                            <label className="form-label">{translateErpLabel('Desk Theme', i18n.language)}</label>
                            <select
                              className="form-select"
                              value={doc.desk_theme || 'Light'}
                              onChange={(e) => updateField('desk_theme', e.target.value)}
                            >
                              <option value="Light">{translateErpLabel('Light', i18n.language)}</option>
                              <option value="Dark">{translateErpLabel('Dark', i18n.language)}</option>
                              <option value="Automatic">{translateErpLabel('Automatic', i18n.language)}</option>
                            </select>
                          </div>
                          <div className="user-setting-field">
                            <label className="form-label">{translateErpLabel('Code Editor Type', i18n.language)}</label>
                            <select
                              className="form-select"
                              value={doc.code_editor_type || 'vscode'}
                              onChange={(e) => updateField('code_editor_type', e.target.value)}
                            >
                              <option value="vscode">vscode</option>
                              <option value="vim">vim</option>
                              <option value="emacs">emacs</option>
                            </select>
                          </div>
                          <div className="user-setting-field">
                            <label className="form-label">{translateErpLabel('Banner Image', i18n.language)}</label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm user-banner-attach-btn"
                                onClick={() => setBannerUploaderOpen(true)}
                              >
                                {translateErpLabel('Attach', i18n.language)}
                              </button>
                              {doc.banner_image && (
                                <>
                                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{doc.banner_image}</span>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => updateField('banner_image', '')}
                                  >
                                    {t('listFilter.clear')}
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Navigation Settings */}
                    <div className="qtn-addr-section user-settings-section">
                      <button
                        type="button"
                        className="user-settings-heading-btn"
                        onClick={() => toggleSettingsSection('nav')}
                      >
                        <span>{translateErpLabel('Navigation Settings', i18n.language)}</span>
                        {collapsedSettings.nav ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                      {!collapsedSettings.nav && (
                        <div className="user-settings-stack">
                          <label className="user-check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(Number(doc.search_bar))}
                              onChange={(e) => updateField('search_bar', e.target.checked ? 1 : 0)}
                            />
                            <span>{translateErpLabel('Search Bar', i18n.language)}</span>
                          </label>
                          <label className="user-check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(Number(doc.notifications))}
                              onChange={(e) => updateField('notifications', e.target.checked ? 1 : 0)}
                            />
                            <span>{translateErpLabel('Notifications', i18n.language)}</span>
                          </label>
                          <div className="user-setting-field">
                            <label className="user-check-row">
                              <input
                                type="checkbox"
                                checked={Boolean(Number(doc.show_my_space))}
                                onChange={(e) => updateField('show_my_space', e.target.checked ? 1 : 0)}
                              />
                              <span>{translateErpLabel('Show My Space', i18n.language)}</span>
                            </label>
                            <p className="user-field-help">{t('userModule.showMySpaceHelp')}</p>
                          </div>
                          <div className="user-setting-field">
                            <label className="form-label">{translateErpLabel('Dock', i18n.language)}</label>
                            <select
                              className="form-select"
                              value={doc.dock_mode || 'Pinned'}
                              onChange={(e) => updateField('dock_mode', e.target.value)}
                            >
                              <option value="Pinned">{translateErpLabel('Pinned', i18n.language)}</option>
                              <option value="Floating">{translateErpLabel('Floating', i18n.language)}</option>
                            </select>
                            <p className="user-field-help">{t('userModule.dockHelp')}</p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* List Settings */}
                    <div className="qtn-addr-section user-settings-section">
                      <button
                        type="button"
                        className="user-settings-heading-btn"
                        onClick={() => toggleSettingsSection('list')}
                      >
                        <span>{translateErpLabel('List Settings', i18n.language)}</span>
                        {collapsedSettings.list ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                      {!collapsedSettings.list && (
                        <div className="user-settings-stack">
                          <label className="user-check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(Number(doc.bulk_actions))}
                              onChange={(e) => updateField('bulk_actions', e.target.checked ? 1 : 0)}
                            />
                            <span>{translateErpLabel('Bulk Actions', i18n.language)}</span>
                          </label>
                          <label className="user-check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(Number(doc.view_switcher))}
                              onChange={(e) => updateField('view_switcher', e.target.checked ? 1 : 0)}
                            />
                            <span>{translateErpLabel('View Switcher', i18n.language)}</span>
                          </label>
                        </div>
                      )}
                    </div>

                    {/* Form Settings */}
                    <div className="qtn-addr-section user-settings-section">
                      <button
                        type="button"
                        className="user-settings-heading-btn"
                        onClick={() => toggleSettingsSection('form')}
                      >
                        <span>{translateErpLabel('Form Settings', i18n.language)}</span>
                        {collapsedSettings.form ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                      {!collapsedSettings.form && (
                        <div className="user-settings-stack">
                          <label className="user-check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(Number(doc.form_sidebar))}
                              onChange={(e) => updateField('form_sidebar', e.target.checked ? 1 : 0)}
                            />
                            <span>{translateErpLabel('Sidebar', i18n.language)}</span>
                          </label>
                          <label className="user-check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(Number(doc.form_navigation_buttons))}
                              onChange={(e) => updateField('form_navigation_buttons', e.target.checked ? 1 : 0)}
                            />
                            <span>{translateErpLabel('Show navigation buttons', i18n.language)}</span>
                          </label>
                          <label className="user-check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(Number(doc.timeline))}
                              onChange={(e) => updateField('timeline', e.target.checked ? 1 : 0)}
                            />
                            <span>{translateErpLabel('Timeline', i18n.language)}</span>
                          </label>
                          <label className="user-check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(Number(doc.dashboard))}
                              onChange={(e) => updateField('dashboard', e.target.checked ? 1 : 0)}
                            />
                            <span>{translateErpLabel('Dashboard', i18n.language)}</span>
                          </label>
                          <label className="user-check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(Number(doc.show_absolute_datetime_in_timeline))}
                              onChange={(e) => updateField('show_absolute_datetime_in_timeline', e.target.checked ? 1 : 0)}
                            />
                            <span>{translateErpLabel('Show Absolute Datetime in Timeline', i18n.language)}</span>
                          </label>
                        </div>
                      )}
                    </div>

                    {/* Report Settings */}
                    <div className="qtn-addr-section user-settings-section">
                      <button
                        type="button"
                        className="user-settings-heading-btn"
                        onClick={() => toggleSettingsSection('report')}
                      >
                        <span>{translateErpLabel('Report Settings', i18n.language)}</span>
                        {collapsedSettings.report ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                      {!collapsedSettings.report && (
                        <div className="user-settings-stack">
                          <div className="user-setting-field">
                            <label className="user-check-row">
                              <input
                                type="checkbox"
                                checked={Boolean(Number(doc.report_split_view))}
                                onChange={(e) => updateField('report_split_view', e.target.checked ? 1 : 0)}
                              />
                              <span>{translateErpLabel('Split view in reports', i18n.language)}</span>
                            </label>
                            <p className="user-field-help">{t('userModule.splitViewHelp')}</p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Document Follow */}
                    <div className="qtn-addr-section user-settings-section">
                      <button
                        type="button"
                        className="user-settings-heading-btn"
                        onClick={() => toggleSettingsSection('follow')}
                      >
                        <span>{translateErpLabel('Document Follow', i18n.language)}</span>
                        {collapsedSettings.follow ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                      {!collapsedSettings.follow && (
                        <div className="user-settings-stack">
                          <label className="user-check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(Number(doc.document_follow_notify))}
                              onChange={(e) => updateField('document_follow_notify', e.target.checked ? 1 : 0)}
                            />
                            <span>{translateErpLabel('Send Notifications For Documents Followed By Me', i18n.language)}</span>
                          </label>
                          {Boolean(Number(doc.document_follow_notify)) && (
                            <div className="user-setting-field">
                              <label className="form-label">{translateErpLabel('Frequency', i18n.language)}</label>
                              <select
                                className="form-select"
                                value={doc.document_follow_frequency || 'Daily'}
                                onChange={(e) => updateField('document_follow_frequency', e.target.value)}
                              >
                                <option value="Hourly">{translateErpLabel('Hourly', i18n.language)}</option>
                                <option value="Daily">{translateErpLabel('Daily', i18n.language)}</option>
                                <option value="Weekly">{translateErpLabel('Weekly', i18n.language)}</option>
                              </select>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Email */}
                    <div className="qtn-addr-section user-settings-section">
                      <button
                        type="button"
                        className="user-settings-heading-btn"
                        onClick={() => toggleSettingsSection('email')}
                      >
                        <span>{translateErpLabel('Email', i18n.language)}</span>
                        {collapsedSettings.email ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                      {!collapsedSettings.email && (
                        <div className="user-settings-stack" style={{ maxWidth: '100%' }}>
                          <div>
                            <label className="form-label">{translateErpLabel('Email Signature', i18n.language)}</label>
                            <RichTextEditor
                              value={doc.email_signature || ''}
                              onChange={(val) => updateField('email_signature', val)}
                              placeholder={t('mySettings.typeSomething')}
                            />
                          </div>
                          <label className="user-check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(Number(doc.thread_notify))}
                              onChange={(e) => updateField('thread_notify', e.target.checked ? 1 : 0)}
                            />
                            <span>{translateErpLabel('Send Notifications For Email Threads', i18n.language)}</span>
                          </label>
                          <label className="user-check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(Number(doc.send_me_a_copy))}
                              onChange={(e) => updateField('send_me_a_copy', e.target.checked ? 1 : 0)}
                            />
                            <span>{translateErpLabel('Send Me A Copy of Outgoing Emails', i18n.language)}</span>
                          </label>
                          <label className="user-check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(Number(doc.send_read_receipt))}
                              onChange={(e) => updateField('send_read_receipt', e.target.checked ? 1 : 0)}
                            />
                            <span>{translateErpLabel('Send Read Receipt', i18n.language)}</span>
                          </label>
                          <label className="user-check-row">
                            <input
                              type="checkbox"
                              checked={Boolean(Number(doc.allowed_in_mentions))}
                              onChange={(e) => updateField('allowed_in_mentions', e.target.checked ? 1 : 0)}
                            />
                            <span>{translateErpLabel('Allowed In Mentions', i18n.language)}</span>
                          </label>

                          <div>
                            <label className="form-label">{translateErpLabel('User Emails', i18n.language)}</label>
                            <div className="grid-import-table-wrap">
                              <table className="grid-import-table">
                                <thead>
                                  <tr>
                                    <th style={{ width: 34 }}>
                                      <input
                                        type="checkbox"
                                        checked={
                                          (doc.user_emails || []).length > 0 &&
                                          selectedUserEmailRows.length === (doc.user_emails || []).length
                                        }
                                        onChange={(e) =>
                                          setSelectedUserEmailRows(
                                            e.target.checked ? (doc.user_emails || []).map((_, i) => i) : []
                                          )
                                        }
                                      />
                                    </th>
                                    <th style={{ width: 48 }}>{translateErpLabel('No.', i18n.language)}</th>
                                    <th>
                                      {translateErpLabel('Email Account', i18n.language)} <span className="qe-req">*</span>
                                    </th>
                                    <th>{translateErpLabel('Awaiting Password', i18n.language)}</th>
                                    <th>{translateErpLabel('Used OAuth', i18n.language)}</th>
                                    <th style={{ width: 36, textAlign: 'center' }}>
                                      <Settings size={13} />
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {(doc.user_emails || []).length === 0 ? (
                                    <tr>
                                      <td colSpan={6} className="grid-empty-row">
                                        {t('desk.noRows')}
                                      </td>
                                    </tr>
                                  ) : (
                                    (doc.user_emails || []).map((row, idx) => (
                                      <tr key={row.name || idx}>
                                        <td>
                                          <input
                                            type="checkbox"
                                            checked={selectedUserEmailRows.includes(idx)}
                                            onChange={() =>
                                              setSelectedUserEmailRows((prev) =>
                                                prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
                                              )
                                            }
                                          />
                                        </td>
                                        <td>{idx + 1}</td>
                                        <td>
                                          <input
                                            type="text"
                                            className="form-input"
                                            value={row.email_account || ''}
                                            onChange={(e) => {
                                              const next = [...(doc.user_emails || [])];
                                              next[idx] = { ...next[idx], email_account: e.target.value };
                                              updateField('user_emails', next);
                                            }}
                                          />
                                        </td>
                                        <td>
                                          <input
                                            type="checkbox"
                                            checked={Boolean(Number(row.awaiting_password))}
                                            onChange={(e) => {
                                              const next = [...(doc.user_emails || [])];
                                              next[idx] = { ...next[idx], awaiting_password: e.target.checked ? 1 : 0 };
                                              updateField('user_emails', next);
                                            }}
                                          />
                                        </td>
                                        <td>
                                          <input
                                            type="checkbox"
                                            checked={Boolean(Number(row.used_oauth))}
                                            onChange={(e) => {
                                              const next = [...(doc.user_emails || [])];
                                              next[idx] = { ...next[idx], used_oauth: e.target.checked ? 1 : 0 };
                                              updateField('user_emails', next);
                                            }}
                                          />
                                        </td>
                                        <td />
                                      </tr>
                                    ))
                                  )}
                                </tbody>
                              </table>
                            </div>
                            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() =>
                                  updateField('user_emails', [
                                    ...(doc.user_emails || []),
                                    { doctype: 'User Email', email_account: '', awaiting_password: 0, used_oauth: 0 },
                                  ])
                                }
                              >
                                {t('desk.addRow')}
                              </button>
                              {selectedUserEmailRows.length > 0 && (
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => {
                                    const rem = new Set(selectedUserEmailRows);
                                    updateField(
                                      'user_emails',
                                      (doc.user_emails || []).filter((_, i) => !rem.has(i))
                                    );
                                    setSelectedUserEmailRows([]);
                                  }}
                                >
                                  {t('common.delete')}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Workspace */}
                    <div className="qtn-addr-section user-settings-section">
                      <button
                        type="button"
                        className="user-settings-heading-btn"
                        onClick={() => toggleSettingsSection('workspace')}
                      >
                        <span>{translateErpLabel('Workspace', i18n.language)}</span>
                        {collapsedSettings.workspace ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                      {!collapsedSettings.workspace && (
                        <div className="user-setting-field">
                          <label className="form-label">{translateErpLabel('Default Workspace', i18n.language)}</label>
                          <input
                            type="text"
                            className="form-input"
                            value={doc.default_workspace || ''}
                            onChange={(e) => updateField('default_workspace', e.target.value)}
                            onClick={() =>
                              setLinkModal({
                                open: true,
                                doctype: 'Workspace',
                                field: 'default_workspace',
                                multi: false,
                                label: translateErpLabel('Select Default Workspace', i18n.language),
                              })
                            }
                          />
                          <p className="user-field-help">{t('userModule.defaultWorkspaceHelp')}</p>
                        </div>
                      )}
                    </div>

                    {/* App */}
                    <div className="qtn-addr-section user-settings-section">
                      <button
                        type="button"
                        className="user-settings-heading-btn"
                        onClick={() => toggleSettingsSection('app')}
                      >
                        <span>{translateErpLabel('App', i18n.language)}</span>
                        {collapsedSettings.app ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                      {!collapsedSettings.app && (
                        <div className="user-setting-field">
                          <label className="form-label">{translateErpLabel('Default App', i18n.language)}</label>
                          <select
                            className="form-select"
                            value={doc.default_app || ''}
                            onChange={(e) => updateField('default_app', e.target.value)}
                          >
                            <option value="" />
                            {installedApps.map((appName) => (
                              <option key={appName} value={appName}>
                                {appName}
                              </option>
                            ))}
                          </select>
                          <p className="user-field-help">{t('userModule.defaultAppHelp')}</p>
                        </div>
                      )}
                    </div>

                    {/* Security Settings */}
                    <div className="qtn-addr-section user-settings-section">
                      <button
                        type="button"
                        className="user-settings-heading-btn"
                        onClick={() => toggleSettingsSection('security')}
                      >
                        <span>{translateErpLabel('Security Settings', i18n.language)}</span>
                        {collapsedSettings.security ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                      {!collapsedSettings.security && (
                        <>
                          <div className="user-cols-3">
                            <div className="user-col-stack">
                              <div>
                                <label className="form-label">{translateErpLabel('Simultaneous Sessions', i18n.language)}</label>
                                <input
                                  type="number"
                                  className="form-input"
                                  value={doc.simultaneous_sessions ?? 2}
                                  onChange={(e) => updateField('simultaneous_sessions', Number(e.target.value))}
                                />
                              </div>
                              <div>
                                <label className="form-label">{translateErpLabel('Restrict IP', i18n.language)}</label>
                                <textarea
                                  className="form-input"
                                  rows={3}
                                  value={doc.restrict_ip || ''}
                                  onChange={(e) => updateField('restrict_ip', e.target.value)}
                                />
                                <p className="user-field-help">{t('userModule.restrictIpHelp')}</p>
                              </div>
                            </div>

                            <div className="user-col-stack">
                              <div>
                                <label className="form-label">{translateErpLabel('Login After', i18n.language)}</label>
                                <input
                                  type="number"
                                  className="form-input"
                                  value={doc.login_after ?? ''}
                                  onChange={(e) =>
                                    updateField('login_after', e.target.value === '' ? '' : Number(e.target.value))
                                  }
                                />
                                <p className="user-field-help">{t('userModule.loginAfterHelp')}</p>
                              </div>
                              <div>
                                <label className="form-label">{translateErpLabel('User Type', i18n.language)}</label>
                                <input
                                  type="text"
                                  className="form-input"
                                  value={doc.user_type || 'System User'}
                                  onChange={(e) => updateField('user_type', e.target.value)}
                                  onClick={() =>
                                    setLinkModal({
                                      open: true,
                                      doctype: 'User Type',
                                      field: 'user_type',
                                      multi: false,
                                      label: translateErpLabel('Select User Type', i18n.language),
                                    })
                                  }
                                />
                                <p className="user-field-help">{t('userModule.userTypeHelp')}</p>
                              </div>
                            </div>

                            <div className="user-col-stack">
                              <div>
                                <label className="form-label">{translateErpLabel('Login Before', i18n.language)}</label>
                                <input
                                  type="number"
                                  className="form-input"
                                  value={doc.login_before ?? ''}
                                  onChange={(e) =>
                                    updateField('login_before', e.target.value === '' ? '' : Number(e.target.value))
                                  }
                                />
                                <p className="user-field-help">{t('userModule.loginBeforeHelp')}</p>
                              </div>
                            </div>
                          </div>

                          {!isNew && (
                            <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-color)' }}>
                              <div className="user-cols-3">
                                <div>
                                  <label className="form-label">{translateErpLabel('Set New Password', i18n.language)}</label>
                                  <input
                                    type="password"
                                    autoComplete="new-password"
                                    className="form-input"
                                    value={doc.new_password || ''}
                                    onChange={(e) => updateField('new_password', e.target.value)}
                                    placeholder={translateErpLabel('Enter new password and Save', i18n.language)}
                                  />
                                </div>
                                <div>
                                  <label className="form-label">{translateErpLabel('Redirect URL', i18n.language)}</label>
                                  <input
                                    type="text"
                                    className="form-input"
                                    value={doc.redirect_url || ''}
                                    onChange={(e) => updateField('redirect_url', e.target.value)}
                                  />
                                </div>
                                <div>
                                  <label className="form-label">{translateErpLabel('Last Login', i18n.language)}</label>
                                  <input type="text" className="form-input" value={doc.last_login || '—'} readOnly />
                                </div>
                                <div>
                                  <label className="form-label">{translateErpLabel('Last Active', i18n.language)}</label>
                                  <input type="text" className="form-input" value={doc.last_active || '—'} readOnly />
                                </div>
                                <div>
                                  <label className="form-label">{translateErpLabel('Last IP', i18n.language)}</label>
                                  <input type="text" className="form-input" value={doc.last_ip || '—'} readOnly />
                                </div>
                              </div>
                              <label className="user-check-row" style={{ marginTop: 8 }}>
                                <input
                                  type="checkbox"
                                  checked={Boolean(Number(doc.logout_all_sessions))}
                                  onChange={(e) => updateField('logout_all_sessions', e.target.checked ? 1 : 0)}
                                />
                                <span>{translateErpLabel('Logout From All Devices After Changing Password', i18n.language)}</span>
                              </label>
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {/* Third Party Authentication */}
                    <div className="qtn-addr-section user-settings-section">
                      <button
                        type="button"
                        className="user-settings-heading-btn"
                        onClick={() => toggleSettingsSection('third_party')}
                      >
                        <span>{translateErpLabel('Third Party Authentication', i18n.language)}</span>
                        {collapsedSettings.third_party ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                      {!collapsedSettings.third_party && (
                        <div>
                          <label className="form-label">{translateErpLabel('Social Logins', i18n.language)}</label>
                          <div className="grid-import-table-wrap">
                            <table className="grid-import-table">
                              <thead>
                                <tr>
                                  <th style={{ width: 34 }}>
                                    <input
                                      type="checkbox"
                                      checked={
                                        (doc.social_logins || []).length > 0 &&
                                        selectedSocialLoginRows.length === (doc.social_logins || []).length
                                      }
                                      onChange={(e) =>
                                        setSelectedSocialLoginRows(
                                          e.target.checked ? (doc.social_logins || []).map((_, i) => i) : []
                                        )
                                      }
                                    />
                                  </th>
                                  <th style={{ width: 48 }}>{translateErpLabel('No.', i18n.language)}</th>
                                  <th>{translateErpLabel('Provider', i18n.language)}</th>
                                  <th>{translateErpLabel('Username', i18n.language)}</th>
                                  <th>{translateErpLabel('User ID', i18n.language)}</th>
                                  <th style={{ width: 36, textAlign: 'center' }}>
                                    <Settings size={13} />
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {(doc.social_logins || []).length === 0 ? (
                                  <tr>
                                    <td colSpan={6} className="grid-empty-row">
                                      {t('desk.noRows')}
                                    </td>
                                  </tr>
                                ) : (
                                  (doc.social_logins || []).map((row, idx) => (
                                    <tr key={row.name || idx}>
                                      <td>
                                        <input
                                          type="checkbox"
                                          checked={selectedSocialLoginRows.includes(idx)}
                                          onChange={() =>
                                            setSelectedSocialLoginRows((prev) =>
                                              prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
                                            )
                                          }
                                        />
                                      </td>
                                      <td>{idx + 1}</td>
                                      <td>
                                        <input
                                          type="text"
                                          className="form-input"
                                          value={row.provider || ''}
                                          onChange={(e) => {
                                            const next = [...(doc.social_logins || [])];
                                            next[idx] = { ...next[idx], provider: e.target.value };
                                            updateField('social_logins', next);
                                          }}
                                        />
                                      </td>
                                      <td>
                                        <input
                                          type="text"
                                          className="form-input"
                                          value={row.username || ''}
                                          onChange={(e) => {
                                            const next = [...(doc.social_logins || [])];
                                            next[idx] = { ...next[idx], username: e.target.value };
                                            updateField('social_logins', next);
                                          }}
                                        />
                                      </td>
                                      <td>
                                        <input
                                          type="text"
                                          className="form-input"
                                          value={row.userid || ''}
                                          onChange={(e) => {
                                            const next = [...(doc.social_logins || [])];
                                            next[idx] = { ...next[idx], userid: e.target.value };
                                            updateField('social_logins', next);
                                          }}
                                        />
                                      </td>
                                      <td />
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() =>
                                updateField('social_logins', [
                                  ...(doc.social_logins || []),
                                  { doctype: 'User Social Login', provider: '', username: '', userid: '' },
                                ])
                              }
                            >
                              {t('desk.addRow')}
                            </button>
                            {selectedSocialLoginRows.length > 0 && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => {
                                  const rem = new Set(selectedSocialLoginRows);
                                  updateField(
                                    'social_logins',
                                    (doc.social_logins || []).filter((_, i) => !rem.has(i))
                                  );
                                  setSelectedSocialLoginRows([]);
                                }}
                              >
                                {t('common.delete')}
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* API Access */}
                    <div className="qtn-addr-section user-settings-section">
                      <button
                        type="button"
                        className="user-settings-heading-btn"
                        onClick={() => toggleSettingsSection('api')}
                      >
                        <span>{translateErpLabel('API Access', i18n.language)}</span>
                        {collapsedSettings.api ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                      {!collapsedSettings.api && (
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm user-banner-attach-btn"
                              disabled={saving}
                              onClick={handleGenerateKeys}
                            >
                              <span>{translateErpLabel('Generate Keys', i18n.language)}</span>
                            </button>
                            {!isNew && doc.api_key && (
                              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                {translateErpLabel('API Key', i18n.language)}: <strong>{doc.api_key}</strong>
                              </span>
                            )}
                          </div>
                          <p className="user-field-help">{t('userModule.apiAccessHelp')}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 5: Connections */}
                {activeTab === 'connections' && !isNew && (
                  <div className="erp-card stack-md">
                    <div className="grid-3">
                      {CONNECTION_GROUPS.map((grp) => (
                        <div key={grp.group} className="stack-sm">
                          <div className="user-section-heading" style={{ marginBottom: 4 }}>
                            {translateErpLabel(grp.group, i18n.language)}
                          </div>
                          {grp.items.map((item) => {
                            const info = connectionsCount[item.doctype] || { count: 0 };
                            const field = info.fieldname || item.fieldname;
                            return (
                              <div key={item.doctype} className="connection-pill-card">
                                <button
                                  type="button"
                                  className="connection-pill-link"
                                  onClick={() =>
                                    navigate(
                                      `/doctype/${encodeURIComponent(item.doctype)}?${encodeURIComponent(
                                        field
                                      )}=${encodeURIComponent(doc.name)}`
                                    )
                                  }
                                >
                                  <span>{translateErpLabel(item.doctype, i18n.language)}</span>
                                  {info.count > 0 && (
                                    <span className="badge badge-neutral" style={{ fontSize: 11 }}>
                                      {info.count}
                                    </span>
                                  )}
                                </button>
                                {item.allowNew && (
                                  <button
                                    type="button"
                                    className="icon-btn"
                                    style={{ width: 28, height: 28 }}
                                    onClick={() =>
                                      navigate(
                                        `/doctype/${encodeURIComponent(item.doctype)}/new?${encodeURIComponent(
                                          field
                                        )}=${encodeURIComponent(doc.name)}`
                                      )
                                    }
                                    title={`Add ${item.doctype}`}
                                  >
                                    <Plus size={14} />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Shared Comments & Activity Section (Present under tabs like Frappe) */}
                {!isNew && (
                  <div className="erp-card stack-sm">
                    <div className="section-header">
                      <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <MessageSquare size={15} color="var(--akuren-maroon)" />
                        <span>{translateErpLabel('Comments & Activity', i18n.language)} ({timelineItems.length})</span>
                      </h2>
                    </div>
                    <form onSubmit={handleAddComment} style={{ display: 'flex', gap: 8 }}>
                      <input
                        type="text"
                        className="form-input"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder={t('desk.writeComment')}
                      />
                      <button type="submit" className="btn btn-primary btn-sm" disabled={!commentText.trim()}>
                        <Send size={14} />
                      </button>
                    </form>
                    {timelineItems.length > 0 && (
                      <div className="stack-sm" style={{ marginTop: 6 }}>
                        {timelineItems.slice(0, 15).map((item) => (
                          <div
                            key={item.id}
                            style={{
                              padding: '8px 10px',
                              borderLeft: `3px solid ${
                                item.kind === 'comment' ? 'var(--akuren-maroon)' : 'var(--border-color)'
                              }`,
                              background: 'var(--bg-subtle)',
                              borderRadius: 6,
                              fontSize: 12.5,
                            }}
                          >
                            <div>{item.text}</div>
                            {item.date && (
                              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                                {String(item.date).slice(0, 19)}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Sidebar Summary Card */}
              <div className="stack-md">
                <div className="erp-card stack-sm">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {doc.user_image ? (
                      <div style={{ position: 'relative', flexShrink: 0 }}>
                        <img
                          src={resolveFileUrl(doc.user_image)}
                          alt={displayTitle}
                          style={{
                            width: 68,
                            height: 68,
                            borderRadius: 12,
                            objectFit: 'cover',
                            border: '1px solid var(--border-color)',
                            display: 'block',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => updateField('user_image', '')}
                          title="Remove profile photo"
                          aria-label="Remove profile photo"
                          style={{
                            position: 'absolute',
                            top: -6,
                            right: -6,
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            border: '1px solid rgba(197, 34, 31, 0.35)',
                            background: 'var(--status-danger-bg)',
                            color: 'var(--status-danger-text)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                          }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ) : (
                      <div
                        style={{
                          width: 68,
                          height: 68,
                          borderRadius: 12,
                          background: '#f1f5f9',
                          color: '#64748b',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 26,
                          fontWeight: 600,
                          border: '1px solid var(--border-color)',
                          flexShrink: 0,
                        }}
                      >
                        {userInitials}
                      </div>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ fontSize: 15, display: 'block', overflowWrap: 'anywhere' }}>
                        {displayTitle}
                      </strong>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', overflowWrap: 'anywhere' }}>
                        {doc.email || '—'}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                        {translateErpLabel(doc.user_type || 'System User', i18n.language)}
                      </div>
                    </div>
                  </div>

                  {!isNew && (
                    <>
                      <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '4px 0' }} />
                      <div className="row-between">
                        <span style={{ fontSize: 12.5, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <Paperclip size={13} /> {translateErpLabel('Attachments', i18n.language)} ({attachments.length})
                        </span>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 28, height: 28 }}
                            onClick={() => cameraRef.current?.click()}
                            title={translateErpLabel('Camera', i18n.language)}
                          >
                            <Camera size={13} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 28, height: 28 }}
                            onClick={() => fileRef.current?.click()}
                            title={translateErpLabel('Upload', i18n.language)}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                        <input
                          ref={fileRef}
                          type="file"
                          multiple
                          accept="image/*,.pdf,.doc,.docx"
                          onChange={handleFileUpload}
                          style={{ display: 'none' }}
                        />
                        <input
                          ref={cameraRef}
                          type="file"
                          accept="image/*"
                          capture="environment"
                          onChange={handleFileUpload}
                          style={{ display: 'none' }}
                        />
                      </div>

                      {attachments.length > 0 && (
                        <div className="stack-sm">
                          {attachments.map((f) => {
                            const isImg = isImageAttachment(f);
                            return (
                              <div
                                key={f.name || f.file_url}
                                className="row-between"
                                style={{
                                  fontSize: 12,
                                  padding: '6px 8px',
                                  background: 'var(--bg-subtle)',
                                  border: '1px solid var(--border-color)',
                                  borderRadius: 8,
                                  gap: 8,
                                }}
                              >
                                {isImg ? (
                                  <a
                                    href={buildApiUrl(f.file_url)}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{ flexShrink: 0 }}
                                  >
                                    <img
                                      src={resolveFileUrl(f.file_url)}
                                      alt={f.file_name || 'Attachment'}
                                      style={{
                                        width: 38,
                                        height: 38,
                                        borderRadius: 6,
                                        objectFit: 'cover',
                                        border: '1px solid var(--border-color)',
                                        display: 'block',
                                      }}
                                    />
                                  </a>
                                ) : (
                                  <span
                                    style={{
                                      width: 32,
                                      height: 32,
                                      borderRadius: 6,
                                      background: 'var(--bg-card)',
                                      border: '1px solid var(--border-color)',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      flexShrink: 0,
                                    }}
                                  >
                                    <Paperclip size={14} color="var(--text-muted)" />
                                  </span>
                                )}
                                <a
                                  href={buildApiUrl(f.file_url)}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{ overflowWrap: 'anywhere', flex: 1, minWidth: 0, fontWeight: 500 }}
                                >
                                  {f.file_name || f.file_url}
                                </a>
                                <button
                                  type="button"
                                  className="icon-btn"
                                  style={{
                                    width: 34,
                                    height: 34,
                                    borderRadius: 6,
                                    border: '1px solid rgba(197, 34, 31, 0.25)',
                                    background: 'var(--status-danger-bg)',
                                    color: 'var(--status-danger-text)',
                                    flexShrink: 0,
                                  }}
                                  onClick={() => handleRemoveAttachment(f)}
                                  title="Remove attachment"
                                  aria-label="Remove attachment"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 6 }}>
                        <div>{translateErpLabel('Modified by', i18n.language)}: {doc.modified_by || '—'}</div>
                        <div>{translateErpLabel('Created by', i18n.language)}: {doc.owner || '—'}</div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Link Picker Modal */}
      <LinkPickerModal
        isOpen={linkModal.open}
        targetDoctype={linkModal.doctype}
        label={linkModal.label}
        onClose={() => setLinkModal({ open: false, doctype: '', field: '', multi: false, label: '' })}
        onSelect={handleLinkPicked}
      />

      {/* Change Password Modal */}
      {pwModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setPwModalOpen(false)}>
          <form
            className="modal-sheet stack-md"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleChangePasswordSubmit}
          >
            <div className="row-between">
              <strong style={{ fontSize: 16 }}>
                {translateErpLabel('Change Password', i18n.language)} — {displayTitle}
              </strong>
              <button type="button" className="icon-btn" onClick={() => setPwModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="form-label">{translateErpLabel('Set New Password *', i18n.language)}</label>
              <div className="input-with-icon">
                <input
                  type={pwVisible ? 'text' : 'password'}
                  className="form-input"
                  value={pwInput}
                  onChange={(e) => setPwInput(e.target.value)}
                  required
                  autoFocus
                  style={{ paddingRight: 40 }}
                />
                <button
                  type="button"
                  className="input-icon-btn"
                  onClick={() => setPwVisible((v) => !v)}
                >
                  {pwVisible ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={pwLogoutAll}
                onChange={(e) => setPwLogoutAll(e.target.checked)}
              />
              <span style={{ fontSize: 13 }}>
                {translateErpLabel('Logout From All Devices After Changing Password', i18n.language)}
              </span>
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPwModalOpen(false)}>
                {t('common.cancel')}
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                {translateErpLabel('Change Password', i18n.language)}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Impersonate Modal */}
      {impersonateModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setImpersonateModalOpen(false)}>
          <form
            className="modal-sheet stack-md"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleImpersonate}
          >
            <div className="row-between">
              <strong style={{ fontSize: 16 }}>{translateErpLabel('Impersonate', i18n.language)} {displayTitle}</strong>
              <button type="button" className="icon-btn" onClick={() => setImpersonateModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="form-label">{translateErpLabel('Reason for impersonating *', i18n.language)}</label>
              <textarea
                className="form-input"
                rows={3}
                value={impersonateReason}
                onChange={(e) => setImpersonateReason(e.target.value)}
                required
                placeholder={translateErpLabel('Note: This will be shared with user.', i18n.language)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setImpersonateModalOpen(false)}>
                {t('common.cancel')}
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={saving || !impersonateReason.trim()}>
                {translateErpLabel('Confirm Impersonate', i18n.language)}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Role Perm Info Inspector Modal */}
      {roleInfoModal.open && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setRoleInfoModal({ open: false, role: '', loading: false, perms: [] })}
        >
          <div className="modal-sheet stack-sm" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <strong style={{ fontSize: 15 }}>
                {translateErpLabel('Permissions for Role', i18n.language)}: {translateErpLabel(roleInfoModal.role, i18n.language)}
              </strong>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setRoleInfoModal({ open: false, role: '', loading: false, perms: [] })}
              >
                <X size={16} />
              </button>
            </div>
            {roleInfoModal.loading ? (
              <AkurenLoader size="sm" />
            ) : roleInfoModal.perms.length === 0 ? (
              <div className="center-state">
                {translateErpLabel('No explicit DocType permissions found for this role.', i18n.language)}
              </div>
            ) : (
              <div style={{ overflowX: 'auto', maxHeight: '60vh' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                  <thead>
                    <tr style={{ background: 'var(--bg-subtle)', borderBottom: '1px solid var(--border-color)' }}>
                      <th style={{ textAlign: 'left', padding: '7px 8px' }}>{t('permManager.doctype')}</th>
                      <th style={{ padding: '7px 6px' }}>{t('permManager.read')}</th>
                      <th style={{ padding: '7px 6px' }}>{t('permManager.write')}</th>
                      <th style={{ padding: '7px 6px' }}>{t('permManager.create')}</th>
                      <th style={{ padding: '7px 6px' }}>{t('permManager.delete')}</th>
                      <th style={{ padding: '7px 6px' }}>{t('permManager.submit')}</th>
                      <th style={{ padding: '7px 6px' }}>{t('permManager.report')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roleInfoModal.perms.map((p, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td style={{ padding: '6px 8px', fontWeight: 600 }}>{translateErpLabel(p.parent, i18n.language)}</td>
                        <td style={{ textAlign: 'center' }}>{p.read ? '✓' : '—'}</td>
                        <td style={{ textAlign: 'center' }}>{p.write ? '✓' : '—'}</td>
                        <td style={{ textAlign: 'center' }}>{p.create ? '✓' : '—'}</td>
                        <td style={{ textAlign: 'center' }}>{p.delete ? '✓' : '—'}</td>
                        <td style={{ textAlign: 'center' }}>{p.submit ? '✓' : '—'}</td>
                        <td style={{ textAlign: 'center' }}>{p.report ? '✓' : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* API Keys One-Time Display Modal */}
      {apiKeysModal.open && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setApiKeysModal({ open: false, apiKey: '', apiSecret: '' })}
        >
          <div className="modal-sheet stack-md" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <strong style={{ fontSize: 16 }}>
                <Lock size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                {translateErpLabel('Generated API Keys', i18n.language)}
              </strong>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setApiKeysModal({ open: false, apiKey: '', apiSecret: '' })}
              >
                <X size={16} />
              </button>
            </div>
            <div className="banner banner-warning" style={{ fontSize: 12.5 }}>
              {translateErpLabel('Copy your API Secret now. For security, it will not be shown again once this dialog closes.', i18n.language)}
            </div>
            <div>
              <label className="form-label">{translateErpLabel('API Key', i18n.language)}</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input type="text" className="form-input" value={apiKeysModal.apiKey} readOnly />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => navigator.clipboard?.writeText(apiKeysModal.apiKey)}
                >
                  <Copy size={14} />
                </button>
              </div>
            </div>
            <div>
              <label className="form-label">{translateErpLabel('API Secret', i18n.language)}</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input type="text" className="form-input" value={apiKeysModal.apiSecret} readOnly />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => navigator.clipboard?.writeText(apiKeysModal.apiSecret)}
                >
                  <Copy size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Frappe Message Modal (e.g. Create User Email validation) */}
      {msgModal.open && (
        <div
          className="modal-backdrop qe-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setMsgModal({ open: false, title: 'Message', message: '' })}
        >
          <div className="qe-sheet qe-sheet-compact" onClick={(e) => e.stopPropagation()}>
            <div className="qe-header">
              <h3 className="qe-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <span className="frappe-msg-dot" />
                <span>{msgModal.title || translateErpLabel('Message', i18n.language)}</span>
              </h3>
              <button
                type="button"
                className="qe-close-btn"
                onClick={() => setMsgModal({ open: false, title: 'Message', message: '' })}
                aria-label={t('common.close')}
              >
                <X size={16} />
              </button>
            </div>
            <div className="qe-body" style={{ paddingBottom: 20 }}>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-primary)' }}>{msgModal.message}</p>
            </div>
          </div>
        </div>
      )}

      {/* Banner Image Attach Modal */}
      {bannerUploaderOpen && (
        <FrappeFileUploaderModal
          accept="image/*"
          restrictionsText="Images (.png, .jpg, .webp) up to 10 MB"
          onClose={() => setBannerUploaderOpen(false)}
          onSelectResult={async ({ file, linkUrl, libraryUrl }) => {
            if (linkUrl || libraryUrl) {
              updateField('banner_image', linkUrl || libraryUrl);
              setBannerUploaderOpen(false);
              return;
            }
            if (file) {
              try {
                const targetName = isNew ? doc.email || 'new-user' : doc.name;
                const uploaded = await uploadDocFile(file, isNew ? '' : 'User', isNew ? '' : targetName);
                if (uploaded?.file_url) {
                  updateField('banner_image', uploaded.file_url);
                }
              } catch (err) {
                setError(err?.message || t('common.saveError'));
              }
            }
            setBannerUploaderOpen(false);
          }}
        />
      )}
    </AppShell>
  );
}
