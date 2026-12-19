import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { NotificationsService } from '../../services/notifications.service';
import {
  NOTIFICATION_MODULES,
  NotificationItem,
  NotificationModule,
  NotificationUserRef,
  NotificationsPagination,
} from '../../models/notification.model';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ROLES } from '../../../../core/models/role.model';
import { extractApiErrorMessage } from '../../../../core/utils/http-error.util';

@Component({
  selector: 'app-notifications-list',
  imports: [FormsModule, DatePipe, RouterLink],
  templateUrl: './notifications-list.component.html',
  styleUrl: './notifications-list.component.scss',
})
export class NotificationsListComponent implements OnInit {
  private readonly notificationsService = inject(NotificationsService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly currentUser = this.authService.currentUser;
  readonly isAdmin = computed(() => this.currentUser()?.role === ROLES.ADMIN);
  readonly unreadCount = this.notificationsService.unreadCount;

  readonly moduleOptions = NOTIFICATION_MODULES;

  readonly notifications = signal<NotificationItem[]>([]);
  readonly pagination = signal<NotificationsPagination>({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
  });
  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly markingId = signal<string | null>(null);
  readonly isMarkingAll = signal(false);

  selectedModule: NotificationModule | '' = '';
  selectedReadFilter: 'true' | 'false' | '' = '';
  selectedScope: 'all' | 'mine' = 'mine';
  currentPage = 1;
  readonly pageSize = 15;

  ngOnInit(): void {
    this.loadNotifications();
  }

  loadNotifications(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.notificationsService
      .getNotifications({
        module: this.selectedModule,
        isRead: this.selectedReadFilter,
        scope: this.isAdmin() ? this.selectedScope : 'mine',
        page: this.currentPage,
        limit: this.pageSize,
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          this.notifications.set(response.notifications);
          this.pagination.set(response.pagination);
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            extractApiErrorMessage(error, 'Failed to load notifications.')
          );
        },
      });
  }

  applyFilters(): void {
    this.currentPage = 1;
    this.loadNotifications();
  }

  resetFilters(): void {
    this.selectedModule = '';
    this.selectedReadFilter = '';
    this.selectedScope = 'mine';
    this.currentPage = 1;
    this.loadNotifications();
  }

  goToPage(page: number): void {
    const totalPages = this.pagination().totalPages;
    if (page < 1 || page > totalPages || page === this.currentPage) {
      return;
    }
    this.currentPage = page;
    this.loadNotifications();
  }

  markRead(item: NotificationItem): void {
    this.markingId.set(item.id);
    this.notificationsService
      .markAsRead(item.id)
      .pipe(finalize(() => this.markingId.set(null)))
      .subscribe({
        next: () => {
          this.toastService.success('Notification marked as read.', 'Updated');
          this.loadNotifications();
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to mark notification as read.'),
            'Error'
          );
        },
      });
  }

  markAllRead(): void {
    this.isMarkingAll.set(true);
    this.notificationsService
      .markAllAsRead()
      .pipe(finalize(() => this.isMarkingAll.set(false)))
      .subscribe({
        next: (response) => {
          this.toastService.success(response.message, 'All Read');
          this.loadNotifications();
        },
        error: (error: HttpErrorResponse) => {
          this.toastService.error(
            extractApiErrorMessage(error, 'Failed to mark all notifications as read.'),
            'Error'
          );
        },
      });
  }

  getRecordRoute(item: NotificationItem): string[] | null {
    if (!item.entityId) {
      return null;
    }
    switch (item.module) {
      case 'LEADS':
        return ['/leads', item.entityId];
      case 'CUSTOMERS':
        return ['/customers', item.entityId];
      case 'FOLLOW_UPS':
        return ['/follow-ups', item.entityId];
      case 'TASKS':
        return ['/tasks', item.entityId];
      default:
        return null;
    }
  }

  formatUserRef(ref: NotificationUserRef | string | null): string {
    if (!ref) {
      return 'System';
    }
    if (typeof ref === 'string') {
      return ref;
    }
    return `${ref.name} (@${ref.username})`;
  }
}
