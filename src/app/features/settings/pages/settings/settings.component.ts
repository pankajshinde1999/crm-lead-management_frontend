import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { SettingsService } from '../../services/settings.service';
import {
  CrmSettingsItem,
  SUPPORTED_CURRENCIES,
  SupportedCurrency,
} from '../../models/setting.model';
import { ToastService } from '../../../../core/services/toast.service';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-settings',
  imports: [ReactiveFormsModule, DatePipe, ConfirmDialogComponent],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly settingsService = inject(SettingsService);
  private readonly toastService = inject(ToastService);

  readonly currencies = SUPPORTED_CURRENCIES;
  readonly settings = signal<CrmSettingsItem | null>(null);
  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly isSaveConfirmOpen = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    companyName: ['', [Validators.required]],
    supportEmail: ['', [Validators.email]],
    defaultCurrency: ['INR' as SupportedCurrency, [Validators.required]],
    defaultPageSize: [10, [Validators.required, Validators.min(5), Validators.max(100)]],
    requireLeadDeletionApproval: [true],
    allowBulkImport: [true],
    allowCsvExport: [true],
    notificationsEnabled: [true],
  });

  ngOnInit(): void {
    this.loadSettings();
  }

  loadSettings(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.settingsService
      .getSettings()
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (res) => this.applySettings(res.settings),
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(extractApiErrorMessage(error, 'Failed to load CRM settings.'));
        },
      });
  }

  openSaveConfirm(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.isSaveConfirmOpen.set(true);
  }

  cancelSaveConfirm(): void {
    this.isSaveConfirmOpen.set(false);
  }

  confirmSaveSettings(): void {
    this.isSaveConfirmOpen.set(false);
    this.onSubmit();
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);

    const raw = this.form.getRawValue();

    this.settingsService
      .updateSettings({
        companyName: raw.companyName.trim(),
        supportEmail: raw.supportEmail.trim().toLowerCase(),
        defaultCurrency: raw.defaultCurrency,
        defaultPageSize: Number(raw.defaultPageSize),
        requireLeadDeletionApproval: raw.requireLeadDeletionApproval,
        allowBulkImport: raw.allowBulkImport,
        allowCsvExport: raw.allowCsvExport,
        notificationsEnabled: raw.notificationsEnabled,
      })
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: (res) => {
          this.applySettings(res.settings);
          this.toastService.success(
            res.message || 'CRM settings updated successfully.',
            'Settings Saved'
          );
        },
        error: (error: HttpErrorResponse) => {
          const msg = extractApiErrorMessage(error, 'Failed to update CRM settings.');
          this.errorMessage.set(msg);
          this.toastService.error(msg, 'Save Failed');
        },
      });
  }

  private applySettings(item: CrmSettingsItem): void {
    this.settings.set(item);
    this.form.reset({
      companyName: item.companyName,
      supportEmail: item.supportEmail || '',
      defaultCurrency: item.defaultCurrency,
      defaultPageSize: item.defaultPageSize,
      requireLeadDeletionApproval: item.requireLeadDeletionApproval,
      allowBulkImport: item.allowBulkImport,
      allowCsvExport: item.allowCsvExport,
      notificationsEnabled: item.notificationsEnabled,
    });
  }
}
