import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { formatMoney } from '../../shared/utils/format';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { btnPrimaryCls, btnSecondaryCls, cardCls, inputCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-returns',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, EmptyStateComponent, ModalComponent, PageHeaderComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="kind() === 'sale' ? app.t('مرتجعات المبيعات', 'Sales Returns') : app.t('مرتجعات المشتريات', 'Purchase Returns')"
        [subtitle]="kind() === 'sale' ? app.t('يعيد الكمية للمخزون ويخصم القيمة من الخزينة', 'Restores stock and refunds from treasury') : app.t('يخصم الكمية من المخزون ويسترد القيمة للخزينة', 'Deducts stock and credits treasury')"
      >
        <div actions>
          <button type="button" (click)="open.set(true)" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('تسجيل مرتجع جديد', 'New Return') }}</span>
          </button>
        </div>
      </app-page-header>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('رقم السند', 'Return #') }}</th>
                <th [class]="tableThCls">{{ app.t('الفاتورة المرجعية', 'Ref Invoice') }}</th>
                <th [class]="tableThCls">{{ kind() === 'sale' ? app.t('العميل', 'Customer') : app.t('المورد', 'Supplier') }}</th>
                <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                <th [class]="tableThCls">{{ app.t('الكمية', 'Qty') }}</th>
                <th [class]="tableThCls">{{ app.t('القيمة', 'Amount') }}</th>
                <th [class]="tableThCls">{{ app.t('السبب', 'Reason') }}</th>
              </tr>
            </thead>
            <tbody>
              @if (rows().length === 0) {
                <tr><td colspan="7"><app-empty-state icon="Search" [title]="app.t('لا توجد مرتجعات مسجلة', 'No returns recorded')" /></td></tr>
              } @else {
                @for (r of rows(); track r.id) {
                  <tr>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">{{ r.number }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ r.refInvoiceNumber }}</td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ r.partyName }}</td>
                    <td [class]="tableTdCls">{{ r.productName }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ r.qty }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ fmtMoney(r.amount) }}</td>
                    <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ r.reason }}</td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-modal [open]="open()" (closed)="open.set(false)" [title]="kind() === 'sale' ? app.t('تسجيل مرتجع مبيعات', 'Record Sales Return') : app.t('تسجيل مرتجع مشتريات', 'Record Purchase Return')">
        <form id="ret-form" (ngSubmit)="submit()" class="space-y-3">
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('رقم الفاتورة المرجعية', 'Reference Invoice #') }}</label><input type="text" required name="ref" [(ngModel)]="refNum" [class]="inputCls + ' font-data'" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ kind() === 'sale' ? app.t('اسم العميل', 'Customer') : app.t('اسم المورد', 'Supplier') }}</label><input type="text" required name="party" [(ngModel)]="party" [class]="inputCls" /></div>
          <div class="grid grid-cols-3 gap-3">
            <div class="col-span-2">
              <label class="block text-xs font-semibold mb-1">{{ app.t('الصنف', 'Product') }}</label>
              <select name="prod" [(ngModel)]="productId" [class]="inputCls">
                @for (p of app.state().products; track p.id) {
                  <option [value]="p.id">{{ p.nameAr }}</option>
                }
              </select>
            </div>
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('الكمية', 'Qty') }}</label><input type="number" min="1" required name="qty" [(ngModel)]="qty" [class]="inputCls + ' font-data'" /></div>
          </div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('سبب الإرجاع', 'Reason') }}</label><input type="text" required name="reason" [(ngModel)]="reason" [class]="inputCls" [placeholder]="app.t('مثال: قرب انتهاء الصلاحية', 'e.g. Near expiry')" /></div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="ret-form" [class]="btnPrimaryCls">{{ app.t('اعتماد المرتجع', 'Save Return') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class ReturnsComponent implements OnInit {
  readonly app = inject(AppStateService);
  private readonly route = inject(ActivatedRoute);
  readonly kind = signal<'sale' | 'purchase'>('sale');
  readonly open = signal(false);

  refNum = '';
  party = '';
  productId = this.app.state().products[0]?.id || 'p-1';
  qty = '1';
  reason = '';

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly inputCls = inputCls;

  readonly rows = computed(() => this.app.state().returns.filter((r) => r.kind === this.kind()));

  ngOnInit(): void {
    this.route.data.subscribe((d) => {
      const k = d['kind'] === 'purchase' ? 'purchase' : 'sale';
      this.kind.set(k);
      const s = this.app.state();
      this.refNum = k === 'sale' ? s.sales[0]?.number || 'INV-2026-8412' : s.purchases[0]?.number || 'PUR-2026-4410';
      this.party = k === 'sale' ? s.customers[1]?.name || '' : s.suppliers[0]?.name || '';
    });
  }

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  submit(): void {
    this.app.recordReturn(this.kind(), this.refNum, this.party || this.app.t('عام', 'General'), this.productId, Math.max(1, parseInt(this.qty, 10) || 1), this.reason || this.app.t('إرجاع اعتيادي', 'Standard return'));
    this.open.set(false);
    this.reason = '';
  }
}
