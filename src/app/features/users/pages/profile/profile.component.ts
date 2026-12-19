import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { ProfileService } from '../../services/profile.service';
import { UserProfile } from '../../models/profile.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';
import { matchFieldsValidator } from '../../../../core/utils/password-validators.util';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';

interface ProfileConfirmDialog {
  type: 'PROFILE' | 'PASSWORD';
  title: string;
  message: string;
  confirmLabel: string;
}

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, ConfirmDialogComponent],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss',
})
export class ProfileComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly profileService = inject(ProfileService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly profile = signal<UserProfile | null>(null);
  readonly isLoading = signal(false);
  readonly loadError = signal<string | null>(null);

  readonly isSavingProfile = signal(false);
  readonly profileError = signal<string | null>(null);
  readonly profileSuccess = signal<string | null>(null);

  readonly isChangingPassword = signal(false);
  readonly showPasswords = signal(false);
  readonly passwordError = signal<string | null>(null);
  readonly passwordSuccess = signal<string | null>(null);
  readonly pendingConfirm = signal<ProfileConfirmDialog | null>(null);

  readonly profileForm = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    email: ['', [Validators.email]],
    phone: ['', [Validators.maxLength(25)]],
    emailNotifications: [true],
    inAppNotifications: [true],
  });

  readonly passwordForm = this.fb.nonNullable.group(
    {
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: matchFieldsValidator('newPassword', 'confirmPassword') }
  );

  ngOnInit(): void {
    this.loadProfile();
  }

  loadProfile(): void {
    this.isLoading.set(true);
    this.loadError.set(null);

    this.profileService
      .getProfile()
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          this.applyProfile(response.profile);
        },
        error: (error: HttpErrorResponse) => {
          this.loadError.set(
            extractApiErrorMessage(error, 'Failed to load profile details.')
          );
        },
      });
  }

  openSaveProfileConfirm(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }
    this.pendingConfirm.set({
      type: 'PROFILE',
      title: 'Confirm Profile Update',
      message: 'Save changes to your profile details and notification preferences?',
      confirmLabel: 'Yes, Save Profile',
    });
  }

  openChangePasswordConfirm(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    this.pendingConfirm.set({
      type: 'PASSWORD',
      title: 'Confirm Password Change',
      message: 'Are you sure you want to update your account password?',
      confirmLabel: 'Yes, Change Password',
    });
  }

  cancelConfirm(): void {
    this.pendingConfirm.set(null);
  }

  confirmPendingAction(): void {
    const dialog = this.pendingConfirm();
    if (!dialog) {
      return;
    }
    this.pendingConfirm.set(null);

    if (dialog.type === 'PROFILE') {
      this.onSaveProfile();
    } else {
      this.onChangePassword();
    }
  }

  onSaveProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.profileError.set(null);
    this.profileSuccess.set(null);
    this.isSavingProfile.set(true);

    const raw = this.profileForm.getRawValue();

    this.profileService
      .updateProfile({
        name: raw.name.trim(),
        email: raw.email.trim().toLowerCase(),
        phone: raw.phone.trim(),
        notificationPreferences: {
          emailNotifications: raw.emailNotifications,
          inAppNotifications: raw.inAppNotifications,
        },
      })
      .pipe(finalize(() => this.isSavingProfile.set(false)))
      .subscribe({
        next: (response) => {
          this.applyProfile(response.profile);
          const message = response.message || 'Profile updated successfully.';
          this.profileSuccess.set(message);
          this.toastService.success(message, 'Profile Saved');
          this.authService.fetchCurrentUser().subscribe();
        },
        error: (error: HttpErrorResponse) => {
          const message = extractApiErrorMessage(error, 'Failed to update profile.');
          this.profileError.set(message);
          this.toastService.error(message);
        },
      });
  }

  onChangePassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.passwordError.set(null);
    this.passwordSuccess.set(null);
    this.isChangingPassword.set(true);

    const { currentPassword, newPassword } = this.passwordForm.getRawValue();

    this.profileService
      .changePassword({ currentPassword, newPassword })
      .pipe(finalize(() => this.isChangingPassword.set(false)))
      .subscribe({
        next: (response) => {
          const message = response.message || 'Password changed successfully.';
          this.passwordSuccess.set(message);
          this.toastService.success(message, 'Password Changed');
          this.passwordForm.reset({
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
          });
        },
        error: (error: HttpErrorResponse) => {
          const message = extractApiErrorMessage(error, 'Failed to change password.');
          this.passwordError.set(message);
          this.toastService.error(message);
        },
      });
  }

  togglePasswordVisibility(): void {
    this.showPasswords.update((visible) => !visible);
  }

  hasProfileError(fieldName: 'name' | 'email' | 'phone'): boolean {
    const control = this.profileForm.controls[fieldName];
    return control.invalid && (control.dirty || control.touched);
  }

  hasPasswordError(fieldName: 'currentPassword' | 'newPassword' | 'confirmPassword'): boolean {
    const control = this.passwordForm.controls[fieldName];
    return control.invalid && (control.dirty || control.touched);
  }

  hasPasswordMismatch(): boolean {
    const confirmControl = this.passwordForm.controls.confirmPassword;
    return (
      this.passwordForm.hasError('passwordMismatch') &&
      (confirmControl.dirty || confirmControl.touched)
    );
  }

  private applyProfile(profile: UserProfile): void {
    this.profile.set(profile);
    this.profileForm.reset({
      name: profile.name,
      email: profile.email || '',
      phone: profile.phone || '',
      emailNotifications: profile.notificationPreferences.emailNotifications,
      inAppNotifications: profile.notificationPreferences.inAppNotifications,
    });
  }
}
