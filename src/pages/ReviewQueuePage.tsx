import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  FileQuestion,
  Save,
  ShieldAlert,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { toast } from 'sonner';
import type { ReviewDecisionStatus } from '@/src/types';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { formatDateTime } from '@/src/utils/date';
import { cn } from '@/src/utils/cn';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Label } from '@/src/components/ui/label';
import { Textarea } from '@/src/components/ui/textarea';
import { AiAdvisoryBanner, PolicyBanner } from '@/src/components/common/PolicyBanner';
import { ResizableSplitPane } from '@/src/components/common/ResizableSplitPane';
import { ReviewDecisionLabel, RiskLevelLabel } from '@/src/components/common/StatusText';

export function ReviewQueuePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { matches, currentRole, can, submitMatchDecision } = useWorkspace();

  const [selectedMatchId, setSelectedMatchId] = useState<string>(() => {
    return searchParams.get('match') ?? matches[0]?.id ?? '';
  });
  const [selectedDecision, setSelectedDecision] = useState<ReviewDecisionStatus>('Pending');
  const [notes, setNotes] = useState('');
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    const paramId = searchParams.get('match');
    if (paramId && matches.some((m) => m.id === paramId)) {
      setSelectedMatchId(paramId);
    } else if (!selectedMatchId && matches[0]) {
      setSelectedMatchId(matches[0].id);
    }
  }, [searchParams, matches, selectedMatchId]);

  const activeMatch = useMemo(
    () => matches.find((m) => m.id === selectedMatchId) ?? matches[0] ?? null,
    [matches, selectedMatchId],
  );

  useEffect(() => {
    if (activeMatch) {
      setSelectedDecision(
        activeMatch.reviewStatus === 'Pending' ? 'Not Duplicate' : activeMatch.reviewStatus,
      );
      setNotes(activeMatch.reviewerNotes || '');
    }
  }, [activeMatch]);

  if (!activeMatch) {
    return (
      <div className="space-y-4">
        <PolicyBanner />
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Review Queue Empty</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            No potential match pairs are currently queued for human review.
          </CardContent>
        </Card>
      </div>
    );
  }

  const alreadyReviewed =
    activeMatch.reviewStatus === 'Confirmed Duplicate' ||
    activeMatch.reviewStatus === 'Not Duplicate';
  const isOverrideFlow = alreadyReviewed && can('override_decisions');
  const canEditDecision =
    can('review_matches') && (!alreadyReviewed || can('override_decisions'));

  const handleSaveDecision = (overrideDecision?: ReviewDecisionStatus) => {
    const decisionToSave = overrideDecision ?? selectedDecision;
    if (decisionToSave === 'Pending') {
      toast.error('Select a concrete review decision before saving.');
      return;
    }
    if (!notes.trim()) {
      toast.error('Reviewer notes are mandatory for every decision.');
      return;
    }
    if (decisionToSave === 'Escalated' && !can('escalate_records') && !can('review_matches')) {
      toast.error('Active role lacks escalation permissions.');
      return;
    }
    submitMatchDecision(activeMatch.id, decisionToSave, notes, isOverrideFlow);
  };

  return (
    <div className="space-y-4">
      <PolicyBanner />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Human Review Queue — Side-by-Side Comparison
          </h1>
          <p className="text-xs text-muted-foreground">
            Compare candidate and reference images, inspect hash &amp; metadata findings, and record mandatory reviewer notes.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setZoomed((z) => !z)}
        >
          {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
          <span>{zoomed ? 'Reset Zoom' : 'Inspect 1.5×'}</span>
        </Button>
      </div>

      {/* Match Queue Selector Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {matches.map((m) => {
          const active = m.id === activeMatch.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setSelectedMatchId(m.id);
                setSearchParams({ match: m.id });
              }}
              className={cn(
                'flex items-center gap-2 rounded border px-3 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                active
                  ? 'border-primary bg-primary/10 text-foreground font-semibold'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              <span className="font-mono tabular-nums">{m.matchCode}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{m.similarityScore}%</span>
              <span aria-hidden="true">·</span>
              <ReviewDecisionLabel status={m.reviewStatus} />
            </button>
          );
        })}
      </div>

      {/* Resizable Multi-Panel Desktop Comparison Workbench */}
      <ResizableSplitPane
        initialLeftPercent={55}
        left={
          <div className="p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <div>
                <div className="text-xs font-semibold text-foreground">
                  Visual &amp; Hash Side-by-Side Comparison
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Similarity Score:{' '}
                  <span className="font-mono font-semibold text-primary tabular-nums">
                    {activeMatch.similarityScore}%
                  </span>{' '}
                  ({activeMatch.hammingDistance}-bit dHash distance) · Similarity is not identity
                </div>
              </div>
              <RiskLevelLabel level={activeMatch.riskLevel} />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">Candidate Image</span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {activeMatch.matchCode}
                  </span>
                </div>
                <div className="overflow-hidden rounded border border-border bg-muted aspect-square">
                  <img
                    src={activeMatch.candidateImageUrl}
                    alt={activeMatch.candidateFileName}
                    referrerPolicy="no-referrer"
                    className={cn(
                      'h-full w-full object-cover transition-transform duration-150',
                      zoomed && 'scale-150',
                    )}
                  />
                </div>
                <div className="text-[11px] text-muted-foreground space-y-0.5">
                  <div className="truncate font-medium text-foreground">
                    {activeMatch.candidateFileName}
                  </div>
                  <div className="font-mono tabular-nums truncate">
                    pHash: {activeMatch.candidatePhash}
                  </div>
                  <div className="font-mono tabular-nums truncate">
                    SHA256: {activeMatch.candidateSha256.slice(0, 20)}…
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">Reference Image</span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {activeMatch.referenceId}
                  </span>
                </div>
                <div className="overflow-hidden rounded border border-border bg-muted aspect-square">
                  <img
                    src={activeMatch.referenceImageUrl}
                    alt={activeMatch.referenceId}
                    referrerPolicy="no-referrer"
                    className={cn(
                      'h-full w-full object-cover transition-transform duration-150',
                      zoomed && 'scale-150',
                    )}
                  />
                </div>
                <div className="text-[11px] text-muted-foreground space-y-0.5">
                  <div className="truncate font-medium text-foreground">
                    Collection Record {activeMatch.referenceId}
                  </div>
                  <div className="font-mono tabular-nums truncate">
                    pHash: {activeMatch.referencePhash}
                  </div>
                  <div className="font-mono tabular-nums truncate">
                    SHA256: {activeMatch.referenceSha256.slice(0, 20)}…
                  </div>
                </div>
              </div>
            </div>
          </div>
        }
        right={
          <div className="p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <div>
                <div className="text-xs font-semibold text-foreground">
                  Technical Findings &amp; Human Determination
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Current Status: <ReviewDecisionLabel status={activeMatch.reviewStatus} />
                </div>
              </div>
              {isOverrideFlow && (
                <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                  Senior Override Enabled
                </span>
              )}
            </div>

            <AiAdvisoryBanner />

            <div className="space-y-2.5 text-xs">
              <div className="rounded border border-border p-2.5">
                <div className="font-semibold text-foreground mb-0.5">Hash Findings</div>
                <p className="text-muted-foreground">{activeMatch.hashFindings}</p>
              </div>
              <div className="rounded border border-border p-2.5">
                <div className="font-semibold text-foreground mb-0.5">Metadata Findings</div>
                <p className="text-muted-foreground">{activeMatch.metadataFindings}</p>
              </div>
              <div className="rounded border border-border p-2.5">
                <div className="font-semibold text-foreground mb-0.5">AI Findings (Advisory Only)</div>
                <p className="text-muted-foreground">{activeMatch.aiFindings}</p>
              </div>
            </div>

            {/* Decision Buttons & Mandatory Notes */}
            <div className="border-t border-border pt-3 space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="review-notes" className="text-xs">
                  Reviewer Notes <span className="text-destructive">* Required for all decisions</span>
                </Label>
                <Textarea
                  id="review-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={!canEditDecision}
                  placeholder="Document visual observations, batch context, and justification..."
                  rows={3}
                  className="text-xs"
                />
              </div>

              {!canEditDecision ? (
                <div className="rounded border border-border bg-muted/40 p-2.5 text-xs text-muted-foreground">
                  {currentRole === 'Viewer'
                    ? 'Viewer role is read-only. Switch to Reviewer or Senior Reviewer to record decisions.'
                    : 'This record already has a finalized decision. Senior Reviewer permission is required to override.'}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={selectedDecision === 'Confirmed Duplicate' ? 'default' : 'outline'}
                      onClick={() => setSelectedDecision('Confirmed Duplicate')}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Confirmed Duplicate</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={selectedDecision === 'Not Duplicate' ? 'default' : 'outline'}
                      onClick={() => setSelectedDecision('Not Duplicate')}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Not Duplicate</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={selectedDecision === 'Needs More Information' ? 'default' : 'outline'}
                      onClick={() => setSelectedDecision('Needs More Information')}
                    >
                      <FileQuestion className="h-3.5 w-3.5" />
                      <span>Needs More Information</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={selectedDecision === 'Escalated' ? 'destructive' : 'outline'}
                      onClick={() => setSelectedDecision('Escalated')}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      <span>Escalate</span>
                    </Button>
                  </div>

                  <Button
                    type="button"
                    className="w-full"
                    disabled={!notes.trim() || selectedDecision === 'Pending'}
                    onClick={() => handleSaveDecision()}
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{isOverrideFlow ? 'Override & Save Decision' : 'Save Decision'}</span>
                  </Button>
                </>
              )}
            </div>

            {/* Decision History */}
            {activeMatch.decisionHistory.length > 0 && (
              <div className="border-t border-border pt-3 space-y-2">
                <div className="text-xs font-semibold text-foreground">Decision Audit Trail</div>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {activeMatch.decisionHistory.map((d) => (
                    <div key={d.id} className="rounded border border-border bg-muted/20 p-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-foreground">
                          {d.decision} {d.isOverride ? '(Senior Override)' : ''}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                          {formatDateTime(d.decidedAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-muted-foreground">{d.notes}</p>
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        By {d.reviewerName} ({d.reviewerRole})
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        }
      />
    </div>
  );
}
