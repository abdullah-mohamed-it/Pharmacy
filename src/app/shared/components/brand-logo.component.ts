import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { AppStateService } from '../../core/services/app-state.service';
import { ARTECH_ICON_DARK_URL, ARTECH_LOGO_DARK_URL, ARTECH_LOGO_URL } from '../utils/format';

@Component({
  selector: 'app-brand-logo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (errored()) {
      <div
        class="inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-[#00B8FF] to-[#0057D9] text-white font-extrabold tracking-tight select-none shrink-0"
        [class]="fallbackClasses()"
      >
        AR
      </div>
    } @else if (variant() === 'icon') {
      <img
        [src]="resolvedIconUrl()"
        alt="ARTech"
        referrerpolicy="no-referrer"
        (error)="errored.set(true)"
        class="block object-contain select-none shrink-0 drop-shadow-[0_2px_10px_rgba(0,196,255,0.35)]"
        [class]="plainClasses()"
      />
    } @else if (forceLight() || onLightSurface()) {
      <img
        [src]="resolvedLightUrl()"
        alt="ARTech Pharmacy System"
        referrerpolicy="no-referrer"
        (error)="errored.set(true)"
        class="block max-w-full max-h-full object-contain select-none shrink-0"
        [class]="plainClasses()"
      />
    } @else {
      <img
        [src]="resolvedDarkUrl()"
        alt="ARTech"
        referrerpolicy="no-referrer"
        (error)="errored.set(true)"
        class="block max-w-full max-h-full object-contain select-none shrink-0 drop-shadow-[0_2px_10px_rgba(0,196,255,0.3)]"
        [class]="plainClasses()"
      />
    }
  `,
})
export class BrandLogoComponent {
  readonly app = inject(AppStateService);
  readonly size = input<'badge' | 'sm' | 'md' | 'lg'>('md');
  readonly variant = input<'full' | 'icon'>('full');
  readonly slot = input<'sidebar' | 'login' | 'loading' | 'print'>('sidebar');
  readonly onLightSurface = input<boolean>(false);
  readonly forceLight = input<boolean>(false);
  readonly imgClass = input<string>('');
  readonly errored = signal(false);

  private readonly customSlotUrl = computed(() => {
    const raw = this.app.state().storeSettings?.logos;
    if (!raw) return '';
    const s = this.slot();
    if (s === 'login') return raw.loginLogo || '';
    if (s === 'loading') return raw.loadingLogo || '';
    if (s === 'print') return raw.printLogo || '';
    return raw.sidebarLogo || '';
  });

  readonly resolvedIconUrl = computed(() => this.customSlotUrl() || ARTECH_ICON_DARK_URL);
  readonly resolvedLightUrl = computed(() => {
    const custom = this.customSlotUrl();
    if (custom) return custom;
    return this.forceLight() || this.app.theme() !== 'dark' ? ARTECH_LOGO_URL : ARTECH_LOGO_DARK_URL;
  });
  readonly resolvedDarkUrl = computed(() => this.customSlotUrl() || ARTECH_LOGO_DARK_URL);

  fallbackClasses(): string {
    const s = this.size();
    const dims =
      s === 'badge'
        ? 'w-11 h-9 text-xs'
        : s === 'sm'
          ? 'w-9 h-9 text-xs'
          : s === 'lg'
            ? 'w-20 h-14 text-lg'
            : 'w-12 h-10 text-sm';
    return `${dims} ${this.imgClass()}`;
  }

  plainClasses(): string {
    if (this.imgClass()) return this.imgClass();
    const s = this.size();
    if (s === 'badge') return 'h-9 w-auto';
    if (s === 'sm') return 'h-8 w-auto';
    if (s === 'lg') return 'h-20 w-auto';
    return 'h-12 w-auto';
  }
}
