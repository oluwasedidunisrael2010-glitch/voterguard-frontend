import type {
  ImageAnalysis,
  InvestigationCase,
  PotentialMatch,
  ReferenceRecord,
  SyncActionType,
  SyncEntityType,
  SyncOperation,
  ThreatChecklistItem,
} from '@/src/types';
import { generateId } from '@/src/utils/id';
import { MockApiError, mockApiClient } from './mockApi.client';
import { storageService } from './storage.service';

export interface SyncQueueSnapshot {
  operations: SyncOperation[];
  isSyncing: boolean;
  lastSyncedAt: string | null;
}

type SyncListener = (snapshot: SyncQueueSnapshot) => void;

class SyncQueueService {
  private listeners = new Set<SyncListener>();
  private isSyncing = false;

  subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): SyncQueueSnapshot {
    return {
      operations: storageService.getSyncQueue(),
      isSyncing: this.isSyncing,
      lastSyncedAt: storageService.getLastSyncedAt(),
    };
  }

  private emit(): void {
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  enqueue(params: {
    entityType: SyncEntityType;
    entityId: string;
    entityLabel: string;
    action: SyncActionType;
    payload: Record<string, unknown>;
  }): SyncOperation {
    const queue = storageService.getSyncQueue();
    const now = new Date().toISOString();

    const operation: SyncOperation = {
      id: generateId('op'),
      idempotencyKey: generateId('idem'),
      entityType: params.entityType,
      entityId: params.entityId,
      entityLabel: params.entityLabel,
      action: params.action,
      payload: params.payload,
      status: 'pending',
      retryCount: 0,
      maxRetries: 3,
      lastError: null,
      createdAt: now,
      updatedAt: now,
      syncedAt: null,
    };

    const nextQueue = [operation, ...queue].slice(0, 150);
    storageService.saveSyncQueue(nextQueue);
    this.emit();
    return operation;
  }

  private updateEntitySyncState(
    entityType: SyncEntityType,
    entityId: string,
    syncState: 'synced' | 'pending' | 'failed',
  ): void {
    if (entityType === 'analysis') {
      const items = storageService.getAnalyses();
      storageService.saveAnalyses(
        items.map((a) => (a.id === entityId ? { ...a, syncState } : a)),
      );
    } else if (entityType === 'reference') {
      const items = storageService.getReferences();
      storageService.saveReferences(
        items.map((r) => (r.id === entityId ? { ...r, syncState } : r)),
      );
    } else if (entityType === 'match_review') {
      const items = storageService.getMatches();
      storageService.saveMatches(
        items.map((m) => (m.id === entityId ? { ...m, syncState } : m)),
      );
    } else if (entityType === 'case') {
      const items = storageService.getCases();
      storageService.saveCases(
        items.map((c) => (c.id === entityId ? { ...c, syncState } : c)),
      );
    }
  }

  private async executeOperation(op: SyncOperation): Promise<void> {
    if (op.entityType === 'analysis') {
      const target = storageService.getAnalyses().find((a) => a.id === op.entityId);
      if (target) await mockApiClient.syncAnalysis(target);
      return;
    }
    if (op.entityType === 'reference') {
      if (op.action === 'DELETE') {
        await mockApiClient.deleteReference(op.entityId);
      } else {
        const target = storageService.getReferences().find((r) => r.id === op.entityId);
        if (target) await mockApiClient.syncReference(target);
      }
      return;
    }
    if (op.entityType === 'match_review') {
      const target = storageService.getMatches().find((m) => m.id === op.entityId);
      if (target) await mockApiClient.syncMatchReview(target);
      return;
    }
    if (op.entityType === 'case') {
      const target = storageService.getCases().find((c) => c.id === op.entityId);
      if (target) await mockApiClient.syncCase(target);
      return;
    }
    if (op.entityType === 'threat_check') {
      const target = storageService.getThreatChecklist().find((t) => t.id === op.entityId);
      if (target) await mockApiClient.syncThreatChecklist(target as ThreatChecklistItem);
    }
  }

  async flushQueue(options?: { includeFailed?: boolean }): Promise<{ synced: number; failed: number }> {
    if (this.isSyncing) return { synced: 0, failed: 0 };

    const prefs = storageService.getPreferences();
    if (!navigator.onLine || prefs.simulateOffline || prefs.syncPaused) {
      return { synced: 0, failed: 0 };
    }

    const queue = storageService.getSyncQueue();
    const candidates = [...queue]
      .reverse()
      .filter((op) =>
        options?.includeFailed
          ? op.status === 'pending' || op.status === 'failed'
          : op.status === 'pending',
      );

    if (candidates.length === 0) {
      return { synced: 0, failed: 0 };
    }

    this.isSyncing = true;
    this.emit();

    let syncedCount = 0;
    let failedCount = 0;

    for (const candidate of candidates) {
      if (storageService.getPreferences().syncPaused) break;

      const current = storageService.getSyncQueue();
      storageService.saveSyncQueue(
        current.map((op) =>
          op.id === candidate.id
            ? { ...op, status: 'syncing', updatedAt: new Date().toISOString() }
            : op,
        ),
      );
      this.emit();

      try {
        await this.executeOperation(candidate);
        const now = new Date().toISOString();
        const afterSuccess = storageService.getSyncQueue();
        storageService.saveSyncQueue(
          afterSuccess.map((op) =>
            op.id === candidate.id
              ? { ...op, status: 'synced', lastError: null, syncedAt: now, updatedAt: now }
              : op,
          ),
        );
        this.updateEntitySyncState(candidate.entityType, candidate.entityId, 'synced');
        storageService.saveLastSyncedAt(now);
        syncedCount += 1;
      } catch (err) {
        const message =
          err instanceof MockApiError || err instanceof Error
            ? err.message
            : 'Sync request failed';
        const now = new Date().toISOString();
        const isOfflineError = err instanceof MockApiError && err.statusCode === 0;
        const afterFail = storageService.getSyncQueue();
        storageService.saveSyncQueue(
          afterFail.map((op) =>
            op.id === candidate.id
              ? {
                  ...op,
                  status: isOfflineError ? 'pending' : 'failed',
                  retryCount: isOfflineError ? op.retryCount : op.retryCount + 1,
                  lastError: message,
                  updatedAt: now,
                }
              : op,
          ),
        );
        this.updateEntitySyncState(
          candidate.entityType,
          candidate.entityId,
          isOfflineError ? 'pending' : 'failed',
        );
        if (!isOfflineError) failedCount += 1;
      }
      this.emit();
    }

    this.isSyncing = false;
    this.emit();
    return { synced: syncedCount, failed: failedCount };
  }

  async retryOperation(operationId: string): Promise<boolean> {
    const queue = storageService.getSyncQueue();
    const target = queue.find((op) => op.id === operationId);
    if (!target) return false;

    storageService.saveSyncQueue(
      queue.map((op) =>
        op.id === operationId
          ? { ...op, status: 'syncing', updatedAt: new Date().toISOString() }
          : op,
      ),
    );
    this.emit();

    try {
      await this.executeOperation(target);
      const now = new Date().toISOString();
      const current = storageService.getSyncQueue();
      storageService.saveSyncQueue(
        current.map((op) =>
          op.id === operationId
            ? { ...op, status: 'synced', lastError: null, syncedAt: now, updatedAt: now }
            : op,
        ),
      );
      this.updateEntitySyncState(target.entityType, target.entityId, 'synced');
      storageService.saveLastSyncedAt(now);
      this.emit();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Retry failed';
      const current = storageService.getSyncQueue();
      storageService.saveSyncQueue(
        current.map((op) =>
          op.id === operationId
            ? {
                ...op,
                status: 'failed',
                retryCount: op.retryCount + 1,
                lastError: message,
                updatedAt: new Date().toISOString(),
              }
            : op,
        ),
      );
      this.updateEntitySyncState(target.entityType, target.entityId, 'failed');
      this.emit();
      return false;
    }
  }

  simulateConflictForTesting(operationId: string): void {
    const queue = storageService.getSyncQueue();
    const now = new Date().toISOString();
    storageService.saveSyncQueue(
      queue.map((op) =>
        op.id === operationId
          ? {
              ...op,
              status: 'conflict',
              lastError: '409 Conflict: remote record modified since local snapshot.',
              conflict: {
                detectedAt: now,
                localSummary: `Local ${op.action} (${op.entityLabel})`,
                remoteSummary: 'Remote server has newer timestamp from concurrent reviewer session.',
              },
              updatedAt: now,
            }
          : op,
      ),
    );
    this.emit();
  }

  resolveConflict(
    operationId: string,
    resolution: 'keep_local' | 'accept_remote' | 'merged',
  ): void {
    const queue = storageService.getSyncQueue();
    const now = new Date().toISOString();
    storageService.saveSyncQueue(
      queue.map((op) => {
        if (op.id !== operationId) return op;
        return {
          ...op,
          status: resolution === 'accept_remote' ? 'synced' : 'pending',
          lastError: null,
          syncedAt: resolution === 'accept_remote' ? now : null,
          conflict: op.conflict ? { ...op.conflict, resolution } : undefined,
          updatedAt: now,
        };
      }),
    );
    this.emit();
  }

  discardOperation(operationId: string): void {
    const queue = storageService.getSyncQueue();
    const target = queue.find((op) => op.id === operationId);
    storageService.saveSyncQueue(queue.filter((op) => op.id !== operationId));
    if (target) {
      this.updateEntitySyncState(target.entityType, target.entityId, 'synced');
    }
    this.emit();
  }

  clearSynced(): void {
    const queue = storageService.getSyncQueue();
    storageService.saveSyncQueue(queue.filter((op) => op.status !== 'synced'));
    this.emit();
  }

  notifyExternalUpdate(): void {
    this.emit();
  }
}

export const syncQueueService = new SyncQueueService();

export type { ImageAnalysis, InvestigationCase, PotentialMatch, ReferenceRecord };
