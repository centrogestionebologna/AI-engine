import { Route, Routes } from "react-router-dom";
import { PublicLayout } from "./components/public-layout";
import { AppShell } from "./components/app-shell";
import { RequireAdmin, RequireAuth } from "./components/guard";
import { LandingPage } from "./pages/landing";
import { FaqPage } from "./pages/faq";
import { LoginPage, RegisterPage } from "./pages/auth-pages";
import { DataDeletionPage, PrivacyPage, TermsPage } from "./pages/legal";
import { DashboardPage } from "./pages/dashboard";
import { NewBatchPage } from "./pages/new-batch";
import { BatchDetailPage } from "./pages/batch-detail";
import { AnalyticsPage } from "./pages/analytics";
import { SettingsPage } from "./pages/settings";
import { SetupPage } from "./pages/setup";
import { StudioPage } from "./pages/studio";
import { AdminLayout } from "./pages/admin/admin-layout";
import { AdminOverviewPage } from "./pages/admin/overview";
import { AdminEnginePage } from "./pages/admin/engine";
import { AdminPlaybookPage } from "./pages/admin/playbook";
import { NotFoundPage } from "./pages/not-found";

export function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/registrati" element={<RegisterPage />} />
        <Route path="/setup" element={<SetupPage />} />
        <Route path="/legal/termini" element={<TermsPage />} />
        <Route path="/legal/privacy" element={<PrivacyPage />} />
        <Route path="/legal/data-deletion" element={<DataDeletionPage />} />
      </Route>

      <Route
        path="/app"
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="lotti/nuovo" element={<NewBatchPage />} />
        <Route path="lotti/:id" element={<BatchDetailPage />} />
        <Route path="analisi" element={<AnalyticsPage />} />
        <Route path="studio" element={<StudioPage />} />
        <Route path="impostazioni" element={<SettingsPage />} />
      </Route>

      <Route
        path="/admin"
        element={
          <RequireAuth>
            <RequireAdmin>
              <AdminLayout />
            </RequireAdmin>
          </RequireAuth>
        }
      >
        <Route index element={<AdminOverviewPage />} />
        <Route path="motore" element={<AdminEnginePage />} />
        <Route path="playbook" element={<AdminPlaybookPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
