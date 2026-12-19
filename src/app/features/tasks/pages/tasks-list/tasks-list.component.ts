import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { TasksService } from '../../services/tasks.service';
import {
  TASK_ENTITY_TYPES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TaskEntityType,
  TaskItem,
  TaskPriority,
  TaskStatus,
  TaskUserRef,
  TasksPagination,
} from '../../models/task.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ROLES } from '../../../../core/models/role.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';
import { CreateTaskModalComponent } from '../../components/create-task-modal/create-task-modal.component';

@Component({
  selector: 'app-tasks-list',
  imports: [FormsModule, DatePipe, RouterLink, CreateTaskModalComponent],
  templateUrl: './tasks-list.component.html',
  styleUrl: './tasks-list.component.scss',
})
export class TasksListComponent implements OnInit {
  private readonly tasksService = inject(TasksService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly currentUser = this.authService.currentUser;
  readonly isAdmin = computed(() => this.currentUser()?.role === ROLES.ADMIN);

  readonly statusOptions = TASK_STATUSES;
  readonly priorityOptions = TASK_PRIORITIES;
  readonly entityTypeOptions = TASK_ENTITY_TYPES;

  readonly tasks = signal<TaskItem[]>([]);
  readonly pagination = signal<TasksPagination>({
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
  selectedStatus: TaskStatus | '' = '';
  selectedPriority: TaskPriority | '' = '';
  selectedEntityType: TaskEntityType | '' = '';
  includeDeleted = false;
  currentPage = 1;
  readonly pageSize = 10;

  ngOnInit(): void {
    this.loadTasks();
  }

  loadTasks(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.tasksService
      .getTasks({
        search: this.searchTerm,
        status: this.selectedStatus,
        priority: this.selectedPriority,
        entityType: this.selectedEntityType,
        includeDeleted: this.isAdmin() && this.includeDeleted,
        page: this.currentPage,
        limit: this.pageSize,
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          this.tasks.set(response.tasks);
          this.pagination.set(response.pagination);
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(extractApiErrorMessage(error, 'Failed to load tasks.'));
        },
      });
  }

  applyFilters(): void {
    this.currentPage = 1;
    this.loadTasks();
  }

  resetFilters(): void {
    this.searchTerm = '';
    this.selectedStatus = '';
    this.selectedPriority = '';
    this.selectedEntityType = '';
    this.includeDeleted = false;
    this.currentPage = 1;
    this.loadTasks();
  }

  goToPage(page: number): void {
    const totalPages = this.pagination().totalPages;
    if (page < 1 || page > totalPages || page === this.currentPage) {
      return;
    }
    this.currentPage = page;
    this.loadTasks();
  }

  openCreateModal(): void {
    this.isCreateModalOpen.set(true);
  }

  closeCreateModal(): void {
    this.isCreateModalOpen.set(false);
  }

  onTaskCreated(task: TaskItem): void {
    this.isCreateModalOpen.set(false);
    this.toastService.success(`Task "${task.title}" created successfully.`, 'Task Created');
    this.currentPage = 1;
    this.loadTasks();
  }

  canCompleteTask(task: TaskItem): boolean {
    const user = this.currentUser();
    if (!user || task.isDeleted || task.status === 'COMPLETED') {
      return false;
    }
    if (user.role === ROLES.ADMIN) {
      return true;
    }
    const assignedId =
      typeof task.assignedTo === 'string' ? task.assignedTo : task.assignedTo?.id;
    return user.id === assignedId;
  }

  completeTask(task: TaskItem): void {
    this.completingId.set(task.id);
    this.tasksService
      .completeTask(task.id)
      .pipe(finalize(() => this.completingId.set(null)))
      .subscribe({
        next: (response) => {
          this.toastService.success(
            response.message || 'Task marked as completed.',
            'Task Completed'
          );
          this.loadTasks();
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to complete task.'),
            'Action Failed'
          );
        },
      });
  }

  restoreTask(task: TaskItem): void {
    this.restoringId.set(task.id);
    this.tasksService
      .restoreTask(task.id)
      .pipe(finalize(() => this.restoringId.set(null)))
      .subscribe({
        next: (response) => {
          this.toastService.success(
            response.message || 'Task restored successfully.',
            'Task Restored'
          );
          this.loadTasks();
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
      return 'Unassigned';
    }
    if (typeof ref === 'string') {
      return ref;
    }
    return `${ref.name} (@${ref.username})`;
  }

  getLinkedRoute(task: TaskItem): string[] {
    if (!task.entityId) {
      return ['/tasks'];
    }
    return task.entityType === 'LEAD'
      ? ['/leads', task.entityId]
      : ['/customers', task.entityId];
  }
}
