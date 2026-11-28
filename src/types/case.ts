export type CaseStatus =
  | 'Open'
  | 'Pending Review'
  | 'Escalated'
  | 'Resolved'
  | 'Closed';

export type CasePriority = 'Routine' | 'Elevated' | 'High' | 'Urgent';

export interface CaseEvidenceItem {
  id: string;
  title: string;
  evidenceType: 'Image Analysis' | 'Match Pair' | 'Metadata Extract' | 'Reviewer Memo';
  referenceCode: string;
  addedByName: string;
  addedAt: string;
  summary: string;
}

export interface CaseNote {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  body: string;
  createdAt: string;
}

export interface CaseTimelineEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: string;
  event: string;
  detail: string;
}

export interface InvestigationCase {
  id: string;
  caseNumber: string;
  title: string;
  summary: string;
  jurisdiction: string;
  status: CaseStatus;
  priority: CasePriority;
  leadInvestigatorId: string;
  associatedAnalysisIds: string[];
  associatedMatchIds: string[];
  evidence: CaseEvidenceItem[];
  notes: CaseNote[];
  timeline: CaseTimelineEntry[];
  createdAt: string;
  updatedAt: string;
  syncState: 'synced' | 'pending' | 'failed';
}
