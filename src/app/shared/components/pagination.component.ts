import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';

@Component({
  selector: 'app-pagination',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideAngularModule],
  template: `
    @if (totalItems() > 0) {
      <div class="px-4 py-3 border-t border-[#E2E8F0] dark:border-[#242C3F] bg-[#FAFBFD] dark:bg-[#131824] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <!-- Info + Rows Per Page -->
        <div class="flex flex-wrap items-center gap-3 text-[#475569] dark:text-[#94A3B8] font-semibold">
          <span>
            {{ app.t('عرض', 'Showing') }}
            <strong class="font-data text-[#0F172A] dark:text-white">{{ rangeStart() }} - {{ rangeEnd() }}</strong>
            {{ app.t('من أصل', 'of') }}
            <strong class="font-data text-[#0F172A] dark:text-white">{{ totalItems() }}</strong>
            {{ app.t('سجل', 'records') }}
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span>{{ app.t('الصفوف:', 'Rows:') }}</span>
            <select
              [value]="pageSize()"
              (change)="onPageSizeChange($event)"
              class="!py-1 !ps-2.5 !pe-7 !text-xs !font-bold !font-data !rounded-lg !w-auto min-w-[64px]"
            >
              @for (opt of pageSizeOptions(); track opt) {
                <option [value]="opt">{{ opt }}</option>
              }
            </select>
          </span>
        </div>

        <!-- Page Navigation Controls -->
        <div class="flex items-center gap-1" [attr.dir]="app.lang() === 'ar' ? 'rtl' : 'ltr'">
          <button
            type="button"
            [disabled]="page() <= 1"
            (click)="go(1)"
            class="w-8 h-8 rounded-lg border border-[#CBD5E1] dark:border-[#323A4E] bg-white dark:bg-[#181E2C] text-[#475569] dark:text-[#CBD5E1] hover:border-[#0047B3] hover:text-[#0047B3] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
            [title]="app.t('الصفحة الأولى', 'First page')"
          >
            <lucide-icon [name]="app.lang() === 'ar' ? 'ChevronRight' : 'ChevronLeft'" [size]="13" class="flex items-center" />
            <span class="w-[1.5px] h-3 bg-current -ms-1"></span>
          </button>

          <button
            type="button"
            [disabled]="page() <= 1"
            (click)="go(page() - 1)"
            class="w-8 h-8 rounded-lg border border-[#CBD5E1] dark:border-[#323A4E] bg-white dark:bg-[#181E2C] text-[#475569] dark:text-[#CBD5E1] hover:border-[#0047B3] hover:text-[#0047B3] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
            [title]="app.t('السابق', 'Previous')"
          >
            <lucide-icon [name]="app.lang() === 'ar' ? 'ChevronRight' : 'ChevronLeft'" [size]="15" class="flex items-center" />
          </button>

          @for (p of visiblePages(); track p) {
            <button
              type="button"
              (click)="go(p)"
              class="min-w-[32px] h-8 px-2 rounded-lg text-xs font-extrabold font-data border transition-all cursor-pointer"
              [class]="
                p === page()
                  ? 'bg-[#061A4D] dark:bg-[#0057D9] border-[#061A4D] dark:border-[#0057D9] text-white shadow-sm'
                  : 'bg-white dark:bg-[#181E2C] border-[#CBD5E1] dark:border-[#323A4E] text-[#334155] dark:text-[#CBD5E1] hover:border-[#0047B3] hover:text-[#0047B3]'
              "
            >
              {{ p }}
            </button>
          }

          <button
            type="button"
            [disabled]="page() >= totalPages()"
            (click)="go(page() + 1)"
            class="w-8 h-8 rounded-lg border border-[#CBD5E1] dark:border-[#323A4E] bg-white dark:bg-[#181E2C] text-[#475569] dark:text-[#CBD5E1] hover:border-[#0047B3] hover:text-[#0047B3] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
            [title]="app.t('التالي', 'Next')"
          >
            <lucide-icon [name]="app.lang() === 'ar' ? 'ChevronLeft' : 'ChevronRight'" [size]="15" class="flex items-center" />
          </button>

          <button
            type="button"
            [disabled]="page() >= totalPages()"
            (click)="go(totalPages())"
            class="w-8 h-8 rounded-lg border border-[#CBD5E1] dark:border-[#323A4E] bg-white dark:bg-[#181E2C] text-[#475569] dark:text-[#CBD5E1] hover:border-[#0047B3] hover:text-[#0047B3] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
            [title]="app.t('الصفحة الأخيرة', 'Last page')"
          >
            <span class="w-[1.5px] h-3 bg-current -me-1"></span>
            <lucide-icon [name]="app.lang() === 'ar' ? 'ChevronLeft' : 'ChevronRight'" [size]="13" class="flex items-center" />
          </button>
        </div>
      </div>
    }
  `,
})
export class PaginationComponent {
  readonly app = inject(AppStateService);
  readonly totalItems = input.required<number>();
  readonly page = input.required<number>();
  readonly pageSize = input<number>(10);
  readonly pageSizeOptions = input<number[]>([10, 20, 50, 100]);

  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalItems() / Math.max(1, this.pageSize()))));

  readonly rangeStart = computed(() => {
    if (this.totalItems() === 0) return 0;
    return (Math.min(this.page(), this.totalPages()) - 1) * this.pageSize() + 1;
  });

  readonly rangeEnd = computed(() => Math.min(this.totalItems(), this.page() * this.pageSize()));

  readonly visiblePages = computed<number[]>(() => {
    const total = this.totalPages();
    const cur = Math.min(Math.max(1, this.page()), total);
    const maxButtons = 5;
    let start = Math.max(1, cur - Math.floor(maxButtons / 2));
    const end = Math.min(total, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    const list: number[] = [];
    for (let i = start; i <= end; i++) list.push(i);
    return list;
  });

  go(p: number): void {
    const target = Math.min(Math.max(1, p), this.totalPages());
    if (target !== this.page()) this.pageChange.emit(target);
  }

  onPageSizeChange(ev: Event): void {
    const val = Number((ev.target as HTMLSelectElement).value) || 10;
    this.pageSizeChange.emit(val);
    this.pageChange.emit(1);
  }
}
