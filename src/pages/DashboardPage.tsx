import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  ClipboardCheck,
  Database,
  ImagePlus,
} from 'lucide-react';
import { useSyncQueue } from '@/src/hooks/useSyncQueue';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { formatRelativeTime } from '@/src/utils/date';
import { cn } from '@/src/utils/cn';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { PolicyBanner } from '@/src/components/common/PolicyBanner';
import { QualityGradeLabel, ReviewDecisionLabel } from '@/src/components/common/StatusText';

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    analyses,
    references,
    matches,
    cases,
    auditLogs,
    securityEvents,
    network,
    preferences,
    can,
  } = useWorkspace();
  const { counts } = useSyncQueue();

  const pendingReviewsCount = matches.filter(
    (m) => m.reviewStatus === 'Pending' || m.reviewStatus === 'Needs More Information',
  ).length;
  const openCasesCount = cases.filter((c) => c.status !== 'Closed').length;
  const aiAssessedCount = analyses.filter((a) => Boolean(a.aiAssessment)).length;
  const unackSecurityCount = securityEvents.filter((s) => !s.acknowledged).length;

  const syncStatusSummary = preferences.syncPaused
    ? 'Paused'
    : !network.isOnline
      ? `Offline (${counts.actionable})`
      : counts.failed > 0
        ? `${counts.failed} Failed`
        : counts.actionable > 0
          ? `${counts.actionable} Queued`
          : 'Synced';

  const kpiCards = [
    {
      label: 'Total Analyses',
      value: analyses.length,
      detail: 'Local cryptographic & visual records',
      to: analyses[0] ? `/analyses/${analyses[0].id}` : '/analyze',
      tone: 'default' as const,
    },
    {
      label: 'Reference Images',
      value: references.length,
      detail: `${references.filter((r) => r.status === 'Active').length} active baseline records`,
      to: '/references',
      tone: 'default' as const,
    },
    {
      label: 'Potential Matches',
      value: matches.length,
      detail: `${matches.filter((m) => m.riskLevel === 'High').length} high-proximity flags`,
      to: '/matches',
      tone: matches.length > 0 ? ('warning' as const) : ('default' as const),
    },
    {
      label: 'Pending Reviews',
      value: pendingReviewsCount,
      detail: 'Human verification required',
      to: '/review-queue',
      tone: pendingReviewsCount > 0 ? ('warning' as const) : ('success' as const),
    },
    {
      label: 'Investigations',
      value: openCasesCount,
      detail: `${cases.filter((c) => c.status === 'Escalated').length} escalated cases`,
      to: '/cases',
      tone: 'default' as const,
    },
    {
      label: 'AI-Assessed Images',
      value: aiAssessedCount,
      detail: 'Probabilistic advisory only',
      to: analyses[0] ? `/analyses/${analyses[0].id}` : '/analyze',
      tone: 'default' as const,
    },
    {
      label: 'Security Alerts',
      value: unackSecurityCount,
      detail: `${securityEvents.length} total logged events`,
      to: can('view_security_events') ? '/security-center' : '/audit-log',
      tone: unackSecurityCount > 0 ? ('danger' as const) : ('success' as const),
    },
    {
      label: 'Sync Status',
      value: syncStatusSummary,
      detail: network.isOnline ? 'Connection ready' : 'Operating offline-first',
      to: '/sync-center',
      tone:
        counts.failed > 0
          ? ('danger' as const)
          : !network.isOnline || counts.actionable > 0
            ? ('warning' as const)
            : ('success' as const),
    },
  ];

  return (
    <div className="space-y-4">
      <PolicyBanner />

      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Review Operations Dashboard
          </h1>
          <p className="text-xs text-muted-foreground">
            Offline-first screening overview for authorized civic review teams.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {can('upload_images') && (
            <Button size="sm" onClick={() => navigate('/analyze')}>
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Analyze Image</span>
            </Button>
          )}
          {can('manage_references') && (
            <Button size="sm" variant="outline" onClick={() => navigate('/references?add=1')}>
              <Database className="h-3.5 w-3.5" />
              <span>Add Reference Image</span>
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => navigate('/review-queue')}>
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span>Open Review Queue</span>
          </Button>
          {can('create_investigations') && (
            <Button size="sm" variant="outline" onClick={() => navigate('/cases?new=1')}>
              <Briefcase className="h-3.5 w-3.5" />
              <span>Create Investigation</span>
            </Button>
          )}
        </div>
      </div>

      {/* 8 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => (
          <Card key={card.label}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
                <Link
                  to={card.to}
                  aria-label={`Open ${card.label}`}
                  className="text-muted-foreground hover:text-primary transition-colors"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div
                className={cn(
                  'mt-1.5 font-mono text-2xl font-semibold tracking-tight tabular-nums',
                  card.tone === 'danger'
                    ? 'text-destructive'
                    : card.tone === 'warning'
                      ? 'text-amber-600 dark:text-amber-400'
                      : card.tone === 'success'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-foreground',
                )}
              >
                {card.value}
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground truncate">{card.detail}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Multi-panel Desktop Grid: Recent Activity + Screening Queue Snapshot */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between py-3.5 px-4 border-b border-border space-y-0">
            <div>
              <CardTitle className="text-sm">Recent Activity</CardTitle>
              <CardDescription className="text-xs">
                Latest immutable audit events across local &amp; synced actions
              </CardDescription>
            </div>
            {can('view_audit') && (
              <Link to="/audit-log" className="text-xs font-medium text-primary hover:underline">
                Full Audit Log
              </Link>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {auditLogs.slice(0, 6).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-medium text-primary">
                        {entry.targetRef}
                      </span>
                      <span className="font-medium text-foreground truncate">{entry.action}</span>
                    </div>
                    <p className="mt-0.5 text-muted-foreground truncate">
                      {entry.actorName} ({entry.actorRole}) · {entry.detail}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
                    {formatRelativeTime(entry.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between py-3.5 px-4 border-b border-border space-y-0">
            <div>
              <CardTitle className="text-sm">Priority Review &amp; Analyses</CardTitle>
              <CardDescription className="text-xs">
                Click any item to open side-by-side review or technical dossier
              </CardDescription>
            </div>
            <Link to="/matches" className="text-xs font-medium text-primary hover:underline">
              All Matches
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {matches.slice(0, 3).map((match) => (
                <Link
                  key={match.id}
                  to={`/review-queue?match=${encodeURIComponent(match.id)}`}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={match.candidateImageUrl}
                      alt={match.matchCode}
                      referrerPolicy="no-referrer"
                      className="h-8 w-8 rounded border border-border object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-foreground truncate">
                        {match.matchCode} · {match.referenceId}
                      </div>
                      <div className="text-[11px] text-muted-foreground tabular-nums">
                        Similarity {match.similarityScore}% · {match.matchType}
                      </div>
                    </div>
                  </div>
                  <ReviewDecisionLabel status={match.reviewStatus} />
                </Link>
              ))}
              {analyses.slice(0, 3).map((ana) => (
                <Link
                  key={ana.id}
                  to={`/analyses/${ana.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={ana.imageUrl}
                      alt={ana.recordCode}
                      referrerPolicy="no-referrer"
                      className="h-8 w-8 rounded border border-border object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-foreground truncate">
                        {ana.recordCode} · {ana.fileName}
                      </div>
                      <div className="text-[11px] text-muted-foreground tabular-nums">
                        {ana.width}×{ana.height} · pHash {ana.perceptualHash.slice(0, 8)}…
                      </div>
                    </div>
                  </div>
                  <QualityGradeLabel quality={ana.quality} />
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
