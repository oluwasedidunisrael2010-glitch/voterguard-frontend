import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, ClipboardCheck, ExternalLink, Search } from 'lucide-react';
import type { ReviewDecisionStatus, RiskLevel } from '@/src/types';
import { useDebounce } from '@/src/hooks/useDebounce';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { truncateHash } from '@/src/utils/format';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/src/components/ui/table';
import { PolicyBanner } from '@/src/components/common/PolicyBanner';
import { ReviewDecisionLabel, RiskLevelLabel } from '@/src/components/common/StatusText';

export function PotentialMatchesPage() {
  const navigate = useNavigate();
  const { matches, can, createInvestigationCase } = useWorkspace();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Pending' | 'Reviewed' | 'Escalated' | 'Needs More Information'>('all');
  const [riskFilter, setRiskFilter] = useState<RiskLevel | 'all'>('all');
  const debouncedSearch = useDebounce(search, 150);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return matches.filter((m) => {
      if (riskFilter !== 'all' && m.riskLevel !== riskFilter) return false;
      if (statusFilter === 'Pending' && m.reviewStatus !== 'Pending') return false;
      if (
        statusFilter === 'Reviewed' &&
        m.reviewStatus !== 'Confirmed Duplicate' &&
        m.reviewStatus !== 'Not Duplicate'
      ) {
        return false;
      }
      if (statusFilter === 'Escalated' && m.reviewStatus !== 'Escalated') return false;
      if (
        statusFilter === 'Needs More Information' &&
        m.reviewStatus !== 'Needs More Information'
      ) {
        return false;
      }
      if (q) {
        const hay = `${m.matchCode} ${m.candidateFileName} ${m.referenceId} ${m.matchType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [matches, debouncedSearch, statusFilter, riskFilter]);

  const statusIndicatorBucket = (status: ReviewDecisionStatus): string => {
    if (status === 'Confirmed Duplicate' || status === 'Not Duplicate') return 'Reviewed';
    return status;
  };

  return (
    <div className="space-y-4">
      <PolicyBanner />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">Potential Matches</h1>
          <p className="text-xs text-muted-foreground">
            Similarity is not identity. Every proximity flag requires human inspection before any administrative action.
          </p>
        </div>

        <Button size="sm" onClick={() => navigate('/review-queue')}>
          <ClipboardCheck className="h-3.5 w-3.5" />
          <span>Open Review Queue</span>
        </Button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search match code, candidate, or reference ID..."
            className="h-8 pl-8 text-xs"
          />
        </div>

        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="All review states" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Review States</SelectItem>
            <SelectItem value="Pending">Pending</SelectItem>
            <SelectItem value="Reviewed">Reviewed (Confirmed / Not Duplicate)</SelectItem>
            <SelectItem value="Escalated">Escalated</SelectItem>
            <SelectItem value="Needs More Information">Needs More Information</SelectItem>
          </SelectContent>
        </Select>

        <Select value={riskFilter} onValueChange={(v) => setRiskFilter(v as RiskLevel | 'all')}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="All risk levels" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Risk Levels</SelectItem>
            <SelectItem value="High">High</SelectItem>
            <SelectItem value="Elevated">Elevated</SelectItem>
            <SelectItem value="Moderate">Moderate</SelectItem>
            <SelectItem value="Low">Low</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Matches Grid */}
      <div className="rounded-md border border-border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="min-w-[210px]">Candidate Image</TableHead>
              <TableHead className="min-w-[190px]">Reference Image</TableHead>
              <TableHead className="w-28 text-right">Similarity Score</TableHead>
              <TableHead className="w-48">Match Type</TableHead>
              <TableHead className="w-28">Risk Level</TableHead>
              <TableHead className="w-40">Review Status</TableHead>
              <TableHead className="w-48 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-xs text-muted-foreground">
                  No potential matches found for current filter criteria.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <img
                        src={m.candidateImageUrl}
                        alt={m.candidateFileName}
                        referrerPolicy="no-referrer"
                        className="h-9 w-9 rounded border border-border object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-semibold text-foreground">
                          {m.matchCode}
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate max-w-[180px]">
                          {m.candidateFileName}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <img
                        src={m.referenceImageUrl}
                        alt={m.referenceId}
                        referrerPolicy="no-referrer"
                        className="h-9 w-9 rounded border border-border object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-medium text-foreground">
                          {m.referenceId}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground tabular-nums">
                          pHash {truncateHash(m.referencePhash, 6, 4)}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm font-semibold tabular-nums text-foreground">
                    {m.similarityScore}%
                    <div className="text-[10px] font-normal text-muted-foreground">
                      {m.hammingDistance}-bit dist
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-foreground">{m.matchType}</TableCell>
                  <TableCell>
                    <RiskLevelLabel level={m.riskLevel} />
                  </TableCell>
                  <TableCell>
                    <ReviewDecisionLabel status={m.reviewStatus} />
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      Indicator: {statusIndicatorBucket(m.reviewStatus)}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2.5 text-xs"
                        onClick={() => navigate(`/review-queue?match=${encodeURIComponent(m.id)}`)}
                      >
                        Compare
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        title="Open Candidate Analysis"
                        onClick={() => navigate(`/analyses/${m.analysisId}`)}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                      {can('create_investigations') && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          title="Create Investigation Case"
                          onClick={() => {
                            const created = createInvestigationCase({
                              title: `Match Review: ${m.matchCode} vs ${m.referenceId}`,
                              summary: `Investigating ${m.matchType} (${m.similarityScore}% structural similarity). Similarity is not identity.`,
                              jurisdiction: 'Audit Desk',
                              priority: m.riskLevel === 'High' ? 'Urgent' : 'Elevated',
                              associatedAnalysisIds: [m.analysisId],
                              associatedMatchIds: [m.id],
                            });
                            navigate(`/cases?case=${encodeURIComponent(created.id)}`);
                          }}
                        >
                          <Briefcase className="h-3.5 w-3.5" />
                        </Button>
                      )}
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
