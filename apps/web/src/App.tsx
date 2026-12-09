import { Route, Routes } from "react-router-dom";
import { PublicLayout } from "./components/public-layout";
import { AppShell } from "./components/app-shell";
import { RequireAuth, RequirePlan } from "./components/guard";
import { LandingPage } from "./pages/landing";
import { PricingPage } from "./pages/pricing";
import { FaqPage } from "./pages/faq";
import { LoginPage, RegisterPage } from "./pages/auth-pages";
import { DataDeletionPage, PrivacyPage, TermsPage } from "./pages/legal";
import { DashboardPage } from "./pages/dashboard";
import { NewBatchPage } from "./pages/new-batch";
import { BatchDetailPage } from "./pages/batch-detail";
import { AnalyticsPage } from "./pages/analytics";
import { SettingsPage } from "./pages/settings";
import { NotFoundPage } from "./pages/not-found";

export function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="/prezzi" element={<PricingPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/registrati" element={<RegisterPage />} />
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
        <Route
          index
          element={
            <RequirePlan>
              <DashboardPage />
            </RequirePlan>
          }
        />
        <Route
          path="lotti/nuovo"
          element={
            <RequirePlan>
              <NewBatchPage />
            </RequirePlan>
          }
        />
        <Route
          path="lotti/:id"
          element={
            <RequirePlan>
              <BatchDetailPage />
            </RequirePlan>
          }
        />
        <Route
          path="analisi"
          element={
            <RequirePlan>
              <AnalyticsPage />
            </RequirePlan>
          }
        />
        <Route path="impostazioni" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
