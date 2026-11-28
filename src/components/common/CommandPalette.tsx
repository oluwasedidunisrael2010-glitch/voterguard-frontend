import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const navigate = useNavigate();
  const { analyses, cases, matches, can } = useWorkspace();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const items = useMemo(() => {
    const routes = [
      { label: 'Dashboard', group: 'Navigation', to: '/', visible: true },
      { label: 'Analyze Image', group: 'Navigation', to: '/analyze', visible: can('upload_images') },
      { label: 'Reference Collection', group: 'Navigation', to: '/references', visible: true },
      { label: 'Potential Matches', group: 'Navigation', to: '/matches', visible: true },
      { label: 'Review Queue', group: 'Navigation', to: '/review-queue', visible: true },
      { label: 'Cases', group: 'Navigation', to: '/cases', visible: true },
      { label: 'Audit Log', group: 'Navigation', to: '/audit-log', visible: can('view_audit') },
      { label: 'Sync Center', group: 'Navigation', to: '/sync-center', visible: true },
      { label: 'Reports', group: 'Navigation', to: '/reports', visible: can('view_reports') },
      { label: 'Security Center', group: 'Navigation', to: '/security-center', visible: can('view_security_events') },
      { label: 'Settings', group: 'Navigation', to: '/settings', visible: true },
    ].filter((r) => r.visible);

    const analysisItems = analyses.slice(0, 6).map((a) => ({
      label: `${a.recordCode} · ${a.fileName}`,
      group: 'Analyses',
      to: `/analyses/${a.id}`,
    }));

    const matchItems = matches.slice(0, 6).map((m) => ({
      label: `${m.matchCode} · ${m.referenceId} (${m.similarityScore}%)`,
      group: 'Potential Matches',
      to: `/review-queue?match=${m.id}`,
    }));

    const caseItems = cases.slice(0, 6).map((c) => ({
      label: `${c.caseNumber} · ${c.title}`,
      group: 'Cases',
      to: `/cases?case=${c.id}`,
    }));

    const combined = [...routes, ...analysisItems, ...matchItems, ...caseItems];
    const q = query.trim().toLowerCase();
    if (!q) return combined.slice(0, 14);
    return combined.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q),
    );
  }, [analyses, cases, matches, can, query]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 gap-0 overflow-hidden">
        <DialogHeader className="sr-only">
          <DialogTitle>Quick Navigation Command Palette</DialogTitle>
          <DialogDescription>Jump to screens, analyses, matches, or cases.</DialogDescription>
        </DialogHeader>

        <div className="flex items-center border-b border-border px-3">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a screen, analysis code, match ID, or case number..."
            autoFocus
            className="border-0 focus-visible:ring-0 h-11 text-sm bg-transparent"
          />
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              No matching commands or records.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {items.map((item) => (
                <li key={`${item.group}-${item.to}-${item.label}`}>
                  <button
                    type="button"
                    onClick={() => {
                      navigate(item.to);
                      onOpenChange(false);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded px-3 py-2 text-left text-xs hover:bg-muted transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="font-mono text-[11px] text-muted-foreground w-28 shrink-0">
                        {item.group}
                      </span>
                      <span className="font-medium text-foreground truncate">{item.label}</span>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
