import type { PotentialMatch, ReferenceRecord } from '@/src/types';
import { apiClient } from './apiClient';

export const screeningApiService = {
  async screenAgainstCollection(
    analysisId: string,
    perceptualHash: string,
  ): Promise<{ matches: PotentialMatch[] }> {
    return apiClient.request('/api/v1/screening/compare', {
      method: 'POST',
      body: JSON.stringify({ analysisId, perceptualHash }),
    });
  },

  async upsertReference(record: ReferenceRecord): Promise<ReferenceRecord> {
    return apiClient.request('/api/v1/references', {
      method: 'POST',
      body: JSON.stringify(record),
      offlineQueueFallback: {
        entityType: 'reference',
        entityId: record.id,
        entityLabel: `${record.referenceId} · ${record.label}`,
        action: 'CREATE',
        payload: { referenceId: record.referenceId, sha256Hash: record.sha256Hash },
      },
    });
  },
};
