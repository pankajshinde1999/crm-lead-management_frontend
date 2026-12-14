import { UserRole } from '../../../core/models/role.model';

export const LEAD_SOURCES = [
  'WEBSITE',
  'REFERRAL',
  'COLD_CALL',
  'SOCIAL_MEDIA',
  'EMAIL_CAMPAIGN',
  'OTHER',
] as const;

export type LeadSource = (typeof LEAD_SOURCES)[number];

export const LEAD_STATUSES = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'PROPOSAL',
  'WON',
  'LOST',
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_DELETION_STATUSES = [
  'NONE',
  'PENDING',
  'APPROVED',
  'REJECTED',
  'CANCELLED',
] as const;

export type LeadDeletionStatus = (typeof LEAD_DELETION_STATUSES)[number];

export interface LeadUserRef {
  id: string;
  name: string;
  username: string;
  role: UserRole;
}

export interface LeadDeletionRequest {
  status: LeadDeletionStatus;
  reason: string;
  requestedBy: LeadUserRef | string | null;
  requestedAt: string | null;
  reviewedBy: LeadUserRef | string | null;
  reviewedAt: string | null;
  reviewNote: string;
}

export interface LeadItem {
  id: string;
  title: string;
  company: string;
  contactName: string;
  email?: string;
  phone?: string;
  alternatePhone?: string;
  address?: string;
  notes?: string;
  canViewSensitive: boolean;
  source: LeadSource;
  status: LeadStatus;
  estimatedValue: number;
  ownerRole: UserRole;
  createdBy: LeadUserRef | string | null;
  assignedTo: LeadUserRef | string | null;
  isDeleted: boolean;
  deletedAt: string | null;
  deletionRequest: LeadDeletionRequest;
  createdAt: string;
  updatedAt: string;
}

export interface LeadsPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface LeadsListQuery {
  status?: LeadStatus | '';
  source?: LeadSource | '';
  ownerRole?: UserRole | '';
  deletionStatus?: LeadDeletionStatus | '';
  includeDeleted?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

export interface LeadsListResponse {
  success: boolean;
  leads: LeadItem[];
  pagination: LeadsPagination;
}

export interface CreateLeadRequest {
  title: string;
  company?: string;
  contactName: string;
  email?: string;
  phone?: string;
  alternatePhone?: string;
  address?: string;
  notes?: string;
  source?: LeadSource;
  status?: LeadStatus;
  estimatedValue?: number;
  assignedTo?: string;
}

export interface LeadMutationResponse {
  success: boolean;
  message?: string;
  lead: LeadItem;
}

export interface UpdateLeadRequest {
  title?: string;
  company?: string;
  contactName?: string;
  email?: string;
  phone?: string;
  alternatePhone?: string;
  address?: string;
  notes?: string;
  source?: LeadSource;
  status?: LeadStatus;
  estimatedValue?: number;
}

export interface ReviewDeletionPayload {
  action: 'APPROVE' | 'REJECT';
  reviewNote?: string;
}

export interface BulkImportValidationError {
  row: number;
  message: string;
}

export interface BulkImportLeadsResponse {
  success: boolean;
  message: string;
  importedCount: number;
}

export interface BulkUpdateLeadsRequest {
  leadIds: string[];
  updates: {
    status?: LeadStatus;
    source?: LeadSource;
    assignedTo?: string;
  };
}

export interface BulkUpdateLeadsResponse {
  success: boolean;
  message: string;
  matchedCount: number;
  modifiedCount: number;
}

export interface BulkDeleteLeadsResponse {
  success: boolean;
  message: string;
  deletedCount: number;
}
