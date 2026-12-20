import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AppStateService } from '../../core/services/app-state.service';
import { formatMoney } from '../../shared/utils/format';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { btnPrimaryCls, cardCls, inputCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-stock-voucher',
  standalone: true,
  imports: [FormsModule, PageHeaderComponent],
  template: `
    <div class="space-y-5">
      <app-page-header [title]="meta().title" [subtitle]="meta().sub" />

      <div [class]="cardCls + ' p-5'">
        <form (ngSubmit)="submit()" class="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div class="md:col-span-4">
            <label class="block text-xs font-semibold mb-1">{{ app.t('الصنف', 'Product') }}</label>
            <select name="prod" [(ngModel)]="productId" [class]="inputCls">
              @for (p of app.state().products; track p.id) {
                <option [value]="p.id">{{ p.nameAr }} ({{ app.t('المتاح:', 'Stock:') }} {{ p.stock }})</option>
              }
            </select>
          </div>
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold mb-1">{{ app.t('الكمية', 'Quantity') }}</label>
            <input type="number" min="1" required name="qty" [(ngModel)]="qty" [class]="inputCls + ' font-data'" />
          </div>
          <div class="md:col-span-4">
            <label class="block text-xs font-semibold mb-1">{{ app.t('السبب / البيان', 'Reason / Notes') }}</label>
            <input
              type="text"
              required
              name="reason"
              [(ngModel)]="reason"
              [placeholder]="kind() === 'damaged' ? app.t('مثال: كسر أثناء الاستلام', 'e.g. Broken during delivery') : app.t('بيان حركة المخزون...', 'Voucher reason...')"
              [class]="inputCls"
            />
          </div>
          <div class="md:col-span-2">
            <button type="submit" [class]="btnPrimaryCls + ' w-full'">{{ meta().btn }}</button>
          </div>
        </form>
      </div>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('رقم السند', 'Voucher #') }}</th>
                <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                <th [class]="tableThCls">{{ app.t('الكمية', 'Qty') }}</th>
                <th [class]="tableThCls">{{ app.t('القيمة', 'Cost Value') }}</th>
                <th [class]="tableThCls">{{ app.t('السبب', 'Reason') }}</th>
                <th [class]="tableThCls">{{ app.t('بواسطة', 'By') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (v of rows(); track v.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">{{ v.number }}</td>
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ v.date }}</td>
                  <td [class]="tableTdCls + ' font-semibold'">{{ v.productName }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold'">{{ v.qty }}</td>
                  <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(v.value) }}</td>
                  <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ v.reason }}</td>
                  <td [class]="tableTdCls + ' text-xs'">{{ v.createdBy }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class StockVoucherComponent implements OnInit {
  readonly app = inject(AppStateService);
  private readonly route = inject(ActivatedRoute);
  readonly kind = signal<'in' | 'out' | 'damaged'>('in');
  productId = this.app.state().products[0]?.id || 'p-1';
  qty = '5';
  reason = '';

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly inputCls = inputCls;

  ngOnInit(): void {
    this.route.data.subscribe((d) => {
      const k = d['kind'];
      this.kind.set(k === 'out' || k === 'damaged' ? k : 'in');
    });
  }

  readonly meta = computed(() => {
    const k = this.kind();
    if (k === 'out') {
      return {
        title: this.app.t('إذن صرف مخزني جديد', 'New Stock-Out Voucher'),
        sub: this.app.t('صرف كميات من المخزون (تحويل فرع / استهلاك داخلي)', 'Deduct units from inventory stock'),
        btn: this.app.t('اعتماد إذن الصرف', 'Save Stock-Out'),
      };
    }
    if (k === 'damaged') {
      return {
        title: this.app.t('سجل المخزون التالف والمنتهي', 'Damaged & Expired Stock'),
        sub: this.app.t('إثبات محاضر التلف والكسر والانتهاء وخصمها من الرصيد الفعلي', 'Log damaged/broken/expired write-offs'),
        btn: this.app.t('تسجيل محضر تلف', 'Log Damaged Stock'),
      };
    }
    return {
      title: this.app.t('إذن إضافة مخزني جديد', 'New Stock-In Voucher'),
      sub: this.app.t('إضافة كميات للمخزون (توريد إضافي / تسوية موجبة / هدايا مورد)', 'Add units to inventory stock'),
      btn: this.app.t('اعتماد إذن الإضافة', 'Save Stock-In'),
    };
  });

  readonly rows = computed(() => this.app.state().stockVouchers.filter((v) => v.kind === this.kind()));

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  submit(): void {
    const ok = this.app.createStockVoucher(this.kind(), this.productId, Math.max(1, parseInt(this.qty, 10) || 1), this.reason || this.meta().title);
    if (ok) {
      this.qty = '1';
      this.reason = '';
    }
  }
}
