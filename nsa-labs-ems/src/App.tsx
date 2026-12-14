import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Shell } from "./components/Shell";
import { SessionProvider } from "./lib/session";
import { AlertsPage } from "./pages/Alerts";
import { AuditPage } from "./pages/Audit";
import { CalibrationPage } from "./pages/Calibration";
import { ContractsPage } from "./pages/Contracts";
import { DashboardPage } from "./pages/Dashboard";
import { EquipmentDetail, EquipmentList, EquipmentNew } from "./pages/Equipment";
import { FailureDetail, FailureList, FailureNew } from "./pages/Failures";
import { FinancePage } from "./pages/Finance";
import { InventoryPage } from "./pages/Inventory";
import { KpiPage } from "./pages/Kpis";
import { LoginPage } from "./pages/Login";
import { ManualDetail, ManualList } from "./pages/Manuals";
import { ChecklistPage, PpmPage } from "./pages/Ppm";
import { FailurePrint, GaharPrint, KpiPrint, LabelPrint } from "./pages/Prints";
import { ScanPage } from "./pages/Scan";
import { SettingsPage } from "./pages/Settings";
import { TrainingPage } from "./pages/Training";

export function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route path="/d/:id" element={<ScanPage />} />
          <Route path="/print/failure/:id" element={<FailurePrint />} />
          <Route path="/print/kpis" element={<KpiPrint />} />
          <Route path="/print/gahar/:id" element={<GaharPrint />} />
          <Route path="/print/labels" element={<LabelPrint />} />
          <Route element={<Shell />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/equipment" element={<EquipmentList />} />
            <Route path="/equipment/new" element={<EquipmentNew />} />
            <Route path="/equipment/:id" element={<EquipmentDetail />} />
            <Route path="/failures" element={<FailureList />} />
            <Route path="/failures/new" element={<FailureNew />} />
            <Route path="/failures/:id" element={<FailureDetail />} />
            <Route path="/ppm" element={<PpmPage />} />
            <Route path="/ppm/:id" element={<ChecklistPage />} />
            <Route path="/calibration" element={<CalibrationPage />} />
            <Route path="/manuals" element={<ManualList />} />
            <Route path="/manuals/:id" element={<ManualDetail />} />
            <Route path="/kpis" element={<KpiPage />} />
            <Route path="/training" element={<TrainingPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/contracts" element={<ContractsPage />} />
            <Route path="/finance" element={<FinancePage />} />
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="/audit" element={<AuditPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </SessionProvider>
  );
}
