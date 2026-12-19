import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  CrmSettingsResponse,
  UpdateCrmSettingsRequest,
} from '../models/setting.model';

@Injectable({
  providedIn: 'root',
})
export class SettingsService {
  private readonly http = inject(HttpClient);
  private readonly settingsUrl = `${environment.apiBaseUrl}/settings`;

  getSettings(): Observable<CrmSettingsResponse> {
    return this.http.get<CrmSettingsResponse>(this.settingsUrl);
  }

  updateSettings(payload: UpdateCrmSettingsRequest): Observable<CrmSettingsResponse> {
    return this.http.patch<CrmSettingsResponse>(this.settingsUrl, payload);
  }
}
