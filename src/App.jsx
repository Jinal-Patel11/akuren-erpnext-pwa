import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { PreferencesProvider, useUserPreferences } from './hooks/useUserPreferences';
import { ERP_MODULES } from './config/erpModules';
import { getPermittedModules } from './api/permissions';
import { resolveSyncedDockModules } from './api/dock';
import AkurenLoader from './components/AkurenLoader';
import LoginPage from './pages/LoginPage';
import AllAppsPage from './pages/AllAppsPage';
import DashboardPage from './pages/DashboardPage';
import ModuleHomePage from './pages/ModuleHomePage';
import WorkspacePage from './pages/WorkspacePage';
import SystemHealthPage from './pages/SystemHealthPage';
import QueryReportPage from './pages/QueryReportPage';
import DocListPage from './pages/DocListPage';
import DocFormPage from './pages/DocFormPage';
import UserFormPage from './pages/UserFormPage';
import PermissionManagerPage from './pages/PermissionManagerPage';
import PartsPage from './pages/PartsPage';
import NewPartPage from './pages/NewPartPage';
import PartDetailPage from './pages/PartDetailPage';
import ScanPage from './pages/ScanPage';
import StockHubPage from './pages/StockHubPage';
import StockEntryPage from './pages/StockEntryPage';
import StockCountPage from './pages/StockCountPage';
import WarehousesPage from './pages/WarehousesPage';
import ReportsPage from './pages/ReportsPage';
import MoreSettingsPage from './pages/MoreSettingsPage';

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return <AkurenLoader size="lg" fullScreen label="Akuren ERP" />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return <AkurenLoader size="lg" fullScreen label="Akuren ERP" />;
  }
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return children;
}

function DefaultHomeRoute() {
  const { permissions } = useAuth();
  const { prefs } = useUserPreferences();
  const permittedMods = getPermittedModules(ERP_MODULES, permissions);
  const erpMods = permittedMods.filter((m) => (m.appGroup || 'erpnext') === 'erpnext');
  const syncedDock = resolveSyncedDockModules({
    appGroupKey: 'erpnext',
    erpModules: ERP_MODULES,
    activeGroupModules: erpMods,
    permittedModules: permittedMods,
    permissions,
    prefs,
  });
  const targetMod =
    syncedDock.find((m) => m.route && !m.externalUrl) ||
    erpMods[0] ||
    permittedMods[0];
  return <Navigate to={targetMod?.route || '/desk/selling'} replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
      <Route path="/all-apps" element={<ProtectedRoute><AllAppsPage /></ProtectedRoute>} />
      <Route path="/" element={<ProtectedRoute><DefaultHomeRoute /></ProtectedRoute>} />
      <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />

      {/* Frappe v16 /desk Mirror Routes */}
      <Route path="/desk" element={<ProtectedRoute><WorkspacePage /></ProtectedRoute>} />
      <Route path="/desk/system/system-health-report" element={<ProtectedRoute><SystemHealthPage /></ProtectedRoute>} />
      <Route path="/desk/query-report/:reportName" element={<ProtectedRoute><QueryReportPage /></ProtectedRoute>} />
      <Route path="/desk/:slug" element={<ProtectedRoute><WorkspacePage /></ProtectedRoute>} />
      <Route path="/desk/:slug/:sub" element={<ProtectedRoute><WorkspacePage /></ProtectedRoute>} />

      {/* Module & Generic DocType Routes */}
      <Route path="/module/:moduleId" element={<ProtectedRoute><ModuleHomePage /></ProtectedRoute>} />
      <Route path="/page/permission-manager" element={<ProtectedRoute><PermissionManagerPage /></ProtectedRoute>} />
      <Route path="/doctype/User/new" element={<ProtectedRoute><UserFormPage /></ProtectedRoute>} />
      <Route path="/doctype/User/:name" element={<ProtectedRoute><UserFormPage /></ProtectedRoute>} />
      <Route path="/doctype/:doctype" element={<ProtectedRoute><DocListPage /></ProtectedRoute>} />
      <Route path="/doctype/:doctype/:name" element={<ProtectedRoute><DocFormPage /></ProtectedRoute>} />
      <Route path="/settings/System%20Health%20Report" element={<ProtectedRoute><SystemHealthPage /></ProtectedRoute>} />
      <Route path="/settings/:doctype" element={<ProtectedRoute><DocFormPage isSingleMode /></ProtectedRoute>} />

      {/* Mobile-First Inventory, Camera & Scanner Workflows */}
      <Route path="/parts" element={<ProtectedRoute><PartsPage /></ProtectedRoute>} />
      <Route path="/parts/new" element={<ProtectedRoute><NewPartPage /></ProtectedRoute>} />
      <Route path="/parts/:itemCode" element={<ProtectedRoute><PartDetailPage /></ProtectedRoute>} />
      <Route path="/scan" element={<ProtectedRoute><ScanPage /></ProtectedRoute>} />
      <Route path="/stock" element={<ProtectedRoute><StockHubPage /></ProtectedRoute>} />
      <Route path="/stock/entry" element={<ProtectedRoute><StockEntryPage /></ProtectedRoute>} />
      <Route path="/stock/count" element={<ProtectedRoute><StockCountPage /></ProtectedRoute>} />
      <Route path="/warehouses" element={<ProtectedRoute><WarehousesPage /></ProtectedRoute>} />
      <Route path="/reports" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />
      <Route path="/more" element={<ProtectedRoute><MoreSettingsPage /></ProtectedRoute>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <PreferencesProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </PreferencesProvider>
    </BrowserRouter>
  );
}
