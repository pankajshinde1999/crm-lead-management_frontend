import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { FollowUpsService } from '../../services/follow-ups.service';
import {
  FOLLOW_UP_STATUSES,
  FOLLOW_UP_TYPES,
  FollowUpItem,
  FollowUpStatus,
  FollowUpType,
} from '../../models/follow-up.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';

@Component({
  selector: 'app-edit-follow-up-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './edit-follow-up-modal.component.html',
  styleUrl: './edit-follow-up-modal.component.scss',
})
export class EditFollowUpModalComponent {
  private readonly fb = inject(FormBuilder);
  private readonly followUpsService = inject(FollowUpsService);

  readonly followUp = input.required<FollowUpItem>();

  readonly closed = output<void>();
  readonly updated = output<FollowUpItem>();

  readonly followUpTypes = FOLLOW_UP_TYPES;
  readonly statusOptions = FOLLOW_UP_STATUSES;

  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required]],
    followUpType: ['CALL' as FollowUpType, [Validators.required]],
    scheduledAt: ['', [Validators.required]],
    status: ['PENDING' as FollowUpStatus, [Validators.required]],
    notes: [''],
    outcome: [''],
  });

  constructor() {
    effect(() => {
      const current = this.followUp();
      this.errorMessage.set(null);
      this.form.reset({
        title: current.title,
        followUpType: current.followUpType,
        scheduledAt: this.toDateTimeLocal(current.scheduledAt),
        status: current.status,
        notes: current.notes || '',
        outcome: current.outcome || '',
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

    this.followUpsService
      .updateFollowUp(this.followUp().id, {
        title: raw.title.trim(),
        followUpType: raw.followUpType,
        scheduledAt: new Date(raw.scheduledAt).toISOString(),
        status: raw.status,
        notes: raw.notes.trim(),
        outcome: raw.outcome.trim(),
      })
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (response) => this.updated.emit(response.followUp),
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            extractApiErrorMessage(error, 'Failed to update follow-up.')
          );
        },
      });
  }

  hasFieldError(field: 'title' | 'scheduledAt'): boolean {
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
}
