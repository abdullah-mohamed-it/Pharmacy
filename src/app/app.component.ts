import { ChangeDetectionStrategy, Component, NgZone, OnDestroy, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LoadingOverlayComponent } from './shared/components/loading-overlay.component';
import { ToastContainerComponent } from './shared/components/toast-container.component';

@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, ToastContainerComponent, LoadingOverlayComponent],
  template: `
    <router-outlet />
    <app-toast-container />
    <app-loading-overlay />
  `,
})
export class AppComponent implements OnDestroy {
  private readonly ngZone = inject(NgZone);
  private readonly timers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

  private readonly onGlobalClick = (ev: MouseEvent): void => {
    const target = ev.target as HTMLElement | null;
    const btn = target?.closest('button') as HTMLButtonElement | null;
    if (!btn) return;
    if (btn.disabled) return;
    if (btn.dataset['noSpinner'] === '1') return;
    if (btn.closest('aside, nav, [data-no-spinner="1"]')) return;
    if (btn.closest('app-date-picker')) return;

    const text = (btn.innerText || btn.textContent || '').trim();
    // Skip icon-only buttons or tiny micro buttons (< 40px wide or < 2 chars)
    const rect = btn.getBoundingClientRect();
    if (!text || text.length < 2 || rect.width < 48 || rect.height < 26) return;
    // Skip pagination single-page-number buttons
    if (/^\d+$/.test(text)) return;

    const prevTimer = this.timers.get(btn);
    if (prevTimer) {
      clearTimeout(prevTimer);
    }

    let spinner = btn.querySelector(':scope > .artech-btn-spinner') as HTMLElement | null;
    if (!spinner) {
      spinner = document.createElement('span');
      spinner.className = 'artech-btn-spinner';
      spinner.setAttribute('aria-hidden', 'true');
      btn.prepend(spinner);
    }
    btn.classList.add('artech-btn-busy');

    const t = setTimeout(() => {
      btn.classList.remove('artech-btn-busy');
      const sp = btn.querySelector(':scope > .artech-btn-spinner');
      if (sp) sp.remove();
      this.timers.delete(btn);
    }, 340);
    this.timers.set(btn, t);
  };

  constructor() {
    this.ngZone.runOutsideAngular(() => {
      document.addEventListener('click', this.onGlobalClick, true);
    });
  }

  ngOnDestroy(): void {
    document.removeEventListener('click', this.onGlobalClick, true);
  }
}
