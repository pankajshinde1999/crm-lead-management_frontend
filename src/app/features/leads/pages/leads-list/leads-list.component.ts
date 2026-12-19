import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { LeadsService } from '../../services/leads.service';
import {
  LEAD_DELETION_STATUSES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  LeadDeletionStatus,
  LeadItem,
  LeadSource,
  LeadStatus,
  LeadUserRef,
  LeadsPagination,
} from '../../models/lead.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ROLES, UserRole } from '../../../../core/models/role.model';
import { UsersService } from '../../../users/services/users.service';
import { UserItem } from '../../../users/models/user.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';
import {
  extractFilenameFromDisposition,
  triggerBlobDownload,
} from '../../../../core/utils/file-download.util';
import { CreateLeadModalComponent } from '../../components/create-lead-modal/create-lead-modal.component';
import { BulkImportLeadsModalComponent } from '../../components/bulk-import-leads-modal/bulk-import-leads-modal.component';

@Component({
  selector: 'app-leads-list',
  imports: [
    FormsModule,
    DatePipe,
    DecimalPipe,
    RouterLink,
    CreateLeadModalComponent,
    BulkImportLeadsModalComponent,
  ],
  templateUrl: './leads-list.component.html',
  styleUrl: './leads-list.component.scss',
})
export class LeadsListComponent implements OnInit {
  private readonly leadsService = inject(LeadsService);
  private readonly authService = inject(AuthService);
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);

  readonly currentUser = this.authService.currentUser;
  readonly isAdmin = computed(() => this.currentUser()?.role === ROLES.ADMIN);

  readonly statusOptions = LEAD_STATUSES;
  readonly sourceOptions = LEAD_SOURCES;
  readonly deletionStatusOptions = LEAD_DELETION_STATUSES;
  readonly ownerRoleOptions: readonly UserRole[] = [
    ROLES.ADMIN,
    ROLES.CUSTOMER_LEVEL_1,
    ROLES.CUSTOMER_LEVEL_2,
    ROLES.CUSTOMER_LEVEL_3,
  ];

  readonly leads = signal<LeadItem[]>([]);
  readonly pagination = signal<LeadsPagination>({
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
  readonly restoringLeadId = signal<string | null>(null);
  readonly isExporting = signal(false);
  readonly isExportConfirmOpen = signal(false);
  readonly isBulkProcessing = signal(false);
  readonly selectedLeadIds = signal<string[]>([]);
  readonly assignableUsers = signal<UserItem[]>([]);

  readonly selectableLeads = computed(() =>
    this.leads().filter((lead) => !lead.isDeleted)
  );

  readonly allSelectableChecked = computed(() => {
    const active = this.selectableLeads();
    const selected = this.selectedLeadIds();
    return active.length > 0 && active.every((lead) => selected.includes(lead.id));
  });

  searchTerm = '';
  selectedStatus: LeadStatus | '' = '';
  selectedSource: LeadSource | '' = '';
  selectedOwnerRole: UserRole | '' = '';
  selectedDeletionStatus: LeadDeletionStatus | '' = '';
  includeDeleted = false;
  currentPage = 1;
  readonly pageSize = 10;

  bulkStatus: LeadStatus | '' = '';
  bulkSource: LeadSource | '' = '';
  bulkAssignedTo = '';

  ngOnInit(): void {
    this.loadLeads();
    if (this.isAdmin()) {
      this.usersService.getUsers({ isActive: 'true', limit: 100 }).subscribe({
        next: (response) => this.assignableUsers.set(response.users),
      });
    }
  }

  loadLeads(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.leadsService
      .getLeads({
        search: this.searchTerm,
        status: this.selectedStatus,
        source: this.selectedSource,
        ownerRole: this.isAdmin() ? this.selectedOwnerRole : '',
        deletionStatus: this.selectedDeletionStatus,
        includeDeleted: this.isAdmin() ? this.includeDeleted : false,
        page: this.currentPage,
        limit: this.pageSize,
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          this.leads.set(response.leads);
          this.pagination.set(response.pagination);
          this.selectedLeadIds.set([]);
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            extractApiErrorMessage(error, 'Failed to load leads. Please try again.')
          );
        },
      });
  }

  applyFilters(): void {
    this.currentPage = 1;
    this.loadLeads();
  }

  resetFilters(): void {
    this.searchTerm = '';
    this.selectedStatus = '';
    this.selectedSource = '';
    this.selectedOwnerRole = '';
    this.selectedDeletionStatus = '';
    this.includeDeleted = false;
    this.currentPage = 1;
    this.loadLeads();
  }

  goToPage(page: number): void {
    const totalPages = this.pagination().totalPages;
    if (page < 1 || page > totalPages || page === this.currentPage) {
      return;
    }
    this.currentPage = page;
    this.loadLeads();
  }

  openCreateModal(): void {
    this.successMessage.set(null);
    this.isCreateModalOpen.set(true);
  }

  closeCreateModal(): void {
    this.isCreateModalOpen.set(false);
  }

  onLeadCreated(lead: LeadItem): void {
    this.isCreateModalOpen.set(false);
    const message = `Lead "${lead.title}" created successfully.`;
    this.successMessage.set(message);
    this.toastService.success(message, 'Lead Created');
    this.currentPage = 1;
    this.loadLeads();
  }

  formatAssignee(ref: LeadUserRef | string | null): string {
    if (!ref) {
      return 'Unassigned';
    }
    if (typeof ref === 'string') {
      return ref;
    }
    return `${ref.name} (@${ref.username})`;
  }

  onRestoreLead(lead: LeadItem): void {
    if (this.restoringLeadId() === lead.id) {
      return;
    }

    this.restoringLeadId.set(lead.id);
    this.leadsService
      .restoreLead(lead.id)
      .pipe(finalize(() => this.restoringLeadId.set(null)))
      .subscribe({
        next: (response) => {
          const message = response.message || 'Lead restored successfully.';
          this.successMessage.set(message);
          this.toastService.success(message, 'Lead Restored');
          this.loadLeads();
        },
        error: (error: HttpErrorResponse) => {
          const message = extractApiErrorMessage(error, 'Failed to restore lead.');
          this.errorMessage.set(message);
          this.toastService.error(message);
        },
      });
  }

  openExportConfirm(): void {
    if (!this.isExporting()) {
      this.isExportConfirmOpen.set(true);
    }
  }

  cancelExportConfirm(): void {
    this.isExportConfirmOpen.set(false);
  }

  confirmExportCsv(): void {
    this.isExportConfirmOpen.set(false);
    this.onExportCsv();
  }

  onExportCsv(): void {
    if (this.isExporting()) {
      return;
    }

    this.isExporting.set(true);
    this.leadsService
      .exportLeadsCsv({
        search: this.searchTerm,
        status: this.selectedStatus,
        source: this.selectedSource,
        ownerRole: this.isAdmin() ? this.selectedOwnerRole : '',
        deletionStatus: this.selectedDeletionStatus,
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
            'leads-export.csv'
          );
          triggerBlobDownload(blob, filename);
          this.toastService.success('Leads exported to CSV.', 'Export Complete');
        },
        error: (error: HttpErrorResponse) => {
          const message = extractApiErrorMessage(error, 'Failed to export leads.');
          this.toastService.error(message, 'Export Failed');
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
    const message = `${count} lead(s) imported successfully.`;
    this.successMessage.set(message);
    this.toastService.success(message, 'Bulk Import Complete');
    this.currentPage = 1;
    this.loadLeads();
  }

  isLeadSelected(leadId: string): boolean {
    return this.selectedLeadIds().includes(leadId);
  }

  toggleLeadSelection(leadId: string): void {
    this.selectedLeadIds.update((ids) =>
      ids.includes(leadId) ? ids.filter((id) => id !== leadId) : [...ids, leadId]
    );
  }

  toggleSelectAll(): void {
    if (this.allSelectableChecked()) {
      this.selectedLeadIds.set([]);
      return;
    }
    this.selectedLeadIds.set(this.selectableLeads().map((lead) => lead.id));
  }

  clearSelection(): void {
    this.selectedLeadIds.set([]);
    this.bulkStatus = '';
    this.bulkSource = '';
    this.bulkAssignedTo = '';
  }

  onBulkUpdate(): void {
    const leadIds = this.selectedLeadIds();
    if (leadIds.length === 0 || this.isBulkProcessing()) {
      return;
    }

    const updates: { status?: LeadStatus; source?: LeadSource; assignedTo?: string } = {};
    if (this.bulkStatus) {
      updates.status = this.bulkStatus;
    }
    if (this.bulkSource) {
      updates.source = this.bulkSource;
    }
    if (this.bulkAssignedTo) {
      updates.assignedTo = this.bulkAssignedTo;
    }

    if (Object.keys(updates).length === 0) {
      this.toastService.warning(
        'Select a Status, Source, or Assignee to apply bulk update.',
        'Nothing Selected'
      );
      return;
    }

    this.isBulkProcessing.set(true);
    this.leadsService
      .bulkUpdateLeads({ leadIds, updates })
      .pipe(finalize(() => this.isBulkProcessing.set(false)))
      .subscribe({
        next: (response) => {
          this.toastService.success(response.message, 'Bulk Update Complete');
          this.clearSelection();
          this.loadLeads();
        },
        error: (error: HttpErrorResponse) => {
          const message = extractApiErrorMessage(error, 'Failed to bulk update leads.');
          this.toastService.error(message, 'Bulk Update Failed');
        },
      });
  }

  onBulkDelete(): void {
    const leadIds = this.selectedLeadIds();
    if (leadIds.length === 0 || this.isBulkProcessing()) {
      return;
    }

    const confirmed = window.confirm(
      `Soft-delete ${leadIds.length} selected lead(s)? Admins can restore them later.`
    );
    if (!confirmed) {
      return;
    }

    this.isBulkProcessing.set(true);
    this.leadsService
      .bulkDeleteLeads(leadIds, 'Bulk soft-deleted by Admin via Leads table')
      .pipe(finalize(() => this.isBulkProcessing.set(false)))
      .subscribe({
        next: (response) => {
          this.toastService.success(response.message, 'Bulk Delete Complete');
          this.clearSelection();
          this.loadLeads();
        },
        error: (error: HttpErrorResponse) => {
          const message = extractApiErrorMessage(error, 'Failed to bulk delete leads.');
          this.toastService.error(message, 'Bulk Delete Failed');
        },
      });
  }
}
