import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { AdminLayout } from './components/layout/AdminLayout';
import { AuthLayout } from './components/layout/AuthLayout';
import { RequireRole, SignedOutOnly } from './components/layout/guards';
import { UserLayout } from './components/layout/UserLayout';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { LoginPage } from './pages/auth/LoginPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { SignupPage } from './pages/auth/SignupPage';
import { ChecklistPage } from './pages/ChecklistPage';
import { NotFoundPage } from './pages/NotFoundPage';

// Loaded on demand, so the login page and checklist open without the chart library.
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const JournalPage = lazy(() => import('./pages/JournalPage'));
const TradeFormPage = lazy(() => import('./pages/TradeFormPage'));
const TradeDetailPage = lazy(() => import('./pages/TradeDetailPage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const ScorePage = lazy(() => import('./pages/ScorePage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminScoresPage = lazy(() => import('./pages/admin/AdminScoresPage'));
const AdminUserScorePage = lazy(() => import('./pages/admin/AdminUserScorePage'));
const AdminActivityPage = lazy(() => import('./pages/admin/AdminActivityPage'));

export function App() {
  return (
    <Routes>
      <Route element={<SignedOutOnly />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>
      </Route>

      {/* A reset link signs the person in, so this page must stay open to signed-in people. */}
      <Route element={<AuthLayout />}>
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      <Route element={<RequireRole role="user" />}>
        <Route element={<UserLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/checklist" element={<ChecklistPage />} />
          <Route path="/journal" element={<JournalPage />} />
          <Route path="/trades/new" element={<TradeFormPage />} />
          <Route path="/trades/:id" element={<TradeDetailPage />} />
          <Route path="/trades/:id/edit" element={<TradeFormPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/score" element={<ScorePage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route element={<RequireRole role="admin" />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminOverviewPage />} />
          <Route path="/admin/users" element={<AdminUsersPage />} />
          <Route path="/admin/scores" element={<AdminScoresPage />} />
          <Route path="/admin/scores/:id" element={<AdminUserScorePage />} />
          <Route path="/admin/activity" element={<AdminActivityPage />} />
          <Route path="/admin/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
