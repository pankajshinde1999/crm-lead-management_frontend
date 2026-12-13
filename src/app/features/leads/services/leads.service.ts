import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  CreateLeadRequest,
  LeadMutationResponse,
  LeadStatus,
  LeadsListQuery,
  LeadsListResponse,
  UpdateLeadRequest,
} from '../models/lead.model';

@Injectable({
  providedIn: 'root',
})
export class LeadsService {
  private readonly http = inject(HttpClient);
  private readonly leadsUrl = `${environment.apiBaseUrl}/leads`;

  getLeads(query: LeadsListQuery = {}): Observable<LeadsListResponse> {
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
    if (query.search && query.search.trim()) {
      params = params.set('search', query.search.trim());
    }
    if (query.page) {
      params = params.set('page', query.page.toString());
    }
    if (query.limit) {
      params = params.set('limit', query.limit.toString());
    }

    return this.http.get<LeadsListResponse>(this.leadsUrl, { params });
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
}
