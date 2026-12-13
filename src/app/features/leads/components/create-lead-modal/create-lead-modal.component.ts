import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { LeadsService } from '../../services/leads.service';
import {
  CreateLeadRequest,
  LEAD_SOURCES,
  LEAD_STATUSES,
  LeadItem,
  LeadSource,
  LeadStatus,
} from '../../models/lead.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ROLES } from '../../../../core/models/role.model';
import { UsersService } from '../../../users/services/users.service';
import { UserItem } from '../../../users/models/user.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';

@Component({
  selector: 'app-create-lead-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './create-lead-modal.component.html',
  styleUrl: './create-lead-modal.component.scss',
})
export class CreateLeadModalComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly leadsService = inject(LeadsService);
  private readonly authService = inject(AuthService);
  private readonly usersService = inject(UsersService);

  readonly closed = output<void>();
  readonly created = output<LeadItem>();

  readonly sourceOptions = LEAD_SOURCES;
  readonly statusOptions = LEAD_STATUSES;
  readonly isAdmin = computed(() => this.authService.currentUser()?.role === ROLES.ADMIN);

  readonly assignableUsers = signal<UserItem[]>([]);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required]],
    company: [''],
    contactName: ['', [Validators.required]],
    email: ['', [Validators.email]],
    phone: [''],
    alternatePhone: [''],
    address: [''],
    source: ['WEBSITE' as LeadSource, [Validators.required]],
    status: ['NEW' as LeadStatus, [Validators.required]],
    estimatedValue: [0, [Validators.min(0)]],
    assignedTo: [''],
    notes: [''],
  });

  ngOnInit(): void {
    if (this.isAdmin()) {
      this.usersService.getUsers({ isActive: 'true', limit: 100 }).subscribe({
        next: (response) => this.assignableUsers.set(response.users),
      });
    }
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
    const payload: CreateLeadRequest = {
      title: raw.title.trim(),
      company: raw.company.trim(),
      contactName: raw.contactName.trim(),
      email: raw.email.trim().toLowerCase(),
      phone: raw.phone.trim(),
      alternatePhone: raw.alternatePhone.trim(),
      address: raw.address.trim(),
      source: raw.source,
      status: raw.status,
      estimatedValue: Number(raw.estimatedValue) || 0,
      notes: raw.notes.trim(),
    };

    if (this.isAdmin() && raw.assignedTo) {
      payload.assignedTo = raw.assignedTo;
    }

    this.leadsService
      .createLead(payload)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (response) => this.created.emit(response.lead),
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            extractApiErrorMessage(error, 'Failed to create lead. Please try again.')
          );
        },
      });
  }

  hasFieldError(fieldName: 'title' | 'contactName' | 'email' | 'estimatedValue'): boolean {
    const control = this.form.controls[fieldName];
    return control.invalid && (control.dirty || control.touched);
  }
}
