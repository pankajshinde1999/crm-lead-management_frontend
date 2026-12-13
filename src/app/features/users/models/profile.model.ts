import { UserRole } from '../../../core/models/role.model';

export interface NotificationPreferences {
  emailNotifications: boolean;
  inAppNotifications: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  email: string;
  phone: string;
  notificationPreferences: NotificationPreferences;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileResponse {
  success: boolean;
  profile: UserProfile;
  message?: string;
}

export interface UpdateProfileRequest {
  name: string;
  email: string;
  phone: string;
  notificationPreferences: NotificationPreferences;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordResponse {
  success: boolean;
  message: string;
}
