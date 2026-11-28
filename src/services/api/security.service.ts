import type { SecurityEvent, ThreatChecklistItem } from '@/src/types';
import { apiClient } from './apiClient';

export const securityApiService = {
  async fetchSecurityEvents(): Promise<SecurityEvent[]> {
    return apiClient.request('/api/v1/security/events');
  },

  async updateChecklistItem(item: ThreatChecklistItem): Promise<ThreatChecklistItem> {
    return apiClient.request(`/api/v1/security/checklist/${encodeURIComponent(item.id)}`, {
      method: 'PATCH',
      body: JSON.stringify(item),
      offlineQueueFallback: {
        entityType: 'threat_check',
        entityId: item.id,
        entityLabel: item.controlName,
        action: 'UPDATE',
        payload: { status: item.status, notes: item.notes },
      },
    });
  },
};
