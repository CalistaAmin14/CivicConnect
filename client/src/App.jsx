import { lazy } from 'react';
import { Routes, Route } from 'react-router';
import Layout from './components/Layout.jsx';
import { ProtectedRoute, GuestOnlyRoute } from './components/RouteGuards.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

// Pages with maps are loaded only when visited, so the map library (~150 KB) doesn't slow
// down the landing page.
const ReportPage = lazy(() => import('./pages/ReportPage.jsx'));
const IssueDetailPage = lazy(() => import('./pages/IssueDetailPage.jsx'));
const MapPage = lazy(() => import('./pages/MapPage.jsx'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage.jsx'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage.jsx'));
// The admin dashboard (charts, clustered map) is only downloaded by admins.
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout.jsx'));
const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage.jsx'));
const ReviewQueuePage = lazy(() => import('./pages/admin/ReviewQueuePage.jsx'));
const DepartmentsPage = lazy(() => import('./pages/admin/DepartmentsPage.jsx'));

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="map" element={<MapPage />} />
        <Route path="issues/:id" element={<IssueDetailPage />} />
        {/* Open to anyone: the emailed link works even if someone else is logged in here */}
        <Route path="reset-password" element={<ResetPasswordPage />} />

        {/* Logged-in users are sent to their dashboard instead */}
        <Route element={<GuestOnlyRoute />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        {/* Any logged-in user */}
        <Route element={<ProtectedRoute />}>
          <Route path="dashboard" element={<DashboardPage />} />
        </Route>

        {/* Citizens only */}
        <Route element={<ProtectedRoute roles={['citizen']} />}>
          <Route path="report" element={<ReportPage />} />
        </Route>

        {/* Admins only */}
        <Route path="admin" element={<ProtectedRoute roles={['admin']} />}>
          <Route element={<AdminLayout />}>
            <Route index element={<AdminOverviewPage />} />
            <Route path="review" element={<ReviewQueuePage />} />
            <Route path="departments" element={<DepartmentsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
