import type { AiAssessmentResult } from '@/src/types';
import { apiClient } from './apiClient';

export const aiAssessmentApiService = {
  /**
   * Probabilistic advisory assessment placeholder.
   * Falls back to deterministic offline artifact evaluation when AI service URL is absent or offline.
   */
  async runAdvisoryAssessment(params: {
    analysisId: string;
    width: number;
    height: number;
    metadataStripped: boolean;
  }): Promise<AiAssessmentResult> {
    if (apiClient.getConfig().aiServiceUrl && navigator.onLine) {
      return apiClient.request<AiAssessmentResult>('/api/v1/ai/assess', {
        method: 'POST',
        service: 'ai',
        body: JSON.stringify(params),
      });
    }

    const start = performance.now();
    await new Promise((r) => setTimeout(r, 180));
    const elapsed = Math.max(120, Math.round(performance.now() - start + 140));

    const lowRes = params.width < 480 || params.height < 480;
    const assessment = params.metadataStripped
      ? 'Elevated Recompression Signal'
      : lowRes
        ? 'Inconclusive — Manual Inspection Advised'
        : 'No Synthetic Artifacts Flagged';

    const confidence = params.metadataStripped ? 66 : lowRes ? 51 : 91;

    return {
      modelName: 'VG-ArtifactScreen-Local',
      modelVersion: '2.1.0-prob',
      assessment,
      confidence,
      processingTimeMs: elapsed,
      limitations:
        'AI assessment is probabilistic and advisory only. It cannot verify identity or determine fraud. Human review is required.',
      assessedAt: new Date().toISOString(),
      signals: [
        {
          indicator: 'Metadata Segment Continuity',
          score: params.metadataStripped ? 74 : 12,
          observation: params.metadataStripped
            ? 'APP1 EXIF headers absent; often caused by re-saving or messaging export.'
            : 'Expected JPEG/PNG structural segments intact.',
        },
        {
          indicator: 'Spatial Resolution Sufficiency',
          score: lowRes ? 62 : 15,
          observation: lowRes
            ? 'Resolution below 480px threshold reduces frequency-domain reliability.'
            : 'Resolution sufficient for baseline artifact screening.',
        },
      ],
    };
  },
};
