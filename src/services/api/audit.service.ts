import type { AuditLogEntry } from '@/src/types';
import { apiClient } from './apiClient';

export const auditApiService = {
  async appendEntry(entry: AuditLogEntry): Promise<AuditLogEntry> {
    return apiClient.request('/api/v1/audit/events', {
      method: 'POST',
      body: JSON.stringify(entry),
    });
  },
};
