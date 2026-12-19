import { UserRole } from '../../../core/models/role.model';

export const FOLLOW_UP_ENTITY_TYPES = ['LEAD', 'CUSTOMER'] as const;
export type FollowUpEntityType = (typeof FOLLOW_UP_ENTITY_TYPES)[number];

export const FOLLOW_UP_TYPES = [
  'CALL',
  'EMAIL',
  'MEETING',
  'WHATSAPP',
  'OTHER',
] as const;
export type FollowUpType = (typeof FOLLOW_UP_TYPES)[number];

export const FOLLOW_UP_STATUSES = [
  'PENDING',
  'COMPLETED',
  'CANCELLED',
  'MISSED',
] as const;
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];

export interface FollowUpUserRef {
  id: string;
  name: string;
  username: string;
  role: UserRole;
}

export interface LinkedRecordSummary {
  id: string;
  label: string;
  company: string;
  status: string;
  isDeleted: boolean;
}

export interface FollowUpItem {
  id: string;
  title: string;
  entityType: FollowUpEntityType;
  entityId: string;
  linkedRecord: LinkedRecordSummary | null;
  followUpType: FollowUpType;
  scheduledAt: string;
  status: FollowUpStatus;
  notes: string;
  outcome: string;
  completedAt: string | null;
  completedBy: FollowUpUserRef | string | null;
  createdBy: FollowUpUserRef | string | null;
  assignedTo: FollowUpUserRef | string | null;
  isDeleted: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FollowUpsPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface FollowUpsListQuery {
  status?: FollowUpStatus | '';
  followUpType?: FollowUpType | '';
  entityType?: FollowUpEntityType | '';
  entityId?: string;
  includeDeleted?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

export interface FollowUpsListResponse {
  success: boolean;
  followUps: FollowUpItem[];
  pagination: FollowUpsPagination;
}

export interface CreateFollowUpRequest {
  title: string;
  entityType: FollowUpEntityType;
  entityId: string;
  followUpType?: FollowUpType;
  scheduledAt: string;
  notes?: string;
  assignedTo?: string;
}

export interface UpdateFollowUpRequest {
  title?: string;
  followUpType?: FollowUpType;
  scheduledAt?: string;
  status?: FollowUpStatus;
  notes?: string;
  outcome?: string;
}

export interface FollowUpMutationResponse {
  success: boolean;
  message?: string;
  followUp: FollowUpItem;
}
