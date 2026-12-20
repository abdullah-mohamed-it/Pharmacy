import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { formatMoney } from '../../shared/utils/format';
import { ExportButtonComponent } from '../../shared/components/export-button.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { btnPrimaryCls, btnSecondaryCls, cardCls, inputCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-purchases',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, ExportButtonComponent, ModalComponent, PageHeaderComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('إدارة المشتريات وفواتير التوريد', 'Purchase Invoices')"
        [subtitle]="app.t('اعتماد فاتورة الشراء يحدّث المخزون وحساب المورد والخزينة تلقائياً', 'Approving purchases updates stock, supplier balance & treasury')"
      >
        <div actions class="flex items-center gap-2 flex-wrap">
          <app-export-button
            filename="purchases"
            [headers]="['رقم الفاتورة', 'المورد', 'التاريخ', 'الإجمالي', 'المدفوع', 'الحالة']"
            [rows]="exportRows()"
          />
          <button type="button" (click)="modalOpen.set(true)" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة فاتورة شراء', 'New Purchase') }}</span>
          </button>
        </div>
      </app-page-header>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('رقم الفاتورة', 'Invoice #') }}</th>
                <th [class]="tableThCls">{{ app.t('المورد', 'Supplier') }}</th>
                <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                <th [class]="tableThCls">{{ app.t('الأصناف', 'Items') }}</th>
                <th [class]="tableThCls">{{ app.t('إجمالي التكلفة', 'Total Cost') }}</th>
                <th [class]="tableThCls">{{ app.t('المدفوع', 'Paid') }}</th>
                <th [class]="tableThCls">{{ app.t('حالة السداد', 'Status') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (pur of app.state().purchases; track pur.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">{{ pur.number }}</td>
                  <td [class]="tableTdCls + ' font-semibold'">{{ pur.supplierName }}</td>
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ pur.date }}</td>
                  <td [class]="tableTdCls + ' font-data'">{{ pur.items.length }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold'">{{ fmtMoney(pur.totalCost) }}</td>
                  <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(pur.paidAmount) }}</td>
                  <td [class]="tableTdCls">
                    <app-status-label
                      [tone]="pur.status === 'paid' ? 'success' : pur.status === 'partial' ? 'warning' : 'danger'"
                      [label]="pur.status === 'paid' ? app.t('مسددة بالكامل', 'Paid') : pur.status === 'partial' ? app.t('سداد جزئي', 'Partial') : app.t('آجل', 'Credit')"
                    />
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-modal [open]="modalOpen()" (closed)="modalOpen.set(false)" [title]="app.t('تسجيل فاتورة شراء جديدة', 'New Purchase Invoice')" size="md">
        <form id="pur-form" (ngSubmit)="submitPurchase()" class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div class="sm:col-span-2">
            <label class="block text-xs font-semibold mb-1">{{ app.t('المورد', 'Supplier') }}</label>
            <select name="sup" [(ngModel)]="supplierId" [class]="inputCls">
              @for (s of app.state().suppliers; track s.id) {
                <option [value]="s.id">{{ s.name }}</option>
              }
            </select>
          </div>
          <div class="sm:col-span-2">
            <label class="block text-xs font-semibold mb-1">{{ app.t('الصنف', 'Product') }}</label>
            <select name="prod" [(ngModel)]="productId" (ngModelChange)="onProductChange($event)" [class]="inputCls">
              @for (p of app.state().products; track p.id) {
                <option [value]="p.id">{{ p.nameAr }} ({{ p.stock }})</option>
              }
            </select>
          </div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('الكمية الموردة', 'Quantity') }}</label><input type="number" min="1" required name="qty" [(ngModel)]="qty" [class]="inputCls + ' font-data'" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('سعر التكلفة للوحدة', 'Unit Cost') }}</label><input type="number" min="0.1" step="0.1" required name="cost" [(ngModel)]="unitCost" [class]="inputCls + ' font-data'" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('رقم التشغيلة', 'Batch #') }}</label><input type="text" required name="batch" [(ngModel)]="batchNumber" [class]="inputCls + ' font-data'" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('تاريخ الانتهاء', 'Expiry Date') }}</label><input type="date" required name="exp" [(ngModel)]="expiryDate" [class]="inputCls + ' font-data'" /></div>
          <div class="sm:col-span-2">
            <label class="block text-xs font-semibold mb-1">{{ app.t('المبلغ المدفوع الآن (اتركه فارغاً للسداد الكامل)', 'Amount Paid Now (blank = full payment)') }}</label>
            <input type="number" min="0" step="1" name="paid" [(ngModel)]="paidAmount" [class]="inputCls + ' font-data'" />
          </div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="modalOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="pur-form" [class]="btnPrimaryCls">{{ app.t('اعتماد الفاتورة', 'Save Purchase') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class PurchasesComponent {
  readonly app = inject(AppStateService);
  readonly modalOpen = signal(false);
  supplierId = this.app.state().suppliers[0]?.id || 'sup-1';
  productId = this.app.state().products[0]?.id || 'p-1';
  qty = '20';
  unitCost = String(this.app.state().products[0]?.buyPrice || 30);
  batchNumber = 'B-NEW-26';
  expiryDate = '2028-06-30';
  paidAmount = '';

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly inputCls = inputCls;

  readonly exportRows = computed(() =>
    this.app.state().purchases.map((p) => [p.number, p.supplierName, p.date, p.totalCost, p.paidAmount, p.status])
  );

  onProductChange(id: string): void {
    const p = this.app.state().products.find((x) => x.id === id);
    if (p) this.unitCost = String(p.buyPrice);
  }

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  submitPurchase(): void {
    const p = this.app.state().products.find((x) => x.id === this.productId);
    const q = Math.max(1, parseInt(this.qty, 10) || 1);
    const c = Math.max(0.5, parseFloat(this.unitCost) || p?.buyPrice || 10);
    if (!p) return;
    const total = q * c;
    const paid = this.paidAmount === '' ? total : parseFloat(this.paidAmount) || 0;
    this.app.createPurchase({
      supplierId: this.supplierId,
      items: [{ productId: p.id, nameAr: p.nameAr, qty: q, unitCost: c, batchNumber: this.batchNumber, expiryDate: this.expiryDate }],
      paidAmount: paid,
    });
    this.modalOpen.set(false);
    this.paidAmount = '';
  }
}
