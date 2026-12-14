import { UserRole } from '../../../core/models/role.model';

export const CUSTOMER_STATUSES = [
  'ACTIVE',
  'INACTIVE',
  'PROSPECT',
  'CHURNED',
] as const;

export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];

export interface CustomerUserRef {
  id: string;
  name: string;
  username: string;
  role: UserRole;
}

export interface CustomerItem {
  id: string;
  name: string;
  company: string;
  industry: string;
  email?: string;
  phone?: string;
  alternatePhone?: string;
  address?: string;
  notes?: string;
  canViewSensitive: boolean;
  status: CustomerStatus;
  createdBy: CustomerUserRef | string | null;
  assignedTo: CustomerUserRef | string | null;
  isDeleted: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomersPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CustomersListQuery {
  status?: CustomerStatus | '';
  industry?: string;
  includeDeleted?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CustomersListResponse {
  success: boolean;
  customers: CustomerItem[];
  pagination: CustomersPagination;
}

export interface CreateCustomerRequest {
  name: string;
  company?: string;
  industry?: string;
  email?: string;
  phone?: string;
  alternatePhone?: string;
  address?: string;
  notes?: string;
  status?: CustomerStatus;
  assignedTo?: string;
}

export interface UpdateCustomerRequest {
  name?: string;
  company?: string;
  industry?: string;
  email?: string;
  phone?: string;
  alternatePhone?: string;
  address?: string;
  notes?: string;
  status?: CustomerStatus;
}

export interface CustomerMutationResponse {
  success: boolean;
  message?: string;
  customer: CustomerItem;
}

export interface BulkCustomerValidationError {
  row: number;
  message: string;
}

export interface BulkImportCustomersResponse {
  success: boolean;
  message: string;
  importedCount: number;
}

export interface BulkUpdateCustomersRequest {
  customerIds: string[];
  updates: {
    status?: CustomerStatus;
    industry?: string;
    assignedTo?: string;
  };
}

export interface BulkUpdateCustomersResponse {
  success: boolean;
  message: string;
  matchedCount: number;
  modifiedCount: number;
}

export interface BulkDeleteCustomersResponse {
  success: boolean;
  message: string;
  deletedCount: number;
}
