import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, JsonPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { AuditLogsService } from '../../services/audit-logs.service';
import { AuditLogItem } from '../../models/audit-log.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';

@Component({
  selector: 'app-audit-log-detail',
  imports: [RouterLink, DatePipe, JsonPipe],
  templateUrl: './audit-log-detail.component.html',
  styleUrl: './audit-log-detail.component.scss',
})
export class AuditLogDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly auditLogsService = inject(AuditLogsService);

  readonly log = signal<AuditLogItem | null>(null);
  readonly isLoading = signal(false);
  readonly loadError = signal<string | null>(null);

  readonly detailEntries = computed(() => {
    const details = this.log()?.details;
    if (!details || typeof details !== 'object') {
      return [];
    }
    return Object.entries(details).map(([key, value]) => ({
      key,
      value:
        typeof value === 'object' && value !== null
          ? JSON.stringify(value)
          : String(value ?? '—'),
    }));
  });

  readonly linkedRecordRoute = computed(() => {
    const current = this.log();
    if (!current || !current.entityId) {
      return null;
    }
    switch (current.module) {
      case 'LEADS':
        return ['/leads', current.entityId];
      case 'CUSTOMERS':
        return ['/customers', current.entityId];
      case 'FOLLOW_UPS':
        return ['/follow-ups', current.entityId];
      case 'TASKS':
        return ['/tasks', current.entityId];
      default:
        return null;
    }
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadLog(id);
    }
  }

  loadLog(id: string): void {
    this.isLoading.set(true);
    this.loadError.set(null);

    this.auditLogsService
      .getAuditLogById(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => this.log.set(response.auditLog),
        error: (error: HttpErrorResponse) => {
          this.loadError.set(
            extractApiErrorMessage(error, 'Failed to load audit log details.')
          );
        },
      });
  }
}
