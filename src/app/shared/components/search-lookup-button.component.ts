import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { ModalComponent } from './modal.component';
import { PickerItem } from './entity-picker.component';

@Component({
  selector: 'app-search-lookup-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, ModalComponent],
  template: `
    @if (variant() === 'inline') {
      <button
        type="button"
        (click)="open()"
        class="w-8 h-8 rounded-lg bg-[#0057D9]/10 hover:bg-[#0057D9] text-[#0057D9] hover:text-white dark:bg-[#3B82F6]/15 dark:text-[#60A5FA] dark:hover:bg-[#3B82F6] dark:hover:text-white flex items-center justify-center transition-all shrink-0 cursor-pointer"
        [title]="title() || app.t('فتح نافذة البحث الشامل', 'Open full search popup')"
      >
        <lucide-icon [name]="allowBarcodeScan() ? 'ScanBarcode' : 'Search'" [size]="15" class="flex items-center" />
      </button>
    } @else {
      <button
        type="button"
        (click)="open()"
        class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#0057D9]/30 bg-[#0057D9]/8 hover:bg-[#0057D9] text-[#0057D9] hover:text-white dark:bg-[#3B82F6]/15 dark:border-[#3B82F6]/30 dark:text-[#60A5FA] dark:hover:bg-[#3B82F6] dark:hover:text-white text-xs font-bold transition-colors shrink-0 cursor-pointer"
        [title]="title() || app.t('عرض كل البيانات في نافذة بحث', 'Browse all records in lookup popup')"
      >
        <lucide-icon name="Search" [size]="15" class="flex items-center" />
        <span class="hidden sm:inline">{{ label() || app.t('بحث شامل', 'Browse') }}</span>
      </button>
    }

    <app-modal
      [open]="isOpen()"
      [title]="title() || app.t('دليل البحث الشامل', 'Directory Lookup')"
      [subtitle]="subtitle() || app.t('جميع السجلات المسجلة في هذه الشاشة — ابحث أو امسح الباركود', 'All records for this screen — search or scan barcode')"
      [icon]="allowBarcodeScan() ? 'ScanBarcode' : 'Search'"
      size="xl"
      (closed)="isOpen.set(false)"
    >
      <div class="space-y-3.5" (keydown)="handleKeydown($event)">
        <!-- Elevated Search Header -->
        <div class="p-3 rounded-2xl bg-[#F4F7FC] dark:bg-[#111622] border border-[#E2E8F0] dark:border-[#252C3E] space-y-2.5">
          <div class="relative">
            <span class="absolute inset-y-0 start-3.5 flex items-center pointer-events-none text-[#0057D9] dark:text-[#60A5FA]">
              <lucide-icon [name]="allowBarcodeScan() ? 'ScanBarcode' : 'Search'" [size]="17" class="flex items-center" />
            </span>
            <input
              #lookupInput
              type="text"
              [ngModel]="q()"
              (ngModelChange)="onQueryChange($event)"
              [placeholder]="placeholder() || app.t('اكتب للبحث الفوري أو امسح الباركود واضغط Enter...', 'Type to filter or scan barcode and press Enter...')"
              class="w-full h-11 rounded-xl border border-[#CBD5E1] dark:border-[#323A4E] bg-white dark:bg-[#181E2C] text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] ps-11 pe-10 outline-none focus:border-[#0057D9] focus:ring-3 focus:ring-[#0057D9]/15 transition-all"
            />
            @if (q()) {
              <button
                type="button"
                (click)="clearQuery()"
                class="absolute inset-y-0 end-2.5 flex items-center cursor-pointer"
                [title]="app.t('مسح البحث', 'Clear search')"
              >
                <span class="w-6 h-6 rounded-full bg-[#E2E8F0] dark:bg-[#2A3144] hover:bg-[#CBD5E1] dark:hover:bg-[#3A435B] text-[#475569] dark:text-[#CBD5E1] flex items-center justify-center transition-colors">
                  <lucide-icon name="X" [size]="12" class="flex items-center" />
                </span>
              </button>
            }
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white dark:bg-[#1B2232] border border-[#E2E8F0] dark:border-[#2A3144]">
              <span class="w-1.5 h-1.5 rounded-full bg-[#0057D9] dark:bg-[#60A5FA]"></span>
              {{ app.t('النتائج المطابقة:', 'Showing:') }}
              <strong class="font-data text-[#0057D9] dark:text-[#60A5FA]">{{ filtered().length }}</strong>
              <span class="text-[#94A3B8]">/ {{ items().length }}</span>
            </span>
            @if (allowBarcodeScan()) {
              <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7]">
                <lucide-icon name="QrCode" [size]="12" class="flex items-center" />
                {{ app.t('ماسح الباركود مفعّل', 'Scanner ready') }}
              </span>
            }
          </div>
        </div>

        <!-- Structured Results Table/List -->
        <div class="max-h-[54vh] overflow-y-auto rounded-2xl border border-[#E2E8F0] dark:border-[#262E42] bg-white dark:bg-[#151A25] shadow-inner divide-y divide-[#EEF2F7] dark:divide-[#202739]">
          @for (item of filtered(); track item.id; let idx = $index) {
            <button
              type="button"
              (mouseenter)="activeIndex.set(idx)"
              (click)="pick(item)"
              class="w-full px-4 py-3 flex items-center gap-3 text-start transition-all cursor-pointer group"
              [class]="
                idx === activeIndex()
                  ? 'bg-[#F0F5FF] dark:bg-[#1E2638] border-s-[3px] border-s-[#0057D9]'
                  : 'hover:bg-[#F6F9FF] dark:hover:bg-[#1B2232] border-s-[3px] border-s-transparent'
              "
            >
              <!-- Avatar / Entity Icon -->
              <div
                class="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-extrabold shrink-0"
                [class]="avatarClass(idx)"
              >
                @if (allowBarcodeScan() || item.barcode) {
                  <lucide-icon name="Package" [size]="17" class="flex items-center" />
                } @else {
                  {{ getInitials(item.label) }}
                }
              </div>

              <!-- Label & Sublabel -->
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate group-hover:text-[#0057D9] dark:group-hover:text-[#60A5FA] transition-colors">
                    {{ item.label }}
                  </span>
                </div>
                <div class="mt-0.5 flex items-center gap-2 flex-wrap text-xs text-[#64748B] dark:text-[#94A3B8]">
                  @if (item.barcode) {
                    <span class="inline-flex items-center font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#EEF3FB] dark:bg-[#1F273B] text-[#0057D9] dark:text-[#60A5FA]" dir="ltr">
                      {{ item.barcode }}
                    </span>
                  }
                  @if (item.sublabel && item.sublabel !== '-') {
                    <span class="truncate font-data">{{ item.sublabel }}</span>
                  }
                </div>
              </div>

              <!-- Aligned Badge & Meta Columns -->
              <div class="flex items-center gap-2.5 shrink-0">
                @if (item.badge) {
                  <span [class]="badgeToneCls(item.badge) + ' text-[11px] font-bold px-2.5 py-1 rounded-lg whitespace-nowrap font-data'">
                    {{ item.badge }}
                  </span>
                }
                @if (item.meta) {
                  <span class="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#0F7A43]/8 dark:bg-[#10B981]/15 border border-[#0F7A43]/15 dark:border-[#10B981]/20 text-xs font-mono font-bold text-[#0F7A43] dark:text-[#6EE7B7] whitespace-nowrap">
                    {{ item.meta }}
                  </span>
                }
                <span class="w-7 h-7 rounded-lg bg-[#F1F5F9] dark:bg-[#1E2638] group-hover:bg-[#0057D9] text-[#64748B] group-hover:text-white flex items-center justify-center transition-colors">
                  <lucide-icon [name]="app.lang() === 'ar' ? 'ChevronLeft' : 'ChevronRight'" [size]="14" class="flex items-center" />
                </span>
              </div>
            </button>
          } @empty {
            <div class="py-12 px-4 flex flex-col items-center justify-center text-center gap-2">
              <div class="w-12 h-12 rounded-2xl bg-[#F1F5F9] dark:bg-[#1E2638] text-[#94A3B8] flex items-center justify-center">
                <lucide-icon name="Search" [size]="22" class="flex items-center" />
              </div>
              <p class="text-sm font-bold text-[#334155] dark:text-[#E2E8F0]">{{ app.t('لا توجد سجلات مطابقة', 'No matching records') }}</p>
              @if (q()) {
                <button
                  type="button"
                  (click)="clearQuery()"
                  class="mt-1 px-3 py-1.5 rounded-lg bg-[#0057D9]/10 text-[#0057D9] dark:text-[#60A5FA] text-xs font-bold hover:bg-[#0057D9]/20 transition-colors cursor-pointer"
                >
                  {{ app.t('إظهار كل السجلات', 'Show all records') }}
                </button>
              }
            </div>
          }
        </div>

        <!-- Keyboard Hints Footer -->
        <div class="hidden sm:flex items-center justify-between text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] px-1">
          <div class="flex items-center gap-3">
            <span class="inline-flex items-center gap-1">
              <kbd class="px-1.5 py-0.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E2433] font-mono text-[10px]">↑↓</kbd>
              {{ app.t('للتنقل', 'Navigate') }}
            </span>
            <span class="inline-flex items-center gap-1">
              <kbd class="px-1.5 py-0.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E2433] font-mono text-[10px]">Enter</kbd>
              {{ app.t('للاختيار', 'Select') }}
            </span>
            <span class="inline-flex items-center gap-1">
              <kbd class="px-1.5 py-0.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E2433] font-mono text-[10px]">Esc</kbd>
              {{ app.t('للإغلاق', 'Close') }}
            </span>
          </div>
          <span class="text-[#94A3B8]">{{ app.t('انقر على أي صف للاختيار الفوري', 'Click any row to select') }}</span>
        </div>
      </div>
    </app-modal>
  `,
})
export class SearchLookupButtonComponent {
  readonly app = inject(AppStateService);
  readonly items = input.required<PickerItem[]>();
  readonly title = input<string>('');
  readonly subtitle = input<string>('');
  readonly label = input<string>('');
  readonly placeholder = input<string>('');
  readonly allowBarcodeScan = input<boolean>(false);
  readonly variant = input<'inline' | 'button'>('inline');
  readonly picked = output<PickerItem>();

  private readonly lookupInput = viewChild<ElementRef<HTMLInputElement>>('lookupInput');

  readonly isOpen = signal(false);
  readonly q = signal('');
  readonly activeIndex = signal(0);

  readonly filtered = computed(() => {
    const query = this.q().trim().toLowerCase();
    if (!query) return this.items();
    return this.items().filter((i) => {
      if (i.label.toLowerCase().includes(query)) return true;
      if (i.sublabel?.toLowerCase().includes(query)) return true;
      if (i.barcode?.toLowerCase().includes(query)) return true;
      if (i.meta?.toLowerCase().includes(query)) return true;
      if (i.badge?.toLowerCase().includes(query)) return true;
      if (i.extraCodes?.some((c) => c.toLowerCase().includes(query))) return true;
      return false;
    });
  });

  avatarClass(idx: number): string {
    const tones = [
      'bg-[#E0ECFF] text-[#0057D9] dark:bg-[#1E3A5F] dark:text-[#93C5FD]',
      'bg-[#DCFCE7] text-[#15803D] dark:bg-[#14532D]/60 dark:text-[#86EFAC]',
      'bg-[#FEF3C7] text-[#B45309] dark:bg-[#78350F]/50 dark:text-[#FCD34D]',
      'bg-[#EDE9FE] text-[#6D28D9] dark:bg-[#4C1D95]/50 dark:text-[#C4B5FD]',
      'bg-[#E0F2FE] text-[#0369A1] dark:bg-[#0C4A6E]/50 dark:text-[#7DD3FC]',
    ];
    return tones[idx % tones.length];
  }

  badgeToneCls(badge: string): string {
    const b = badge.toLowerCase();
    if (b.includes('مستحق') || b.includes('due') || b.includes('منتهي') || b.includes('expired') || b.includes('نفد') || b.includes('out')) {
      return 'bg-[#FEE2E2] text-[#B91C1C] dark:bg-[#7F1D1D]/50 dark:text-[#FCA5A5]';
    }
    if (b.includes('منخفض') || b.includes('low') || b.includes('قريب') || b.includes('جزئي')) {
      return 'bg-[#FEF3C7] text-[#B45309] dark:bg-[#78350F]/50 dark:text-[#FCD34D]';
    }
    return 'bg-[#E0ECFF] text-[#0057D9] dark:bg-[#1E3A5F] dark:text-[#93C5FD]';
  }

  getInitials(label: string): string {
    const clean = label.replace(/^(د\.|أ\.|م\.|الحاج|الدكتور|الأستاذ)\s*/g, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '؟';
    if (parts.length === 1) return parts[0].slice(0, 2);
    return `${parts[0][0]}${parts[1][0]}`;
  }

  open(): void {
    this.q.set('');
    this.activeIndex.set(0);
    this.isOpen.set(true);
    setTimeout(() => this.lookupInput()?.nativeElement.focus(), 40);
  }

  onQueryChange(val: string): void {
    this.q.set(val);
    this.activeIndex.set(0);
  }

  clearQuery(): void {
    this.q.set('');
    this.activeIndex.set(0);
    this.lookupInput()?.nativeElement.focus();
  }

  pick(item: PickerItem): void {
    this.picked.emit(item);
    this.isOpen.set(false);
  }

  handleKeydown(e: KeyboardEvent): void {
    const list = this.filtered();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (list.length > 0) this.activeIndex.set((this.activeIndex() + 1) % list.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.length > 0) this.activeIndex.set((this.activeIndex() - 1 + list.length) % list.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      this.handleEnter();
    }
  }

  handleEnter(): void {
    const query = this.q().trim().toLowerCase();
    if (query) {
      const exact = this.items().find(
        (i) =>
          i.barcode?.toLowerCase() === query ||
          i.extraCodes?.some((c) => c.toLowerCase() === query)
      );
      if (exact) {
        this.pick(exact);
        return;
      }
    }
    const list = this.filtered();
    if (list.length === 1) {
      this.pick(list[0]);
    } else if (list.length > 0 && list[this.activeIndex()]) {
      this.pick(list[this.activeIndex()]);
    }
  }
}
