import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  BulkDeleteLeadsResponse,
  BulkImportLeadsResponse,
  BulkUpdateLeadsRequest,
  BulkUpdateLeadsResponse,
  CreateLeadRequest,
  LeadMutationResponse,
  LeadStatus,
  LeadsListQuery,
  LeadsListResponse,
  ReviewDeletionPayload,
  UpdateLeadRequest,
} from '../models/lead.model';

@Injectable({
  providedIn: 'root',
})
export class LeadsService {
  private readonly http = inject(HttpClient);
  private readonly leadsUrl = `${environment.apiBaseUrl}/leads`;

  getLeads(query: LeadsListQuery = {}): Observable<LeadsListResponse> {
    const params = this.buildFilterParams(query, true);
    return this.http.get<LeadsListResponse>(this.leadsUrl, { params });
  }

  exportLeadsCsv(query: LeadsListQuery = {}): Observable<HttpResponse<Blob>> {
    const params = this.buildFilterParams(query, false);
    return this.http.get(`${this.leadsUrl}/export`, {
      params,
      observe: 'response',
      responseType: 'blob',
    });
  }

  private buildFilterParams(query: LeadsListQuery, includePagination: boolean): HttpParams {
    let params = new HttpParams();

    if (query.status) {
      params = params.set('status', query.status);
    }
    if (query.source) {
      params = params.set('source', query.source);
    }
    if (query.ownerRole) {
      params = params.set('ownerRole', query.ownerRole);
    }
    if (query.deletionStatus) {
      params = params.set('deletionStatus', query.deletionStatus);
    }
    if (query.includeDeleted) {
      params = params.set('includeDeleted', 'true');
    }
    if (query.search && query.search.trim()) {
      params = params.set('search', query.search.trim());
    }
    if (includePagination && query.page) {
      params = params.set('page', query.page.toString());
    }
    if (includePagination && query.limit) {
      params = params.set('limit', query.limit.toString());
    }

    return params;
  }

  getLeadById(leadId: string): Observable<LeadMutationResponse> {
    return this.http.get<LeadMutationResponse>(`${this.leadsUrl}/${leadId}`);
  }

  createLead(payload: CreateLeadRequest): Observable<LeadMutationResponse> {
    return this.http.post<LeadMutationResponse>(this.leadsUrl, payload);
  }

  updateLead(leadId: string, payload: UpdateLeadRequest): Observable<LeadMutationResponse> {
    return this.http.patch<LeadMutationResponse>(`${this.leadsUrl}/${leadId}`, payload);
  }

  updateLeadStatus(leadId: string, status: LeadStatus): Observable<LeadMutationResponse> {
    return this.http.patch<LeadMutationResponse>(`${this.leadsUrl}/${leadId}/status`, {
      status,
    });
  }

  reassignLead(leadId: string, assignedTo: string): Observable<LeadMutationResponse> {
    return this.http.patch<LeadMutationResponse>(`${this.leadsUrl}/${leadId}/assign`, {
      assignedTo,
    });
  }

  requestDeletion(leadId: string, reason = ''): Observable<LeadMutationResponse> {
    return this.http.post<LeadMutationResponse>(`${this.leadsUrl}/${leadId}/deletion-request`, {
      reason,
    });
  }

  cancelDeletionRequest(leadId: string): Observable<LeadMutationResponse> {
    return this.http.patch<LeadMutationResponse>(
      `${this.leadsUrl}/${leadId}/deletion-request/cancel`,
      {}
    );
  }

  reviewDeletionRequest(
    leadId: string,
    payload: ReviewDeletionPayload
  ): Observable<LeadMutationResponse> {
    return this.http.patch<LeadMutationResponse>(
      `${this.leadsUrl}/${leadId}/deletion-request/review`,
      payload
    );
  }

  restoreLead(leadId: string): Observable<LeadMutationResponse> {
    return this.http.patch<LeadMutationResponse>(`${this.leadsUrl}/${leadId}/restore`, {});
  }

  bulkImportLeads(leads: CreateLeadRequest[]): Observable<BulkImportLeadsResponse> {
    return this.http.post<BulkImportLeadsResponse>(`${this.leadsUrl}/bulk/import`, { leads });
  }

  bulkUpdateLeads(payload: BulkUpdateLeadsRequest): Observable<BulkUpdateLeadsResponse> {
    return this.http.patch<BulkUpdateLeadsResponse>(`${this.leadsUrl}/bulk/update`, payload);
  }

  bulkDeleteLeads(leadIds: string[], reason?: string): Observable<BulkDeleteLeadsResponse> {
    return this.http.post<BulkDeleteLeadsResponse>(`${this.leadsUrl}/bulk/delete`, {
      leadIds,
      reason,
    });
  }
}
