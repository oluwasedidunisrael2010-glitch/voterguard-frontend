import { syncQueueService } from '@/src/services/syncQueue.service';
import type { SyncActionType, SyncEntityType } from '@/src/types';

export interface ApiClientConfig {
  baseUrl: string;
  aiServiceUrl: string;
  timeoutMs: number;
  maxRetries: number;
}

export interface ApiRequestOptions extends RequestInit {
  service?: 'backend' | 'ai';
  offlineQueueFallback?: {
    entityType: SyncEntityType;
    entityId: string;
    entityLabel: string;
    action: SyncActionType;
    payload: Record<string, unknown>;
  };
}

export type RequestInterceptor = (
  url: string,
  init: RequestInit,
) => Promise<{ url: string; init: RequestInit }> | { url: string; init: RequestInit };

export class ApiIntegrationError extends Error {
  status: number;
  queuedOffline: boolean;

  constructor(message: string, status = 0, queuedOffline = false) {
    super(message);
    this.name = 'ApiIntegrationError';
    this.status = status;
    this.queuedOffline = queuedOffline;
  }
}

/**
 * Abstraction layer for future FastAPI backend and Tauri IPC integration.
 * - Reads endpoint URLs from Vite environment variables (no hardcoded production URLs).
 * - Holds bearer token placeholder strictly in JavaScript memory (never localStorage).
 */
class SecureApiClient {
  private inMemoryAccessToken: string | null = null;
  private interceptors: RequestInterceptor[] = [];
  private config: ApiClientConfig = {
    baseUrl: import.meta.env.VITE_API_BASE_URL || '',
    aiServiceUrl: import.meta.env.VITE_AI_SERVICE_URL || '',
    timeoutMs: 8000,
    maxRetries: 2,
  };

  constructor() {
    // Default security & correlation interceptor
    this.addRequestInterceptor((url, init) => {
      const headers = new Headers(init.headers);
      if (!headers.has('Content-Type') && !(init.body instanceof FormData)) {
        headers.set('Content-Type', 'application/json');
      }
      headers.set('X-Client-App', 'VoterGuard-Desktop');
      if (this.inMemoryAccessToken) {
        headers.set('Authorization', `Bearer ${this.inMemoryAccessToken}`);
      }
      return { url, init: { ...init, headers } };
    });
  }

  configure(partial: Partial<ApiClientConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  getConfig(): ApiClientConfig {
    return { ...this.config };
  }

  setInMemoryToken(token: string | null): void {
    this.inMemoryAccessToken = token;
  }

  hasInMemoryToken(): boolean {
    return Boolean(this.inMemoryAccessToken);
  }

  addRequestInterceptor(interceptor: RequestInterceptor): () => void {
    this.interceptors.push(interceptor);
    return () => {
      this.interceptors = this.interceptors.filter((fn) => fn !== interceptor);
    };
  }

  private resolveTargetUrl(path: string, service: 'backend' | 'ai'): string {
    const base = service === 'ai' ? this.config.aiServiceUrl : this.config.baseUrl;
    if (!base) return '';
    return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
  }

  async request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    const service = options.service ?? 'backend';
    const targetUrl = this.resolveTargetUrl(path, service);

    // When backend URL is not yet configured or browser is offline, route cleanly to local/offline queue
    if (!targetUrl || !navigator.onLine) {
      if (options.offlineQueueFallback) {
        syncQueueService.enqueue(options.offlineQueueFallback);
        throw new ApiIntegrationError(
          'Operating in offline-first local mode; action queued for future sync.',
          0,
          true,
        );
      }
      throw new ApiIntegrationError(
        targetUrl ? 'Client is offline.' : 'Backend integration URL not configured (running local-first).',
        0,
        false,
      );
    }

    let reqUrl = targetUrl;
    let reqInit: RequestInit = { ...options };
    for (const interceptor of this.interceptors) {
      const next = await interceptor(reqUrl, reqInit);
      reqUrl = next.url;
      reqInit = next.init;
    }

    let lastError: unknown;
    for (let attempt = 0; attempt <= this.config.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), this.config.timeoutMs);
      try {
        const res = await fetch(reqUrl, { ...reqInit, signal: controller.signal });
        window.clearTimeout(timer);
        if (!res.ok) {
          throw new ApiIntegrationError(`HTTP ${res.status} ${res.statusText}`, res.status);
        }
        return (await res.json()) as T;
      } catch (err) {
        window.clearTimeout(timer);
        lastError = err;
        if (attempt < this.config.maxRetries) {
          await new Promise((r) => setTimeout(r, 250 * 2 ** attempt));
        }
      }
    }

    if (options.offlineQueueFallback) {
      syncQueueService.enqueue(options.offlineQueueFallback);
      throw new ApiIntegrationError(
        lastError instanceof Error ? lastError.message : 'API request failed; queued offline.',
        503,
        true,
      );
    }

    throw lastError instanceof Error
      ? lastError
      : new ApiIntegrationError('API request failed.');
  }
}

export const apiClient = new SecureApiClient();
