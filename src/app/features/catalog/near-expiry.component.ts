import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { daysUntil, formatMoney } from '../../shared/utils/format';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PrintButtonComponent } from '../../shared/components/print-button.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { btnDangerCls, cardCls, inputCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-near-expiry',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, PageHeaderComponent, PrintButtonComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('الأصناف قريبة انتهاء الصلاحية', 'Near Expiry Tracker')"
        [subtitle]="app.t('متابعة الدُفعات التي تنتهي قريباً لاتخاذ قرار أولوية البيع أو الإرجاع أو الإتلاف', 'Manage expiring batches for clearance, return, or write-off')"
      >
        <div actions class="flex items-center gap-2">
          <select [ngModel]="threshold()" (ngModelChange)="threshold.set(+$event)" [class]="inputCls + ' w-44'">
            <option [value]="30">{{ app.t('خلال 30 يوم', 'Within 30 days') }}</option>
            <option [value]="60">{{ app.t('خلال 60 يوم', 'Within 60 days') }}</option>
            <option [value]="180">{{ app.t('خلال 6 أشهر', 'Within 6 months') }}</option>
            <option [value]="365">{{ app.t('خلال سنة', 'Within 1 year') }}</option>
          </select>
          <app-print-button />
        </div>
      </app-page-header>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                <th [class]="tableThCls">{{ app.t('رقم التشغيلة', 'Batch #') }}</th>
                <th [class]="tableThCls">{{ app.t('تاريخ الانتهاء', 'Expiry') }}</th>
                <th [class]="tableThCls">{{ app.t('الأيام المتبقية', 'Days Left') }}</th>
                <th [class]="tableThCls">{{ app.t('الكمية والقيمة', 'Qty & Value') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراء', 'Action') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (p of items(); track p.id) {
                <tr [class.bg-[#BA1A1A]/10]="highlightId() === p.id" [class.dark:bg-[#BA1A1A]/20]="highlightId() === p.id">
                  <td [class]="tableTdCls + ' font-semibold'">{{ p.nameAr }}</td>
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ p.batchNumber }}</td>
                  <td [class]="tableTdCls + ' font-data'">{{ p.expiryDate }}</td>
                  <td [class]="tableTdCls">
                    <app-status-label [tone]="p.daysLeft <= 14 ? 'danger' : 'warning'" [label]="p.daysLeft + ' ' + app.t('يوم', 'days')" />
                  </td>
                  <td [class]="tableTdCls + ' font-data'">{{ p.stock }} · {{ fmtMoney(p.stock * p.buyPrice) }}</td>
                  <td [class]="tableTdCls">
                    @if (p.stock > 0) {
                      <button
                        type="button"
                        (click)="writeOff(p.id, p.stock)"
                        [class]="btnDangerCls + ' px-3 py-1.5 text-xs'"
                      >
                        <lucide-icon name="AlertTriangle" [size]="14" />
                        <span>{{ app.t('تحويل للتالف', 'Write Off') }}</span>
                      </button>
                    }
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
export class NearExpiryComponent {
  readonly app = inject(AppStateService);
  readonly threshold = signal(this.app.state().storeSettings.nearExpiryDaysThreshold);
  readonly highlightId = signal<string | null>(null);

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnDangerCls = btnDangerCls;
  readonly inputCls = inputCls;

  constructor() {
    effect(() => {
      const intent = this.app.navIntent();
      if (!intent) return;
      if (intent.highlightProductId) this.highlightId.set(intent.highlightProductId);
      this.app.clearNavIntent();
    });
  }

  readonly items = computed(() =>
    this.app
      .state()
      .products.map((p) => ({ ...p, daysLeft: daysUntil(p.expiryDate) }))
      .filter((p) => p.daysLeft <= this.threshold())
      .sort((a, b) => a.daysLeft - b.daysLeft)
  );

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  writeOff(id: string, qty: number): void {
    this.app.createStockVoucher('damaged', id, qty, this.app.t('تحويل تالف لقرب انتهاء الصلاحية', 'Expired batch write-off'));
  }
}
