import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudOff,
  FileQuestion,
  FolderOpen,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  CaseStatus,
  QualityGrade,
  ReferenceStatus,
  ReviewDecisionStatus,
  RiskLevel,
  SyncOperationStatus,
  ThreatCheckStatus,
} from '@/src/types';
import { cn } from '@/src/utils/cn';

export function RiskLevelLabel({ level, className }: { level: RiskLevel; className?: string }) {
  const tone =
    level === 'High'
      ? 'text-destructive font-semibold'
      : level === 'Elevated'
        ? 'text-amber-600 dark:text-amber-400 font-medium'
        : level === 'Moderate'
          ? 'text-primary font-medium'
          : 'text-muted-foreground';

  const Icon =
    level === 'High' ? ShieldAlert : level === 'Elevated' ? AlertTriangle : CheckCircle2;

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs whitespace-nowrap', tone, className)}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{level}</span>
    </span>
  );
}

export function ReviewDecisionLabel({
  status,
  className,
}: {
  status: ReviewDecisionStatus;
  className?: string;
}) {
  switch (status) {
    case 'Pending':
      return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap', className)}>
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span>Pending</span>
        </span>
      );
    case 'Confirmed Duplicate':
      return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-primary whitespace-nowrap', className)}>
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>Confirmed Duplicate</span>
        </span>
      );
    case 'Not Duplicate':
      return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap', className)}>
          <XCircle className="h-3.5 w-3.5 shrink-0" />
          <span>Not Duplicate</span>
        </span>
      );
    case 'Needs More Information':
      return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground whitespace-nowrap', className)}>
          <FileQuestion className="h-3.5 w-3.5 shrink-0" />
          <span>Needs More Info</span>
        </span>
      );
    case 'Escalated':
      return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold text-destructive whitespace-nowrap', className)}>
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>Escalated</span>
        </span>
      );
  }
}

export function CaseStatusLabel({ status, className }: { status: CaseStatus; className?: string }) {
  const tone =
    status === 'Escalated'
      ? 'text-destructive font-semibold'
      : status === 'Pending Review'
        ? 'text-amber-600 dark:text-amber-400 font-medium'
        : status === 'Open'
          ? 'text-primary font-medium'
          : status === 'Resolved'
            ? 'text-emerald-600 dark:text-emerald-400 font-medium'
            : 'text-muted-foreground';

  const Icon =
    status === 'Escalated'
      ? AlertTriangle
      : status === 'Resolved' || status === 'Closed'
        ? CheckCircle2
        : FolderOpen;

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs whitespace-nowrap', tone, className)}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
}

export function ReferenceStatusLabel({
  status,
  className,
}: {
  status: ReferenceStatus;
  className?: string;
}) {
  const tone =
    status === 'Active'
      ? 'text-emerald-600 dark:text-emerald-400 font-medium'
      : status === 'Flagged for Review'
        ? 'text-amber-600 dark:text-amber-400 font-medium'
        : 'text-muted-foreground';

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs whitespace-nowrap', tone, className)}>
      {status === 'Flagged for Review' ? (
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
      )}
      <span>{status}</span>
    </span>
  );
}

export function QualityGradeLabel({
  quality,
  className,
}: {
  quality: QualityGrade;
  className?: string;
}) {
  const tone =
    quality === 'High'
      ? 'text-emerald-600 dark:text-emerald-400 font-medium'
      : quality === 'Acceptable'
        ? 'text-foreground'
        : quality === 'Low Quality'
          ? 'text-amber-600 dark:text-amber-400 font-medium'
          : 'text-destructive font-medium';

  return <span className={cn('text-xs whitespace-nowrap', tone, className)}>{quality}</span>;
}

export function SyncStatusLabel({
  status,
  className,
}: {
  status: SyncOperationStatus;
  className?: string;
}) {
  switch (status) {
    case 'pending':
      return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap', className)}>
          <CloudOff className="h-3.5 w-3.5 shrink-0" />
          <span>Queued</span>
        </span>
      );
    case 'syncing':
      return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-primary whitespace-nowrap', className)}>
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
          <span>Syncing</span>
        </span>
      );
    case 'failed':
      return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-destructive whitespace-nowrap', className)}>
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>Failed</span>
        </span>
      );
    case 'conflict':
      return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold text-destructive whitespace-nowrap', className)}>
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>Conflict</span>
        </span>
      );
    case 'synced':
      return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap', className)}>
          <RefreshCw className="h-3.5 w-3.5 shrink-0" />
          <span>Synced</span>
        </span>
      );
  }
}

export function ThreatStatusLabel({
  status,
  className,
}: {
  status: ThreatCheckStatus;
  className?: string;
}) {
  switch (status) {
    case 'Verified':
      return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap', className)}>
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          <span>Verified</span>
        </span>
      );
    case 'Review Required':
      return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap', className)}>
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span>Review Required</span>
        </span>
      );
    case 'Attention Needed':
      return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold text-destructive whitespace-nowrap', className)}>
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          <span>Attention Needed</span>
        </span>
      );
  }
}
