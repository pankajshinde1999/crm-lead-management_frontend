import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { UserRole } from '../models/role.model';

export const roleGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const allowedRoles = (route.data?.['roles'] as readonly UserRole[] | undefined) ?? [];

  if (!authService.getToken()) {
    return router.createUrlTree(['/login']);
  }

  const checkAccess = (): boolean | ReturnType<Router['createUrlTree']> => {
    if (allowedRoles.length === 0 || authService.hasRole(allowedRoles)) {
      return true;
    }
    return router.createUrlTree(['/dashboard']);
  };

  if (authService.currentUser()) {
    return checkAccess();
  }

  return authService.fetchCurrentUser().pipe(
    map(() => checkAccess()),
    catchError(() => {
      authService.clearSession();
      return of(router.createUrlTree(['/login']));
    })
  );
};
