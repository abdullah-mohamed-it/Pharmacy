import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { Product } from '../../core/models/pharmacy.models';
import { daysUntil, formatMoney } from '../../shared/utils/format';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import { PickerItem } from '../../shared/components/entity-picker.component';
import { ShelfLifeBadgeComponent } from '../../shared/components/shelf-life-badge.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PrintButtonComponent } from '../../shared/components/print-button.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import {
  btnDangerCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
  inputIconCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

type ExpiryFilterKey = 'all' | 'expired' | '30' | '60' | '90' | '180' | '365' | 'safe';

@Component({
  selector: 'app-near-expiry',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    LucideAngularModule,
    SearchLookupButtonComponent,
    ShelfLifeBadgeComponent,
    KpiCardComponent,
    ModalComponent,
    PageHeaderComponent,
    PrintButtonComponent,
    StatusLabelComponent,
    PaginationComponent,
  ],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('الأصناف قريبة انتهاء الصلاحية', 'Near Expiry Tracker')"
        [subtitle]="app.t('متابعة شاملة لجميع الدُفعات وتواريخ الإنتاج والانتهاء ومدة الصلاحية التلقائية', 'Complete batch expiry tracker with production dates and auto shelf-life calculation')"
      >
        <div actions class="flex items-center gap-2 flex-wrap">
          <app-print-button
            [title]="app.t('تقرير الصلاحيات وتواريخ الانتهاء', 'Expiry & Shelf-Life Report')"
            [subtitle]="activeFilterLabel()"
            [headers]="reportHeaders()"
            [rows]="exportRows()"
            [kpis]="printKpis()"
            [showExcel]="true"
          />
        </div>
      </app-page-header>

      <!-- KPI Strip -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <app-kpi-card [label]="app.t('أصناف منتهية الصلاحية', 'Expired Items')" [value]="expiredCount()" icon="AlertTriangle" tone="red" />
        <app-kpi-card [label]="app.t('قريبة الانتهاء (≤ 90 يوم)', 'Near Expiry (≤ 90d)')" [value]="near90Count()" icon="CalendarClock" tone="amber" />
        <app-kpi-card [label]="app.t('إجمالي الأصناف المعروضة', 'Shown Batches')" [value]="items().length" icon="Boxes" tone="blue" />
        <app-kpi-card [label]="app.t('قيمة المخزون المعروض', 'Shown Value')" [value]="fmtMoney(totalShownValue())" icon="Banknote" tone="cyan" />
      </div>

      <!-- Complete Filter Bar (All Time + Presets + Search Lookup) -->
      <div [class]="cardCls + ' p-4 space-y-3'">
        <div class="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          <div class="relative flex-1">
            <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
              <lucide-icon name="Search" [size]="16" class="flex items-center" />
            </span>
            <input
              type="text"
              [ngModel]="search()"
              (ngModelChange)="search.set($event); page.set(1)"
              [placeholder]="app.t('بحث باسم الصنف أو الباركود أو التشغيلة...', 'Search product, barcode, or batch...')"
              [class]="inputIconCls + ' pe-11'"
            />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="lookupItems()"
                [title]="app.t('دليل البحث في تواريخ الصلاحية', 'Browse Expiry Batches')"
                [allowBarcodeScan]="true"
                (picked)="search.set($event.barcode || $event.label); page.set(1)"
              />
            </div>
          </div>

          <div class="md:w-56">
            <select [ngModel]="filterKey()" (ngModelChange)="filterKey.set($event); page.set(1)" [class]="inputCls + ' font-bold'">
              @for (opt of filterOptions; track opt.key) {
                <option [value]="opt.key">{{ app.lang() === 'ar' ? opt.ar : opt.en }}</option>
              }
            </select>
          </div>
        </div>

        <!-- Quick Visual Pills -->
        <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#EDEDF8] dark:border-[#23293A]">
          @for (opt of filterOptions; track opt.key) {
            <button
              type="button"
              (click)="filterKey.set(opt.key); page.set(1)"
              class="px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer border"
              [class]="
                filterKey() === opt.key
                  ? 'bg-[#0057D9] text-white border-[#0057D9]'
                  : 'bg-[#F6F8FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] border-[#DFE2F3] dark:border-[#323747] hover:border-[#0057D9]'
              "
            >
              {{ app.lang() === 'ar' ? opt.ar : opt.en }}
            </button>
          }
        </div>
      </div>

      <!-- Table -->
      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                <th [class]="tableThCls">{{ app.t('رقم التشغيلة', 'Batch #') }}</th>
                <th [class]="tableThCls">{{ app.t('تاريخ الإنتاج', 'Production') }}</th>
                <th [class]="tableThCls">{{ app.t('تاريخ الانتهاء', 'Expiry') }}</th>
                <th [class]="tableThCls">{{ app.t('مدة الصلاحية', 'Shelf Life') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة / المتبقي', 'Status / Left') }}</th>
                <th [class]="tableThCls">{{ app.t('الكمية والقيمة', 'Qty & Value') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراء', 'Action') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (p of paged(); track p.id) {
                <tr
                  class="hover:bg-[#F4F6FC]/60 dark:hover:bg-[#1D2230]/50"
                  [class.bg-[#BA1A1A]/10]="highlightId() === p.id"
                >
                  <td [class]="tableTdCls">
                    <div class="font-bold text-sm">{{ p.nameAr }}</div>
                    <div class="text-[11px] font-mono text-[#737686]">{{ p.barcode }}</div>
                  </td>
                  <td [class]="tableTdCls + ' font-mono text-xs'">{{ p.batchNumber }}</td>
                  <td [class]="tableTdCls + ' font-mono text-xs text-[#64748B]'">{{ p.productionDate || '—' }}</td>
                  <td [class]="tableTdCls + ' font-mono text-xs font-bold'">{{ p.expiryDate }}</td>
                  <td [class]="tableTdCls">
                    <app-shelf-life-badge [productionDate]="p.productionDate || ''" [expiryDate]="p.expiryDate" [compact]="true" />
                  </td>
                  <td [class]="tableTdCls">
                    @if (p.daysLeft < 0) {
                      <app-status-label tone="danger" [label]="app.t('منتهي منذ ' + Math.abs(p.daysLeft) + ' يوم', 'Expired ' + Math.abs(p.daysLeft) + 'd ago')" />
                    } @else if (p.daysLeft <= 30) {
                      <app-status-label tone="danger" [label]="p.daysLeft + ' ' + app.t('يوم متبقي', 'days left')" />
                    } @else if (p.daysLeft <= 90) {
                      <app-status-label tone="warning" [label]="p.daysLeft + ' ' + app.t('يوم متبقي', 'days left')" />
                    } @else {
                      <app-status-label tone="success" [label]="p.daysLeft + ' ' + app.t('يوم متبقي', 'days left')" />
                    }
                  </td>
                  <td [class]="tableTdCls + ' font-mono text-xs font-bold'">{{ p.stock }} · {{ fmtMoney(p.stock * p.buyPrice) }}</td>
                  <td [class]="tableTdCls">
                    @if (p.stock > 0) {
                      <button
                        type="button"
                        (click)="confirmWriteOff.set(p)"
                        [class]="btnDangerCls + ' px-3 py-1.5 text-xs'"
                      >
                        <lucide-icon name="AlertTriangle" [size]="13" />
                        <span>{{ app.t('تحويل للتالف', 'Write Off') }}</span>
                      </button>
                    } @else {
                      <span class="text-xs text-[#737686]">—</span>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="8" class="text-center py-12 text-sm text-[#737686]">
                    {{ app.t('لا توجد أصناف ضمن هذه الفترة الزمنية', 'No batches found in this timeframe') }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [totalItems]="items().length" [page]="page()" [pageSize]="pageSize()" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event)" />
      </div>

      <!-- Write-Off Confirm Modal -->
      <app-modal
        [open]="!!confirmWriteOff()"
        (closed)="confirmWriteOff.set(null)"
        [title]="app.t('تأكيد تحويل الصنف إلى التالف', 'Confirm Damaged Write-Off')"
        icon="AlertTriangle"
        size="sm"
      >
        @if (confirmWriteOff(); as p) {
          <p class="text-sm text-[#424654] dark:text-[#C3C6D7]">
            {{ app.t('هل تريد تحويل الكمية المتاحة بالكامل (' + p.stock + ') من', 'Write off full available qty (' + p.stock + ') of') }}
            <strong>{{ p.nameAr }}</strong>
            {{ app.t('إلى سجل التالف؟', 'to damaged stock?') }}
          </p>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmWriteOff.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="executeWriteOff()" [class]="btnDangerCls">{{ app.t('تأكيد التحويل', 'Confirm Write-Off') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class NearExpiryComponent {
  readonly Math = Math;
  readonly app = inject(AppStateService);

  readonly filterKey = signal<ExpiryFilterKey>('all');
  readonly search = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly highlightId = signal<string | null>(null);
  readonly confirmWriteOff = signal<Product | null>(null);

  readonly filterOptions: { key: ExpiryFilterKey; ar: string; en: string }[] = [
    { key: 'all', ar: 'كل المدة', en: 'All Time' },
    { key: 'expired', ar: 'منتهي الصلاحية', en: 'Expired' },
    { key: '30', ar: 'خلال 30 يوم', en: 'Within 30 days' },
    { key: '60', ar: 'خلال 60 يوم', en: 'Within 60 days' },
    { key: '90', ar: 'خلال 90 يوم', en: 'Within 90 days' },
    { key: '180', ar: 'خلال 6 أشهر', en: 'Within 6 months' },
    { key: '365', ar: 'خلال سنة', en: 'Within 1 year' },
    { key: 'safe', ar: 'آمن (> 6 أشهر)', en: 'Safe (> 6m)' },
  ];

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnDangerCls = btnDangerCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly inputCls = inputCls;
  readonly inputIconCls = inputIconCls;

  constructor() {
    effect(() => {
      const intent = this.app.navIntent();
      if (!intent) return;
      if (intent.highlightProductId) this.highlightId.set(intent.highlightProductId);
      this.app.clearNavIntent();
    });
  }

  readonly allWithDays = computed(() =>
    this.app
      .state()
      .products.map((p) => ({ ...p, daysLeft: daysUntil(p.expiryDate) }))
      .sort((a, b) => a.daysLeft - b.daysLeft)
  );

  readonly expiredCount = computed(() => this.allWithDays().filter((p) => p.daysLeft < 0).length);
  readonly near90Count = computed(() => this.allWithDays().filter((p) => p.daysLeft >= 0 && p.daysLeft <= 90).length);

  readonly items = computed(() => {
    const key = this.filterKey();
    const q = this.search().trim().toLowerCase();
    return this.allWithDays().filter((p) => {
      if (key === 'expired' && p.daysLeft >= 0) return false;
      if (key === '30' && p.daysLeft > 30) return false;
      if (key === '60' && p.daysLeft > 60) return false;
      if (key === '90' && p.daysLeft > 90) return false;
      if (key === '180' && p.daysLeft > 180) return false;
      if (key === '365' && p.daysLeft > 365) return false;
      if (key === 'safe' && p.daysLeft <= 180) return false;
      if (!q) return true;
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.batchNumber.toLowerCase().includes(q)
      );
    });
  });
  readonly paged = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.items().slice(start, start + this.pageSize());
  });

  readonly totalShownValue = computed(() => this.items().reduce((s, p) => s + p.stock * p.buyPrice, 0));

  readonly lookupItems = computed<PickerItem[]>(() =>
    this.allWithDays().map((p) => ({
      id: p.id,
      label: p.nameAr,
      sublabel: p.batchNumber,
      barcode: p.barcode,
      badge: p.expiryDate,
      meta: `${p.daysLeft} ${this.app.t('يوم', 'd')}`,
    }))
  );

  readonly reportHeaders = computed(() => [
    this.app.t('الصنف', 'Product'),
    this.app.t('الباركود', 'Barcode'),
    this.app.t('التشغيلة', 'Batch'),
    this.app.t('الإنتاج', 'Production'),
    this.app.t('الانتهاء', 'Expiry'),
    this.app.t('الأيام المتبقية', 'Days Left'),
    this.app.t('الكمية', 'Qty'),
    this.app.t('القيمة', 'Value'),
  ]);

  readonly exportRows = computed(() =>
    this.items().map((p) => [
      p.nameAr,
      p.barcode,
      p.batchNumber,
      p.productionDate || '—',
      p.expiryDate,
      p.daysLeft,
      p.stock,
      Number((p.stock * p.buyPrice).toFixed(2)),
    ])
  );

  readonly printKpis = computed(() => [
    { label: this.app.t('منتهية', 'Expired'), value: String(this.expiredCount()) },
    { label: this.app.t('قريبة (≤ 90 يوم)', 'Near 90d'), value: String(this.near90Count()) },
    { label: this.app.t('المعروض', 'Shown'), value: String(this.items().length) },
    { label: this.app.t('القيمة', 'Value'), value: this.fmtMoney(this.totalShownValue()) },
  ]);

  activeFilterLabel(): string {
    const f = this.filterOptions.find((x) => x.key === this.filterKey());
    return f ? (this.app.lang() === 'ar' ? f.ar : f.en) : '';
  }

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  executeWriteOff(): void {
    const p = this.confirmWriteOff();
    if (!p) return;
    this.app.createStockVoucher('damaged', p.id, p.stock, this.app.t('تحويل تالف لقرب/انتهاء الصلاحية', 'Expired batch write-off'));
    this.confirmWriteOff.set(null);
  }
}
