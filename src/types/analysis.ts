export type QualityGrade = 'High' | 'Acceptable' | 'Low Quality' | 'Degraded';

export type MetadataAvailability = 'Present (EXIF/JFIF)' | 'Partial Headers' | 'Stripped / Unavailable';

export type AiAssessmentLabel =
  | 'No Synthetic Artifacts Flagged'
  | 'Elevated Recompression Signal'
  | 'Potential Manipulation Signal'
  | 'Inconclusive — Manual Inspection Advised';

export interface IntegrityCheck {
  id: string;
  name: string;
  status: 'Pass' | 'Advisory' | 'Warning';
  detail: string;
}

export interface AiAssessmentResult {
  modelName: string;
  modelVersion: string;
  assessment: AiAssessmentLabel;
  confidence: number; // 0 to 100 probabilistic confidence
  processingTimeMs: number;
  limitations: string;
  assessedAt: string;
  signals: Array<{
    indicator: string;
    score: number;
    observation: string;
  }>;
}

export interface AnalysisFinding {
  id: string;
  category: 'Hash' | 'Metadata' | 'Quality' | 'AI Advisory';
  severity: 'Info' | 'Advisory' | 'Elevated';
  summary: string;
  detail: string;
}

export interface AnalysisTimelineEvent {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: string;
  action: string;
  detail: string;
}

export interface ImageAnalysis {
  id: string;
  recordCode: string;
  fileName: string;
  imageUrl: string;
  caseId: string | null;
  referenceNotes: string;
  reviewerNotes: string;
  sha256Hash: string;
  perceptualHash: string;
  quality: QualityGrade;
  width: number;
  height: number;
  fileSizeBytes: number;
  mimeType: string;
  metadataAvailability: MetadataAvailability;
  exifSummary: Record<string, string>;
  aiAssessment: AiAssessmentResult;
  integrityChecks: IntegrityCheck[];
  findings: AnalysisFinding[];
  timeline: AnalysisTimelineEvent[];
  createdById: string;
  createdAt: string;
  updatedAt: string;
  syncState: 'synced' | 'pending' | 'failed';
}
