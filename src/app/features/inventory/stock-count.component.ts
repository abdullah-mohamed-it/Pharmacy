import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { formatMoney } from '../../shared/utils/format';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { btnPrimaryCls, cardCls, inputCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-stock-count',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, PageHeaderComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('محضر جرد مخزني جديد', 'Physical Stock Count')"
        [subtitle]="app.t('عدّل الكميات الفعلية واضغط اعتماد لتسوية الأرصدة تلقائياً', 'Adjust actual counts and apply variance adjustments')"
      >
        <div actions>
          <button type="button" (click)="apply()" [class]="btnPrimaryCls">
            <lucide-icon name="ClipboardCheck" [size]="16" />
            <span>{{ app.t('اعتماد الجرد وتسوية الأرصدة', 'Apply Stock Count') }}</span>
          </button>
        </div>
      </app-page-header>

      <div [class]="cardCls + ' p-4 grid grid-cols-1 md:grid-cols-4 gap-3'">
        <div class="md:col-span-2">
          <label class="block text-xs font-semibold mb-1">{{ app.t('نطاق الجرد', 'Count Scope') }}</label>
          <input [(ngModel)]="scope" [class]="inputCls" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">{{ app.t('صافي فارق الوحدات', 'Variance Units') }}</label>
          <div
            class="px-3 py-2 rounded-lg border border-[#DFE2F3] dark:border-[#323747] font-data font-bold text-sm"
            [class.text-[#BA1A1A]]="summary().diffUnits < 0"
            [class.text-[#0F7A43]]="summary().diffUnits > 0"
          >
            {{ summary().diffUnits > 0 ? '+' + summary().diffUnits : summary().diffUnits }}
          </div>
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">{{ app.t('قيمة الفارق بالتكلفة', 'Variance Value') }}</label>
          <div
            class="px-3 py-2 rounded-lg border border-[#DFE2F3] dark:border-[#323747] font-data font-bold text-sm"
            [class.text-[#BA1A1A]]="summary().diffValue < 0"
            [class.text-[#0F7A43]]="summary().diffValue > 0"
          >
            {{ fmtMoney(summary().diffValue) }}
          </div>
        </div>
        <div class="md:col-span-4">
          <input [(ngModel)]="notes" [placeholder]="app.t('ملاحظات لجنة الجرد (اختياري)...', 'Count notes (optional)...')" [class]="inputCls" />
        </div>
      </div>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                <th [class]="tableThCls">{{ app.t('الرصيد الدفتري', 'System Qty') }}</th>
                <th [class]="tableThCls">{{ app.t('الجرد الفعلي', 'Actual Qty') }}</th>
                <th [class]="tableThCls">{{ app.t('الفارق', 'Variance') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (p of app.state().products; track p.id) {
                <tr>
                  <td [class]="tableTdCls">
                    <div class="font-semibold">{{ p.nameAr }}</div>
                    <div class="text-xs font-data text-[#737686]">{{ p.barcode }} · {{ p.batchNumber }}</div>
                  </td>
                  <td [class]="tableTdCls + ' font-data font-bold'">{{ p.stock }}</td>
                  <td [class]="tableTdCls">
                    <input
                      type="number"
                      min="0"
                      [ngModel]="getCount(p.id, p.stock)"
                      (ngModelChange)="setCount(p.id, $event)"
                      [class]="inputCls + ' font-data w-24 py-1'"
                    />
                  </td>
                  <td
                    [class]="tableTdCls + ' font-data font-bold'"
                    [class.text-[#BA1A1A]]="diffFor(p.id, p.stock) < 0"
                    [class.text-[#0F7A43]]="diffFor(p.id, p.stock) > 0"
                  >
                    {{ diffFor(p.id, p.stock) > 0 ? '+' + diffFor(p.id, p.stock) : diffFor(p.id, p.stock) }}
                  </td>
                  <td [class]="tableTdCls">
                    <app-status-label
                      [tone]="diffFor(p.id, p.stock) === 0 ? 'success' : diffFor(p.id, p.stock) < 0 ? 'danger' : 'info'"
                      [label]="diffFor(p.id, p.stock) === 0 ? app.t('مطابق', 'Matched') : diffFor(p.id, p.stock) < 0 ? app.t('عجز', 'Shortage') : app.t('زيادة', 'Surplus')"
                    />
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class StockCountComponent {
  readonly app = inject(AppStateService);
  scope = this.app.t('جرد شامل للفرع الرئيسي', 'Full branch count');
  notes = '';
  readonly counts = signal<Record<string, number>>(
    Object.fromEntries(this.app.state().products.map((p) => [p.id, p.stock]))
  );

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly inputCls = inputCls;

  readonly summary = computed(() => {
    let diffUnits = 0;
    let diffValue = 0;
    const c = this.counts();
    for (const p of this.app.state().products) {
      const actual = c[p.id] ?? p.stock;
      const diff = actual - p.stock;
      diffUnits += diff;
      diffValue += diff * p.buyPrice;
    }
    return { diffUnits, diffValue };
  });

  getCount(id: string, fallback: number): number {
    return this.counts()[id] ?? fallback;
  }

  setCount(id: string, value: number | string): void {
    const num = Math.max(0, parseInt(String(value), 10) || 0);
    this.counts.update((prev) => ({ ...prev, [id]: num }));
  }

  diffFor(id: string, stock: number): number {
    return this.getCount(id, stock) - stock;
  }

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  apply(): void {
    this.app.applyStockCount(this.scope, this.counts(), this.notes || this.app.t('تسوية جرد فعلي', 'Physical count adjustment'));
  }
}
