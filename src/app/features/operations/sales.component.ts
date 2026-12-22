import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { PrintService } from '../../core/services/print.service';
import { SaleInvoice } from '../../core/models/pharmacy.models';
import { formatMoney } from '../../shared/utils/format';
import { ExportButtonComponent } from '../../shared/components/export-button.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { DatePickerComponent } from '../../shared/components/date-picker.component';
import { PrintButtonComponent } from '../../shared/components/print-button.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import { PickerItem } from '../../shared/components/entity-picker.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  iconBtnCls,
  iconBtnDangerCls,
  iconBtnViewCls,
  inputCls,
  inputIconCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-sales',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, ExportButtonComponent, KpiCardComponent, ModalComponent, PageHeaderComponent, PaginationComponent, DatePickerComponent, PrintButtonComponent, SearchLookupButtonComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('سجل فواتير المبيعات', 'Sales Invoices')"
        [subtitle]="app.t('متابعة شاملة لجميع الفواتير الصادرة مع المعاينة والطباعة الفورية', 'Complete log of issued sales invoices with preview and instant printing')"
      >
        <div actions class="flex items-center gap-2 flex-wrap">
          <app-export-button
            filename="sales-invoices"
            [headers]="['رقم الفاتورة', 'العميل', 'التاريخ', 'الوقت', 'الخصم', 'الضريبة', 'الإجمالي', 'طريقة الدفع', 'الحالة']"
            [rows]="exportRows()"
          />
          <app-print-button />
          <button type="button" (click)="app.navigate('pos')" [class]="btnPrimaryCls">
            <lucide-icon name="ShoppingCart" [size]="16" />
            <span>{{ app.t('فاتورة جديدة', 'New Sale') }}</span>
          </button>
        </div>
      </app-page-header>

      <!-- KPI Strip -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <app-kpi-card [label]="app.t('عدد الفواتير المعروضة', 'Invoices Count')" [value]="filtered().length" icon="ReceiptText" tone="blue" />
        <app-kpi-card [label]="app.t('إجمالي المبيعات', 'Total Sales')" [value]="fmtMoney(totalSales())" icon="Banknote" tone="green" />
        <app-kpi-card [label]="app.t('إجمالي الخصومات', 'Total Discounts')" [value]="fmtMoney(totalDiscount())" icon="Percent" tone="amber" />
        <app-kpi-card [label]="app.t('الفواتير الآجلة', 'Credit Invoices')" [value]="fmtMoney(creditTotal())" icon="Wallet" [tone]="creditTotal() > 0 ? 'red' : 'slate'" />
      </div>

      <!-- Filter Bar -->
      <div [class]="cardCls + ' p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center'">
        <div class="sm:col-span-6 relative">
          <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
            <lucide-icon name="Search" [size]="16" class="flex items-center" />
          </span>
          <input
            type="text"
            [ngModel]="search()"
            (ngModelChange)="search.set($event); page.set(1)"
            [placeholder]="app.t('بحث برقم الفاتورة أو اسم العميل أو الكاشير...', 'Search invoice #, customer, cashier...')"
            [class]="inputIconCls + ' pe-11'"
          />
          <div class="absolute inset-y-0 end-1.5 flex items-center">
            <app-search-lookup-button
              [items]="salesLookupItems()"
              [title]="app.t('دليل البحث في فواتير المبيعات', 'Browse Sales Invoices')"
              (picked)="search.set($event.label); page.set(1)"
            />
          </div>
        </div>
        <div class="sm:col-span-3">
          <select [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); page.set(1)" [class]="inputCls">
            <option value="all">{{ app.t('جميع الحالات', 'All Statuses') }}</option>
            <option value="paid">{{ app.t('مدفوعة', 'Paid') }}</option>
            <option value="credit">{{ app.t('آجل', 'Credit') }}</option>
            <option value="returned">{{ app.t('مرتجع', 'Returned') }}</option>
          </select>
        </div>
        <div class="sm:col-span-3">
          <app-date-picker
            [value]="dateFilter()"
            (valueChange)="dateFilter.set($event); page.set(1)"
            [placeholder]="app.t('تصفية بالتاريخ...', 'Filter by date...')"
          />
        </div>
      </div>

      <!-- Table -->
      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('رقم الفاتورة', 'Invoice #') }}</th>
                <th [class]="tableThCls">{{ app.t('العميل', 'Customer') }}</th>
                <th [class]="tableThCls">{{ app.t('الكاشير', 'Cashier') }}</th>
                <th [class]="tableThCls">{{ app.t('التاريخ والوقت', 'Date / Time') }}</th>
                <th [class]="tableThCls">{{ app.t('الخصم', 'Discount') }}</th>
                <th [class]="tableThCls">{{ app.t('الإجمالي', 'Total') }}</th>
                <th [class]="tableThCls">{{ app.t('الدفع والحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('الإجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @if (filtered().length === 0) {
                <tr>
                  <td colspan="8" class="py-12 text-center text-sm text-[#737686]">
                    {{ app.t('لا توجد فواتير مطابقة لخيارات البحث الحالية', 'No invoices match current filters') }}
                  </td>
                </tr>
              } @else {
                @for (inv of pagedSales(); track inv.id) {
                  <tr class="odd:bg-transparent even:bg-[#F8FAFD] dark:even:bg-[#191E2B]/40 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls + ' font-data font-extrabold text-[#0057D9] dark:text-[#84CFFF] whitespace-nowrap'">{{ inv.number }}</td>
                    <td [class]="tableTdCls + ' font-bold whitespace-nowrap'">{{ inv.customerName }}</td>
                    <td [class]="tableTdCls + ' text-xs text-[#737686] whitespace-nowrap'">{{ inv.cashierName }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs text-[#737686] whitespace-nowrap'">{{ inv.date }} · {{ inv.time }}</td>
                    <td [class]="tableTdCls + ' font-data whitespace-nowrap'">{{ fmtMoney(inv.discount) }}</td>
                    <td [class]="tableTdCls + ' font-data font-extrabold whitespace-nowrap'">{{ fmtMoney(inv.total) }}</td>
                    <td [class]="tableTdCls + ' whitespace-nowrap'">
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[11px] text-[#424654] dark:text-[#C3C6D7]">{{ inv.paymentMethodName }}</span>
                        <app-status-label
                          [tone]="inv.status === 'paid' ? 'success' : inv.status === 'credit' ? 'warning' : 'danger'"
                          [label]="inv.status === 'paid' ? app.t('مدفوعة', 'Paid') : inv.status === 'credit' ? app.t('آجل', 'Credit') : app.t('مرتجع', 'Returned')"
                        />
                      </div>
                    </td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-1.5 whitespace-nowrap">
                        <button type="button" (click)="selected.set(inv)" [class]="iconBtnViewCls" [title]="app.t('معاينة الفاتورة', 'Preview')">
                          <lucide-icon name="Eye" [size]="15" />
                        </button>
                        <button type="button" (click)="printThermalDirect(inv)" [class]="iconBtnCls" [title]="app.t('إيصال كاشير', 'Thermal Receipt')">
                          <lucide-icon name="ReceiptText" [size]="15" />
                        </button>
                        <button type="button" (click)="printA4Direct(inv)" [class]="iconBtnCls" [title]="app.t('طباعة A4', 'Print A4')">
                          <lucide-icon name="Printer" [size]="15" />
                        </button>
                        <button type="button" (click)="confirmDelete.set(inv)" [class]="iconBtnDangerCls" [title]="app.t('حذف الفاتورة', 'Delete Invoice')">
                          <lucide-icon name="Trash2" [size]="15" />
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
        <app-pagination
          [totalItems]="filtered().length"
          [page]="page()"
          [pageSize]="pageSize()"
          (pageChange)="page.set($event)"
          (pageSizeChange)="pageSize.set($event); page.set(1)"
        />
      </div>

      <!-- Invoice Preview Modal -->
      <app-modal
        [open]="!!selected()"
        (closed)="selected.set(null)"
        [title]="selected() ? app.t('معاينة الفاتورة ', 'Invoice Preview ') + selected()!.number : ''"
        [subtitle]="selected() ? selected()!.customerName + ' · ' + selected()!.date + ' ' + selected()!.time : ''"
        size="lg"
      >
        @if (selected(); as inv) {
          <div class="space-y-4">
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div class="rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] p-3">
                <div class="text-[#737686]">{{ app.t('العميل', 'Customer') }}</div>
                <div class="font-bold mt-0.5">{{ inv.customerName }}</div>
              </div>
              <div class="rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] p-3">
                <div class="text-[#737686]">{{ app.t('الكاشير', 'Cashier') }}</div>
                <div class="font-bold mt-0.5">{{ inv.cashierName }}</div>
              </div>
              <div class="rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] p-3">
                <div class="text-[#737686]">{{ app.t('طريقة الدفع', 'Payment') }}</div>
                <div class="font-bold mt-0.5">{{ inv.paymentMethodName }}</div>
              </div>
              <div class="rounded-xl bg-[#0057D9]/8 dark:bg-[#0057D9]/20 p-3">
                <div class="text-[#0057D9] dark:text-[#84CFFF]">{{ app.t('الإجمالي النهائي', 'Total') }}</div>
                <div class="font-data font-extrabold text-[#0057D9] dark:text-[#84CFFF] mt-0.5">{{ fmtMoney(inv.total) }}</div>
              </div>
            </div>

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
                        <button type="button" (click)="quickReturn(inv, it.productId)" class="text-xs font-bold text-[#BA1A1A] hover:underline cursor-pointer">
                          {{ app.t('إرجاع 1', 'Return 1') }}
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <div class="flex flex-wrap justify-end gap-6 text-xs pt-2">
              <span class="text-[#737686]">{{ app.t('الإجمالي الفرعي:', 'Subtotal:') }} <strong class="font-data text-[#191B23] dark:text-[#E1E2ED]">{{ fmtMoney(inv.subtotal) }}</strong></span>
              <span class="text-[#737686]">{{ app.t('الخصم:', 'Discount:') }} <strong class="font-data text-[#BA1A1A]">-{{ fmtMoney(inv.discount) }}</strong></span>
              <span class="text-[#737686]">{{ app.t('الضريبة:', 'Tax:') }} <strong class="font-data text-[#191B23] dark:text-[#E1E2ED]">{{ fmtMoney(inv.taxAmount) }}</strong></span>
              <span class="text-sm font-extrabold text-[#0057D9] dark:text-[#84CFFF]">{{ app.t('الصافي:', 'Total:') }} <span class="font-data">{{ fmtMoney(inv.total) }}</span></span>
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2 flex-wrap">
          <button type="button" (click)="selected.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          <button type="button" (click)="printThermal()" [class]="btnSecondaryCls">
            <lucide-icon name="ReceiptText" [size]="15" />
            <span>{{ app.t('إيصال كاشير', 'Thermal') }}</span>
          </button>
          <button type="button" (click)="printA4()" [class]="btnPrimaryCls">
            <lucide-icon name="Printer" [size]="15" />
            <span>{{ app.t('طباعة فاتورة A4', 'Print A4 Invoice') }}</span>
          </button>
        </div>
      </app-modal>

      <!-- Confirm Delete Modal -->
      <app-modal [open]="!!confirmDelete()" (closed)="confirmDelete.set(null)" [title]="app.t('تأكيد حذف الفاتورة', 'Confirm Delete Invoice')" size="sm">
        @if (confirmDelete(); as inv) {
          <p class="text-sm text-[#424654] dark:text-[#C3C6D7]">
            {{ app.t('هل أنت متأكد من حذف الفاتورة رقم', 'Delete invoice') }} <strong class="font-data">{{ inv.number }}</strong>؟
            {{ app.t('سيتم إعادة الكميات تلقائياً للمخزون.', 'Stock quantities will be restored.') }}
          </p>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmDelete.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="executeDelete()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class SalesComponent {
  readonly app = inject(AppStateService);
  private readonly printService = inject(PrintService);
  readonly search = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly statusFilter = signal('all');
  readonly dateFilter = signal('');
  readonly selected = signal<SaleInvoice | null>(null);
  readonly confirmDelete = signal<SaleInvoice | null>(null);

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly btnDangerCls = btnDangerCls;
  readonly iconBtnCls = iconBtnCls;
  readonly iconBtnViewCls = iconBtnViewCls;
  readonly iconBtnDangerCls = iconBtnDangerCls;
  readonly inputCls = inputCls;
  readonly inputIconCls = inputIconCls;

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const st = this.statusFilter();
    const df = this.dateFilter();
    return this.app.state().sales.filter((inv) => {
      if (st !== 'all' && inv.status !== st) return false;
      if (df && inv.date !== df) return false;
      if (!q) return true;
      return inv.number.toLowerCase().includes(q) || inv.customerName.toLowerCase().includes(q) || inv.cashierName.toLowerCase().includes(q);
    });
  });

  readonly pagedSales = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });

  readonly totalSales = computed(() => this.filtered().reduce((s, i) => s + i.total, 0));
  readonly totalDiscount = computed(() => this.filtered().reduce((s, i) => s + i.discount, 0));
  readonly creditTotal = computed(() => this.filtered().filter((i) => i.status === 'credit').reduce((s, i) => s + i.total, 0));

  readonly exportRows = computed(() =>
    this.filtered().map((i) => [i.number, i.customerName, i.date, i.time, i.discount, i.taxAmount, i.total, i.paymentMethodName, i.status])
  );

  readonly salesLookupItems = computed<PickerItem[]>(() =>
    this.app.state().sales.map((inv) => ({
      id: inv.number,
      label: `${inv.number} — ${inv.customerName}`,
      sublabel: `${inv.date} · ${inv.paymentMethodName}`,
      meta: this.fmtMoney(inv.total),
      barcode: inv.number,
    }))
  );

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  quickReturn(inv: SaleInvoice, productId: string): void {
    this.app.recordReturn('sale', inv.number, inv.customerName, productId, 1, this.app.t('مرتجع من سجل الفواتير', 'Returned from invoice view'));
    this.selected.set(null);
  }

  executeDelete(): void {
    const t = this.confirmDelete();
    if (t) this.app.deleteSale(t.id);
    this.confirmDelete.set(null);
  }

  printThermalDirect(inv: SaleInvoice): void {
    this.printService.printThermalReceipt(inv);
  }

  printA4Direct(inv: SaleInvoice): void {
    this.printService.printA4Invoice(inv);
  }

  printThermal(): void {
    const inv = this.selected();
    if (inv) this.printService.printThermalReceipt(inv);
  }

  printA4(): void {
    const inv = this.selected();
    if (inv) this.printService.printA4Invoice(inv);
  }
}
