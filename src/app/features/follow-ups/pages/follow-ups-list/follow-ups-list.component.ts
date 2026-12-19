import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { FollowUpsService } from '../../services/follow-ups.service';
import {
  FOLLOW_UP_ENTITY_TYPES,
  FOLLOW_UP_STATUSES,
  FOLLOW_UP_TYPES,
  FollowUpEntityType,
  FollowUpItem,
  FollowUpStatus,
  FollowUpType,
  FollowUpUserRef,
  FollowUpsPagination,
} from '../../models/follow-up.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ROLES } from '../../../../core/models/role.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';
import { CreateFollowUpModalComponent } from '../../components/create-follow-up-modal/create-follow-up-modal.component';

@Component({
  selector: 'app-follow-ups-list',
  imports: [FormsModule, DatePipe, RouterLink, CreateFollowUpModalComponent],
  templateUrl: './follow-ups-list.component.html',
  styleUrl: './follow-ups-list.component.scss',
})
export class FollowUpsListComponent implements OnInit {
  private readonly followUpsService = inject(FollowUpsService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly currentUser = this.authService.currentUser;
  readonly isAdmin = computed(() => this.currentUser()?.role === ROLES.ADMIN);

  readonly statusOptions = FOLLOW_UP_STATUSES;
  readonly typeOptions = FOLLOW_UP_TYPES;
  readonly entityTypeOptions = FOLLOW_UP_ENTITY_TYPES;

  readonly followUps = signal<FollowUpItem[]>([]);
  readonly pagination = signal<FollowUpsPagination>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });
  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly isCreateModalOpen = signal(false);
  readonly completingId = signal<string | null>(null);
  readonly restoringId = signal<string | null>(null);

  searchTerm = '';
  selectedStatus: FollowUpStatus | '' = '';
  selectedType: FollowUpType | '' = '';
  selectedEntityType: FollowUpEntityType | '' = '';
  includeDeleted = false;
  currentPage = 1;
  readonly pageSize = 10;

  ngOnInit(): void {
    this.loadFollowUps();
  }

  loadFollowUps(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.followUpsService
      .getFollowUps({
        search: this.searchTerm,
        status: this.selectedStatus,
        followUpType: this.selectedType,
        entityType: this.selectedEntityType,
        includeDeleted: this.isAdmin() && this.includeDeleted,
        page: this.currentPage,
        limit: this.pageSize,
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          this.followUps.set(response.followUps);
          this.pagination.set(response.pagination);
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            extractApiErrorMessage(error, 'Failed to load follow-ups.')
          );
        },
      });
  }

  applyFilters(): void {
    this.currentPage = 1;
    this.loadFollowUps();
  }

  resetFilters(): void {
    this.searchTerm = '';
    this.selectedStatus = '';
    this.selectedType = '';
    this.selectedEntityType = '';
    this.includeDeleted = false;
    this.currentPage = 1;
    this.loadFollowUps();
  }

  goToPage(page: number): void {
    const totalPages = this.pagination().totalPages;
    if (page < 1 || page > totalPages || page === this.currentPage) {
      return;
    }
    this.currentPage = page;
    this.loadFollowUps();
  }

  openCreateModal(): void {
    this.isCreateModalOpen.set(true);
  }

  closeCreateModal(): void {
    this.isCreateModalOpen.set(false);
  }

  onFollowUpCreated(followUp: FollowUpItem): void {
    this.isCreateModalOpen.set(false);
    this.toastService.success(
      `Follow-up "${followUp.title}" scheduled successfully.`,
      'Follow-up Scheduled'
    );
    this.currentPage = 1;
    this.loadFollowUps();
  }

  completeFollowUp(item: FollowUpItem): void {
    this.completingId.set(item.id);
    this.followUpsService
      .completeFollowUp(item.id)
      .pipe(finalize(() => this.completingId.set(null)))
      .subscribe({
        next: (response) => {
          this.toastService.success(
            response.message || 'Follow-up marked as completed.',
            'Follow-up Completed'
          );
          this.loadFollowUps();
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to complete follow-up.'),
            'Action Failed'
          );
        },
      });
  }

  restoreFollowUp(item: FollowUpItem): void {
    this.restoringId.set(item.id);
    this.followUpsService
      .restoreFollowUp(item.id)
      .pipe(finalize(() => this.restoringId.set(null)))
      .subscribe({
        next: (response) => {
          this.toastService.success(
            response.message || 'Follow-up restored successfully.',
            'Follow-up Restored'
          );
          this.loadFollowUps();
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to restore follow-up.'),
            'Restore Failed'
          );
        },
      });
  }

  formatUserRef(ref: FollowUpUserRef | string | null): string {
    if (!ref) {
      return 'Unassigned';
    }
    if (typeof ref === 'string') {
      return ref;
    }
    return `${ref.name} (@${ref.username})`;
  }

  getLinkedRoute(item: FollowUpItem): string[] {
    return item.entityType === 'LEAD'
      ? ['/leads', item.entityId]
      : ['/customers', item.entityId];
  }
}
