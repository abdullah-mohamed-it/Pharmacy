import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { formatClockTime, formatFullDate } from '../utils/format';

@Component({
  selector: 'app-live-clock',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideAngularModule],
  template: `
    <div
      #wrapperEl
      class="hidden md:inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-xl border border-[#E2E8F0] dark:border-[#323747] bg-[#F6F8FC] dark:bg-[#1D2230] text-[#0F172A] dark:text-[#E1E2ED] whitespace-nowrap shrink-0 select-none"
    >
      <lucide-icon name="Clock" [size]="14" class="text-[#0057D9] dark:text-[#38E1FF] shrink-0" />
      <span #timeEl class="font-data tabular-nums leading-none"></span>
    </div>
  `,
})
export class LiveClockComponent implements AfterViewInit, OnDestroy {
  private readonly app = inject(AppStateService);
  private readonly ngZone = inject(NgZone);
  private readonly timeEl = viewChild<ElementRef<HTMLSpanElement>>('timeEl');
  private readonly wrapperEl = viewChild<ElementRef<HTMLDivElement>>('wrapperEl');

  private timerId: ReturnType<typeof setInterval> | null = null;
  private initialized = false;

  constructor() {
    effect(() => {
      // Re-render text immediately whenever language switches
      this.app.lang();
      if (this.initialized) {
        this.paintNow();
      }
    });
  }

  ngAfterViewInit(): void {
    this.initialized = true;
    this.paintNow();
    // Run the 1-second tick strictly outside Angular Zone so it causes ZERO change-detection cycles
    this.ngZone.runOutsideAngular(() => {
      this.timerId = setInterval(() => this.paintNow(), 1000);
    });
  }

  ngOnDestroy(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private paintNow(): void {
    const tEl = this.timeEl()?.nativeElement;
    if (!tEl) return;
    const now = new Date();
    const lang = this.app.lang();
    tEl.textContent = formatClockTime(now, lang);
    const wEl = this.wrapperEl()?.nativeElement;
    if (wEl) {
      wEl.title = formatFullDate(now, lang);
    }
  }
}
