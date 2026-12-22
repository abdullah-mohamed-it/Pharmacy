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
import { inputCls, inputErrorCls } from '../utils/ui-classes';

export interface PickerItem {
  id: string;
  label: string;
  sublabel?: string;
  barcode?: string;
  extraCodes?: string[];
  badge?: string;
  meta?: string;
}

@Component({
  selector: 'app-entity-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, ModalComponent],
  template: `
    <div class="relative w-full">
      <!-- Trigger Field with Integrated Far-Left Search Icon -->
      <button
        type="button"
        [disabled]="disabled()"
        (click)="openPopup()"
        [class]="triggerClass()"
      >
        <div class="min-w-0 flex-1 text-start flex items-center gap-2">
          @if (selectedItem(); as sel) {
            <span
              class="w-6 h-6 rounded-lg bg-[#0057D9]/10 dark:bg-[#3B82F6]/20 text-[#0057D9] dark:text-[#60A5FA] text-[10px] font-extrabold flex items-center justify-center shrink-0"
            >
              @if (allowBarcodeScan() || sel.barcode) {
                <lucide-icon name="Package" [size]="13" class="flex items-center" />
              } @else {
                {{ getInitials(sel.label) }}
              }
            </span>
            <span class="truncate font-semibold text-[#191B23] dark:text-[#E1E2ED]">{{ sel.label }}</span>
            @if (sel.badge) {
              <span [class]="badgeToneCls(sel.badge) + ' text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0'">
                {{ sel.badge }}
              </span>
            }
          } @else {
            <span class="truncate text-[#737686] dark:text-[#8D90A0]">{{ placeholder() || app.t('اختر أو ابحث...', 'Select or search...') }}</span>
          }
        </div>

        <!-- Trailing Controls Inside the Field (Far Left in RTL) -->
        <div class="flex items-center gap-1 shrink-0 ps-2 border-s border-[#E2E8F0] dark:border-[#2A3144]">
          @if (allowClear() && value()) {
            <span
              role="button"
              tabindex="0"
              (click)="clear($event)"
              (keydown.enter)="clear($event)"
              class="w-6 h-6 rounded-md flex items-center justify-center hover:bg-[#BA1A1A]/10 text-[#737686] hover:text-[#BA1A1A] transition-colors"
              [title]="app.t('مسح الاختيار', 'Clear')"
            >
              <lucide-icon name="X" [size]="13" class="flex items-center" />
            </span>
          }
          <span
            class="w-7 h-7 rounded-lg bg-[#0057D9]/10 hover:bg-[#0057D9] text-[#0057D9] hover:text-white dark:bg-[#3B82F6]/15 dark:text-[#60A5FA] dark:hover:bg-[#3B82F6] dark:hover:text-white flex items-center justify-center transition-colors"
            [title]="app.t('فتح نافذة البحث الكاملة', 'Open full search popup')"
          >
            <lucide-icon name="Search" [size]="14" class="flex items-center" />
          </span>
        </div>
      </button>
    </div>

    <app-modal
      [open]="popupOpen()"
      [title]="popupTitle() || app.t('بحث واختيار', 'Search & Select')"
      [subtitle]="popupSubtitle() || app.t('ابحث بالاسم أو الكود أو امسح الباركود ثم اضغط Enter', 'Search by name, code, or scan barcode and press Enter')"
      [icon]="allowBarcodeScan() ? 'ScanBarcode' : 'Search'"
      size="lg"
      (closed)="popupOpen.set(false)"
    >
      <div class="space-y-3.5" (keydown)="handleKeydown($event)">
        <!-- Elevated Search Header Box -->
        <div class="p-3 rounded-2xl bg-[#F4F7FC] dark:bg-[#111622] border border-[#E2E8F0] dark:border-[#252C3E] space-y-2.5">
          <div class="flex items-center gap-2">
            <div class="relative flex-1">
              <span class="absolute inset-y-0 start-3.5 flex items-center pointer-events-none text-[#0057D9] dark:text-[#60A5FA]">
                <lucide-icon [name]="allowBarcodeScan() ? 'ScanBarcode' : 'Search'" [size]="17" class="flex items-center" />
              </span>
              <input
                #searchBox
                type="text"
                [ngModel]="query()"
                (ngModelChange)="onQueryChange($event)"
                [placeholder]="
                  allowBarcodeScan()
                    ? app.t('ابحث بالاسم أو الكود أو امسح الباركود...', 'Search by name, code, or scan barcode...')
                    : app.t('اكتب الاسم أو رقم الهاتف أو الكود للبحث الفوري...', 'Type name, phone, or code to filter...')
                "
                class="w-full h-11 rounded-xl border border-[#CBD5E1] dark:border-[#323A4E] bg-white dark:bg-[#181E2C] text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] ps-11 pe-10 outline-none focus:border-[#0057D9] focus:ring-3 focus:ring-[#0057D9]/15 transition-all"
              />
              @if (query()) {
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
            @if (allowClear() && value()) {
              <button
                type="button"
                (click)="selectItem('')"
                class="h-11 px-3.5 rounded-xl border border-[#BA1A1A]/30 bg-[#BA1A1A]/5 text-[#BA1A1A] hover:bg-[#BA1A1A]/15 text-xs font-bold transition-colors cursor-pointer shrink-0 flex items-center gap-1.5"
              >
                <lucide-icon name="X" [size]="14" class="flex items-center" />
                <span class="hidden sm:inline">{{ app.t('إلغاء الاختيار', 'Clear') }}</span>
              </button>
            }
          </div>

          <!-- Meta Info Strip -->
          <div class="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            <div class="flex items-center gap-2">
              <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white dark:bg-[#1B2232] border border-[#E2E8F0] dark:border-[#2A3144]">
                <span class="w-1.5 h-1.5 rounded-full bg-[#0057D9] dark:bg-[#60A5FA]"></span>
                {{ app.t('النتائج المطابقة:', 'Matching:') }}
                <strong class="font-data text-[#0057D9] dark:text-[#60A5FA]">{{ filteredItems().length }}</strong>
                <span class="text-[#94A3B8]">/ {{ items().length }}</span>
              </span>
              @if (allowBarcodeScan()) {
                <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7]">
                  <lucide-icon name="QrCode" [size]="12" class="flex items-center" />
                  {{ app.t('جاهز لقارئ الباركود', 'Scanner ready') }}
                </span>
              }
            </div>
            @if (value()) {
              <span class="text-[#0057D9] dark:text-[#60A5FA] font-bold truncate max-w-[240px]">
                {{ app.t('المحدد حالياً:', 'Selected:') }} {{ selectedItem()?.label }}
              </span>
            }
          </div>
        </div>

        <!-- Structured Results List -->
        <div class="max-h-[48vh] overflow-y-auto rounded-2xl border border-[#E2E8F0] dark:border-[#262E42] bg-white dark:bg-[#151A25] shadow-inner divide-y divide-[#EEF2F7] dark:divide-[#202739]">
          @for (item of filteredItems(); track item.id; let idx = $index) {
            <button
              type="button"
              (mouseenter)="activeIndex.set(idx)"
              (click)="selectItem(item.id)"
              class="w-full px-4 py-3 flex items-center gap-3 text-start transition-all cursor-pointer group"
              [class]="rowClass(item.id, idx)"
            >
              <!-- Avatar / Entity Icon -->
              <div
                class="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-extrabold shrink-0 transition-colors"
                [class]="avatarClass(item.id, idx)"
              >
                @if (allowBarcodeScan() || item.barcode) {
                  <lucide-icon name="Package" [size]="17" class="flex items-center" />
                } @else {
                  {{ getInitials(item.label) }}
                }
              </div>

              <!-- Primary Info -->
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate group-hover:text-[#0057D9] dark:group-hover:text-[#60A5FA] transition-colors">
                    {{ item.label }}
                  </span>
                </div>
                <div class="mt-0.5 flex items-center gap-2 flex-wrap text-xs text-[#64748B] dark:text-[#94A3B8]">
                  @if (item.barcode) {
                    <span class="inline-flex items-center gap-1 font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#EEF3FB] dark:bg-[#1F273B] text-[#0057D9] dark:text-[#60A5FA]" dir="ltr">
                      {{ item.barcode }}
                    </span>
                  }
                  @if (item.sublabel && item.sublabel !== '-') {
                    <span class="truncate font-data">{{ item.sublabel }}</span>
                  } @else if (!item.barcode) {
                    <span class="text-[#94A3B8]">{{ app.t('بدون تفاصيل إضافية', 'No extra details') }}</span>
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
                  <span class="hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg bg-[#0F7A43]/8 dark:bg-[#10B981]/15 border border-[#0F7A43]/15 dark:border-[#10B981]/20 text-[11px] font-bold text-[#0F7A43] dark:text-[#6EE7B7] whitespace-nowrap font-data">
                    {{ item.meta }}
                  </span>
                }
                <!-- Selection Radio / Check Circle -->
                <span
                  class="w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all"
                  [class]="
                    item.id === value()
                      ? 'border-[#0057D9] bg-[#0057D9] text-white dark:border-[#3B82F6] dark:bg-[#3B82F6]'
                      : idx === activeIndex()
                        ? 'border-[#0057D9]/60 bg-[#0057D9]/10 text-[#0057D9]'
                        : 'border-[#CBD5E1] dark:border-[#384158] bg-transparent'
                  "
                >
                  @if (item.id === value()) {
                    <lucide-icon name="Check" [size]="13" class="flex items-center" />
                  }
                </span>
              </div>
            </button>
          } @empty {
            <div class="py-12 px-4 flex flex-col items-center justify-center text-center gap-2">
              <div class="w-12 h-12 rounded-2xl bg-[#F1F5F9] dark:bg-[#1E2638] text-[#94A3B8] flex items-center justify-center">
                <lucide-icon name="Search" [size]="22" class="flex items-center" />
              </div>
              <p class="text-sm font-bold text-[#334155] dark:text-[#E2E8F0]">{{ app.t('لا توجد نتائج مطابقة للبحث', 'No matching records found') }}</p>
              <p class="text-xs text-[#64748B] dark:text-[#94A3B8]">{{ app.t('جرّب كلمة بحث مختلفة أو امسح الفلتر', 'Try another keyword or clear your search') }}</p>
              @if (query()) {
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
export class EntityPickerComponent {
  readonly app = inject(AppStateService);
  readonly items = input.required<PickerItem[]>();
  readonly value = input<string>('');
  readonly placeholder = input<string>('');
  readonly popupTitle = input<string>('');
  readonly popupSubtitle = input<string>('');
  readonly allowBarcodeScan = input<boolean>(false);
  readonly allowClear = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly invalid = input<boolean>(false);

  readonly valueChange = output<string>();
  readonly itemSelected = output<PickerItem | null>();

  private readonly searchBox = viewChild<ElementRef<HTMLInputElement>>('searchBox');

  readonly popupOpen = signal(false);
  readonly query = signal('');
  readonly activeIndex = signal(0);
  readonly inputCls = inputCls;

  readonly selectedItem = computed(() =>
    this.items().find((i) => i.id === this.value()) || null
  );

  readonly filteredItems = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return this.items();
    return this.items().filter((i) => {
      if (i.label.toLowerCase().includes(q)) return true;
      if (i.sublabel?.toLowerCase().includes(q)) return true;
      if (i.barcode?.toLowerCase().includes(q)) return true;
      if (i.meta?.toLowerCase().includes(q)) return true;
      if (i.badge?.toLowerCase().includes(q)) return true;
      if (i.extraCodes?.some((c) => c.toLowerCase().includes(q))) return true;
      return false;
    });
  });

  triggerClass(): string {
    return `${inputCls} py-1.5 pe-1.5 ps-2.5 flex items-center justify-between gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:border-[#0057D9]/50 transition-colors ${this.invalid() ? inputErrorCls : ''}`;
  }

  rowClass(id: string, idx: number): string {
    if (id === this.value()) {
      return 'bg-[#0057D9]/8 dark:bg-[#3B82F6]/15 border-s-[3px] border-s-[#0057D9] dark:border-s-[#60A5FA]';
    }
    if (idx === this.activeIndex()) {
      return 'bg-[#F0F5FF] dark:bg-[#1E2638] border-s-[3px] border-s-[#0057D9]/40';
    }
    return 'hover:bg-[#F6F9FF] dark:hover:bg-[#1B2232] border-s-[3px] border-s-transparent';
  }

  avatarClass(id: string, idx: number): string {
    if (id === this.value()) {
      return 'bg-[#0057D9] text-white dark:bg-[#3B82F6] shadow-sm';
    }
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
    if (b.includes('مستحق') || b.includes('due') || b.includes('منتهي') || b.includes('expired') || b.includes('0 ') || b.startsWith('0')) {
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

  openPopup(): void {
    if (this.disabled()) return;
    this.query.set('');
    const currentIdx = this.items().findIndex((i) => i.id === this.value());
    this.activeIndex.set(currentIdx >= 0 ? currentIdx : 0);
    this.popupOpen.set(true);
    setTimeout(() => this.searchBox()?.nativeElement.focus(), 40);
  }

  onQueryChange(val: string): void {
    this.query.set(val);
    this.activeIndex.set(0);
  }

  clearQuery(): void {
    this.query.set('');
    this.activeIndex.set(0);
    this.searchBox()?.nativeElement.focus();
  }

  clear(ev: Event): void {
    ev.stopPropagation();
    this.valueChange.emit('');
    this.itemSelected.emit(null);
  }

  selectItem(id: string): void {
    this.valueChange.emit(id);
    const found = this.items().find((i) => i.id === id) || null;
    this.itemSelected.emit(found);
    this.popupOpen.set(false);
  }

  handleKeydown(e: KeyboardEvent): void {
    const list = this.filteredItems();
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
    const q = this.query().trim().toLowerCase();
    if (q) {
      const exact = this.items().find(
        (i) =>
          i.barcode?.toLowerCase() === q ||
          i.extraCodes?.some((c) => c.toLowerCase() === q)
      );
      if (exact) {
        this.selectItem(exact.id);
        return;
      }
    }
    const list = this.filteredItems();
    if (list.length === 1) {
      this.selectItem(list[0].id);
    } else if (list.length > 0 && list[this.activeIndex()]) {
      this.selectItem(list[this.activeIndex()].id);
    }
  }
}
