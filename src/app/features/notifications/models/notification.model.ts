import { UserRole } from '../../../core/models/role.model';

export const NOTIFICATION_MODULES = [
  'LEADS',
  'CUSTOMERS',
  'FOLLOW_UPS',
  'TASKS',
  'USERS',
  'SYSTEM',
] as const;

export type NotificationModule = (typeof NOTIFICATION_MODULES)[number];

export interface NotificationUserRef {
  id: string;
  name: string;
  username: string;
  role: UserRole;
}

export interface NotificationItem {
  id: string;
  recipient: NotificationUserRef | string | null;
  type: string;
  title: string;
  message: string;
  module: NotificationModule;
  entityId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdBy: NotificationUserRef | string | null;
  createdAt: string;
}

export interface NotificationsPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface NotificationsListQuery {
  isRead?: 'true' | 'false' | '';
  module?: NotificationModule | '';
  scope?: 'all' | 'mine';
  page?: number;
  limit?: number;
}

export interface NotificationsListResponse {
  success: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  pagination: NotificationsPagination;
}

export interface NotificationReadResponse {
  success: boolean;
  message: string;
  notification?: NotificationItem;
  modifiedCount?: number;
}

export interface UnreadCountResponse {
  success: boolean;
  unreadCount: number;
}
