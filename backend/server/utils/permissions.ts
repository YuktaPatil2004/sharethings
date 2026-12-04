import type { UserRole } from '../types.ts';

export type AdminPermission =
  | 'overview'
  | 'moderateListings'
  | 'resolveCases'
  | 'issueRefunds'
  | 'manageUsers'
  | 'manageConfig'
  | 'manageCommission'
  | 'exportLedger';

const PERMISSION_ROLES: Record<AdminPermission, readonly UserRole[]> = {
  overview: ['admin', 'moderator', 'support', 'finance'],
  moderateListings: ['admin', 'moderator'],
  resolveCases: ['admin', 'support', 'finance'],
  issueRefunds: ['admin', 'finance'],
  manageUsers: ['admin'],
  manageConfig: ['admin'],
  manageCommission: ['admin', 'finance'],
  exportLedger: ['admin', 'finance'],
};

export function hasAdminPermission(role: UserRole, permission: AdminPermission): boolean {
  return role === 'super_admin' || PERMISSION_ROLES[permission].includes(role);
}
