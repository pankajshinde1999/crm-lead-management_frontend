import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { CustomersService } from '../../services/customers.service';
import {
  CUSTOMER_STATUSES,
  CustomerItem,
  CustomerStatus,
} from '../../models/customer.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';

@Component({
  selector: 'app-edit-customer-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './edit-customer-modal.component.html',
  styleUrl: './edit-customer-modal.component.scss',
})
export class EditCustomerModalComponent {
  private readonly fb = inject(FormBuilder);
  private readonly customersService = inject(CustomersService);

  readonly customer = input.required<CustomerItem>();

  readonly closed = output<void>();
  readonly updated = output<CustomerItem>();

  readonly statusOptions = CUSTOMER_STATUSES;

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
    notes: [''],
  });

  constructor() {
    effect(() => {
      const current = this.customer();
      this.errorMessage.set(null);
      this.form.reset({
        name: current.name,
        company: current.company || '',
        industry: current.industry || '',
        email: current.email || '',
        phone: current.phone || '',
        alternatePhone: current.alternatePhone || '',
        address: current.address || '',
        status: current.status,
        notes: current.notes || '',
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

    this.customersService
      .updateCustomer(this.customer().id, {
        name: raw.name.trim(),
        company: raw.company.trim(),
        industry: raw.industry.trim(),
        email: raw.email.trim().toLowerCase(),
        phone: raw.phone.trim(),
        alternatePhone: raw.alternatePhone.trim(),
        address: raw.address.trim(),
        status: raw.status,
        notes: raw.notes.trim(),
      })
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (response) => this.updated.emit(response.customer),
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            extractApiErrorMessage(error, 'Failed to update customer. Please try again.')
          );
        },
      });
  }

  hasFieldError(fieldName: 'name' | 'email'): boolean {
    const control = this.form.controls[fieldName];
    return control.invalid && (control.dirty || control.touched);
  }
}
