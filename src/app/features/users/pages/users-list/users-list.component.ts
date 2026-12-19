import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { UsersService } from '../../services/users.service';
import { UserItem, UsersPagination } from '../../models/user.model';
import { ROLES, UserRole } from '../../../../core/models/role.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';
import { CreateUserModalComponent } from '../../components/create-user-modal/create-user-modal.component';
import { EditUserModalComponent } from '../../components/edit-user-modal/edit-user-modal.component';
import { ResetPasswordModalComponent } from '../../components/reset-password-modal/reset-password-modal.component';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';

interface UsersListConfirmDialog {
  type: 'RESET_PASSWORD' | 'TOGGLE_STATUS';
  title: string;
  message: string;
  confirmLabel: string;
  variant: 'primary' | 'danger';
  user: UserItem;
}

@Component({
  selector: 'app-users-list',
  imports: [
    FormsModule,
    DatePipe,
    CreateUserModalComponent,
    EditUserModalComponent,
    ResetPasswordModalComponent,
    ConfirmDialogComponent,
  ],
  templateUrl: './users-list.component.html',
  styleUrl: './users-list.component.scss',
})
export class UsersListComponent implements OnInit {
  private readonly usersService = inject(UsersService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly currentUser = this.authService.currentUser;

  readonly roleOptions: readonly UserRole[] = [
    ROLES.ADMIN,
    ROLES.CUSTOMER_LEVEL_1,
    ROLES.CUSTOMER_LEVEL_2,
    ROLES.CUSTOMER_LEVEL_3,
  ];

  readonly users = signal<UserItem[]>([]);
  readonly pagination = signal<UsersPagination>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });
  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly isCreateModalOpen = signal(false);
  readonly editingUser = signal<UserItem | null>(null);
  readonly resettingUser = signal<UserItem | null>(null);
  readonly togglingUserId = signal<string | null>(null);
  readonly pendingConfirm = signal<UsersListConfirmDialog | null>(null);

  searchTerm = '';
  selectedRole: UserRole | '' = '';
  selectedStatus: '' | 'true' | 'false' = '';
  currentPage = 1;
  readonly pageSize = 10;

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.usersService
      .getUsers({
        search: this.searchTerm,
        role: this.selectedRole,
        isActive: this.selectedStatus,
        page: this.currentPage,
        limit: this.pageSize,
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          this.users.set(response.users);
          this.pagination.set(response.pagination);
        },
        error: (error: HttpErrorResponse) => {
          const message =
            (error.error as { message?: string } | null)?.message ||
            'Failed to load users. Please try again.';
          this.errorMessage.set(message);
        },
      });
  }

  applyFilters(): void {
    this.currentPage = 1;
    this.loadUsers();
  }

  resetFilters(): void {
    this.searchTerm = '';
    this.selectedRole = '';
    this.selectedStatus = '';
    this.currentPage = 1;
    this.loadUsers();
  }

  goToPage(page: number): void {
    const totalPages = this.pagination().totalPages;
    if (page < 1 || page > totalPages || page === this.currentPage) {
      return;
    }
    this.currentPage = page;
    this.loadUsers();
  }

  openCreateModal(): void {
    this.successMessage.set(null);
    this.isCreateModalOpen.set(true);
  }

  closeCreateModal(): void {
    this.isCreateModalOpen.set(false);
  }

  onUserCreated(user: UserItem): void {
    this.isCreateModalOpen.set(false);
    const message = `User "${user.username}" (${user.role}) created successfully.`;
    this.successMessage.set(message);
    this.toastService.success(message, 'User Created');
    this.currentPage = 1;
    this.loadUsers();
  }

  openEditModal(user: UserItem): void {
    this.successMessage.set(null);
    this.errorMessage.set(null);
    this.editingUser.set(user);
  }

  closeEditModal(): void {
    this.editingUser.set(null);
  }

  onUserUpdated(updatedUser: UserItem): void {
    this.editingUser.set(null);
    const message = `User "${updatedUser.username}" updated successfully.`;
    this.successMessage.set(message);
    this.toastService.success(message, 'User Updated');
    this.users.update((list) =>
      list.map((item) => (item.id === updatedUser.id ? updatedUser : item))
    );

    if (this.currentUser()?.id === updatedUser.id) {
      this.authService.fetchCurrentUser().subscribe();
    }
  }

  openResetPasswordConfirm(user: UserItem): void {
    this.pendingConfirm.set({
      type: 'RESET_PASSWORD',
      title: 'Confirm Password Reset',
      message: `Open the password reset dialog for "${user.name}" (@${user.username})?`,
      confirmLabel: 'Yes, Continue',
      variant: 'primary',
      user,
    });
  }

  openToggleStatusConfirm(user: UserItem): void {
    if (this.togglingUserId() === user.id) {
      return;
    }
    const willDeactivate = user.isActive;
    this.pendingConfirm.set({
      type: 'TOGGLE_STATUS',
      title: willDeactivate ? 'Confirm User Deactivation' : 'Confirm User Activation',
      message: willDeactivate
        ? `Deactivate "${user.name}" (@${user.username})? They will immediately lose access to the CRM.`
        : `Activate "${user.name}" (@${user.username}) so they can sign in again?`,
      confirmLabel: willDeactivate ? 'Yes, Deactivate' : 'Yes, Activate',
      variant: willDeactivate ? 'danger' : 'primary',
      user,
    });
  }

  cancelConfirm(): void {
    this.pendingConfirm.set(null);
  }

  confirmPendingAction(): void {
    const dialog = this.pendingConfirm();
    if (!dialog) {
      return;
    }
    this.pendingConfirm.set(null);

    if (dialog.type === 'RESET_PASSWORD') {
      this.openResetPasswordModal(dialog.user);
    } else {
      this.toggleUserStatus(dialog.user);
    }
  }

  toggleUserStatus(user: UserItem): void {
    if (this.togglingUserId() === user.id) {
      return;
    }

    const nextStatus = !user.isActive;
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.togglingUserId.set(user.id);

    this.usersService
      .updateUserStatus(user.id, nextStatus)
      .pipe(finalize(() => this.togglingUserId.set(null)))
      .subscribe({
        next: (response) => {
          this.users.update((list) =>
            list.map((item) => (item.id === response.user.id ? response.user : item))
          );
          this.successMessage.set(response.message);
          this.toastService.success(response.message, 'Status Updated');
        },
        error: (error: HttpErrorResponse) => {
          const message = extractApiErrorMessage(
            error,
            'Failed to update user status. Please try again.'
          );
          this.errorMessage.set(message);
          this.toastService.error(message);
        },
      });
  }

  openResetPasswordModal(user: UserItem): void {
    this.successMessage.set(null);
    this.errorMessage.set(null);
    this.resettingUser.set(user);
  }

  closeResetPasswordModal(): void {
    this.resettingUser.set(null);
  }

  onPasswordReset(user: UserItem): void {
    this.resettingUser.set(null);
    const message = `Password reset for "${user.username}" successfully.`;
    this.successMessage.set(message);
    this.toastService.success(message, 'Password Reset');
  }
}
