import { Component, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { UsersService } from '../../services/users.service';
import { UserItem } from '../../models/user.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';
import { matchFieldsValidator } from '../../../../core/utils/password-validators.util';

@Component({
  selector: 'app-reset-password-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './reset-password-modal.component.html',
  styleUrl: './reset-password-modal.component.scss',
})
export class ResetPasswordModalComponent {
  private readonly fb = inject(FormBuilder);
  private readonly usersService = inject(UsersService);

  readonly user = input.required<UserItem>();

  readonly closed = output<void>();
  readonly resetSuccess = output<UserItem>();

  readonly isSubmitting = signal(false);
  readonly showPassword = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group(
    {
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: matchFieldsValidator('newPassword', 'confirmPassword') }
  );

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

    const { newPassword } = this.form.getRawValue();

    this.usersService
      .resetUserPassword(this.user().id, newPassword)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (response) => {
          this.resetSuccess.emit(response.user);
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            extractApiErrorMessage(error, 'Failed to reset password. Please try again.')
          );
        },
      });
  }

  hasFieldError(fieldName: 'newPassword' | 'confirmPassword'): boolean {
    const control = this.form.controls[fieldName];
    return control.invalid && (control.dirty || control.touched);
  }

  hasMismatchError(): boolean {
    const confirmControl = this.form.controls.confirmPassword;
    return (
      this.form.hasError('passwordMismatch') &&
      (confirmControl.dirty || confirmControl.touched)
    );
  }
}
