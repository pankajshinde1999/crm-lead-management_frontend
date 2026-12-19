import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  CreateFollowUpRequest,
  FollowUpMutationResponse,
  FollowUpsListQuery,
  FollowUpsListResponse,
  UpdateFollowUpRequest,
} from '../models/follow-up.model';

@Injectable({
  providedIn: 'root',
})
export class FollowUpsService {
  private readonly http = inject(HttpClient);
  private readonly followUpsUrl = `${environment.apiBaseUrl}/follow-ups`;

  getFollowUps(query: FollowUpsListQuery = {}): Observable<FollowUpsListResponse> {
    let params = new HttpParams();

    if (query.status) {
      params = params.set('status', query.status);
    }
    if (query.followUpType) {
      params = params.set('followUpType', query.followUpType);
    }
    if (query.entityType) {
      params = params.set('entityType', query.entityType);
    }
    if (query.entityId) {
      params = params.set('entityId', query.entityId);
    }
    if (query.includeDeleted) {
      params = params.set('includeDeleted', 'true');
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

    return this.http.get<FollowUpsListResponse>(this.followUpsUrl, { params });
  }

  getFollowUpById(id: string): Observable<FollowUpMutationResponse> {
    return this.http.get<FollowUpMutationResponse>(`${this.followUpsUrl}/${id}`);
  }

  createFollowUp(payload: CreateFollowUpRequest): Observable<FollowUpMutationResponse> {
    return this.http.post<FollowUpMutationResponse>(this.followUpsUrl, payload);
  }

  updateFollowUp(
    id: string,
    payload: UpdateFollowUpRequest
  ): Observable<FollowUpMutationResponse> {
    return this.http.patch<FollowUpMutationResponse>(`${this.followUpsUrl}/${id}`, payload);
  }

  completeFollowUp(id: string, outcome = ''): Observable<FollowUpMutationResponse> {
    return this.http.patch<FollowUpMutationResponse>(
      `${this.followUpsUrl}/${id}/complete`,
      { outcome }
    );
  }

  reassignFollowUp(id: string, assignedTo: string): Observable<FollowUpMutationResponse> {
    return this.http.patch<FollowUpMutationResponse>(
      `${this.followUpsUrl}/${id}/assign`,
      { assignedTo }
    );
  }

  softDeleteFollowUp(id: string): Observable<FollowUpMutationResponse> {
    return this.http.delete<FollowUpMutationResponse>(`${this.followUpsUrl}/${id}`);
  }

  restoreFollowUp(id: string): Observable<FollowUpMutationResponse> {
    return this.http.patch<FollowUpMutationResponse>(
      `${this.followUpsUrl}/${id}/restore`,
      {}
    );
  }
}
