import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { FollowUpsService } from '../../services/follow-ups.service';
import {
  FollowUpItem,
  FollowUpUserRef,
} from '../../models/follow-up.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ROLES } from '../../../../core/models/role.model';
import { UsersService } from '../../../users/services/users.service';
import { UserItem } from '../../../users/models/user.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';
import { EditFollowUpModalComponent } from '../../components/edit-follow-up-modal/edit-follow-up-modal.component';

@Component({
  selector: 'app-follow-up-detail',
  imports: [RouterLink, FormsModule, DatePipe, EditFollowUpModalComponent],
  templateUrl: './follow-up-detail.component.html',
  styleUrl: './follow-up-detail.component.scss',
})
export class FollowUpDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly followUpsService = inject(FollowUpsService);
  private readonly authService = inject(AuthService);
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);

  readonly currentUser = this.authService.currentUser;
  readonly isAdmin = computed(() => this.currentUser()?.role === ROLES.ADMIN);

  readonly followUp = signal<FollowUpItem | null>(null);
  readonly isLoading = signal(false);
  readonly loadError = signal<string | null>(null);

  readonly isCompleting = signal(false);
  readonly isReassigning = signal(false);
  readonly isDeleting = signal(false);
  readonly isRestoring = signal(false);
  readonly isConfirmingDelete = signal(false);
  readonly isEditModalOpen = signal(false);

  readonly assignableUsers = signal<UserItem[]>([]);

  completionOutcome = '';
  selectedAssigneeId = '';

  readonly canManageFollowUp = computed(() => {
    const current = this.followUp();
    const user = this.currentUser();
    if (!current || !user || current.isDeleted) {
      return false;
    }
    if (user.role === ROLES.ADMIN) {
      return true;
    }
    return (
      user.id === this.extractUserId(current.createdBy) ||
      user.id === this.extractUserId(current.assignedTo)
    );
  });

  readonly canDeleteFollowUp = computed(() => {
    const current = this.followUp();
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
      this.loadFollowUp(id);
    }

    if (this.isAdmin()) {
      this.usersService.getUsers({ isActive: 'true', limit: 100 }).subscribe({
        next: (response) => this.assignableUsers.set(response.users),
      });
    }
  }

  loadFollowUp(id: string): void {
    this.isLoading.set(true);
    this.loadError.set(null);

    this.followUpsService
      .getFollowUpById(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => this.applyFollowUp(response.followUp),
        error: (error: HttpErrorResponse) => {
          this.loadError.set(
            extractApiErrorMessage(error, 'Failed to load follow-up details.')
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

  onFollowUpUpdated(updated: FollowUpItem): void {
    this.applyFollowUp(updated);
    this.isEditModalOpen.set(false);
    this.toastService.success('Follow-up updated successfully.', 'Follow-up Updated');
  }

  markCompleted(): void {
    const current = this.followUp();
    if (!current) {
      return;
    }

    this.isCompleting.set(true);
    this.followUpsService
      .completeFollowUp(current.id, this.completionOutcome.trim())
      .pipe(finalize(() => this.isCompleting.set(false)))
      .subscribe({
        next: (response) => {
          this.applyFollowUp(response.followUp);
          this.toastService.success(
            response.message || 'Follow-up marked as completed.',
            'Follow-up Completed'
          );
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to complete follow-up.'),
            'Action Failed'
          );
        },
      });
  }

  reassignFollowUp(): void {
    const current = this.followUp();
    if (!current || !this.selectedAssigneeId) {
      return;
    }

    this.isReassigning.set(true);
    this.followUpsService
      .reassignFollowUp(current.id, this.selectedAssigneeId)
      .pipe(finalize(() => this.isReassigning.set(false)))
      .subscribe({
        next: (response) => {
          this.applyFollowUp(response.followUp);
          this.toastService.success(
            response.message || 'Follow-up reassigned successfully.',
            'Follow-up Reassigned'
          );
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to reassign follow-up.'),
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
    const current = this.followUp();
    if (!current) {
      return;
    }

    this.isDeleting.set(true);
    this.followUpsService
      .softDeleteFollowUp(current.id)
      .pipe(finalize(() => this.isDeleting.set(false)))
      .subscribe({
        next: (response) => {
          this.applyFollowUp(response.followUp);
          this.toastService.success(
            response.message || 'Follow-up deleted successfully.',
            'Follow-up Deleted'
          );
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to delete follow-up.'),
            'Delete Failed'
          );
        },
      });
  }

  restoreFollowUp(): void {
    const current = this.followUp();
    if (!current) {
      return;
    }

    this.isRestoring.set(true);
    this.followUpsService
      .restoreFollowUp(current.id)
      .pipe(finalize(() => this.isRestoring.set(false)))
      .subscribe({
        next: (response) => {
          this.applyFollowUp(response.followUp);
          this.toastService.success(
            response.message || 'Follow-up restored successfully.',
            'Follow-up Restored'
          );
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
      return '—';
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

  private applyFollowUp(item: FollowUpItem): void {
    this.followUp.set(item);
    this.completionOutcome = item.outcome || '';
    this.selectedAssigneeId = this.extractUserId(item.assignedTo) || '';
    this.isConfirmingDelete.set(false);
  }

  private extractUserId(ref: FollowUpUserRef | string | null | undefined): string | null {
    if (!ref) {
      return null;
    }
    return typeof ref === 'string' ? ref : ref.id;
  }
}
