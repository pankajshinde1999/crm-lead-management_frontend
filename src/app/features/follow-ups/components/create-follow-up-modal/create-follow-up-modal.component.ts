import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { FollowUpsService } from '../../services/follow-ups.service';
import {
  FOLLOW_UP_ENTITY_TYPES,
  FOLLOW_UP_TYPES,
  FollowUpEntityType,
  FollowUpItem,
  FollowUpType,
} from '../../models/follow-up.model';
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
  selector: 'app-create-follow-up-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './create-follow-up-modal.component.html',
  styleUrl: './create-follow-up-modal.component.scss',
})
export class CreateFollowUpModalComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly followUpsService = inject(FollowUpsService);
  private readonly leadsService = inject(LeadsService);
  private readonly customersService = inject(CustomersService);
  private readonly usersService = inject(UsersService);
  private readonly authService = inject(AuthService);

  readonly closed = output<void>();
  readonly created = output<FollowUpItem>();

  readonly entityTypes = FOLLOW_UP_ENTITY_TYPES;
  readonly followUpTypes = FOLLOW_UP_TYPES;

  readonly isAdmin = computed(() => this.authService.currentUser()?.role === ROLES.ADMIN);
  readonly isSubmitting = signal(false);
  readonly isLoadingOptions = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly leadOptions = signal<SelectableEntityOption[]>([]);
  readonly customerOptions = signal<SelectableEntityOption[]>([]);
  readonly assignableUsers = signal<UserItem[]>([]);

  readonly activeEntityOptions = computed(() =>
    this.selectedEntityType() === 'LEAD' ? this.leadOptions() : this.customerOptions()
  );

  readonly selectedEntityType = signal<FollowUpEntityType>('LEAD');

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required]],
    entityType: ['LEAD' as FollowUpEntityType, [Validators.required]],
    entityId: ['', [Validators.required]],
    followUpType: ['CALL' as FollowUpType, [Validators.required]],
    scheduledAt: [this.defaultScheduledDateTime(), [Validators.required]],
    notes: [''],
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

  onEntityTypeChanged(type: FollowUpEntityType): void {
    this.selectedEntityType.set(type);
    this.form.controls.entityId.setValue('');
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
    const isoDate = new Date(raw.scheduledAt).toISOString();

    this.followUpsService
      .createFollowUp({
        title: raw.title.trim(),
        entityType: raw.entityType,
        entityId: raw.entityId,
        followUpType: raw.followUpType,
        scheduledAt: isoDate,
        notes: raw.notes.trim(),
        assignedTo: this.isAdmin() && raw.assignedTo ? raw.assignedTo : undefined,
      })
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (response) => this.created.emit(response.followUp),
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            extractApiErrorMessage(error, 'Failed to schedule follow-up.')
          );
        },
      });
  }

  hasFieldError(field: 'title' | 'entityId' | 'scheduledAt'): boolean {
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

  private defaultScheduledDateTime(): string {
    const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
    date.setMinutes(0, 0, 0);
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
      date.getHours()
    )}:${pad(date.getMinutes())}`;
  }
}
