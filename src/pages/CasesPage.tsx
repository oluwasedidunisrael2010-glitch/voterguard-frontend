import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Briefcase, Plus, Send } from 'lucide-react';
import type { CasePriority, CaseStatus } from '@/src/types';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { formatDateTime } from '@/src/utils/date';
import { cn } from '@/src/utils/cn';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { Textarea } from '@/src/components/ui/textarea';
import { PolicyBanner } from '@/src/components/common/PolicyBanner';
import { ResizableSplitPane } from '@/src/components/common/ResizableSplitPane';
import { CaseStatusLabel, ReviewDecisionLabel } from '@/src/components/common/StatusText';

const CASE_STATUSES: CaseStatus[] = ['Open', 'Pending Review', 'Escalated', 'Resolved', 'Closed'];

export function CasesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    cases,
    analyses,
    matches,
    auditLogs,
    operators,
    can,
    createInvestigationCase,
    updateCaseStatus,
    addCaseNote,
    addCaseEvidence,
  } = useWorkspace();

  const [selectedCaseId, setSelectedCaseId] = useState<string>(() => {
    return searchParams.get('case') ?? cases[0]?.id ?? '';
  });
  const [statusFilter, setStatusFilter] = useState<CaseStatus | 'all'>('all');
  const [newCaseOpen, setNewCaseOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newJurisdiction, setNewJurisdiction] = useState('District 04');
  const [newPriority, setNewPriority] = useState<CasePriority>('Elevated');
  const [newSummary, setNewSummary] = useState('');

  const [noteInput, setNoteInput] = useState('');
  const [evTitle, setEvTitle] = useState('');
  const [evRefCode, setEvRefCode] = useState('');
  const [evSummary, setEvSummary] = useState('');

  useEffect(() => {
    if (searchParams.get('new') === '1' && can('create_investigations')) {
      setNewCaseOpen(true);
    }
    const cParam = searchParams.get('case');
    if (cParam && cases.some((c) => c.id === cParam)) {
      setSelectedCaseId(cParam);
    }
  }, [searchParams, cases, can]);

  const filteredCases = useMemo(() => {
    if (statusFilter === 'all') return cases;
    return cases.filter((c) => c.status === statusFilter);
  }, [cases, statusFilter]);

  const activeCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) ?? filteredCases[0] ?? null,
    [cases, selectedCaseId, filteredCases],
  );

  const associatedAnalyses = useMemo(() => {
    if (!activeCase) return [];
    return analyses.filter(
      (a) => a.caseId === activeCase.id || activeCase.associatedAnalysisIds.includes(a.id),
    );
  }, [activeCase, analyses]);

  const associatedMatches = useMemo(() => {
    if (!activeCase) return [];
    return matches.filter(
      (m) => m.caseId === activeCase.id || activeCase.associatedMatchIds.includes(m.id),
    );
  }, [activeCase, matches]);

  const caseAuditTrail = useMemo(() => {
    if (!activeCase) return [];
    return auditLogs.filter(
      (l) => l.caseId === activeCase.id || l.targetRef === activeCase.caseNumber,
    );
  }, [activeCase, auditLogs]);

  const handleCreateCase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const created = createInvestigationCase({
      title: newTitle,
      summary: newSummary || 'Human-led administrative audit case.',
      jurisdiction: newJurisdiction,
      priority: newPriority,
    });
    setNewCaseOpen(false);
    setNewTitle('');
    setNewSummary('');
    setSelectedCaseId(created.id);
    setSearchParams({ case: created.id });
  };

  return (
    <div className="space-y-4">
      <PolicyBanner />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Investigation Cases
          </h1>
          <p className="text-xs text-muted-foreground">
            Coordinate multi-record audit investigations, attach evidence, and track human review trails.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as CaseStatus | 'all')}>
            <SelectTrigger className="h-8 w-44 text-xs">
              <SelectValue placeholder="All case statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {CASE_STATUSES.map((st) => (
                <SelectItem key={st} value={st}>
                  {st}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {can('create_investigations') && (
            <Button size="sm" onClick={() => setNewCaseOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              <span>New Case</span>
            </Button>
          )}
        </div>
      </div>

      <ResizableSplitPane
        initialLeftPercent={34}
        minLeftPercent={26}
        maxLeftPercent={48}
        left={
          <div className="divide-y divide-border">
            {filteredCases.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                No cases match the selected status filter.
              </div>
            ) : (
              filteredCases.map((c) => {
                const selected = activeCase?.id === c.id;
                const lead = operators.find((op) => op.id === c.leadInvestigatorId);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedCaseId(c.id);
                      setSearchParams({ case: c.id });
                    }}
                    className={cn(
                      'w-full p-3.5 text-left transition-colors cursor-pointer',
                      selected ? 'bg-primary/10' : 'hover:bg-muted/50',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-primary">
                        {c.caseNumber}
                      </span>
                      <CaseStatusLabel status={c.status} />
                    </div>
                    <div className="mt-1 text-sm font-medium text-foreground line-clamp-2">
                      {c.title}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>{c.jurisdiction}</span>
                      <span>{lead?.name ?? 'Investigator'}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        }
        right={
          !activeCase ? (
            <div className="p-10 text-center text-xs text-muted-foreground">
              <Briefcase className="mx-auto h-6 w-6 mb-2 opacity-60" />
              Select an investigation case from the list.
            </div>
          ) : (
            <div className="p-4 space-y-4">
              {/* Case Header */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-border pb-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-mono font-semibold text-primary">
                      {activeCase.caseNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeCase.jurisdiction}</span>
                    <span aria-hidden="true">·</span>
                    <span>Priority: {activeCase.priority}</span>
                  </div>
                  <h2 className="mt-1 text-lg font-semibold text-foreground">{activeCase.title}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">{activeCase.summary}</p>
                </div>

                <div className="shrink-0">
                  {can('manage_cases') ? (
                    <Select
                      value={activeCase.status}
                      onValueChange={(v) => updateCaseStatus(activeCase.id, v as CaseStatus)}
                    >
                      <SelectTrigger className="h-8 w-40 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CASE_STATUSES.map((st) => (
                          <SelectItem key={st} value={st}>
                            {st}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <CaseStatusLabel status={activeCase.status} />
                  )}
                </div>
              </div>

              {/* Case Detail Tabs */}
              <Tabs defaultValue="analyses">
                <TabsList className="w-full justify-start overflow-x-auto">
                  <TabsTrigger value="analyses">
                    Analyses ({associatedAnalyses.length})
                  </TabsTrigger>
                  <TabsTrigger value="matches">
                    Matches ({associatedMatches.length})
                  </TabsTrigger>
                  <TabsTrigger value="evidence">
                    Evidence ({activeCase.evidence.length})
                  </TabsTrigger>
                  <TabsTrigger value="notes">
                    Reviewer Notes ({activeCase.notes.length})
                  </TabsTrigger>
                  <TabsTrigger value="timeline">
                    Timeline ({activeCase.timeline.length})
                  </TabsTrigger>
                  <TabsTrigger value="audit">
                    Audit Trail ({caseAuditTrail.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="analyses" className="space-y-2">
                  {associatedAnalyses.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-4">No associated analyses.</p>
                  ) : (
                    <div className="divide-y divide-border rounded border border-border">
                      {associatedAnalyses.map((a) => (
                        <Link
                          key={a.id}
                          to={`/analyses/${a.id}`}
                          className="flex items-center justify-between gap-3 p-3 hover:bg-muted/50 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <img
                              src={a.imageUrl}
                              alt={a.recordCode}
                              referrerPolicy="no-referrer"
                              className="h-9 w-9 rounded border border-border object-cover"
                            />
                            <div>
                              <div className="font-mono font-semibold text-foreground">
                                {a.recordCode}
                              </div>
                              <div className="text-muted-foreground">{a.fileName}</div>
                            </div>
                          </div>
                          <span className="text-primary font-medium">Inspect →</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="matches" className="space-y-2">
                  {associatedMatches.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-4">No associated match pairs.</p>
                  ) : (
                    <div className="divide-y divide-border rounded border border-border">
                      {associatedMatches.map((m) => (
                        <Link
                          key={m.id}
                          to={`/review-queue?match=${encodeURIComponent(m.id)}`}
                          className="flex items-center justify-between gap-3 p-3 hover:bg-muted/50 text-xs"
                        >
                          <div>
                            <span className="font-mono font-semibold text-foreground">
                              {m.matchCode}
                            </span>{' '}
                            <span className="text-muted-foreground">
                              vs {m.referenceId} ({m.similarityScore}% similarity)
                            </span>
                          </div>
                          <ReviewDecisionLabel status={m.reviewStatus} />
                        </Link>
                      ))}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="evidence" className="space-y-3">
                  <div className="space-y-2">
                    {activeCase.evidence.map((ev) => (
                      <div key={ev.id} className="rounded border border-border p-3 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-foreground">{ev.title}</span>
                          <span className="font-mono text-muted-foreground">
                            {ev.evidenceType} · {ev.referenceCode}
                          </span>
                        </div>
                        <p className="text-muted-foreground">{ev.summary}</p>
                        <div className="text-[11px] text-muted-foreground">
                          Added by {ev.addedByName} · {formatDateTime(ev.addedAt)}
                        </div>
                      </div>
                    ))}
                  </div>

                  {can('manage_cases') && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!evTitle.trim()) return;
                        addCaseEvidence(activeCase.id, {
                          title: evTitle.trim(),
                          evidenceType: 'Reviewer Memo',
                          referenceCode: evRefCode.trim() || activeCase.caseNumber,
                          summary: evSummary.trim() || 'Attached during case review.',
                        });
                        setEvTitle('');
                        setEvRefCode('');
                        setEvSummary('');
                      }}
                      className="rounded border border-border bg-muted/20 p-3 space-y-2"
                    >
                      <div className="text-xs font-semibold text-foreground">Attach Evidence</div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <Input
                          value={evTitle}
                          onChange={(e) => setEvTitle(e.target.value)}
                          placeholder="Evidence title"
                          className="h-8 text-xs"
                        />
                        <Input
                          value={evRefCode}
                          onChange={(e) => setEvRefCode(e.target.value)}
                          placeholder="Reference code (e.g. ANL-2026-101)"
                          className="h-8 text-xs"
                        />
                      </div>
                      <Input
                        value={evSummary}
                        onChange={(e) => setEvSummary(e.target.value)}
                        placeholder="Summary of evidentiary context..."
                        className="h-8 text-xs"
                      />
                      <Button type="submit" size="sm" variant="outline">
                        Attach Evidence Item
                      </Button>
                    </form>
                  )}
                </TabsContent>

                <TabsContent value="notes" className="space-y-3">
                  <div className="space-y-2">
                    {activeCase.notes.map((n) => (
                      <div key={n.id} className="rounded border border-border p-3 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-foreground">
                            {n.authorName} ({n.authorRole})
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                            {formatDateTime(n.createdAt)}
                          </span>
                        </div>
                        <p className="text-foreground/90">{n.body}</p>
                      </div>
                    ))}
                  </div>

                  {can('add_notes') && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!noteInput.trim()) return;
                        addCaseNote(activeCase.id, noteInput);
                        setNoteInput('');
                      }}
                      className="flex items-center gap-2"
                    >
                      <Input
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Add investigator or reviewer note..."
                        className="h-8 text-xs"
                      />
                      <Button type="submit" size="sm" disabled={!noteInput.trim()}>
                        <Send className="h-3.5 w-3.5" />
                        <span>Post</span>
                      </Button>
                    </form>
                  )}
                </TabsContent>

                <TabsContent value="timeline">
                  <div className="divide-y divide-border rounded border border-border">
                    {activeCase.timeline.map((t) => (
                      <div key={t.id} className="flex items-start justify-between gap-3 p-3 text-xs">
                        <div>
                          <div className="font-medium text-foreground">{t.event}</div>
                          <div className="text-muted-foreground">
                            {t.actorName} ({t.actorRole}) · {t.detail}
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
                          {formatDateTime(t.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="audit">
                  <div className="divide-y divide-border rounded border border-border">
                    {caseAuditTrail.length === 0 ? (
                      <p className="p-4 text-xs text-muted-foreground">
                        No audit records linked to this case yet.
                      </p>
                    ) : (
                      caseAuditTrail.map((l) => (
                        <div key={l.id} className="flex items-start justify-between gap-3 p-3 text-xs">
                          <div>
                            <div className="font-medium text-foreground">
                              {l.category} · {l.action}
                            </div>
                            <div className="text-muted-foreground">
                              {l.actorName} · {l.detail}
                            </div>
                          </div>
                          <span className="font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
                            {formatDateTime(l.timestamp)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          )
        }
      />

      {/* Create Case Dialog */}
      <Dialog open={newCaseOpen} onOpenChange={setNewCaseOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Investigation Case</DialogTitle>
            <DialogDescription>
              Cases organize human review across analyses and potential matches.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateCase} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="case-title" className="text-xs">
                Case Title
              </Label>
              <Input
                id="case-title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. District 09 Scanner Recompression Audit"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="case-jur" className="text-xs">
                  Jurisdiction / Batch
                </Label>
                <Input
                  id="case-jur"
                  value={newJurisdiction}
                  onChange={(e) => setNewJurisdiction(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Priority</Label>
                <Select value={newPriority} onValueChange={(v) => setNewPriority(v as CasePriority)}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Routine">Routine</SelectItem>
                    <SelectItem value="Elevated">Elevated</SelectItem>
                    <SelectItem value="High">High</SelectItem>
                    <SelectItem value="Urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="case-sum" className="text-xs">
                Summary
              </Label>
              <Textarea
                id="case-sum"
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                rows={3}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewCaseOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!newTitle.trim()}>
                Open Case
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
