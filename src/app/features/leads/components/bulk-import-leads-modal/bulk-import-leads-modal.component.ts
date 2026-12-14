import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { LeadsService } from '../../services/leads.service';
import {
  BulkImportValidationError,
  CreateLeadRequest,
  LeadSource,
  LeadStatus,
} from '../../models/lead.model';
import { parseCsvText } from '../../../../core/utils/csv-parser.util';
import { triggerBlobDownload } from '../../../../core/utils/file-download.util';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';

@Component({
  selector: 'app-bulk-import-leads-modal',
  imports: [FormsModule],
  templateUrl: './bulk-import-leads-modal.component.html',
  styleUrl: './bulk-import-leads-modal.component.scss',
})
export class BulkImportLeadsModalComponent {
  private readonly leadsService = inject(LeadsService);

  readonly closed = output<void>();
  readonly imported = output<number>();

  readonly parsedLeads = signal<CreateLeadRequest[]>([]);
  readonly rowErrors = signal<BulkImportValidationError[]>([]);
  readonly errorMessage = signal<string | null>(null);
  readonly isSubmitting = signal(false);

  rawInputText = '';
  selectedFileName = '';

  onClose(): void {
    if (!this.isSubmitting()) {
      this.closed.emit();
    }
  }

  downloadTemplate(): void {
    const templateCsv = [
      'title,company,contactName,email,phone,source,status,estimatedValue,notes',
      'Enterprise CRM Rollout,Apex Corp,Aarav Mehta,aarav@apex.com,+91 9811112233,WEBSITE,NEW,120000,Requested demo',
      'Annual Support Renewal,Nova Systems,Diya Nair,diya@nova.io,+91 9822223344,REFERRAL,QUALIFIED,65000,Existing client',
    ].join('\r\n');

    triggerBlobDownload(new Blob([templateCsv], { type: 'text/csv;charset=utf-8;' }), 'leads-import-template.csv');
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    this.selectedFileName = file.name;
    const reader = new FileReader();
    reader.onload = () => {
      this.rawInputText = typeof reader.result === 'string' ? reader.result : '';
      this.parseInput();
    };
    reader.readAsText(file);
  }

  parseInput(): void {
    this.errorMessage.set(null);
    this.rowErrors.set([]);

    const trimmed = this.rawInputText.trim();
    if (!trimmed) {
      this.parsedLeads.set([]);
      return;
    }

    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        const rows = Array.isArray(parsed)
          ? parsed
          : (parsed as { leads?: unknown[] })?.leads;
        if (!Array.isArray(rows)) {
          this.errorMessage.set('JSON must be an array of lead objects or { "leads": [...] }.');
          this.parsedLeads.set([]);
          return;
        }
        this.parsedLeads.set(rows as CreateLeadRequest[]);
        return;
      } catch {
        this.errorMessage.set('Invalid JSON format.');
        this.parsedLeads.set([]);
        return;
      }
    }

    const { headers, rows } = parseCsvText(trimmed);
    if (headers.length === 0 || rows.length === 0) {
      this.errorMessage.set('CSV must contain a header row and at least one lead row.');
      this.parsedLeads.set([]);
      return;
    }

    const mapped: CreateLeadRequest[] = rows.map((row) => ({
      title: row['title'] ?? '',
      company: row['company'] ?? '',
      contactName: row['contactName'] ?? '',
      email: row['email'] ?? '',
      phone: row['phone'] ?? '',
      alternatePhone: row['alternatePhone'] ?? '',
      address: row['address'] ?? '',
      notes: row['notes'] ?? '',
      source: (row['source'] || 'OTHER') as LeadSource,
      status: (row['status'] || 'NEW') as LeadStatus,
      estimatedValue: row['estimatedValue'] ? Number(row['estimatedValue']) : 0,
      assignedTo: row['assignedTo'] || undefined,
    }));

    this.parsedLeads.set(mapped);
  }

  onSubmit(): void {
    this.parseInput();
    const leads = this.parsedLeads();

    if (leads.length === 0) {
      if (!this.errorMessage()) {
        this.errorMessage.set('Please upload a CSV file or paste valid CSV/JSON lead rows.');
      }
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    this.rowErrors.set([]);

    this.leadsService
      .bulkImportLeads(leads)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (response) => {
          this.imported.emit(response.importedCount);
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            extractApiErrorMessage(error, 'Bulk import failed. Please fix errors and retry.')
          );
          const apiErrors = (error.error as { errors?: BulkImportValidationError[] } | null)
            ?.errors;
          if (Array.isArray(apiErrors)) {
            this.rowErrors.set(apiErrors);
          }
        },
      });
  }
}
