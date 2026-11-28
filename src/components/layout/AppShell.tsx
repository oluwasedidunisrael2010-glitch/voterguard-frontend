import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Command,
  Menu,
  Moon,
  Plus,
  Rows3,
  ShieldCheck,
  Sun,
  WifiOff,
} from 'lucide-react';
import { ALL_ROLES, type UserRole } from '@/src/types';
import { useSyncQueue } from '@/src/hooks/useSyncQueue';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { storageService } from '@/src/services/storage.service';
import { formatDateTime } from '@/src/utils/date';
import { Button } from '@/src/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/src/components/ui/dropdown-menu';
import { CommandPalette } from '@/src/components/common/CommandPalette';
import { Sidebar } from './Sidebar';

interface AppShellProps {
  children: React.ReactNode;
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/analyze': 'Analyze Image',
  '/references': 'Reference Collection',
  '/matches': 'Potential Matches',
  '/review-queue': 'Review Queue',
  '/cases': 'Cases',
  '/audit-log': 'Audit Log',
  '/sync-center': 'Sync Center',
  '/reports': 'Reports',
  '/security-center': 'Security Center',
  '/settings': 'Settings',
};

export function AppShell({ children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const {
    analyses,
    references,
    matches,
    network,
    preferences,
    updatePreferences,
    currentOperator,
    currentRole,
    operators,
    switchOperator,
    can,
  } = useWorkspace();
  const { counts, lastSyncedAt, isSyncing } = useSyncQueue();

  const pageTitle = location.pathname.startsWith('/analyses/')
    ? 'Analysis Details'
    : ROUTE_TITLES[location.pathname] ?? 'Dashboard';

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  // Global desktop keyboard shortcuts: Ctrl/Cmd+K for Command Palette, Alt+1..5 for rapid switching
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.altKey && e.key === '1') {
        e.preventDefault();
        navigate('/');
      } else if (e.altKey && e.key === '2' && can('upload_images')) {
        e.preventDefault();
        navigate('/analyze');
      } else if (e.altKey && e.key === '3') {
        e.preventDefault();
        navigate('/review-queue');
      } else if (e.altKey && e.key === '4') {
        e.preventDefault();
        navigate('/cases');
      } else if (e.altKey && e.key === '5') {
        e.preventDefault();
        navigate('/sync-center');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate, can]);

  const storageKb = (storageService.getStorageUsageBytes() / 1024).toFixed(1);

  const handleRolePick = (role: UserRole) => {
    const matchingOp = operators.find((op) => op.role === role);
    if (matchingOp) {
      switchOperator(matchingOp.id, role);
    } else {
      updatePreferences({ activeRole: role });
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {/* Persistent Desktop Sidebar (248px) */}
      <div className="hidden lg:block lg:w-[248px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        <Sidebar />
      </div>

      {/* Responsive Narrow-Viewport Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 w-[256px] z-50 shadow-xl">
            <Sidebar
              showCloseButton
              onClose={() => setMobileNavOpen(false)}
              onNavigate={() => setMobileNavOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main Desktop Workbench Column */}
      <div className="flex min-w-0 flex-1 flex-col min-h-screen">
        {/* Top Bar Contract: Breadcrumb — Quick Command + RBAC Role Indicator + Primary Action */}
        <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-4 border-b border-border bg-card px-4 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden h-8 w-8 shrink-0"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </Button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs min-w-0">
              <span className="text-muted-foreground hidden sm:inline whitespace-nowrap">
                VoterGuard
              </span>
              <span className="text-muted-foreground/60 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="text-sm font-semibold text-foreground truncate">{pageTitle}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="hidden md:inline-flex h-8 px-2.5 text-xs text-muted-foreground gap-2"
              onClick={() => setCommandOpen(true)}
            >
              <Command className="h-3.5 w-3.5" />
              <span>Quick Jump</span>
              <kbd className="rounded border border-border bg-muted px-1 font-mono text-[10px] text-foreground">
                Ctrl+K
              </kbd>
            </Button>

            {/* Current RBAC Role Indicator & Switcher */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
                  <ShieldCheck className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span className="hidden sm:inline text-muted-foreground">Role:</span>
                  <span className="font-semibold text-foreground">{currentRole}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  Operator: {currentOperator.name}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-[11px]">
                  Preview RBAC Permission Tier
                </DropdownMenuLabel>
                {ALL_ROLES.map((role) => (
                  <DropdownMenuItem
                    key={role}
                    onClick={() => handleRolePick(role)}
                    className={role === currentRole ? 'bg-muted font-semibold' : ''}
                  >
                    <span>{role}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title={preferences.denseDataMode ? 'Switch to comfortable spacing' : 'Enable dense data mode'}
              aria-label="Toggle dense data mode"
              onClick={() => updatePreferences({ denseDataMode: !preferences.denseDataMode })}
            >
              <Rows3 className={`h-4 w-4 ${preferences.denseDataMode ? 'text-primary' : ''}`} />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label={preferences.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={() =>
                updatePreferences({ theme: preferences.theme === 'dark' ? 'light' : 'dark' })
              }
            >
              {preferences.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>

            {can('upload_images') && (
              <Button size="sm" className="h-8" onClick={() => navigate('/analyze')}>
                <Plus className="h-3.5 w-3.5" />
                <span>Analyze Image</span>
              </Button>
            )}
          </div>
        </header>

        {/* Offline / Sync Alert Strip */}
        {!network.isOnline && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs text-amber-950 dark:text-amber-200 sm:px-5">
            <div className="flex items-center gap-2">
              <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                Offline workspace active. All analyses, reviews, and audit entries are persisted locally ({counts.pending} queued).
              </span>
            </div>
            <button
              type="button"
              onClick={() => updatePreferences({ simulateOffline: false })}
              className="font-medium underline underline-offset-2 cursor-pointer whitespace-nowrap"
            >
              Go Online
            </button>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 px-4 py-4 sm:px-5 lg:px-6">
          <div className="mx-auto max-w-[1440px]">{children}</div>
        </main>

        {/* Desktop Application Status Bar */}
        <footer className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border bg-card px-4 py-1.5 text-[11px] text-muted-foreground sm:px-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-medium text-foreground">
              Role: {currentRole}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Local DB: {analyses.length} analyses / {references.length} refs / {matches.length} matches ({storageKb} KB)
            </span>
            <span aria-hidden="true">·</span>
            <span>{preferences.denseDataMode ? 'Dense Mode' : 'Standard Mode'}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span>
              Sync:{' '}
              <span className="text-foreground font-medium">
                {preferences.syncPaused
                  ? 'Paused'
                  : isSyncing
                    ? 'Syncing…'
                    : !network.isOnline
                      ? `Offline (${counts.actionable} queued)`
                      : counts.failed > 0
                        ? `${counts.failed} failed`
                        : counts.actionable > 0
                          ? `${counts.actionable} pending`
                          : 'Synchronized'}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span>Last Sync: {formatDateTime(lastSyncedAt)}</span>
            <span aria-hidden="true" className="hidden md:inline">·</span>
            <span className="hidden md:inline">Alt+1 Dashboard · Alt+3 Queue · Ctrl+K Jump</span>
          </div>
        </footer>
      </div>

      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
    </div>
  );
}
