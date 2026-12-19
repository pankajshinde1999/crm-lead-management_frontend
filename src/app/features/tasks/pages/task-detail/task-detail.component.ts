import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { TasksService } from '../../services/tasks.service';
import { TaskItem, TaskUserRef } from '../../models/task.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ROLES } from '../../../../core/models/role.model';
import { UsersService } from '../../../users/services/users.service';
import { UserItem } from '../../../users/models/user.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';
import { EditTaskModalComponent } from '../../components/edit-task-modal/edit-task-modal.component';

@Component({
  selector: 'app-task-detail',
  imports: [RouterLink, FormsModule, DatePipe, EditTaskModalComponent],
  templateUrl: './task-detail.component.html',
  styleUrl: './task-detail.component.scss',
})
export class TaskDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly tasksService = inject(TasksService);
  private readonly authService = inject(AuthService);
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);

  readonly currentUser = this.authService.currentUser;
  readonly isAdmin = computed(() => this.currentUser()?.role === ROLES.ADMIN);

  readonly task = signal<TaskItem | null>(null);
  readonly isLoading = signal(false);
  readonly loadError = signal<string | null>(null);

  readonly isCompleting = signal(false);
  readonly isReassigning = signal(false);
  readonly isDeleting = signal(false);
  readonly isRestoring = signal(false);
  readonly isConfirmingDelete = signal(false);
  readonly isEditModalOpen = signal(false);

  readonly assignableUsers = signal<UserItem[]>([]);

  selectedAssigneeId = '';

  readonly canEditTask = computed(() => {
    const current = this.task();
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

  readonly canCompleteTask = computed(() => {
    const current = this.task();
    const user = this.currentUser();
    if (!current || !user || current.isDeleted || current.status === 'COMPLETED') {
      return false;
    }
    if (user.role === ROLES.ADMIN) {
      return true;
    }
    return user.id === this.extractUserId(current.assignedTo);
  });

  readonly canDeleteTask = computed(() => {
    const current = this.task();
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
      this.loadTask(id);
    }

    if (this.isAdmin()) {
      this.usersService.getUsers({ isActive: 'true', limit: 100 }).subscribe({
        next: (response) => this.assignableUsers.set(response.users),
      });
    }
  }

  loadTask(id: string): void {
    this.isLoading.set(true);
    this.loadError.set(null);

    this.tasksService
      .getTaskById(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => this.applyTask(response.task),
        error: (error: HttpErrorResponse) => {
          this.loadError.set(extractApiErrorMessage(error, 'Failed to load task details.'));
        },
      });
  }

  openEditModal(): void {
    this.isEditModalOpen.set(true);
  }

  closeEditModal(): void {
    this.isEditModalOpen.set(false);
  }

  onTaskUpdated(updated: TaskItem): void {
    this.applyTask(updated);
    this.isEditModalOpen.set(false);
    this.toastService.success('Task updated successfully.', 'Task Updated');
  }

  markCompleted(): void {
    const current = this.task();
    if (!current) {
      return;
    }

    this.isCompleting.set(true);
    this.tasksService
      .completeTask(current.id)
      .pipe(finalize(() => this.isCompleting.set(false)))
      .subscribe({
        next: (response) => {
          this.applyTask(response.task);
          this.toastService.success(
            response.message || 'Task marked as completed.',
            'Task Completed'
          );
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to complete task.'),
            'Action Failed'
          );
        },
      });
  }

  reassignTask(): void {
    const current = this.task();
    if (!current || !this.selectedAssigneeId) {
      return;
    }

    this.isReassigning.set(true);
    this.tasksService
      .reassignTask(current.id, this.selectedAssigneeId)
      .pipe(finalize(() => this.isReassigning.set(false)))
      .subscribe({
        next: (response) => {
          this.applyTask(response.task);
          this.toastService.success(
            response.message || 'Task reassigned successfully.',
            'Task Reassigned'
          );
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to reassign task.'),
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
    const current = this.task();
    if (!current) {
      return;
    }

    this.isDeleting.set(true);
    this.tasksService
      .softDeleteTask(current.id)
      .pipe(finalize(() => this.isDeleting.set(false)))
      .subscribe({
        next: (response) => {
          this.applyTask(response.task);
          this.toastService.success(
            response.message || 'Task deleted successfully.',
            'Task Deleted'
          );
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to delete task.'),
            'Delete Failed'
          );
        },
      });
  }

  restoreTask(): void {
    const current = this.task();
    if (!current) {
      return;
    }

    this.isRestoring.set(true);
    this.tasksService
      .restoreTask(current.id)
      .pipe(finalize(() => this.isRestoring.set(false)))
      .subscribe({
        next: (response) => {
          this.applyTask(response.task);
          this.toastService.success(
            response.message || 'Task restored successfully.',
            'Task Restored'
          );
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to restore task.'),
            'Restore Failed'
          );
        },
      });
  }

  formatUserRef(ref: TaskUserRef | string | null): string {
    if (!ref) {
      return '—';
    }
    if (typeof ref === 'string') {
      return ref;
    }
    return `${ref.name} (@${ref.username})`;
  }

  getLinkedRoute(item: TaskItem): string[] {
    if (!item.entityId) {
      return ['/tasks'];
    }
    return item.entityType === 'LEAD'
      ? ['/leads', item.entityId]
      : ['/customers', item.entityId];
  }

  private applyTask(item: TaskItem): void {
    this.task.set(item);
    this.selectedAssigneeId = this.extractUserId(item.assignedTo) || '';
    this.isConfirmingDelete.set(false);
  }

  private extractUserId(ref: TaskUserRef | string | null | undefined): string | null {
    if (!ref) {
      return null;
    }
    return typeof ref === 'string' ? ref : ref.id;
  }
}
