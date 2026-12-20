import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { SaleInvoice } from '../../core/models/pharmacy.models';
import { formatMoney } from '../../shared/utils/format';
import { ExportButtonComponent } from '../../shared/components/export-button.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PrintButtonComponent } from '../../shared/components/print-button.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { btnPrimaryCls, btnSecondaryCls, cardCls, inputCls, inputIconCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-sales',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, ExportButtonComponent, ModalComponent, PageHeaderComponent, PrintButtonComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('سجل فواتير المبيعات', 'Sales Invoices')"
        [subtitle]="app.t(filtered().length + ' فاتورة مسجلة', filtered().length + ' invoices recorded')"
      >
        <div actions class="flex items-center gap-2 flex-wrap">
          <app-export-button
            filename="sales-invoices"
            [headers]="['رقم الفاتورة', 'العميل', 'التاريخ', 'الوقت', 'الخصم', 'الإجمالي', 'طريقة الدفع', 'الحالة']"
            [rows]="exportRows()"
          />
          <app-print-button />
          <button type="button" (click)="app.navigate('pos')" [class]="btnPrimaryCls">
            <lucide-icon name="ShoppingCart" [size]="16" />
            <span>{{ app.t('فاتورة جديدة', 'New Sale') }}</span>
          </button>
        </div>
      </app-page-header>

      <div [class]="cardCls + ' p-4 flex flex-col sm:flex-row gap-3'">
        <div class="relative flex-1">
          <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
            <lucide-icon name="Search" [size]="16" />
          </span>
          <input type="search" [ngModel]="search()" (ngModelChange)="search.set($event)" [placeholder]="app.t('بحث برقم الفاتورة أو اسم العميل أو الكاشير...', 'Search invoice, customer, cashier...')" [class]="inputIconCls" />
        </div>
        <select [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event)" [class]="inputCls + ' sm:w-48'">
          <option value="all">{{ app.t('جميع الحالات', 'All Statuses') }}</option>
          <option value="paid">{{ app.t('مدفوعة', 'Paid') }}</option>
          <option value="credit">{{ app.t('آجل', 'Credit') }}</option>
          <option value="returned">{{ app.t('مرتجع', 'Returned') }}</option>
        </select>
      </div>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('رقم الفاتورة', 'Invoice #') }}</th>
                <th [class]="tableThCls">{{ app.t('العميل', 'Customer') }}</th>
                <th [class]="tableThCls">{{ app.t('التاريخ والوقت', 'Date / Time') }}</th>
                <th [class]="tableThCls">{{ app.t('الخصم', 'Discount') }}</th>
                <th [class]="tableThCls">{{ app.t('الإجمالي', 'Total') }}</th>
                <th [class]="tableThCls">{{ app.t('الدفع والحالة', 'Payment & Status') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (inv of filtered(); track inv.id) {
                <tr class="hover:bg-[#F4F6FC]/60 dark:hover:bg-[#1D2230]/50">
                  <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">{{ inv.number }}</td>
                  <td [class]="tableTdCls + ' font-semibold'">{{ inv.customerName }}</td>
                  <td [class]="tableTdCls + ' font-data text-xs text-[#737686]'">{{ inv.date }} · {{ inv.time }}</td>
                  <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(inv.discount) }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold'">{{ fmtMoney(inv.total) }}</td>
                  <td [class]="tableTdCls">
                    <div class="flex flex-col gap-0.5">
                      <span class="text-xs text-[#424654] dark:text-[#C3C6D7]">{{ inv.paymentMethodName }}</span>
                      <app-status-label
                        [tone]="inv.status === 'paid' ? 'success' : inv.status === 'credit' ? 'warning' : 'danger'"
                        [label]="inv.status === 'paid' ? app.t('مدفوعة', 'Paid') : inv.status === 'credit' ? app.t('آجل', 'Credit') : app.t('مرتجع', 'Returned')"
                      />
                    </div>
                  </td>
                  <td [class]="tableTdCls">
                    <button type="button" (click)="selected.set(inv)" [class]="btnSecondaryCls + ' px-3 py-1.5 text-xs'">
                      <lucide-icon name="Eye" [size]="14" />
                      <span>{{ app.t('تفاصيل', 'Details') }}</span>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-modal
        [open]="!!selected()"
        (closed)="selected.set(null)"
        [title]="selected() ? app.t('تفاصيل الفاتورة ', 'Invoice Details ') + selected()!.number : ''"
        [subtitle]="selected() ? selected()!.customerName + ' · ' + selected()!.date + ' ' + selected()!.time : ''"
        size="lg"
      >
        @if (selected(); as inv) {
          <div class="space-y-4">
            <div class="overflow-x-auto border border-[#DFE2F3] dark:border-[#272C3B] rounded-xl">
              <table class="w-full">
                <thead>
                  <tr>
                    <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                    <th [class]="tableThCls">{{ app.t('الكمية', 'Qty') }}</th>
                    <th [class]="tableThCls">{{ app.t('السعر', 'Price') }}</th>
                    <th [class]="tableThCls">{{ app.t('الإجمالي', 'Subtotal') }}</th>
                    <th [class]="tableThCls">{{ app.t('مرتجع', 'Return') }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (it of inv.items; track it.productId) {
                    <tr>
                      <td [class]="tableTdCls + ' font-semibold'">{{ it.nameAr }}</td>
                      <td [class]="tableTdCls + ' font-data'">{{ it.qty }}</td>
                      <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(it.unitPrice) }}</td>
                      <td [class]="tableTdCls + ' font-data font-bold'">{{ fmtMoney(it.unitPrice * it.qty) }}</td>
                      <td [class]="tableTdCls">
                        <button type="button" (click)="quickReturn(inv, it.productId)" class="text-xs font-semibold text-[#BA1A1A] hover:underline cursor-pointer">
                          {{ app.t('إرجاع 1', 'Return 1') }}
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <div class="flex flex-wrap justify-between gap-3 text-sm pt-2">
              <span class="text-[#737686]">{{ app.t('الكاشير:', 'Cashier:') }} {{ inv.cashierName }}</span>
              <span class="font-data font-bold text-[#0057D9] dark:text-[#84CFFF]">{{ app.t('الإجمالي:', 'Total:') }} {{ fmtMoney(inv.total) }}</span>
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="selected.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          <app-print-button />
        </div>
      </app-modal>
    </div>
  `,
})
export class SalesComponent {
  readonly app = inject(AppStateService);
  readonly search = signal('');
  readonly statusFilter = signal('all');
  readonly selected = signal<SaleInvoice | null>(null);

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly inputCls = inputCls;
  readonly inputIconCls = inputIconCls;

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const st = this.statusFilter();
    return this.app.state().sales.filter((inv) => {
      if (st !== 'all' && inv.status !== st) return false;
      if (!q) return true;
      return inv.number.toLowerCase().includes(q) || inv.customerName.toLowerCase().includes(q) || inv.cashierName.toLowerCase().includes(q);
    });
  });

  readonly exportRows = computed(() =>
    this.filtered().map((i) => [i.number, i.customerName, i.date, i.time, i.discount, i.total, i.paymentMethodName, i.status])
  );

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  quickReturn(inv: SaleInvoice, productId: string): void {
    this.app.recordReturn('sale', inv.number, inv.customerName, productId, 1, this.app.t('مرتجع من سجل الفواتير', 'Returned from invoice view'));
    this.selected.set(null);
  }
}
