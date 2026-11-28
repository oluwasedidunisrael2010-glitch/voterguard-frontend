import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/src/components/layout/AppShell';
import { AnalysisDetailsPage } from '@/src/pages/AnalysisDetailsPage';
import { AnalyzeImagePage } from '@/src/pages/AnalyzeImagePage';
import { AuditLogPage } from '@/src/pages/AuditLogPage';
import { CasesPage } from '@/src/pages/CasesPage';
import { DashboardPage } from '@/src/pages/DashboardPage';
import { PotentialMatchesPage } from '@/src/pages/PotentialMatchesPage';
import { ReferenceCollectionPage } from '@/src/pages/ReferenceCollectionPage';
import { ReportsPage } from '@/src/pages/ReportsPage';
import { ReviewQueuePage } from '@/src/pages/ReviewQueuePage';
import { SecurityCenterPage } from '@/src/pages/SecurityCenterPage';
import { SettingsPage } from '@/src/pages/SettingsPage';
import { SyncCenterPage } from '@/src/pages/SyncCenterPage';

export function AppRouter() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/analyze" element={<AnalyzeImagePage />} />
        <Route path="/analyses" element={<AnalysisDetailsPage />} />
        <Route path="/analyses/:id" element={<AnalysisDetailsPage />} />
        <Route path="/references" element={<ReferenceCollectionPage />} />
        <Route path="/matches" element={<PotentialMatchesPage />} />
        <Route path="/review-queue" element={<ReviewQueuePage />} />
        <Route path="/cases" element={<CasesPage />} />
        <Route path="/audit-log" element={<AuditLogPage />} />
        <Route path="/sync-center" element={<SyncCenterPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/security-center" element={<SecurityCenterPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
