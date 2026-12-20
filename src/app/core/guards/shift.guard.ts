import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AppStateService } from '../services/app-state.service';

export const shiftGuard: CanActivateFn = () => {
  const app = inject(AppStateService);
  const router = inject(Router);
  if (!app.hasOpenShift()) {
    app.notify(
      app.t(
        'لا توجد وردية مفتوحة حالياً — يرجى فتح وردية جديدة أولاً لبدء البيع',
        'No open shift — please open a shift first before entering POS'
      ),
      'warning'
    );
    return router.createUrlTree(['/shifts']);
  }
  return true;
};
