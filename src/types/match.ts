export type MatchType =
  | 'Exact SHA-256 Hash'
  | 'Perceptual Hash Proximity'
  | 'Metadata & Visual Proximity';

export type RiskLevel = 'Low' | 'Moderate' | 'Elevated' | 'High';

export type ReviewDecisionStatus =
  | 'Pending'
  | 'Confirmed Duplicate'
  | 'Not Duplicate'
  | 'Needs More Information'
  | 'Escalated';

export interface ReviewDecisionEntry {
  id: string;
  decision: ReviewDecisionStatus;
  notes: string;
  reviewerId: string;
  reviewerName: string;
  reviewerRole: string;
  isOverride: boolean;
  decidedAt: string;
}

export interface PotentialMatch {
  id: string;
  matchCode: string;
  analysisId: string;
  candidateFileName: string;
  candidateImageUrl: string;
  candidateSha256: string;
  candidatePhash: string;
  referenceRecordId: string;
  referenceId: string;
  referenceImageUrl: string;
  referenceSha256: string;
  referencePhash: string;
  similarityScore: number; // 0-100 perceptual similarity score (never identity)
  hammingDistance: number;
  matchType: MatchType;
  riskLevel: RiskLevel;
  reviewStatus: ReviewDecisionStatus;
  hashFindings: string;
  metadataFindings: string;
  aiFindings: string;
  reviewerNotes: string;
  caseId: string | null;
  decisionHistory: ReviewDecisionEntry[];
  finalApprovedById: string | null;
  createdAt: string;
  updatedAt: string;
  syncState: 'synced' | 'pending' | 'failed';
}
