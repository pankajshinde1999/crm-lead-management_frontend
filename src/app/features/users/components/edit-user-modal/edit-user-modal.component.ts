import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { UsersService } from '../../services/users.service';
import { UpdateUserRequest, UserItem } from '../../models/user.model';
import { ROLES, UserRole } from '../../../../core/models/role.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';

@Component({
  selector: 'app-edit-user-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './edit-user-modal.component.html',
  styleUrl: './edit-user-modal.component.scss',
})
export class EditUserModalComponent {
  private readonly fb = inject(FormBuilder);
  private readonly usersService = inject(UsersService);

  readonly user = input.required<UserItem>();
  readonly currentAdminId = input<string | null>(null);

  readonly closed = output<void>();
  readonly updated = output<UserItem>();

  readonly roleOptions: readonly UserRole[] = [
    ROLES.CUSTOMER_LEVEL_1,
    ROLES.CUSTOMER_LEVEL_2,
    ROLES.CUSTOMER_LEVEL_3,
    ROLES.ADMIN,
  ];

  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly isEditingSelf = computed(
    () => Boolean(this.currentAdminId()) && this.user().id === this.currentAdminId()
  );

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    username: ['', [Validators.required, Validators.minLength(3), Validators.pattern(/^\S+$/)]],
    role: [ROLES.CUSTOMER_LEVEL_1 as UserRole, [Validators.required]],
  });

  constructor() {
    effect(() => {
      const targetUser = this.user();
      this.errorMessage.set(null);
      this.form.reset({
        name: targetUser.name,
        username: targetUser.username,
        role: targetUser.role,
      });

      if (this.isEditingSelf()) {
        this.form.controls.role.disable({ emitEvent: false });
      } else {
        this.form.controls.role.enable({ emitEvent: false });
      }
    });

    this.form.controls.username.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.form.controls.username.hasError('duplicate')) {
        const errors = { ...this.form.controls.username.errors };
        delete errors['duplicate'];
        this.form.controls.username.setErrors(Object.keys(errors).length ? errors : null);
      }
      if (this.errorMessage()) {
        this.errorMessage.set(null);
      }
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

    const raw = this.form.getRawValue();
    const payload: UpdateUserRequest = {
      name: raw.name.trim(),
      username: raw.username.trim().toLowerCase(),
    };

    if (!this.isEditingSelf()) {
      payload.role = raw.role;
    }

    this.errorMessage.set(null);
    this.isSubmitting.set(true);

    this.usersService
      .updateUser(this.user().id, payload)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (response) => {
          this.updated.emit(response.user);
        },
        error: (error: HttpErrorResponse) => {
          const message = extractApiErrorMessage(
            error,
            'Failed to update user. Please try again.'
          );
          this.errorMessage.set(message);

          if (error.status === 409) {
            this.form.controls.username.setErrors({
              ...this.form.controls.username.errors,
              duplicate: true,
            });
            this.form.controls.username.markAsTouched();
          }
        },
      });
  }

  hasFieldError(fieldName: 'name' | 'username' | 'role'): boolean {
    const control = this.form.controls[fieldName];
    return control.invalid && (control.dirty || control.touched);
  }
}
