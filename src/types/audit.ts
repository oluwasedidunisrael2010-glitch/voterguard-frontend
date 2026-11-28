export type AuditCategory =
  | 'Upload'
  | 'Analysis'
  | 'Review'
  | 'Investigation'
  | 'Security Event'
  | 'Sync Event'
  | 'Configuration Change'
  | 'Export';

export type AuditStatus = 'Success' | 'Advisory' | 'Warning' | 'Failed';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  category: AuditCategory;
  action: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  caseId: string | null;
  targetRef: string;
  status: AuditStatus;
  detail: string;
}

export type SecurityEventSeverity = 'Info' | 'Warning' | 'Critical';

export type SecurityEventType =
  | 'Failed Login Attempt'
  | 'Export Event'
  | 'Sync Failure'
  | 'Database Warning'
  | 'Storage Warning'
  | 'API Error'
  | 'Upload Validation Block';

export interface SecurityEvent {
  id: string;
  timestamp: string;
  type: SecurityEventType;
  severity: SecurityEventSeverity;
  actorName: string;
  source: string;
  message: string;
  acknowledged: boolean;
}

export type ThreatCheckStatus = 'Verified' | 'Review Required' | 'Attention Needed';

export interface ThreatChecklistItem {
  id: string;
  controlName: string;
  category: 'Input & File Safety' | 'Data Integrity' | 'Access & Session' | 'Sync & Resilience';
  status: ThreatCheckStatus;
  description: string;
  lastReviewedBy: string;
  lastReviewedAt: string;
  notes: string;
}
