import { useMemo, useState } from 'react';
import {
  Download,
  GitMerge,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useSyncQueue } from '@/src/hooks/useSyncQueue';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { formatDateTime } from '@/src/utils/date';
import { exportJsonFile } from '@/src/utils/format';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { Label } from '@/src/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/src/components/ui/popover';
import { Switch } from '@/src/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/src/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { PolicyBanner } from '@/src/components/common/PolicyBanner';
import { SyncStatusLabel } from '@/src/components/common/StatusText';

export function SyncCenterPage() {
  const { network, preferences, updatePreferences, syncNow, logAuditEvent } = useWorkspace();
  const {
    operations,
    counts,
    isSyncing,
    lastSyncedAt,
    retryOperation,
    discardOperation,
    resolveConflict,
    simulateConflict,
    clearSynced,
  } = useSyncQueue();

  const [tab, setTab] = useState<'all' | 'actionable' | 'conflicts' | 'synced'>('all');

  const filtered = useMemo(() => {
    if (tab === 'actionable') return operations.filter((op) => op.status !== 'synced');
    if (tab === 'conflicts') return operations.filter((op) => op.status === 'conflict');
    if (tab === 'synced') return operations.filter((op) => op.status === 'synced');
    return operations;
  }, [operations, tab]);

  const handleExportQueue = () => {
    exportJsonFile(`voterguard-sync-queue-${new Date().toISOString().slice(0, 10)}.json`, {
      exportedAt: new Date().toISOString(),
      connectionOnline: network.isOnline,
      syncPaused: preferences.syncPaused,
      operations,
    });
    logAuditEvent({
      category: 'Export',
      action: 'Sync Queue Exported',
      targetRef: `QUEUE-${operations.length}`,
      status: 'Success',
      detail: `Exported ${operations.length} sync queue entries to JSON.`,
    });
    toast.success('Exported sync queue snapshot to JSON.');
  };

  return (
    <div className="space-y-4">
      <PolicyBanner />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">Sync Center</h1>
          <p className="text-xs text-muted-foreground">
            Local-first synchronization pipeline: User Action → Local Database → Sync Queue → Cloud Sync. Local data is never deleted automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => updatePreferences({ syncPaused: !preferences.syncPaused })}
          >
            {preferences.syncPaused ? (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Resume Sync</span>
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Pause Sync</span>
              </>
            )}
          </Button>

          <Button
            variant="outline"
            size="sm"
            disabled={counts.failed === 0 || !network.isOnline || preferences.syncPaused || isSyncing}
            onClick={() => void syncNow(true)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Retry Failed ({counts.failed})</span>
          </Button>

          <Button variant="outline" size="sm" onClick={handleExportQueue}>
            <Download className="h-3.5 w-3.5" />
            <span>Export Queue</span>
          </Button>

          <Button
            size="sm"
            disabled={!network.isOnline || preferences.syncPaused || isSyncing || counts.pending === 0}
            onClick={() => void syncNow(false)}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing…' : 'Sync Now'}</span>
          </Button>
        </div>
      </div>

      {/* 6 Required Status Metrics + Simulation Controls */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardContent className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 xl:grid-cols-6">
            <div>
              <div className="text-[11px] text-muted-foreground">Connection Status</div>
              <div
                className={`mt-1 text-sm font-semibold ${
                  network.isOnline
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {network.isOnline ? 'Online' : 'Offline'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground">Last Sync</div>
              <div className="mt-1 text-xs font-medium text-foreground tabular-nums">
                {formatDateTime(lastSyncedAt)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground">Pending Uploads</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">
                {counts.pendingUploads}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground">Pending Reviews</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">
                {counts.pendingReviews}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground">Failed Syncs</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-destructive">
                {counts.failed}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground">Queue Size</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">
                {counts.actionable}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="sync-sim-offline" className="text-xs font-medium">
                  Simulate Offline Mode
                </Label>
                <p className="text-[11px] text-muted-foreground">Queue all edits locally</p>
              </div>
              <Switch
                id="sync-sim-offline"
                checked={preferences.simulateOffline}
                onCheckedChange={(checked) => updatePreferences({ simulateOffline: checked })}
              />
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border pt-2.5">
              <div>
                <Label htmlFor="sync-sim-err" className="text-xs font-medium">
                  Simulate API Errors (503)
                </Label>
                <p className="text-[11px] text-muted-foreground">Test non-destructive retries</p>
              </div>
              <Switch
                id="sync-sim-err"
                checked={preferences.simulateApiErrors}
                onCheckedChange={(checked) => updatePreferences({ simulateApiErrors: checked })}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Queue Tabs + Clear Completed */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList>
            <TabsTrigger value="all">All ({counts.total})</TabsTrigger>
            <TabsTrigger value="actionable">Actionable ({counts.actionable})</TabsTrigger>
            <TabsTrigger value="conflicts">Conflicts ({counts.conflict})</TabsTrigger>
            <TabsTrigger value="synced">Synced ({counts.synced})</TabsTrigger>
          </TabsList>
        </Tabs>

        <Button
          variant="ghost"
          size="sm"
          disabled={counts.synced === 0}
          onClick={clearSynced}
          className="text-xs"
        >
          Clear Synced History
        </Button>
      </div>

      {/* Sync Operations Table */}
      <div className="rounded-md border border-border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-28">Status</TableHead>
              <TableHead className="w-24">Action</TableHead>
              <TableHead className="min-w-[240px]">Record &amp; Idempotency Key</TableHead>
              <TableHead className="w-20 text-right">Retries</TableHead>
              <TableHead className="w-36">Updated</TableHead>
              <TableHead className="w-24">Payload</TableHead>
              <TableHead className="w-48 text-right">Controls</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">
                  No sync operations in this view.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((op) => (
                <TableRow key={op.id}>
                  <TableCell>
                    <SyncStatusLabel status={op.status} />
                  </TableCell>
                  <TableCell className="font-mono text-xs font-medium text-foreground">
                    {op.action}
                  </TableCell>
                  <TableCell>
                    <div className="text-xs font-medium text-foreground truncate max-w-md">
                      {op.entityLabel}
                    </div>
                    <div className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {op.entityType} · {op.idempotencyKey}
                    </div>
                    {op.lastError && (
                      <div className="mt-0.5 text-[11px] text-destructive">{op.lastError}</div>
                    )}
                    {op.status === 'conflict' && op.conflict && (
                      <div className="mt-1.5 rounded border border-destructive/40 bg-destructive/5 p-2 text-[11px] space-y-1.5">
                        <div className="font-semibold text-destructive">
                          Conflict: {op.conflict.remoteSummary}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-6 px-2 text-[11px]"
                            onClick={() => resolveConflict(op.id, 'keep_local')}
                          >
                            Keep Local
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-6 px-2 text-[11px]"
                            onClick={() => resolveConflict(op.id, 'accept_remote')}
                          >
                            Accept Remote
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-6 px-2 text-[11px]"
                            onClick={() => resolveConflict(op.id, 'merged')}
                          >
                            Mark Merged
                          </Button>
                        </div>
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums text-muted-foreground">
                    {op.retryCount}/{op.maxRetries}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {formatDateTime(op.updatedAt)}
                  </TableCell>
                  <TableCell>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" size="sm" className="h-7 px-2 text-[11px] font-mono">
                          JSON
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent align="start" className="w-80">
                        <pre className="max-h-48 overflow-auto rounded bg-muted p-2 font-mono text-[11px]">
                          {JSON.stringify(op.payload, null, 2)}
                        </pre>
                      </PopoverContent>
                    </Popover>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      {(op.status === 'pending' || op.status === 'failed') && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            disabled={!network.isOnline || isSyncing || preferences.syncPaused}
                            onClick={() => void retryOperation(op.id)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Retry</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="Test conflict resolution"
                            onClick={() => simulateConflict(op.id)}
                          >
                            <GitMerge className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        title="Remove from queue (keeps local data)"
                        onClick={() => discardOperation(op.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
