import { UserRole } from '../../../core/models/role.model';

export interface UserItem {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UsersPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface UsersListQuery {
  role?: UserRole | '';
  isActive?: '' | 'true' | 'false';
  search?: string;
  page?: number;
  limit?: number;
}

export interface UsersListResponse {
  success: boolean;
  users: UserItem[];
  pagination: UsersPagination;
}

export interface CreateUserRequest {
  name: string;
  username: string;
  password: string;
  role: UserRole;
  isActive: boolean;
}

export interface CreateUserResponse {
  success: boolean;
  message: string;
  user: UserItem;
}

export interface UpdateUserRequest {
  name?: string;
  username?: string;
  role?: UserRole;
}

export interface UpdateUserStatusRequest {
  isActive: boolean;
}

export interface ResetPasswordRequest {
  newPassword: string;
}

export interface UserMutationResponse {
  success: boolean;
  message: string;
  user: UserItem;
}
