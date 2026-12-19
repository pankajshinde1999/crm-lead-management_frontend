import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  DashboardSummaryResponse,
  ReportCategory,
  ReportResponse,
} from '../models/report.model';

@Injectable({
  providedIn: 'root',
})
export class ReportsService {
  private readonly http = inject(HttpClient);
  private readonly dashboardUrl = `${environment.apiBaseUrl}/dashboard`;
  private readonly reportsUrl = `${environment.apiBaseUrl}/reports`;

  getDashboardSummary(): Observable<DashboardSummaryResponse> {
    return this.http.get<DashboardSummaryResponse>(`${this.dashboardUrl}/summary`);
  }

  getReport(
    category: ReportCategory,
    dateFrom = '',
    dateTo = ''
  ): Observable<ReportResponse> {
    const params = this.buildDateParams(dateFrom, dateTo);
    return this.http.get<ReportResponse>(`${this.reportsUrl}/${category}`, { params });
  }

  exportReportCsv(
    category: ReportCategory,
    dateFrom = '',
    dateTo = ''
  ): Observable<HttpResponse<Blob>> {
    const params = this.buildDateParams(dateFrom, dateTo);
    return this.http.get(`${this.reportsUrl}/${category}/export`, {
      params,
      observe: 'response',
      responseType: 'blob',
    });
  }

  private buildDateParams(dateFrom: string, dateTo: string): HttpParams {
    let params = new HttpParams();
    if (dateFrom.trim()) {
      params = params.set('dateFrom', dateFrom.trim());
    }
    if (dateTo.trim()) {
      params = params.set('dateTo', dateTo.trim());
    }
    return params;
  }
}
