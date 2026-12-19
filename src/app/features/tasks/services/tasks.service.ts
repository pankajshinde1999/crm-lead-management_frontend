import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  CreateTaskRequest,
  TaskMutationResponse,
  TasksListQuery,
  TasksListResponse,
  UpdateTaskRequest,
} from '../models/task.model';

@Injectable({
  providedIn: 'root',
})
export class TasksService {
  private readonly http = inject(HttpClient);
  private readonly tasksUrl = `${environment.apiBaseUrl}/tasks`;

  getTasks(query: TasksListQuery = {}): Observable<TasksListResponse> {
    let params = new HttpParams();

    if (query.status) {
      params = params.set('status', query.status);
    }
    if (query.priority) {
      params = params.set('priority', query.priority);
    }
    if (query.entityType) {
      params = params.set('entityType', query.entityType);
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

    return this.http.get<TasksListResponse>(this.tasksUrl, { params });
  }

  getTaskById(id: string): Observable<TaskMutationResponse> {
    return this.http.get<TaskMutationResponse>(`${this.tasksUrl}/${id}`);
  }

  createTask(payload: CreateTaskRequest): Observable<TaskMutationResponse> {
    return this.http.post<TaskMutationResponse>(this.tasksUrl, payload);
  }

  updateTask(id: string, payload: UpdateTaskRequest): Observable<TaskMutationResponse> {
    return this.http.patch<TaskMutationResponse>(`${this.tasksUrl}/${id}`, payload);
  }

  completeTask(id: string): Observable<TaskMutationResponse> {
    return this.http.patch<TaskMutationResponse>(`${this.tasksUrl}/${id}/complete`, {});
  }

  reassignTask(id: string, assignedTo: string): Observable<TaskMutationResponse> {
    return this.http.patch<TaskMutationResponse>(`${this.tasksUrl}/${id}/assign`, {
      assignedTo,
    });
  }

  softDeleteTask(id: string): Observable<TaskMutationResponse> {
    return this.http.delete<TaskMutationResponse>(`${this.tasksUrl}/${id}`);
  }

  restoreTask(id: string): Observable<TaskMutationResponse> {
    return this.http.patch<TaskMutationResponse>(`${this.tasksUrl}/${id}/restore`, {});
  }
}
