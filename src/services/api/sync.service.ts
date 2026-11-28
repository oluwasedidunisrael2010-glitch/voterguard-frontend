import type { SyncOperation } from '@/src/types';
import { apiClient } from './apiClient';

export const syncApiService = {
  async pushBatch(operations: SyncOperation[]): Promise<{ acceptedIds: string[] }> {
    return apiClient.request('/api/v1/sync/batch', {
      method: 'POST',
      body: JSON.stringify({ operations }),
    });
  },
};
