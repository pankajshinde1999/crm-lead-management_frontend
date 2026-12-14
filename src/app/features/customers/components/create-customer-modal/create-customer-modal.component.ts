import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { CustomersService } from '../../services/customers.service';
import {
  CUSTOMER_STATUSES,
  CreateCustomerRequest,
  CustomerItem,
  CustomerStatus,
} from '../../models/customer.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ROLES } from '../../../../core/models/role.model';
import { UsersService } from '../../../users/services/users.service';
import { UserItem } from '../../../users/models/user.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';

@Component({
  selector: 'app-create-customer-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './create-customer-modal.component.html',
  styleUrl: './create-customer-modal.component.scss',
})
export class CreateCustomerModalComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly customersService = inject(CustomersService);
  private readonly authService = inject(AuthService);
  private readonly usersService = inject(UsersService);

  readonly closed = output<void>();
  readonly created = output<CustomerItem>();

  readonly statusOptions = CUSTOMER_STATUSES;
  readonly isAdmin = computed(() => this.authService.currentUser()?.role === ROLES.ADMIN);

  readonly assignableUsers = signal<UserItem[]>([]);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    company: [''],
    industry: [''],
    email: ['', [Validators.email]],
    phone: [''],
    alternatePhone: [''],
    address: [''],
    status: ['ACTIVE' as CustomerStatus, [Validators.required]],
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
    const payload: CreateCustomerRequest = {
      name: raw.name.trim(),
      company: raw.company.trim(),
      industry: raw.industry.trim(),
      email: raw.email.trim().toLowerCase(),
      phone: raw.phone.trim(),
      alternatePhone: raw.alternatePhone.trim(),
      address: raw.address.trim(),
      status: raw.status,
      notes: raw.notes.trim(),
    };

    if (this.isAdmin() && raw.assignedTo) {
      payload.assignedTo = raw.assignedTo;
    }

    this.customersService
      .createCustomer(payload)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (response) => this.created.emit(response.customer),
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            extractApiErrorMessage(error, 'Failed to create customer. Please try again.')
          );
        },
      });
  }

  hasFieldError(fieldName: 'name' | 'email'): boolean {
    const control = this.form.controls[fieldName];
    return control.invalid && (control.dirty || control.touched);
  }
}
