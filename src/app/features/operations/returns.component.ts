import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { ReturnRecord } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { PrintService } from '../../core/services/print.service';
import { formatMoney, uid } from '../../shared/utils/format';
import { EntityPickerComponent, PickerItem } from '../../shared/components/entity-picker.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import { PrintButtonComponent } from '../../shared/components/print-button.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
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

interface DraftReturnLine {
  id: string;
  productId: string;
  nameAr: string;
  soldQty: number;
  alreadyReturned: number;
  maxReturnable: number;
  qty: number;
  unitPrice: number;
}

@Component({
  selector: 'app-returns',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    LucideAngularModule,
    EntityPickerComponent,
    SearchLookupButtonComponent,
    PrintButtonComponent,
    EmptyStateComponent,
    KpiCardComponent,
    ModalComponent,
    PageHeaderComponent,
    PaginationComponent,
  ],
  template: `
    @if (mode() === 'list') {
      <div class="space-y-5">
        <app-page-header
          [title]="kind() === 'sale' ? app.t('مرتجعات المبيعات', 'Sales Returns') : app.t('مرتجعات المشتريات', 'Purchase Returns')"
          [subtitle]="kind() === 'sale' ? app.t('تسجيل مرتجعات متعددة الأصناف مع حساب الخصم والضريبة وإعادة الرصيد للمخزون', 'Multi-item sales returns with discount, tax, and live stock sync') : app.t('تسجيل مرتجعات الموردين متعددة الأصناف مع حساب الخصم والضريبة واسترداد القيمة للخزينة', 'Multi-item purchase returns with discount, tax, and treasury credit')"
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-print-button
              [title]="kind() === 'sale' ? app.t('تقرير مرتجعات المبيعات', 'Sales Returns Report') : app.t('تقرير مرتجعات المشتريات', 'Purchase Returns Report')"
              [headers]="reportHeaders()"
              [rows]="exportRows()"
              [showExcel]="true"
            />
            <button type="button" (click)="openNew()" [class]="btnPrimaryCls">
              <lucide-icon name="Plus" [size]="16" />
              <span>{{ app.t('تسجيل مرتجع جديد', 'New Return') }}</span>
            </button>
          </div>
        </app-page-header>

        <!-- KPI Strip -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <app-kpi-card [label]="app.t('عدد سندات المرتجع', 'Return Notes')" [value]="filtered().length" icon="Undo2" tone="blue" />
          <app-kpi-card [label]="app.t('إجمالي الكميات المرتجعة', 'Returned Units')" [value]="totalQty()" icon="Boxes" tone="amber" />
          <app-kpi-card [label]="app.t('إجمالي قيمة المرتجعات', 'Total Returned Value')" [value]="fmtMoney(totalValue())" icon="Banknote" tone="red" />
        </div>

        <!-- Search -->
        <div [class]="cardCls + ' p-4'">
          <div class="relative flex-1 max-w-lg">
            <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
              <lucide-icon name="Search" [size]="16" class="flex items-center" />
            </span>
            <input type="text" [ngModel]="search()" (ngModelChange)="search.set($event); page.set(1)" [placeholder]="app.t('بحث برقم السند أو الفاتورة أو الطرف...', 'Search return #, invoice, or party...')" [class]="inputIconCls + ' pe-11'" />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="returnLookupItems()"
                [title]="app.t('دليل البحث في المرتجعات', 'Browse Return Notes')"
                (picked)="search.set($event.label)"
              />
            </div>
          </div>
        </div>

        <!-- Table -->
        <div [class]="cardCls + ' overflow-hidden'">
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('رقم السند', 'Return #') }}</th>
                  <th [class]="tableThCls">{{ app.t('الفاتورة المرجعية', 'Ref Invoice') }}</th>
                  <th [class]="tableThCls">{{ kind() === 'sale' ? app.t('العميل', 'Customer') : app.t('المورد', 'Supplier') }}</th>
                  <th [class]="tableThCls">{{ app.t('الأصناف', 'Products') }}</th>
                  <th [class]="tableThCls">{{ app.t('الكمية', 'Qty') }}</th>
                  <th [class]="tableThCls">{{ app.t('القيمة النهائية', 'Amount') }}</th>
                  <th [class]="tableThCls">{{ app.t('السبب', 'Reason') }}</th>
                  <th [class]="tableThCls">{{ app.t('الإجراءات', 'Actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @if (filtered().length === 0) {
                  <tr><td colspan="8"><app-empty-state icon="Undo2" [title]="app.t('لا توجد مرتجعات مسجلة', 'No returns recorded')" /></td></tr>
                } @else {
                  @for (r of pagedReturns(); track r.id) {
                    <tr class="odd:bg-transparent even:bg-[#F8FAFD] dark:even:bg-[#191E2B]/40 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                      <td [class]="tableTdCls + ' font-mono font-extrabold text-[#0057D9] dark:text-[#60A5FA] whitespace-nowrap'">{{ r.number }}</td>
                      <td [class]="tableTdCls + ' font-mono text-xs whitespace-nowrap'">{{ r.refInvoiceNumber }}</td>
                      <td [class]="tableTdCls + ' font-bold whitespace-nowrap'">{{ r.partyName }}</td>
                      <td [class]="tableTdCls + ' whitespace-nowrap'">{{ r.productName }}</td>
                      <td [class]="tableTdCls + ' font-mono font-bold whitespace-nowrap'">{{ r.qty }}</td>
                      <td [class]="tableTdCls + ' font-mono font-extrabold text-[#BA1A1A] dark:text-[#FFB4AB] whitespace-nowrap'">{{ fmtMoney(r.amount) }}</td>
                      <td [class]="tableTdCls + ' text-xs text-[#737686] max-w-[180px] truncate'">{{ r.reason }}</td>
                      <td [class]="tableTdCls">
                        <div class="flex items-center gap-1.5 whitespace-nowrap">
                          <button type="button" (click)="previewRec.set(r)" [class]="iconBtnViewCls" [title]="app.t('معاينة', 'Preview')">
                            <lucide-icon name="Eye" [size]="15" />
                          </button>
                          <button type="button" (click)="openEdit(r)" [class]="iconBtnEditCls" [title]="app.t('تعديل', 'Edit')">
                            <lucide-icon name="Edit3" [size]="15" />
                          </button>
                          <button type="button" (click)="printReturn(r)" [class]="iconBtnCls" [title]="app.t('طباعة', 'Print')">
                            <lucide-icon name="Printer" [size]="15" />
                          </button>
                          <button type="button" (click)="confirmDelete.set(r)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')">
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
      </div>
    } @else {
      <!-- ===================== FULL-PAGE RETURN INVOICE STUDIO ===================== -->
      <div class="space-y-5 pb-10">
        <div class="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] rounded-2xl px-5 py-4 shadow-sm">
          <div class="flex items-center gap-3">
            <button
              type="button"
              (click)="mode.set('list')"
              class="w-10 h-10 rounded-xl border border-[#DFE2F3] dark:border-[#323747] bg-[#F6F8FE] dark:bg-[#1D2230] hover:bg-[#0057D9] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <lucide-icon [name]="app.lang() === 'ar' ? 'ArrowRight' : 'ArrowLeft'" [size]="18" />
            </button>
            <div>
              <h1 class="text-lg sm:text-xl font-extrabold text-[#0B1739] dark:text-white flex items-center gap-2">
                <lucide-icon name="Undo2" [size]="19" class="text-[#BA1A1A] dark:text-[#FFB4AB]" />
                <span>{{ editingId() ? app.t('تعديل سند المرتجع', 'Edit Return Note') : (kind() === 'sale' ? app.t('تسجيل مرتجع مبيعات جديد', 'New Sales Return') : app.t('تسجيل مرتجع مشتريات جديد', 'New Purchase Return')) }}</span>
              </h1>
              <p class="text-xs text-[#64748B] mt-0.5">{{ app.t('الحقول المعلّمة بـ (*) إجبارية', 'Fields marked with (*) are required') }}</p>
            </div>
          </div>
          <button type="button" (click)="mode.set('list')" [class]="btnSecondaryCls">
            <lucide-icon name="X" [size]="15" />
            <span>{{ app.t('العودة للسجل', 'Back to List') }}</span>
          </button>
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <!-- LEFT: Invoice Verification & Only Invoice Items (7 cols) -->
          <div class="xl:col-span-7 space-y-4">
            <div [class]="cardCls + ' p-4 space-y-3'">
              <h2 class="text-sm font-extrabold text-[#0B1739] dark:text-white flex items-center gap-2">
                <lucide-icon name="ShieldCheck" [size]="17" class="text-[#0057D9]" />
                {{ kind() === 'sale' ? app.t('اختر فاتورة البيع الأصلية (إلزامي)', 'Select Original Sale Invoice (Required)') : app.t('اختر فاتورة الشراء الأصلية (إلزامي)', 'Select Original Purchase Invoice (Required)') }}<span [class]="reqStarCls">*</span>
              </h2>
              <app-entity-picker
                [items]="invoicePickerItems()"
                [value]="selectedInvoiceId()"
                (valueChange)="onInvoiceSelected($event)"
                [placeholder]="app.t('ابحث برقم الفاتورة أو اسم العميل / المورد...', 'Search invoice # or party name...')"
                [popupTitle]="kind() === 'sale' ? app.t('اختيار فاتورة البيع للمرتجع', 'Select Sale Invoice') : app.t('اختيار فاتورة الشراء للمرتجع', 'Select Purchase Invoice')"
                [invalid]="submitted() && !refNum().trim()"
              />
              @if (submitted() && !refNum().trim()) {
                <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="13" /> {{ app.t('يجب اختيار فاتورة أصلية أولاً — لا يمكن إرجاع أصناف غير مسجلة بالفاتورة', 'Select an original invoice first') }}</p>
              }
              <p class="text-[11px] text-[#64748B]">
                {{ app.t('لضمان دقة الجرد، يظهر هنا فقط أصناف الفاتورة المختارة مع الحد الأقصى للكمية القابلة للإرجاع.', 'For inventory integrity, only items from the selected invoice appear with returnable quantity caps.') }}
              </p>
            </div>

            <div [class]="cardCls + ' overflow-hidden'">
              <div class="px-4 py-3 bg-[#F6F8FE] dark:bg-[#1B2233] border-b border-[#E3E7F5] dark:border-[#272C3B] flex items-center justify-between text-xs font-extrabold">
                <span>{{ app.t('أصناف الفاتورة المختارة القابلة للإرجاع', 'Verified Invoice Line Items') }} ({{ lines().length }})</span>
                @if (refNum()) {
                  <span class="font-mono text-[#0057D9]">{{ refNum() }}</span>
                }
              </div>
              @if (lines().length === 0) {
                <div class="py-14 text-center text-sm text-[#737686]">
                  {{ app.t('اختر فاتورة من الأعلى لعرض أصنافها والتحقق منها', 'Select an invoice above to load its items') }}
                </div>
              } @else {
                <div class="overflow-x-auto">
                  <table class="w-full text-xs">
                    <thead>
                      <tr>
                        <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                        <th [class]="tableThCls + ' text-center'">{{ app.t('الكمية بالفاتورة', 'Orig Qty') }}</th>
                        <th [class]="tableThCls + ' text-center'">{{ app.t('مرتجع سابقاً', 'Returned') }}</th>
                        <th [class]="tableThCls + ' text-center'">{{ app.t('المتاح للإرجاع', 'Max') }}</th>
                        <th [class]="tableThCls + ' text-center'">{{ app.t('كمية الإرجاع', 'Return Qty') }}</th>
                        <th [class]="tableThCls + ' text-end'">{{ app.t('السعر', 'Price') }}</th>
                        <th [class]="tableThCls + ' text-end'">{{ app.t('الإجمالي', 'Total') }}</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-[#EDEDF8] dark:divide-[#23293A]">
                      @for (line of lines(); track line.id; let idx = $index) {
                        <tr [class]="line.qty > 0 ? 'bg-[#BA1A1A]/[0.04]' : ''">
                          <td [class]="tableTdCls">
                            <div class="font-bold text-sm">{{ line.nameAr || prodName(line.productId) }}</div>
                            <div class="text-[11px] font-mono text-[#64748B]">{{ prodBarcode(line.productId) }}</div>
                          </td>
                          <td [class]="tableTdCls + ' text-center font-mono font-bold'">{{ line.soldQty }}</td>
                          <td [class]="tableTdCls + ' text-center font-mono text-[#BA1A1A]'">{{ line.alreadyReturned }}</td>
                          <td [class]="tableTdCls + ' text-center font-mono font-bold text-[#0F7A43]'">{{ line.maxReturnable }}</td>
                          <td [class]="tableTdCls + ' text-center'">
                            <input
                              type="number"
                              min="0"
                              [max]="line.maxReturnable"
                              [disabled]="line.maxReturnable <= 0"
                              [ngModel]="line.qty"
                              (ngModelChange)="updateReturnQty(idx, $event)"
                              [class]="inputCls + ' w-20 mx-auto py-1 text-xs font-mono text-center font-bold'"
                            />
                          </td>
                          <td [class]="tableTdCls + ' text-end font-mono'">{{ fmtMoney(line.unitPrice) }}</td>
                          <td [class]="tableTdCls + ' text-end font-mono font-extrabold text-[#BA1A1A]'">{{ fmtMoney(line.qty * line.unitPrice) }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
                @if (submitted() && activeReturnLines().length === 0) {
                  <p class="p-3 text-xs font-bold text-[#BA1A1A] border-t border-[#EDEDF8]">
                    {{ app.t('حدد كمية إرجاع (1 فأكثر) لصنف واحد على الأقل من الفاتورة', 'Set return quantity (>= 1) for at least one item') }}
                  </p>
                }
              }
            </div>
          </div>

          <!-- RIGHT: Summary Rail (5 cols) -->
          <div class="xl:col-span-5 xl:sticky xl:top-4">
            <div [class]="cardCls + ' overflow-hidden shadow-md'">
              <div class="px-5 py-3.5 bg-gradient-to-l from-[#BA1A1A] to-[#7F1D1D] text-white font-extrabold text-sm flex items-center gap-2">
                <lucide-icon name="Undo2" [size]="17" />
                {{ app.t('بيانات وملخص المرتجع', 'Return Details & Summary') }}
              </div>
              <div class="p-5 space-y-4">
                <div>
                  <label [class]="labelCls">{{ app.t('رقم الفاتورة المرجعية', 'Reference Invoice #') }}<span [class]="reqStarCls">*</span></label>
                  <input
                    type="text"
                    [ngModel]="refNum()"
                    (ngModelChange)="refNum.set($event)"
                    [class]="inputCls + ' font-mono' + (submitted() && !refNum().trim() ? ' ' + inputErrorCls : '')"
                  />
                  @if (submitted() && !refNum().trim()) {
                    <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" /> {{ app.t('رقم الفاتورة المرجعية مطلوب', 'Reference invoice is required') }}</p>
                  }
                </div>

                <div>
                  <label [class]="labelCls">{{ kind() === 'sale' ? app.t('العميل', 'Customer') : app.t('المورد', 'Supplier') }}<span [class]="reqStarCls">*</span></label>
                  <app-entity-picker
                    [items]="partyPickerItems()"
                    [value]="selectedPartyId()"
                    (itemSelected)="onPartySelected($event)"
                    [placeholder]="kind() === 'sale' ? app.t('اختر العميل...', 'Select customer...') : app.t('اختر المورد...', 'Select supplier...')"
                    [invalid]="submitted() && !party().trim()"
                  />
                  @if (submitted() && !party().trim()) {
                    <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" /> {{ app.t('يرجى تحديد اسم الطرف', 'Party is required') }}</p>
                  }
                </div>

                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label [class]="labelCls">{{ app.t('قيمة الخصم', 'Discount') }}</label>
                    <input type="number" min="0" step="0.5" [ngModel]="discount()" (ngModelChange)="discount.set(+$event || 0)" [class]="inputCls + ' font-mono font-bold'" />
                  </div>
                  <div>
                    <label [class]="labelCls">{{ app.t('الضريبة %', 'VAT %') }}</label>
                    <input type="number" min="0" max="30" step="0.5" [ngModel]="taxRate()" (ngModelChange)="taxRate.set(+$event || 0)" [class]="inputCls + ' font-mono font-bold'" />
                  </div>
                </div>

                <div>
                  <label [class]="labelCls">{{ app.t('سبب الإرجاع', 'Return Reason') }}<span [class]="reqStarCls">*</span></label>
                  <textarea
                    rows="2"
                    [ngModel]="reason()"
                    (ngModelChange)="reason.set($event)"
                    [placeholder]="app.t('مثال: قرب انتهاء الصلاحية / تلف عبوة', 'e.g. Near expiry / damaged package')"
                    [class]="inputCls + (submitted() && !reason().trim() ? ' ' + inputErrorCls : '')"
                  ></textarea>
                  @if (submitted() && !reason().trim()) {
                    <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" /> {{ app.t('سبب الإرجاع مطلوب', 'Return reason is required') }}</p>
                  }
                </div>

                <div class="rounded-xl bg-[#F6F8FE] dark:bg-[#0F131D] border border-[#E3E7F5] dark:border-[#272C3B] p-4 space-y-2 text-xs">
                  <div class="flex justify-between"><span class="text-[#64748B]">{{ app.t('المجموع الفرعي', 'Subtotal') }}</span><span class="font-mono font-bold">{{ fmtMoney(summary().subtotal) }}</span></div>
                  <div class="flex justify-between"><span class="text-[#64748B]">{{ app.t('الخصم', 'Discount') }}</span><span class="font-mono font-bold text-[#BA1A1A]">-{{ fmtMoney(summary().discount) }}</span></div>
                  <div class="flex justify-between"><span class="text-[#64748B]">{{ app.t('الضريبة', 'VAT') }}</span><span class="font-mono font-bold">{{ fmtMoney(summary().taxAmount) }}</span></div>
                  <div class="flex justify-between pt-2 border-t border-dashed border-[#CBD5E1] text-base font-extrabold">
                    <span>{{ app.t('صافي المرتجع', 'Return Total') }}</span>
                    <span class="font-mono text-[#BA1A1A] dark:text-[#FFB4AB]">{{ fmtMoney(summary().grandTotal) }}</span>
                  </div>
                </div>

                <button type="button" (click)="submit()" [class]="btnDangerCls + ' w-full py-3 rounded-xl text-sm font-extrabold'">
                  <lucide-icon name="Save" [size]="16" />
                  <span>{{ editingId() ? app.t('حفظ التعديلات', 'Update Return') : app.t('اعتماد وحفظ المرتجع', 'Save Return Note') }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Preview Return Modal -->
    <app-modal [open]="!!previewRec()" (closed)="previewRec.set(null)" [title]="previewRec() ? app.t('معاينة سند المرتجع ', 'Return Preview ') + previewRec()!.number : ''" [subtitle]="previewRec()?.partyName || ''" icon="Undo2" size="md">
      @if (previewRec(); as r) {
        <div class="space-y-4">
          <div class="grid grid-cols-2 gap-3 text-xs">
            <div class="rounded-lg bg-white dark:bg-[#161B26] border border-[#DFE2F3] p-3"><div class="text-[#737686]">{{ app.t('الفاتورة المرجعية', 'Ref Invoice') }}</div><div class="font-mono font-bold mt-0.5">{{ r.refInvoiceNumber }}</div></div>
            <div class="rounded-lg bg-white dark:bg-[#161B26] border border-[#DFE2F3] p-3"><div class="text-[#737686]">{{ app.t('التاريخ', 'Date') }}</div><div class="font-mono font-bold mt-0.5">{{ r.date }}</div></div>
          </div>
          <div class="overflow-x-auto border border-[#DFE2F3] dark:border-[#272C3B] rounded-xl bg-white dark:bg-[#161B26]">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('الكمية', 'Qty') }}</th>
                  <th [class]="tableThCls">{{ app.t('السعر', 'Unit Price') }}</th>
                  <th [class]="tableThCls">{{ app.t('الإجمالي', 'Total') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (it of (r.items?.length ? r.items : [{ productId: r.productId, nameAr: r.productName, qty: r.qty, unitPrice: r.amount / Math.max(1, r.qty) }]); track $index) {
                  <tr>
                    <td [class]="tableTdCls + ' font-semibold'">{{ it.nameAr }}</td>
                    <td [class]="tableTdCls + ' font-mono font-bold'">{{ it.qty }}</td>
                    <td [class]="tableTdCls + ' font-mono'">{{ fmtMoney(it.unitPrice) }}</td>
                    <td [class]="tableTdCls + ' font-mono font-bold'">{{ fmtMoney(it.qty * it.unitPrice) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="flex justify-between text-xs pt-1">
            <span class="text-[#737686]">{{ app.t('السبب:', 'Reason:') }} <strong>{{ r.reason }}</strong></span>
            <span class="font-mono font-extrabold text-sm text-[#BA1A1A]">{{ fmtMoney(r.amount) }}</span>
          </div>
        </div>
      }
      <div footer class="flex items-center gap-2">
        <button type="button" (click)="previewRec.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
        <button type="button" (click)="printReturn(previewRec()!)" [class]="btnPrimaryCls">
          <lucide-icon name="Printer" [size]="15" />
          <span>{{ app.t('طباعة السند', 'Print') }}</span>
        </button>
      </div>
    </app-modal>

    <!-- Confirm Delete Modal -->
    <app-modal [open]="!!confirmDelete()" (closed)="confirmDelete.set(null)" [title]="app.t('تأكيد حذف سند المرتجع', 'Confirm Delete')" icon="Trash2" size="sm">
      @if (confirmDelete(); as r) {
        <p class="text-sm text-[#424654] dark:text-[#C3C6D7]">
          {{ app.t('هل أنت متأكد من حذف سند المرتجع', 'Delete return note') }} <strong class="font-mono">{{ r.number }}</strong>؟
        </p>
      }
      <div footer class="flex items-center gap-2">
        <button type="button" (click)="confirmDelete.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
        <button type="button" (click)="executeDelete()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete') }}</button>
      </div>
    </app-modal>
  `,
})
export class ReturnsComponent implements OnInit {
  readonly Math = Math;
  readonly app = inject(AppStateService);
  private readonly route = inject(ActivatedRoute);
  private readonly printService = inject(PrintService);

  readonly mode = signal<'list' | 'form'>('list');
  readonly kind = signal<'sale' | 'purchase'>('sale');
  readonly search = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly editingId = signal<string | null>(null);
  readonly previewRec = signal<ReturnRecord | null>(null);
  readonly confirmDelete = signal<ReturnRecord | null>(null);
  readonly submitted = signal(false);

  readonly selectedInvoiceId = signal('');
  readonly refNum = signal('');
  readonly party = signal('');
  readonly selectedPartyId = signal('');
  readonly discount = signal(0);
  readonly taxRate = signal(0);
  readonly reason = signal('');
  readonly lines = signal<DraftReturnLine[]>([]);
  readonly barcodeScan = signal('');
  readonly pickerProdId = signal('');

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
    return this.app
      .state()
      .returns.filter((r) => r.kind === this.kind())
      .filter((r) => !q || r.number.toLowerCase().includes(q) || r.refInvoiceNumber.toLowerCase().includes(q) || r.partyName.toLowerCase().includes(q) || r.productName.toLowerCase().includes(q));
  });

  readonly pagedReturns = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });

  readonly activeReturnLines = computed(() => this.lines().filter((l) => l.qty > 0));

  readonly invoicePickerItems = computed<PickerItem[]>(() => {
    if (this.kind() === 'sale') {
      return this.app.state().sales.map((inv) => ({
        id: inv.id,
        label: inv.number,
        sublabel: `${inv.customerName} · ${inv.date}`,
        badge: `${inv.items.length} ${this.app.t('أصناف', 'items')}`,
        meta: this.fmtMoney(inv.total),
      }));
    }
    return this.app.state().purchases.map((inv) => ({
      id: inv.id,
      label: inv.number,
      sublabel: `${inv.supplierName} · ${inv.date}`,
      badge: `${inv.items.length} ${this.app.t('أصناف', 'items')}`,
      meta: this.fmtMoney(inv.totalCost),
    }));
  });

  readonly productPickerItems = computed<PickerItem[]>(() =>
    this.app.state().products.map((p) => ({
      id: p.id,
      label: p.nameAr,
      sublabel: p.nameEn,
      barcode: p.barcode,
      extraCodes: [p.gtin || '', ...(p.extraBarcodes || []).map((b) => b.code)].filter(Boolean),
      meta: this.fmtMoney(this.kind() === 'sale' ? p.sellPrice : p.buyPrice),
    }))
  );

  readonly partyPickerItems = computed<PickerItem[]>(() => {
    if (this.kind() === 'sale') {
      return this.app.state().customers.map((c) => ({ id: c.id, label: c.name, sublabel: c.phone }));
    }
    return this.app.state().suppliers.map((s) => ({ id: s.id, label: s.name, sublabel: s.phone }));
  });

  readonly returnLookupItems = computed<PickerItem[]>(() =>
    this.filtered().map((r) => ({ id: r.id, label: r.number, sublabel: r.partyName, badge: r.refInvoiceNumber, meta: this.fmtMoney(r.amount) }))
  );

  readonly reportHeaders = computed(() => [
    this.app.t('رقم السند', 'Return #'),
    this.app.t('الفاتورة المرجعية', 'Ref Invoice'),
    this.app.t('الطرف', 'Party'),
    this.app.t('الأصناف', 'Products'),
    this.app.t('الكمية', 'Qty'),
    this.app.t('القيمة', 'Amount'),
    this.app.t('السبب', 'Reason'),
  ]);

  readonly exportRows = computed(() =>
    this.filtered().map((r) => [r.number, r.refInvoiceNumber, r.partyName, r.productName, r.qty, r.amount, r.reason])
  );

  readonly totalQty = computed(() => this.filtered().reduce((s, r) => s + r.qty, 0));
  readonly totalValue = computed(() => this.filtered().reduce((s, r) => s + r.amount, 0));

  readonly summary = computed(() => {
    const subtotal = this.lines().reduce((s, l) => s + (l.qty || 0) * (l.unitPrice || 0), 0);
    const discount = Math.max(0, Math.min(subtotal, this.discount()));
    const taxAmount = ((subtotal - discount) * Math.max(0, this.taxRate())) / 100;
    return { subtotal, discount, taxAmount, grandTotal: Math.max(0, subtotal - discount + taxAmount) };
  });

  ngOnInit(): void {
    this.route.data.subscribe((d) => {
      this.kind.set(d['kind'] === 'purchase' ? 'purchase' : 'sale');
    });
  }

  prodName(id: string): string {
    return this.app.state().products.find((p) => p.id === id)?.nameAr || id;
  }

  prodBarcode(id: string): string {
    return this.app.state().products.find((p) => p.id === id)?.barcode || '';
  }

  onPartySelected(item: PickerItem | null): void {
    this.selectedPartyId.set(item?.id || '');
    this.party.set(item?.label || '');
  }

  onInvoiceSelected(invId: string): void {
    this.selectedInvoiceId.set(invId);
    if (!invId) {
      this.refNum.set('');
      this.lines.set([]);
      return;
    }
    const s = this.app.state();
    if (this.kind() === 'sale') {
      const inv = s.sales.find((x) => x.id === invId);
      if (!inv) return;
      this.refNum.set(inv.number);
      this.party.set(inv.customerName);
      this.selectedPartyId.set(inv.customerId);
      const prevReturns = s.returns.filter((r) => r.kind === 'sale' && r.refInvoiceNumber === inv.number && r.id !== this.editingId());
      this.lines.set(
        inv.items.map((it) => {
          const alreadyReturned = prevReturns.reduce((sum, r) => {
            if (r.items?.length) return sum + r.items.filter((x) => x.productId === it.productId).reduce((a, b) => a + b.qty, 0);
            return sum + (r.productId === it.productId ? r.qty : 0);
          }, 0);
          const maxReturnable = Math.max(0, it.qty - alreadyReturned);
          return {
            id: uid('rl'),
            productId: it.productId,
            nameAr: it.nameAr,
            soldQty: it.qty,
            alreadyReturned,
            maxReturnable,
            qty: 0,
            unitPrice: it.unitPrice,
          };
        })
      );
    } else {
      const inv = s.purchases.find((x) => x.id === invId);
      if (!inv) return;
      this.refNum.set(inv.number);
      this.party.set(inv.supplierName);
      this.selectedPartyId.set(inv.supplierId);
      const prevReturns = s.returns.filter((r) => r.kind === 'purchase' && r.refInvoiceNumber === inv.number && r.id !== this.editingId());
      this.lines.set(
        inv.items.map((it) => {
          const alreadyReturned = prevReturns.reduce((sum, r) => {
            if (r.items?.length) return sum + r.items.filter((x) => x.productId === it.productId).reduce((a, b) => a + b.qty, 0);
            return sum + (r.productId === it.productId ? r.qty : 0);
          }, 0);
          const maxReturnable = Math.max(0, it.qty - alreadyReturned);
          return {
            id: uid('rl'),
            productId: it.productId,
            nameAr: it.nameAr,
            soldQty: it.qty,
            alreadyReturned,
            maxReturnable,
            qty: 0,
            unitPrice: it.unitCost,
          };
        })
      );
    }
  }

  updateReturnQty(idx: number, raw: number | string): void {
    this.lines.update((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        const val = Math.max(0, Math.min(l.maxReturnable, parseInt(String(raw), 10) || 0));
        return { ...l, qty: val };
      })
    );
  }

  openNew(): void {
    this.editingId.set(null);
    this.selectedInvoiceId.set('');
    this.refNum.set('');
    this.selectedPartyId.set('');
    this.party.set('');
    this.discount.set(0);
    this.taxRate.set(this.app.countryProfile().vatRate);
    this.reason.set('');
    this.lines.set([]);
    this.submitted.set(false);
    this.mode.set('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  openEdit(r: ReturnRecord): void {
    this.editingId.set(r.id);
    this.refNum.set(r.refInvoiceNumber);
    this.party.set(r.partyName);
    this.selectedPartyId.set('');
    const s = this.app.state();
    const matchedInv = this.kind() === 'sale'
      ? s.sales.find((x) => x.number === r.refInvoiceNumber)
      : s.purchases.find((x) => x.number === r.refInvoiceNumber);
    this.selectedInvoiceId.set(matchedInv?.id || '');
    this.discount.set(r.discount || 0);
    this.taxRate.set(r.taxRate || 0);
    this.reason.set(r.reason);
    const items = r.items?.length
      ? r.items
      : [{ productId: r.productId, nameAr: r.productName, qty: r.qty, unitPrice: r.amount / Math.max(1, r.qty) }];
    this.lines.set(
      items.map((i) => ({
        id: uid('rl'),
        productId: i.productId,
        nameAr: i.nameAr,
        soldQty: i.qty,
        alreadyReturned: 0,
        maxReturnable: Math.max(i.qty, 1),
        qty: i.qty,
        unitPrice: i.unitPrice,
      }))
    );
    this.submitted.set(false);
    this.mode.set('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  removeLine(idx: number): void {
    this.lines.update((prev) => prev.filter((_, i) => i !== idx));
  }

  updateLine<K extends keyof DraftReturnLine>(idx: number, key: K, val: DraftReturnLine[K]): void {
    this.lines.update((prev) => prev.map((l, i) => (i === idx ? { ...l, [key]: val } : l)));
  }

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  submit(): void {
    this.submitted.set(true);
    const active = this.lines().filter((l) => l.qty > 0);
    if (!this.refNum().trim() || !this.party().trim() || !this.reason().trim() || active.length === 0) {
      this.app.notify(this.app.t('يرجى اختيار الفاتورة الأصلية وتحديد كمية إرجاع وسبب الإرجاع', 'Select original invoice, return quantities, and reason'), 'warning');
      return;
    }
    const prods = this.app.state().products;
    const items = active.map((l) => ({
      productId: l.productId,
      nameAr: l.nameAr || prods.find((p) => p.id === l.productId)?.nameAr || l.productId,
      qty: l.qty,
      unitPrice: l.unitPrice,
    }));
    const sum = this.summary();
    const payload = {
      kind: this.kind(),
      refInvoiceNumber: this.refNum().trim(),
      partyName: this.party().trim(),
      items,
      discount: sum.discount,
      taxRate: this.taxRate(),
      taxAmount: sum.taxAmount,
      reason: this.reason().trim(),
    };
    const eid = this.editingId();
    if (eid) this.app.updateReturn(eid, payload);
    else this.app.recordMultiReturn(payload);
    this.mode.set('list');
  }

  executeDelete(): void {
    const t = this.confirmDelete();
    if (t) this.app.deleteReturn(t.id);
    this.confirmDelete.set(null);
  }

  printReturn(r: ReturnRecord): void {
    const items = r.items?.length ? r.items : [{ productId: r.productId, nameAr: r.productName, qty: r.qty, unitPrice: r.amount / Math.max(1, r.qty) }];
    this.printService.printReport({
      title: this.app.t(`سند مرتجع رقم ${r.number}`, `Return Note ${r.number}`),
      subtitle: `${r.partyName} · ${r.refInvoiceNumber} · ${r.date}`,
      kpis: [
        { label: this.app.t('الخصم', 'Discount'), value: this.fmtMoney(r.discount || 0) },
        { label: this.app.t('الضريبة', 'Tax'), value: this.fmtMoney(r.taxAmount || 0) },
        { label: this.app.t('صافي المرتجع', 'Total'), value: this.fmtMoney(r.amount) },
      ],
      headers: [this.app.t('الصنف', 'Product'), this.app.t('الكمية', 'Qty'), this.app.t('سعر الوحدة', 'Unit Price'), this.app.t('الإجمالي', 'Total')],
      rows: items.map((it) => [it.nameAr, it.qty, this.fmtMoney(it.unitPrice), this.fmtMoney(it.qty * it.unitPrice)]),
    });
  }
}
