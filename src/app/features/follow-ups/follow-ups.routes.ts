import { Routes } from '@angular/router';

export const FOLLOW_UPS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/follow-ups-list/follow-ups-list.component').then(
        (m) => m.FollowUpsListComponent
      ),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./pages/follow-up-detail/follow-up-detail.component').then(
        (m) => m.FollowUpDetailComponent
      ),
  },
];
