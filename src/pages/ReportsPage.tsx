import { useMemo, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { formatDateTime } from '@/src/utils/date';
import { exportJsonFile, exportRowsToCsv, printAdvisoryPdfReport } from '@/src/utils/format';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/src/components/ui/table';
import { PolicyBanner } from '@/src/components/common/PolicyBanner';

type ReportType = 'statistics' | 'reviews' | 'matches' | 'investigations' | 'activity';

const REPORT_TYPES: Array<{ id: ReportType; label: string; description: string }> = [
  {
    id: 'statistics',
    label: 'Statistics Report',
    description: 'Aggregate screening volume, quality distribution, and advisory review rates.',
  },
  {
    id: 'reviews',
    label: 'Review Reports',
    description: 'Human review determinations, mandatory notes, and Senior Reviewer overrides.',
  },
  {
    id: 'matches',
    label: 'Match Reports',
    description: 'Perceptual and exact hash proximity pairs (similarity is not identity).',
  },
  {
    id: 'investigations',
    label: 'Investigation Reports',
    description: 'Case progression, jurisdictions, attached evidence counts, and lead investigators.',
  },
  {
    id: 'activity',
    label: 'System Activity Reports',
    description: 'Chronological audit trail across uploads, analyses, syncs, and exports.',
  },
];

export function ReportsPage() {
  const { analyses, references, matches, cases, auditLogs, can, logAuditEvent } = useWorkspace();
  const [selectedReport, setSelectedReport] = useState<ReportType>('statistics');

  const reportPayload = useMemo(() => {
    if (selectedReport === 'statistics') {
      const pending = matches.filter((m) => m.reviewStatus === 'Pending').length;
      const highQuality = analyses.filter((a) => a.quality === 'High').length;
      return {
        title: 'VoterGuard Operational Statistics Report',
        headers: ['Metric', 'Value', 'Notes'],
        rows: [
          ['Total Image Analyses', String(analyses.length), 'Computed offline with SHA-256 + dHash'],
          ['High Quality Images', String(highQuality), 'Meets >=720px and contrast thresholds'],
          ['Reference Collection Records', String(references.length), 'Authorized/synthetic baseline items'],
          ['Flagged Potential Matches', String(matches.length), 'Advisory proximity flags only'],
          ['Pending Human Reviews', String(pending), 'Awaiting reviewer determination'],
          ['Open/Active Investigations', String(cases.filter((c) => c.status !== 'Closed').length), 'Human-led case tracking'],
        ],
      };
    }
    if (selectedReport === 'reviews') {
      return {
        title: 'VoterGuard Human Review Decisions Report',
        headers: ['Match Code', 'Reference ID', 'Decision', 'Similarity', 'Reviewer Notes'],
        rows: matches.map((m) => [
          m.matchCode,
          m.referenceId,
          m.reviewStatus,
          `${m.similarityScore}%`,
          m.reviewerNotes || 'Pending reviewer notes',
        ]),
      };
    }
    if (selectedReport === 'matches') {
      return {
        title: 'VoterGuard Potential Matches Report',
        headers: ['Match Code', 'Candidate File', 'Reference ID', 'Match Type', 'Similarity', 'Risk Level'],
        rows: matches.map((m) => [
          m.matchCode,
          m.candidateFileName,
          m.referenceId,
          m.matchType,
          `${m.similarityScore}% (${m.hammingDistance} bits)`,
          m.riskLevel,
        ]),
      };
    }
    if (selectedReport === 'investigations') {
      return {
        title: 'VoterGuard Investigation Cases Report',
        headers: ['Case Number', 'Title', 'Jurisdiction', 'Status', 'Priority', 'Evidence Count'],
        rows: cases.map((c) => [
          c.caseNumber,
          c.title,
          c.jurisdiction,
          c.status,
          c.priority,
          String(c.evidence.length),
        ]),
      };
    }
    return {
      title: 'VoterGuard System Activity Report',
      headers: ['Timestamp', 'Category', 'Action', 'Operator', 'Target', 'Status'],
      rows: auditLogs.slice(0, 25).map((l) => [
        formatDateTime(l.timestamp),
        l.category,
        l.action,
        `${l.actorName} (${l.actorRole})`,
        l.targetRef,
        l.status,
      ]),
    };
  }, [selectedReport, analyses, references, matches, cases, auditLogs]);

  const handleExportCsv = () => {
    exportRowsToCsv(
      `voterguard-${selectedReport}-${new Date().toISOString().slice(0, 10)}.csv`,
      reportPayload.headers,
      reportPayload.rows,
    );
    logAuditEvent({
      category: 'Export',
      action: 'Report Exported (CSV)',
      targetRef: selectedReport.toUpperCase(),
      status: 'Success',
      detail: `Exported ${reportPayload.title} (${reportPayload.rows.length} rows).`,
    });
    toast.success('CSV report exported.');
  };

  const handleExportJson = () => {
    exportJsonFile(`voterguard-${selectedReport}-${new Date().toISOString().slice(0, 10)}.json`, {
      title: reportPayload.title,
      generatedAt: new Date().toISOString(),
      advisoryNotice:
        'Similarity is not identity. AI assessment is advisory only. Human review is required. This system does not determine fraud.',
      headers: reportPayload.headers,
      rows: reportPayload.rows,
    });
    logAuditEvent({
      category: 'Export',
      action: 'Report Exported (JSON)',
      targetRef: selectedReport.toUpperCase(),
      status: 'Success',
      detail: `Exported ${reportPayload.title} to JSON.`,
    });
    toast.success('JSON report exported.');
  };

  const handleExportPdf = () => {
    printAdvisoryPdfReport(
      reportPayload.title,
      `Report Type: ${selectedReport} · Offline-First Civic Audit Export`,
      [
        {
          heading: 'Report Data',
          rows: reportPayload.rows.map((r) => [r[0], r.slice(1).join(' | ')]),
        },
      ],
    );
    logAuditEvent({
      category: 'Export',
      action: 'Report Exported (PDF Print)',
      targetRef: selectedReport.toUpperCase(),
      status: 'Success',
      detail: `Opened printable PDF view for ${reportPayload.title}.`,
    });
  };

  return (
    <div className="space-y-4">
      <PolicyBanner />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">Reports</h1>
          <p className="text-xs text-muted-foreground">
            Generate offline-ready operational statistics, match summaries, and audit exports in PDF, CSV, or JSON.
          </p>
        </div>

        {can('export_reports') && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleExportPdf}>
              <FileText className="h-3.5 w-3.5" />
              <span>Export PDF</span>
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </Button>
            <Button size="sm" onClick={handleExportJson}>
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </Button>
          </div>
        )}
      </div>

      {/* Report Selector Grid */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        {REPORT_TYPES.map((rep) => {
          const active = selectedReport === rep.id;
          return (
            <button
              key={rep.id}
              type="button"
              onClick={() => setSelectedReport(rep.id)}
              className={`rounded-md border p-3 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-primary bg-primary/10'
                  : 'border-border bg-card hover:bg-muted/40'
              }`}
            >
              <div className="text-xs font-semibold text-foreground">{rep.label}</div>
              <p className="mt-1 text-[11px] text-muted-foreground line-clamp-2">
                {rep.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Report Preview Table */}
      <Card>
        <CardHeader className="py-3.5 px-4 border-b border-border">
          <CardTitle className="text-sm">{reportPayload.title}</CardTitle>
          <CardDescription className="text-xs">
            Preview ({reportPayload.rows.length} rows) · All findings are advisory and require human verification.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {reportPayload.headers.map((h) => (
                  <TableHead key={h}>{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {reportPayload.rows.map((row, rIdx) => (
                <TableRow key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <TableCell
                      key={cIdx}
                      className={cIdx === 0 ? 'font-mono text-xs font-medium text-foreground' : 'text-xs text-muted-foreground'}
                    >
                      {cell}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
