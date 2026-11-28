import { useCallback, useEffect, useMemo, useState } from 'react';
import { syncQueueService, type SyncQueueSnapshot } from '@/src/services/syncQueue.service';

export function useSyncQueue() {
  const [snapshot, setSnapshot] = useState<SyncQueueSnapshot>(() =>
    syncQueueService.getSnapshot(),
  );

  useEffect(() => {
    return syncQueueService.subscribe(setSnapshot);
  }, []);

  const counts = useMemo(() => {
    let pending = 0;
    let pendingUploads = 0;
    let pendingReviews = 0;
    let syncing = 0;
    let failed = 0;
    let conflict = 0;
    let synced = 0;

    for (const op of snapshot.operations) {
      if (op.status === 'pending') {
        pending += 1;
        if (op.action === 'UPLOAD' || op.entityType === 'analysis' || op.entityType === 'reference') {
          pendingUploads += 1;
        }
        if (op.action === 'REVIEW' || op.entityType === 'match_review') {
          pendingReviews += 1;
        }
      } else if (op.status === 'syncing') syncing += 1;
      else if (op.status === 'failed') failed += 1;
      else if (op.status === 'conflict') conflict += 1;
      else if (op.status === 'synced') synced += 1;
    }

    return {
      total: snapshot.operations.length,
      pending,
      pendingUploads,
      pendingReviews,
      syncing,
      failed,
      conflict,
      synced,
      actionable: pending + failed + conflict,
    };
  }, [snapshot.operations]);

  const flushQueue = useCallback(
    (options?: { includeFailed?: boolean }) => syncQueueService.flushQueue(options),
    [],
  );
  const retryOperation = useCallback((id: string) => syncQueueService.retryOperation(id), []);
  const discardOperation = useCallback((id: string) => syncQueueService.discardOperation(id), []);
  const resolveConflict = useCallback(
    (id: string, resolution: 'keep_local' | 'accept_remote' | 'merged') =>
      syncQueueService.resolveConflict(id, resolution),
    [],
  );
  const simulateConflict = useCallback(
    (id: string) => syncQueueService.simulateConflictForTesting(id),
    [],
  );
  const clearSynced = useCallback(() => syncQueueService.clearSynced(), []);

  return {
    operations: snapshot.operations,
    isSyncing: snapshot.isSyncing,
    lastSyncedAt: snapshot.lastSyncedAt,
    counts,
    flushQueue,
    retryOperation,
    discardOperation,
    resolveConflict,
    simulateConflict,
    clearSynced,
  };
}
