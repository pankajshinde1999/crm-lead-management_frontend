import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { CustomersService } from '../../services/customers.service';
import {
  CUSTOMER_STATUSES,
  CustomerItem,
  CustomerStatus,
  CustomerUserRef,
  CustomersPagination,
} from '../../models/customer.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ROLES } from '../../../../core/models/role.model';
import { UsersService } from '../../../users/services/users.service';
import { UserItem } from '../../../users/models/user.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';
import {
  extractFilenameFromDisposition,
  triggerBlobDownload,
} from '../../../../core/utils/file-download.util';
import { CreateCustomerModalComponent } from '../../components/create-customer-modal/create-customer-modal.component';
import { BulkImportCustomersModalComponent } from '../../components/bulk-import-customers-modal/bulk-import-customers-modal.component';

@Component({
  selector: 'app-customers-list',
  imports: [
    FormsModule,
    DatePipe,
    RouterLink,
    CreateCustomerModalComponent,
    BulkImportCustomersModalComponent,
  ],
  templateUrl: './customers-list.component.html',
  styleUrl: './customers-list.component.scss',
})
export class CustomersListComponent implements OnInit {
  private readonly customersService = inject(CustomersService);
  private readonly authService = inject(AuthService);
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);

  readonly currentUser = this.authService.currentUser;
  readonly isAdmin = computed(() => this.currentUser()?.role === ROLES.ADMIN);

  readonly statusOptions = CUSTOMER_STATUSES;

  readonly customers = signal<CustomerItem[]>([]);
  readonly pagination = signal<CustomersPagination>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });
  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly isCreateModalOpen = signal(false);
  readonly isBulkImportOpen = signal(false);
  readonly isExporting = signal(false);
  readonly isBulkProcessing = signal(false);
  readonly restoringId = signal<string | null>(null);
  readonly selectedCustomerIds = signal<string[]>([]);
  readonly assignableUsers = signal<UserItem[]>([]);

  readonly selectableCustomers = computed(() =>
    this.customers().filter((customer) => !customer.isDeleted)
  );

  readonly allSelectableChecked = computed(() => {
    const selectable = this.selectableCustomers();
    const selected = this.selectedCustomerIds();
    return (
      selectable.length > 0 &&
      selectable.every((customer) => selected.includes(customer.id))
    );
  });

  searchTerm = '';
  selectedStatus: CustomerStatus | '' = '';
  industryFilter = '';
  includeDeleted = false;
  bulkStatus: CustomerStatus | '' = '';
  bulkIndustry = '';
  bulkAssignedTo = '';
  currentPage = 1;
  readonly pageSize = 10;

  ngOnInit(): void {
    this.loadCustomers();
    if (this.isAdmin()) {
      this.usersService.getUsers({ isActive: 'true', limit: 100 }).subscribe({
        next: (response) => this.assignableUsers.set(response.users),
      });
    }
  }

  loadCustomers(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.customersService
      .getCustomers({
        search: this.searchTerm,
        status: this.selectedStatus,
        industry: this.industryFilter,
        includeDeleted: this.isAdmin() && this.includeDeleted,
        page: this.currentPage,
        limit: this.pageSize,
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          this.customers.set(response.customers);
          this.pagination.set(response.pagination);
          this.selectedCustomerIds.set([]);
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            extractApiErrorMessage(error, 'Failed to load customers. Please try again.')
          );
        },
      });
  }

  applyFilters(): void {
    this.currentPage = 1;
    this.loadCustomers();
  }

  resetFilters(): void {
    this.searchTerm = '';
    this.selectedStatus = '';
    this.industryFilter = '';
    this.includeDeleted = false;
    this.currentPage = 1;
    this.loadCustomers();
  }

  goToPage(page: number): void {
    const totalPages = this.pagination().totalPages;
    if (page < 1 || page > totalPages || page === this.currentPage) {
      return;
    }
    this.currentPage = page;
    this.loadCustomers();
  }

  openCreateModal(): void {
    this.successMessage.set(null);
    this.isCreateModalOpen.set(true);
  }

  closeCreateModal(): void {
    this.isCreateModalOpen.set(false);
  }

  onCustomerCreated(customer: CustomerItem): void {
    this.isCreateModalOpen.set(false);
    const message = `Customer "${customer.name}" created successfully.`;
    this.successMessage.set(message);
    this.toastService.success(message, 'Customer Created');
    this.currentPage = 1;
    this.loadCustomers();
  }

  restoreCustomer(customer: CustomerItem): void {
    this.restoringId.set(customer.id);
    this.customersService
      .restoreCustomer(customer.id)
      .pipe(finalize(() => this.restoringId.set(null)))
      .subscribe({
        next: (response) => {
          this.toastService.success(
            response.message || `Customer "${customer.name}" restored successfully.`,
            'Customer Restored'
          );
          this.loadCustomers();
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to restore customer.'),
            'Restore Failed'
          );
        },
      });
  }

  onExportCsv(): void {
    if (this.isExporting()) {
      return;
    }

    this.isExporting.set(true);
    this.customersService
      .exportCustomersCsv({
        search: this.searchTerm,
        status: this.selectedStatus,
        industry: this.industryFilter,
        includeDeleted: this.isAdmin() ? this.includeDeleted : false,
      })
      .pipe(finalize(() => this.isExporting.set(false)))
      .subscribe({
        next: (response) => {
          const blob = response.body;
          if (!blob) {
            this.toastService.error('Empty export file received.');
            return;
          }
          const filename = extractFilenameFromDisposition(
            response.headers.get('Content-Disposition'),
            'customers-export.csv'
          );
          triggerBlobDownload(blob, filename);
          this.toastService.success('Customers exported to CSV.', 'Export Complete');
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to export customers.'),
            'Export Failed'
          );
        },
      });
  }

  openBulkImportModal(): void {
    this.successMessage.set(null);
    this.isBulkImportOpen.set(true);
  }

  closeBulkImportModal(): void {
    this.isBulkImportOpen.set(false);
  }

  onBulkImported(count: number): void {
    this.isBulkImportOpen.set(false);
    const message = `${count} customer(s) imported successfully.`;
    this.successMessage.set(message);
    this.toastService.success(message, 'Bulk Import Complete');
    this.currentPage = 1;
    this.loadCustomers();
  }

  isCustomerSelected(customerId: string): boolean {
    return this.selectedCustomerIds().includes(customerId);
  }

  toggleCustomerSelection(customerId: string): void {
    this.selectedCustomerIds.update((ids) =>
      ids.includes(customerId) ? ids.filter((id) => id !== customerId) : [...ids, customerId]
    );
  }

  toggleSelectAll(): void {
    if (this.allSelectableChecked()) {
      this.selectedCustomerIds.set([]);
      return;
    }
    this.selectedCustomerIds.set(
      this.selectableCustomers().map((customer) => customer.id)
    );
  }

  clearSelection(): void {
    this.selectedCustomerIds.set([]);
    this.bulkStatus = '';
    this.bulkIndustry = '';
    this.bulkAssignedTo = '';
  }

  onBulkUpdate(): void {
    const customerIds = this.selectedCustomerIds();
    if (customerIds.length === 0 || this.isBulkProcessing()) {
      return;
    }

    const updates: { status?: CustomerStatus; industry?: string; assignedTo?: string } = {};
    if (this.bulkStatus) {
      updates.status = this.bulkStatus;
    }
    if (this.bulkIndustry.trim()) {
      updates.industry = this.bulkIndustry.trim();
    }
    if (this.bulkAssignedTo) {
      updates.assignedTo = this.bulkAssignedTo;
    }

    if (Object.keys(updates).length === 0) {
      this.toastService.warning(
        'Select a Status, enter an Industry, or pick an Assignee to apply bulk update.',
        'Nothing Selected'
      );
      return;
    }

    this.isBulkProcessing.set(true);
    this.customersService
      .bulkUpdateCustomers({ customerIds, updates })
      .pipe(finalize(() => this.isBulkProcessing.set(false)))
      .subscribe({
        next: (response) => {
          this.toastService.success(response.message, 'Bulk Update Complete');
          this.clearSelection();
          this.loadCustomers();
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to bulk update customers.'),
            'Bulk Update Failed'
          );
        },
      });
  }

  onBulkDelete(): void {
    const customerIds = this.selectedCustomerIds();
    if (customerIds.length === 0 || this.isBulkProcessing()) {
      return;
    }

    const confirmed = window.confirm(
      `Soft-delete ${customerIds.length} selected customer(s)? Admins can restore them later.`
    );
    if (!confirmed) {
      return;
    }

    this.isBulkProcessing.set(true);
    this.customersService
      .bulkDeleteCustomers(customerIds, 'Bulk soft-deleted by Admin via Customers table')
      .pipe(finalize(() => this.isBulkProcessing.set(false)))
      .subscribe({
        next: (response) => {
          this.toastService.success(response.message, 'Bulk Delete Complete');
          this.clearSelection();
          this.loadCustomers();
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to bulk delete customers.'),
            'Bulk Delete Failed'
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
}
