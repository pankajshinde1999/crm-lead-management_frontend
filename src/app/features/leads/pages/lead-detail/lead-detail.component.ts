import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { LeadsService } from '../../services/leads.service';
import {
  LEAD_STATUSES,
  LeadItem,
  LeadStatus,
  LeadUserRef,
} from '../../models/lead.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ROLES } from '../../../../core/models/role.model';
import { UsersService } from '../../../users/services/users.service';
import { UserItem } from '../../../users/models/user.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';
import { EditLeadModalComponent } from '../../components/edit-lead-modal/edit-lead-modal.component';

@Component({
  selector: 'app-lead-detail',
  imports: [RouterLink, FormsModule, DatePipe, DecimalPipe, EditLeadModalComponent],
  templateUrl: './lead-detail.component.html',
  styleUrl: './lead-detail.component.scss',
})
export class LeadDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly leadsService = inject(LeadsService);
  private readonly authService = inject(AuthService);
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);

  readonly currentUser = this.authService.currentUser;
  readonly isAdmin = computed(() => this.currentUser()?.role === ROLES.ADMIN);
  readonly statusOptions = LEAD_STATUSES;

  readonly lead = signal<LeadItem | null>(null);
  readonly isLoading = signal(false);
  readonly loadError = signal<string | null>(null);

  readonly isUpdatingStatus = signal(false);
  readonly isReassigning = signal(false);
  readonly isProcessingDeletion = signal(false);
  readonly isEditModalOpen = signal(false);

  readonly actionSuccess = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);

  readonly assignableUsers = signal<UserItem[]>([]);

  selectedStatus: LeadStatus = 'NEW';
  selectedAssigneeId = '';
  deletionReason = '';
  reviewNote = '';

  readonly canManageLead = computed(() => {
    const current = this.lead();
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

  readonly canCancelDeletionRequest = computed(() => {
    const current = this.lead();
    const user = this.currentUser();
    if (!current || !user || current.isDeleted || current.deletionRequest.status !== 'PENDING') {
      return false;
    }
    if (user.role === ROLES.ADMIN) {
      return true;
    }
    return user.id === this.extractUserId(current.deletionRequest.requestedBy);
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadLead(id);
    }

    if (this.isAdmin()) {
      this.usersService.getUsers({ isActive: 'true', limit: 100 }).subscribe({
        next: (response) => this.assignableUsers.set(response.users),
      });
    }
  }

  loadLead(leadId: string): void {
    this.isLoading.set(true);
    this.loadError.set(null);

    this.leadsService
      .getLeadById(leadId)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => this.applyLead(response.lead),
        error: (error: HttpErrorResponse) => {
          this.loadError.set(extractApiErrorMessage(error, 'Failed to load lead details.'));
        },
      });
  }

  onUpdateStatus(): void {
    const current = this.lead();
    if (!current || this.selectedStatus === current.status) {
      return;
    }

    this.actionError.set(null);
    this.actionSuccess.set(null);
    this.isUpdatingStatus.set(true);

    this.leadsService
      .updateLeadStatus(current.id, this.selectedStatus)
      .pipe(finalize(() => this.isUpdatingStatus.set(false)))
      .subscribe({
        next: (response) => {
          this.applyLead(response.lead);
          const message = response.message || 'Lead status updated successfully.';
          this.actionSuccess.set(message);
          this.toastService.success(message, 'Status Updated');
        },
        error: (error: HttpErrorResponse) => {
          const message = extractApiErrorMessage(error, 'Failed to update lead status.');
          this.actionError.set(message);
          this.toastService.error(message);
        },
      });
  }

  onReassign(): void {
    const current = this.lead();
    if (!current || !this.selectedAssigneeId) {
      return;
    }

    this.actionError.set(null);
    this.actionSuccess.set(null);
    this.isReassigning.set(true);

    this.leadsService
      .reassignLead(current.id, this.selectedAssigneeId)
      .pipe(finalize(() => this.isReassigning.set(false)))
      .subscribe({
        next: (response) => {
          this.applyLead(response.lead);
          const message = response.message || 'Lead reassigned successfully.';
          this.actionSuccess.set(message);
          this.toastService.success(message, 'Lead Reassigned');
        },
        error: (error: HttpErrorResponse) => {
          const message = extractApiErrorMessage(error, 'Failed to reassign lead.');
          this.actionError.set(message);
          this.toastService.error(message);
        },
      });
  }

  openEditModal(): void {
    this.actionError.set(null);
    this.actionSuccess.set(null);
    this.isEditModalOpen.set(true);
  }

  closeEditModal(): void {
    this.isEditModalOpen.set(false);
  }

  onLeadUpdated(updated: LeadItem): void {
    this.isEditModalOpen.set(false);
    this.applyLead(updated);
    const message = 'Lead updated successfully.';
    this.actionSuccess.set(message);
    this.toastService.success(message, 'Lead Updated');
  }

  onRequestDeletion(): void {
    const current = this.lead();
    if (!current || this.isProcessingDeletion()) {
      return;
    }

    this.actionError.set(null);
    this.actionSuccess.set(null);
    this.isProcessingDeletion.set(true);

    this.leadsService
      .requestDeletion(current.id, this.deletionReason.trim())
      .pipe(finalize(() => this.isProcessingDeletion.set(false)))
      .subscribe({
        next: (response) => {
          this.applyLead(response.lead);
          this.deletionReason = '';
          const message = response.message || 'Lead deletion request submitted.';
          this.actionSuccess.set(message);
          this.toastService.success(message, 'Deletion Requested');
        },
        error: (error: HttpErrorResponse) => {
          const message = extractApiErrorMessage(
            error,
            'Failed to submit deletion request.'
          );
          this.actionError.set(message);
          this.toastService.error(message);
        },
      });
  }

  onCancelDeletionRequest(): void {
    const current = this.lead();
    if (!current || this.isProcessingDeletion()) {
      return;
    }

    this.actionError.set(null);
    this.actionSuccess.set(null);
    this.isProcessingDeletion.set(true);

    this.leadsService
      .cancelDeletionRequest(current.id)
      .pipe(finalize(() => this.isProcessingDeletion.set(false)))
      .subscribe({
        next: (response) => {
          this.applyLead(response.lead);
          const message = response.message || 'Deletion request cancelled.';
          this.actionSuccess.set(message);
          this.toastService.info(message, 'Request Cancelled');
        },
        error: (error: HttpErrorResponse) => {
          const message = extractApiErrorMessage(
            error,
            'Failed to cancel deletion request.'
          );
          this.actionError.set(message);
          this.toastService.error(message);
        },
      });
  }

  onReviewDeletion(action: 'APPROVE' | 'REJECT'): void {
    const current = this.lead();
    if (!current || this.isProcessingDeletion()) {
      return;
    }

    this.actionError.set(null);
    this.actionSuccess.set(null);
    this.isProcessingDeletion.set(true);

    this.leadsService
      .reviewDeletionRequest(current.id, {
        action,
        reviewNote: this.reviewNote.trim(),
      })
      .pipe(finalize(() => this.isProcessingDeletion.set(false)))
      .subscribe({
        next: (response) => {
          this.applyLead(response.lead);
          this.reviewNote = '';
          const message = response.message || 'Deletion request reviewed.';
          this.actionSuccess.set(message);
          this.toastService.success(
            message,
            action === 'APPROVE' ? 'Lead Soft-Deleted' : 'Request Rejected'
          );
        },
        error: (error: HttpErrorResponse) => {
          const message = extractApiErrorMessage(
            error,
            'Failed to review deletion request.'
          );
          this.actionError.set(message);
          this.toastService.error(message);
        },
      });
  }

  onRestoreLead(): void {
    const current = this.lead();
    if (!current || this.isProcessingDeletion()) {
      return;
    }

    this.actionError.set(null);
    this.actionSuccess.set(null);
    this.isProcessingDeletion.set(true);

    this.leadsService
      .restoreLead(current.id)
      .pipe(finalize(() => this.isProcessingDeletion.set(false)))
      .subscribe({
        next: (response) => {
          this.applyLead(response.lead);
          const message = response.message || 'Lead restored successfully.';
          this.actionSuccess.set(message);
          this.toastService.success(message, 'Lead Restored');
        },
        error: (error: HttpErrorResponse) => {
          const message = extractApiErrorMessage(error, 'Failed to restore lead.');
          this.actionError.set(message);
          this.toastService.error(message);
        },
      });
  }

  formatUserRef(ref: LeadUserRef | string | null): string {
    if (!ref) {
      return '—';
    }
    if (typeof ref === 'string') {
      return ref;
    }
    return `${ref.name} (@${ref.username} · ${ref.role})`;
  }

  private applyLead(lead: LeadItem): void {
    this.lead.set(lead);
    this.selectedStatus = lead.status;
    this.selectedAssigneeId = this.extractUserId(lead.assignedTo) || '';
  }

  private extractUserId(ref: LeadUserRef | string | null): string | null {
    if (!ref) {
      return null;
    }
    return typeof ref === 'string' ? ref : ref.id;
  }
}
