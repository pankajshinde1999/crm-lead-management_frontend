import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { LeadsService } from '../../services/leads.service';
import {
  LEAD_SOURCES,
  LEAD_STATUSES,
  LeadItem,
  LeadSource,
  LeadStatus,
} from '../../models/lead.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';

@Component({
  selector: 'app-edit-lead-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './edit-lead-modal.component.html',
  styleUrl: './edit-lead-modal.component.scss',
})
export class EditLeadModalComponent {
  private readonly fb = inject(FormBuilder);
  private readonly leadsService = inject(LeadsService);

  readonly lead = input.required<LeadItem>();

  readonly closed = output<void>();
  readonly updated = output<LeadItem>();

  readonly sourceOptions = LEAD_SOURCES;
  readonly statusOptions = LEAD_STATUSES;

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
    source: ['OTHER' as LeadSource, [Validators.required]],
    status: ['NEW' as LeadStatus, [Validators.required]],
    estimatedValue: [0, [Validators.min(0)]],
    notes: [''],
  });

  constructor() {
    effect(() => {
      const current = this.lead();
      this.errorMessage.set(null);
      this.form.reset({
        title: current.title,
        company: current.company || '',
        contactName: current.contactName,
        email: current.email || '',
        phone: current.phone || '',
        alternatePhone: current.alternatePhone || '',
        address: current.address || '',
        source: current.source,
        status: current.status,
        estimatedValue: current.estimatedValue ?? 0,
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

    this.leadsService
      .updateLead(this.lead().id, {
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
      })
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (response) => this.updated.emit(response.lead),
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            extractApiErrorMessage(error, 'Failed to update lead. Please try again.')
          );
        },
      });
  }

  hasFieldError(fieldName: 'title' | 'contactName' | 'email' | 'estimatedValue'): boolean {
    const control = this.form.controls[fieldName];
    return control.invalid && (control.dirty || control.touched);
  }
}
