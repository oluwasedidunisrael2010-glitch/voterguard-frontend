import type { PotentialMatch, ReviewDecisionStatus } from '@/src/types';
import { apiClient } from './apiClient';

export const reviewApiService = {
  async submitDecision(
    match: PotentialMatch,
    decision: ReviewDecisionStatus,
    notes: string,
  ): Promise<PotentialMatch> {
    return apiClient.request(`/api/v1/reviews/${encodeURIComponent(match.id)}`, {
      method: 'POST',
      body: JSON.stringify({ decision, notes }),
      offlineQueueFallback: {
        entityType: 'match_review',
        entityId: match.id,
        entityLabel: `${match.matchCode} · ${decision}`,
        action: 'REVIEW',
        payload: { reviewStatus: decision, notes },
      },
    });
  },
};
