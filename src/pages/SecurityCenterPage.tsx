import { useState } from 'react';
import { Check, ShieldAlert } from 'lucide-react';
import type { ThreatChecklistItem, ThreatCheckStatus } from '@/src/types';
import { useSyncQueue } from '@/src/hooks/useSyncQueue';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { formatDateTime } from '@/src/utils/date';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Label } from '@/src/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import { Textarea } from '@/src/components/ui/textarea';
import { PolicyBanner } from '@/src/components/common/PolicyBanner';
import { ThreatStatusLabel } from '@/src/components/common/StatusText';

export function SecurityCenterPage() {
  const {
    securityEvents,
    threatChecklist,
    currentRole,
    can,
    acknowledgeSecurityEvent,
    updateThreatChecklistItem,
  } = useWorkspace();
  const { counts } = useSyncQueue();

  const [editingItem, setEditingItem] = useState<ThreatChecklistItem | null>(null);
  const [statusDraft, setStatusDraft] = useState<ThreatCheckStatus>('Verified');
  const [notesDraft, setNotesDraft] = useState('');

  if (!can('view_security_events')) {
    return (
      <div className="space-y-4">
        <PolicyBanner />
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Security Center Restricted</CardTitle>
            <CardDescription>
              Security telemetry and threat model administration are restricted to the Administrator role (current role: {currentRole}).
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const failedLogins = securityEvents.filter((e) => e.type === 'Failed Login Attempt').length;
  const exportEvents = securityEvents.filter((e) => e.type === 'Export Event').length;
  const dbWarnings = securityEvents.filter((e) => e.type === 'Database Warning').length;
  const storageWarnings = securityEvents.filter((e) => e.type === 'Storage Warning').length;
  const apiErrors = securityEvents.filter((e) => e.type === 'API Error').length;

  const summaryCards = [
    { label: 'Failed Login Attempts', value: failedLogins, alert: failedLogins > 0 },
    { label: 'Export Events', value: exportEvents, alert: false },
    { label: 'Sync Failures', value: counts.failed, alert: counts.failed > 0 },
    { label: 'Database Warnings', value: dbWarnings, alert: dbWarnings > 0 },
    { label: 'Storage Warnings', value: storageWarnings, alert: false },
    { label: 'API Errors', value: apiErrors, alert: apiErrors > 0 },
  ];

  return (
    <div className="space-y-4">
      <PolicyBanner />

      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">Security Center</h1>
        <p className="text-xs text-muted-foreground">
          Monitor local security events, upload validation blocks, and administrator threat model controls.
        </p>
      </div>

      {/* 6 Security Dashboard Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {summaryCards.map((c) => (
          <Card key={c.label}>
            <CardContent className="p-3.5">
              <div className="text-[11px] text-muted-foreground truncate">{c.label}</div>
              <div
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  c.alert ? 'text-amber-600 dark:text-amber-400' : 'text-foreground'
                }`}
              >
                {c.value}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        {/* Threat Model Checklist (14 required controls) */}
        <Card className="lg:col-span-7">
          <CardHeader className="py-3.5 px-4 border-b border-border">
            <CardTitle className="text-sm">Threat Model Checklist ({threatChecklist.length} Controls)</CardTitle>
            <CardDescription className="text-xs">
              Administrators can review and update verification status for every security safeguard.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-border">
            {threatChecklist.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3 px-4 py-3 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">{item.controlName}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {item.category}
                    </span>
                  </div>
                  <p className="text-muted-foreground">{item.description}</p>
                  <div className="text-[11px] text-muted-foreground">
                    Reviewed by {item.lastReviewedBy} · {formatDateTime(item.lastReviewedAt)}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <ThreatStatusLabel status={item.status} />
                  {can('configure_system') && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      onClick={() => {
                        setEditingItem(item);
                        setStatusDraft(item.status);
                        setNotesDraft(item.notes);
                      }}
                    >
                      Review
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Security Events Timeline */}
        <Card className="lg:col-span-5">
          <CardHeader className="py-3.5 px-4 border-b border-border">
            <CardTitle className="text-sm">Security Events Timeline</CardTitle>
            <CardDescription className="text-xs">
              Upload validation blocks, exports, and session alerts
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-border">
            {securityEvents.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                No security events recorded.
              </div>
            ) : (
              securityEvents.map((ev) => (
                <div key={ev.id} className="p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <ShieldAlert
                        className={`h-3.5 w-3.5 ${
                          ev.severity === 'Warning' || ev.severity === 'Critical'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-primary'
                        }`}
                      />
                      <span>{ev.type}</span>
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {formatDateTime(ev.timestamp)}
                    </span>
                  </div>
                  <p className="text-muted-foreground">{ev.message}</p>
                  <div className="flex items-center justify-between pt-1 text-[11px]">
                    <span className="text-muted-foreground">
                      {ev.actorName} · {ev.source}
                    </span>
                    {ev.acknowledged ? (
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                        Acknowledged
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-2 text-[11px]"
                        onClick={() => acknowledgeSecurityEvent(ev.id)}
                      >
                        <Check className="h-3 w-3" />
                        <span>Acknowledge</span>
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Review Checklist Item Dialog */}
      <Dialog
        open={Boolean(editingItem)}
        onOpenChange={(open) => {
          if (!open) setEditingItem(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Review Security Control</DialogTitle>
            <DialogDescription>{editingItem?.controlName}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Control Status</Label>
              <Select
                value={statusDraft}
                onValueChange={(v) => setStatusDraft(v as ThreatCheckStatus)}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Verified">Verified</SelectItem>
                  <SelectItem value="Review Required">Review Required</SelectItem>
                  <SelectItem value="Attention Needed">Attention Needed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Verification Notes</Label>
              <Textarea
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                rows={3}
                className="text-xs"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingItem(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (editingItem) {
                  updateThreatChecklistItem(editingItem.id, statusDraft, notesDraft);
                  setEditingItem(null);
                }
              }}
            >
              Save Control Review
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
