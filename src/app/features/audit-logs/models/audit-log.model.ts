import { UserRole } from '../../../core/models/role.model';

export const AUDIT_MODULES = [
  'USERS',
  'PROFILE',
  'LEADS',
  'CUSTOMERS',
  'FOLLOW_UPS',
  'TASKS',
  'REPORTS',
  'BULK',
  'SETTINGS',
] as const;

export interface AuditActorRef {
  id: string;
  name: string;
  username: string;
  role: UserRole;
}

export interface AuditLogItem {
  id: string;
  action: string;
  module: string;
  entityId: string | null;
  performedBy: AuditActorRef | null;
  performedByRole: UserRole;
  details: Record<string, unknown>;
  ipAddress: string;
  createdAt: string;
}

export interface AuditLogsPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AuditLogsListQuery {
  module?: string;
  action?: string;
  performedBy?: string;
  page?: number;
  limit?: number;
}

export interface AuditLogsListResponse {
  success: boolean;
  auditLogs: AuditLogItem[];
  pagination: AuditLogsPagination;
}

export interface AuditLogDetailResponse {
  success: boolean;
  auditLog: AuditLogItem;
}
