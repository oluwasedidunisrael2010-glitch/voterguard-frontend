export type SyncEntityType =
  | 'analysis'
  | 'reference'
  | 'match_review'
  | 'case'
  | 'threat_check'
  | 'settings';

export type SyncActionType = 'CREATE' | 'UPDATE' | 'DELETE' | 'UPLOAD' | 'REVIEW';

export type SyncOperationStatus = 'pending' | 'syncing' | 'failed' | 'conflict' | 'synced';

export interface SyncConflict {
  detectedAt: string;
  localSummary: string;
  remoteSummary: string;
  resolution?: 'keep_local' | 'accept_remote' | 'merged';
}

export interface SyncOperation {
  id: string;
  idempotencyKey: string;
  entityType: SyncEntityType;
  entityId: string;
  entityLabel: string;
  action: SyncActionType;
  payload: Record<string, unknown>;
  status: SyncOperationStatus;
  retryCount: number;
  maxRetries: number;
  lastError: string | null;
  conflict?: SyncConflict;
  createdAt: string;
  updatedAt: string;
  syncedAt: string | null;
}

export interface NetworkState {
  browserOnline: boolean;
  simulatedOffline: boolean;
  isOnline: boolean;
  lastChangedAt: string;
}

export interface ApiResponse<T> {
  data: T;
  timestamp: string;
  requestId: string;
}
