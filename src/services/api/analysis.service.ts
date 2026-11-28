import type { ImageAnalysis } from '@/src/types';
import { apiClient } from './apiClient';

export const analysisApiService = {
  async uploadAndAnalyze(analysis: ImageAnalysis): Promise<ImageAnalysis> {
    return apiClient.request<ImageAnalysis>('/api/v1/analyses', {
      method: 'POST',
      body: JSON.stringify(analysis),
      offlineQueueFallback: {
        entityType: 'analysis',
        entityId: analysis.id,
        entityLabel: `${analysis.recordCode} · ${analysis.fileName}`,
        action: 'UPLOAD',
        payload: { recordCode: analysis.recordCode, sha256Hash: analysis.sha256Hash },
      },
    });
  },
};
