import { Route, Routes } from "react-router-dom";
import { AppShell } from "./components/app-shell";
import { AuthGate } from "./components/auth-gate";
import { PipelineMapPage } from "./pages/pipeline";
import { WorkflowMapPage } from "./pages/workflow-map";
import { DashboardPage } from "./pages/dashboard";
import { NewBatchPage } from "./pages/new-batch";
import { BatchDetailPage } from "./pages/batch-detail";
import { AnalyticsPage } from "./pages/analytics";
import { SettingsPage } from "./pages/settings";
import { ProfilePage } from "./pages/profile";
import { SetupPage } from "./pages/setup";
import { StudioPage } from "./pages/studio";
import { AdminLayout } from "./pages/admin/admin-layout";
import { AdminOverviewPage } from "./pages/admin/overview";
import { AdminEnginePage } from "./pages/admin/engine";
import { AdminPlaybookPage } from "./pages/admin/playbook";
import { NotFoundPage } from "./pages/not-found";

export function App() {
  return (
    <AuthGate>
      <Routes>
      <Route path="/" element={<AppShell />}>
        <Route index element={<WorkflowMapPage />} />
        <Route path="app/mappa-dettaglio" element={<PipelineMapPage />} />
        <Route path="app" element={<DashboardPage />} />
        <Route path="app/lotti/nuovo" element={<NewBatchPage />} />
        <Route path="app/lotti/:id" element={<BatchDetailPage />} />
        <Route path="app/analisi" element={<AnalyticsPage />} />
        <Route path="app/studio" element={<StudioPage />} />
        <Route path="app/impostazioni" element={<SettingsPage />} />
        <Route path="app/profilo" element={<ProfilePage />} />
        <Route path="app/configurazione" element={<SetupPage />} />

        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminOverviewPage />} />
          <Route path="motore" element={<AdminEnginePage />} />
          <Route path="playbook" element={<AdminPlaybookPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </AuthGate>
  );
}
