import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { TasksService } from '../../services/tasks.service';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  TaskItem,
  TaskPriority,
  TaskStatus,
  TaskUserRef,
} from '../../models/task.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ROLES } from '../../../../core/models/role.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';

@Component({
  selector: 'app-edit-task-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './edit-task-modal.component.html',
  styleUrl: './edit-task-modal.component.scss',
})
export class EditTaskModalComponent {
  private readonly fb = inject(FormBuilder);
  private readonly tasksService = inject(TasksService);
  private readonly authService = inject(AuthService);

  readonly task = input.required<TaskItem>();

  readonly closed = output<void>();
  readonly updated = output<TaskItem>();

  readonly priorityOptions = TASK_PRIORITIES;

  readonly canComplete = computed(() => {
    const current = this.task();
    const user = this.authService.currentUser();
    if (!current || !user || current.isDeleted) {
      return false;
    }
    if (user.role === ROLES.ADMIN) {
      return true;
    }
    const assignedId = this.extractUserId(current.assignedTo);
    return user.id === assignedId;
  });

  readonly allowedStatuses = computed(() => {
    const current = this.task();
    if (this.canComplete() || current.status === 'COMPLETED') {
      return TASK_STATUSES;
    }
    return TASK_STATUSES.filter((s) => s !== 'COMPLETED');
  });

  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required]],
    description: [''],
    priority: ['MEDIUM' as TaskPriority, [Validators.required]],
    status: ['TODO' as TaskStatus, [Validators.required]],
    dueDate: [''],
  });

  constructor() {
    effect(() => {
      const current = this.task();
      this.errorMessage.set(null);
      this.form.reset({
        title: current.title,
        description: current.description || '',
        priority: current.priority,
        status: current.status,
        dueDate: current.dueDate ? this.toDateTimeLocal(current.dueDate) : '',
      });
    });
  }

  onClose(): void {
    if (!this.isSubmitting()) {
      this.closed.emit();
    }
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorMessage.set(null);
    this.isSubmitting.set(true);

    const raw = this.form.getRawValue();

    this.tasksService
      .updateTask(this.task().id, {
        title: raw.title.trim(),
        description: raw.description.trim(),
        priority: raw.priority,
        status: raw.status,
        dueDate: raw.dueDate ? new Date(raw.dueDate).toISOString() : null,
      })
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (response) => this.updated.emit(response.task),
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(extractApiErrorMessage(error, 'Failed to update task.'));
        },
      });
  }

  hasFieldError(field: 'title'): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.dirty || control.touched);
  }

  private toDateTimeLocal(isoValue: string): string {
    const date = new Date(isoValue);
    if (Number.isNaN(date.getTime())) {
      return '';
    }
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
      date.getHours()
    )}:${pad(date.getMinutes())}`;
  }

  private extractUserId(ref: TaskUserRef | string | null | undefined): string | null {
    if (!ref) {
      return null;
    }
    return typeof ref === 'string' ? ref : ref.id;
  }
}
