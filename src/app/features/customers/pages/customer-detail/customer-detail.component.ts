import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { CustomersService } from '../../services/customers.service';
import {
  CUSTOMER_STATUSES,
  CustomerItem,
  CustomerStatus,
  CustomerUserRef,
} from '../../models/customer.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ROLES } from '../../../../core/models/role.model';
import { UsersService } from '../../../users/services/users.service';
import { UserItem } from '../../../users/models/user.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';
import { EditCustomerModalComponent } from '../../components/edit-customer-modal/edit-customer-modal.component';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';

interface CustomerConfirmDialog {
  type: 'STATUS' | 'REASSIGN' | 'DELETE' | 'RESTORE';
  title: string;
  message: string;
  confirmLabel: string;
  variant: 'primary' | 'danger';
}

@Component({
  selector: 'app-customer-detail',
  imports: [
    RouterLink,
    FormsModule,
    DatePipe,
    EditCustomerModalComponent,
    ConfirmDialogComponent,
  ],
  templateUrl: './customer-detail.component.html',
  styleUrl: './customer-detail.component.scss',
})
export class CustomerDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly customersService = inject(CustomersService);
  private readonly authService = inject(AuthService);
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);

  readonly currentUser = this.authService.currentUser;
  readonly isAdmin = computed(() => this.currentUser()?.role === ROLES.ADMIN);
  readonly statusOptions = CUSTOMER_STATUSES;

  readonly customer = signal<CustomerItem | null>(null);
  readonly isLoading = signal(false);
  readonly loadError = signal<string | null>(null);

  readonly isUpdatingStatus = signal(false);
  readonly isReassigning = signal(false);
  readonly isDeleting = signal(false);
  readonly isRestoring = signal(false);
  readonly isConfirmingDelete = signal(false);
  readonly isEditModalOpen = signal(false);
  readonly pendingConfirm = signal<CustomerConfirmDialog | null>(null);

  readonly assignableUsers = signal<UserItem[]>([]);

  selectedStatus: CustomerStatus = 'ACTIVE';
  selectedAssigneeId = '';

  readonly canEditCustomer = computed(() => {
    const current = this.customer();
    const user = this.currentUser();
    if (!current || !user || current.isDeleted) {
      return false;
    }
    if (user.role === ROLES.ADMIN) {
      return true;
    }
    const createdById = this.extractUserId(current.createdBy);
    const assignedToId = this.extractUserId(current.assignedTo);
    return user.id === createdById || user.id === assignedToId;
  });

  readonly canDeleteCustomer = computed(() => {
    const current = this.customer();
    const user = this.currentUser();
    if (!current || !user || current.isDeleted) {
      return false;
    }
    if (user.role === ROLES.ADMIN) {
      return true;
    }
    return user.id === this.extractUserId(current.createdBy);
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadCustomer(id);
    }

    if (this.isAdmin()) {
      this.usersService.getUsers({ isActive: 'true', limit: 100 }).subscribe({
        next: (response) => this.assignableUsers.set(response.users),
      });
    }
  }

  loadCustomer(customerId: string): void {
    this.isLoading.set(true);
    this.loadError.set(null);

    this.customersService
      .getCustomerById(customerId)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => this.applyCustomer(response.customer),
        error: (error: HttpErrorResponse) => {
          this.loadError.set(
            extractApiErrorMessage(error, 'Failed to load customer details.')
          );
        },
      });
  }

  openEditModal(): void {
    this.isEditModalOpen.set(true);
  }

  closeEditModal(): void {
    this.isEditModalOpen.set(false);
  }

  onCustomerUpdated(updatedCustomer: CustomerItem): void {
    this.applyCustomer(updatedCustomer);
    this.isEditModalOpen.set(false);
    this.toastService.success('Customer details updated successfully.', 'Customer Updated');
  }

  openStatusConfirm(): void {
    const current = this.customer();
    if (!current || this.selectedStatus === current.status || this.isUpdatingStatus()) {
      return;
    }
    this.pendingConfirm.set({
      type: 'STATUS',
      title: 'Confirm Status Change',
      message: `Change customer "${current.name}" status from ${current.status} to ${this.selectedStatus}?`,
      confirmLabel: 'Yes, Update Status',
      variant: 'primary',
    });
  }

  openReassignConfirm(): void {
    const current = this.customer();
    if (!current || !this.selectedAssigneeId || this.isReassigning()) {
      return;
    }
    const target = this.assignableUsers().find((u) => u.id === this.selectedAssigneeId);
    const targetLabel = target
      ? `${target.name} (@${target.username})`
      : this.selectedAssigneeId;

    this.pendingConfirm.set({
      type: 'REASSIGN',
      title: 'Confirm Customer Reassignment',
      message: `Reassign customer "${current.name}" to ${targetLabel}?`,
      confirmLabel: 'Yes, Reassign',
      variant: 'primary',
    });
  }

  openDeleteConfirm(): void {
    const current = this.customer();
    if (!current || this.isDeleting()) {
      return;
    }
    this.pendingConfirm.set({
      type: 'DELETE',
      title: 'Confirm Customer Deletion',
      message: `Soft-delete customer "${current.name}"? Admin can restore it later.`,
      confirmLabel: 'Yes, Delete Customer',
      variant: 'danger',
    });
  }

  openRestoreConfirm(): void {
    const current = this.customer();
    if (!current || this.isRestoring()) {
      return;
    }
    this.pendingConfirm.set({
      type: 'RESTORE',
      title: 'Confirm Customer Restore',
      message: `Restore deleted customer "${current.name}" so it returns to active lists?`,
      confirmLabel: 'Yes, Restore',
      variant: 'primary',
    });
  }

  isAssigneeUnchanged(): boolean {
    const current = this.customer();
    if (!current || !this.selectedAssigneeId) {
      return true;
    }
    return this.selectedAssigneeId === this.extractUserId(current.assignedTo);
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

    switch (dialog.type) {
      case 'STATUS':
        this.updateStatus();
        break;
      case 'REASSIGN':
        this.reassignCustomer();
        break;
      case 'DELETE':
        this.confirmSoftDelete();
        break;
      case 'RESTORE':
        this.restoreCustomer();
        break;
    }
  }

  updateStatus(): void {
    const current = this.customer();
    if (!current) {
      return;
    }

    this.isUpdatingStatus.set(true);

    this.customersService
      .updateCustomerStatus(current.id, this.selectedStatus)
      .pipe(finalize(() => this.isUpdatingStatus.set(false)))
      .subscribe({
        next: (response) => {
          this.applyCustomer(response.customer);
          this.toastService.success(
            response.message || 'Customer status updated successfully.',
            'Status Updated'
          );
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to update customer status.'),
            'Status Update Failed'
          );
        },
      });
  }

  reassignCustomer(): void {
    const current = this.customer();
    if (!current || !this.selectedAssigneeId) {
      return;
    }

    this.isReassigning.set(true);

    this.customersService
      .reassignCustomer(current.id, this.selectedAssigneeId)
      .pipe(finalize(() => this.isReassigning.set(false)))
      .subscribe({
        next: (response) => {
          this.applyCustomer(response.customer);
          this.toastService.success(
            response.message || 'Customer reassigned successfully.',
            'Customer Reassigned'
          );
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to reassign customer.'),
            'Reassignment Failed'
          );
        },
      });
  }

  startDeleteConfirmation(): void {
    this.isConfirmingDelete.set(true);
  }

  cancelDeleteConfirmation(): void {
    if (!this.isDeleting()) {
      this.isConfirmingDelete.set(false);
    }
  }

  confirmSoftDelete(): void {
    const current = this.customer();
    if (!current) {
      return;
    }

    this.isDeleting.set(true);

    this.customersService
      .softDeleteCustomer(current.id)
      .pipe(finalize(() => this.isDeleting.set(false)))
      .subscribe({
        next: (response) => {
          this.isConfirmingDelete.set(false);
          this.applyCustomer(response.customer);
          this.toastService.success(
            response.message || 'Customer deleted successfully.',
            'Customer Deleted'
          );
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to delete customer.'),
            'Delete Failed'
          );
        },
      });
  }

  restoreCustomer(): void {
    const current = this.customer();
    if (!current) {
      return;
    }

    this.isRestoring.set(true);

    this.customersService
      .restoreCustomer(current.id)
      .pipe(finalize(() => this.isRestoring.set(false)))
      .subscribe({
        next: (response) => {
          this.applyCustomer(response.customer);
          this.toastService.success(
            response.message || 'Customer restored successfully.',
            'Customer Restored'
          );
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to restore customer.'),
            'Restore Failed'
          );
        },
      });
  }

  formatUserRef(ref: CustomerUserRef | string | null): string {
    if (!ref) {
      return 'Unassigned';
    }
    if (typeof ref === 'string') {
      return ref;
    }
    return `${ref.name} (@${ref.username})`;
  }

  private applyCustomer(customer: CustomerItem): void {
    this.customer.set(customer);
    this.selectedStatus = customer.status;
    this.selectedAssigneeId = this.extractUserId(customer.assignedTo) || '';
    this.isConfirmingDelete.set(false);
  }

  private extractUserId(ref: CustomerUserRef | string | null | undefined): string | null {
    if (!ref) {
      return null;
    }
    return typeof ref === 'string' ? ref : ref.id;
  }
}
