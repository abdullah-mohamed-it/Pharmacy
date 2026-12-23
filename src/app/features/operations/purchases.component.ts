import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { PurchaseInvoice } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { PrintService } from '../../core/services/print.service';
import { calcShelfLife, formatMoney, todayISO, uid } from '../../shared/utils/format';
import { EntityPickerComponent, PickerItem } from '../../shared/components/entity-picker.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import { ShelfLifeBadgeComponent } from '../../shared/components/shelf-life-badge.component';
import { PrintButtonComponent } from '../../shared/components/print-button.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { DatePickerComponent } from '../../shared/components/date-picker.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  fieldErrorCls,
  iconBtnCls,
  iconBtnDangerCls,
  iconBtnEditCls,
  iconBtnViewCls,
  inputCls,
  inputErrorCls,
  inputIconCls,
  labelCls,
  reqStarCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

interface DraftPurchaseLine {
  id: string;
  productId: string;
  qty: number;
  unitCost: number;
  batchNumber: string;
  productionDate: string;
  expiryDate: string;
}

interface HeldPurchase {
  id: string;
  label: string;
  createdAt: string;
  supplierId: string;
  supplierInvoiceRef: string;
  discountPct: number;
  discountFixed: number;
  taxRate: number;
  paymentMethod: string;
  notes: string;
  lines: DraftPurchaseLine[];
}

const HELD_KEY = 'artech_held_purchases_v1';

@Component({
  selector: 'app-purchases',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    LucideAngularModule,
    EntityPickerComponent,
    SearchLookupButtonComponent,
    ShelfLifeBadgeComponent,
    PrintButtonComponent,
    KpiCardComponent,
    ModalComponent,
    PageHeaderComponent,
    DatePickerComponent,
    StatusLabelComponent,
    PaginationComponent,
  ],
  template: `
    @if (mode() === 'list') {
      <!-- ===================== LIST VIEW ===================== -->
      <div class="space-y-5">
        <app-page-header
          [title]="app.t('إدارة المشتريات وفواتير التوريد', 'Purchase Invoices')"
          [subtitle]="app.t('فواتير توريد متعددة الأصناف مع حساب تلقائي للخصم والضريبة وتحديث فوري للمخزون والموردين', 'Multi-item purchase invoices with automatic discount, tax, and live stock/supplier sync')"
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-print-button
              [title]="app.t('تقرير فواتير المشتريات', 'Purchase Invoices Report')"
              [subtitle]="app.t('إجمالي الفواتير: ' + filtered().length, 'Total invoices: ' + filtered().length)"
              [headers]="reportHeaders()"
              [rows]="exportRows()"
              [kpis]="printKpis()"
              [showExcel]="true"
            />
            <button type="button" (click)="openNew()" [class]="btnPrimaryCls">
              <lucide-icon name="Plus" [size]="16" />
              <span>{{ app.t('إضافة فاتورة شراء', 'New Purchase') }}</span>
            </button>
          </div>
        </app-page-header>

        <!-- KPI Strip -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-kpi-card [label]="app.t('عدد فواتير الشراء', 'Purchase Invoices')" [value]="filtered().length" icon="ShoppingBag" tone="blue" />
          <app-kpi-card [label]="app.t('إجمالي المشتريات', 'Total Purchases')" [value]="fmtMoney(totalCostSum())" icon="Banknote" tone="cyan" />
          <app-kpi-card [label]="app.t('إجمالي المدفوع', 'Total Paid')" [value]="fmtMoney(totalPaidSum())" icon="CheckCircle2" tone="green" />
          <app-kpi-card [label]="app.t('المتبقي للموردين', 'Remaining Due')" [value]="fmtMoney(totalRemainingSum())" icon="Wallet" [tone]="totalRemainingSum() > 0 ? 'red' : 'green'" />
        </div>

        <!-- Filter Bar -->
        <div [class]="cardCls + ' p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center'">
          <div class="relative flex-1">
            <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
              <lucide-icon name="Search" [size]="16" class="flex items-center" />
            </span>
            <input type="text" [ngModel]="search()" (ngModelChange)="search.set($event); page.set(1)" [placeholder]="app.t('بحث برقم الفاتورة أو اسم المورد...', 'Search invoice # or supplier...')" [class]="inputIconCls + ' pe-11'" />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="purchaseLookupItems()"
                [title]="app.t('بحث شامل في فواتير المشتريات', 'Browse Purchase Invoices')"
                (picked)="search.set($event.label); page.set(1)"
              />
            </div>
          </div>
          <select [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); page.set(1)" [class]="inputCls + ' sm:w-52'">
            <option value="all">{{ app.t('جميع حالات السداد', 'All Statuses') }}</option>
            <option value="paid">{{ app.t('مسددة بالكامل', 'Paid') }}</option>
            <option value="partial">{{ app.t('سداد جزئي', 'Partial') }}</option>
            <option value="credit">{{ app.t('آجل', 'Credit') }}</option>
          </select>
        </div>

        <!-- Purchases Table -->
        <div [class]="cardCls + ' overflow-hidden'">
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('رقم الفاتورة', 'Invoice #') }}</th>
                  <th [class]="tableThCls">{{ app.t('المورد', 'Supplier') }}</th>
                  <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                  <th [class]="tableThCls">{{ app.t('الأصناف', 'Items') }}</th>
                  <th [class]="tableThCls">{{ app.t('الخصم / الضريبة', 'Disc / Tax') }}</th>
                  <th [class]="tableThCls">{{ app.t('الإجمالي', 'Total') }}</th>
                  <th [class]="tableThCls">{{ app.t('المدفوع', 'Paid') }}</th>
                  <th [class]="tableThCls">{{ app.t('طريقة الدفع', 'Payment') }}</th>
                  <th [class]="tableThCls">{{ app.t('حالة السداد', 'Status') }}</th>
                  <th [class]="tableThCls">{{ app.t('الإجراءات', 'Actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (pur of pagedPurchases(); track pur.id) {
                  <tr class="odd:bg-transparent even:bg-[#F8FAFD] dark:even:bg-[#191E2B]/40 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls + ' font-mono font-extrabold text-[#0057D9] dark:text-[#60A5FA] whitespace-nowrap'">{{ pur.number }}</td>
                    <td [class]="tableTdCls + ' font-bold whitespace-nowrap'">
                      <div>{{ pur.supplierName }}</div>
                      @if (pur.supplierInvoiceRef) {
                        <div class="text-[10px] text-[#737686] font-mono">#{{ pur.supplierInvoiceRef }}</div>
                      }
                    </td>
                    <td [class]="tableTdCls + ' font-mono text-xs text-[#737686] whitespace-nowrap'">{{ pur.date }}</td>
                    <td [class]="tableTdCls + ' font-mono font-bold whitespace-nowrap'">{{ pur.items.length }} {{ app.t('صنف', 'items') }}</td>
                    <td [class]="tableTdCls + ' font-mono text-xs whitespace-nowrap'">
                      <span class="text-[#BA1A1A]">-{{ fmtMoney(purDiscountAmount(pur)) }}</span>
                      <span class="text-[#737686] mx-1">/</span>
                      <span>+{{ fmtMoney(pur.taxAmount || 0) }}</span>
                    </td>
                    <td [class]="tableTdCls + ' font-mono font-extrabold whitespace-nowrap'">{{ fmtMoney(pur.totalCost) }}</td>
                    <td [class]="tableTdCls + ' font-mono whitespace-nowrap'">{{ fmtMoney(pur.paidAmount) }}</td>
                    <td [class]="tableTdCls + ' text-xs font-semibold whitespace-nowrap'">{{ pur.paymentMethod || app.t('نقدي', 'Cash') }}</td>
                    <td [class]="tableTdCls + ' whitespace-nowrap'">
                      <app-status-label
                        [tone]="pur.status === 'paid' ? 'success' : pur.status === 'partial' ? 'warning' : 'danger'"
                        [label]="pur.status === 'paid' ? app.t('مسددة بالكامل', 'Paid') : pur.status === 'partial' ? app.t('سداد جزئي', 'Partial') : app.t('آجل', 'Credit')"
                      />
                    </td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-1.5 whitespace-nowrap">
                        <button type="button" (click)="previewInv.set(pur)" [class]="iconBtnViewCls" [title]="app.t('معاينة الفاتورة', 'Preview')">
                          <lucide-icon name="Eye" [size]="15" />
                        </button>
                        <button type="button" (click)="openEdit(pur)" [class]="iconBtnEditCls" [title]="app.t('تعديل الفاتورة', 'Edit')">
                          <lucide-icon name="Edit3" [size]="15" />
                        </button>
                        <button type="button" (click)="printPurchase(pur)" [class]="iconBtnCls" [title]="app.t('طباعة', 'Print')">
                          <lucide-icon name="Printer" [size]="15" />
                        </button>
                        <button type="button" (click)="confirmDelete.set(pur)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')">
                          <lucide-icon name="Trash2" [size]="15" />
                        </button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="10" class="py-12 text-center text-sm text-[#737686]">
                      {{ app.t('لا توجد فواتير مشتريات مطابقة', 'No purchase invoices found') }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pagination
            [totalItems]="filtered().length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        </div>
      </div>
    } @else {
      <!-- ===================== FULL-PAGE PURCHASE INVOICE STUDIO ===================== -->
      <div class="space-y-5 pb-10">
        <!-- Header -->
        <div class="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] rounded-2xl px-5 py-4 shadow-sm">
          <div class="flex items-center gap-3">
            <button
              type="button"
              (click)="cancelForm()"
              class="w-10 h-10 rounded-xl border border-[#DFE2F3] dark:border-[#323747] bg-[#F6F8FE] dark:bg-[#1D2230] hover:bg-[#0057D9] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <lucide-icon [name]="app.lang() === 'ar' ? 'ArrowRight' : 'ArrowLeft'" [size]="18" />
            </button>
            <div>
              <h1 class="text-lg sm:text-xl font-extrabold text-[#0B1739] dark:text-white flex items-center gap-2">
                <lucide-icon name="ShoppingBag" [size]="19" class="text-[#0057D9] dark:text-[#60A5FA]" />
                <span>{{ editingId() ? app.t('تعديل فاتورة شراء', 'Edit Purchase Invoice') : app.t('فاتورة الشراء الحالية', 'New Purchase Invoice') }}</span>
              </h1>
              <p class="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                {{ app.t('أضف الأصناف عبر البحث أو قارئ الباركود، مع تحديد تاريخ الإنتاج والانتهاء ومدة الصلاحية التلقائية', 'Scan barcode or search items to build invoice with automatic shelf-life calculation') }}
              </p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" (click)="cancelForm()" [class]="btnSecondaryCls">
              <lucide-icon name="X" [size]="15" />
              <span>{{ app.t('العودة للسجل', 'Back to List') }}</span>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <!-- LEFT / MAIN: Product Picker + Items Table (7 cols) -->
          <div class="xl:col-span-7 space-y-4">
            <!-- Quick Add & Barcode Scanner Bar -->
            <div [class]="cardCls + ' p-4 space-y-3'">
              <div class="flex items-center justify-between">
                <h2 class="text-sm font-extrabold text-[#0B1739] dark:text-white flex items-center gap-2">
                  <lucide-icon name="ScanBarcode" [size]="17" class="text-[#0057D9]" />
                  {{ app.t('إضافة أصناف للفاتورة', 'Add Items to Invoice') }}
                </h2>
                <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#0057D9]/10 text-[#0057D9] dark:text-[#60A5FA]">
                  {{ lines().length }} {{ app.t('صنف', 'items') }}
                </span>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div class="sm:col-span-5 relative">
                  <span class="absolute inset-y-0 start-3 flex items-center pointer-events-none text-[#0057D9]">
                    <lucide-icon name="ScanBarcode" [size]="16" class="flex items-center" />
                  </span>
                  <input
                    type="text"
                    [ngModel]="barcodeScan()"
                    (ngModelChange)="barcodeScan.set($event)"
                    (keydown.enter)="handleBarcodeScan()"
                    [placeholder]="app.t('امسح الباركود + Enter...', 'Scan barcode + Enter...')"
                    [class]="inputCls + ' ps-10 font-mono'"
                    dir="ltr"
                  />
                </div>
                <div class="sm:col-span-7">
                  <app-entity-picker
                    [items]="productPickerItems()"
                    [value]="pickerProdId()"
                    (itemSelected)="onPickerAdd($event)"
                    [placeholder]="app.t('ابحث واختر صنفاً لإضافته...', 'Search product to add...')"
                    [popupTitle]="app.t('اختيار صنف لفاتورة الشراء', 'Select Product')"
                    [allowBarcodeScan]="true"
                  />
                </div>
              </div>
              @if (submitted() && lines().length === 0) {
                <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="13" /> {{ app.t('يجب إضافة صنف واحد على الأقل للفاتورة', 'At least one item is required') }}</p>
              }
            </div>

            <!-- Added Items Table -->
            <div [class]="cardCls + ' overflow-hidden'">
              <div class="px-4 py-3 bg-[#F6F8FE] dark:bg-[#1B2233] border-b border-[#E3E7F5] dark:border-[#272C3B] flex items-center justify-between">
                <span class="text-xs font-extrabold text-[#0B1739] dark:text-white">{{ app.t('أصناف فاتورة الشراء', 'Purchase Line Items') }}</span>
                @if (lines().length > 0) {
                  <span class="text-xs font-mono font-bold text-[#0057D9] dark:text-[#60A5FA]">
                    {{ app.t('إجمالي الكمية:', 'Total Qty:') }} {{ totalLineQty() }}
                  </span>
                }
              </div>

              @if (lines().length === 0) {
                <div class="py-16 text-center space-y-2 text-[#737686]">
                  <lucide-icon name="ShoppingCart" [size]="34" class="mx-auto opacity-30" />
                  <p class="text-sm font-bold">{{ app.t('لا توجد أصناف مضافة بعد', 'No items added yet') }}</p>
                  <p class="text-xs">{{ app.t('استخدم حقل المسح أو زر البحث بالأعلى لإضافة الأصناف', 'Use the barcode scanner or lookup picker above to add items') }}</p>
                </div>
              } @else {
                <div class="divide-y divide-[#EDEDF8] dark:divide-[#23293A]">
                  @for (line of lines(); track line.id; let idx = $index) {
                    <div class="p-4 space-y-3 hover:bg-[#FAFBFD] dark:hover:bg-[#191F2E]/60 transition-colors">
                      <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                          <div class="font-extrabold text-sm text-[#0B1739] dark:text-white">{{ prodName(line.productId) }}</div>
                          <div class="text-[11px] font-mono text-[#64748B]">{{ prodBarcode(line.productId) }}</div>
                        </div>
                        <div class="flex items-center gap-2 shrink-0">
                          <span class="font-mono text-sm font-extrabold text-[#0F7A43] dark:text-[#6EE7B7]">
                            {{ fmtMoney((line.qty || 0) * (line.unitCost || 0)) }}
                          </span>
                          <button type="button" (click)="removeLine(idx)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Remove')">
                            <lucide-icon name="Trash2" [size]="14" />
                          </button>
                        </div>
                      </div>

                      <div class="grid grid-cols-3 gap-2.5 items-end">
                        <div>
                          <label class="text-[10px] font-bold text-[#64748B]">{{ app.t('الكمية', 'Qty') }}<span [class]="reqStarCls">*</span></label>
                          <input type="number" min="1" [ngModel]="line.qty" (ngModelChange)="updateLine(idx, 'qty', +$event || 1)" [class]="inputCls + ' py-1.5 text-xs font-mono font-bold text-center'" />
                        </div>
                        <div>
                          <label class="text-[10px] font-bold text-[#64748B]">{{ app.t('سعر التكلفة', 'Cost') }}<span [class]="reqStarCls">*</span></label>
                          <input type="number" min="0.01" step="0.01" [ngModel]="line.unitCost" (ngModelChange)="updateLine(idx, 'unitCost', +$event || 0)" [class]="inputCls + ' py-1.5 text-xs font-mono font-bold'" />
                        </div>
                        <div>
                          <label class="text-[10px] font-bold text-[#64748B]">{{ app.t('التشغيلة', 'Batch #') }}</label>
                          <input type="text" [ngModel]="line.batchNumber" (ngModelChange)="updateLine(idx, 'batchNumber', $event)" [class]="inputCls + ' py-1.5 text-xs font-mono'" />
                        </div>
                      </div>
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
                        <div>
                          <label class="text-[10px] font-bold text-[#64748B]">{{ app.t('تاريخ الإنتاج', 'Production Date') }}<span [class]="reqStarCls">*</span></label>
                          <app-date-picker [value]="line.productionDate" (valueChange)="updateLine(idx, 'productionDate', $event)" />
                        </div>
                        <div>
                          <label class="text-[10px] font-bold text-[#64748B]">{{ app.t('تاريخ الانتهاء', 'Expiry Date') }}<span [class]="reqStarCls">*</span></label>
                          <app-date-picker [value]="line.expiryDate" (valueChange)="updateLine(idx, 'expiryDate', $event)" [invalid]="isLineDateInvalid(line)" />
                        </div>
                      </div>
                      <app-shelf-life-badge [productionDate]="line.productionDate" [expiryDate]="line.expiryDate" [compact]="true" />
                    </div>
                  }
                </div>
              }
            </div>
          </div>

          <!-- RIGHT / STICKY SUMMARY & PAYMENT RAIL (5 cols) -->
          <div class="xl:col-span-5 xl:sticky xl:top-4">
            <div [class]="cardCls + ' overflow-hidden shadow-md'">
              <div class="px-5 py-3.5 bg-gradient-to-l from-[#0057D9] to-[#061A4D] text-white flex items-center justify-between">
                <span class="font-extrabold text-sm flex items-center gap-2">
                  <lucide-icon name="ReceiptText" [size]="17" />
                  {{ app.t('ملخص وسداد الفاتورة', 'Invoice Summary & Payment') }}
                </span>
                <span class="text-xs font-mono bg-white/15 px-2 py-0.5 rounded-md">{{ todayStr }}</span>
              </div>

              <div class="p-5 space-y-4">
                <!-- Supplier Picker -->
                <div>
                  <label [class]="labelCls">{{ app.t('المورد', 'Supplier') }}<span [class]="reqStarCls">*</span></label>
                  <app-entity-picker
                    [items]="supplierPickerItems()"
                    [value]="supplierId()"
                    (valueChange)="supplierId.set($event)"
                    [placeholder]="app.t('-- اختر المورد --', '-- Select Supplier --')"
                    [popupTitle]="app.t('اختيار المورد', 'Select Supplier')"
                    [invalid]="submitted() && !supplierId()"
                  />
                  @if (submitted() && !supplierId()) {
                    <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" /> {{ app.t('يرجى اختيار المورد', 'Supplier is required') }}</p>
                  }
                </div>

                <!-- Supplier Invoice Ref -->
                <div>
                  <label [class]="labelCls">{{ app.t('رقم فاتورة المورد (اختياري)', 'Supplier Invoice # (optional)') }}</label>
                  <input
                    type="text"
                    [ngModel]="supplierInvoiceRef()"
                    (ngModelChange)="supplierInvoiceRef.set($event)"
                    [placeholder]="app.t('رقم الفاتورة الورقية إن وُجد', 'Paper invoice number if any')"
                    [class]="inputCls"
                  />
                </div>

                <!-- Discount & Tax Grid -->
                <div class="grid grid-cols-3 gap-2.5">
                  <div>
                    <label [class]="labelCls">{{ app.t('خصم %', 'Disc %') }}</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      [ngModel]="discountPct()"
                      (ngModelChange)="onDiscPctChange(+$event || 0)"
                      [class]="inputCls + ' font-mono text-center font-bold'"
                    />
                  </div>
                  <div>
                    <label [class]="labelCls">{{ app.t('قيمة الخصم', 'Disc Amt') }}</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      [ngModel]="discountFixed()"
                      (ngModelChange)="onDiscFixedChange(+$event || 0)"
                      [class]="inputCls + ' font-mono text-center font-bold'"
                    />
                  </div>
                  <div>
                    <label [class]="labelCls">{{ app.t('الضريبة %', 'VAT %') }}</label>
                    <input
                      type="number"
                      min="0"
                      max="30"
                      step="0.5"
                      [ngModel]="taxRate()"
                      (ngModelChange)="taxRate.set(+$event || 0)"
                      [class]="inputCls + ' font-mono text-center font-bold'"
                    />
                  </div>
                </div>

                <!-- Totals Box -->
                <div class="rounded-xl bg-[#F6F8FE] dark:bg-[#0F131D] border border-[#E3E7F5] dark:border-[#272C3B] p-4 space-y-2 text-xs">
                  <div class="flex justify-between">
                    <span class="text-[#64748B]">{{ app.t('الإجمالي الفرعي', 'Subtotal') }}</span>
                    <span class="font-mono font-bold">{{ fmtMoney(summary().subtotal) }}</span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-[#64748B]">{{ app.t('الخصم', 'Discount') }}</span>
                    <span class="font-mono font-bold text-[#BA1A1A]">-{{ fmtMoney(summary().discountAmount) }}</span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-[#64748B]">{{ app.t('الضريبة (' + taxRate() + '%)', 'VAT (' + taxRate() + '%)') }}</span>
                    <span class="font-mono font-bold">{{ fmtMoney(summary().taxAmount) }}</span>
                  </div>
                  <div class="flex items-center justify-between pt-2.5 border-t border-dashed border-[#CBD5E1] dark:border-[#323747]">
                    <span class="text-sm font-extrabold text-[#0B1739] dark:text-white">{{ app.t('الإجمالي النهائي', 'Grand Total') }}</span>
                    <span class="text-xl font-mono font-extrabold text-[#0F7A43] dark:text-[#6EE7B7]">{{ fmtMoney(summary().grandTotal) }}</span>
                  </div>
                </div>

                <!-- Payment Method Pills -->
                <div>
                  <label [class]="labelCls">{{ app.t('طريقة الدفع', 'Payment Method') }}</label>
                  <div class="grid grid-cols-5 gap-1 bg-[#F2F3FE] dark:bg-[#0F131D] p-1 rounded-xl border border-[#DFE2F3] dark:border-[#272C3B]">
                    @for (pm of paymentMethods; track pm.id) {
                      <button
                        type="button"
                        (click)="selectPaymentMethod(pm.label)"
                        class="py-2 text-[11px] font-bold rounded-lg transition-all cursor-pointer"
                        [class]="paymentMethod() === pm.label ? 'bg-[#0B1739] dark:bg-[#0057D9] text-white shadow-sm' : 'text-[#424654] dark:text-[#94A3B8] hover:text-[#0B1739]'"
                      >
                        {{ app.lang() === 'ar' ? pm.label : pm.labelEn }}
                      </button>
                    }
                  </div>
                </div>

                <!-- Paid Amount -->
                <div>
                  <label [class]="labelCls">{{ app.t('المدفوع للمورد', 'Paid to Supplier') }}</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    [ngModel]="paidAmount()"
                    (ngModelChange)="paidAmount.set($event)"
                    [placeholder]="fmtMoney(summary().grandTotal)"
                    [class]="inputCls + ' font-mono font-bold'"
                  />
                  <div class="flex justify-between text-[11px] mt-1">
                    <span class="text-[#64748B]">{{ app.t('المتبقي آجل:', 'Remaining Credit:') }}</span>
                    <span class="font-mono font-bold" [class]="summary().remaining > 0 ? 'text-[#BA1A1A]' : 'text-[#0F7A43]'">{{ fmtMoney(summary().remaining) }}</span>
                  </div>
                </div>

                <!-- Notes -->
                <div>
                  <label [class]="labelCls">{{ app.t('ملاحظات', 'Notes') }}</label>
                  <input type="text" [ngModel]="notes()" (ngModelChange)="notes.set($event)" [placeholder]="app.t('ملاحظات إضافية على الفاتورة...', 'Additional notes...')" [class]="inputCls" />
                </div>

                <!-- Action Buttons -->
                <div class="space-y-2 pt-2">
                  <button
                    type="button"
                    (click)="openReview()"
                    class="w-full py-3 rounded-xl bg-[#0F7A43] hover:bg-[#0B5E33] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                  >
                    <lucide-icon name="Eye" [size]="17" />
                    <span>{{ app.t('مراجعة الفاتورة قبل الحفظ', 'Review Invoice Before Saving') }}</span>
                  </button>

                  <div class="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      (click)="holdCurrent()"
                      [disabled]="lines().length === 0"
                      class="py-2.5 rounded-xl border border-[#D97706]/40 bg-[#D97706]/10 text-[#B45309] dark:text-[#FCD34D] hover:bg-[#D97706] hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
                    >
                      <lucide-icon name="PauseCircle" [size]="15" />
                      <span>{{ app.t('تعليق', 'Hold') }}</span>
                    </button>
                    <button
                      type="button"
                      (click)="heldModalOpen.set(true)"
                      class="py-2.5 rounded-xl border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] hover:border-[#0057D9] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <lucide-icon name="ClipboardList" [size]="15" />
                      <span>{{ app.t('المعلّقة', 'Held') }}</span>
                      <span class="px-1.5 py-0.5 rounded-full bg-[#0B1739] dark:bg-[#3B82F6] text-white text-[10px] font-mono">{{ heldList().length }}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    (click)="clearDraft()"
                    class="w-full py-2 rounded-xl border border-[#BA1A1A]/30 text-[#BA1A1A] hover:bg-[#BA1A1A] hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <lucide-icon name="Trash2" [size]="14" />
                    <span>{{ app.t('تفريغ السلة', 'Clear Draft') }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Review Before Save Modal -->
    <app-modal
      [open]="reviewOpen()"
      (closed)="reviewOpen.set(false)"
      [title]="app.t('مراجعة فاتورة الشراء قبل الاعتماد', 'Review Purchase Invoice')"
      [subtitle]="supplierNameById(supplierId()) + (supplierInvoiceRef() ? ' · #' + supplierInvoiceRef() : '')"
      icon="ClipboardCheck"
      size="lg"
    >
      <div class="space-y-4">
        <div class="overflow-x-auto border border-[#E2E8F0] dark:border-[#2A3144] rounded-xl bg-white dark:bg-[#161B26]">
          <table class="w-full text-xs">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                <th [class]="tableThCls">{{ app.t('الكمية', 'Qty') }}</th>
                <th [class]="tableThCls">{{ app.t('التكلفة', 'Cost') }}</th>
                <th [class]="tableThCls">{{ app.t('الإنتاج / الانتهاء', 'Prod / Exp') }}</th>
                <th [class]="tableThCls">{{ app.t('الإجمالي', 'Total') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (l of lines(); track l.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-bold'">{{ prodName(l.productId) }}</td>
                  <td [class]="tableTdCls + ' font-mono'">{{ l.qty }}</td>
                  <td [class]="tableTdCls + ' font-mono'">{{ fmtMoney(l.unitCost) }}</td>
                  <td [class]="tableTdCls + ' font-mono text-[11px]'">{{ l.productionDate }} → {{ l.expiryDate }}</td>
                  <td [class]="tableTdCls + ' font-mono font-bold'">{{ fmtMoney(l.qty * l.unitCost) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div class="p-3 rounded-xl bg-white dark:bg-[#161B26] border border-[#E2E8F0] dark:border-[#2A3144]">
            <div class="text-[#64748B]">{{ app.t('الفرعي', 'Subtotal') }}</div>
            <div class="font-mono font-bold mt-0.5">{{ fmtMoney(summary().subtotal) }}</div>
          </div>
          <div class="p-3 rounded-xl bg-white dark:bg-[#161B26] border border-[#E2E8F0] dark:border-[#2A3144]">
            <div class="text-[#64748B]">{{ app.t('الخصم', 'Discount') }}</div>
            <div class="font-mono font-bold text-[#BA1A1A] mt-0.5">-{{ fmtMoney(summary().discountAmount) }}</div>
          </div>
          <div class="p-3 rounded-xl bg-white dark:bg-[#161B26] border border-[#E2E8F0] dark:border-[#2A3144]">
            <div class="text-[#64748B]">{{ app.t('الضريبة', 'VAT') }}</div>
            <div class="font-mono font-bold mt-0.5">{{ fmtMoney(summary().taxAmount) }}</div>
          </div>
          <div class="p-3 rounded-xl bg-[#0F7A43]/10 border border-[#0F7A43]/30">
            <div class="text-[#0F7A43] font-bold">{{ app.t('الصافي النهائي', 'Grand Total') }}</div>
            <div class="font-mono font-extrabold text-sm text-[#0F7A43] mt-0.5">{{ fmtMoney(summary().grandTotal) }}</div>
          </div>
        </div>
      </div>
      <div footer class="flex items-center gap-2">
        <button type="button" (click)="reviewOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('تعديل الفاتورة', 'Back to Edit') }}</button>
        <button type="button" (click)="submitPurchase()" class="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#0F7A43] hover:bg-[#0B5E33] text-white text-sm font-bold cursor-pointer">
          <lucide-icon name="CheckCircle2" [size]="16" />
          <span>{{ editingId() ? app.t('تأكيد وحفظ التعديل', 'Confirm Update') : app.t('اعتماد وحفظ الفاتورة', 'Confirm & Save') }}</span>
        </button>
      </div>
    </app-modal>

    <!-- Held Purchases Modal -->
    <app-modal
      [open]="heldModalOpen()"
      (closed)="heldModalOpen.set(false)"
      [title]="app.t('فواتير الشراء المعلّقة', 'Held Purchase Drafts')"
      icon="ClipboardList"
      size="md"
    >
      <div class="space-y-2.5">
        @for (h of heldList(); track h.id) {
          <div class="p-3.5 rounded-xl bg-white dark:bg-[#161B26] border border-[#E2E8F0] dark:border-[#2A3144] flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="font-bold text-sm truncate">{{ h.label }}</div>
              <div class="text-[11px] text-[#64748B]">{{ h.createdAt }} · {{ h.lines.length }} {{ app.t('صنف', 'items') }}</div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" (click)="resumeHeld(h)" [class]="btnPrimaryCls + ' py-1.5 px-3 text-xs'">
                {{ app.t('استئناف', 'Resume') }}
              </button>
              <button type="button" (click)="deleteHeld(h.id)" [class]="iconBtnDangerCls">
                <lucide-icon name="Trash2" [size]="14" />
              </button>
            </div>
          </div>
        } @empty {
          <div class="py-10 text-center text-sm text-[#737686]">
            {{ app.t('لا توجد فواتير معلّقة حالياً', 'No held purchase drafts') }}
          </div>
        }
      </div>
    </app-modal>

    <!-- Preview Existing Purchase Modal -->
    <app-modal
      [open]="!!previewInv()"
      (closed)="previewInv.set(null)"
      [title]="previewInv() ? app.t('معاينة فاتورة الشراء ', 'Purchase Preview ') + previewInv()!.number : ''"
      [subtitle]="previewInv() ? previewInv()!.supplierName + ' · ' + previewInv()!.date : ''"
      icon="ShoppingBag"
      size="lg"
    >
      @if (previewInv(); as pur) {
        <div class="space-y-4">
          <div class="overflow-x-auto border border-[#DFE2F3] dark:border-[#272C3B] rounded-xl bg-white dark:bg-[#161B26]">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('الكمية', 'Qty') }}</th>
                  <th [class]="tableThCls">{{ app.t('سعر التكلفة', 'Unit Cost') }}</th>
                  <th [class]="tableThCls">{{ app.t('التشغيلة / الصلاحية', 'Batch / Expiry') }}</th>
                  <th [class]="tableThCls">{{ app.t('الإجمالي', 'Line Total') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (it of pur.items; track $index) {
                  <tr>
                    <td [class]="tableTdCls + ' font-semibold'">{{ it.nameAr }}</td>
                    <td [class]="tableTdCls + ' font-mono font-bold'">{{ it.qty }}</td>
                    <td [class]="tableTdCls + ' font-mono'">{{ fmtMoney(it.unitCost) }}</td>
                    <td [class]="tableTdCls + ' font-mono text-xs'">
                      <div>{{ it.batchNumber }} · {{ it.expiryDate }}</div>
                      <app-shelf-life-badge [productionDate]="it.productionDate || ''" [expiryDate]="it.expiryDate" [compact]="true" />
                    </td>
                    <td [class]="tableTdCls + ' font-mono font-bold'">{{ fmtMoney(it.qty * it.unitCost) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div class="rounded-lg bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] p-3">
              <div class="text-[#737686]">{{ app.t('الخصم', 'Discount') }}</div>
              <div class="font-mono font-bold text-[#BA1A1A] mt-0.5">-{{ fmtMoney(purDiscountAmount(pur)) }}</div>
            </div>
            <div class="rounded-lg bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] p-3">
              <div class="text-[#737686]">{{ app.t('الضريبة', 'Tax') }}</div>
              <div class="font-mono font-bold mt-0.5">{{ fmtMoney(pur.taxAmount || 0) }}</div>
            </div>
            <div class="rounded-lg bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] p-3">
              <div class="text-[#737686]">{{ app.t('المدفوع', 'Paid') }}</div>
              <div class="font-mono font-bold text-[#0F7A43] mt-0.5">{{ fmtMoney(pur.paidAmount) }}</div>
            </div>
            <div class="rounded-lg bg-[#0057D9]/10 p-3">
              <div class="text-[#0057D9] dark:text-[#60A5FA]">{{ app.t('الإجمالي النهائي', 'Total') }}</div>
              <div class="font-mono font-extrabold text-[#0057D9] dark:text-[#60A5FA] mt-0.5">{{ fmtMoney(pur.totalCost) }}</div>
            </div>
          </div>
        </div>
      }
      <div footer class="flex items-center gap-2">
        <button type="button" (click)="previewInv.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
        <button type="button" (click)="printPurchase(previewInv()!)" [class]="btnPrimaryCls">
          <lucide-icon name="Printer" [size]="15" />
          <span>{{ app.t('طباعة الفاتورة', 'Print Invoice') }}</span>
        </button>
      </div>
    </app-modal>

    <!-- Confirm Delete Modal -->
    <app-modal [open]="!!confirmDelete()" (closed)="confirmDelete.set(null)" [title]="app.t('تأكيد حذف فاتورة الشراء', 'Confirm Delete')" icon="Trash2" size="sm">
      @if (confirmDelete(); as p) {
        <p class="text-sm text-[#424654] dark:text-[#C3C6D7]">
          {{ app.t('هل أنت متأكد من حذف فاتورة الشراء', 'Delete purchase invoice') }} <strong class="font-mono">{{ p.number }}</strong>؟
        </p>
      }
      <div footer class="flex items-center gap-2">
        <button type="button" (click)="confirmDelete.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
        <button type="button" (click)="executeDelete()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete') }}</button>
      </div>
    </app-modal>
  `,
})
export class PurchasesComponent {
  readonly app = inject(AppStateService);
  private readonly printService = inject(PrintService);

  readonly mode = signal<'list' | 'form'>('list');
  readonly todayStr = todayISO();
  readonly search = signal('');
  readonly statusFilter = signal('all');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly editingId = signal<string | null>(null);
  readonly previewInv = signal<PurchaseInvoice | null>(null);
  readonly confirmDelete = signal<PurchaseInvoice | null>(null);
  readonly reviewOpen = signal(false);
  readonly heldModalOpen = signal(false);
  readonly submitted = signal(false);

  readonly supplierId = signal(this.app.state().suppliers[0]?.id || '');
  readonly supplierInvoiceRef = signal('');
  readonly discountPct = signal(0);
  readonly discountFixed = signal(0);
  readonly taxRate = signal(this.app.countryProfile().vatRate);
  readonly paymentMethod = signal('نقدي');
  readonly paidAmount = signal('');
  readonly notes = signal('');
  readonly lines = signal<DraftPurchaseLine[]>([]);
  readonly barcodeScan = signal('');
  readonly pickerProdId = signal('');
  readonly heldList = signal<HeldPurchase[]>(this.loadHeld());

  readonly paymentMethods = [
    { id: 'cash', label: 'نقدي', labelEn: 'Cash' },
    { id: 'card', label: 'شبكة', labelEn: 'Card' },
    { id: 'multi', label: 'متعدد', labelEn: 'Split' },
    { id: 'credit', label: 'آجل', labelEn: 'Credit' },
    { id: 'wallet', label: 'تحويل', labelEn: 'Transfer' },
  ];

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly btnDangerCls = btnDangerCls;
  readonly iconBtnCls = iconBtnCls;
  readonly iconBtnViewCls = iconBtnViewCls;
  readonly iconBtnEditCls = iconBtnEditCls;
  readonly iconBtnDangerCls = iconBtnDangerCls;
  readonly inputCls = inputCls;
  readonly inputErrorCls = inputErrorCls;
  readonly inputIconCls = inputIconCls;
  readonly labelCls = labelCls;
  readonly reqStarCls = reqStarCls;
  readonly fieldErrorCls = fieldErrorCls;

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const st = this.statusFilter();
    return this.app.state().purchases.filter((p) => {
      if (st !== 'all' && p.status !== st) return false;
      if (!q) return true;
      return (
        p.number.toLowerCase().includes(q) ||
        p.supplierName.toLowerCase().includes(q) ||
        (p.supplierInvoiceRef?.toLowerCase().includes(q) ?? false)
      );
    });
  });

  readonly pagedPurchases = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });

  readonly supplierPickerItems = computed<PickerItem[]>(() =>
    this.app.state().suppliers.map((s) => ({
      id: s.id,
      label: s.name,
      sublabel: s.contactPerson,
      meta: s.phone,
    }))
  );

  readonly productPickerItems = computed<PickerItem[]>(() =>
    this.app.state().products.map((p) => ({
      id: p.id,
      label: p.nameAr,
      sublabel: p.nameEn,
      barcode: p.barcode,
      extraCodes: [p.gtin || '', ...(p.extraBarcodes || []).map((b) => b.code)].filter(Boolean),
      badge: `${this.app.t('متاح', 'Qty')}: ${p.stock}`,
      meta: this.fmtMoney(p.buyPrice),
    }))
  );

  readonly purchaseLookupItems = computed<PickerItem[]>(() =>
    this.app.state().purchases.map((p) => ({
      id: p.id,
      label: p.number,
      sublabel: p.supplierName,
      badge: p.date,
      meta: this.fmtMoney(p.totalCost),
    }))
  );

  readonly totalCostSum = computed(() => this.filtered().reduce((s, p) => s + p.totalCost, 0));
  readonly totalPaidSum = computed(() => this.filtered().reduce((s, p) => s + p.paidAmount, 0));
  readonly totalRemainingSum = computed(() => Math.max(0, this.totalCostSum() - this.totalPaidSum()));
  readonly totalLineQty = computed(() => this.lines().reduce((s, l) => s + (l.qty || 0), 0));

  readonly summary = computed(() => {
    const subtotal = this.lines().reduce((s, l) => s + (l.qty || 0) * (l.unitCost || 0), 0);
    const discountAmount = Math.min(subtotal, Math.max(0, this.discountFixed()));
    const taxable = Math.max(0, subtotal - discountAmount);
    const taxAmount = (taxable * Math.max(0, this.taxRate())) / 100;
    const grandTotal = Math.max(0, taxable + taxAmount);
    const isCredit = this.paymentMethod() === 'آجل';
    const paid =
      this.paidAmount().trim() === ''
        ? isCredit
          ? 0
          : grandTotal
        : Math.min(grandTotal, Math.max(0, parseFloat(this.paidAmount()) || 0));
    return { subtotal, discountAmount, taxAmount, grandTotal, paid, remaining: Math.max(0, grandTotal - paid) };
  });

  readonly reportHeaders = computed(() => [
    this.app.t('رقم الفاتورة', 'Invoice #'),
    this.app.t('المورد', 'Supplier'),
    this.app.t('التاريخ', 'Date'),
    this.app.t('عدد الأصناف', 'Items'),
    this.app.t('الخصم', 'Discount'),
    this.app.t('الضريبة', 'Tax'),
    this.app.t('الإجمالي', 'Total'),
    this.app.t('المدفوع', 'Paid'),
    this.app.t('الحالة', 'Status'),
  ]);

  readonly exportRows = computed(() =>
    this.filtered().map((p) => [p.number, p.supplierName, p.date, p.items.length, this.purDiscountAmount(p), p.taxAmount || 0, p.totalCost, p.paidAmount, p.status])
  );

  readonly printKpis = computed(() => [
    { label: this.app.t('عدد الفواتير', 'Invoices'), value: String(this.filtered().length) },
    { label: this.app.t('الإجمالي', 'Total'), value: this.fmtMoney(this.totalCostSum()) },
    { label: this.app.t('المدفوع', 'Paid'), value: this.fmtMoney(this.totalPaidSum()) },
    { label: this.app.t('المتبقي', 'Remaining'), value: this.fmtMoney(this.totalRemainingSum()) },
  ]);

  private loadHeld(): HeldPurchase[] {
    try {
      const raw = localStorage.getItem(HELD_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private saveHeld(list: HeldPurchase[]): void {
    this.heldList.set(list);
    try {
      localStorage.setItem(HELD_KEY, JSON.stringify(list));
    } catch {
      // ignore storage errors
    }
  }

  prodName(id: string): string {
    return this.app.state().products.find((p) => p.id === id)?.nameAr || id;
  }

  prodBarcode(id: string): string {
    return this.app.state().products.find((p) => p.id === id)?.barcode || '';
  }

  supplierNameById(id: string): string {
    return this.app.state().suppliers.find((s) => s.id === id)?.name || '';
  }

  purDiscountAmount(p: PurchaseInvoice): number {
    const sub = p.subtotal ?? p.items.reduce((s, i) => s + i.qty * i.unitCost, 0);
    const d = p.discount || 0;
    return p.discountType === 'percent' ? (sub * d) / 100 : d;
  }

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  isLineDateInvalid(line: DraftPurchaseLine): boolean {
    if (!line.expiryDate || !line.productionDate) return false;
    return !calcShelfLife(line.productionDate, line.expiryDate, this.app.lang()).valid;
  }

  onDiscPctChange(pct: number): void {
    const sub = this.lines().reduce((s, l) => s + (l.qty || 0) * (l.unitCost || 0), 0);
    const safePct = Math.min(100, Math.max(0, pct));
    this.discountPct.set(safePct);
    this.discountFixed.set(Number(((sub * safePct) / 100).toFixed(2)));
  }

  onDiscFixedChange(amt: number): void {
    const sub = this.lines().reduce((s, l) => s + (l.qty || 0) * (l.unitCost || 0), 0);
    const safeAmt = Math.min(sub, Math.max(0, amt));
    this.discountFixed.set(safeAmt);
    this.discountPct.set(sub > 0 ? Number(((safeAmt / sub) * 100).toFixed(2)) : 0);
  }

  selectPaymentMethod(label: string): void {
    this.paymentMethod.set(label);
    if (label === 'آجل') {
      this.paidAmount.set('0');
    } else if (this.paidAmount() === '0') {
      this.paidAmount.set('');
    }
  }

  addProductById(productId: string): void {
    const prod = this.app.state().products.find((p) => p.id === productId);
    if (!prod) return;
    const existingIdx = this.lines().findIndex((l) => l.productId === prod.id);
    if (existingIdx >= 0) {
      this.lines.update((list) =>
        list.map((l, i) => (i === existingIdx ? { ...l, qty: l.qty + 1 } : l))
      );
      this.app.notify(this.app.t(`تم زيادة كمية ${prod.nameAr}`, `Incremented qty for ${prod.nameEn}`), 'info');
      return;
    }
    this.lines.update((list) => [
      ...list,
      {
        id: uid('pl'),
        productId: prod.id,
        qty: 10,
        unitCost: prod.buyPrice || 10,
        batchNumber: 'B-NEW-26',
        productionDate: todayISO(-60),
        expiryDate: todayISO(540),
      },
    ]);
  }

  handleBarcodeScan(): void {
    const code = this.barcodeScan().trim().toLowerCase();
    if (!code) return;
    const found = this.app.state().products.find(
      (p) =>
        p.barcode.toLowerCase() === code ||
        (p.gtin?.toLowerCase() === code) ||
        (p.extraBarcodes?.some((b) => b.code.toLowerCase() === code) ?? false) ||
        p.nameAr.toLowerCase().includes(code) ||
        p.nameEn.toLowerCase().includes(code)
    );
    if (found) {
      this.addProductById(found.id);
      this.barcodeScan.set('');
    } else {
      this.app.notify(this.app.t('لم يتم العثور على صنف بهذا الباركود', 'No product matches this barcode'), 'warning');
    }
  }

  onPickerAdd(item: PickerItem | null): void {
    if (!item) return;
    this.addProductById(item.id);
    this.pickerProdId.set('');
  }

  removeLine(idx: number): void {
    this.lines.update((prev) => prev.filter((_, i) => i !== idx));
  }

  updateLine<K extends keyof DraftPurchaseLine>(idx: number, key: K, val: DraftPurchaseLine[K]): void {
    this.lines.update((prev) => prev.map((l, i) => (i === idx ? { ...l, [key]: val } : l)));
  }

  openNew(): void {
    this.editingId.set(null);
    this.supplierId.set(this.app.state().suppliers[0]?.id || '');
    this.supplierInvoiceRef.set('');
    this.discountPct.set(0);
    this.discountFixed.set(0);
    this.taxRate.set(this.app.countryProfile().vatRate);
    this.paymentMethod.set('نقدي');
    this.paidAmount.set('');
    this.notes.set('');
    this.lines.set([]);
    this.submitted.set(false);
    this.mode.set('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  openEdit(pur: PurchaseInvoice): void {
    this.editingId.set(pur.id);
    this.supplierId.set(pur.supplierId);
    this.supplierInvoiceRef.set(pur.supplierInvoiceRef || '');
    const sub = pur.subtotal ?? pur.items.reduce((s, i) => s + i.qty * i.unitCost, 0);
    const fixed = this.purDiscountAmount(pur);
    this.discountFixed.set(fixed);
    this.discountPct.set(sub > 0 ? Number(((fixed / sub) * 100).toFixed(2)) : 0);
    this.taxRate.set(pur.taxRate ?? this.app.countryProfile().vatRate);
    this.paymentMethod.set(pur.paymentMethod || 'نقدي');
    this.paidAmount.set(String(pur.paidAmount));
    this.notes.set(pur.notes || '');
    this.lines.set(
      pur.items.map((it) => ({
        id: uid('pl'),
        productId: it.productId,
        qty: it.qty,
        unitCost: it.unitCost,
        batchNumber: it.batchNumber,
        productionDate: it.productionDate || todayISO(-90),
        expiryDate: it.expiryDate,
      }))
    );
    this.submitted.set(false);
    this.mode.set('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelForm(): void {
    this.reviewOpen.set(false);
    this.mode.set('list');
  }

  clearDraft(): void {
    this.lines.set([]);
    this.discountPct.set(0);
    this.discountFixed.set(0);
    this.paidAmount.set('');
    this.notes.set('');
    this.supplierInvoiceRef.set('');
  }

  holdCurrent(): void {
    if (this.lines().length === 0) return;
    const draft: HeldPurchase = {
      id: uid('hp'),
      label: `${this.supplierNameById(this.supplierId()) || this.app.t('مورد غير محدد', 'No supplier')} — ${this.fmtMoney(this.summary().grandTotal)}`,
      createdAt: `${todayISO()}`,
      supplierId: this.supplierId(),
      supplierInvoiceRef: this.supplierInvoiceRef(),
      discountPct: this.discountPct(),
      discountFixed: this.discountFixed(),
      taxRate: this.taxRate(),
      paymentMethod: this.paymentMethod(),
      notes: this.notes(),
      lines: [...this.lines()],
    };
    this.saveHeld([draft, ...this.heldList()]);
    this.clearDraft();
    this.app.notify(this.app.t('تم تعليق فاتورة الشراء بنجاح', 'Purchase invoice held'), 'info');
  }

  resumeHeld(h: HeldPurchase): void {
    this.supplierId.set(h.supplierId);
    this.supplierInvoiceRef.set(h.supplierInvoiceRef);
    this.discountPct.set(h.discountPct);
    this.discountFixed.set(h.discountFixed);
    this.taxRate.set(h.taxRate);
    this.paymentMethod.set(h.paymentMethod);
    this.notes.set(h.notes);
    this.lines.set([...h.lines]);
    this.saveHeld(this.heldList().filter((x) => x.id !== h.id));
    this.heldModalOpen.set(false);
  }

  deleteHeld(id: string): void {
    this.saveHeld(this.heldList().filter((x) => x.id !== id));
  }

  openReview(): void {
    this.submitted.set(true);
    if (!this.supplierId() || this.lines().length === 0) {
      this.app.notify(this.app.t('يرجى اختيار المورد وإضافة صنف واحد على الأقل', 'Select a supplier and add at least one item'), 'warning');
      return;
    }
    const invalidDate = this.lines().some((l) => this.isLineDateInvalid(l));
    if (invalidDate) {
      this.app.notify(this.app.t('يوجد صنف بتاريخ انتهاء أقدم من تاريخ الإنتاج', 'One or more items have invalid expiry date'), 'warning');
      return;
    }
    this.reviewOpen.set(true);
  }

  submitPurchase(): void {
    const prods = this.app.state().products;
    const items = this.lines()
      .filter((l) => l.qty > 0)
      .map((l) => ({
        productId: l.productId,
        nameAr: prods.find((p) => p.id === l.productId)?.nameAr || l.productId,
        qty: l.qty,
        unitCost: Math.max(0.01, l.unitCost),
        batchNumber: l.batchNumber || 'B-26',
        productionDate: l.productionDate,
        expiryDate: l.expiryDate || todayISO(365),
      }));
    if (items.length === 0) return;

    const sum = this.summary();
    const payload = {
      supplierId: this.supplierId(),
      supplierInvoiceRef: this.supplierInvoiceRef(),
      items,
      subtotal: sum.subtotal,
      discount: this.discountFixed(),
      discountType: 'fixed' as const,
      taxRate: this.taxRate(),
      taxAmount: sum.taxAmount,
      paidAmount: sum.paid,
      paymentMethod: this.paymentMethod(),
      notes: this.notes(),
    };

    const eid = this.editingId();
    if (eid) this.app.updatePurchase(eid, payload);
    else this.app.createPurchase(payload);

    this.reviewOpen.set(false);
    this.submitted.set(false);
    this.mode.set('list');
  }

  executeDelete(): void {
    const t = this.confirmDelete();
    if (t) this.app.deletePurchase(t.id);
    this.confirmDelete.set(null);
  }

  printPurchase(pur: PurchaseInvoice): void {
    this.printService.printReport({
      title: this.app.t(`فاتورة شراء رقم ${pur.number}`, `Purchase Invoice ${pur.number}`),
      subtitle: `${pur.supplierName} · ${pur.date}`,
      kpis: [
        { label: this.app.t('الخصم', 'Discount'), value: this.fmtMoney(this.purDiscountAmount(pur)) },
        { label: this.app.t('الضريبة', 'Tax'), value: this.fmtMoney(pur.taxAmount || 0) },
        { label: this.app.t('الإجمالي', 'Total'), value: this.fmtMoney(pur.totalCost) },
        { label: this.app.t('المدفوع', 'Paid'), value: this.fmtMoney(pur.paidAmount) },
      ],
      headers: [
        this.app.t('الصنف', 'Product'),
        this.app.t('الكمية', 'Qty'),
        this.app.t('التكلفة', 'Unit Cost'),
        this.app.t('التشغيلة', 'Batch'),
        this.app.t('الإنتاج', 'Production'),
        this.app.t('الانتهاء', 'Expiry'),
        this.app.t('الإجمالي', 'Total'),
      ],
      rows: pur.items.map((it) => [
        it.nameAr,
        it.qty,
        this.fmtMoney(it.unitCost),
        it.batchNumber,
        it.productionDate || '—',
        it.expiryDate,
        this.fmtMoney(it.qty * it.unitCost),
      ]),
    });
  }
}
