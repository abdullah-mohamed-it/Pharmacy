import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { formatMoney } from '../../shared/utils/format';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { btnPrimaryCls, cardCls, inputCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-item-barcodes',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, PageHeaderComponent],
  template: `
    <div class="space-y-5">
      <app-page-header [title]="app.t('أكواد الأصناف وطباعة الباركود', 'Item Barcodes & Labels')">
        <div actions>
          <button type="button" (click)="print()" [class]="btnPrimaryCls">
            <lucide-icon name="Printer" [size]="16" />
            <span>{{ app.t('طباعة ملصقات الباركود', 'Print Labels') }}</span>
          </button>
        </div>
      </app-page-header>

      <div [class]="cardCls + ' p-4 no-print'">
        <input type="search" [ngModel]="search()" (ngModelChange)="search.set($event)" [placeholder]="app.t('بحث باسم الصنف أو الكود...', 'Search product or barcode...')" [class]="inputCls" />
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        @for (p of filtered(); track p.id) {
          <div [class]="cardCls + ' p-4 text-center space-y-2'">
            <div class="text-[11px] font-semibold text-[#737686] truncate">{{ app.state().storeSettings.storeNameAr }}</div>
            <div class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">{{ p.nameAr }}</div>
            <div class="flex items-end justify-center gap-[1.5px] h-10 px-2" aria-hidden="true">
              @for (ch of chars(p.barcode); track $index) {
                <span
                  class="bg-[#191B23] dark:bg-[#E1E2ED] inline-block"
                  [class]="(+ch % 2 === 0 ? 'w-[2px] ' : 'w-[3px] ') + ($index % 5 === 0 ? 'h-10' : 'h-8')"
                ></span>
              }
              <span class="w-[2px] h-10 bg-[#191B23] dark:bg-[#E1E2ED]"></span>
              <span class="w-[3px] h-8 bg-[#191B23] dark:bg-[#E1E2ED]"></span>
              <span class="w-[2px] h-10 bg-[#191B23] dark:bg-[#E1E2ED]"></span>
            </div>
            <div class="font-data text-xs tracking-widest text-[#424654] dark:text-[#C3C6D7]">{{ p.barcode }}</div>
            <div class="flex items-center justify-between pt-2 border-t border-[#EDEDF8] dark:border-[#272C3B] text-xs">
              <span class="font-data font-bold text-[#0057D9] dark:text-[#84CFFF]">{{ fmtMoney(p.sellPrice) }}</span>
              <button
                type="button"
                (click)="copy(p.barcode)"
                class="inline-flex items-center gap-1 text-[#737686] hover:text-[#191B23] dark:hover:text-white cursor-pointer no-print"
              >
                <lucide-icon name="Copy" [size]="14" />
                <span>{{ app.t('نسخ', 'Copy') }}</span>
              </button>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class ItemBarcodesComponent {
  readonly app = inject(AppStateService);
  readonly search = signal('');
  readonly cardCls = cardCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly inputCls = inputCls;

  readonly filtered = computed(() => {
    const q = this.search().trim();
    return this.app.state().products.filter((p) => !q || p.nameAr.includes(q) || p.barcode.includes(q));
  });

  chars(code: string): string[] {
    return code.split('');
  }

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  copy(code: string): void {
    navigator.clipboard?.writeText(code);
    this.app.notify(this.app.t('تم نسخ الباركود', 'Barcode copied'), 'info');
  }

  print(): void {
    window.print();
  }
}
