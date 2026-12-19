import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  NotificationReadResponse,
  NotificationsListQuery,
  NotificationsListResponse,
  UnreadCountResponse,
} from '../models/notification.model';

@Injectable({
  providedIn: 'root',
})
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly notificationsUrl = `${environment.apiBaseUrl}/notifications`;

  readonly unreadCount = signal(0);

  getNotifications(query: NotificationsListQuery = {}): Observable<NotificationsListResponse> {
    let params = new HttpParams();

    if (query.isRead) {
      params = params.set('isRead', query.isRead);
    }
    if (query.module) {
      params = params.set('module', query.module);
    }
    if (query.scope) {
      params = params.set('scope', query.scope);
    }
    if (query.page) {
      params = params.set('page', query.page.toString());
    }
    if (query.limit) {
      params = params.set('limit', query.limit.toString());
    }

    return this.http
      .get<NotificationsListResponse>(this.notificationsUrl, { params })
      .pipe(tap((res) => this.unreadCount.set(res.unreadCount ?? 0)));
  }

  refreshUnreadCount(): void {
    this.http
      .get<UnreadCountResponse>(`${this.notificationsUrl}/unread-count`)
      .subscribe({
        next: (res) => this.unreadCount.set(res.unreadCount ?? 0),
        error: () => {
          // Non-blocking badge refresh
        },
      });
  }

  markAsRead(id: string): Observable<NotificationReadResponse> {
    return this.http
      .patch<NotificationReadResponse>(`${this.notificationsUrl}/${id}/read`, {})
      .pipe(tap(() => this.refreshUnreadCount()));
  }

  markAllAsRead(): Observable<NotificationReadResponse> {
    return this.http
      .patch<NotificationReadResponse>(`${this.notificationsUrl}/read-all`, {})
      .pipe(tap(() => this.unreadCount.set(0)));
  }
}
