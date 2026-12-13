import { Component, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { UsersService } from '../../services/users.service';
import { UserItem } from '../../models/user.model';
import { ROLES, UserRole } from '../../../../core/models/role.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';

@Component({
  selector: 'app-create-user-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './create-user-modal.component.html',
  styleUrl: './create-user-modal.component.scss',
})
export class CreateUserModalComponent {
  private readonly fb = inject(FormBuilder);
  private readonly usersService = inject(UsersService);

  readonly closed = output<void>();
  readonly created = output<UserItem>();

  readonly roleOptions: readonly UserRole[] = [
    ROLES.CUSTOMER_LEVEL_1,
    ROLES.CUSTOMER_LEVEL_2,
    ROLES.CUSTOMER_LEVEL_3,
    ROLES.ADMIN,
  ];

  readonly isSubmitting = signal(false);
  readonly showPassword = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    username: ['', [Validators.required, Validators.minLength(3), Validators.pattern(/^\S+$/)]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    role: [ROLES.CUSTOMER_LEVEL_1 as UserRole, [Validators.required]],
    isActive: [true],
  });

  constructor() {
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

  togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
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

    this.usersService
      .createUser({
        name: raw.name.trim(),
        username: raw.username.trim().toLowerCase(),
        password: raw.password,
        role: raw.role,
        isActive: raw.isActive,
      })
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (response) => {
          this.created.emit(response.user);
        },
        error: (error: HttpErrorResponse) => {
          const message = extractApiErrorMessage(
            error,
            'Failed to create user. Please try again.'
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

  hasFieldError(fieldName: 'name' | 'username' | 'password' | 'role'): boolean {
    const control = this.form.controls[fieldName];
    return control.invalid && (control.dirty || control.touched);
  }
}
