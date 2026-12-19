import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { ReportsService } from '../../services/reports.service';
import {
  REPORT_CATEGORIES,
  ReportCategory,
  ReportResponse,
} from '../../models/report.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ROLES } from '../../../../core/models/role.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';
import {
  extractFilenameFromDisposition,
  triggerBlobDownload,
} from '../../../../core/utils/file-download.util';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-reports',
  imports: [FormsModule, DatePipe, DecimalPipe, ConfirmDialogComponent],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
})
export class ReportsComponent implements OnInit {
  private readonly reportsService = inject(ReportsService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly currentUser = this.authService.currentUser;
  readonly isAdmin = computed(() => this.currentUser()?.role === ROLES.ADMIN);

  readonly categories: ReadonlyArray<{ id: ReportCategory; label: string }> = [
    { id: 'leads', label: 'Leads' },
    { id: 'customers', label: 'Customers' },
    { id: 'follow-ups', label: 'Follow-ups' },
    { id: 'tasks', label: 'Tasks' },
    { id: 'performance', label: 'Performance' },
  ];

  readonly activeCategory = signal<ReportCategory>('leads');
  readonly report = signal<ReportResponse | null>(null);
  readonly isLoading = signal(false);
  readonly isExporting = signal(false);
  readonly isExportConfirmOpen = signal(false);
  readonly errorMessage = signal<string | null>(null);

  dateFrom = '';
  dateTo = '';

  readonly summaryEntries = computed(() => {
    const data = this.report()?.summary;
    if (!data) {
      return [];
    }
    return Object.entries(data).map(([key, value]) => ({
      label: this.formatLabel(key),
      value,
    }));
  });

  readonly breakdownSections = computed(() => {
    const data = this.report()?.breakdown;
    if (!data) {
      return [];
    }
    return Object.entries(data).map(([groupKey, counts]) => ({
      title: this.formatLabel(groupKey),
      items: Object.entries(counts).map(([name, count]) => ({ name, count })),
    }));
  });

  ngOnInit(): void {
    this.loadReport();
  }

  selectCategory(category: ReportCategory): void {
    if (this.activeCategory() === category) {
      return;
    }
    this.activeCategory.set(category);
    this.loadReport();
  }

  loadReport(): void {
    const category = this.activeCategory();
    if (!REPORT_CATEGORIES.includes(category)) {
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.reportsService
      .getReport(category, this.dateFrom, this.dateTo)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => this.report.set(response),
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(extractApiErrorMessage(error, 'Failed to load report.'));
        },
      });
  }

  resetDates(): void {
    this.dateFrom = '';
    this.dateTo = '';
    this.loadReport();
  }

  openExportConfirm(): void {
    if (!this.isExporting()) {
      this.isExportConfirmOpen.set(true);
    }
  }

  cancelExportConfirm(): void {
    this.isExportConfirmOpen.set(false);
  }

  confirmExportCsv(): void {
    this.isExportConfirmOpen.set(false);
    this.onExportCsv();
  }

  onExportCsv(): void {
    if (this.isExporting()) {
      return;
    }

    const category = this.activeCategory();
    this.isExporting.set(true);

    this.reportsService
      .exportReportCsv(category, this.dateFrom, this.dateTo)
      .pipe(finalize(() => this.isExporting.set(false)))
      .subscribe({
        next: (response) => {
          const blob = response.body;
          if (!blob) {
            this.toastService.error('Empty export file received.');
            return;
          }
          const filename = extractFilenameFromDisposition(
            response.headers.get('Content-Disposition'),
            `report-${category}.csv`
          );
          triggerBlobDownload(blob, filename);
          this.toastService.success(
            `${this.formatLabel(category)} report exported to CSV.`,
            'Export Complete'
          );
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to export report.'),
            'Export Failed'
          );
        },
      });
  }

  asText(row: Record<string, unknown>, key: string): string {
    const val = row[key];
    return val === null || val === undefined || val === '' ? '—' : String(val);
  }

  asNumber(row: Record<string, unknown>, key: string): number {
    return Number(row[key]) || 0;
  }

  asDateValue(row: Record<string, unknown>, key: string): string | null {
    const val = row[key];
    return typeof val === 'string' && val ? val : null;
  }

  private formatLabel(camelCaseKey: string): string {
    return camelCaseKey
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
}
