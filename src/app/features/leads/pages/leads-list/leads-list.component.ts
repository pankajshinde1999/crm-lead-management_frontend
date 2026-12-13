import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { LeadsService } from '../../services/leads.service';
import {
  LEAD_SOURCES,
  LEAD_STATUSES,
  LeadItem,
  LeadSource,
  LeadStatus,
  LeadUserRef,
  LeadsPagination,
} from '../../models/lead.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ROLES, UserRole } from '../../../../core/models/role.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';
import { CreateLeadModalComponent } from '../../components/create-lead-modal/create-lead-modal.component';

@Component({
  selector: 'app-leads-list',
  imports: [FormsModule, DatePipe, DecimalPipe, RouterLink, CreateLeadModalComponent],
  templateUrl: './leads-list.component.html',
  styleUrl: './leads-list.component.scss',
})
export class LeadsListComponent implements OnInit {
  private readonly leadsService = inject(LeadsService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly currentUser = this.authService.currentUser;
  readonly isAdmin = computed(() => this.currentUser()?.role === ROLES.ADMIN);

  readonly statusOptions = LEAD_STATUSES;
  readonly sourceOptions = LEAD_SOURCES;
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

  searchTerm = '';
  selectedStatus: LeadStatus | '' = '';
  selectedSource: LeadSource | '' = '';
  selectedOwnerRole: UserRole | '' = '';
  currentPage = 1;
  readonly pageSize = 10;

  ngOnInit(): void {
    this.loadLeads();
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
        page: this.currentPage,
        limit: this.pageSize,
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          this.leads.set(response.leads);
          this.pagination.set(response.pagination);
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
}
