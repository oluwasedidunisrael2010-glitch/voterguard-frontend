import type { UserRole } from './rbac';

export interface VoterGuardPreferences {
  theme: 'light' | 'dark';
  denseDataMode: boolean;
  simulateOffline: boolean;
  simulateApiErrors: boolean;
  syncPaused: boolean;
  autoSyncOnReconnect: boolean;
  apiLatencyMs: number;
  backendUrl: string;
  aiServiceUrl: string;
  activeOperatorId: string;
  activeRole: UserRole;
  lastBackupAt: string | null;
  retentionDays: number;
}
