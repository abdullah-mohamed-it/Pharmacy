import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { StockCountRecord } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { PrintService } from '../../core/services/print.service';
import { formatMoney } from '../../shared/utils/format';
import { PickerItem } from '../../shared/components/entity-picker.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { PrintButtonComponent } from '../../shared/components/print-button.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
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
  selector: 'app-stock-count',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    LucideAngularModule,
    KpiCardComponent,
    ModalComponent,
    PageHeaderComponent,
    PaginationComponent,
    PrintButtonComponent,
    SearchLookupButtonComponent,
    StatusLabelComponent,
  ],
  template: `
    @if (mode() === 'list') {
      <div class="space-y-5">
        <app-page-header
          [title]="app.t('محاضر وأوراق الجرد المخزني', 'Stock Count Sheets')"
          [subtitle]="app.t('استعراض جميع أوراق الجرد السابقة مع معاينة وطباعة الفروقات أو إنشاء ورقة جرد جديدة', 'Review saved stock count sheets, preview variances, print reports, or start a new count')"
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-print-button
              [title]="app.t('تقرير محاضر الجرد المخزني', 'Stock Count History Report')"
              [headers]="reportHeaders()"
              [rows]="exportRows()"
              [showExcel]="true"
            />
            <button type="button" (click)="openNewCount()" [class]="btnPrimaryCls">
              <lucide-icon name="Plus" [size]="16" />
              <span>{{ app.t('إضافة ورقة جرد', 'New Stock Count') }}</span>
            </button>
          </div>
        </app-page-header>

        <!-- KPI Strip -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <app-kpi-card [label]="app.t('عدد أوراق الجرد', 'Count Sheets')" [value]="app.state().stockCounts.length" icon="ClipboardCheck" tone="blue" />
          <app-kpi-card [label]="app.t('إجمالي الأصناف المجردة', 'Total Items Counted')" [value]="totalCountedItems()" icon="Boxes" tone="cyan" />
          <app-kpi-card
            [label]="app.t('صافي قيمة الفروقات', 'Net Variance Value')"
            [value]="fmtMoney(totalVarianceValue())"
            icon="Scale"
            [tone]="totalVarianceValue() < 0 ? 'red' : totalVarianceValue() > 0 ? 'green' : 'slate'"
          />
        </div>

        <!-- Search Bar -->
        <div [class]="cardCls + ' p-4'">
          <div class="relative max-w-lg">
            <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
              <lucide-icon name="Search" [size]="16" class="flex items-center" />
            </span>
            <input
              type="text"
              [ngModel]="search()"
              (ngModelChange)="search.set($event); page.set(1)"
              [placeholder]="app.t('بحث برقم المحضر أو نطاق الجرد أو الموظف...', 'Search count #, scope, or user...')"
              [class]="inputIconCls + ' pe-11'"
            />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="countLookupItems()"
                [title]="app.t('دليل البحث في أوراق الجرد', 'Browse Stock Counts')"
                (picked)="search.set($event.label); page.set(1)"
              />
            </div>
          </div>
        </div>

        <!-- Saved Stock Count Sheets Table -->
        <div [class]="cardCls + ' overflow-hidden'">
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('رقم الورقة', 'Sheet #') }}</th>
                  <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                  <th [class]="tableThCls">{{ app.t('نطاق الجرد', 'Scope') }}</th>
                  <th [class]="tableThCls">{{ app.t('عدد الأصناف', 'Items') }}</th>
                  <th [class]="tableThCls">{{ app.t('فارق الوحدات', 'Unit Variance') }}</th>
                  <th [class]="tableThCls">{{ app.t('قيمة الفارق', 'Value Variance') }}</th>
                  <th [class]="tableThCls">{{ app.t('الموظف', 'By') }}</th>
                  <th [class]="tableThCls">{{ app.t('الإجراءات', 'Actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @if (pagedSheets().length === 0) {
                  <tr>
                    <td colspan="8" class="py-14 text-center text-xs text-[#737686]">
                      {{ app.t('لا توجد أوراق جرد مسجلة — اضغط "إضافة ورقة جرد" للبدء', 'No stock count sheets yet — click New Stock Count to start') }}
                    </td>
                  </tr>
                } @else {
                  @for (sc of pagedSheets(); track sc.id) {
                    <tr class="odd:bg-transparent even:bg-[#F8FAFD] dark:even:bg-[#191E2B]/40 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                      <td [class]="tableTdCls + ' font-data font-extrabold text-[#0057D9] dark:text-[#84CFFF] whitespace-nowrap'">{{ sc.number }}</td>
                      <td [class]="tableTdCls + ' font-data text-xs whitespace-nowrap'">{{ sc.date }}</td>
                      <td [class]="tableTdCls + ' font-semibold'">{{ sc.scope }}</td>
                      <td [class]="tableTdCls + ' font-data font-bold whitespace-nowrap'">{{ sc.itemsCounted }}</td>
                      <td
                        [class]="tableTdCls + ' font-data font-bold whitespace-nowrap'"
                        [class.text-[#BA1A1A]]="sc.varianceUnits < 0"
                        [class.text-[#0F7A43]]="sc.varianceUnits > 0"
                      >
                        {{ sc.varianceUnits > 0 ? '+' + sc.varianceUnits : sc.varianceUnits }}
                      </td>
                      <td
                        [class]="tableTdCls + ' font-data font-extrabold whitespace-nowrap'"
                        [class.text-[#BA1A1A]]="sc.varianceValue < 0"
                        [class.text-[#0F7A43]]="sc.varianceValue > 0"
                      >
                        {{ fmtMoney(sc.varianceValue) }}
                      </td>
                      <td [class]="tableTdCls + ' text-xs whitespace-nowrap'">{{ sc.createdBy }}</td>
                      <td [class]="tableTdCls">
                        <div class="flex items-center gap-1.5 whitespace-nowrap">
                          <button type="button" (click)="previewSheet.set(sc)" [class]="iconBtnViewCls" [title]="app.t('معاينة', 'Preview')">
                            <lucide-icon name="Eye" [size]="15" />
                          </button>
                          <button type="button" (click)="printSheet(sc)" [class]="iconBtnCls" [title]="app.t('طباعة', 'Print')">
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
            [totalItems]="filteredSheets().length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event); page.set(1)"
          />
        </div>
      </div>
    } @else {
      <!-- ===================== FULL-PAGE STOCK COUNT STUDIO ===================== -->
      <div class="space-y-5 pb-8">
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
                <lucide-icon name="ClipboardCheck" [size]="19" class="text-[#0057D9]" />
                <span>{{ app.t('إعداد ورقة جرد مخزني جديدة', 'New Stock Count Sheet') }}</span>
              </h1>
              <p class="text-xs text-[#64748B] mt-0.5">{{ app.t('عدّل الكميات الفعلية واضغط اعتماد لتسوية الأرصدة تلقائياً', 'Enter actual counted quantities and apply variances automatically') }}</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" (click)="mode.set('list')" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
            <button type="button" (click)="apply()" [class]="btnPrimaryCls">
              <lucide-icon name="ClipboardCheck" [size]="16" />
              <span>{{ app.t('اعتماد الجرد وتسوية الأرصدة', 'Apply Stock Count') }}</span>
            </button>
          </div>
        </div>

        <div [class]="cardCls + ' p-5 grid grid-cols-1 md:grid-cols-4 gap-4'">
          <div class="md:col-span-2">
            <label [class]="labelCls">{{ app.t('نطاق الجرد', 'Count Scope') }}<span [class]="reqStarCls">*</span></label>
            <input
              [(ngModel)]="scope"
              [class]="inputCls + (submitted() && !scope.trim() ? ' ' + inputErrorCls : '')"
            />
            @if (submitted() && !scope.trim()) {
              <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" /> {{ app.t('يرجى تحديد نطاق الجرد', 'Scope is required') }}</p>
            }
          </div>
          <div>
            <label [class]="labelCls">{{ app.t('صافي فارق الوحدات', 'Variance Units') }}</label>
            <div
              class="px-3 py-2 rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-[#F8FAFF] dark:bg-[#0F131D] font-data font-extrabold text-sm"
              [class.text-[#BA1A1A]]="summary().diffUnits < 0"
              [class.text-[#0F7A43]]="summary().diffUnits > 0"
            >
              {{ summary().diffUnits > 0 ? '+' + summary().diffUnits : summary().diffUnits }}
            </div>
          </div>
          <div>
            <label [class]="labelCls">{{ app.t('قيمة الفارق بالتكلفة', 'Variance Value') }}</label>
            <div
              class="px-3 py-2 rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-[#F8FAFF] dark:bg-[#0F131D] font-data font-extrabold text-sm"
              [class.text-[#BA1A1A]]="summary().diffValue < 0"
              [class.text-[#0F7A43]]="summary().diffValue > 0"
            >
              {{ fmtMoney(summary().diffValue) }}
            </div>
          </div>
          <div class="md:col-span-3">
            <input [(ngModel)]="notes" [placeholder]="app.t('ملاحظات لجنة الجرد (اختياري)...', 'Count notes (optional)...')" [class]="inputCls" />
          </div>
          <div class="relative">
            <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
              <lucide-icon name="Search" [size]="15" />
            </span>
            <input
              type="text"
              [ngModel]="productSearch()"
              (ngModelChange)="productSearch.set($event); prodPage.set(1)"
              [placeholder]="app.t('تصفية الأصناف بالاسم أو الباركود...', 'Filter items or barcode...')"
              [class]="inputIconCls + ' text-xs'"
            />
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
                @for (p of pagedProducts(); track p.id) {
                  <tr class="odd:bg-transparent even:bg-[#F8FAFD] dark:even:bg-[#191E2B]/40 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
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
                        [class]="inputCls + ' font-data w-24 py-1 text-center font-bold'"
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
          <app-pagination
            [totalItems]="filteredProducts().length"
            [page]="prodPage()"
            [pageSize]="prodPageSize()"
            (pageChange)="prodPage.set($event)"
            (pageSizeChange)="prodPageSize.set($event); prodPage.set(1)"
          />
        </div>
      </div>
    }

    <!-- Preview Stock Count Sheet Modal -->
    <app-modal
      [open]="!!previewSheet()"
      (closed)="previewSheet.set(null)"
      [title]="previewSheet() ? app.t('معاينة ورقة الجرد ', 'Stock Count Preview ') + previewSheet()!.number : ''"
      [subtitle]="previewSheet()?.scope || ''"
      icon="ClipboardCheck"
      size="lg"
    >
      @if (previewSheet(); as sc) {
        <div class="space-y-4">
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div class="rounded-lg bg-[#F4F6FC] dark:bg-[#0F131D] p-3">
              <div class="text-[#737686]">{{ app.t('التاريخ', 'Date') }}</div>
              <div class="font-data font-bold mt-0.5">{{ sc.date }}</div>
            </div>
            <div class="rounded-lg bg-[#F4F6FC] dark:bg-[#0F131D] p-3">
              <div class="text-[#737686]">{{ app.t('الأصناف المجردة', 'Items') }}</div>
              <div class="font-data font-bold mt-0.5">{{ sc.itemsCounted }}</div>
            </div>
            <div class="rounded-lg bg-[#F4F6FC] dark:bg-[#0F131D] p-3">
              <div class="text-[#737686]">{{ app.t('فارق الوحدات', 'Unit Variance') }}</div>
              <div class="font-data font-extrabold mt-0.5" [class.text-[#BA1A1A]]="sc.varianceUnits < 0" [class.text-[#0F7A43]]="sc.varianceUnits > 0">
                {{ sc.varianceUnits > 0 ? '+' + sc.varianceUnits : sc.varianceUnits }}
              </div>
            </div>
            <div class="rounded-lg bg-[#F4F6FC] dark:bg-[#0F131D] p-3">
              <div class="text-[#737686]">{{ app.t('قيمة الفارق', 'Value Variance') }}</div>
              <div class="font-data font-extrabold mt-0.5" [class.text-[#BA1A1A]]="sc.varianceValue < 0" [class.text-[#0F7A43]]="sc.varianceValue > 0">
                {{ fmtMoney(sc.varianceValue) }}
              </div>
            </div>
          </div>

          <div class="overflow-x-auto border border-[#DFE2F3] dark:border-[#272C3B] rounded-xl max-h-80">
            <table class="w-full text-xs">
              <thead class="bg-[#F6F8FE] dark:bg-[#1B2233] sticky top-0">
                <tr>
                  <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                  <th [class]="tableThCls + ' text-center'">{{ app.t('الرصيد الدفتري', 'System') }}</th>
                  <th [class]="tableThCls + ' text-center'">{{ app.t('الجرد الفعلي', 'Actual') }}</th>
                  <th [class]="tableThCls + ' text-center'">{{ app.t('الفارق', 'Diff') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (d of sc.details; track d.productId) {
                  <tr>
                    <td [class]="tableTdCls + ' font-semibold'">{{ d.nameAr }}</td>
                    <td [class]="tableTdCls + ' text-center font-data'">{{ d.systemQty }}</td>
                    <td [class]="tableTdCls + ' text-center font-data font-bold'">{{ d.actualQty }}</td>
                    <td
                      [class]="tableTdCls + ' text-center font-data font-extrabold'"
                      [class.text-[#BA1A1A]]="d.diff < 0"
                      [class.text-[#0F7A43]]="d.diff > 0"
                    >
                      {{ d.diff > 0 ? '+' + d.diff : d.diff }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (sc.notes) {
            <div class="text-xs text-[#737686]">{{ app.t('ملاحظات:', 'Notes:') }} <strong class="text-[#191B23] dark:text-[#E1E2ED]">{{ sc.notes }}</strong></div>
          }
        </div>
      }
      <div footer class="flex items-center gap-2">
        <button type="button" (click)="previewSheet.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
        <button type="button" (click)="printSheet(previewSheet()!)" [class]="btnPrimaryCls">
          <lucide-icon name="Printer" [size]="15" />
          <span>{{ app.t('طباعة الورقة', 'Print Sheet') }}</span>
        </button>
      </div>
    </app-modal>
  `,
})
export class StockCountComponent {
  readonly app = inject(AppStateService);
  private readonly printService = inject(PrintService);

  readonly mode = signal<'list' | 'form'>('list');
  readonly search = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly productSearch = signal('');
  readonly prodPage = signal(1);
  readonly prodPageSize = signal(10);
  readonly previewSheet = signal<StockCountRecord | null>(null);
  readonly submitted = signal(false);

  scope = this.app.t('جرد شامل للفرع الرئيسي', 'Full branch count');
  notes = '';
  readonly counts = signal<Record<string, number>>(
    Object.fromEntries(this.app.state().products.map((p) => [p.id, p.stock]))
  );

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

  readonly filteredSheets = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.app.state().stockCounts.filter(
      (sc) => !q || sc.number.toLowerCase().includes(q) || sc.scope.toLowerCase().includes(q) || sc.createdBy.toLowerCase().includes(q)
    );
  });

  readonly pagedSheets = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filteredSheets().slice(start, start + this.pageSize());
  });

  readonly countLookupItems = computed<PickerItem[]>(() =>
    this.app.state().stockCounts.map((sc) => ({
      id: sc.id,
      label: sc.number,
      sublabel: sc.scope,
      badge: `${sc.itemsCounted}`,
      meta: this.fmtMoney(sc.varianceValue),
    }))
  );

  readonly totalCountedItems = computed(() => this.app.state().stockCounts.reduce((s, x) => s + x.itemsCounted, 0));
  readonly totalVarianceValue = computed(() => this.app.state().stockCounts.reduce((s, x) => s + x.varianceValue, 0));

  readonly filteredProducts = computed(() => {
    const q = this.productSearch().trim().toLowerCase();
    return this.app.state().products.filter(
      (p) => !q || p.nameAr.toLowerCase().includes(q) || p.nameEn.toLowerCase().includes(q) || p.barcode.toLowerCase().includes(q)
    );
  });

  readonly pagedProducts = computed(() => {
    const start = (this.prodPage() - 1) * this.prodPageSize();
    return this.filteredProducts().slice(start, start + this.prodPageSize());
  });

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

  readonly reportHeaders = computed(() => [
    this.app.t('رقم الورقة', 'Sheet #'),
    this.app.t('التاريخ', 'Date'),
    this.app.t('نطاق الجرد', 'Scope'),
    this.app.t('الأصناف', 'Items'),
    this.app.t('فارق الوحدات', 'Unit Variance'),
    this.app.t('قيمة الفارق', 'Value Variance'),
    this.app.t('الموظف', 'By'),
  ]);

  readonly exportRows = computed(() =>
    this.filteredSheets().map((sc) => [sc.number, sc.date, sc.scope, sc.itemsCounted, sc.varianceUnits, sc.varianceValue, sc.createdBy])
  );

  openNewCount(): void {
    this.scope = this.app.t('جرد شامل للفرع الرئيسي', 'Full branch count');
    this.notes = '';
    this.submitted.set(false);
    this.productSearch.set('');
    this.prodPage.set(1);
    this.counts.set(Object.fromEntries(this.app.state().products.map((p) => [p.id, p.stock])));
    this.mode.set('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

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
    this.submitted.set(true);
    if (!this.scope.trim()) {
      this.app.notify(this.app.t('يرجى إدخال نطاق الجرد', 'Please enter count scope'), 'warning');
      return;
    }
    this.app.applyStockCount(this.scope.trim(), this.counts(), this.notes || this.app.t('تسوية جرد فعلي', 'Physical count adjustment'));
    this.mode.set('list');
  }

  printSheet(sc: StockCountRecord): void {
    this.printService.printReport({
      title: `${this.app.t('محضر جرد مخزني', 'Stock Count Sheet')} — ${sc.number}`,
      subtitle: `${sc.scope} · ${sc.date} · ${sc.createdBy}`,
      kpis: [
        { label: this.app.t('الأصناف المجردة', 'Items Counted'), value: String(sc.itemsCounted) },
        { label: this.app.t('فارق الوحدات', 'Variance Units'), value: String(sc.varianceUnits) },
        { label: this.app.t('قيمة الفارق', 'Variance Value'), value: this.fmtMoney(sc.varianceValue) },
      ],
      headers: [this.app.t('الصنف', 'Product'), this.app.t('الرصيد الدفتري', 'System Qty'), this.app.t('الجرد الفعلي', 'Actual Qty'), this.app.t('الفارق', 'Diff')],
      rows: sc.details.map((d) => [d.nameAr, d.systemQty, d.actualQty, d.diff > 0 ? `+${d.diff}` : d.diff]),
    });
  }
}
