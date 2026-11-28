import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  Download,
  RefreshCw,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { formatDateTime } from '@/src/utils/date';
import { formatBytes, printAdvisoryPdfReport } from '@/src/utils/format';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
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
import { AiAdvisoryBanner, PolicyBanner } from '@/src/components/common/PolicyBanner';
import { QualityGradeLabel } from '@/src/components/common/StatusText';

export function AnalysisDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    analyses,
    can,
    updateAnalysisNotes,
    rerunAiAssessment,
    createInvestigationCase,
    logAuditEvent,
  } = useWorkspace();

  const analysis = useMemo(() => {
    if (id) {
      return analyses.find((a) => a.id === id) ?? analyses[0] ?? null;
    }
    return analyses[0] ?? null;
  }, [analyses, id]);

  const [notesDraft, setNotesDraft] = useState('');
  const [rerunningAi, setRerunningAi] = useState(false);
  const [compareBaselineId, setCompareBaselineId] = useState<string>('');
  const [showSignalDetails, setShowSignalDetails] = useState(true);

  useEffect(() => {
    if (analysis) {
      setNotesDraft(analysis.reviewerNotes);
      const other = analyses.find((a) => a.id !== analysis.id);
      if (other && !compareBaselineId) {
        setCompareBaselineId(other.id);
      }
    }
  }, [analysis, analyses, compareBaselineId]);

  if (!analysis) {
    return (
      <div className="space-y-4">
        <PolicyBanner />
        <Card>
          <CardHeader>
            <CardTitle>No Analysis Selected</CardTitle>
            <CardDescription>Upload or analyze an image first to inspect its technical dossier.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button size="sm" onClick={() => navigate('/analyze')}>
              Go to Analyze Image
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const comparisonRecord = analyses.find((a) => a.id === compareBaselineId) ?? null;

  const handleExportReport = () => {
    printAdvisoryPdfReport(
      `Analysis Dossier ${analysis.recordCode}`,
      `File: ${analysis.fileName}`,
      [
        {
          heading: 'Cryptographic & Technical Identity',
          rows: [
            ['Record Code', analysis.recordCode],
            ['File Name', analysis.fileName],
            ['SHA-256 Hash', analysis.sha256Hash],
            ['Perceptual Hash (dHash)', analysis.perceptualHash],
            ['Dimensions', `${analysis.width} x ${analysis.height} px`],
            ['File Size', formatBytes(analysis.fileSizeBytes)],
            ['Quality Grade', analysis.quality],
            ['Metadata Availability', analysis.metadataAvailability],
          ],
        },
        {
          heading: 'AI Advisory Summary (Non-Evidentiary)',
          rows: [
            ['Model', `${analysis.aiAssessment.modelName} v${analysis.aiAssessment.modelVersion}`],
            ['Assessment', analysis.aiAssessment.assessment],
            ['Probabilistic Confidence', `${analysis.aiAssessment.confidence}%`],
            ['Limitations', analysis.aiAssessment.limitations],
          ],
        },
        {
          heading: 'Reviewer Notes',
          rows: [['Notes', analysis.reviewerNotes || 'None recorded']],
        },
      ],
    );
    logAuditEvent({
      category: 'Export',
      action: 'Analysis Report Exported',
      targetRef: analysis.recordCode,
      caseId: analysis.caseId,
      status: 'Success',
      detail: 'Generated printable advisory report.',
    });
  };

  const handleOpenInvestigation = () => {
    const created = createInvestigationCase({
      title: `Technical Follow-up: ${analysis.recordCode}`,
      summary: `Opened from Analysis Details for ${analysis.fileName}. Findings require human administrative review.`,
      jurisdiction: 'District Review Desk',
      priority: 'Elevated',
      associatedAnalysisIds: [analysis.id],
    });
    navigate(`/cases?case=${encodeURIComponent(created.id)}`);
  };

  return (
    <div className="space-y-4">
      <PolicyBanner />

      {/* Top Record Switcher & Actions */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              {analysis.recordCode} — {analysis.fileName}
            </h1>
            <p className="text-xs text-muted-foreground tabular-nums">
              Created {formatDateTime(analysis.createdAt)} · Sync: {analysis.syncState}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={analysis.id}
            onValueChange={(nextId) => navigate(`/analyses/${nextId}`)}
          >
            <SelectTrigger className="h-8 w-52 text-xs">
              <SelectValue placeholder="Switch analysis..." />
            </SelectTrigger>
            <SelectContent>
              {analyses.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.recordCode} · {a.fileName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {can('export_reports') && (
            <Button variant="outline" size="sm" onClick={handleExportReport}>
              <Download className="h-3.5 w-3.5" />
              <span>Export Report</span>
            </Button>
          )}

          {can('add_notes') && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => updateAnalysisNotes(analysis.id, notesDraft)}
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Analysis</span>
            </Button>
          )}

          {can('create_investigations') && (
            <Button size="sm" onClick={handleOpenInvestigation}>
              <Briefcase className="h-3.5 w-3.5" />
              <span>Open Investigation</span>
            </Button>
          )}
        </div>
      </div>

      {/* Main Split Dossier */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        {/* Left: Image Preview & Technical Summary */}
        <Card className="lg:col-span-4">
          <CardContent className="p-4 space-y-4">
            <img
              src={analysis.imageUrl}
              alt={analysis.recordCode}
              referrerPolicy="no-referrer"
              className="w-full aspect-square rounded border border-border object-cover bg-muted"
            />

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-border pb-1.5">
                <span className="text-muted-foreground">Dimensions</span>
                <span className="font-mono text-foreground tabular-nums">
                  {analysis.width} × {analysis.height} px
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-border pb-1.5">
                <span className="text-muted-foreground">File Size</span>
                <span className="font-mono text-foreground tabular-nums">
                  {formatBytes(analysis.fileSizeBytes)}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-border pb-1.5">
                <span className="text-muted-foreground">Quality</span>
                <QualityGradeLabel quality={analysis.quality} />
              </div>
              <div className="flex items-center justify-between border-b border-border pb-1.5">
                <span className="text-muted-foreground">Metadata</span>
                <span className="font-medium text-foreground">
                  {analysis.metadataAvailability}
                </span>
              </div>
              <div>
                <div className="text-muted-foreground mb-1">SHA-256 Digest</div>
                <div className="rounded border border-border bg-muted/40 p-2 font-mono text-[11px] break-all text-foreground tabular-nums">
                  {analysis.sha256Hash}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground mb-1">Perceptual Hash (dHash)</div>
                <div className="rounded border border-border bg-muted/40 p-2 font-mono text-[11px] text-primary tabular-nums">
                  {analysis.perceptualHash}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right: 5 Detailed Inspection Tabs */}
        <div className="lg:col-span-8">
          <Tabs defaultValue="overview">
            <TabsList className="w-full justify-start overflow-x-auto">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="integrity">Integrity Checks</TabsTrigger>
              <TabsTrigger value="ai">AI Assessment</TabsTrigger>
              <TabsTrigger value="findings">Findings ({analysis.findings.length})</TabsTrigger>
              <TabsTrigger value="timeline">Timeline ({analysis.timeline.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4">
              <Card>
                <CardHeader className="py-3.5 px-4 border-b border-border">
                  <CardTitle className="text-sm">Analysis Summary &amp; Metadata</CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-4">
                  <div>
                    <div className="text-xs font-medium text-muted-foreground mb-1">
                      Intake Reference Notes
                    </div>
                    <p className="text-sm text-foreground">
                      {analysis.referenceNotes || 'No intake notes recorded.'}
                    </p>
                  </div>

                  <div className="border-t border-border pt-3">
                    <div className="text-xs font-medium text-muted-foreground mb-2">
                      Extracted Container &amp; Header Summary
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                      {Object.entries(analysis.exifSummary).map(([key, value]) => (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-2 rounded border border-border px-2.5 py-1.5"
                        >
                          <span className="text-muted-foreground">{key}</span>
                          <span className="font-mono text-foreground truncate">{value}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-border pt-3 space-y-2">
                    <Label htmlFor="analysis-reviewer-notes" className="text-xs">
                      Reviewer Notes
                    </Label>
                    <Textarea
                      id="analysis-reviewer-notes"
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      disabled={!can('add_notes')}
                      rows={4}
                      placeholder="Document human verification observations..."
                    />
                    {can('add_notes') && (
                      <Button
                        size="sm"
                        onClick={() => updateAnalysisNotes(analysis.id, notesDraft)}
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>Save Reviewer Notes</span>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="integrity">
              <Card>
                <CardHeader className="py-3.5 px-4 border-b border-border">
                  <CardTitle className="text-sm">Container &amp; Integrity Checks</CardTitle>
                  <CardDescription className="text-xs">
                    Deterministic file verification executed offline
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0 divide-y divide-border">
                  {analysis.integrityChecks.map((check) => (
                    <div key={check.id} className="flex items-start justify-between gap-4 p-4">
                      <div>
                        <div className="text-sm font-medium text-foreground">{check.name}</div>
                        <p className="mt-0.5 text-xs text-muted-foreground">{check.detail}</p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 ${
                          check.status === 'Pass'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : check.status === 'Warning'
                              ? 'text-destructive'
                              : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {check.status === 'Pass' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        )}
                        <span>{check.status}</span>
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Dedicated AI Detection Section */}
            <TabsContent value="ai" className="space-y-4">
              <AiAdvisoryBanner />
              <Card>
                <CardHeader className="py-3.5 px-4 border-b border-border flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                  <div>
                    <CardTitle className="text-sm">Probabilistic AI Artifact Assessment</CardTitle>
                    <CardDescription className="text-xs">
                      Evaluates compression and structural artifact probabilities only
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    {can('run_analysis') && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={rerunningAi}
                        onClick={async () => {
                          setRerunningAi(true);
                          await rerunAiAssessment(analysis.id);
                          setRerunningAi(false);
                        }}
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${rerunningAi ? 'animate-spin' : ''}`} />
                        <span>Re-run Assessment</span>
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowSignalDetails((v) => !v)}
                    >
                      {showSignalDetails ? 'Hide Details' : 'View Details'}
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="p-4 space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded border border-border p-3">
                      <div className="text-[11px] text-muted-foreground">Model Name</div>
                      <div className="font-mono text-xs font-semibold text-foreground mt-0.5">
                        {analysis.aiAssessment.modelName} ({analysis.aiAssessment.modelVersion})
                      </div>
                    </div>
                    <div className="rounded border border-border p-3">
                      <div className="text-[11px] text-muted-foreground">Advisory Assessment</div>
                      <div className="text-xs font-semibold text-foreground mt-0.5">
                        {analysis.aiAssessment.assessment}
                      </div>
                    </div>
                    <div className="rounded border border-border p-3">
                      <div className="text-[11px] text-muted-foreground">Probabilistic Confidence</div>
                      <div className="font-mono text-sm font-semibold text-primary tabular-nums mt-0.5">
                        {analysis.aiAssessment.confidence}%
                      </div>
                    </div>
                    <div className="rounded border border-border p-3">
                      <div className="text-[11px] text-muted-foreground">Processing Time</div>
                      <div className="font-mono text-sm font-semibold text-foreground tabular-nums mt-0.5">
                        {analysis.aiAssessment.processingTimeMs} ms
                      </div>
                    </div>
                  </div>

                  <div className="rounded border border-border bg-muted/30 p-3 text-xs">
                    <div className="font-semibold text-foreground mb-1">Model Limitations</div>
                    <p className="text-muted-foreground">{analysis.aiAssessment.limitations}</p>
                  </div>

                  {showSignalDetails && (
                    <div className="space-y-2 border-t border-border pt-3">
                      <div className="text-xs font-medium text-foreground">Signal Breakdown</div>
                      {analysis.aiAssessment.signals.map((sig) => (
                        <div
                          key={sig.indicator}
                          className="rounded border border-border p-2.5 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-foreground">{sig.indicator}</span>
                            <span className="font-mono tabular-nums text-muted-foreground">
                              Signal index: {sig.score}/100
                            </span>
                          </div>
                          <p className="text-muted-foreground">{sig.observation}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Compare Results */}
                  <div className="border-t border-border pt-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-foreground">
                        Compare Results Against Another Analysis
                      </span>
                      <Select value={compareBaselineId} onValueChange={setCompareBaselineId}>
                        <SelectTrigger className="h-8 w-64 text-xs">
                          <SelectValue placeholder="Select comparison record..." />
                        </SelectTrigger>
                        <SelectContent>
                          {analyses
                            .filter((a) => a.id !== analysis.id)
                            .map((a) => (
                              <SelectItem key={a.id} value={a.id}>
                                {a.recordCode} · {a.aiAssessment.assessment}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {comparisonRecord && (
                      <div className="grid grid-cols-2 gap-3 rounded border border-border bg-muted/20 p-3 text-xs">
                        <div>
                          <div className="font-mono font-semibold text-foreground">
                            Current: {analysis.recordCode}
                          </div>
                          <div className="text-muted-foreground mt-0.5">
                            {analysis.aiAssessment.assessment} ({analysis.aiAssessment.confidence}%)
                          </div>
                        </div>
                        <div>
                          <div className="font-mono font-semibold text-foreground">
                            Baseline: {comparisonRecord.recordCode}
                          </div>
                          <div className="text-muted-foreground mt-0.5">
                            {comparisonRecord.aiAssessment.assessment} (
                            {comparisonRecord.aiAssessment.confidence}%)
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="findings">
              <Card>
                <CardHeader className="py-3.5 px-4 border-b border-border">
                  <CardTitle className="text-sm">Advisory Findings</CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  {analysis.findings.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-4 text-center">
                      No irregular hash, metadata, or artifact findings logged for this image.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {analysis.findings.map((f) => (
                        <div key={f.id} className="rounded border border-border p-3 space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-foreground">{f.summary}</span>
                            <span className="font-mono text-muted-foreground">
                              {f.category} · {f.severity}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">{f.detail}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="timeline">
              <Card>
                <CardHeader className="py-3.5 px-4 border-b border-border">
                  <CardTitle className="text-sm">Chain of Review Timeline</CardTitle>
                </CardHeader>
                <CardContent className="p-0 divide-y divide-border">
                  {analysis.timeline.map((ev) => (
                    <div key={ev.id} className="flex items-start justify-between gap-4 p-3.5 text-xs">
                      <div>
                        <div className="font-medium text-foreground">{ev.action}</div>
                        <p className="text-muted-foreground mt-0.5">
                          {ev.actorName} ({ev.actorRole}) · {ev.detail}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
                        {formatDateTime(ev.timestamp)}
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
