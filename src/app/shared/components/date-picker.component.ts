import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { inputCls, inputErrorCls } from '../utils/ui-classes';

interface CalCell {
  iso: string;
  gDay: number;
  hDay: string;
  inMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
}

const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const AR_WEEKDAYS = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
const EN_WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseIso(val: string): Date | null {
  if (!val) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(val.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function getHijriDay(d: Date): string {
  try {
    return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric' }).format(d);
  } catch {
    return '';
  }
}

function getHijriMonthYear(d: Date, lang: 'ar' | 'en'): string {
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-islamic-umalqura-nu-latn' : 'en-u-ca-islamic-umalqura-nu-latn', {
      month: 'long',
      year: 'numeric',
    }).format(d);
  } catch {
    return '';
  }
}

@Component({
  selector: 'app-date-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideAngularModule],
  template: `
    <div class="relative w-full">
      <!-- Trigger Input Display -->
      <button
        type="button"
        [disabled]="disabled()"
        (click)="toggle()"
        [class]="triggerClass()"
      >
        <span class="flex items-center gap-2 min-w-0">
          <span class="w-6 h-6 rounded-md bg-[#0057D9]/10 text-[#0057D9] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
            <lucide-icon name="Calendar" [size]="14" class="flex items-center" />
          </span>
          @if (value()) {
            <span class="font-data font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate" dir="ltr">{{ value() }}</span>
          } @else {
            <span class="text-[#737686] dark:text-[#8D90A0] truncate">{{ placeholder() || app.t('اختر التاريخ...', 'Pick date...') }}</span>
          }
        </span>
        <span class="flex items-center gap-1 shrink-0">
          @if (allowClear() && value()) {
            <span
              role="button"
              tabindex="0"
              (click)="clear($event)"
              (keydown.enter)="clear($event)"
              class="w-5 h-5 rounded hover:bg-[#BA1A1A]/10 text-[#737686] hover:text-[#BA1A1A] flex items-center justify-center transition-colors"
              [title]="app.t('مسح', 'Clear')"
            >
              <lucide-icon name="X" [size]="12" class="flex items-center" />
            </span>
          }
          <lucide-icon name="ChevronDown" [size]="14" class="text-[#64748B] flex items-center" />
        </span>
      </button>

      <!-- Custom Dual Hijri + Gregorian Popover Calendar (Centered on small screens, smartly positioned on desktop) -->
      @if (open()) {
        <div #calPortal>
          @if (isCenteredMode()) {
            <div
              class="fixed inset-0 z-[9989] bg-[#041033]/55 dark:bg-black/70 backdrop-blur-[1px]"
              (click)="open.set(false)"
            ></div>
          }
          <div
            [class]="
              isCenteredMode()
                ? 'fixed inset-0 z-[9990] flex items-center justify-center p-3 pointer-events-none'
                : 'fixed z-[9990]'
            "
            [style.top.px]="isCenteredMode() ? null : popTop()"
            [style.left.px]="isCenteredMode() ? null : popLeft()"
          >
            <div
              class="pointer-events-auto w-[min(320px,calc(100vw-1.5rem))] max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl bg-white dark:bg-[#151B28] border border-[#CBD5E1] dark:border-[#2A3347] shadow-2xl animate-modal-in"
            >
          <!-- Deep Gradient Royal Blue Header -->
          <div class="bg-gradient-to-l from-[#061A4D] via-[#0047B3] to-[#0070F3] text-white px-3.5 pt-3.5 pb-2.5">
            <div class="flex items-center justify-between gap-1.5">
              <button
                type="button"
                (click)="shiftMonth(-1)"
                class="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                [title]="app.t('الشهر السابق', 'Previous month')"
              >
                <lucide-icon [name]="app.lang() === 'ar' ? 'ChevronRight' : 'ChevronLeft'" [size]="15" class="flex items-center" />
              </button>

              <div class="flex items-center gap-1.5 min-w-0">
                <select
                  [value]="viewMonth()"
                  (change)="onMonthChange($event)"
                  class="!bg-white/15 !border-white/25 !text-white !text-xs !font-bold !rounded-lg !py-1 !ps-2.5 !pe-6 !shadow-none cursor-pointer [&>option]:text-[#0F172A] [&>option]:bg-white"
                  style="background-image:url(&quot;data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E&quot;);background-size:12px 12px;"
                >
                  @for (m of months(); track $index) {
                    <option [value]="$index">{{ m }}</option>
                  }
                </select>
                <select
                  [value]="viewYear()"
                  (change)="onYearChange($event)"
                  class="!bg-white/15 !border-white/25 !text-white !text-xs !font-bold !font-data !rounded-lg !py-1 !ps-2 !pe-6 !shadow-none cursor-pointer [&>option]:text-[#0F172A] [&>option]:bg-white"
                  style="background-image:url(&quot;data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E&quot;);background-size:12px 12px;"
                >
                  @for (y of years(); track y) {
                    <option [value]="y">{{ y }}</option>
                  }
                </select>
              </div>

              <button
                type="button"
                (click)="shiftMonth(1)"
                class="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                [title]="app.t('الشهر التالي', 'Next month')"
              >
                <lucide-icon [name]="app.lang() === 'ar' ? 'ChevronLeft' : 'ChevronRight'" [size]="15" class="flex items-center" />
              </button>
            </div>

            <!-- Hijri Subtitle -->
            <div class="text-center text-[11px] font-semibold text-[#BAE6FD] mt-2 tracking-wide">
              {{ hijriHeader() }}
            </div>
          </div>

          <!-- Weekday Names -->
          <div class="grid grid-cols-7 px-3 pt-3 pb-1.5 text-center">
            @for (wd of weekdays(); track $index) {
              <div
                class="text-[11px] font-extrabold"
                [class]="$index === 6 ? 'text-[#0057D9] dark:text-[#60A5FA]' : 'text-[#64748B] dark:text-[#94A3B8]'"
              >
                {{ wd }}
              </div>
            }
          </div>

          <!-- Dual Gregorian / Hijri Day Grid -->
          <div class="grid grid-cols-7 gap-1 px-3 pb-3">
            @for (cell of cells(); track cell.iso) {
              <button
                type="button"
                (click)="pickDay(cell.iso)"
                class="h-11 rounded-xl flex flex-col items-center justify-center leading-none transition-all cursor-pointer select-none border"
                [class]="cellClass(cell)"
              >
                <span class="text-[13px] font-extrabold font-data">{{ cell.gDay }}</span>
                <span
                  class="text-[9px] font-semibold font-data mt-0.5"
                  [class]="cell.isSelected ? 'text-[#E0F2FE]' : cell.inMonth ? 'text-[#0070F3]/80 dark:text-[#60A5FA]/80' : 'text-[#94A3B8]/70'"
                >
                  {{ cell.hDay }}
                </span>
              </button>
            }
          </div>

          <!-- Footer Actions -->
          <div class="px-3.5 py-2.5 border-t border-[#E2E8F0] dark:border-[#242C3F] bg-[#F8FAFC] dark:bg-[#111622] flex items-center justify-between">
            <button
              type="button"
              (click)="selectToday()"
              class="px-3 py-1.5 rounded-lg bg-[#E0ECFF] dark:bg-[#1E3A5F] hover:bg-[#0057D9] text-[#0057D9] dark:text-[#93C5FD] hover:text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {{ app.t('تاريخ اليوم', 'Today') }}
            </button>
            @if (allowClear()) {
              <button
                type="button"
                (click)="clear($event)"
                class="px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#64748B] hover:text-[#BA1A1A] hover:bg-[#BA1A1A]/10 transition-colors cursor-pointer"
              >
                {{ app.t('مسح', 'Clear') }}
              </button>
            }
          </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class DatePickerComponent {
  readonly app = inject(AppStateService);
  private readonly doc = inject(DOCUMENT);
  private readonly hostRef = inject(ElementRef<HTMLElement>);
  private readonly calPortal = viewChild<ElementRef<HTMLElement>>('calPortal');

  readonly value = input<string>('');
  readonly placeholder = input<string>('');
  readonly disabled = input<boolean>(false);
  readonly invalid = input<boolean>(false);
  readonly allowClear = input<boolean>(true);
  readonly alignEnd = input<boolean>(false);
  readonly compact = input<boolean>(false);

  readonly valueChange = output<string>();

  readonly open = signal(false);
  readonly isCenteredMode = signal(false);
  readonly viewYear = signal(new Date().getFullYear());
  readonly viewMonth = signal(new Date().getMonth());
  readonly popTop = signal(0);
  readonly popLeft = signal(0);

  constructor() {
    effect((onCleanup) => {
      const ref = this.calPortal();
      if (!ref || !this.doc?.body) return;
      const el = ref.nativeElement;
      const body = this.doc.body;
      body.appendChild(el);
      onCleanup(() => {
        if (el.parentNode === body) {
          body.removeChild(el);
        }
      });
    });
  }

  readonly months = computed(() => (this.app.lang() === 'ar' ? AR_MONTHS : EN_MONTHS));
  readonly weekdays = computed(() => (this.app.lang() === 'ar' ? AR_WEEKDAYS : EN_WEEKDAYS));

  readonly years = computed(() => {
    const base = new Date().getFullYear();
    const list: number[] = [];
    for (let y = base - 10; y <= base + 12; y++) list.push(y);
    return list;
  });

  readonly hijriHeader = computed(() => {
    const mid = new Date(this.viewYear(), this.viewMonth(), 15);
    return getHijriMonthYear(mid, this.app.lang());
  });

  readonly cells = computed<CalCell[]>(() => {
    const year = this.viewYear();
    const month = this.viewMonth();
    const first = new Date(year, month, 1);
    const startOffset = first.getDay(); // 0=Sun
    const gridStart = new Date(year, month, 1 - startOffset);
    const todayIso = toIso(new Date());
    const selIso = this.value().slice(0, 10);

    const out: CalCell[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const iso = toIso(d);
      out.push({
        iso,
        gDay: d.getDate(),
        hDay: getHijriDay(d),
        inMonth: d.getMonth() === month,
        isToday: iso === todayIso,
        isSelected: !!selIso && iso === selIso,
      });
    }
    return out;
  });

  triggerClass(): string {
    const pad = this.compact() ? 'py-1.5 px-2 text-xs min-w-[146px]' : 'py-2 px-2.5 text-sm min-w-[154px]';
    return `${inputCls} ${pad} flex items-center justify-between gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:border-[#0057D9]/60 ${this.invalid() ? inputErrorCls : ''}`;
  }

  cellClass(cell: CalCell): string {
    if (cell.isSelected) {
      return 'bg-gradient-to-b from-[#0070F3] to-[#0047B3] border-[#0047B3] text-white shadow-md shadow-[#0057D9]/30';
    }
    if (cell.isToday) {
      return 'bg-[#EBF4FF] dark:bg-[#1E3A5F]/60 border-[#0070F3]/60 text-[#061A4D] dark:text-[#BAE6FD] hover:bg-[#DBEAFE]';
    }
    if (cell.inMonth) {
      return 'border-transparent text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F0F5FF] dark:hover:bg-[#1E2638]';
    }
    return 'border-transparent text-[#94A3B8] dark:text-[#64748B] hover:bg-[#F8FAFC] dark:hover:bg-[#1A2130]';
  }

  toggle(): void {
    if (this.disabled()) return;
    if (!this.open()) {
      const parsed = parseIso(this.value()) || new Date();
      this.viewYear.set(parsed.getFullYear());
      this.viewMonth.set(parsed.getMonth());
      this.updatePosition();
    }
    this.open.set(!this.open());
  }

  private updatePosition(): void {
    const mobileOrShort = window.innerWidth < 640 || window.innerHeight < 520;
    this.isCenteredMode.set(mobileOrShort);
    if (mobileOrShort) return;

    const el = this.hostRef.nativeElement as HTMLElement;
    const rect = el.getBoundingClientRect();
    const popW = 320;
    const popH = 420;
    const margin = 8;

    let left = this.alignEnd() || this.app.lang() === 'ar' ? rect.right - popW : rect.left;
    if (left + popW > window.innerWidth - margin) {
      left = window.innerWidth - popW - margin;
    }
    if (left < margin) {
      left = margin;
    }

    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    let top = rect.bottom + 6;
    if (spaceBelow < popH && spaceAbove > spaceBelow) {
      top = Math.max(margin, rect.top - popH - 6);
    } else if (top + popH > window.innerHeight - margin) {
      top = Math.max(margin, window.innerHeight - popH - margin);
    }

    this.popTop.set(Math.round(top));
    this.popLeft.set(Math.round(left));
  }

  shiftMonth(delta: number): void {
    const d = new Date(this.viewYear(), this.viewMonth() + delta, 1);
    this.viewYear.set(d.getFullYear());
    this.viewMonth.set(d.getMonth());
  }

  onMonthChange(ev: Event): void {
    const val = Number((ev.target as HTMLSelectElement).value);
    if (!Number.isNaN(val)) this.viewMonth.set(val);
  }

  onYearChange(ev: Event): void {
    const val = Number((ev.target as HTMLSelectElement).value);
    if (!Number.isNaN(val)) this.viewYear.set(val);
  }

  pickDay(iso: string): void {
    this.valueChange.emit(iso);
    this.open.set(false);
  }

  selectToday(): void {
    const iso = toIso(new Date());
    this.valueChange.emit(iso);
    this.open.set(false);
  }

  clear(ev: Event): void {
    ev.stopPropagation();
    this.valueChange.emit('');
    this.open.set(false);
  }

  @HostListener('document:mousedown', ['$event'])
  onDocClick(ev: MouseEvent): void {
    if (!this.open()) return;
    const target = ev.target as Node;
    const inTrigger = this.hostRef.nativeElement.contains(target);
    const inPortal = !!this.calPortal()?.nativeElement.contains(target);
    if (!inTrigger && !inPortal) {
      this.open.set(false);
    }
  }

  @HostListener('keydown.escape')
  onEsc(): void {
    this.open.set(false);
  }

  @HostListener('window:resize')
  onWinResize(): void {
    if (this.open()) this.updatePosition();
  }

  @HostListener('window:scroll')
  onWinScroll(): void {
    if (this.open()) this.updatePosition();
  }
}
