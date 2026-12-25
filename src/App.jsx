import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { PreferencesProvider } from './hooks/useUserPreferences';
import AkurenLoader from './components/AkurenLoader';
import LoginPage from './pages/LoginPage';
import AllAppsPage from './pages/AllAppsPage';
import DashboardPage from './pages/DashboardPage';
import ModuleHomePage from './pages/ModuleHomePage';
import WorkspacePage from './pages/WorkspacePage';
import DashboardViewPage from './pages/DashboardViewPage';
import SystemHealthPage from './pages/SystemHealthPage';
import QueryReportPage from './pages/QueryReportPage';
import DocListPage from './pages/DocListPage';
import DocFormPage from './pages/DocFormPage';
import UserFormPage from './pages/UserFormPage';
import DataImportFormPage from './pages/DataImportFormPage';
import RenameToolPage from './pages/RenameToolPage';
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
import PointOfSalePage from './pages/PointOfSalePage';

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

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
      <Route path="/all-apps" element={<ProtectedRoute><AllAppsPage /></ProtectedRoute>} />
      <Route path="/" element={<ProtectedRoute><Navigate to="/dashboard" replace /></ProtectedRoute>} />
      <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />

      {/* Frappe v16 /desk Mirror Routes */}
      <Route path="/desk" element={<ProtectedRoute><WorkspacePage /></ProtectedRoute>} />
      <Route path="/desk/system/system-health-report" element={<ProtectedRoute><SystemHealthPage /></ProtectedRoute>} />
      <Route path="/desk/query-report/:reportName" element={<ProtectedRoute><QueryReportPage /></ProtectedRoute>} />
      <Route path="/desk/point-of-sale" element={<ProtectedRoute><PointOfSalePage /></ProtectedRoute>} />
      <Route path="/point-of-sale" element={<ProtectedRoute><PointOfSalePage /></ProtectedRoute>} />
      <Route path="/page/point-of-sale" element={<ProtectedRoute><PointOfSalePage /></ProtectedRoute>} />
      <Route path="/page/Point%20of%20Sale" element={<ProtectedRoute><PointOfSalePage /></ProtectedRoute>} />
      <Route path="/desk/dashboard-view" element={<ProtectedRoute><DashboardViewPage /></ProtectedRoute>} />
      <Route path="/desk/dashboard-view/:dashboardName" element={<ProtectedRoute><DashboardViewPage /></ProtectedRoute>} />
      <Route path="/desk/:slug" element={<ProtectedRoute><WorkspacePage /></ProtectedRoute>} />
      <Route path="/desk/:slug/:sub" element={<ProtectedRoute><WorkspacePage /></ProtectedRoute>} />

      {/* Module & Generic DocType Routes */}
      <Route path="/module/:moduleId" element={<ProtectedRoute><ModuleHomePage /></ProtectedRoute>} />
      <Route path="/page/permission-manager" element={<ProtectedRoute><PermissionManagerPage /></ProtectedRoute>} />
      <Route path="/doctype/User/new" element={<ProtectedRoute><UserFormPage /></ProtectedRoute>} />
      <Route path="/doctype/User/:name" element={<ProtectedRoute><UserFormPage /></ProtectedRoute>} />
      <Route path="/doctype/Data Import/new" element={<ProtectedRoute><DataImportFormPage /></ProtectedRoute>} />
      <Route path="/doctype/Data Import/:name" element={<ProtectedRoute><DataImportFormPage /></ProtectedRoute>} />
      <Route path="/doctype/:doctype" element={<ProtectedRoute><DocListPage /></ProtectedRoute>} />
      <Route path="/doctype/:doctype/:name" element={<ProtectedRoute><DocFormPage /></ProtectedRoute>} />
      <Route path="/settings/System%20Health%20Report" element={<ProtectedRoute><SystemHealthPage /></ProtectedRoute>} />
      <Route path="/settings/Rename Tool" element={<ProtectedRoute><RenameToolPage /></ProtectedRoute>} />
      <Route path="/settings/Incoming Call Settings" element={<Navigate to="/doctype/Incoming%20Call%20Settings" replace />} />
      <Route path="/settings/Incoming%20Call%20Settings" element={<Navigate to="/doctype/Incoming%20Call%20Settings" replace />} />
      <Route path="/settings/Voice Call Settings" element={<Navigate to="/doctype/Voice%20Call%20Settings" replace />} />
      <Route path="/settings/Voice%20Call%20Settings" element={<Navigate to="/doctype/Voice%20Call%20Settings" replace />} />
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
