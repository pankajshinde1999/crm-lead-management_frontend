import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  CreateUserRequest,
  CreateUserResponse,
  UpdateUserRequest,
  UserMutationResponse,
  UsersListQuery,
  UsersListResponse,
} from '../models/user.model';

@Injectable({
  providedIn: 'root',
})
export class UsersService {
  private readonly http = inject(HttpClient);
  private readonly usersUrl = `${environment.apiBaseUrl}/users`;

  getUsers(query: UsersListQuery = {}): Observable<UsersListResponse> {
    let params = new HttpParams();

    if (query.role) {
      params = params.set('role', query.role);
    }
    if (query.isActive) {
      params = params.set('isActive', query.isActive);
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

    return this.http.get<UsersListResponse>(this.usersUrl, { params });
  }

  createUser(payload: CreateUserRequest): Observable<CreateUserResponse> {
    return this.http.post<CreateUserResponse>(this.usersUrl, payload);
  }

  updateUser(userId: string, payload: UpdateUserRequest): Observable<UserMutationResponse> {
    return this.http.patch<UserMutationResponse>(`${this.usersUrl}/${userId}`, payload);
  }

  updateUserStatus(userId: string, isActive: boolean): Observable<UserMutationResponse> {
    return this.http.patch<UserMutationResponse>(`${this.usersUrl}/${userId}/status`, {
      isActive,
    });
  }

  resetUserPassword(userId: string, newPassword: string): Observable<UserMutationResponse> {
    return this.http.patch<UserMutationResponse>(`${this.usersUrl}/${userId}/reset-password`, {
      newPassword,
    });
  }
}
