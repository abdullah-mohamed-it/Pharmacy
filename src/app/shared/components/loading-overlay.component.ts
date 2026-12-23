import { ChangeDetectionStrategy, Component, NgZone, OnDestroy, inject, signal } from '@angular/core';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { ALL_VIEWS_META } from '../../core/data/nav-config';
import { ViewId } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { ARTECH_LOGO_URL } from '../utils/format';

@Component({
  selector: 'app-loading-overlay',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <div
        class="fixed inset-0 z-[9999] flex items-center justify-center bg-[#0F172A]/45 transition-opacity duration-200 pointer-events-auto"
        [class.opacity-0]="fading()"
        aria-live="polite"
        aria-label="Loading"
      >
        <div
          class="w-[min(360px,90vw)] rounded-2xl bg-gradient-to-b from-[#041942] to-[#020E26] border border-[#0094FF]/40 px-7 pt-9 pb-7 flex flex-col items-center shadow-[0_24px_60px_rgba(2,10,28,0.6)]"
        >
          <div class="relative w-[96px] h-[96px] flex items-center justify-center mb-4">
            <div
              class="absolute inset-0 rounded-full border-[2.5px] border-[#38E1FF]/15 border-t-[#0066FF] border-e-[#00B8FF] border-b-[#38E1FF] animate-spin"
            ></div>
            <div class="w-[68px] h-[68px] rounded-[18px] bg-white p-1.5 shadow-[0_8px_24px_rgba(0,102,255,0.28)] flex items-center justify-center overflow-hidden">
              <img
                [src]="app.brandingLogos().loadingLogo"
                alt="ARTech"
                class="w-full h-full max-w-full max-h-full object-contain"
              />
            </div>
          </div>

          <h2 class="text-white text-[16px] font-bold mb-1">
            {{ app.t('جاري تحميل الشاشة...', 'Loading screen...') }}
          </h2>
          <p class="text-[#7DD3FC] text-xs font-semibold mb-5 truncate max-w-full">
            {{ targetLabel() }}
          </p>

          <div class="w-full h-1 rounded-full bg-white/15 overflow-hidden relative">
            <div class="loading-bar-slide"></div>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .loading-bar-slide {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 44%;
        border-radius: 9999px;
        background: linear-gradient(90deg, #0057D9 0%, #00B8FF 55%, #7CE8FF 100%);
        animation: artechSlideBar 950ms ease-in-out infinite;
      }
      @keyframes artechSlideBar {
        0% {
          inset-inline-start: -44%;
        }
        100% {
          inset-inline-start: 100%;
        }
      }
    `,
  ],
})
export class LoadingOverlayComponent implements OnDestroy {
  readonly app = inject(AppStateService);
  private readonly router = inject(Router);
  private readonly ngZone = inject(NgZone);
  readonly logoUrl = ARTECH_LOGO_URL;

  readonly visible = signal(false);
  readonly fading = signal(false);
  readonly targetLabel = signal('ARTech Pharmacy');

  private readonly sub: Subscription;
  private hideStartTimer: ReturnType<typeof setTimeout> | null = null;
  private hideEndTimer: ReturnType<typeof setTimeout> | null = null;
  private isFirstNav = true;

  constructor() {
    this.sub = this.router.events.subscribe((ev) => {
      if (ev instanceof NavigationStart) {
        if (this.isFirstNav) {
          this.isFirstNav = false;
          return;
        }
        const clean = ev.url.split('?')[0].split('#')[0].replace(/^\//, '');
        const meta = ALL_VIEWS_META[clean as ViewId];
        this.targetLabel.set(
          meta ? this.app.t(meta.labelAr, meta.labelEn) : clean === 'login' ? this.app.t('تسجيل الدخول', 'Sign In') : 'ARTech Pharmacy'
        );
        this.clearTimers();
        this.fading.set(false);
        this.visible.set(true);
      } else if (
        ev instanceof NavigationEnd ||
        ev instanceof NavigationCancel ||
        ev instanceof NavigationError
      ) {
        if (!this.visible()) return;
        this.clearTimers();
        // Smooth crisp transition on every screen change (brief 260ms hold + 160ms fade)
        this.ngZone.runOutsideAngular(() => {
          this.hideStartTimer = setTimeout(() => {
            this.ngZone.run(() => this.fading.set(true));
            this.hideEndTimer = setTimeout(() => {
              this.ngZone.run(() => {
                this.visible.set(false);
                this.fading.set(false);
              });
            }, 160);
          }, 260);
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
    this.clearTimers();
  }

  private clearTimers(): void {
    if (this.hideStartTimer !== null) {
      clearTimeout(this.hideStartTimer);
      this.hideStartTimer = null;
    }
    if (this.hideEndTimer !== null) {
      clearTimeout(this.hideEndTimer);
      this.hideEndTimer = null;
    }
  }
}
