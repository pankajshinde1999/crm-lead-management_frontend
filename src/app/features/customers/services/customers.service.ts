import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  BulkDeleteCustomersResponse,
  BulkImportCustomersResponse,
  BulkUpdateCustomersRequest,
  BulkUpdateCustomersResponse,
  CreateCustomerRequest,
  CustomerMutationResponse,
  CustomersListQuery,
  CustomersListResponse,
  CustomerStatus,
  UpdateCustomerRequest,
} from '../models/customer.model';

@Injectable({
  providedIn: 'root',
})
export class CustomersService {
  private readonly http = inject(HttpClient);
  private readonly customersUrl = `${environment.apiBaseUrl}/customers`;

  getCustomers(query: CustomersListQuery = {}): Observable<CustomersListResponse> {
    const params = this.buildFilterParams(query, true);
    return this.http.get<CustomersListResponse>(this.customersUrl, { params });
  }

  exportCustomersCsv(query: CustomersListQuery = {}): Observable<HttpResponse<Blob>> {
    const params = this.buildFilterParams(query, false);
    return this.http.get(`${this.customersUrl}/export`, {
      params,
      observe: 'response',
      responseType: 'blob',
    });
  }

  getCustomerById(customerId: string): Observable<CustomerMutationResponse> {
    return this.http.get<CustomerMutationResponse>(`${this.customersUrl}/${customerId}`);
  }

  createCustomer(payload: CreateCustomerRequest): Observable<CustomerMutationResponse> {
    return this.http.post<CustomerMutationResponse>(this.customersUrl, payload);
  }

  updateCustomer(
    customerId: string,
    payload: UpdateCustomerRequest
  ): Observable<CustomerMutationResponse> {
    return this.http.patch<CustomerMutationResponse>(
      `${this.customersUrl}/${customerId}`,
      payload
    );
  }

  updateCustomerStatus(
    customerId: string,
    status: CustomerStatus
  ): Observable<CustomerMutationResponse> {
    return this.http.patch<CustomerMutationResponse>(
      `${this.customersUrl}/${customerId}/status`,
      { status }
    );
  }

  reassignCustomer(
    customerId: string,
    assignedTo: string
  ): Observable<CustomerMutationResponse> {
    return this.http.patch<CustomerMutationResponse>(
      `${this.customersUrl}/${customerId}/assign`,
      { assignedTo }
    );
  }

  softDeleteCustomer(customerId: string): Observable<CustomerMutationResponse> {
    return this.http.delete<CustomerMutationResponse>(`${this.customersUrl}/${customerId}`);
  }

  restoreCustomer(customerId: string): Observable<CustomerMutationResponse> {
    return this.http.patch<CustomerMutationResponse>(
      `${this.customersUrl}/${customerId}/restore`,
      {}
    );
  }

  bulkImportCustomers(
    customers: CreateCustomerRequest[]
  ): Observable<BulkImportCustomersResponse> {
    return this.http.post<BulkImportCustomersResponse>(
      `${this.customersUrl}/bulk/import`,
      { customers }
    );
  }

  bulkUpdateCustomers(
    payload: BulkUpdateCustomersRequest
  ): Observable<BulkUpdateCustomersResponse> {
    return this.http.patch<BulkUpdateCustomersResponse>(
      `${this.customersUrl}/bulk/update`,
      payload
    );
  }

  bulkDeleteCustomers(
    customerIds: string[],
    reason?: string
  ): Observable<BulkDeleteCustomersResponse> {
    return this.http.post<BulkDeleteCustomersResponse>(
      `${this.customersUrl}/bulk/delete`,
      { customerIds, reason }
    );
  }

  private buildFilterParams(
    query: CustomersListQuery,
    includePagination: boolean
  ): HttpParams {
    let params = new HttpParams();

    if (query.status) {
      params = params.set('status', query.status);
    }
    if (query.industry && query.industry.trim()) {
      params = params.set('industry', query.industry.trim());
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
}
