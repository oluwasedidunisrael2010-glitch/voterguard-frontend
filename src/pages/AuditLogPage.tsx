import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import type { AuditCategory, AuditStatus } from '@/src/types';
import { useDebounce } from '@/src/hooks/useDebounce';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { formatDateTime } from '@/src/utils/date';
import { exportRowsToCsv } from '@/src/utils/format';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import { PolicyBanner } from '@/src/components/common/PolicyBanner';

const CATEGORIES: AuditCategory[] = [
  'Upload',
  'Analysis',
  'Review',
  'Investigation',
  'Security Event',
  'Sync Event',
  'Configuration Change',
  'Export',
];

export function AuditLogPage() {
  const { auditLogs, operators, cases, can, logAuditEvent } = useWorkspace();

  const [search, setSearch] = useState('');
  const [dateWindow, setDateWindow] = useState<'all' | '24h' | '7d'>('all');
  const [categoryFilter, setCategoryFilter] = useState<AuditCategory | 'all'>('all');
  const [userFilter, setUserFilter] = useState<string>('all');
  const [caseFilter, setCaseFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<AuditStatus | 'all'>('all');

  const debouncedSearch = useDebounce(search, 150);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const nowMs = Date.now();

    return auditLogs.filter((entry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (userFilter !== 'all' && entry.actorId !== userFilter) return false;
      if (caseFilter !== 'all' && entry.caseId !== caseFilter) return false;
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false;

      if (dateWindow !== 'all') {
        const ageHours = (nowMs - new Date(entry.timestamp).getTime()) / (1000 * 3600);
        if (dateWindow === '24h' && ageHours > 24) return false;
        if (dateWindow === '7d' && ageHours > 24 * 7) return false;
      }

      if (q) {
        const hay = `${entry.action} ${entry.targetRef} ${entry.actorName} ${entry.detail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [auditLogs, categoryFilter, userFilter, caseFilter, statusFilter, dateWindow, debouncedSearch]);

  const handleExportCsv = () => {
    exportRowsToCsv(
      `voterguard-audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Timestamp', 'Category', 'Action', 'Actor', 'Role', 'Target', 'Status', 'Detail'],
      filtered.map((e) => [
        e.timestamp,
        e.category,
        e.action,
        e.actorName,
        e.actorRole,
        e.targetRef,
        e.status,
        e.detail,
      ]),
    );
    logAuditEvent({
      category: 'Export',
      action: 'Audit Log Exported',
      targetRef: `AUDIT-${filtered.length}`,
      status: 'Success',
      detail: `Exported ${filtered.length} audit timeline records to CSV.`,
    });
  };

  return (
    <div className="space-y-4">
      <PolicyBanner />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">Audit Log</h1>
          <p className="text-xs text-muted-foreground tabular-nums">
            Chronological record of uploads, analyses, reviews, investigations, security events, syncs, and exports ({filtered.length} entries).
          </p>
        </div>

        {can('export_reports') && (
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" />
            <span>Export Audit CSV</span>
          </Button>
        )}
      </div>

      {/* Multi-Filter Toolbar */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search action, target, actor..."
            className="h-8 pl-8 text-xs"
          />
        </div>

        <Select value={dateWindow} onValueChange={(v) => setDateWindow(v as typeof dateWindow)}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="Date range" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Dates</SelectItem>
            <SelectItem value="24h">Last 24 Hours</SelectItem>
            <SelectItem value="7d">Last 7 Days</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={categoryFilter}
          onValueChange={(v) => setCategoryFilter(v as AuditCategory | 'all')}
        >
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="All actions" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {CATEGORIES.map((cat) => (
              <SelectItem key={cat} value={cat}>
                {cat}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={userFilter} onValueChange={setUserFilter}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="All users" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Operators</SelectItem>
            {operators.map((op) => (
              <SelectItem key={op.id} value={op.id}>
                {op.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={caseFilter} onValueChange={setCaseFilter}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="All cases" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Cases</SelectItem>
            {cases.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.caseNumber}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as AuditStatus | 'all')}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="Success">Success</SelectItem>
            <SelectItem value="Advisory">Advisory</SelectItem>
            <SelectItem value="Warning">Warning</SelectItem>
            <SelectItem value="Failed">Failed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Timeline View */}
      <div className="rounded-md border border-border bg-card divide-y divide-border">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-muted-foreground">
            No audit events match your filter selection.
          </div>
        ) : (
          filtered.map((entry) => (
            <div key={entry.id} className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono text-[11px] font-semibold text-primary">
                    {entry.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-foreground">{entry.action}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {entry.targetRef}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {entry.actorName} ({entry.actorRole}) — {entry.detail}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0 text-xs">
                <span
                  className={
                    entry.status === 'Failed'
                      ? 'text-destructive font-semibold'
                      : entry.status === 'Warning'
                        ? 'text-amber-600 dark:text-amber-400 font-medium'
                        : entry.status === 'Advisory'
                          ? 'text-primary font-medium'
                          : 'text-emerald-600 dark:text-emerald-400 font-medium'
                  }
                >
                  {entry.status}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {formatDateTime(entry.timestamp)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
