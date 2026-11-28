import type {
  ApiResponse,
  ImageAnalysis,
  InvestigationCase,
  PotentialMatch,
  ReferenceRecord,
  ThreatChecklistItem,
} from '@/src/types';
import { generateId } from '@/src/utils/id';
import { storageService } from './storage.service';

export class MockApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 503) {
    super(message);
    this.name = 'MockApiError';
    this.statusCode = statusCode;
  }
}

class MockApiClient {
  private async simulateNetwork(): Promise<void> {
    const prefs = storageService.getPreferences();
    const isOffline = !navigator.onLine || prefs.simulateOffline;
    if (isOffline) {
      throw new MockApiError('Network unavailable: client operating in offline mode.', 0);
    }

    const jitter = Math.floor(Math.random() * 90);
    const delay = Math.max(80, prefs.apiLatencyMs + jitter);
    await new Promise((resolve) => setTimeout(resolve, delay));

    if (prefs.simulateApiErrors) {
      throw new MockApiError('503 Service Unavailable: simulated backend sync timeout.', 503);
    }
  }

  private wrap<T>(data: T): ApiResponse<T> {
    return {
      data,
      timestamp: new Date().toISOString(),
      requestId: generateId('req'),
    };
  }

  async syncAnalysis(analysis: ImageAnalysis): Promise<ApiResponse<ImageAnalysis>> {
    await this.simulateNetwork();
    const snapshot = storageService.getRemoteSnapshot();
    const synced: ImageAnalysis = { ...analysis, syncState: 'synced' };
    const exists = snapshot.analyses.some((a) => a.id === analysis.id);
    snapshot.analyses = exists
      ? snapshot.analyses.map((a) => (a.id === analysis.id ? synced : a))
      : [synced, ...snapshot.analyses];
    storageService.saveRemoteSnapshot(snapshot);
    return this.wrap(synced);
  }

  async syncReference(ref: ReferenceRecord): Promise<ApiResponse<ReferenceRecord>> {
    await this.simulateNetwork();
    const snapshot = storageService.getRemoteSnapshot();
    const synced: ReferenceRecord = { ...ref, syncState: 'synced' };
    const exists = snapshot.references.some((r) => r.id === ref.id);
    snapshot.references = exists
      ? snapshot.references.map((r) => (r.id === ref.id ? synced : r))
      : [synced, ...snapshot.references];
    storageService.saveRemoteSnapshot(snapshot);
    return this.wrap(synced);
  }

  async deleteReference(refId: string): Promise<ApiResponse<{ id: string }>> {
    await this.simulateNetwork();
    const snapshot = storageService.getRemoteSnapshot();
    snapshot.references = snapshot.references.filter((r) => r.id !== refId);
    storageService.saveRemoteSnapshot(snapshot);
    return this.wrap({ id: refId });
  }

  async syncMatchReview(match: PotentialMatch): Promise<ApiResponse<PotentialMatch>> {
    await this.simulateNetwork();
    const snapshot = storageService.getRemoteSnapshot();
    const synced: PotentialMatch = { ...match, syncState: 'synced' };
    const exists = snapshot.matches.some((m) => m.id === match.id);
    snapshot.matches = exists
      ? snapshot.matches.map((m) => (m.id === match.id ? synced : m))
      : [synced, ...snapshot.matches];
    storageService.saveRemoteSnapshot(snapshot);
    return this.wrap(synced);
  }

  async syncCase(item: InvestigationCase): Promise<ApiResponse<InvestigationCase>> {
    await this.simulateNetwork();
    const snapshot = storageService.getRemoteSnapshot();
    const synced: InvestigationCase = { ...item, syncState: 'synced' };
    const exists = snapshot.cases.some((c) => c.id === item.id);
    snapshot.cases = exists
      ? snapshot.cases.map((c) => (c.id === item.id ? synced : c))
      : [synced, ...snapshot.cases];
    storageService.saveRemoteSnapshot(snapshot);
    return this.wrap(synced);
  }

  async syncThreatChecklist(item: ThreatChecklistItem): Promise<ApiResponse<ThreatChecklistItem>> {
    await this.simulateNetwork();
    const snapshot = storageService.getRemoteSnapshot();
    const exists = snapshot.threatChecklist.some((t) => t.id === item.id);
    snapshot.threatChecklist = exists
      ? snapshot.threatChecklist.map((t) => (t.id === item.id ? item : t))
      : [item, ...snapshot.threatChecklist];
    storageService.saveRemoteSnapshot(snapshot);
    return this.wrap(item);
  }
}

export const mockApiClient = new MockApiClient();
