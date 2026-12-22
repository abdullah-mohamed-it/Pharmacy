import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { StockVoucher } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { PrintService } from '../../core/services/print.service';
import { formatMoney } from '../../shared/utils/format';
import { EntityPickerComponent, PickerItem } from '../../shared/components/entity-picker.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { PrintButtonComponent } from '../../shared/components/print-button.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  fieldErrorCls,
  iconBtnCls,
  iconBtnViewCls,
  inputCls,
  inputErrorCls,
  inputIconCls,
  labelCls,
  reqStarCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-stock-voucher',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    LucideAngularModule,
    EntityPickerComponent,
    KpiCardComponent,
    ModalComponent,
    PageHeaderComponent,
    PaginationComponent,
    PrintButtonComponent,
    SearchLookupButtonComponent,
  ],
  template: `
    <div class="space-y-5">
      <app-page-header [title]="meta().title" [subtitle]="meta().sub">
        <div actions class="flex items-center gap-2 flex-wrap">
          <app-print-button
            [title]="meta().title"
            [headers]="reportHeaders()"
            [rows]="exportRows()"
            [showExcel]="true"
          />
        </div>
      </app-page-header>

      <!-- KPI Strip -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <app-kpi-card
          [label]="app.t('إجمالي السندات المسجلة', 'Total Vouchers')"
          [value]="rows().length"
          icon="FileText"
          [tone]="kind() === 'damaged' ? 'red' : kind() === 'out' ? 'amber' : 'blue'"
        />
        <app-kpi-card
          [label]="app.t('إجمالي الوحدات', 'Total Units')"
          [value]="totalQty()"
          icon="Boxes"
          tone="cyan"
        />
        <app-kpi-card
          [label]="app.t('إجمالي القيمة بالتكلفة', 'Total Cost Value')"
          [value]="fmtMoney(totalValue())"
          icon="Banknote"
          [tone]="kind() === 'damaged' ? 'red' : 'green'"
        />
      </div>

      <!-- Professional Voucher Entry Card -->
      <div [class]="cardCls + ' overflow-hidden shadow-sm'">
        <div
          class="px-5 py-3.5 text-white flex items-center justify-between gap-2"
          [class]="kind() === 'damaged' ? 'bg-gradient-to-l from-[#7F1D1D] to-[#BA1A1A]' : kind() === 'out' ? 'bg-gradient-to-l from-[#92400E] to-[#D97706]' : 'bg-gradient-to-l from-[#061A4D] to-[#0047B3]'"
        >
          <div class="flex items-center gap-2 font-extrabold text-sm">
            <lucide-icon [name]="kind() === 'damaged' ? 'AlertTriangle' : kind() === 'out' ? 'PackageMinus' : 'PackagePlus'" [size]="18" />
            <span>{{ meta().formTitle }}</span>
          </div>
          <span class="text-[11px] text-white/80">{{ app.t('الحقول المعلّمة بـ (*) إجبارية', 'Fields marked (*) are required') }}</span>
        </div>

        <form (ngSubmit)="submit()" novalidate class="p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          <div class="md:col-span-5">
            <label [class]="labelCls">
              {{ app.t('الصنف (بحث أو مسح باركود)', 'Product (Search or Scan)') }}<span [class]="reqStarCls">*</span>
            </label>
            <app-entity-picker
              [items]="productPickerItems()"
              [value]="productId()"
              (valueChange)="productId.set($event)"
              [placeholder]="app.t('اختر الصنف أو امسح الباركود...', 'Select product or scan barcode...')"
              [popupTitle]="app.t('اختيار الصنف من المخزون', 'Select Inventory Product')"
              [allowBarcodeScan]="true"
              [invalid]="submitted() && !productId()"
            />
            @if (submitted() && !productId()) {
              <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" /> {{ app.t('يرجى اختيار الصنف', 'Product is required') }}</p>
            }
          </div>

          <div class="md:col-span-2">
            <label [class]="labelCls">
              {{ app.t('الكمية', 'Quantity') }}<span [class]="reqStarCls">*</span>
            </label>
            <input
              type="number"
              min="1"
              name="qty"
              [ngModel]="qty()"
              (ngModelChange)="qty.set($event)"
              [class]="inputCls + ' font-data font-bold text-center' + (submitted() && qtyInvalid() ? ' ' + inputErrorCls : '')"
            />
            @if (submitted() && qtyInvalid()) {
              <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" /> {{ app.t('أدخل كمية صحيحة (1 فأكثر)', 'Enter qty >= 1') }}</p>
            }
          </div>

          <div class="md:col-span-3">
            <label [class]="labelCls">
              {{ app.t('السبب / البيان', 'Reason / Notes') }}<span [class]="reqStarCls">*</span>
            </label>
            <input
              type="text"
              name="reason"
              [ngModel]="reason()"
              (ngModelChange)="reason.set($event)"
              [placeholder]="kind() === 'damaged' ? app.t('مثال: كسر أثناء الاستلام', 'e.g. Broken during delivery') : app.t('بيان حركة المخزون...', 'Voucher reason...')"
              [class]="inputCls + (submitted() && !reason().trim() ? ' ' + inputErrorCls : '')"
            />
            @if (submitted() && !reason().trim()) {
              <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" /> {{ app.t('سبب الحركة مطلوب', 'Reason is required') }}</p>
            }
          </div>

          <div class="md:col-span-2 md:pt-6">
            <button type="submit" [class]="btnPrimaryCls + ' w-full py-2.5'">
              <lucide-icon name="Save" [size]="15" />
              <span>{{ meta().btn }}</span>
            </button>
          </div>
        </form>
      </div>

      <!-- Search + History Table -->
      <div [class]="cardCls + ' overflow-hidden'">
        <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-sm font-extrabold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('سجل السندات السابقة', 'Voucher History') }}</h2>
            <p class="text-xs text-[#737686]">{{ filteredRows().length }} {{ app.t('سجل', 'records') }}</p>
          </div>
          <div class="relative sm:w-80">
            <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
              <lucide-icon name="Search" [size]="15" class="flex items-center" />
            </span>
            <input
              type="text"
              [ngModel]="search()"
              (ngModelChange)="search.set($event); page.set(1)"
              [placeholder]="app.t('بحث برقم السند أو اسم الصنف...', 'Search voucher # or product...')"
              [class]="inputIconCls + ' py-2 pe-11 text-xs'"
            />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="voucherLookupItems()"
                [title]="app.t('دليل البحث في السندات', 'Browse Vouchers')"
                (picked)="search.set($event.label); page.set(1)"
              />
            </div>
          </div>
        </div>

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
                <th [class]="tableThCls">{{ app.t('الإجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @if (pagedRows().length === 0) {
                <tr>
                  <td colspan="8" class="py-12 text-center text-xs text-[#737686]">
                    {{ app.t('لا توجد سندات مسجلة مطابقة للبحث', 'No vouchers found') }}
                  </td>
                </tr>
              } @else {
                @for (v of pagedRows(); track v.id) {
                  <tr class="odd:bg-transparent even:bg-[#F8FAFD] dark:even:bg-[#191E2B]/40 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls + ' font-data font-extrabold text-[#0057D9] dark:text-[#84CFFF] whitespace-nowrap'">{{ v.number }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs whitespace-nowrap'">{{ v.date }}</td>
                    <td [class]="tableTdCls + ' font-semibold whitespace-nowrap'">{{ v.productName }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold whitespace-nowrap'">{{ v.qty }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold whitespace-nowrap'">{{ fmtMoney(v.value) }}</td>
                    <td [class]="tableTdCls + ' text-xs text-[#737686] max-w-[200px] truncate'">{{ v.reason }}</td>
                    <td [class]="tableTdCls + ' text-xs whitespace-nowrap'">{{ v.createdBy }}</td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-1.5 whitespace-nowrap">
                        <button type="button" (click)="previewVoucher.set(v)" [class]="iconBtnViewCls" [title]="app.t('معاينة', 'Preview')">
                          <lucide-icon name="Eye" [size]="15" />
                        </button>
                        <button type="button" (click)="printVoucher(v)" [class]="iconBtnCls" [title]="app.t('طباعة', 'Print')">
                          <lucide-icon name="Printer" [size]="15" />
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
          [totalItems]="filteredRows().length"
          [page]="page()"
          [pageSize]="pageSize()"
          (pageChange)="page.set($event)"
          (pageSizeChange)="pageSize.set($event); page.set(1)"
        />
      </div>

      <!-- Preview Voucher Modal -->
      <app-modal
        [open]="!!previewVoucher()"
        (closed)="previewVoucher.set(null)"
        [title]="previewVoucher() ? app.t('معاينة السند المخزني ', 'Voucher Preview ') + previewVoucher()!.number : ''"
        [subtitle]="previewVoucher()?.productName || ''"
        icon="FileText"
        size="sm"
      >
        @if (previewVoucher(); as v) {
          <div class="space-y-3 text-xs">
            <div class="grid grid-cols-2 gap-2.5">
              <div class="rounded-lg bg-[#F4F6FC] dark:bg-[#0F131D] p-3">
                <div class="text-[#737686]">{{ app.t('التاريخ', 'Date') }}</div>
                <div class="font-data font-bold mt-0.5">{{ v.date }}</div>
              </div>
              <div class="rounded-lg bg-[#F4F6FC] dark:bg-[#0F131D] p-3">
                <div class="text-[#737686]">{{ app.t('الكمية', 'Quantity') }}</div>
                <div class="font-data font-extrabold mt-0.5">{{ v.qty }}</div>
              </div>
              <div class="rounded-lg bg-[#F4F6FC] dark:bg-[#0F131D] p-3">
                <div class="text-[#737686]">{{ app.t('التشغيلة', 'Batch') }}</div>
                <div class="font-data font-bold mt-0.5">{{ v.batchNumber || '—' }}</div>
              </div>
              <div class="rounded-lg bg-[#F4F6FC] dark:bg-[#0F131D] p-3">
                <div class="text-[#737686]">{{ app.t('القيمة بالتكلفة', 'Cost Value') }}</div>
                <div class="font-data font-extrabold text-[#0057D9] mt-0.5">{{ fmtMoney(v.value) }}</div>
              </div>
            </div>
            <div class="rounded-lg border border-[#DFE2F3] dark:border-[#272C3B] p-3">
              <div class="text-[#737686] mb-1">{{ app.t('السبب / البيان', 'Reason') }}</div>
              <div class="font-semibold text-[#191B23] dark:text-[#E1E2ED]">{{ v.reason }}</div>
            </div>
            <div class="text-[11px] text-[#737686]">{{ app.t('تم التسجيل بواسطة:', 'Recorded by:') }} <strong>{{ v.createdBy }}</strong></div>
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="previewVoucher.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          <button type="button" (click)="printVoucher(previewVoucher()!)" [class]="btnPrimaryCls">
            <lucide-icon name="Printer" [size]="15" />
            <span>{{ app.t('طباعة السند', 'Print') }}</span>
          </button>
        </div>
      </app-modal>
    </div>
  `,
})
export class StockVoucherComponent implements OnInit {
  readonly app = inject(AppStateService);
  private readonly route = inject(ActivatedRoute);
  private readonly printService = inject(PrintService);

  readonly kind = signal<'in' | 'out' | 'damaged'>('in');
  readonly productId = signal('');
  readonly qty = signal('1');
  readonly reason = signal('');
  readonly submitted = signal(false);
  readonly search = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly previewVoucher = signal<StockVoucher | null>(null);

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly iconBtnCls = iconBtnCls;
  readonly iconBtnViewCls = iconBtnViewCls;
  readonly inputCls = inputCls;
  readonly inputErrorCls = inputErrorCls;
  readonly inputIconCls = inputIconCls;
  readonly labelCls = labelCls;
  readonly reqStarCls = reqStarCls;
  readonly fieldErrorCls = fieldErrorCls;

  ngOnInit(): void {
    this.route.data.subscribe((d) => {
      const k = d['kind'];
      this.kind.set(k === 'out' || k === 'damaged' ? k : 'in');
      this.page.set(1);
      this.submitted.set(false);
    });
  }

  readonly meta = computed(() => {
    const k = this.kind();
    if (k === 'out') {
      return {
        title: this.app.t('إذن صرف مخزني جديد', 'New Stock-Out Voucher'),
        formTitle: this.app.t('بيانات إذن الصرف المخزني', 'Stock-Out Entry'),
        sub: this.app.t('صرف كميات من المخزون (تحويل فرع / استهلاك داخلي)', 'Deduct units from inventory stock'),
        btn: this.app.t('اعتماد الصرف', 'Save Out'),
      };
    }
    if (k === 'damaged') {
      return {
        title: this.app.t('سجل المخزون التالف والمنتهي', 'Damaged & Expired Stock'),
        formTitle: this.app.t('تسجيل محضر تلف / منتهي الصلاحية', 'Log Damaged / Expired Stock'),
        sub: this.app.t('إثبات محاضر التلف والكسر والانتهاء وخصمها من الرصيد الفعلي', 'Log damaged/broken/expired write-offs'),
        btn: this.app.t('تسجيل التالف', 'Log Damaged'),
      };
    }
    return {
      title: this.app.t('إذن إضافة مخزني جديد', 'New Stock-In Voucher'),
      formTitle: this.app.t('بيانات إذن الإضافة المخزني', 'Stock-In Entry'),
      sub: this.app.t('إضافة كميات للمخزون (توريد إضافي / تسوية موجبة / هدايا مورد)', 'Add units to inventory stock'),
      btn: this.app.t('اعتماد الإضافة', 'Save In'),
    };
  });

  readonly productPickerItems = computed<PickerItem[]>(() =>
    this.app.state().products.map((p) => ({
      id: p.id,
      label: this.app.lang() === 'ar' ? p.nameAr : p.nameEn,
      sublabel: `${this.app.t('المتاح:', 'Stock:')} ${p.stock} · ${p.batchNumber}`,
      barcode: p.barcode,
      extraCodes: [p.gtin, p.itemCode, ...(p.extraBarcodes?.map((b) => b.code) || [])].filter((c): c is string => !!c),
      meta: this.fmtMoney(p.buyPrice),
    }))
  );

  readonly rows = computed(() => this.app.state().stockVouchers.filter((v) => v.kind === this.kind()));
  readonly filteredRows = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.rows().filter(
      (v) => !q || v.number.toLowerCase().includes(q) || v.productName.toLowerCase().includes(q) || v.reason.toLowerCase().includes(q)
    );
  });
  readonly pagedRows = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filteredRows().slice(start, start + this.pageSize());
  });
  readonly voucherLookupItems = computed<PickerItem[]>(() =>
    this.rows().map((v) => ({ id: v.id, label: v.number, sublabel: v.productName, badge: `${v.qty}`, meta: this.fmtMoney(v.value) }))
  );

  readonly totalQty = computed(() => this.rows().reduce((s, r) => s + r.qty, 0));
  readonly totalValue = computed(() => this.rows().reduce((s, r) => s + r.value, 0));
  readonly qtyInvalid = computed(() => (parseInt(this.qty(), 10) || 0) < 1);

  readonly reportHeaders = computed(() => [
    this.app.t('رقم السند', 'Voucher #'),
    this.app.t('التاريخ', 'Date'),
    this.app.t('الصنف', 'Product'),
    this.app.t('الكمية', 'Qty'),
    this.app.t('القيمة', 'Cost Value'),
    this.app.t('السبب', 'Reason'),
    this.app.t('بواسطة', 'By'),
  ]);

  readonly exportRows = computed(() =>
    this.filteredRows().map((v) => [v.number, v.date, v.productName, v.qty, v.value, v.reason, v.createdBy])
  );

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  submit(): void {
    this.submitted.set(true);
    const numQty = parseInt(this.qty(), 10) || 0;
    if (!this.productId() || numQty < 1 || !this.reason().trim()) {
      this.app.notify(this.app.t('يرجى إكمال جميع الحقول الإجبارية المطلوبة', 'Please complete all required (*) fields'), 'warning');
      return;
    }
    const ok = this.app.createStockVoucher(this.kind(), this.productId(), numQty, this.reason().trim());
    if (ok) {
      this.productId.set('');
      this.qty.set('1');
      this.reason.set('');
      this.submitted.set(false);
    }
  }

  printVoucher(v: StockVoucher): void {
    this.printService.printReport({
      title: `${this.meta().title} — ${v.number}`,
      subtitle: `${v.date} · ${v.createdBy}`,
      kpis: [
        { label: this.app.t('الصنف', 'Product'), value: v.productName },
        { label: this.app.t('الكمية', 'Qty'), value: String(v.qty) },
        { label: this.app.t('القيمة بالتكلفة', 'Cost Value'), value: this.fmtMoney(v.value) },
      ],
      headers: [this.app.t('الصنف', 'Product'), this.app.t('التشغيلة', 'Batch'), this.app.t('الكمية', 'Qty'), this.app.t('القيمة', 'Value'), this.app.t('السبب', 'Reason')],
      rows: [[v.productName, v.batchNumber || '—', v.qty, this.fmtMoney(v.value), v.reason]],
    });
  }
}
