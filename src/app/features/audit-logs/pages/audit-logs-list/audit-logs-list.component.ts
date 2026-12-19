import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuditLogsService } from '../../services/audit-logs.service';
import {
  AUDIT_MODULES,
  AuditLogItem,
  AuditLogsPagination,
} from '../../models/audit-log.model';
import { UsersService } from '../../../users/services/users.service';
import { UserItem } from '../../../users/models/user.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';

@Component({
  selector: 'app-audit-logs-list',
  imports: [FormsModule, DatePipe, RouterLink],
  templateUrl: './audit-logs-list.component.html',
  styleUrl: './audit-logs-list.component.scss',
})
export class AuditLogsListComponent implements OnInit {
  private readonly auditLogsService = inject(AuditLogsService);
  private readonly usersService = inject(UsersService);

  readonly moduleOptions = AUDIT_MODULES;
  readonly logs = signal<AuditLogItem[]>([]);
  readonly users = signal<UserItem[]>([]);
  readonly pagination = signal<AuditLogsPagination>({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  });
  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  selectedModule = '';
  actionFilter = '';
  selectedActorId = '';
  currentPage = 1;
  readonly pageSize = 20;

  ngOnInit(): void {
    this.loadLogs();
    this.usersService.getUsers({ limit: 100 }).subscribe({
      next: (res) => this.users.set(res.users),
    });
  }

  loadLogs(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.auditLogsService
      .getAuditLogs({
        module: this.selectedModule,
        action: this.actionFilter,
        performedBy: this.selectedActorId,
        page: this.currentPage,
        limit: this.pageSize,
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (res) => {
          this.logs.set(res.auditLogs);
          this.pagination.set(res.pagination);
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            extractApiErrorMessage(error, 'Failed to load audit logs.')
          );
        },
      });
  }

  applyFilters(): void {
    this.currentPage = 1;
    this.loadLogs();
  }

  resetFilters(): void {
    this.selectedModule = '';
    this.actionFilter = '';
    this.selectedActorId = '';
    this.currentPage = 1;
    this.loadLogs();
  }

  goToPage(page: number): void {
    const totalPages = this.pagination().totalPages;
    if (page < 1 || page > totalPages || page === this.currentPage) {
      return;
    }
    this.currentPage = page;
    this.loadLogs();
  }
}
