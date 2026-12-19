import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  AuditLogDetailResponse,
  AuditLogsListQuery,
  AuditLogsListResponse,
} from '../models/audit-log.model';

@Injectable({
  providedIn: 'root',
})
export class AuditLogsService {
  private readonly http = inject(HttpClient);
  private readonly auditLogsUrl = `${environment.apiBaseUrl}/audit-logs`;

  getAuditLogs(query: AuditLogsListQuery = {}): Observable<AuditLogsListResponse> {
    let params = new HttpParams();

    if (query.module && query.module.trim()) {
      params = params.set('module', query.module.trim());
    }
    if (query.action && query.action.trim()) {
      params = params.set('action', query.action.trim());
    }
    if (query.performedBy && query.performedBy.trim()) {
      params = params.set('performedBy', query.performedBy.trim());
    }
    if (query.page) {
      params = params.set('page', query.page.toString());
    }
    if (query.limit) {
      params = params.set('limit', query.limit.toString());
    }

    return this.http.get<AuditLogsListResponse>(this.auditLogsUrl, { params });
  }

  getAuditLogById(id: string): Observable<AuditLogDetailResponse> {
    return this.http.get<AuditLogDetailResponse>(`${this.auditLogsUrl}/${id}`);
  }
}
