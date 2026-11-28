import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { cn } from '@/src/utils/cn';

export function PolicyBanner({ className }: { className?: string }) {
  return (
    <div
      role="note"
      aria-label="Civic governance policy notice"
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-border bg-muted/50 px-3.5 py-2 text-xs text-muted-foreground',
        className,
      )}
    >
      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
        <ShieldAlert className="h-3.5 w-3.5 text-primary shrink-0" />
        <span>Governance Notice:</span>
      </span>
      <span>Similarity is not identity.</span>
      <span aria-hidden="true">·</span>
      <span>AI assessment is advisory only.</span>
      <span aria-hidden="true">·</span>
      <span>Human review is required.</span>
      <span aria-hidden="true">·</span>
      <span>This system does not determine fraud.</span>
      <span aria-hidden="true">·</span>
      <span>Use only authorized or synthetic test data.</span>
    </div>
  );
}

export function AiAdvisoryBanner({ className }: { className?: string }) {
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-2.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-950 dark:text-amber-200',
        className,
      )}
    >
      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
      <div className="space-y-0.5">
        <p className="font-semibold">
          AI assessment is probabilistic. AI assessment must not be treated as proof.
        </p>
        <p>
          Human review is required. Similarity is not identity, and this system does not determine fraud.
        </p>
      </div>
    </div>
  );
}
