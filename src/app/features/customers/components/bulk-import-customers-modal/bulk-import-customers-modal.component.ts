import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { CustomersService } from '../../services/customers.service';
import {
  BulkCustomerValidationError,
  CreateCustomerRequest,
  CustomerStatus,
} from '../../models/customer.model';
import { parseCsvText } from '../../../../core/utils/csv-parser.util';
import { triggerBlobDownload } from '../../../../core/utils/file-download.util';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';

@Component({
  selector: 'app-bulk-import-customers-modal',
  imports: [FormsModule],
  templateUrl: './bulk-import-customers-modal.component.html',
  styleUrl: './bulk-import-customers-modal.component.scss',
})
export class BulkImportCustomersModalComponent {
  private readonly customersService = inject(CustomersService);

  readonly closed = output<void>();
  readonly imported = output<number>();

  readonly parsedCustomers = signal<CreateCustomerRequest[]>([]);
  readonly rowErrors = signal<BulkCustomerValidationError[]>([]);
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
      'name,company,industry,email,phone,status,notes',
      'Ananya Iyer,Horizon Retail Pvt Ltd,Retail,ananya@horizon.com,+91 9876543210,ACTIVE,Key enterprise account',
      'Rohan Verma,Verma Cloud Tech,SaaS,rohan@vermacloud.io,+91 9811122244,PROSPECT,Evaluating annual plan',
    ].join('\r\n');

    triggerBlobDownload(
      new Blob([templateCsv], { type: 'text/csv;charset=utf-8;' }),
      'customers-import-template.csv'
    );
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
      this.parsedCustomers.set([]);
      return;
    }

    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        const rows = Array.isArray(parsed)
          ? parsed
          : (parsed as { customers?: unknown[] })?.customers;
        if (!Array.isArray(rows)) {
          this.errorMessage.set(
            'JSON must be an array of customer objects or { "customers": [...] }.'
          );
          this.parsedCustomers.set([]);
          return;
        }
        this.parsedCustomers.set(rows as CreateCustomerRequest[]);
        return;
      } catch {
        this.errorMessage.set('Invalid JSON format.');
        this.parsedCustomers.set([]);
        return;
      }
    }

    const { headers, rows } = parseCsvText(trimmed);
    if (headers.length === 0 || rows.length === 0) {
      this.errorMessage.set('CSV must contain a header row and at least one customer row.');
      this.parsedCustomers.set([]);
      return;
    }

    const mapped: CreateCustomerRequest[] = rows.map((row) => ({
      name: row['name'] ?? '',
      company: row['company'] ?? '',
      industry: row['industry'] ?? '',
      email: row['email'] ?? '',
      phone: row['phone'] ?? '',
      alternatePhone: row['alternatePhone'] ?? '',
      address: row['address'] ?? '',
      notes: row['notes'] ?? '',
      status: (row['status'] || 'ACTIVE') as CustomerStatus,
      assignedTo: row['assignedTo'] || undefined,
    }));

    this.parsedCustomers.set(mapped);
  }

  onSubmit(): void {
    this.parseInput();
    const customers = this.parsedCustomers();

    if (customers.length === 0) {
      if (!this.errorMessage()) {
        this.errorMessage.set('Please upload a CSV file or paste valid CSV/JSON customer rows.');
      }
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    this.rowErrors.set([]);

    this.customersService
      .bulkImportCustomers(customers)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (response) => {
          this.imported.emit(response.importedCount);
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            extractApiErrorMessage(error, 'Bulk import failed. Please fix errors and retry.')
          );
          const apiErrors = (
            error.error as { errors?: BulkCustomerValidationError[] } | null
          )?.errors;
          if (Array.isArray(apiErrors)) {
            this.rowErrors.set(apiErrors);
          }
        },
      });
  }
}
