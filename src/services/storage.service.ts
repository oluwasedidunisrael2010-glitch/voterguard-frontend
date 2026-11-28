import type {
  AuditLogEntry,
  ImageAnalysis,
  InvestigationCase,
  OperatorAccount,
  PotentialMatch,
  ReferenceRecord,
  SecurityEvent,
  SyncOperation,
  ThreatChecklistItem,
  VoterGuardPreferences,
} from '@/src/types';

const STORAGE_KEYS = {
  SCHEMA_VERSION: 'voterguard:schema_version',
  ANALYSES: 'voterguard:analyses',
  REFERENCES: 'voterguard:references',
  MATCHES: 'voterguard:matches',
  CASES: 'voterguard:cases',
  AUDIT_LOGS: 'voterguard:audit_logs',
  SECURITY_EVENTS: 'voterguard:security_events',
  THREAT_CHECKLIST: 'voterguard:threat_checklist',
  OPERATORS: 'voterguard:operators',
  SYNC_QUEUE: 'voterguard:sync_queue',
  PREFERENCES: 'voterguard:preferences',
  LAST_SYNCED_AT: 'voterguard:last_synced_at',
  REMOTE_SNAPSHOT: 'voterguard:remote_snapshot',
} as const;

const CURRENT_SCHEMA_VERSION = 2;

export const DEFAULT_PREFERENCES: VoterGuardPreferences = {
  theme: 'light',
  denseDataMode: true,
  simulateOffline: false,
  simulateApiErrors: false,
  syncPaused: false,
  autoSyncOnReconnect: true,
  apiLatencyMs: 220,
  backendUrl: import.meta.env.VITE_API_BASE_URL || '',
  aiServiceUrl: import.meta.env.VITE_AI_SERVICE_URL || '',
  activeOperatorId: 'op_senior_reviewer',
  activeRole: 'Administrator',
  lastBackupAt: null,
  retentionDays: 90,
};

export interface VoterGuardBundle {
  analyses: ImageAnalysis[];
  references: ReferenceRecord[];
  matches: PotentialMatch[];
  cases: InvestigationCase[];
  auditLogs: AuditLogEntry[];
  securityEvents: SecurityEvent[];
  threatChecklist: ThreatChecklistItem[];
  operators: OperatorAccount[];
  syncQueue: SyncOperation[];
}

export interface RemoteSnapshot {
  analyses: ImageAnalysis[];
  references: ReferenceRecord[];
  matches: PotentialMatch[];
  cases: InvestigationCase[];
  threatChecklist: ThreatChecklistItem[];
}

class StorageService {
  private readJson<T>(key: string, fallback: T): T {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  private writeJson<T>(key: string, value: T): boolean {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  initializeIfEmpty(seed: VoterGuardBundle): void {
    const version = this.readJson<number | null>(STORAGE_KEYS.SCHEMA_VERSION, null);
    if (version !== CURRENT_SCHEMA_VERSION) {
      this.writeJson(STORAGE_KEYS.SCHEMA_VERSION, CURRENT_SCHEMA_VERSION);
    }

    if (window.localStorage.getItem(STORAGE_KEYS.ANALYSES) === null) {
      this.writeJson(STORAGE_KEYS.ANALYSES, seed.analyses);
    }
    if (window.localStorage.getItem(STORAGE_KEYS.REFERENCES) === null) {
      this.writeJson(STORAGE_KEYS.REFERENCES, seed.references);
    }
    if (window.localStorage.getItem(STORAGE_KEYS.MATCHES) === null) {
      this.writeJson(STORAGE_KEYS.MATCHES, seed.matches);
    }
    if (window.localStorage.getItem(STORAGE_KEYS.CASES) === null) {
      this.writeJson(STORAGE_KEYS.CASES, seed.cases);
    }
    if (window.localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS) === null) {
      this.writeJson(STORAGE_KEYS.AUDIT_LOGS, seed.auditLogs);
    }
    if (window.localStorage.getItem(STORAGE_KEYS.SECURITY_EVENTS) === null) {
      this.writeJson(STORAGE_KEYS.SECURITY_EVENTS, seed.securityEvents);
    }
    if (window.localStorage.getItem(STORAGE_KEYS.THREAT_CHECKLIST) === null) {
      this.writeJson(STORAGE_KEYS.THREAT_CHECKLIST, seed.threatChecklist);
    }
    if (window.localStorage.getItem(STORAGE_KEYS.OPERATORS) === null) {
      this.writeJson(STORAGE_KEYS.OPERATORS, seed.operators);
    }
    if (window.localStorage.getItem(STORAGE_KEYS.SYNC_QUEUE) === null) {
      this.writeJson(STORAGE_KEYS.SYNC_QUEUE, seed.syncQueue);
    }
    if (window.localStorage.getItem(STORAGE_KEYS.PREFERENCES) === null) {
      this.writeJson(STORAGE_KEYS.PREFERENCES, DEFAULT_PREFERENCES);
    }
    if (window.localStorage.getItem(STORAGE_KEYS.LAST_SYNCED_AT) === null) {
      this.writeJson(STORAGE_KEYS.LAST_SYNCED_AT, new Date().toISOString());
    }
    if (window.localStorage.getItem(STORAGE_KEYS.REMOTE_SNAPSHOT) === null) {
      this.writeJson<RemoteSnapshot>(STORAGE_KEYS.REMOTE_SNAPSHOT, {
        analyses: seed.analyses,
        references: seed.references,
        matches: seed.matches,
        cases: seed.cases,
        threatChecklist: seed.threatChecklist,
      });
    }
  }

  getAnalyses(): ImageAnalysis[] {
    return this.readJson<ImageAnalysis[]>(STORAGE_KEYS.ANALYSES, []);
  }

  saveAnalyses(items: ImageAnalysis[]): boolean {
    return this.writeJson(STORAGE_KEYS.ANALYSES, items);
  }

  getReferences(): ReferenceRecord[] {
    return this.readJson<ReferenceRecord[]>(STORAGE_KEYS.REFERENCES, []);
  }

  saveReferences(items: ReferenceRecord[]): boolean {
    return this.writeJson(STORAGE_KEYS.REFERENCES, items);
  }

  getMatches(): PotentialMatch[] {
    return this.readJson<PotentialMatch[]>(STORAGE_KEYS.MATCHES, []);
  }

  saveMatches(items: PotentialMatch[]): boolean {
    return this.writeJson(STORAGE_KEYS.MATCHES, items);
  }

  getCases(): InvestigationCase[] {
    return this.readJson<InvestigationCase[]>(STORAGE_KEYS.CASES, []);
  }

  saveCases(items: InvestigationCase[]): boolean {
    return this.writeJson(STORAGE_KEYS.CASES, items);
  }

  getAuditLogs(): AuditLogEntry[] {
    return this.readJson<AuditLogEntry[]>(STORAGE_KEYS.AUDIT_LOGS, []);
  }

  saveAuditLogs(items: AuditLogEntry[]): boolean {
    return this.writeJson(STORAGE_KEYS.AUDIT_LOGS, items);
  }

  getSecurityEvents(): SecurityEvent[] {
    return this.readJson<SecurityEvent[]>(STORAGE_KEYS.SECURITY_EVENTS, []);
  }

  saveSecurityEvents(items: SecurityEvent[]): boolean {
    return this.writeJson(STORAGE_KEYS.SECURITY_EVENTS, items);
  }

  getThreatChecklist(): ThreatChecklistItem[] {
    return this.readJson<ThreatChecklistItem[]>(STORAGE_KEYS.THREAT_CHECKLIST, []);
  }

  saveThreatChecklist(items: ThreatChecklistItem[]): boolean {
    return this.writeJson(STORAGE_KEYS.THREAT_CHECKLIST, items);
  }

  getOperators(): OperatorAccount[] {
    return this.readJson<OperatorAccount[]>(STORAGE_KEYS.OPERATORS, []);
  }

  saveOperators(items: OperatorAccount[]): boolean {
    return this.writeJson(STORAGE_KEYS.OPERATORS, items);
  }

  getSyncQueue(): SyncOperation[] {
    return this.readJson<SyncOperation[]>(STORAGE_KEYS.SYNC_QUEUE, []);
  }

  saveSyncQueue(queue: SyncOperation[]): boolean {
    return this.writeJson(STORAGE_KEYS.SYNC_QUEUE, queue);
  }

  getPreferences(): VoterGuardPreferences {
    const saved = this.readJson<Partial<VoterGuardPreferences>>(STORAGE_KEYS.PREFERENCES, {});
    return { ...DEFAULT_PREFERENCES, ...saved };
  }

  savePreferences(prefs: VoterGuardPreferences): boolean {
    return this.writeJson(STORAGE_KEYS.PREFERENCES, prefs);
  }

  getLastSyncedAt(): string | null {
    return this.readJson<string | null>(STORAGE_KEYS.LAST_SYNCED_AT, null);
  }

  saveLastSyncedAt(iso: string): boolean {
    return this.writeJson(STORAGE_KEYS.LAST_SYNCED_AT, iso);
  }

  getRemoteSnapshot(): RemoteSnapshot {
    return this.readJson<RemoteSnapshot>(STORAGE_KEYS.REMOTE_SNAPSHOT, {
      analyses: [],
      references: [],
      matches: [],
      cases: [],
      threatChecklist: [],
    });
  }

  saveRemoteSnapshot(snapshot: RemoteSnapshot): boolean {
    return this.writeJson(STORAGE_KEYS.REMOTE_SNAPSHOT, snapshot);
  }

  getStorageUsageBytes(): number {
    let total = 0;
    try {
      for (const key of Object.values(STORAGE_KEYS)) {
        const val = window.localStorage.getItem(key);
        if (val) total += val.length * 2;
      }
    } catch {
      return 0;
    }
    return total;
  }

  exportFullBackup(): Record<string, unknown> {
    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      application: 'VoterGuard',
      data: {
        analyses: this.getAnalyses(),
        references: this.getReferences(),
        matches: this.getMatches(),
        cases: this.getCases(),
        auditLogs: this.getAuditLogs(),
        securityEvents: this.getSecurityEvents(),
        threatChecklist: this.getThreatChecklist(),
        operators: this.getOperators(),
        syncQueue: this.getSyncQueue(),
        preferences: this.getPreferences(),
      },
    };
  }

  restoreFromBackup(bundle: Partial<VoterGuardBundle>): boolean {
    if (!bundle || typeof bundle !== 'object') return false;
    const hasRecognizedSection =
      Array.isArray(bundle.analyses) ||
      Array.isArray(bundle.references) ||
      Array.isArray(bundle.matches) ||
      Array.isArray(bundle.cases) ||
      Array.isArray(bundle.auditLogs);
    if (!hasRecognizedSection) return false;
    if (Array.isArray(bundle.analyses)) this.saveAnalyses(bundle.analyses);
    if (Array.isArray(bundle.references)) this.saveReferences(bundle.references);
    if (Array.isArray(bundle.matches)) this.saveMatches(bundle.matches);
    if (Array.isArray(bundle.cases)) this.saveCases(bundle.cases);
    if (Array.isArray(bundle.auditLogs)) this.saveAuditLogs(bundle.auditLogs);
    if (Array.isArray(bundle.securityEvents)) this.saveSecurityEvents(bundle.securityEvents);
    if (Array.isArray(bundle.threatChecklist)) this.saveThreatChecklist(bundle.threatChecklist);
    if (Array.isArray(bundle.operators)) this.saveOperators(bundle.operators);
    if (Array.isArray(bundle.syncQueue)) this.saveSyncQueue(bundle.syncQueue);
    return true;
  }

  resetAll(seed: VoterGuardBundle): void {
    this.saveAnalyses(seed.analyses);
    this.saveReferences(seed.references);
    this.saveMatches(seed.matches);
    this.saveCases(seed.cases);
    this.saveAuditLogs(seed.auditLogs);
    this.saveSecurityEvents(seed.securityEvents);
    this.saveThreatChecklist(seed.threatChecklist);
    this.saveOperators(seed.operators);
    this.saveSyncQueue(seed.syncQueue);
    this.savePreferences(DEFAULT_PREFERENCES);
    this.saveLastSyncedAt(new Date().toISOString());
    this.saveRemoteSnapshot({
      analyses: seed.analyses,
      references: seed.references,
      matches: seed.matches,
      cases: seed.cases,
      threatChecklist: seed.threatChecklist,
    });
  }
}

export const storageService = new StorageService();
