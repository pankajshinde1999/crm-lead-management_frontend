import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { ROLES } from '../../../../core/models/role.model';
import { ReportsService } from '../../../reports/services/reports.service';
import {
  DashboardSummaryData,
  UpcomingFollowUpItem,
  UpcomingTaskItem,
} from '../../../reports/models/report.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe, DecimalPipe],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly reportsService = inject(ReportsService);

  readonly currentUser = this.authService.currentUser;
  readonly isAdmin = computed(() => this.currentUser()?.role === ROLES.ADMIN);

  readonly summary = signal<DashboardSummaryData | null>(null);
  readonly scope = signal<'ALL' | 'OWN'>('OWN');
  readonly upcomingFollowUps = signal<UpcomingFollowUpItem[]>([]);
  readonly upcomingTasks = signal<UpcomingTaskItem[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.loadSummary();
  }

  loadSummary(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.reportsService
      .getDashboardSummary()
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          this.scope.set(response.scope);
          this.summary.set(response.summary);
          this.upcomingFollowUps.set(response.upcomingFollowUps);
          this.upcomingTasks.set(response.upcomingTasks);
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            extractApiErrorMessage(error, 'Failed to load dashboard summary.')
          );
        },
      });
  }
}
