import * as React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { AppShell } from '@/components/layout/AppShell';
import { AuthProvider } from '@/features/auth/AuthContext';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';
import { DashboardSignaturePage } from '@/features/pages/DashboardSignaturePage';
import { GoalsPage } from '@/features/goals/GoalsPage';
import { TasksPage } from '@/features/tasks/TasksPage';
import { CalendarPage } from '@/features/calendar/CalendarPage';
import { HabitsPage } from '@/features/habits/HabitsPage';
import { LearningPage } from '@/features/learning/LearningPage';
import { SettingsPage } from '@/features/pages/SettingsPage';

const AnalyticsPage = React.lazy(() =>
  import('@/features/analytics/AnalyticsPage').then((m) => ({
    default: m.AnalyticsPage,
  }))
);

const AiCoachPage = React.lazy(() =>
  import('@/features/ai-coach/AiCoachPage').then((m) => ({
    default: m.AiCoachPage,
  }))
);

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Protected Workspace Routes */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route path="/dashboard" element={<DashboardSignaturePage />} />
                <Route path="/dashboard-signature" element={<Navigate to="/dashboard" replace />} />
                <Route path="/goals" element={<GoalsPage />} />
                <Route path="/tasks" element={<TasksPage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/habits" element={<HabitsPage />} />
                <Route path="/learning" element={<LearningPage />} />
                <Route
                  path="/analytics"
                  element={
                    <React.Suspense
                      fallback={
                        <div className="p-6 text-xs text-muted-foreground">
                          Loading Growth Analytics...
                        </div>
                      }
                    >
                      <AnalyticsPage />
                    </React.Suspense>
                  }
                />
                <Route
                  path="/ai-coach"
                  element={
                    <React.Suspense
                      fallback={
                        <div className="p-6 text-xs text-muted-foreground">
                          Loading AI Personal Coach...
                        </div>
                      }
                    >
                      <AiCoachPage />
                    </React.Suspense>
                  }
                />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Route>

            {/* Default redirects */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>

        <Toaster
          theme="light"
          position="bottom-right"
          toastOptions={{
            className: 'bg-card border border-border text-foreground shadow-lg',
          }}
        />
      </AuthProvider>
    </ErrorBoundary>
  );
}
