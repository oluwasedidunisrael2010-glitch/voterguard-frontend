import type { InvestigationCase } from '@/src/types';
import { apiClient } from './apiClient';

export const caseApiService = {
  async saveCase(item: InvestigationCase): Promise<InvestigationCase> {
    return apiClient.request(`/api/v1/cases/${encodeURIComponent(item.id)}`, {
      method: 'PUT',
      body: JSON.stringify(item),
      offlineQueueFallback: {
        entityType: 'case',
        entityId: item.id,
        entityLabel: `${item.caseNumber} · ${item.title}`,
        action: 'UPDATE',
        payload: { status: item.status, priority: item.priority },
      },
    });
  },
};
