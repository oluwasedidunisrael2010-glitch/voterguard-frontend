import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import {
  hasPermission,
  type AuditCategory,
  type AuditLogEntry,
  type AuditStatus,
  type CaseEvidenceItem,
  type CasePriority,
  type CaseStatus,
  type ImageAnalysis,
  type InvestigationCase,
  type NetworkState,
  type OperatorAccount,
  type Permission,
  type PotentialMatch,
  type ReferenceRecord,
  type ReferenceStatus,
  type ReviewDecisionStatus,
  type RiskLevel,
  type SecurityEvent,
  type ThreatChecklistItem,
  type ThreatCheckStatus,
  type UserRole,
  type VoterGuardPreferences,
} from '@/src/types';
import { aiAssessmentApiService, apiClient } from '@/src/services/api';
import { createSeedBundle } from '@/src/services/mockData';
import { storageService, type VoterGuardBundle } from '@/src/services/storage.service';
import { syncQueueService } from '@/src/services/syncQueue.service';
import { similarityFromPhash } from '@/src/utils/imageForensics';
import { generateId, generateSequentialCode } from '@/src/utils/id';
import { useNetworkStatus } from './useNetworkStatus';

interface WorkspaceContextValue {
  analyses: ImageAnalysis[];
  references: ReferenceRecord[];
  matches: PotentialMatch[];
  cases: InvestigationCase[];
  auditLogs: AuditLogEntry[];
  securityEvents: SecurityEvent[];
  threatChecklist: ThreatChecklistItem[];
  operators: OperatorAccount[];
  preferences: VoterGuardPreferences;
  network: NetworkState;
  isLoading: boolean;
  currentOperator: OperatorAccount;
  currentRole: UserRole;
  can: (permission: Permission) => boolean;
  switchOperator: (operatorId: string, overrideRole?: UserRole) => void;
  updateOperatorRole: (operatorId: string, role: UserRole) => void;
  saveAnalysis: (analysis: ImageAnalysis) => ImageAnalysis;
  updateAnalysisNotes: (analysisId: string, reviewerNotes: string) => void;
  screenAnalysisAgainstCollection: (analysis: ImageAnalysis) => PotentialMatch[];
  rerunAiAssessment: (analysisId: string) => Promise<void>;
  addReferenceRecord: (record: Omit<ReferenceRecord, 'id' | 'dateAdded' | 'updatedAt' | 'syncState' | 'addedById'>) => ReferenceRecord;
  bulkImportReferences: (records: Array<Omit<ReferenceRecord, 'id' | 'dateAdded' | 'updatedAt' | 'syncState' | 'addedById'>>) => number;
  updateReferenceStatus: (refId: string, status: ReferenceStatus) => void;
  deleteReferenceRecord: (refId: string) => void;
  submitMatchDecision: (
    matchId: string,
    decision: ReviewDecisionStatus,
    notes: string,
    isOverride?: boolean,
  ) => boolean;
  createInvestigationCase: (input: {
    title: string;
    summary: string;
    jurisdiction: string;
    priority: CasePriority;
    associatedAnalysisIds?: string[];
    associatedMatchIds?: string[];
  }) => InvestigationCase;
  updateCaseStatus: (caseId: string, status: CaseStatus) => void;
  addCaseNote: (caseId: string, body: string) => void;
  addCaseEvidence: (caseId: string, evidence: Omit<CaseEvidenceItem, 'id' | 'addedByName' | 'addedAt'>) => void;
  acknowledgeSecurityEvent: (eventId: string) => void;
  recordSecurityEvent: (event: Omit<SecurityEvent, 'id' | 'timestamp' | 'acknowledged'>) => void;
  updateThreatChecklistItem: (itemId: string, status: ThreatCheckStatus, notes: string) => void;
  logAuditEvent: (params: {
    category: AuditCategory;
    action: string;
    targetRef: string;
    status: AuditStatus;
    detail: string;
    caseId?: string | null;
  }) => void;
  updatePreferences: (patch: Partial<VoterGuardPreferences>) => void;
  createBackupSnapshot: () => Record<string, unknown>;
  restoreBackupSnapshot: (bundle: Partial<VoterGuardBundle>) => boolean;
  deleteAllLocalData: () => void;
  resetWorkspaceData: () => void;
  syncNow: (includeFailed?: boolean) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [analyses, setAnalyses] = useState<ImageAnalysis[]>([]);
  const [references, setReferences] = useState<ReferenceRecord[]>([]);
  const [matches, setMatches] = useState<PotentialMatch[]>([]);
  const [cases, setCases] = useState<InvestigationCase[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([]);
  const [threatChecklist, setThreatChecklist] = useState<ThreatChecklistItem[]>([]);
  const [operators, setOperators] = useState<OperatorAccount[]>([]);
  const [preferences, setPreferences] = useState<VoterGuardPreferences>(() =>
    storageService.getPreferences(),
  );

  const reloadEntitiesFromStorage = useCallback(() => {
    setAnalyses(storageService.getAnalyses());
    setReferences(storageService.getReferences());
    setMatches(storageService.getMatches());
    setCases(storageService.getCases());
    setAuditLogs(storageService.getAuditLogs());
    setSecurityEvents(storageService.getSecurityEvents());
    setThreatChecklist(storageService.getThreatChecklist());
    setOperators(storageService.getOperators());
  }, []);

  useEffect(() => {
    const seed = createSeedBundle();
    storageService.initializeIfEmpty(seed);
    reloadEntitiesFromStorage();
    const prefs = storageService.getPreferences();
    setPreferences(prefs);
    apiClient.configure({
      baseUrl: prefs.backendUrl,
      aiServiceUrl: prefs.aiServiceUrl,
    });
    syncQueueService.notifyExternalUpdate();
    const timer = window.setTimeout(() => setIsLoading(false), 140);
    return () => window.clearTimeout(timer);
  }, [reloadEntitiesFromStorage]);

  useEffect(() => {
    return syncQueueService.subscribe(() => {
      setAnalyses(storageService.getAnalyses());
      setReferences(storageService.getReferences());
      setMatches(storageService.getMatches());
      setCases(storageService.getCases());
    });
  }, []);

  // Sync theme and dense data mode classes on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', preferences.theme === 'dark');
    root.classList.toggle('dense-mode', preferences.denseDataMode);
  }, [preferences.theme, preferences.denseDataMode]);

  const network = useNetworkStatus(preferences.simulateOffline);
  const wasOnlineRef = useRef<boolean>(network.isOnline);

  const currentOperator = useMemo<OperatorAccount>(() => {
    return (
      operators.find((op) => op.id === preferences.activeOperatorId) ??
      operators[0] ?? {
        id: 'op_admin',
        name: 'David Okafor',
        title: 'Director of Electoral Integrity Systems',
        email: 'd.okafor@civic-audit.example',
        role: 'Administrator',
        department: 'Audit & Systems Governance',
        avatarUrl: '',
        active: true,
        lastActiveAt: new Date().toISOString(),
      }
    );
  }, [operators, preferences.activeOperatorId]);

  const currentRole = preferences.activeRole ?? currentOperator.role;

  const can = useCallback(
    (permission: Permission) => hasPermission(currentRole, permission),
    [currentRole],
  );

  const logAuditEvent = useCallback(
    (params: {
      category: AuditCategory;
      action: string;
      targetRef: string;
      status: AuditStatus;
      detail: string;
      caseId?: string | null;
    }) => {
      const entry: AuditLogEntry = {
        id: generateId('aud'),
        timestamp: new Date().toISOString(),
        category: params.category,
        action: params.action,
        actorId: currentOperator.id,
        actorName: currentOperator.name,
        actorRole: currentRole,
        caseId: params.caseId ?? null,
        targetRef: params.targetRef,
        status: params.status,
        detail: params.detail,
      };
      const next = [entry, ...storageService.getAuditLogs()].slice(0, 400);
      storageService.saveAuditLogs(next);
      setAuditLogs(next);
    },
    [currentOperator, currentRole],
  );

  const recordSecurityEvent = useCallback(
    (event: Omit<SecurityEvent, 'id' | 'timestamp' | 'acknowledged'>) => {
      const nextEvent: SecurityEvent = {
        ...event,
        id: generateId('sec'),
        timestamp: new Date().toISOString(),
        acknowledged: false,
      };
      const next = [nextEvent, ...storageService.getSecurityEvents()].slice(0, 200);
      storageService.saveSecurityEvents(next);
      setSecurityEvents(next);
    },
    [],
  );

  const syncNow = useCallback(
    async (includeFailed = false) => {
      if (preferences.syncPaused) {
        toast.info('Sync is currently paused. Resume sync to transmit queued items.');
        return;
      }
      const result = await syncQueueService.flushQueue({ includeFailed });
      reloadEntitiesFromStorage();
      if (result.synced > 0) {
        logAuditEvent({
          category: 'Sync Event',
          action: 'Sync Queue Flushed',
          targetRef: `BATCH-${result.synced}`,
          status: result.failed > 0 ? 'Warning' : 'Success',
          detail: `Synchronized ${result.synced} record(s); ${result.failed} failed.`,
        });
      }
      if (result.failed > 0) {
        recordSecurityEvent({
          type: 'Sync Failure',
          severity: 'Warning',
          actorName: currentOperator.name,
          source: 'Sync Engine',
          message: `${result.failed} sync operation(s) returned upstream errors and remain queued locally.`,
        });
        toast.error(`${result.failed} sync operation(s) failed. Inspect in Sync Center.`);
      } else if (result.synced > 0) {
        toast.success(`Synchronized ${result.synced} queued operation(s).`);
      }
    },
    [preferences.syncPaused, reloadEntitiesFromStorage, logAuditEvent, recordSecurityEvent, currentOperator.name],
  );

  useEffect(() => {
    const prevOnline = wasOnlineRef.current;
    wasOnlineRef.current = network.isOnline;

    if (!prevOnline && network.isOnline && preferences.autoSyncOnReconnect && !preferences.syncPaused) {
      const pending = syncQueueService
        .getSnapshot()
        .operations.filter((op) => op.status === 'pending');
      if (pending.length > 0) {
        void syncNow(false);
      }
    }
  }, [network.isOnline, preferences.autoSyncOnReconnect, preferences.syncPaused, syncNow]);

  const enqueueAndMaybeFlush = useCallback(
    (params: Parameters<typeof syncQueueService.enqueue>[0]) => {
      syncQueueService.enqueue(params);
      if (network.isOnline && !preferences.syncPaused) {
        void syncQueueService.flushQueue().then((res) => {
          reloadEntitiesFromStorage();
          if (res.failed > 0) {
            toast.error('Remote sync failed. Record preserved locally in Sync Queue.');
          }
        });
      }
    },
    [network.isOnline, preferences.syncPaused, reloadEntitiesFromStorage],
  );

  const updatePreferences = useCallback((patch: Partial<VoterGuardPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      storageService.savePreferences(next);
      apiClient.configure({
        baseUrl: next.backendUrl,
        aiServiceUrl: next.aiServiceUrl,
      });
      return next;
    });
  }, []);

  const switchOperator = useCallback(
    (operatorId: string, overrideRole?: UserRole) => {
      const target = operators.find((op) => op.id === operatorId);
      if (!target) return;
      const nextRole = overrideRole ?? target.role;
      updatePreferences({ activeOperatorId: target.id, activeRole: nextRole });
      logAuditEvent({
        category: 'Configuration Change',
        action: 'Operator Context Switched',
        targetRef: target.name,
        status: 'Success',
        detail: `Active operator switched to ${target.name} (${nextRole}).`,
      });
      toast.success(`Active role: ${target.name} (${nextRole})`);
    },
    [operators, updatePreferences, logAuditEvent],
  );

  const updateOperatorRole = useCallback(
    (operatorId: string, role: UserRole) => {
      const next = operators.map((op) => (op.id === operatorId ? { ...op, role } : op));
      storageService.saveOperators(next);
      setOperators(next);
      if (operatorId === preferences.activeOperatorId) {
        updatePreferences({ activeRole: role });
      }
      const target = next.find((op) => op.id === operatorId);
      logAuditEvent({
        category: 'Configuration Change',
        action: 'RBAC Role Updated',
        targetRef: target?.name ?? operatorId,
        status: 'Success',
        detail: `Assigned role ${role} to ${target?.name ?? operatorId}.`,
      });
      toast.success(`Updated role for ${target?.name ?? 'operator'} to ${role}.`);
    },
    [operators, preferences.activeOperatorId, updatePreferences, logAuditEvent],
  );

  const saveAnalysis = useCallback(
    (analysis: ImageAnalysis): ImageAnalysis => {
      const existing = analyses.some((a) => a.id === analysis.id);
      const saved: ImageAnalysis = {
        ...analysis,
        updatedAt: new Date().toISOString(),
        syncState: 'pending',
      };
      const next = existing
        ? analyses.map((a) => (a.id === analysis.id ? saved : a))
        : [saved, ...analyses];
      storageService.saveAnalyses(next);
      setAnalyses(next);

      logAuditEvent({
        category: existing ? 'Analysis' : 'Upload',
        action: existing ? 'Analysis Record Updated' : 'Analysis Record Saved',
        targetRef: saved.recordCode,
        caseId: saved.caseId,
        status: 'Success',
        detail: `${saved.fileName} · SHA-256 ${saved.sha256Hash.slice(0, 12)}…`,
      });

      enqueueAndMaybeFlush({
        entityType: 'analysis',
        entityId: saved.id,
        entityLabel: `${saved.recordCode} · ${saved.fileName}`,
        action: existing ? 'UPDATE' : 'UPLOAD',
        payload: { recordCode: saved.recordCode, sha256Hash: saved.sha256Hash, perceptualHash: saved.perceptualHash },
      });

      return saved;
    },
    [analyses, logAuditEvent, enqueueAndMaybeFlush],
  );

  const updateAnalysisNotes = useCallback(
    (analysisId: string, reviewerNotes: string) => {
      const target = analyses.find((a) => a.id === analysisId);
      if (!target) return;
      const updated: ImageAnalysis = {
        ...target,
        reviewerNotes,
        updatedAt: new Date().toISOString(),
        syncState: 'pending',
        timeline: [
          {
            id: generateId('tl'),
            timestamp: new Date().toISOString(),
            actorName: currentOperator.name,
            actorRole: currentRole,
            action: 'Reviewer Notes Updated',
            detail: reviewerNotes.slice(0, 120),
          },
          ...target.timeline,
        ],
      };
      const next = analyses.map((a) => (a.id === analysisId ? updated : a));
      storageService.saveAnalyses(next);
      setAnalyses(next);
      enqueueAndMaybeFlush({
        entityType: 'analysis',
        entityId: updated.id,
        entityLabel: `${updated.recordCode} · Reviewer notes`,
        action: 'UPDATE',
        payload: { reviewerNotes },
      });
      toast.success('Reviewer notes saved locally.');
    },
    [analyses, currentOperator.name, currentRole, enqueueAndMaybeFlush],
  );

  const screenAnalysisAgainstCollection = useCallback(
    (analysis: ImageAnalysis): PotentialMatch[] => {
      const createdMatches: PotentialMatch[] = [];
      let currentMatches = storageService.getMatches();

      for (const ref of references) {
        if (ref.status === 'Archived') continue;
        const exactSha = ref.sha256Hash.toLowerCase() === analysis.sha256Hash.toLowerCase();
        const { similarityScore, hammingDistance } = similarityFromPhash(
          analysis.perceptualHash,
          ref.perceptualHash,
        );

        if (exactSha || similarityScore >= 78) {
          const alreadyExists = currentMatches.some(
            (m) => m.analysisId === analysis.id && m.referenceRecordId === ref.id,
          );
          if (alreadyExists) continue;

          const riskLevel: RiskLevel =
            exactSha || similarityScore >= 94
              ? 'High'
              : similarityScore >= 88
                ? 'Elevated'
                : 'Moderate';

          const newMatch: PotentialMatch = {
            id: generateId('mth'),
            matchCode: generateSequentialCode(
              'MTH',
              currentMatches.map((m) => m.matchCode),
              400,
            ),
            analysisId: analysis.id,
            candidateFileName: analysis.fileName,
            candidateImageUrl: analysis.imageUrl,
            candidateSha256: analysis.sha256Hash,
            candidatePhash: analysis.perceptualHash,
            referenceRecordId: ref.id,
            referenceId: ref.referenceId,
            referenceImageUrl: ref.imageUrl,
            referenceSha256: ref.sha256Hash,
            referencePhash: ref.perceptualHash,
            similarityScore: exactSha ? 100 : similarityScore,
            hammingDistance: exactSha ? 0 : hammingDistance,
            matchType: exactSha
              ? 'Exact SHA-256 Hash'
              : 'Perceptual Hash Proximity',
            riskLevel,
            reviewStatus: 'Pending',
            hashFindings: exactSha
              ? `Exact SHA-256 digest collision with ${ref.referenceId}.`
              : `Perceptual dHash Hamming distance ${hammingDistance}/64 (${similarityScore}% structural similarity).`,
            metadataFindings: `Candidate metadata: ${analysis.metadataAvailability}; Reference metadata: ${ref.metadataAvailability}.`,
            aiFindings: `${analysis.aiAssessment.assessment} (${analysis.aiAssessment.confidence}% advisory confidence).`,
            reviewerNotes: '',
            caseId: analysis.caseId,
            decisionHistory: [],
            finalApprovedById: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            syncState: 'pending',
          };

          currentMatches = [newMatch, ...currentMatches];
          createdMatches.push(newMatch);

          enqueueAndMaybeFlush({
            entityType: 'match_review',
            entityId: newMatch.id,
            entityLabel: `${newMatch.matchCode} · ${ref.referenceId}`,
            action: 'CREATE',
            payload: { matchCode: newMatch.matchCode, similarityScore: newMatch.similarityScore },
          });
        }
      }

      if (createdMatches.length > 0) {
        storageService.saveMatches(currentMatches);
        setMatches(currentMatches);
        logAuditEvent({
          category: 'Analysis',
          action: 'Collection Screening Flagged Matches',
          targetRef: analysis.recordCode,
          caseId: analysis.caseId,
          status: 'Advisory',
          detail: `Flagged ${createdMatches.length} potential match pair(s) for human review.`,
        });
      } else {
        logAuditEvent({
          category: 'Analysis',
          action: 'Collection Screening Clear',
          targetRef: analysis.recordCode,
          caseId: analysis.caseId,
          status: 'Success',
          detail: `Screened against ${references.length} reference records with zero proximity flags.`,
        });
      }

      return createdMatches;
    },
    [references, enqueueAndMaybeFlush, logAuditEvent],
  );

  const rerunAiAssessment = useCallback(
    async (analysisId: string) => {
      const target = analyses.find((a) => a.id === analysisId);
      if (!target) return;
      const result = await aiAssessmentApiService.runAdvisoryAssessment({
        analysisId: target.id,
        width: target.width,
        height: target.height,
        metadataStripped: target.metadataAvailability === 'Stripped / Unavailable',
      });

      const updated: ImageAnalysis = {
        ...target,
        aiAssessment: result,
        updatedAt: new Date().toISOString(),
        syncState: 'pending',
        timeline: [
          {
            id: generateId('tl'),
            timestamp: new Date().toISOString(),
            actorName: currentOperator.name,
            actorRole: currentRole,
            action: 'AI Advisory Re-assessed',
            detail: `${result.assessment} (${result.confidence}% probabilistic confidence).`,
          },
          ...target.timeline,
        ],
      };

      const next = analyses.map((a) => (a.id === analysisId ? updated : a));
      storageService.saveAnalyses(next);
      setAnalyses(next);
      logAuditEvent({
        category: 'Analysis',
        action: 'AI Advisory Assessment Executed',
        targetRef: updated.recordCode,
        status: 'Advisory',
        detail: `${result.modelName}: ${result.assessment} (${result.confidence}% confidence).`,
      });
      toast.success('Probabilistic AI advisory assessment updated.');
    },
    [analyses, currentOperator.name, currentRole, logAuditEvent],
  );

  const addReferenceRecord = useCallback(
    (
      input: Omit<
        ReferenceRecord,
        'id' | 'dateAdded' | 'updatedAt' | 'syncState' | 'addedById'
      >,
    ): ReferenceRecord => {
      const now = new Date().toISOString();
      const record: ReferenceRecord = {
        ...input,
        id: generateId('ref'),
        addedById: currentOperator.id,
        dateAdded: now,
        updatedAt: now,
        syncState: 'pending',
      };
      const next = [record, ...references];
      storageService.saveReferences(next);
      setReferences(next);

      logAuditEvent({
        category: 'Upload',
        action: 'Reference Record Added',
        targetRef: record.referenceId,
        status: 'Success',
        detail: `${record.label} (${record.jurisdictionCode})`,
      });

      enqueueAndMaybeFlush({
        entityType: 'reference',
        entityId: record.id,
        entityLabel: `${record.referenceId} · ${record.label}`,
        action: 'CREATE',
        payload: { referenceId: record.referenceId, sha256Hash: record.sha256Hash },
      });

      return record;
    },
    [references, currentOperator.id, logAuditEvent, enqueueAndMaybeFlush],
  );

  const bulkImportReferences = useCallback(
    (
      records: Array<
        Omit<ReferenceRecord, 'id' | 'dateAdded' | 'updatedAt' | 'syncState' | 'addedById'>
      >,
    ): number => {
      const now = new Date().toISOString();
      const created: ReferenceRecord[] = records.map((item) => ({
        ...item,
        id: generateId('ref'),
        addedById: currentOperator.id,
        dateAdded: now,
        updatedAt: now,
        syncState: 'pending',
      }));
      const next = [...created, ...references];
      storageService.saveReferences(next);
      setReferences(next);

      for (const rec of created) {
        syncQueueService.enqueue({
          entityType: 'reference',
          entityId: rec.id,
          entityLabel: `${rec.referenceId} · ${rec.label}`,
          action: 'CREATE',
          payload: { referenceId: rec.referenceId },
        });
      }
      if (network.isOnline && !preferences.syncPaused) {
        void syncQueueService.flushQueue().then(reloadEntitiesFromStorage);
      }

      logAuditEvent({
        category: 'Upload',
        action: 'Bulk Reference Import',
        targetRef: `BULK-${created.length}`,
        status: 'Success',
        detail: `Imported ${created.length} reference records locally.`,
      });

      return created.length;
    },
    [
      references,
      currentOperator.id,
      network.isOnline,
      preferences.syncPaused,
      reloadEntitiesFromStorage,
      logAuditEvent,
    ],
  );

  const updateReferenceStatus = useCallback(
    (refId: string, status: ReferenceStatus) => {
      const target = references.find((r) => r.id === refId);
      if (!target) return;
      const next = references.map((r) =>
        r.id === refId
          ? { ...r, status, updatedAt: new Date().toISOString(), syncState: 'pending' as const }
          : r,
      );
      storageService.saveReferences(next);
      setReferences(next);

      logAuditEvent({
        category: 'Configuration Change',
        action: 'Reference Status Changed',
        targetRef: target.referenceId,
        status: 'Success',
        detail: `Updated status from ${target.status} to ${status}.`,
      });

      enqueueAndMaybeFlush({
        entityType: 'reference',
        entityId: refId,
        entityLabel: `${target.referenceId} · ${status}`,
        action: 'UPDATE',
        payload: { status },
      });
    },
    [references, logAuditEvent, enqueueAndMaybeFlush],
  );

  const deleteReferenceRecord = useCallback(
    (refId: string) => {
      const target = references.find((r) => r.id === refId);
      if (!target) return;
      const next = references.filter((r) => r.id !== refId);
      storageService.saveReferences(next);
      setReferences(next);

      logAuditEvent({
        category: 'Configuration Change',
        action: 'Reference Record Removed',
        targetRef: target.referenceId,
        status: 'Warning',
        detail: `Removed reference record ${target.referenceId} from local collection.`,
      });

      enqueueAndMaybeFlush({
        entityType: 'reference',
        entityId: refId,
        entityLabel: `${target.referenceId} · Removed`,
        action: 'DELETE',
        payload: { referenceId: target.referenceId },
      });
    },
    [references, logAuditEvent, enqueueAndMaybeFlush],
  );

  const submitMatchDecision = useCallback(
    (
      matchId: string,
      decision: ReviewDecisionStatus,
      notes: string,
      isOverride = false,
    ): boolean => {
      const trimmedNotes = notes.trim();
      if (!trimmedNotes) {
        toast.error('Reviewer notes are mandatory for every review decision.');
        return false;
      }

      const target = matches.find((m) => m.id === matchId);
      if (!target) return false;

      const now = new Date().toISOString();
      const entry = {
        id: generateId('dec'),
        decision,
        notes: trimmedNotes,
        reviewerId: currentOperator.id,
        reviewerName: currentOperator.name,
        reviewerRole: currentRole,
        isOverride,
        decidedAt: now,
      };

      const updated: PotentialMatch = {
        ...target,
        reviewStatus: decision,
        reviewerNotes: trimmedNotes,
        decisionHistory: [entry, ...target.decisionHistory],
        finalApprovedById:
          can('approve_final_reviews') && (decision === 'Confirmed Duplicate' || decision === 'Not Duplicate')
            ? currentOperator.id
            : target.finalApprovedById,
        updatedAt: now,
        syncState: 'pending',
      };

      const next = matches.map((m) => (m.id === matchId ? updated : m));
      storageService.saveMatches(next);
      setMatches(next);

      logAuditEvent({
        category: 'Review',
        action: isOverride ? 'Senior Decision Override Logged' : 'Review Decision Saved',
        targetRef: updated.matchCode,
        caseId: updated.caseId,
        status: decision === 'Escalated' ? 'Warning' : 'Success',
        detail: `${decision} — ${trimmedNotes.slice(0, 110)}`,
      });

      enqueueAndMaybeFlush({
        entityType: 'match_review',
        entityId: updated.id,
        entityLabel: `${updated.matchCode} · ${decision}`,
        action: 'REVIEW',
        payload: { decision, notes: trimmedNotes, isOverride },
      });

      toast.success(`Decision "${decision}" recorded for ${updated.matchCode}.`);
      return true;
    },
    [matches, currentOperator, currentRole, can, logAuditEvent, enqueueAndMaybeFlush],
  );

  const createInvestigationCase = useCallback(
    (input: {
      title: string;
      summary: string;
      jurisdiction: string;
      priority: CasePriority;
      associatedAnalysisIds?: string[];
      associatedMatchIds?: string[];
    }): InvestigationCase => {
      const now = new Date().toISOString();
      const caseNumber = generateSequentialCode(
        'CASE-2026',
        cases.map((c) => c.caseNumber),
        20,
      );

      const newCase: InvestigationCase = {
        id: generateId('case'),
        caseNumber,
        title: input.title.trim(),
        summary: input.summary.trim(),
        jurisdiction: input.jurisdiction.trim() || 'Multi-District',
        status: 'Open',
        priority: input.priority,
        leadInvestigatorId: currentOperator.id,
        associatedAnalysisIds: input.associatedAnalysisIds ?? [],
        associatedMatchIds: input.associatedMatchIds ?? [],
        evidence: [],
        notes: [],
        timeline: [
          {
            id: generateId('ctl'),
            timestamp: now,
            actorName: currentOperator.name,
            actorRole: currentRole,
            event: 'Investigation Opened',
            detail: `Case ${caseNumber} initiated for human review.`,
          },
        ],
        createdAt: now,
        updatedAt: now,
        syncState: 'pending',
      };

      const next = [newCase, ...cases];
      storageService.saveCases(next);
      setCases(next);

      logAuditEvent({
        category: 'Investigation',
        action: 'Investigation Case Created',
        targetRef: newCase.caseNumber,
        caseId: newCase.id,
        status: 'Advisory',
        detail: `${newCase.title} (${newCase.jurisdiction})`,
      });

      enqueueAndMaybeFlush({
        entityType: 'case',
        entityId: newCase.id,
        entityLabel: `${newCase.caseNumber} · ${newCase.title}`,
        action: 'CREATE',
        payload: { caseNumber: newCase.caseNumber, status: newCase.status },
      });

      toast.success(`Created investigation ${newCase.caseNumber}.`);
      return newCase;
    },
    [cases, currentOperator, currentRole, logAuditEvent, enqueueAndMaybeFlush],
  );

  const updateCaseStatus = useCallback(
    (caseId: string, status: CaseStatus) => {
      const target = cases.find((c) => c.id === caseId);
      if (!target || target.status === status) return;
      const now = new Date().toISOString();
      const updated: InvestigationCase = {
        ...target,
        status,
        updatedAt: now,
        syncState: 'pending',
        timeline: [
          {
            id: generateId('ctl'),
            timestamp: now,
            actorName: currentOperator.name,
            actorRole: currentRole,
            event: `Status → ${status}`,
            detail: `Case transitioned from ${target.status} to ${status}.`,
          },
          ...target.timeline,
        ],
      };
      const next = cases.map((c) => (c.id === caseId ? updated : c));
      storageService.saveCases(next);
      setCases(next);

      logAuditEvent({
        category: 'Investigation',
        action: 'Case Status Updated',
        targetRef: updated.caseNumber,
        caseId: updated.id,
        status: status === 'Escalated' ? 'Warning' : 'Success',
        detail: `Transitioned to ${status}.`,
      });

      enqueueAndMaybeFlush({
        entityType: 'case',
        entityId: updated.id,
        entityLabel: `${updated.caseNumber} · ${status}`,
        action: 'UPDATE',
        payload: { status },
      });
    },
    [cases, currentOperator, currentRole, logAuditEvent, enqueueAndMaybeFlush],
  );

  const addCaseNote = useCallback(
    (caseId: string, body: string) => {
      const trimmed = body.trim();
      if (!trimmed) return;
      const target = cases.find((c) => c.id === caseId);
      if (!target) return;
      const now = new Date().toISOString();
      const updated: InvestigationCase = {
        ...target,
        updatedAt: now,
        syncState: 'pending',
        notes: [
          {
            id: generateId('cn'),
            authorId: currentOperator.id,
            authorName: currentOperator.name,
            authorRole: currentRole,
            body: trimmed,
            createdAt: now,
          },
          ...target.notes,
        ],
        timeline: [
          {
            id: generateId('ctl'),
            timestamp: now,
            actorName: currentOperator.name,
            actorRole: currentRole,
            event: 'Note Added',
            detail: trimmed.slice(0, 120),
          },
          ...target.timeline,
        ],
      };
      const next = cases.map((c) => (c.id === caseId ? updated : c));
      storageService.saveCases(next);
      setCases(next);

      logAuditEvent({
        category: 'Investigation',
        action: 'Case Note Added',
        targetRef: updated.caseNumber,
        caseId: updated.id,
        status: 'Success',
        detail: trimmed.slice(0, 100),
      });

      enqueueAndMaybeFlush({
        entityType: 'case',
        entityId: updated.id,
        entityLabel: `${updated.caseNumber} · Note added`,
        action: 'UPDATE',
        payload: { noteCount: updated.notes.length },
      });
    },
    [cases, currentOperator, currentRole, logAuditEvent, enqueueAndMaybeFlush],
  );

  const addCaseEvidence = useCallback(
    (
      caseId: string,
      evidence: Omit<CaseEvidenceItem, 'id' | 'addedByName' | 'addedAt'>,
    ) => {
      const target = cases.find((c) => c.id === caseId);
      if (!target) return;
      const now = new Date().toISOString();
      const item: CaseEvidenceItem = {
        ...evidence,
        id: generateId('ev'),
        addedByName: currentOperator.name,
        addedAt: now,
      };
      const updated: InvestigationCase = {
        ...target,
        updatedAt: now,
        syncState: 'pending',
        evidence: [item, ...target.evidence],
        timeline: [
          {
            id: generateId('ctl'),
            timestamp: now,
            actorName: currentOperator.name,
            actorRole: currentRole,
            event: 'Evidence Attached',
            detail: `${item.evidenceType}: ${item.title} (${item.referenceCode})`,
          },
          ...target.timeline,
        ],
      };
      const next = cases.map((c) => (c.id === caseId ? updated : c));
      storageService.saveCases(next);
      setCases(next);
      enqueueAndMaybeFlush({
        entityType: 'case',
        entityId: updated.id,
        entityLabel: `${updated.caseNumber} · Evidence attached`,
        action: 'UPDATE',
        payload: { evidenceId: item.id },
      });
      toast.success('Evidence attached to investigation case.');
    },
    [cases, currentOperator.name, currentRole, enqueueAndMaybeFlush],
  );

  const acknowledgeSecurityEvent = useCallback(
    (eventId: string) => {
      const next = securityEvents.map((ev) =>
        ev.id === eventId ? { ...ev, acknowledged: true } : ev,
      );
      storageService.saveSecurityEvents(next);
      setSecurityEvents(next);
      logAuditEvent({
        category: 'Security Event',
        action: 'Security Event Acknowledged',
        targetRef: eventId,
        status: 'Success',
        detail: 'Administrator reviewed and acknowledged security event.',
      });
    },
    [securityEvents, logAuditEvent],
  );

  const updateThreatChecklistItem = useCallback(
    (itemId: string, status: ThreatCheckStatus, notes: string) => {
      const now = new Date().toISOString();
      const target = threatChecklist.find((t) => t.id === itemId);
      const next = threatChecklist.map((item) =>
        item.id === itemId
          ? {
              ...item,
              status,
              notes: notes.trim() || item.notes,
              lastReviewedBy: currentOperator.name,
              lastReviewedAt: now,
            }
          : item,
      );
      storageService.saveThreatChecklist(next);
      setThreatChecklist(next);

      logAuditEvent({
        category: 'Security Event',
        action: 'Threat Model Control Reviewed',
        targetRef: target?.controlName ?? itemId,
        status: status === 'Verified' ? 'Success' : 'Warning',
        detail: `Marked as "${status}" by ${currentOperator.name}.`,
      });

      enqueueAndMaybeFlush({
        entityType: 'threat_check',
        entityId: itemId,
        entityLabel: `${target?.controlName ?? itemId} · ${status}`,
        action: 'UPDATE',
        payload: { status, notes },
      });
      toast.success(`Updated control "${target?.controlName ?? itemId}".`);
    },
    [threatChecklist, currentOperator.name, logAuditEvent, enqueueAndMaybeFlush],
  );

  const createBackupSnapshot = useCallback(() => {
    const backup = storageService.exportFullBackup();
    const now = new Date().toISOString();
    updatePreferences({ lastBackupAt: now });
    logAuditEvent({
      category: 'Export',
      action: 'Local Backup Exported',
      targetRef: `BACKUP-${now.slice(0, 10)}`,
      status: 'Success',
      detail: 'Exported full VoterGuard local database backup snapshot.',
    });
    return backup;
  }, [updatePreferences, logAuditEvent]);

  const restoreBackupSnapshot = useCallback(
    (bundle: Partial<VoterGuardBundle>): boolean => {
      const ok = storageService.restoreFromBackup(bundle);
      if (!ok) return false;
      reloadEntitiesFromStorage();
      syncQueueService.notifyExternalUpdate();
      logAuditEvent({
        category: 'Configuration Change',
        action: 'Workspace Restored From Backup',
        targetRef: 'RESTORE-JSON',
        status: 'Warning',
        detail: 'Local storage records restored from backup JSON bundle.',
      });
      toast.success('Workspace restored from backup.');
      return true;
    },
    [reloadEntitiesFromStorage, logAuditEvent],
  );

  const deleteAllLocalData = useCallback(() => {
    storageService.saveAnalyses([]);
    storageService.saveReferences([]);
    storageService.saveMatches([]);
    storageService.saveCases([]);
    storageService.saveSyncQueue([]);
    storageService.saveSecurityEvents([]);
    storageService.saveAuditLogs([]);
    reloadEntitiesFromStorage();
    syncQueueService.notifyExternalUpdate();
    toast.success('All local records cleared. Reference schema preserved.');
  }, [reloadEntitiesFromStorage]);

  const resetWorkspaceData = useCallback(() => {
    const seed = createSeedBundle();
    storageService.resetAll(seed);
    reloadEntitiesFromStorage();
    setPreferences(storageService.getPreferences());
    syncQueueService.notifyExternalUpdate();
    toast.success('VoterGuard reset to synthetic test sample dataset.');
  }, [reloadEntitiesFromStorage]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      analyses,
      references,
      matches,
      cases,
      auditLogs,
      securityEvents,
      threatChecklist,
      operators,
      preferences,
      network,
      isLoading,
      currentOperator,
      currentRole,
      can,
      switchOperator,
      updateOperatorRole,
      saveAnalysis,
      updateAnalysisNotes,
      screenAnalysisAgainstCollection,
      rerunAiAssessment,
      addReferenceRecord,
      bulkImportReferences,
      updateReferenceStatus,
      deleteReferenceRecord,
      submitMatchDecision,
      createInvestigationCase,
      updateCaseStatus,
      addCaseNote,
      addCaseEvidence,
      acknowledgeSecurityEvent,
      recordSecurityEvent,
      updateThreatChecklistItem,
      logAuditEvent,
      updatePreferences,
      createBackupSnapshot,
      restoreBackupSnapshot,
      deleteAllLocalData,
      resetWorkspaceData,
      syncNow,
    }),
    [
      analyses,
      references,
      matches,
      cases,
      auditLogs,
      securityEvents,
      threatChecklist,
      operators,
      preferences,
      network,
      isLoading,
      currentOperator,
      currentRole,
      can,
      switchOperator,
      updateOperatorRole,
      saveAnalysis,
      updateAnalysisNotes,
      screenAnalysisAgainstCollection,
      rerunAiAssessment,
      addReferenceRecord,
      bulkImportReferences,
      updateReferenceStatus,
      deleteReferenceRecord,
      submitMatchDecision,
      createInvestigationCase,
      updateCaseStatus,
      addCaseNote,
      addCaseEvidence,
      acknowledgeSecurityEvent,
      recordSecurityEvent,
      updateThreatChecklistItem,
      logAuditEvent,
      updatePreferences,
      createBackupSnapshot,
      restoreBackupSnapshot,
      deleteAllLocalData,
      resetWorkspaceData,
      syncNow,
    ],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return ctx;
}
