import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AppStateService } from '../services/app-state.service';

export const authGuard: CanActivateFn = () => {
  const app = inject(AppStateService);
  const router = inject(Router);
  if (!app.currentUser()) {
    return router.createUrlTree(['/login']);
  }
  return true;
};
