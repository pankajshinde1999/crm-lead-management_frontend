import { Routes } from '@angular/router';

export const AUDIT_LOGS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/audit-logs-list/audit-logs-list.component').then(
        (m) => m.AuditLogsListComponent
      ),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./pages/audit-log-detail/audit-log-detail.component').then(
        (m) => m.AuditLogDetailComponent
      ),
  },
];
