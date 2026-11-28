import type { OperatorAccount, UserRole } from '@/src/types';
import { apiClient } from './apiClient';

export const authService = {
  async validateSession(): Promise<{ authenticated: boolean; mode: 'local-rbac' | 'remote-jwt' }> {
    if (!apiClient.getConfig().baseUrl) {
      return { authenticated: true, mode: 'local-rbac' };
    }
    return apiClient.request('/api/v1/auth/session');
  },

  async switchRoleAudit(operator: OperatorAccount, role: UserRole): Promise<void> {
    if (!apiClient.getConfig().baseUrl) return;
    await apiClient.request('/api/v1/auth/role-context', {
      method: 'POST',
      body: JSON.stringify({ operatorId: operator.id, role }),
    });
  },
};
