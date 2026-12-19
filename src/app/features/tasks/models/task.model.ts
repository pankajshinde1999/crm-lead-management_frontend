import { UserRole } from '../../../core/models/role.model';

export const TASK_ENTITY_TYPES = ['NONE', 'LEAD', 'CUSTOMER'] as const;
export type TaskEntityType = (typeof TASK_ENTITY_TYPES)[number];

export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export interface TaskUserRef {
  id: string;
  name: string;
  username: string;
  role: UserRole;
}

export interface TaskLinkedRecord {
  id: string;
  label: string;
  company: string;
  status: string;
  isDeleted: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  entityType: TaskEntityType;
  entityId: string | null;
  linkedRecord: TaskLinkedRecord | null;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
  completedAt: string | null;
  completedBy: TaskUserRef | string | null;
  createdBy: TaskUserRef | string | null;
  assignedTo: TaskUserRef | string | null;
  isDeleted: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TasksPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface TasksListQuery {
  status?: TaskStatus | '';
  priority?: TaskPriority | '';
  entityType?: TaskEntityType | '';
  includeDeleted?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

export interface TasksListResponse {
  success: boolean;
  tasks: TaskItem[];
  pagination: TasksPagination;
}

export interface CreateTaskRequest {
  title: string;
  description?: string;
  entityType?: TaskEntityType;
  entityId?: string | null;
  priority?: TaskPriority;
  dueDate?: string | null;
  assignedTo?: string;
}

export interface UpdateTaskRequest {
  title?: string;
  description?: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  dueDate?: string | null;
}

export interface TaskMutationResponse {
  success: boolean;
  message?: string;
  task: TaskItem;
}
