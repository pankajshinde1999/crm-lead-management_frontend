import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { TasksService } from '../../services/tasks.service';
import {
  TASK_ENTITY_TYPES,
  TASK_PRIORITIES,
  TaskEntityType,
  TaskItem,
  TaskPriority,
} from '../../models/task.model';
import { LeadsService } from '../../../leads/services/leads.service';
import { CustomersService } from '../../../customers/services/customers.service';
import { UsersService } from '../../../users/services/users.service';
import { UserItem } from '../../../users/models/user.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ROLES } from '../../../../core/models/role.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';

interface SelectableEntityOption {
  id: string;
  label: string;
}

@Component({
  selector: 'app-create-task-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './create-task-modal.component.html',
  styleUrl: './create-task-modal.component.scss',
})
export class CreateTaskModalComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly tasksService = inject(TasksService);
  private readonly leadsService = inject(LeadsService);
  private readonly customersService = inject(CustomersService);
  private readonly usersService = inject(UsersService);
  private readonly authService = inject(AuthService);

  readonly closed = output<void>();
  readonly created = output<TaskItem>();

  readonly entityTypes = TASK_ENTITY_TYPES;
  readonly priorityOptions = TASK_PRIORITIES;

  readonly isAdmin = computed(() => this.authService.currentUser()?.role === ROLES.ADMIN);
  readonly isSubmitting = signal(false);
  readonly isLoadingOptions = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly leadOptions = signal<SelectableEntityOption[]>([]);
  readonly customerOptions = signal<SelectableEntityOption[]>([]);
  readonly assignableUsers = signal<UserItem[]>([]);
  readonly selectedEntityType = signal<TaskEntityType>('NONE');

  readonly activeEntityOptions = computed(() => {
    const type = this.selectedEntityType();
    if (type === 'LEAD') {
      return this.leadOptions();
    }
    if (type === 'CUSTOMER') {
      return this.customerOptions();
    }
    return [];
  });

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required]],
    description: [''],
    entityType: ['NONE' as TaskEntityType, [Validators.required]],
    entityId: [''],
    priority: ['MEDIUM' as TaskPriority, [Validators.required]],
    dueDate: [''],
    assignedTo: [''],
  });

  ngOnInit(): void {
    this.loadSelectableRecords();

    if (this.isAdmin()) {
      this.usersService.getUsers({ isActive: 'true', limit: 100 }).subscribe({
        next: (response) => this.assignableUsers.set(response.users),
      });
    }
  }

  onEntityTypeChanged(type: TaskEntityType): void {
    this.selectedEntityType.set(type);
    const entityControl = this.form.controls.entityId;
    entityControl.setValue('');
    if (type === 'NONE') {
      entityControl.clearValidators();
    } else {
      entityControl.setValidators([Validators.required]);
    }
    entityControl.updateValueAndValidity();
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
      .createTask({
        title: raw.title.trim(),
        description: raw.description.trim(),
        entityType: raw.entityType,
        entityId: raw.entityType === 'NONE' ? null : raw.entityId,
        priority: raw.priority,
        dueDate: raw.dueDate ? new Date(raw.dueDate).toISOString() : null,
        assignedTo: this.isAdmin() && raw.assignedTo ? raw.assignedTo : undefined,
      })
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (response) => this.created.emit(response.task),
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(extractApiErrorMessage(error, 'Failed to create task.'));
        },
      });
  }

  hasFieldError(field: 'title' | 'entityId'): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.dirty || control.touched);
  }

  private loadSelectableRecords(): void {
    this.isLoadingOptions.set(true);
    const admin = this.isAdmin();

    this.leadsService
      .getLeads({ limit: 100 })
      .pipe(finalize(() => this.isLoadingOptions.set(false)))
      .subscribe({
        next: (res) => {
          const allowed = res.leads.filter((l) => !l.isDeleted && (admin || l.canViewSensitive));
          this.leadOptions.set(
            allowed.map((l) => ({
              id: l.id,
              label: l.company ? `${l.title} (${l.company})` : l.title,
            }))
          );
        },
      });

    this.customersService.getCustomers({ limit: 100 }).subscribe({
      next: (res) => {
        const allowed = res.customers.filter(
          (c) => !c.isDeleted && (admin || c.canViewSensitive)
        );
        this.customerOptions.set(
          allowed.map((c) => ({
            id: c.id,
            label: c.company ? `${c.name} (${c.company})` : c.name,
          }))
        );
      },
    });
  }
}
