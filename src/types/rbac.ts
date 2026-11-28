export type UserRole =
  | 'Viewer'
  | 'Reviewer'
  | 'Senior Reviewer'
  | 'Investigator'
  | 'Administrator';

export type Permission =
  | 'view_analyses'
  | 'view_reports'
  | 'view_audit'
  | 'upload_images'
  | 'run_analysis'
  | 'review_matches'
  | 'add_notes'
  | 'override_decisions'
  | 'resolve_conflicts'
  | 'approve_final_reviews'
  | 'manage_cases'
  | 'create_investigations'
  | 'escalate_records'
  | 'configure_system'
  | 'manage_users'
  | 'configure_sync'
  | 'manage_integrations'
  | 'view_security_events'
  | 'export_reports'
  | 'manage_references';

export const ALL_ROLES: UserRole[] = [
  'Viewer',
  'Reviewer',
  'Senior Reviewer',
  'Investigator',
  'Administrator',
];

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  Viewer: ['view_analyses', 'view_reports', 'view_audit'],
  Reviewer: [
    'view_analyses',
    'view_reports',
    'view_audit',
    'upload_images',
    'run_analysis',
    'review_matches',
    'add_notes',
    'export_reports',
    'manage_references',
  ],
  'Senior Reviewer': [
    'view_analyses',
    'view_reports',
    'view_audit',
    'upload_images',
    'run_analysis',
    'review_matches',
    'add_notes',
    'override_decisions',
    'resolve_conflicts',
    'approve_final_reviews',
    'export_reports',
    'manage_references',
  ],
  Investigator: [
    'view_analyses',
    'view_reports',
    'view_audit',
    'upload_images',
    'run_analysis',
    'review_matches',
    'add_notes',
    'override_decisions',
    'manage_cases',
    'create_investigations',
    'escalate_records',
    'export_reports',
    'manage_references',
  ],
  Administrator: [
    'view_analyses',
    'view_reports',
    'view_audit',
    'upload_images',
    'run_analysis',
    'review_matches',
    'add_notes',
    'override_decisions',
    'resolve_conflicts',
    'approve_final_reviews',
    'manage_cases',
    'create_investigations',
    'escalate_records',
    'configure_system',
    'manage_users',
    'configure_sync',
    'manage_integrations',
    'view_security_events',
    'export_reports',
    'manage_references',
  ],
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  Viewer: 'Read-only access to analyses, reports, and audit logs.',
  Reviewer: 'Upload images, run technical screening, and submit advisory review notes.',
  'Senior Reviewer': 'Override reviewer decisions, resolve sync conflicts, and approve final reviews.',
  Investigator: 'Open and manage investigation cases, collect evidence, and escalate records.',
  Administrator: 'Full system configuration, RBAC user management, sync controls, and security oversight.',
};

export interface OperatorAccount {
  id: string;
  name: string;
  title: string;
  email: string;
  role: UserRole;
  department: string;
  avatarUrl: string;
  active: boolean;
  lastActiveAt: string;
}

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
