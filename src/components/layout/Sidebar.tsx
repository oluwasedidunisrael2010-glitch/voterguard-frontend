import { NavLink } from 'react-router-dom';
import {
  Briefcase,
  ClipboardCheck,
  Database,
  FileBarChart2,
  GitCompareArrows,
  History,
  ImagePlus,
  LayoutDashboard,
  RefreshCw,
  Settings,
  Shield,
  ShieldAlert,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useSyncQueue } from '@/src/hooks/useSyncQueue';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { Avatar } from '@/src/components/ui/avatar';
import { Button } from '@/src/components/ui/button';
import { Switch } from '@/src/components/ui/switch';
import { cn } from '@/src/utils/cn';

interface SidebarProps {
  onNavigate?: () => void;
  showCloseButton?: boolean;
  onClose?: () => void;
}

export function Sidebar({ onNavigate, showCloseButton = false, onClose }: SidebarProps) {
  const {
    references,
    matches,
    cases,
    securityEvents,
    network,
    preferences,
    updatePreferences,
    currentOperator,
    currentRole,
    can,
    syncNow,
  } = useWorkspace();
  const { counts, isSyncing } = useSyncQueue();

  const pendingReviewCount = matches.filter(
    (m) => m.reviewStatus === 'Pending' || m.reviewStatus === 'Needs More Information',
  ).length;
  const openCasesCount = cases.filter((c) => c.status !== 'Closed' && c.status !== 'Resolved').length;
  const unackSecurityCount = securityEvents.filter((s) => !s.acknowledged).length;

  const navItems = [
    {
      to: '/',
      label: 'Dashboard',
      icon: LayoutDashboard,
      end: true,
      count: null as number | null,
      visible: true,
    },
    {
      to: '/analyze',
      label: 'Analyze Image',
      icon: ImagePlus,
      end: false,
      count: null,
      visible: can('upload_images'),
    },
    {
      to: '/references',
      label: 'Reference Collection',
      icon: Database,
      end: false,
      count: references.length,
      visible: true,
    },
    {
      to: '/matches',
      label: 'Potential Matches',
      icon: GitCompareArrows,
      end: false,
      count: matches.length,
      visible: true,
    },
    {
      to: '/review-queue',
      label: 'Review Queue',
      icon: ClipboardCheck,
      end: false,
      count: pendingReviewCount > 0 ? pendingReviewCount : null,
      visible: true,
    },
    {
      to: '/cases',
      label: 'Cases',
      icon: Briefcase,
      end: false,
      count: openCasesCount > 0 ? openCasesCount : null,
      visible: true,
    },
    {
      to: '/audit-log',
      label: 'Audit Log',
      icon: History,
      end: false,
      count: null,
      visible: can('view_audit'),
    },
    {
      to: '/sync-center',
      label: 'Sync Center',
      icon: RefreshCw,
      end: false,
      count: counts.actionable > 0 ? counts.actionable : null,
      alert: counts.failed > 0 || counts.conflict > 0,
      visible: true,
    },
    {
      to: '/reports',
      label: 'Reports',
      icon: FileBarChart2,
      end: false,
      count: null,
      visible: can('view_reports'),
    },
    {
      to: '/security-center',
      label: 'Security Center',
      icon: ShieldAlert,
      end: false,
      count: unackSecurityCount > 0 ? unackSecurityCount : null,
      alert: unackSecurityCount > 0,
      visible: can('view_security_events'),
    },
    {
      to: '/settings',
      label: 'Settings',
      icon: Settings,
      end: false,
      count: null,
      visible: true,
    },
  ].filter((item) => item.visible);

  return (
    <aside className="flex h-full w-full flex-col border-r border-border bg-card text-card-foreground">
      {/* Application Brand Header */}
      <div className="flex h-12 items-center justify-between border-b border-border px-4 shrink-0">
        <NavLink
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-2 text-sm font-bold tracking-tight text-foreground whitespace-nowrap shrink-0"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded bg-primary text-primary-foreground">
            <Shield className="h-3.5 w-3.5" />
          </span>
          <span>VoterGuard</span>
        </NavLink>
        {showCloseButton && (
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close sidebar">
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Navigation Links */}
      <nav aria-label="VoterGuard workspace navigation" className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'group flex items-center justify-between rounded px-2.5 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap',
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-2 truncate">
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        isActive
                          ? 'text-primary-foreground'
                          : 'text-muted-foreground group-hover:text-foreground',
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== null && (
                    <span
                      className={cn(
                        'ml-2 font-mono text-[11px] tabular-nums',
                        isActive
                          ? 'text-primary-foreground/90'
                          : item.alert
                            ? 'text-destructive font-semibold'
                            : 'text-muted-foreground',
                      )}
                    >
                      {item.count}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Local-First Sync & Operator Panel */}
      <div className="border-t border-border p-3 space-y-2.5 bg-muted/20">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            {network.isOnline ? (
              <Wifi className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            )}
            <span>{network.isOnline ? 'Online' : 'Offline Mode'}</span>
          </div>
          <Switch
            aria-label="Toggle offline mode"
            checked={!preferences.simulateOffline}
            onCheckedChange={(checked) => updatePreferences({ simulateOffline: !checked })}
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="tabular-nums truncate">
            {preferences.syncPaused
              ? 'Sync paused'
              : counts.actionable === 0
                ? 'Local DB synchronized'
                : `${counts.actionable} queued locally`}
          </span>
          {counts.actionable > 0 && network.isOnline && !preferences.syncPaused && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => void syncNow(false)}
              className="font-medium text-primary hover:underline cursor-pointer whitespace-nowrap"
            >
              {isSyncing ? 'Syncing…' : 'Sync'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-border pt-2.5">
          <Avatar src={currentOperator.avatarUrl} name={currentOperator.name} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-foreground">{currentOperator.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{currentRole}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
