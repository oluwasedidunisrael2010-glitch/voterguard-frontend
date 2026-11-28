import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { ALL_ROLES, ROLE_DESCRIPTIONS, type UserRole } from '@/src/types';
import { useSyncQueue } from '@/src/hooks/useSyncQueue';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { storageService, type VoterGuardBundle } from '@/src/services/storage.service';
import { formatDateTime } from '@/src/utils/date';
import { exportJsonFile } from '@/src/utils/format';
import { Avatar } from '@/src/components/ui/avatar';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import { Switch } from '@/src/components/ui/switch';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { PolicyBanner } from '@/src/components/common/PolicyBanner';

export function SettingsPage() {
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const {
    analyses,
    references,
    matches,
    cases,
    operators,
    preferences,
    network,
    currentRole,
    can,
    updatePreferences,
    updateOperatorRole,
    switchOperator,
    createBackupSnapshot,
    restoreBackupSnapshot,
    deleteAllLocalData,
    resetWorkspaceData,
  } = useWorkspace();
  const { counts } = useSyncQueue();

  const [backendUrlDraft, setBackendUrlDraft] = useState(preferences.backendUrl);
  const [aiUrlDraft, setAiUrlDraft] = useState(preferences.aiServiceUrl);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const storageKb = (storageService.getStorageUsageBytes() / 1024).toFixed(1);
  const totalStoredRecords = analyses.length + references.length + matches.length + cases.length;
  const totalStoredImages = analyses.length + references.length;

  const handleSaveUrls = (e: React.FormEvent) => {
    e.preventDefault();
    updatePreferences({
      backendUrl: backendUrlDraft.trim(),
      aiServiceUrl: aiUrlDraft.trim(),
    });
    toast.success('Integration endpoint settings saved locally.');
  };

  const handleBackupDownload = () => {
    const snapshot = createBackupSnapshot();
    exportJsonFile(`voterguard-backup-${new Date().toISOString().slice(0, 10)}.json`, snapshot);
    toast.success('Full VoterGuard local backup exported.');
  };

  const handleRestoreFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { data?: Partial<VoterGuardBundle> };
      const bundle = parsed.data ?? (parsed as Partial<VoterGuardBundle>);
      const ok = restoreBackupSnapshot(bundle);
      if (!ok) {
        toast.error('Backup file format not recognized.');
      }
    } catch {
      toast.error('Unable to parse backup JSON file.');
    }
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <PolicyBanner />

      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          System Settings &amp; Privacy Governance
        </h1>
        <p className="text-xs text-muted-foreground">
          Configure integration endpoints, offline storage, backup/restore, RBAC roles, and desktop display density.
        </p>
      </div>

      {/* System Status Summary */}
      <Card>
        <CardHeader className="py-3.5 px-4 border-b border-border">
          <CardTitle className="text-sm">Infrastructure &amp; Endpoint Status</CardTitle>
          <CardDescription className="text-xs">
            Ready for Tauri desktop wrapper and FastAPI microservice integration
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded border border-border p-3">
              <div className="text-muted-foreground">Database Status</div>
              <div className="mt-1 font-semibold text-emerald-600 dark:text-emerald-400">
                Local DB Ready
              </div>
            </div>
            <div className="rounded border border-border p-3">
              <div className="text-muted-foreground">API Status</div>
              <div className="mt-1 font-semibold text-foreground">
                {preferences.backendUrl ? 'Endpoint Configured' : 'Offline-First Local Mode'}
              </div>
            </div>
            <div className="rounded border border-border p-3">
              <div className="text-muted-foreground">Sync Status</div>
              <div className="mt-1 font-semibold text-foreground tabular-nums">
                {preferences.syncPaused
                  ? 'Paused'
                  : network.isOnline
                    ? `${counts.actionable} queued`
                    : 'Offline Queuing'}
              </div>
            </div>
            <div className="rounded border border-border p-3">
              <div className="text-muted-foreground">Local Storage Usage</div>
              <div className="mt-1 font-mono font-semibold text-foreground tabular-nums">
                {storageKb} KB
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveUrls} className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-border pt-4">
            <div className="space-y-1">
              <Label htmlFor="cfg-backend" className="text-xs">
                Backend URL (FastAPI / VITE_API_BASE_URL)
              </Label>
              <Input
                id="cfg-backend"
                value={backendUrlDraft}
                onChange={(e) => setBackendUrlDraft(e.target.value)}
                disabled={!can('manage_integrations')}
                placeholder="Configured via VITE_API_BASE_URL"
                className="h-8 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="cfg-ai" className="text-xs">
                AI Service URL (VITE_AI_SERVICE_URL)
              </Label>
              <Input
                id="cfg-ai"
                value={aiUrlDraft}
                onChange={(e) => setAiUrlDraft(e.target.value)}
                disabled={!can('manage_integrations')}
                placeholder="Configured via VITE_AI_SERVICE_URL"
                className="h-8 text-xs font-mono"
              />
            </div>
            {can('manage_integrations') && (
              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit" size="sm">
                  Save Endpoint Configuration
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Privacy & Backup Dashboard */}
      <Card>
        <CardHeader className="py-3.5 px-4 border-b border-border">
          <CardTitle className="text-sm">Privacy &amp; Data Retention Dashboard</CardTitle>
          <CardDescription className="text-xs">
            Use only authorized or synthetic test data. Local records are never deleted automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
            <div className="rounded border border-border p-2.5">
              <div className="text-muted-foreground">Stored Records</div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums">
                {totalStoredRecords}
              </div>
            </div>
            <div className="rounded border border-border p-2.5">
              <div className="text-muted-foreground">Stored Images</div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums">
                {totalStoredImages}
              </div>
            </div>
            <div className="rounded border border-border p-2.5">
              <div className="text-muted-foreground">Database Size</div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums">
                {storageKb} KB
              </div>
            </div>
            <div className="rounded border border-border p-2.5">
              <div className="text-muted-foreground">Last Backup</div>
              <div className="mt-1 font-mono text-[11px] font-medium tabular-nums">
                {preferences.lastBackupAt ? formatDateTime(preferences.lastBackupAt) : 'Not backed up'}
              </div>
            </div>
            <div className="rounded border border-border p-2.5">
              <div className="text-muted-foreground">Last Sync</div>
              <div className="mt-1 font-mono text-[11px] font-medium tabular-nums">
                {formatDateTime(storageService.getLastSyncedAt())}
              </div>
            </div>
            <div className="rounded border border-border p-2.5">
              <div className="text-muted-foreground">Retention Status</div>
              <div className="mt-1 text-xs font-semibold text-foreground tabular-nums">
                {preferences.retentionDays}-Day Policy
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <Button variant="outline" size="sm" onClick={handleBackupDownload}>
              <Download className="h-3.5 w-3.5" />
              <span>Backup / Data Export</span>
            </Button>

            {can('configure_system') && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => restoreInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Restore Backup</span>
                </Button>
                <input
                  ref={restoreInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleRestoreFile(f);
                  }}
                />

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmResetOpen(true)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restore Sample Dataset</span>
                </Button>

                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setConfirmClearOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Data Deletion</span>
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Role Management & RBAC Matrix */}
      <Card>
        <CardHeader className="py-3.5 px-4 border-b border-border">
          <CardTitle className="text-sm">Role-Based Access Control (RBAC) Management</CardTitle>
          <CardDescription className="text-xs">
            Active role: {currentRole}. Administrators can assign operator permission tiers.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 space-y-4">
          <div className="divide-y divide-border rounded border border-border">
            {operators.map((op) => (
              <div
                key={op.id}
                className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar src={op.avatarUrl} name={op.name} size="md" />
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground truncate">{op.name}</div>
                    <div className="text-muted-foreground truncate">
                      {op.title} · {op.department}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Select
                    value={op.role}
                    disabled={!can('manage_users')}
                    onValueChange={(v) => updateOperatorRole(op.id, v as UserRole)}
                  >
                    <SelectTrigger className="h-8 w-40 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ALL_ROLES.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Button
                    variant={preferences.activeOperatorId === op.id ? 'default' : 'outline'}
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => switchOperator(op.id)}
                  >
                    {preferences.activeOperatorId === op.id ? 'Active' : 'Use Account'}
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {ALL_ROLES.map((r) => (
              <div key={r} className="rounded border border-border bg-muted/20 p-2.5">
                <div className="font-semibold text-foreground">{r}</div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{ROLE_DESCRIPTIONS[r]}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Display & Application Information */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="py-3.5 px-4 border-b border-border">
            <CardTitle className="text-sm">Desktop Display Preferences</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="set-dark">Dark Mode</Label>
                <p className="text-[11px] text-muted-foreground">High-contrast dark surfaces</p>
              </div>
              <Switch
                id="set-dark"
                checked={preferences.theme === 'dark'}
                onCheckedChange={(checked) =>
                  updatePreferences({ theme: checked ? 'dark' : 'light' })
                }
              />
            </div>
            <div className="flex items-center justify-between border-t border-border pt-3">
              <div>
                <Label htmlFor="set-dense">Dense Data Mode</Label>
                <p className="text-[11px] text-muted-foreground">Compact table row density</p>
              </div>
              <Switch
                id="set-dense"
                checked={preferences.denseDataMode}
                onCheckedChange={(checked) => updatePreferences({ denseDataMode: checked })}
              />
            </div>
            <div className="flex items-center justify-between border-t border-border pt-3">
              <div>
                <Label htmlFor="set-autosync">Auto-Sync on Reconnect</Label>
                <p className="text-[11px] text-muted-foreground">Flush queue automatically when online</p>
              </div>
              <Switch
                id="set-autosync"
                checked={preferences.autoSyncOnReconnect}
                onCheckedChange={(checked) =>
                  updatePreferences({ autoSyncOnReconnect: checked })
                }
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="py-3.5 px-4 border-b border-border">
            <CardTitle className="text-sm">Application Information</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-2 text-xs">
            <div className="flex justify-between border-b border-border pb-1.5">
              <span className="text-muted-foreground">Platform</span>
              <span className="font-medium text-foreground">VoterGuard Desktop Workbench</span>
            </div>
            <div className="flex justify-between border-b border-border pb-1.5">
              <span className="text-muted-foreground">Governance Posture</span>
              <span className="font-medium text-foreground">Advisory Only · Human Review Required</span>
            </div>
            <div className="flex justify-between border-b border-border pb-1.5">
              <span className="text-muted-foreground">Desktop Target</span>
              <span className="font-mono text-foreground">Web / Tauri IPC Compatible</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Backend Target</span>
              <span className="font-mono text-foreground">FastAPI REST + Bearer Interceptor</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        onOpenChange={setConfirmResetOpen}
        title="Restore Synthetic Sample Dataset?"
        description="Restores the baseline synthetic test records, cases, and threat checklist."
        confirmLabel="Restore Sample Data"
        onConfirm={resetWorkspaceData}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        onOpenChange={setConfirmClearOpen}
        title="Delete All Local Workspace Records?"
        description="Removes all locally stored analyses, references, matches, cases, and logs from browser storage."
        confirmLabel="Delete Local Data"
        destructive
        onConfirm={deleteAllLocalData}
      />
    </div>
  );
}
