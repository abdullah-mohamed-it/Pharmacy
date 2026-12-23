import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ChartData, ChartOptions } from 'chart.js';
import { LucideAngularModule } from 'lucide-angular';
import { Product, ShiftSession, ViewId } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { PrintService, ReportPrintKpi } from '../../core/services/print.service';
import { ChartCanvasComponent } from '../../shared/components/chart-canvas.component';
import { ExportButtonComponent } from '../../shared/components/export-button.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { PrintButtonComponent } from '../../shared/components/print-button.component';
import { EntityPickerComponent, PickerItem } from '../../shared/components/entity-picker.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { daysUntil, formatMoney } from '../../shared/utils/format';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  iconBtnCls,
  inputCls,
  inputIconCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

interface ItemMovementRow {
  date: string;
  type: string;
  kind: 'in' | 'out';
  ref: string;
  qtyIn: number;
  qtyOut: number;
  note: string;
}

@Component({
  selector: 'app-reports',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    LucideAngularModule,
    PageHeaderComponent,
    PaginationComponent,
    KpiCardComponent,
    ExportButtonComponent,
    PrintButtonComponent,
    StatusLabelComponent,
    ChartCanvasComponent,
    EntityPickerComponent,
    SearchLookupButtonComponent,
  ],
  template: `
    <div class="space-y-5">
      @if (view() === 'reports' || view() === 'reports-profits') {
        <!-- ===== FINANCIALS & PROFITS ===== -->
        <app-page-header
          [title]="
            view() === 'reports-profits'
              ? app.t('تقرير الأرباح والهوامش المالية', 'Profits & Margins Report')
              : app.t('التقارير والتحليلات المالية الشاملة', 'Executive Financial Reports')
          "
          [subtitle]="
            app.t(
              'تحليل فوري للإيرادات والتكاليف وصافي الربح والأداء حسب التصنيف الدوائي',
              'Live breakdown of revenue, COGS, expenses, and net profit'
            )
          "
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="financial-report"
              [headers]="[app.t('التصنيف', 'Category'), app.t('المبيعات', 'Sales'), app.t('الربح', 'Profit'), app.t('الهامش %', 'Margin %')]"
              [rows]="categoryExportRows()"
            />
            <app-print-button
              [title]="app.t('تقرير الأرباح والهوامش المالية', 'Profits & Margins Report')"
              [subtitle]="app.t('تحليل الإيرادات وصافي الربح حسب التصنيف الدوائي', 'Revenue and profit by category')"
              [headers]="[app.t('التصنيف', 'Category'), app.t('المبيعات', 'Sales'), app.t('الربح', 'Profit'), app.t('الهامش %', 'Margin %')]"
              [rows]="categoryExportRows()"
              [kpis]="financialPrintKpis()"
            />
          </div>
        </app-page-header>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-kpi-card
            [label]="app.t('إجمالي المبيعات المسجلة', 'Gross Sales')"
            [value]="fmtMoney(totals().salesTotal)"
            [sub]="app.state().sales.length + ' ' + app.t('فاتورة', 'invoices')"
            icon="TrendingUp"
            tone="blue"
          />
          <app-kpi-card
            [label]="app.t('تكلفة البضاعة المباعة', 'COGS')"
            [value]="fmtMoney(totals().cogs)"
            [sub]="grossMarginSub()"
            icon="Boxes"
            tone="slate"
          />
          <app-kpi-card
            [label]="app.t('المصروفات التشغيلية', 'Operating Expenses')"
            [value]="fmtMoney(totals().expensesTotal)"
            [sub]="app.state().expenses.length + ' ' + app.t('بند', 'entries')"
            icon="Wallet"
            tone="amber"
          />
          <app-kpi-card
            [label]="app.t('صافي الربح التقديري', 'Estimated Net Profit')"
            [value]="fmtMoney(totals().netProfit)"
            [sub]="netMarginSub()"
            icon="BadgeDollarSign"
            [tone]="totals().netProfit >= 0 ? 'green' : 'red'"
          />
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div [class]="cardCls + ' p-5'">
            <div class="flex items-center justify-between mb-4">
              <div>
                <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
                  {{ app.t('المبيعات والأرباح حسب التصنيف', 'Revenue & Profit by Category') }}
                </h2>
                <p class="text-xs text-[#737686] mt-0.5">
                  {{ app.t('مقارنة الإيراد الإجمالي بهامش الربح المحقق', 'Comparing total sales against realized profit') }}
                </p>
              </div>
              <div class="w-9 h-9 rounded-lg bg-[#0057D9]/10 text-[#0057D9] dark:text-[#60A5FA] flex items-center justify-center">
                <lucide-icon name="BarChart3" [size]="18" />
              </div>
            </div>
            <div dir="ltr">
              <app-chart-canvas
                type="bar"
                [data]="categoryChartData()"
                [options]="groupedBarOptions()"
                [height]="270"
              />
            </div>
          </div>

          <div [class]="cardCls + ' overflow-hidden flex flex-col'">
            <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
                  {{ app.t('أداء التصنيفات الدوائية', 'Category Profitability Breakdown') }}
                </h2>
                <p class="text-xs text-[#737686] mt-0.5">
                  {{ app.t('حصة كل تصنيف من المبيعات وصافي الهامش', 'Revenue share and margin per category') }}
                </p>
              </div>
              @if (categoryData().length > 0) {
                <div class="flex items-center gap-2 text-[11px] font-bold">
                  <span class="px-2.5 py-1 rounded-lg bg-[#0057D9]/10 text-[#0057D9] dark:text-[#84CFFF] font-data">{{ fmtMoney(categoryTotals().sales) }}</span>
                  <span class="px-2.5 py-1 rounded-lg bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7] font-data">{{ categoryTotals().margin.toFixed(1) }}%</span>
                </div>
              }
            </div>
            <div class="overflow-x-auto flex-1">
              <table class="w-full">
                <thead>
                  <tr>
                    <th [class]="tableThCls">{{ app.t('التصنيف', 'Category') }}</th>
                    <th [class]="tableThCls">{{ app.t('المبيعات', 'Sales') }}</th>
                    <th [class]="tableThCls">{{ app.t('الربح', 'Profit') }}</th>
                    <th [class]="tableThCls">{{ app.t('الهامش', 'Margin') }}</th>
                  </tr>
                </thead>
                <tbody>
                  @if (categoryData().length === 0) {
                    <tr>
                      <td colspan="4" class="py-10 text-center text-sm text-[#737686]">
                        {{ app.t('لا توجد بيانات مبيعات كافية للتحليل', 'No sales data available') }}
                      </td>
                    </tr>
                  } @else {
                    @for (c of pagedCategoryData(); track c.id) {
                      <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                        <td [class]="tableTdCls + ' font-semibold'">
                          <div>{{ c.name }}</div>
                          <div class="w-full max-w-[140px] h-1.5 rounded-full bg-[#EDEDF8] dark:bg-[#272C3B] mt-1.5 overflow-hidden">
                            <div
                              class="h-full rounded-full bg-[#0057D9]"
                              [style.width.%]="c.share"
                            ></div>
                          </div>
                        </td>
                        <td [class]="tableTdCls + ' font-data font-semibold'">{{ fmtMoney(c.sales) }}</td>
                        <td [class]="tableTdCls + ' font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]'">
                          {{ fmtMoney(c.profit) }}
                        </td>
                        <td [class]="tableTdCls">
                          <span class="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-data font-bold bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7]">
                            {{ c.margin.toFixed(1) }}%
                          </span>
                        </td>
                      </tr>
                    }
                  }
                </tbody>
              </table>
            </div>
            <app-pagination
              [totalItems]="categoryData().length"
              [page]="catPage()"
              [pageSize]="catPageSize()"
              (pageChange)="catPage.set($event)"
              (pageSizeChange)="catPageSize.set($event)"
            />
          </div>
        </div>

        <!-- Top profitable items full card -->
        <div [class]="cardCls + ' overflow-hidden'">
          <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
                {{ app.t('أعلى الأصناف تحقيقاً للربحية', 'Top Profitable Products') }}
              </h2>
              <p class="text-xs text-[#737686] mt-0.5">
                {{ app.t('ترتيب الأصناف الأكثر مساهمة في صافي الأرباح', 'Products contributing most to gross profit') }}
              </p>
            </div>
            <div class="relative w-full sm:w-64">
              <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
                <lucide-icon name="Search" [size]="15" class="flex items-center" />
              </span>
              <input
                type="text"
                [ngModel]="searchQuery()"
                (ngModelChange)="searchQuery.set($event); page.set(1)"
                [placeholder]="app.t('ابحث باسم الصنف...', 'Search product...')"
                [class]="inputIconCls + ' pe-11'"
              />
              <div class="absolute inset-y-0 end-1.5 flex items-center">
                <app-search-lookup-button
                  [items]="reportLookupItems()"
                  [title]="app.t('دليل البحث في التقرير', 'Browse Report Records')"
                  [allowBarcodeScan]="true"
                  (picked)="searchQuery.set($event.label); page.set(1)"
                />
              </div>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls + ' w-12'">#</th>
                  <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('الكمية المباعة', 'Qty Sold') }}</th>
                  <th [class]="tableThCls">{{ app.t('الإيراد', 'Revenue') }}</th>
                  <th [class]="tableThCls">{{ app.t('الربح المحقق', 'Profit') }}</th>
                  <th [class]="tableThCls">{{ app.t('هامش الربح', 'Margin') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (it of pagedTopProfit(); track it.productId; let idx = $index) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls">
                      <span [class]="rankBadgeCls(pageOffset() + idx)">{{ pageOffset() + idx + 1 }}</span>
                    </td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ it.name }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ it.qty }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(it.revenue) }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]'">
                      {{ fmtMoney(it.profit) }}
                    </td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-2">
                        <div class="w-16 h-1.5 rounded-full bg-[#EDEDF8] dark:bg-[#272C3B] overflow-hidden">
                          <div class="h-full rounded-full bg-[#0F7A43]" [style.width.%]="clampPct(it.margin)"></div>
                        </div>
                        <span class="font-data text-xs font-bold">{{ it.margin.toFixed(1) }}%</span>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pagination
            [totalItems]="filteredTopProfit().length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        </div>
      } @else if (view() === 'reports-inventory') {
        <!-- ===== INVENTORY VALUATION ===== -->
        <app-page-header
          [title]="app.t('تقرير تقييم المخزون المالي', 'Inventory Valuation Report')"
          [subtitle]="app.t('قيمة الأرصدة بالتكلفة وسعر البيع والربح المتوقع لكل صنف', 'Stock valuation at cost, retail, and expected profit')"
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="inventory-report"
              [headers]="[
                app.t('الباركود', 'Barcode'),
                app.t('الصنف', 'Product'),
                app.t('الرصيد', 'Stock'),
                app.t('قيمة التكلفة', 'Cost Value'),
                app.t('قيمة البيع', 'Retail Value'),
                app.t('الربح المتوقع', 'Unrealized Profit'),
              ]"
              [rows]="inventoryExportRows()"
            />
            <app-print-button
              [title]="app.t('تقرير تقييم المخزون المالي', 'Inventory Valuation Report')"
              [headers]="[
                app.t('الباركود', 'Barcode'),
                app.t('الصنف', 'Product'),
                app.t('الرصيد', 'Stock'),
                app.t('قيمة التكلفة', 'Cost Value'),
                app.t('قيمة البيع', 'Retail Value'),
                app.t('الربح المتوقع', 'Unrealized Profit'),
              ]"
              [rows]="inventoryExportRows()"
              [kpis]="inventoryPrintKpis()"
            />
          </div>
        </app-page-header>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-kpi-card
            [label]="app.t('قيمة المخزون بالتكلفة', 'Inventory at Cost')"
            [value]="fmtMoney(totals().inventoryCost)"
            [sub]="app.state().products.length + ' ' + app.t('صنف', 'SKUs')"
            icon="Boxes"
            tone="slate"
          />
          <app-kpi-card
            [label]="app.t('قيمة المخزون بسعر البيع', 'Inventory at Retail')"
            [value]="fmtMoney(totals().inventoryRetail)"
            icon="TrendingUp"
            tone="blue"
          />
          <app-kpi-card
            [label]="app.t('الربح المتوقع من المخزون', 'Unrealized Profit')"
            [value]="fmtMoney(totals().inventoryRetail - totals().inventoryCost)"
            [sub]="inventoryMarginSub()"
            icon="BadgeDollarSign"
            tone="green"
          />
          <app-kpi-card
            [label]="app.t('أصناف وصلت لحد الطلب', 'Low Stock Items')"
            [value]="lowStockCount()"
            icon="AlertTriangle"
            [tone]="lowStockCount() > 0 ? 'amber' : 'green'"
          />
        </div>

        <div [class]="cardCls + ' p-5'">
          <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED] mb-4">
            {{ app.t('مقارنة قيمة التكلفة والبيع حسب التصنيف', 'Cost vs Retail by Category') }}
          </h2>
          <div dir="ltr">
            <app-chart-canvas
              type="bar"
              [data]="inventoryChartData()"
              [options]="groupedBarOptions()"
              [height]="240"
            />
          </div>
        </div>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-col sm:flex-row gap-3 justify-between">
            <div class="relative flex-1 max-w-md">
              <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
                <lucide-icon name="Search" [size]="15" class="flex items-center" />
              </span>
              <input
                type="text"
                [ngModel]="searchQuery()"
                (ngModelChange)="searchQuery.set($event); page.set(1)"
                [placeholder]="app.t('بحث بالاسم أو الباركود...', 'Search name or barcode...')"
                [class]="inputIconCls + ' pe-11'"
              />
              <div class="absolute inset-y-0 end-1.5 flex items-center">
                <app-search-lookup-button
                  [items]="reportLookupItems()"
                  [title]="app.t('دليل البحث في التقرير', 'Browse Report Records')"
                  [allowBarcodeScan]="true"
                  (picked)="searchQuery.set($event.barcode || $event.label); page.set(1)"
                />
              </div>
            </div>
            <select
              [ngModel]="statusFilter()"
              (ngModelChange)="statusFilter.set($event); page.set(1)"
              [class]="inputCls + ' sm:w-48'"
            >
              <option value="all">{{ app.t('كل التصنيفات', 'All Categories') }}</option>
              @for (c of app.state().categories; track c.id) {
                <option [value]="c.id">{{ app.lang() === 'ar' ? c.nameAr : c.nameEn }}</option>
              }
            </select>
            <div class="flex items-center gap-2 text-xs font-bold shrink-0">
              <span class="px-2.5 py-1.5 rounded-lg bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] font-data">{{ inventorySum().qty }} {{ app.t('وحدة', 'units') }}</span>
              <span class="px-2.5 py-1.5 rounded-lg bg-[#0057D9]/10 text-[#0057D9] dark:text-[#84CFFF] font-data">{{ fmtMoney(inventorySum().retail) }}</span>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('التصنيف', 'Category') }}</th>
                  <th [class]="tableThCls">{{ app.t('الكمية', 'Qty') }}</th>
                  <th [class]="tableThCls">{{ app.t('التكلفة', 'Unit Cost') }}</th>
                  <th [class]="tableThCls">{{ app.t('إجمالي التكلفة', 'Total Cost') }}</th>
                  <th [class]="tableThCls">{{ app.t('إجمالي البيع', 'Total Retail') }}</th>
                  <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (p of pagedInventory(); track p.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls">
                      <div class="font-semibold">{{ p.nameAr }}</div>
                      <div class="text-[11px] font-data text-[#737686]">{{ p.barcode }}</div>
                    </td>
                    <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ categoryName(p.categoryId) }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ p.stock }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(p.buyPrice) }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(p.stock * p.buyPrice) }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">
                      {{ fmtMoney(p.stock * p.sellPrice) }}
                    </td>
                    <td [class]="tableTdCls">
                      <app-status-label
                        [tone]="p.stock === 0 ? 'danger' : p.stock <= p.minStock ? 'warning' : 'success'"
                        [label]="p.stock === 0 ? app.t('نفد', 'Out') : p.stock <= p.minStock ? app.t('منخفض', 'Low') : app.t('متوفر', 'OK')"
                      />
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pagination
            [totalItems]="filteredInventory().length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        </div>
      } @else if (view() === 'reports-top-selling') {
        <!-- ===== TOP SELLING ===== -->
        <app-page-header
          [title]="app.t('تقرير الأصناف الأكثر مبيعاً', 'Top Selling Products')"
          [subtitle]="app.t('ترتيب الأصناف الأعلى طلباً وإيراداً ومساهمة في المبيعات', 'Highest demand products ranked by sales revenue')"
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="top-selling-report"
              [headers]="[app.t('الصنف', 'Product'), app.t('الكمية المباعة', 'Qty Sold'), app.t('الإيراد', 'Revenue'), app.t('الربح', 'Profit')]"
              [rows]="topSellingExportRows()"
            />
            <app-print-button
              [title]="app.t('تقرير الأصناف الأكثر مبيعاً', 'Top Selling Products')"
              [headers]="[app.t('الصنف', 'Product'), app.t('الكمية المباعة', 'Qty Sold'), app.t('الإيراد', 'Revenue'), app.t('الربح', 'Profit')]"
              [rows]="topSellingExportRows()"
              [kpis]="topSellingPrintKpis()"
            />
          </div>
        </app-page-header>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-kpi-card
            [label]="app.t('إجمالي الأصناف المباعة', 'Products Sold')"
            [value]="topSelling().length"
            icon="Package"
            tone="blue"
          />
          <app-kpi-card
            [label]="app.t('إجمالي الوحدات المباعة', 'Total Units Sold')"
            [value]="topSellingSummary().qty"
            icon="TrendingUp"
            tone="slate"
          />
          <app-kpi-card
            [label]="app.t('إجمالي الإيراد', 'Total Revenue')"
            [value]="fmtMoney(topSellingSummary().revenue)"
            icon="BadgeDollarSign"
            tone="blue"
          />
          <app-kpi-card
            [label]="app.t('إجمالي الربح', 'Total Profit')"
            [value]="fmtMoney(topSellingSummary().profit)"
            icon="Trophy"
            tone="green"
          />
        </div>

        <div [class]="cardCls + ' p-5'">
          <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED] mb-4">
            {{ app.t('أعلى 8 أصناف إيراداً وربحاً', 'Top 8 Products by Revenue & Profit') }}
          </h2>
          <div dir="ltr">
            <app-chart-canvas
              type="bar"
              [data]="topSellingChartData()"
              [options]="horizontalGroupedBarOptions()"
              [height]="300"
            />
          </div>
        </div>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-wrap justify-between items-center gap-3">
            <div class="relative w-full max-w-sm">
              <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
                <lucide-icon name="Search" [size]="15" class="flex items-center" />
              </span>
              <input
                type="text"
                [ngModel]="searchQuery()"
                (ngModelChange)="searchQuery.set($event); page.set(1)"
                [placeholder]="app.t('ابحث باسم الصنف...', 'Search product...')"
                [class]="inputIconCls + ' pe-11'"
              />
              <div class="absolute inset-y-0 end-1.5 flex items-center">
                <app-search-lookup-button
                  [items]="reportLookupItems()"
                  [title]="app.t('دليل البحث في التقرير', 'Browse Report Records')"
                  [allowBarcodeScan]="true"
                  (picked)="searchQuery.set($event.label); page.set(1)"
                />
              </div>
            </div>
            <div class="flex items-center gap-2 text-xs font-bold">
              <span class="px-2.5 py-1.5 rounded-lg bg-[#0057D9]/10 text-[#0057D9] dark:text-[#84CFFF] font-data">{{ fmtMoney(topSellingSummary().revenue) }}</span>
              <span class="px-2.5 py-1.5 rounded-lg bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7] font-data">{{ fmtMoney(topSellingSummary().profit) }}</span>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls + ' w-14'">#</th>
                  <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('الكمية المباعة', 'Qty Sold') }}</th>
                  <th [class]="tableThCls">{{ app.t('الإيراد', 'Revenue') }}</th>
                  <th [class]="tableThCls">{{ app.t('الربح', 'Profit') }}</th>
                  <th [class]="tableThCls">{{ app.t('الحصة', 'Share') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (it of pagedTopSelling(); track it.productId; let idx = $index) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls"><span [class]="rankBadgeCls(pageOffset() + idx)">{{ pageOffset() + idx + 1 }}</span></td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ it.name }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ it.qty }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ fmtMoney(it.revenue) }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]'">{{ fmtMoney(it.profit) }}</td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-2">
                        <div class="w-20 h-1.5 rounded-full bg-[#EDEDF8] dark:bg-[#272C3B] overflow-hidden">
                          <div class="h-full rounded-full bg-[#0057D9]" [style.width.%]="clampPct(it.share)"></div>
                        </div>
                        <span class="font-data text-xs font-semibold">{{ it.share.toFixed(1) }}%</span>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pagination
            [totalItems]="filteredTopSelling().length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        </div>
      } @else if (view() === 'reports-cashier') {
        <!-- ===== CASHIER PERFORMANCE ===== -->
        <app-page-header
          [title]="app.t('تقرير أداء الكاشير والموظفين', 'Cashier Performance Report')"
          [subtitle]="app.t('مقارنة المبيعات وعدد الفواتير ومتوسط الفاتورة لكل صيدلي وكاشير', 'Sales, invoices count, and average ticket per staff member')"
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="cashier-report"
              [headers]="[app.t('الكاشير', 'Cashier'), app.t('عدد الفواتير', 'Invoices'), app.t('المبيعات', 'Sales'), app.t('الربح', 'Profit')]"
              [rows]="cashierExportRows()"
            />
            <app-print-button
              [title]="app.t('تقرير أداء الكاشير والموظفين', 'Cashier Performance Report')"
              [headers]="[app.t('الكاشير', 'Cashier'), app.t('عدد الفواتير', 'Invoices'), app.t('المبيعات', 'Sales'), app.t('الربح', 'Profit')]"
              [rows]="cashierExportRows()"
              [kpis]="cashierPrintKpis()"
            />
          </div>
        </app-page-header>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-kpi-card
            [label]="app.t('عدد الموظفين النشطين', 'Active Cashiers')"
            [value]="cashierStats().length"
            icon="Users"
            tone="blue"
          />
          <app-kpi-card
            [label]="app.t('إجمالي الفواتير المصدرة', 'Total Invoices')"
            [value]="app.state().sales.length"
            icon="Receipt"
            tone="slate"
          />
          <app-kpi-card
            [label]="app.t('متوسط قيمة الفاتورة', 'Overall Avg Ticket')"
            [value]="fmtMoney(overallAvgTicket())"
            icon="TrendingUp"
            tone="amber"
          />
          <app-kpi-card
            [label]="app.t('أعلى موظف مبيعاً', 'Top Performer')"
            [value]="cashierStats()[0]?.name || '—'"
            [sub]="cashierStats()[0] ? fmtMoney(cashierStats()[0].sales) : ''"
            icon="Trophy"
            tone="green"
          />
        </div>

        <div [class]="cardCls + ' p-5'">
          <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED] mb-4">
            {{ app.t('مقارنة مبيعات الموظفين', 'Sales Comparison by Staff') }}
          </h2>
          <div dir="ltr">
            <app-chart-canvas
              type="bar"
              [data]="cashierChartData()"
              [options]="groupedBarOptions()"
              [height]="240"
            />
          </div>
        </div>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="px-5 py-3.5 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('تفاصيل أداء الكاشيرات', 'Cashier Breakdown') }}</h3>
            <div class="flex items-center gap-2 text-xs font-bold">
              <span class="px-2.5 py-1 rounded-lg bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] font-data">{{ app.state().sales.length }} {{ app.t('فاتورة', 'inv') }}</span>
              <span class="px-2.5 py-1 rounded-lg bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7] font-data">{{ fmtMoney(totals().grossProfit) }}</span>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls + ' w-14'">#</th>
                  <th [class]="tableThCls">{{ app.t('الموظف / الكاشير', 'Cashier') }}</th>
                  <th [class]="tableThCls">{{ app.t('الفواتير', 'Invoices') }}</th>
                  <th [class]="tableThCls">{{ app.t('إجمالي المبيعات', 'Total Sales') }}</th>
                  <th [class]="tableThCls">{{ app.t('متوسط الفاتورة', 'Avg Ticket') }}</th>
                  <th [class]="tableThCls">{{ app.t('الربح المحقق', 'Profit') }}</th>
                  <th [class]="tableThCls">{{ app.t('المساهمة', 'Share') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (c of pagedCashierStats(); track c.id; let idx = $index) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls"><span [class]="rankBadgeCls(pageOffset() + idx)">{{ pageOffset() + idx + 1 }}</span></td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ c.name }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ c.invoices }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">{{ fmtMoney(c.sales) }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(c.invoices ? c.sales / c.invoices : 0) }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]'">{{ fmtMoney(c.profit) }}</td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-2">
                        <div class="w-16 h-1.5 rounded-full bg-[#EDEDF8] dark:bg-[#272C3B] overflow-hidden">
                          <div class="h-full rounded-full bg-[#0057D9]" [style.width.%]="clampPct(c.share)"></div>
                        </div>
                        <span class="font-data text-xs font-semibold">{{ c.share.toFixed(1) }}%</span>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pagination
            [totalItems]="cashierStats().length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        </div>
      } @else if (view() === 'reports-item-card') {
        <!-- ===== ITEM CARD MOVEMENT ===== -->
        <app-page-header
          [title]="app.t('حركة الجرد (كارت الصنف التفصيلي)', 'Item Card Movement Ledger')"
          [subtitle]="app.t('سجل كامل لكل حركات الوارد والمنصرف والتسويات للصنف المختار', 'Complete in/out ledger for the selected product')"
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="item-card-report"
              [headers]="[app.t('التاريخ', 'Date'), app.t('الحركة', 'Type'), app.t('المرجع', 'Ref #'), app.t('وارد', 'In'), app.t('منصرف', 'Out'), app.t('ملاحظة', 'Note')]"
              [rows]="itemCardExportRows()"
            />
            <app-print-button
              [title]="app.t('كارت الصنف: ', 'Item Card: ') + (selectedProduct()?.nameAr || '')"
              [headers]="[app.t('التاريخ', 'Date'), app.t('الحركة', 'Type'), app.t('المرجع', 'Ref #'), app.t('وارد', 'In'), app.t('منصرف', 'Out'), app.t('ملاحظة', 'Note')]"
              [rows]="itemCardExportRows()"
            />
          </div>
        </app-page-header>

        <div [class]="cardCls + ' p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4'">
          <div class="flex-1 max-w-md">
            <label class="block text-xs font-semibold mb-1.5 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('اختر الصنف لعرض سجل حركته', 'Select product') }}
            </label>
            <app-entity-picker
              [items]="itemCardPickerItems()"
              [value]="itemCardProdId()"
              (valueChange)="itemCardProdId.set($event); page.set(1)"
              [placeholder]="app.t('ابحث باسم الصنف أو امسح الباركود...', 'Search product or scan barcode...')"
              [popupTitle]="app.t('اختيار الصنف لعرض كارت الحركة', 'Select Product for Item Card')"
              [allowBarcodeScan]="true"
            />
          </div>
          @if (selectedProduct(); as prod) {
            <div class="flex items-center gap-5 text-sm flex-wrap">
              <div>
                <div class="text-[11px] text-[#737686]">{{ app.t('سعر الشراء / البيع', 'Cost / Retail') }}</div>
                <div class="font-data font-bold">{{ fmtMoney(prod.buyPrice) }} / {{ fmtMoney(prod.sellPrice) }}</div>
              </div>
              <div>
                <div class="text-[11px] text-[#737686]">{{ app.t('رقم التشغيلة', 'Batch') }}</div>
                <div class="font-data font-semibold">{{ prod.batchNumber }}</div>
              </div>
              <div>
                <div class="text-[11px] text-[#737686]">{{ app.t('تاريخ الانتهاء', 'Expiry') }}</div>
                <div class="font-data font-semibold">{{ prod.expiryDate }}</div>
              </div>
            </div>
          }
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-kpi-card
            [label]="app.t('إجمالي الحركات', 'Total Movements')"
            [value]="itemCardMovements().length"
            icon="ClipboardList"
            tone="slate"
          />
          <app-kpi-card
            [label]="app.t('إجمالي الوارد', 'Total In')"
            [value]="'+' + itemCardSummary().totalIn"
            icon="PackagePlus"
            tone="green"
          />
          <app-kpi-card
            [label]="app.t('إجمالي المنصرف', 'Total Out')"
            [value]="'-' + itemCardSummary().totalOut"
            icon="PackageMinus"
            tone="red"
          />
          <app-kpi-card
            [label]="app.t('الرصيد الحالي بالمخزن', 'Current Stock')"
            [value]="selectedProduct()?.stock ?? 0"
            icon="Boxes"
            tone="blue"
          />
        </div>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="px-5 py-3.5 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('سجل حركة الصنف', 'Movement History') }}</h3>
            @if (itemCardMovements().length > 0) {
              <div class="flex items-center gap-2 text-xs font-bold font-data">
                <span class="px-2.5 py-1 rounded-lg bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7]">+{{ itemCardSummary().totalIn }}</span>
                <span class="px-2.5 py-1 rounded-lg bg-[#BA1A1A]/10 text-[#BA1A1A] dark:text-[#FFB4AB]">-{{ itemCardSummary().totalOut }}</span>
              </div>
            }
          </div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                  <th [class]="tableThCls">{{ app.t('الحركة', 'Type') }}</th>
                  <th [class]="tableThCls">{{ app.t('المرجع', 'Ref #') }}</th>
                  <th [class]="tableThCls">{{ app.t('وارد', 'In') }}</th>
                  <th [class]="tableThCls">{{ app.t('منصرف', 'Out') }}</th>
                  <th [class]="tableThCls">{{ app.t('ملاحظة / الجهة', 'Note / Party') }}</th>
                </tr>
              </thead>
              <tbody>
                @if (itemCardMovements().length === 0) {
                  <tr>
                    <td colspan="6" class="py-12 text-center text-sm text-[#737686]">
                      <div class="flex flex-col items-center gap-2">
                        <lucide-icon name="Inbox" [size]="28" class="opacity-40" />
                        <span>{{ app.t('لا توجد حركات مسجلة لهذا الصنف حتى الآن', 'No movements recorded for this product') }}</span>
                      </div>
                    </td>
                  </tr>
                } @else {
                  @for (m of pagedItemCardMovements(); track $index) {
                    <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                      <td [class]="tableTdCls + ' font-data text-xs'">{{ m.date }}</td>
                      <td [class]="tableTdCls">
                        <app-status-label [tone]="m.kind === 'in' ? 'success' : 'danger'" [label]="m.type" />
                      </td>
                      <td [class]="tableTdCls + ' font-data text-xs font-semibold'">{{ m.ref }}</td>
                      <td [class]="tableTdCls + ' font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]'">
                        {{ m.qtyIn > 0 ? '+' + m.qtyIn : '—' }}
                      </td>
                      <td [class]="tableTdCls + ' font-data font-bold text-[#BA1A1A] dark:text-[#FFB4AB]'">
                        {{ m.qtyOut > 0 ? '-' + m.qtyOut : '—' }}
                      </td>
                      <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ m.note }}</td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>
          <app-pagination
            [totalItems]="itemCardMovements().length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        </div>
      } @else if (view() === 'reports-shifts') {
        <!-- ===== SHIFTS LOG ===== -->
        <app-page-header
          [title]="app.t('سجل الورديات وجلسات الكاشير', 'Shifts Log')"
          [subtitle]="app.t('متابعة الورديات المفتوحة والمغلقة وطباعة تقارير الإغلاق', 'Track open and closed shifts and print Z-reports')"
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <button type="button" (click)="app.openShift(1500)" [class]="btnPrimaryCls">
              <lucide-icon name="Clock" [size]="16" />
              <span>{{ app.t('فتح وردية جديدة', 'Open Shift') }}</span>
            </button>
          </div>
        </app-page-header>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-kpi-card
            [label]="app.t('إجمالي الورديات', 'Total Shifts')"
            [value]="app.state().shifts.length"
            icon="Clock"
            tone="slate"
          />
          <app-kpi-card
            [label]="app.t('ورديات مفتوحة حالياً', 'Open Shifts')"
            [value]="shiftSummary().openCount"
            icon="PlayCircle"
            tone="green"
          />
          <app-kpi-card
            [label]="app.t('إجمالي مبيعات الورديات', 'Total Shift Sales')"
            [value]="fmtMoney(shiftSummary().sales)"
            icon="TrendingUp"
            tone="blue"
          />
          <app-kpi-card
            [label]="app.t('النقد المحصّل', 'Cash Collected')"
            [value]="fmtMoney(shiftSummary().cash)"
            icon="Banknote"
            tone="amber"
          />
        </div>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-wrap gap-2">
            @for (opt of shiftFilterOpts; track opt.key) {
              <button
                type="button"
                (click)="statusFilter.set(opt.key); page.set(1)"
                [class]="
                  'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ' +
                  (statusFilter() === opt.key
                    ? 'bg-[#0057D9] text-white'
                    : 'bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:bg-[#DFE2F3]')
                "
              >
                {{ app.t(opt.ar, opt.en) }}
              </button>
            }
          </div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('المستخدم', 'User') }}</th>
                  <th [class]="tableThCls">{{ app.t('الفتح', 'Opened') }}</th>
                  <th [class]="tableThCls">{{ app.t('الإغلاق', 'Closed') }}</th>
                  <th [class]="tableThCls">{{ app.t('الفواتير', 'Invoices') }}</th>
                  <th [class]="tableThCls">{{ app.t('المبيعات', 'Sales') }}</th>
                  <th [class]="tableThCls">{{ app.t('النقد المحصل', 'Cash') }}</th>
                  <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                  <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (s of pagedShifts(); track s.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls">
                      <div class="font-semibold">{{ s.userName }}</div>
                      <div class="text-[11px] text-[#737686]">{{ s.roleLabel }}</div>
                    </td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ s.openedAt }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ s.closedAt || '—' }}</td>
                    <td [class]="tableTdCls + ' font-data font-semibold'">{{ s.invoicesCount }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">{{ fmtMoney(s.totalSales) }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(s.cashCollected) }}</td>
                    <td [class]="tableTdCls">
                      <app-status-label
                        [tone]="s.status === 'open' ? 'success' : 'neutral'"
                        [label]="s.status === 'open' ? app.t('مفتوحة', 'Open') : app.t('مغلقة', 'Closed')"
                      />
                    </td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-1.5">
                        <button
                          type="button"
                          (click)="printZReport(s)"
                          [class]="iconBtnCls"
                          [title]="app.t('طباعة تقرير الإغلاق', 'Print Z-Report')"
                          [attr.aria-label]="app.t('طباعة تقرير الإغلاق', 'Print Z-Report')"
                        >
                          <lucide-icon name="Printer" [size]="15" />
                        </button>
                        @if (s.status === 'open') {
                          <button
                            type="button"
                            (click)="app.closeShift(s.id)"
                            [class]="btnDangerCls + ' px-2.5 py-1 text-xs'"
                          >
                            {{ app.t('إغلاق', 'Close') }}
                          </button>
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pagination
            [totalItems]="filteredShifts().length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        </div>
      } @else if (view() === 'reports-batches') {
        <!-- ===== BATCHES & EXPIRY ===== -->
        <app-page-header
          [title]="app.t('تقرير الدُفعات وتواريخ الصلاحية', 'Batches & Expiry Report')"
          [subtitle]="app.t('رصد الأصناف منتهية الصلاحية والقريبة من الانتهاء مع تقييم المخاطر المالية', 'Monitor expired and expiring batches with cost-at-risk valuation')"
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="batches-expiry-report"
              [headers]="[app.t('الصنف', 'Product'), app.t('التشغيلة', 'Batch'), app.t('الانتهاء', 'Expiry'), app.t('الأيام المتبقية', 'Days Left'), app.t('الكمية', 'Qty'), app.t('قيمة المخاطر', 'Value')]"
              [rows]="batchesExportRows()"
            />
            <app-print-button
              [title]="app.t('تقرير الدُفعات وتواريخ الصلاحية', 'Batches & Expiry Report')"
              [headers]="[app.t('الصنف', 'Product'), app.t('التشغيلة', 'Batch'), app.t('الانتهاء', 'Expiry'), app.t('الأيام المتبقية', 'Days Left'), app.t('الكمية', 'Qty'), app.t('قيمة المخاطر', 'Value')]"
              [rows]="batchesExportRows()"
              [kpis]="batchesPrintKpis()"
            />
          </div>
        </app-page-header>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-kpi-card
            [label]="app.t('حرج (أقل من 30 يوماً)', 'Critical (<=30d)')"
            [value]="batchStats().critical"
            icon="AlertTriangle"
            [tone]="batchStats().critical > 0 ? 'red' : 'green'"
          />
          <app-kpi-card
            [label]="app.t('قريب الانتهاء (31-180 يوم)', 'Soon (31-180d)')"
            [value]="batchStats().soon"
            icon="CalendarClock"
            tone="amber"
          />
          <app-kpi-card
            [label]="app.t('آمن (أكثر من 6 أشهر)', 'Safe (>180d)')"
            [value]="batchStats().safe"
            icon="CheckCircle2"
            tone="green"
          />
          <app-kpi-card
            [label]="app.t('قيمة الأصناف الحرجة بالتكلفة', 'Value at Risk')"
            [value]="fmtMoney(batchStats().valueAtRisk)"
            icon="BadgeDollarSign"
            tone="red"
          />
        </div>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-col sm:flex-row gap-3 justify-between">
            <div class="flex flex-wrap gap-2">
              @for (b of batchFilterOpts; track b.key) {
                <button
                  type="button"
                  (click)="statusFilter.set(b.key); page.set(1)"
                  [class]="
                    'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ' +
                    (statusFilter() === b.key
                      ? 'bg-[#0057D9] text-white'
                      : 'bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:bg-[#DFE2F3]')
                  "
                >
                  {{ app.t(b.ar, b.en) }}
                </button>
              }
            </div>
            <div class="relative w-full sm:w-60">
              <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
                <lucide-icon name="Search" [size]="15" class="flex items-center" />
              </span>
              <input
                type="text"
                [ngModel]="searchQuery()"
                (ngModelChange)="searchQuery.set($event); page.set(1)"
                [placeholder]="app.t('بحث بالصنف أو التشغيلة...', 'Search product or batch...')"
                [class]="inputIconCls + ' pe-11'"
              />
              <div class="absolute inset-y-0 end-1.5 flex items-center">
                <app-search-lookup-button
                  [items]="reportLookupItems()"
                  [title]="app.t('دليل البحث في التقرير', 'Browse Report Records')"
                  [allowBarcodeScan]="true"
                  (picked)="searchQuery.set($event.barcode || $event.label); page.set(1)"
                />
              </div>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('رقم التشغيلة', 'Batch') }}</th>
                  <th [class]="tableThCls">{{ app.t('تاريخ الانتهاء', 'Expiry') }}</th>
                  <th [class]="tableThCls">{{ app.t('المتبقي', 'Days Left') }}</th>
                  <th [class]="tableThCls">{{ app.t('الكمية', 'Qty') }}</th>
                  <th [class]="tableThCls">{{ app.t('قيمة التكلفة', 'Cost Value') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (p of pagedBatches(); track p.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls + ' font-semibold'">{{ p.nameAr }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ p.batchNumber }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ p.expiryDate }}</td>
                    <td [class]="tableTdCls">
                      <app-status-label
                        [tone]="expiryTone(p.expiryDate)"
                        [label]="getDays(p.expiryDate) <= 0 ? app.t('منتهي', 'Expired') : getDays(p.expiryDate) + ' ' + app.t('يوم', 'd')"
                      />
                    </td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ p.stock }}</td>
                    <td [class]="tableTdCls + ' font-data font-semibold'">{{ fmtMoney(p.stock * p.buyPrice) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pagination
            [totalItems]="filteredBatches().length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        </div>
      } @else if (view() === 'reports-purchases') {
        <!-- ===== PURCHASES ===== -->
        <app-page-header
          [title]="app.t('تقرير المشتريات والتوريدات', 'Purchases Report')"
          [subtitle]="app.t('متابعة فواتير التوريد والمدفوعات والأرصدة المستحقة للموردين', 'Track supplier invoices, paid amounts, and balances')"
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="purchases-report"
              [headers]="[app.t('الفاتورة', 'Invoice'), app.t('المورد', 'Supplier'), app.t('التاريخ', 'Date'), app.t('التكلفة', 'Total'), app.t('المدفوع', 'Paid')]"
              [rows]="purchasesExportRows()"
            />
            <app-print-button
              [title]="app.t('تقرير المشتريات والتوريدات', 'Purchases Report')"
              [headers]="[app.t('الفاتورة', 'Invoice'), app.t('المورد', 'Supplier'), app.t('التاريخ', 'Date'), app.t('التكلفة', 'Total'), app.t('المدفوع', 'Paid')]"
              [rows]="purchasesExportRows()"
              [kpis]="purchasesPrintKpis()"
            />
          </div>
        </app-page-header>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-kpi-card [label]="app.t('عدد فواتير الشراء', 'Purchase Invoices')" [value]="app.state().purchases.length" icon="ShoppingBag" tone="slate" />
          <app-kpi-card [label]="app.t('إجمالي المشتريات', 'Total Cost')" [value]="fmtMoney(purchaseSummary().total)" icon="TrendingUp" tone="blue" />
          <app-kpi-card [label]="app.t('المدفوع للموردين', 'Total Paid')" [value]="fmtMoney(purchaseSummary().paid)" icon="CheckCircle2" tone="green" />
          <app-kpi-card [label]="app.t('المتبقي آجل', 'Remaining Due')" [value]="fmtMoney(purchaseSummary().due)" icon="AlertTriangle" [tone]="purchaseSummary().due > 0 ? 'amber' : 'green'" />
        </div>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-col sm:flex-row gap-3 justify-between">
            <div class="relative flex-1 max-w-sm">
              <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
                <lucide-icon name="Search" [size]="15" class="flex items-center" />
              </span>
              <input
                type="text"
                [ngModel]="searchQuery()"
                (ngModelChange)="searchQuery.set($event); page.set(1)"
                [placeholder]="app.t('بحث برقم الفاتورة أو المورد...', 'Search invoice or supplier...')"
                [class]="inputIconCls + ' pe-11'"
              />
              <div class="absolute inset-y-0 end-1.5 flex items-center">
                <app-search-lookup-button
                  [items]="reportLookupItems()"
                  [title]="app.t('دليل البحث في المشتريات', 'Browse Purchases')"
                  (picked)="searchQuery.set($event.label); page.set(1)"
                />
              </div>
            </div>
            <select [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); page.set(1)" [class]="inputCls + ' sm:w-44'">
              <option value="all">{{ app.t('كل الحالات', 'All Statuses') }}</option>
              <option value="paid">{{ app.t('مسدد', 'Paid') }}</option>
              <option value="partial">{{ app.t('جزئي', 'Partial') }}</option>
              <option value="credit">{{ app.t('آجل', 'Credit') }}</option>
            </select>
            <div class="flex items-center gap-2 text-xs font-bold shrink-0">
              <span class="px-2.5 py-1.5 rounded-lg bg-[#0057D9]/10 text-[#0057D9] dark:text-[#84CFFF] font-data">{{ fmtMoney(purchaseSummary().total) }}</span>
              <span class="px-2.5 py-1.5 rounded-lg bg-[#BA1A1A]/10 text-[#BA1A1A] dark:text-[#FFB4AB] font-data">{{ app.t('متبقي', 'Due') }}: {{ fmtMoney(purchaseSummary().due) }}</span>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('الفاتورة', 'Invoice') }}</th>
                  <th [class]="tableThCls">{{ app.t('المورد', 'Supplier') }}</th>
                  <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                  <th [class]="tableThCls">{{ app.t('الإجمالي', 'Total') }}</th>
                  <th [class]="tableThCls">{{ app.t('المدفوع', 'Paid') }}</th>
                  <th [class]="tableThCls">{{ app.t('المتبقي', 'Due') }}</th>
                  <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (p of pagedPurchases(); track p.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#60A5FA]'">{{ p.number }}</td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ p.supplierName }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ p.date }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ fmtMoney(p.totalCost) }}</td>
                    <td [class]="tableTdCls + ' font-data text-[#0F7A43] dark:text-[#6EE7B7]'">{{ fmtMoney(p.paidAmount) }}</td>
                    <td [class]="tableTdCls + ' font-data font-semibold text-[#BA1A1A] dark:text-[#FFB4AB]'">{{ fmtMoney(p.totalCost - p.paidAmount) }}</td>
                    <td [class]="tableTdCls">
                      <app-status-label
                        [tone]="p.status === 'paid' ? 'success' : p.status === 'partial' ? 'warning' : 'danger'"
                        [label]="p.status === 'paid' ? app.t('مسدد', 'Paid') : p.status === 'partial' ? app.t('جزئي', 'Partial') : app.t('آجل', 'Credit')"
                      />
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pagination
            [totalItems]="filteredPurchases().length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        </div>
      } @else if (view() === 'reports-sales-returns' || view() === 'reports-purchase-returns') {
        <!-- ===== RETURNS ===== -->
        <app-page-header
          [title]="
            view() === 'reports-sales-returns'
              ? app.t('تقرير مرتجع المبيعات', 'Sales Returns Report')
              : app.t('تقرير مرتجع المشتريات', 'Purchase Returns Report')
          "
          [subtitle]="app.t('تفاصيل السندات المرتجعة والأسباب والقيمة المالية', 'Detailed returned records, reasons, and amounts')"
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              [filename]="view() === 'reports-sales-returns' ? 'sales-returns-report' : 'purchase-returns-report'"
              [headers]="[app.t('السند', 'Return #'), app.t('الصنف', 'Product'), app.t('الجهة', 'Party'), app.t('الكمية', 'Qty'), app.t('القيمة', 'Amount')]"
              [rows]="returnsExportRows()"
            />
            <app-print-button
              [title]="view() === 'reports-sales-returns' ? app.t('تقرير مرتجع المبيعات', 'Sales Returns Report') : app.t('تقرير مرتجع المشتريات', 'Purchase Returns Report')"
              [headers]="[app.t('السند', 'Return #'), app.t('الصنف', 'Product'), app.t('الجهة', 'Party'), app.t('الكمية', 'Qty'), app.t('القيمة', 'Amount')]"
              [rows]="returnsExportRows()"
            />
          </div>
        </app-page-header>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <app-kpi-card [label]="app.t('عدد سندات المرتجع', 'Return Records')" [value]="filteredReturns().length" icon="Undo2" tone="slate" />
          <app-kpi-card [label]="app.t('إجمالي الكميات المرتجعة', 'Returned Units')" [value]="returnsSummary().qty" icon="Boxes" tone="amber" />
          <app-kpi-card [label]="app.t('إجمالي القيمة المالية', 'Total Amount')" [value]="fmtMoney(returnsSummary().amount)" icon="BadgeDollarSign" tone="red" />
        </div>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-wrap items-center justify-between gap-3">
            <div class="relative flex-1 max-w-sm">
              <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
                <lucide-icon name="Search" [size]="15" class="flex items-center" />
              </span>
              <input
                type="text"
                [ngModel]="searchQuery()"
                (ngModelChange)="searchQuery.set($event); page.set(1)"
                [placeholder]="app.t('بحث بالسند أو الصنف أو الجهة...', 'Search return, product, or party...')"
                [class]="inputIconCls + ' pe-11'"
              />
              <div class="absolute inset-y-0 end-1.5 flex items-center">
                <app-search-lookup-button
                  [items]="reportLookupItems()"
                  [title]="app.t('دليل البحث في المرتجعات', 'Browse Returns')"
                  (picked)="searchQuery.set($event.label); page.set(1)"
                />
              </div>
            </div>
            @if (filteredReturns().length > 0) {
              <div class="flex items-center gap-2 text-xs font-bold">
                <span class="px-2.5 py-1.5 rounded-lg bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] font-data">{{ returnsSummary().qty }} {{ app.t('وحدة', 'units') }}</span>
                <span class="px-2.5 py-1.5 rounded-lg bg-[#BA1A1A]/10 text-[#BA1A1A] dark:text-[#FFB4AB] font-data">{{ fmtMoney(returnsSummary().amount) }}</span>
              </div>
            }
          </div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('السند', 'Return #') }}</th>
                  <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                  <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('الجهة', 'Party') }}</th>
                  <th [class]="tableThCls">{{ app.t('الكمية', 'Qty') }}</th>
                  <th [class]="tableThCls">{{ app.t('القيمة', 'Amount') }}</th>
                  <th [class]="tableThCls">{{ app.t('السبب', 'Reason') }}</th>
                </tr>
              </thead>
              <tbody>
                @if (filteredReturns().length === 0) {
                  <tr>
                    <td colspan="7" class="py-10 text-center text-sm text-[#737686]">
                      {{ app.t('لا توجد مرتجعات مطابقة للبحث', 'No matching returns found') }}
                    </td>
                  </tr>
                } @else {
                  @for (r of pagedReturns(); track r.id) {
                    <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                      <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#60A5FA]'">{{ r.number }}</td>
                      <td [class]="tableTdCls + ' font-data text-xs'">{{ r.date }}</td>
                      <td [class]="tableTdCls + ' font-semibold'">{{ r.productName }}</td>
                      <td [class]="tableTdCls">{{ r.partyName }}</td>
                      <td [class]="tableTdCls + ' font-data font-semibold'">{{ r.qty }}</td>
                      <td [class]="tableTdCls + ' font-data font-bold'">{{ fmtMoney(r.amount) }}</td>
                      <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ r.reason }}</td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>
          <app-pagination
            [totalItems]="filteredReturns().length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        </div>
      } @else if (view() === 'reports-stock-vouchers' || view() === 'reports-vouchers-log') {
        <!-- ===== STOCK VOUCHERS ===== -->
        <app-page-header
          [title]="
            view() === 'reports-vouchers-log'
              ? app.t('سجل الأذون المخزنية الكامل', 'Full Vouchers Log')
              : app.t('تقرير أذون الإضافة والصرف والتالف', 'Stock Vouchers Report')
          "
          [subtitle]="app.t('جميع عمليات الإضافة والصرف والتسويات المخزنية المسجلة', 'All recorded stock in, stock out, and damage vouchers')"
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="stock-vouchers-report"
              [headers]="[app.t('رقم السند', 'Voucher #'), app.t('النوع', 'Type'), app.t('الصنف', 'Product'), app.t('الكمية', 'Qty'), app.t('القيمة', 'Value'), app.t('السبب', 'Reason')]"
              [rows]="vouchersExportRows()"
            />
            <app-print-button
              [title]="app.t('تقرير الأذون المخزنية', 'Stock Vouchers Report')"
              [headers]="[app.t('رقم السند', 'Voucher #'), app.t('النوع', 'Type'), app.t('الصنف', 'Product'), app.t('الكمية', 'Qty'), app.t('القيمة', 'Value'), app.t('السبب', 'Reason')]"
              [rows]="vouchersExportRows()"
            />
          </div>
        </app-page-header>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-kpi-card [label]="app.t('إجمالي الأذون', 'Total Vouchers')" [value]="voucherSummary().count" icon="ArrowLeftRight" tone="slate" />
          <app-kpi-card [label]="app.t('إذن إضافة', 'Stock In')" [value]="voucherSummary().inQty + ' ' + app.t('وحدة', 'u')" icon="PackagePlus" tone="green" />
          <app-kpi-card [label]="app.t('إذن صرف', 'Stock Out')" [value]="voucherSummary().outQty + ' ' + app.t('وحدة', 'u')" icon="PackageMinus" tone="blue" />
          <app-kpi-card [label]="app.t('تالف ومعدم', 'Damaged')" [value]="voucherSummary().damagedQty + ' ' + app.t('وحدة', 'u')" icon="PackageX" tone="red" />
        </div>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-col sm:flex-row gap-3 justify-between">
            <div class="flex flex-wrap gap-2">
              @for (opt of voucherFilterOpts; track opt.key) {
                <button
                  type="button"
                  (click)="statusFilter.set(opt.key); page.set(1)"
                  [class]="
                    'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ' +
                    (statusFilter() === opt.key
                      ? 'bg-[#0057D9] text-white'
                      : 'bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:bg-[#DFE2F3]')
                  "
                >
                  {{ app.t(opt.ar, opt.en) }}
                </button>
              }
            </div>
            <div class="flex items-center gap-2 flex-wrap">
              <div class="relative w-full sm:w-56">
                <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
                  <lucide-icon name="Search" [size]="15" class="flex items-center" />
                </span>
                <input
                  type="text"
                  [ngModel]="searchQuery()"
                  (ngModelChange)="searchQuery.set($event); page.set(1)"
                  [placeholder]="app.t('بحث بالسند أو الصنف...', 'Search voucher or product...')"
                  [class]="inputIconCls + ' pe-11'"
                />
                <div class="absolute inset-y-0 end-1.5 flex items-center">
                  <app-search-lookup-button
                    [items]="reportLookupItems()"
                    [title]="app.t('دليل البحث في السندات', 'Browse Vouchers')"
                    (picked)="searchQuery.set($event.label); page.set(1)"
                  />
                </div>
              </div>
              <span class="px-2.5 py-1.5 rounded-lg bg-[#0057D9]/10 text-[#0057D9] dark:text-[#84CFFF] text-xs font-data font-bold whitespace-nowrap">{{ fmtMoney(voucherSummary().valSum) }}</span>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('رقم السند', 'Voucher #') }}</th>
                  <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                  <th [class]="tableThCls">{{ app.t('النوع', 'Type') }}</th>
                  <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('الكمية', 'Qty') }}</th>
                  <th [class]="tableThCls">{{ app.t('القيمة', 'Value') }}</th>
                  <th [class]="tableThCls">{{ app.t('السبب', 'Reason') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (v of pagedVouchers(); track v.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#60A5FA]'">{{ v.number }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ v.date }}</td>
                    <td [class]="tableTdCls">
                      <app-status-label
                        [tone]="v.kind === 'in' ? 'success' : v.kind === 'out' ? 'info' : 'danger'"
                        [label]="v.kind === 'in' ? app.t('إضافة', 'In') : v.kind === 'out' ? app.t('صرف', 'Out') : app.t('تالف', 'Damaged')"
                      />
                    </td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ v.productName }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ v.qty }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(v.value) }}</td>
                    <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ v.reason }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pagination
            [totalItems]="filteredVouchers().length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        </div>
      } @else if (view() === 'reports-treasury') {
        <!-- ===== TREASURY REPORT ===== -->
        <app-page-header
          [title]="app.t('تقرير حركة الخزينة والسيولة', 'Treasury Cashflow Report')"
          [subtitle]="app.t('تتبع كامل للتدفقات النقدية الداخلة والخارجة والرصيد التراكمي', 'Complete inflow, outflow, and running cash balance')"
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="treasury-report"
              [headers]="[app.t('الحركة', 'Entry'), app.t('التاريخ', 'Date'), app.t('المصدر', 'Source'), app.t('البيان', 'Description'), app.t('المبلغ', 'Amount'), app.t('الرصيد', 'Balance')]"
              [rows]="treasuryExportRows()"
            />
            <app-print-button
              [title]="app.t('تقرير حركة الخزينة والسيولة', 'Treasury Cashflow Report')"
              [headers]="[app.t('الحركة', 'Entry'), app.t('التاريخ', 'Date'), app.t('المصدر', 'Source'), app.t('البيان', 'Description'), app.t('المبلغ', 'Amount'), app.t('الرصيد', 'Balance')]"
              [rows]="treasuryExportRows()"
              [kpis]="treasuryPrintKpis()"
            />
          </div>
        </app-page-header>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-kpi-card [label]="app.t('الرصيد الحالي للخزينة', 'Current Balance')" [value]="fmtMoney(app.state().treasuryBalance)" icon="Wallet" tone="blue" />
          <app-kpi-card [label]="app.t('إجمالي الإيداعات (داخل)', 'Total Inflow')" [value]="fmtMoney(treasurySummary().totalIn)" icon="ArrowDownLeft" tone="green" />
          <app-kpi-card [label]="app.t('إجمالي المصروفات (خارج)', 'Total Outflow')" [value]="fmtMoney(treasurySummary().totalOut)" icon="ArrowUpRight" tone="red" />
          <app-kpi-card [label]="app.t('صافي التدفق النقدي', 'Net Cashflow')" [value]="fmtMoney(treasurySummary().totalIn - treasurySummary().totalOut)" icon="BadgeDollarSign" [tone]="treasurySummary().totalIn >= treasurySummary().totalOut ? 'green' : 'red'" />
        </div>

        <div [class]="cardCls + ' p-5'">
          <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED] mb-4">
            {{ app.t('التدفقات النقدية الداخلة مقابل الخارجة', 'Inflow vs Outflow') }}
          </h2>
          <div dir="ltr">
            <app-chart-canvas type="bar" [data]="treasuryChartData()" [options]="verticalSingleBarOptions()" [height]="220" />
          </div>
        </div>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-col sm:flex-row gap-3 justify-between">
            <div class="flex gap-2">
              @for (opt of treasuryFilterOpts; track opt.key) {
                <button
                  type="button"
                  (click)="statusFilter.set(opt.key); page.set(1)"
                  [class]="
                    'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ' +
                    (statusFilter() === opt.key
                      ? 'bg-[#0057D9] text-white'
                      : 'bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:bg-[#DFE2F3]')
                  "
                >
                  {{ app.t(opt.ar, opt.en) }}
                </button>
              }
            </div>
            <div class="relative w-full sm:w-64">
              <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
                <lucide-icon name="Search" [size]="15" class="flex items-center" />
              </span>
              <input
                type="text"
                [ngModel]="searchQuery()"
                (ngModelChange)="searchQuery.set($event); page.set(1)"
                [placeholder]="app.t('بحث بالبيان أو المصدر...', 'Search description or source...')"
                [class]="inputIconCls + ' pe-11'"
              />
              <div class="absolute inset-y-0 end-1.5 flex items-center">
                <app-search-lookup-button
                  [items]="reportLookupItems()"
                  [title]="app.t('دليل البحث في الخزينة', 'Browse Treasury')"
                  (picked)="searchQuery.set($event.label); page.set(1)"
                />
              </div>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('الحركة', 'Entry') }}</th>
                  <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                  <th [class]="tableThCls">{{ app.t('المصدر', 'Source') }}</th>
                  <th [class]="tableThCls">{{ app.t('البيان', 'Description') }}</th>
                  <th [class]="tableThCls">{{ app.t('المبلغ', 'Amount') }}</th>
                  <th [class]="tableThCls">{{ app.t('الرصيد بعد الحركة', 'Balance After') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (tr of pagedTreasury(); track tr.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#60A5FA]'">{{ tr.number }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ tr.date }} {{ tr.time }}</td>
                    <td [class]="tableTdCls + ' text-xs font-semibold'">{{ tr.source }}</td>
                    <td [class]="tableTdCls">{{ tr.description }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold ' + (tr.type === 'in' ? 'text-[#0F7A43] dark:text-[#6EE7B7]' : 'text-[#BA1A1A] dark:text-[#FFB4AB]')">
                      {{ tr.type === 'in' ? '+' : '-' }}{{ fmtMoney(tr.amount) }}
                    </td>
                    <td [class]="tableTdCls + ' font-data font-semibold'">{{ fmtMoney(tr.balanceAfter) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pagination
            [totalItems]="filteredTreasury().length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        </div>
      } @else {
        <!-- ===== STOCK COUNTS LOG ===== -->
        <app-page-header
          [title]="app.t('سجل محاضر الجرد المخزني', 'Stock Counts Log')"
          [subtitle]="app.t('تاريخ عمليات الجرد والفروقات الكمية والمالية المسجلة', 'History of stock counts with unit and financial variances')"
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="stock-counts-log"
              [headers]="[app.t('رقم الجرد', 'Count #'), app.t('التاريخ', 'Date'), app.t('النطاق', 'Scope'), app.t('الأصناف', 'Items'), app.t('فارق الوحدات', 'Variance Units'), app.t('قيمة الفارق', 'Variance Value'), app.t('بواسطة', 'By')]"
              [rows]="countsExportRows()"
            />
            <app-print-button
              [title]="app.t('سجل محاضر الجرد المخزني', 'Stock Counts Log')"
              [headers]="[app.t('رقم الجرد', 'Count #'), app.t('التاريخ', 'Date'), app.t('النطاق', 'Scope'), app.t('الأصناف', 'Items'), app.t('فارق الوحدات', 'Variance Units'), app.t('قيمة الفارق', 'Variance Value'), app.t('بواسطة', 'By')]"
              [rows]="countsExportRows()"
            />
          </div>
        </app-page-header>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-kpi-card [label]="app.t('عدد محاضر الجرد', 'Total Counts')" [value]="app.state().stockCounts.length" icon="ClipboardCheck" tone="blue" />
          <app-kpi-card [label]="app.t('إجمالي الأصناف المجردة', 'Items Counted')" [value]="countsSummary().items" icon="Boxes" tone="slate" />
          <app-kpi-card [label]="app.t('صافي فارق الوحدات', 'Net Variance Units')" [value]="countsSummary().units" icon="ArrowLeftRight" [tone]="countsSummary().units < 0 ? 'red' : 'green'" />
          <app-kpi-card [label]="app.t('صافي قيمة الفروقات', 'Net Variance Value')" [value]="fmtMoney(countsSummary().value)" icon="BadgeDollarSign" [tone]="countsSummary().value < 0 ? 'red' : 'green'" />
        </div>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('رقم الجرد', 'Count #') }}</th>
                  <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                  <th [class]="tableThCls">{{ app.t('النطاق', 'Scope') }}</th>
                  <th [class]="tableThCls">{{ app.t('عدد الأصناف', 'Items') }}</th>
                  <th [class]="tableThCls">{{ app.t('فارق الوحدات', 'Variance Units') }}</th>
                  <th [class]="tableThCls">{{ app.t('قيمة الفارق', 'Variance Value') }}</th>
                  <th [class]="tableThCls">{{ app.t('بواسطة', 'By') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (c of pagedStockCounts(); track c.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#60A5FA]'">{{ c.number }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ c.date }}</td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ c.scope }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ c.itemsCounted }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold ' + (c.varianceUnits < 0 ? 'text-[#BA1A1A] dark:text-[#FFB4AB]' : 'text-[#0F7A43] dark:text-[#6EE7B7]')">
                      {{ c.varianceUnits > 0 ? '+' + c.varianceUnits : c.varianceUnits }}
                    </td>
                    <td [class]="tableTdCls + ' font-data font-semibold'">{{ fmtMoney(c.varianceValue) }}</td>
                    <td [class]="tableTdCls + ' text-xs'">{{ c.createdBy }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pagination
            [totalItems]="app.state().stockCounts.length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        </div>
      }
    </div>
  `,
})
export class ReportsComponent implements OnInit {
  readonly app = inject(AppStateService);
  private readonly route = inject(ActivatedRoute);
  private readonly printService = inject(PrintService);

  readonly view = signal<ViewId>('reports');
  readonly itemCardProdId = signal<string>('p-1');
  readonly searchQuery = signal<string>('');
  readonly statusFilter = signal<string>('all');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly catPage = signal(1);
  readonly catPageSize = signal(10);

  readonly pageOffset = computed(() => (this.page() - 1) * this.pageSize());

  private slicePage<T>(list: readonly T[], page: number, pageSize: number): T[] {
    const maxPage = Math.max(1, Math.ceil(list.length / pageSize));
    const p = Math.min(page, maxPage);
    const start = (p - 1) * pageSize;
    return list.slice(start, start + pageSize);
  }

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly inputIconCls = inputIconCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly btnDangerCls = btnDangerCls;
  readonly iconBtnCls = iconBtnCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;

  readonly shiftFilterOpts = [
    { key: 'all', ar: 'الكل', en: 'All' },
    { key: 'open', ar: 'مفتوحة', en: 'Open' },
    { key: 'closed', ar: 'مغلقة', en: 'Closed' },
  ];

  readonly batchFilterOpts = [
    { key: 'all', ar: 'الكل', en: 'All' },
    { key: 'critical', ar: 'حرج (≤30 يوم)', en: 'Critical (≤30d)' },
    { key: 'soon', ar: 'قريب (31-180 يوم)', en: 'Soon (31-180d)' },
    { key: 'safe', ar: 'آمن (>180 يوم)', en: 'Safe (>180d)' },
  ];

  readonly voucherFilterOpts = [
    { key: 'all', ar: 'الكل', en: 'All' },
    { key: 'in', ar: 'إضافة', en: 'In' },
    { key: 'out', ar: 'صرف', en: 'Out' },
    { key: 'damaged', ar: 'تالف', en: 'Damaged' },
  ];

  readonly treasuryFilterOpts = [
    { key: 'all', ar: 'الكل', en: 'All' },
    { key: 'in', ar: 'إيداعات (داخل)', en: 'Inflow' },
    { key: 'out', ar: 'مصروفات (خارج)', en: 'Outflow' },
  ];

  private readonly productCatMap = computed(() => {
    const map = new Map<string, string>();
    for (const p of this.app.state().products) map.set(p.id, p.categoryId);
    return map;
  });

  private readonly categoryNameMap = computed(() => {
    const lang = this.app.lang();
    const map = new Map<string, string>();
    for (const c of this.app.state().categories) map.set(c.id, lang === 'ar' ? c.nameAr : c.nameEn);
    return map;
  });

  readonly totals = computed(() => {
    const s = this.app.state();
    const salesTotal = s.sales.reduce((acc, i) => acc + i.total, 0);
    const grossProfit = s.sales.reduce((acc, i) => acc + i.profit, 0);
    const cogs = Math.max(0, salesTotal - grossProfit);
    const expensesTotal = s.expenses.reduce((acc, e) => acc + e.amount, 0);
    const netProfit = grossProfit - expensesTotal;
    const inventoryCost = s.products.reduce((acc, p) => acc + p.stock * p.buyPrice, 0);
    const inventoryRetail = s.products.reduce((acc, p) => acc + p.stock * p.sellPrice, 0);
    return { salesTotal, grossProfit, cogs, expensesTotal, netProfit, inventoryCost, inventoryRetail };
  });

  readonly grossMarginSub = computed(() => {
    const t = this.totals();
    if (t.salesTotal <= 0) return '';
    return `${this.app.t('هامش إجمالي', 'Gross Margin')} ${((t.grossProfit / t.salesTotal) * 100).toFixed(1)}%`;
  });

  readonly netMarginSub = computed(() => {
    const t = this.totals();
    if (t.salesTotal <= 0) return '';
    return `${this.app.t('هامش صافي', 'Net Margin')} ${((t.netProfit / t.salesTotal) * 100).toFixed(1)}%`;
  });

  readonly inventoryMarginSub = computed(() => {
    const t = this.totals();
    if (t.inventoryRetail <= 0) return '';
    return `${this.app.t('هامش متوقع', 'Est. Margin')} ${(((t.inventoryRetail - t.inventoryCost) / t.inventoryRetail) * 100).toFixed(1)}%`;
  });

  readonly lowStockCount = computed(() =>
    this.app.state().products.filter((p) => p.stock <= p.minStock).length
  );

  // O(1) category aggregation
  readonly categoryData = computed(() => {
    const s = this.app.state();
    const lang = this.app.lang();
    const pCat = this.productCatMap();
    const revMap = new Map<string, { sales: number; profit: number }>();

    for (const inv of s.sales) {
      for (const it of inv.items) {
        const cid = pCat.get(it.productId);
        if (!cid) continue;
        const cur = revMap.get(cid) || { sales: 0, profit: 0 };
        cur.sales += it.unitPrice * it.qty - it.discount;
        cur.profit += (it.unitPrice - it.costPrice) * it.qty - it.discount;
        revMap.set(cid, cur);
      }
    }

    const rows = s.categories
      .map((cat) => {
        const agg = revMap.get(cat.id) || { sales: 0, profit: 0 };
        return {
          id: cat.id,
          name: lang === 'ar' ? cat.nameAr : cat.nameEn,
          sales: Math.round(agg.sales * 100) / 100,
          profit: Math.round(agg.profit * 100) / 100,
          margin: agg.sales > 0 ? (agg.profit / agg.sales) * 100 : 0,
        };
      })
      .filter((x) => x.sales > 0)
      .sort((a, b) => b.sales - a.sales);

    const maxSales = rows[0]?.sales || 1;
    return rows.map((r) => ({ ...r, share: (r.sales / maxSales) * 100 }));
  });

  readonly categoryTotals = computed(() => {
    const rows = this.categoryData();
    const sales = rows.reduce((a, r) => a + r.sales, 0);
    const profit = rows.reduce((a, r) => a + r.profit, 0);
    return { sales, profit, margin: sales > 0 ? (profit / sales) * 100 : 0 };
  });

  readonly topSelling = computed(() => {
    const map = new Map<string, { productId: string; name: string; qty: number; revenue: number; profit: number }>();
    for (const inv of this.app.state().sales) {
      for (const it of inv.items) {
        const cur = map.get(it.productId) || { productId: it.productId, name: it.nameAr, qty: 0, revenue: 0, profit: 0 };
        cur.qty += it.qty;
        cur.revenue += it.unitPrice * it.qty - it.discount;
        cur.profit += (it.unitPrice - it.costPrice) * it.qty - it.discount;
        map.set(it.productId, cur);
      }
    }
    const sorted = [...map.values()].sort((a, b) => b.revenue - a.revenue);
    const totalRev = sorted.reduce((a, x) => a + x.revenue, 0) || 1;
    return sorted.map((x) => ({
      ...x,
      margin: x.revenue > 0 ? (x.profit / x.revenue) * 100 : 0,
      share: (x.revenue / totalRev) * 100,
    }));
  });

  readonly filteredTopProfit = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    return [...this.topSelling()]
      .sort((a, b) => b.profit - a.profit)
      .filter((x) => !q || x.name.toLowerCase().includes(q));
  });

  readonly filteredTopSelling = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    return this.topSelling().filter((x) => !q || x.name.toLowerCase().includes(q));
  });

  readonly reportLookupItems = computed<PickerItem[]>(() => {
    const v = this.view();
    const st = this.app.state();
    if (v === 'reports-purchases') {
      return st.purchases.map((p) => ({
        id: p.id,
        label: p.number,
        sublabel: `${p.supplierName} · ${p.date}`,
        meta: this.fmtMoney(p.totalCost),
      }));
    }
    if (v === 'reports-sales-returns' || v === 'reports-purchase-returns') {
      const kind = v === 'reports-sales-returns' ? 'sale' : 'purchase';
      return st.returns
        .filter((r) => r.kind === kind)
        .map((r) => ({
          id: r.id,
          label: r.number,
          sublabel: `${r.partyName} · ${r.productName}`,
          meta: this.fmtMoney(r.amount),
        }));
    }
    if (v === 'reports-treasury') {
      return st.treasury.map((t) => ({
        id: t.id,
        label: t.description,
        sublabel: `${t.source} · ${t.date}`,
        meta: this.fmtMoney(t.amount),
      }));
    }
    if (v === 'reports-stock-vouchers' || v === 'reports-vouchers-log') {
      return st.stockVouchers.map((sv) => ({
        id: sv.id,
        label: sv.number,
        sublabel: `${sv.productName} · ${sv.date}`,
        meta: `${sv.qty}`,
      }));
    }
    return st.products.map((p) => ({
      id: p.id,
      label: this.app.lang() === 'ar' ? p.nameAr : p.nameEn,
      sublabel: p.batchNumber,
      barcode: p.barcode,
      badge: `${this.app.t('الرصيد', 'Stock')}: ${p.stock}`,
      meta: this.fmtMoney(p.sellPrice),
    }));
  });

  readonly topSellingSummary = computed(() => {
    const rows = this.topSelling();
    return {
      qty: rows.reduce((a, x) => a + x.qty, 0),
      revenue: rows.reduce((a, x) => a + x.revenue, 0),
      profit: rows.reduce((a, x) => a + x.profit, 0),
    };
  });

  readonly filteredInventory = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const cat = this.statusFilter();
    return this.app.state().products.filter((p) => {
      const okCat = cat === 'all' || p.categoryId === cat;
      const okQ = !q || p.nameAr.toLowerCase().includes(q) || p.nameEn.toLowerCase().includes(q) || p.barcode.includes(q);
      return okCat && okQ;
    });
  });

  readonly inventorySum = computed(() => {
    const rows = this.filteredInventory();
    return {
      qty: rows.reduce((a, p) => a + p.stock, 0),
      cost: rows.reduce((a, p) => a + p.stock * p.buyPrice, 0),
      retail: rows.reduce((a, p) => a + p.stock * p.sellPrice, 0),
    };
  });

  readonly cashierStats = computed(() => {
    const map = new Map<string, { id: string; name: string; invoices: number; sales: number; profit: number }>();
    for (const inv of this.app.state().sales) {
      const cur = map.get(inv.cashierId) || { id: inv.cashierId, name: inv.cashierName, invoices: 0, sales: 0, profit: 0 };
      cur.invoices += 1;
      cur.sales += inv.total;
      cur.profit += inv.profit;
      map.set(inv.cashierId, cur);
    }
    const sorted = [...map.values()].sort((a, b) => b.sales - a.sales);
    const totalSales = sorted.reduce((a, c) => a + c.sales, 0) || 1;
    return sorted.map((c) => ({ ...c, share: (c.sales / totalSales) * 100 }));
  });

  readonly overallAvgTicket = computed(() => {
    const count = this.app.state().sales.length;
    return count > 0 ? this.totals().salesTotal / count : 0;
  });

  readonly selectedProduct = computed<Product | undefined>(() =>
    this.app.state().products.find((p) => p.id === this.itemCardProdId())
  );

  readonly itemCardPickerItems = computed<PickerItem[]>(() =>
    this.app.state().products.map((p) => ({
      id: p.id,
      label: this.app.lang() === 'ar' ? p.nameAr : p.nameEn,
      sublabel: p.batchNumber,
      barcode: p.barcode,
      extraCodes: [p.gtin, p.itemCode, ...(p.extraBarcodes?.map((b) => b.code) || [])].filter((c): c is string => !!c),
      badge: `${this.app.t('الرصيد', 'Stock')}: ${p.stock}`,
      meta: this.fmtMoney(p.sellPrice),
    }))
  );

  readonly itemCardMovements = computed<ItemMovementRow[]>(() => {
    const s = this.app.state();
    const pid = this.itemCardProdId();
    const entries: ItemMovementRow[] = [];
    for (const inv of s.sales) {
      const found = inv.items.find((it) => it.productId === pid);
      if (found) {
        entries.push({ date: `${inv.date} ${inv.time}`, type: this.app.t('بيع', 'Sale'), kind: 'out', ref: inv.number, qtyIn: 0, qtyOut: found.qty, note: inv.customerName });
      }
    }
    for (const pur of s.purchases) {
      const found = pur.items.find((it) => it.productId === pid);
      if (found) {
        entries.push({ date: pur.date, type: this.app.t('شراء', 'Purchase'), kind: 'in', ref: pur.number, qtyIn: found.qty, qtyOut: 0, note: pur.supplierName });
      }
    }
    for (const v of s.stockVouchers) {
      if (v.productId === pid) {
        entries.push({
          date: v.date,
          type: v.kind === 'in' ? this.app.t('إذن إضافة', 'Stock In') : v.kind === 'out' ? this.app.t('إذن صرف', 'Stock Out') : this.app.t('تالف', 'Damaged'),
          kind: v.kind === 'in' ? 'in' : 'out',
          ref: v.number,
          qtyIn: v.kind === 'in' ? v.qty : 0,
          qtyOut: v.kind !== 'in' ? v.qty : 0,
          note: v.reason,
        });
      }
    }
    for (const r of s.returns) {
      if (r.productId === pid) {
        entries.push({
          date: r.date,
          type: r.kind === 'sale' ? this.app.t('مرتجع مبيعات', 'Sale Return') : this.app.t('مرتجع مشتريات', 'Purchase Return'),
          kind: r.kind === 'sale' ? 'in' : 'out',
          ref: r.number,
          qtyIn: r.kind === 'sale' ? r.qty : 0,
          qtyOut: r.kind === 'purchase' ? r.qty : 0,
          note: r.reason,
        });
      }
    }
    return entries.sort((a, b) => b.date.localeCompare(a.date));
  });

  readonly itemCardSummary = computed(() => {
    const rows = this.itemCardMovements();
    return { totalIn: rows.reduce((a, r) => a + r.qtyIn, 0), totalOut: rows.reduce((a, r) => a + r.qtyOut, 0) };
  });

  readonly filteredShifts = computed(() => {
    const f = this.statusFilter();
    return this.app.state().shifts.filter((s) => f === 'all' || s.status === f);
  });

  readonly shiftSummary = computed(() => {
    const shifts = this.app.state().shifts;
    return {
      openCount: shifts.filter((s) => s.status === 'open').length,
      sales: shifts.reduce((a, s) => a + s.totalSales, 0),
      cash: shifts.reduce((a, s) => a + s.cashCollected, 0),
    };
  });

  readonly sortedBatches = computed(() =>
    [...this.app.state().products].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
  );

  readonly batchStats = computed(() => {
    let critical = 0;
    let soon = 0;
    let safe = 0;
    let valueAtRisk = 0;
    for (const p of this.app.state().products) {
      const d = daysUntil(p.expiryDate);
      if (d <= 30) {
        critical++;
        valueAtRisk += p.stock * p.buyPrice;
      } else if (d <= 180) {
        soon++;
      } else {
        safe++;
      }
    }
    return { critical, soon, safe, valueAtRisk };
  });

  readonly filteredBatches = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const f = this.statusFilter();
    return this.sortedBatches().filter((p) => {
      const d = daysUntil(p.expiryDate);
      const okF = f === 'all' || (f === 'critical' && d <= 30) || (f === 'soon' && d > 30 && d <= 180) || (f === 'safe' && d > 180);
      const okQ = !q || p.nameAr.toLowerCase().includes(q) || p.batchNumber.toLowerCase().includes(q);
      return okF && okQ;
    });
  });

  readonly filteredPurchases = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const f = this.statusFilter();
    return this.app.state().purchases.filter((p) => {
      const okF = f === 'all' || p.status === f;
      const okQ = !q || p.number.toLowerCase().includes(q) || p.supplierName.toLowerCase().includes(q);
      return okF && okQ;
    });
  });

  readonly purchaseSummary = computed(() => {
    const rows = this.filteredPurchases();
    const total = rows.reduce((a, p) => a + p.totalCost, 0);
    const paid = rows.reduce((a, p) => a + p.paidAmount, 0);
    return { total, paid, due: Math.max(0, total - paid) };
  });

  readonly filteredReturns = computed(() => {
    const kind = this.view() === 'reports-sales-returns' ? 'sale' : 'purchase';
    const q = this.searchQuery().trim().toLowerCase();
    return this.app.state().returns.filter((r) => {
      const okK = r.kind === kind;
      const okQ = !q || r.number.toLowerCase().includes(q) || r.productName.toLowerCase().includes(q) || r.partyName.toLowerCase().includes(q);
      return okK && okQ;
    });
  });

  readonly returnsSummary = computed(() => {
    const rows = this.filteredReturns();
    return { qty: rows.reduce((a, r) => a + r.qty, 0), amount: rows.reduce((a, r) => a + r.amount, 0) };
  });

  readonly filteredVouchers = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const f = this.statusFilter();
    return this.app.state().stockVouchers.filter((v) => {
      const okF = f === 'all' || v.kind === f;
      const okQ = !q || v.number.toLowerCase().includes(q) || v.productName.toLowerCase().includes(q) || v.reason.toLowerCase().includes(q);
      return okF && okQ;
    });
  });

  readonly voucherSummary = computed(() => {
    const all = this.app.state().stockVouchers;
    const shown = this.filteredVouchers();
    return {
      count: all.length,
      inQty: all.filter((v) => v.kind === 'in').reduce((a, v) => a + v.qty, 0),
      outQty: all.filter((v) => v.kind === 'out').reduce((a, v) => a + v.qty, 0),
      damagedQty: all.filter((v) => v.kind === 'damaged').reduce((a, v) => a + v.qty, 0),
      qtySum: shown.reduce((a, v) => a + v.qty, 0),
      valSum: shown.reduce((a, v) => a + v.value, 0),
    };
  });

  readonly filteredTreasury = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const f = this.statusFilter();
    return this.app.state().treasury.filter((tr) => {
      const okF = f === 'all' || tr.type === f;
      const okQ = !q || tr.description.toLowerCase().includes(q) || tr.source.toLowerCase().includes(q) || tr.number.toLowerCase().includes(q);
      return okF && okQ;
    });
  });

  readonly treasurySummary = computed(() => {
    const rows = this.app.state().treasury;
    return {
      totalIn: rows.filter((r) => r.type === 'in').reduce((a, r) => a + r.amount, 0),
      totalOut: rows.filter((r) => r.type === 'out').reduce((a, r) => a + r.amount, 0),
    };
  });

  readonly countsSummary = computed(() => {
    const rows = this.app.state().stockCounts;
    return {
      items: rows.reduce((a, c) => a + c.itemsCounted, 0),
      units: rows.reduce((a, c) => a + c.varianceUnits, 0),
      value: rows.reduce((a, c) => a + c.varianceValue, 0),
    };
  });

  // ===== PAGED TABLE SLICES =====
  readonly pagedCategoryData = computed(() => this.slicePage(this.categoryData(), this.catPage(), this.catPageSize()));
  readonly pagedTopProfit = computed(() => this.slicePage(this.filteredTopProfit(), this.page(), this.pageSize()));
  readonly pagedInventory = computed(() => this.slicePage(this.filteredInventory(), this.page(), this.pageSize()));
  readonly pagedTopSelling = computed(() => this.slicePage(this.filteredTopSelling(), this.page(), this.pageSize()));
  readonly pagedCashierStats = computed(() => this.slicePage(this.cashierStats(), this.page(), this.pageSize()));
  readonly pagedItemCardMovements = computed(() => this.slicePage(this.itemCardMovements(), this.page(), this.pageSize()));
  readonly pagedShifts = computed(() => this.slicePage(this.filteredShifts(), this.page(), this.pageSize()));
  readonly pagedBatches = computed(() => this.slicePage(this.filteredBatches(), this.page(), this.pageSize()));
  readonly pagedPurchases = computed(() => this.slicePage(this.filteredPurchases(), this.page(), this.pageSize()));
  readonly pagedReturns = computed(() => this.slicePage(this.filteredReturns(), this.page(), this.pageSize()));
  readonly pagedVouchers = computed(() => this.slicePage(this.filteredVouchers(), this.page(), this.pageSize()));
  readonly pagedTreasury = computed(() => this.slicePage(this.filteredTreasury(), this.page(), this.pageSize()));
  readonly pagedStockCounts = computed(() => this.slicePage(this.app.state().stockCounts, this.page(), this.pageSize()));

  // ===== CHARTS =====
  readonly categoryChartData = computed<ChartData>(() => ({
    labels: this.categoryData().map((c) => c.name),
    datasets: [
      { label: this.app.t('المبيعات', 'Sales'), data: this.categoryData().map((c) => c.sales), backgroundColor: '#0057D9', borderRadius: 6, maxBarThickness: 30 },
      { label: this.app.t('الربح', 'Profit'), data: this.categoryData().map((c) => c.profit), backgroundColor: '#0F7A43', borderRadius: 6, maxBarThickness: 30 },
    ],
  }));

  readonly inventoryChartData = computed<ChartData>(() => {
    const lang = this.app.lang();
    const costMap = new Map<string, number>();
    const retailMap = new Map<string, number>();
    for (const p of this.app.state().products) {
      costMap.set(p.categoryId, (costMap.get(p.categoryId) || 0) + p.stock * p.buyPrice);
      retailMap.set(p.categoryId, (retailMap.get(p.categoryId) || 0) + p.stock * p.sellPrice);
    }
    const cats = this.app.state().categories.filter((c) => (retailMap.get(c.id) || 0) > 0);
    return {
      labels: cats.map((c) => (lang === 'ar' ? c.nameAr : c.nameEn)),
      datasets: [
        { label: this.app.t('بالتكلفة', 'At Cost'), data: cats.map((c) => Math.round(costMap.get(c.id) || 0)), backgroundColor: '#64748B', borderRadius: 6, maxBarThickness: 28 },
        { label: this.app.t('بسعر البيع', 'At Retail'), data: cats.map((c) => Math.round(retailMap.get(c.id) || 0)), backgroundColor: '#0057D9', borderRadius: 6, maxBarThickness: 28 },
      ],
    };
  });

  readonly topSellingChartData = computed<ChartData>(() => {
    const slice = this.topSelling().slice(0, 8);
    return {
      labels: slice.map((x) => x.name),
      datasets: [
        { label: this.app.t('الإيراد', 'Revenue'), data: slice.map((x) => Math.round(x.revenue)), backgroundColor: '#0057D9', borderRadius: 5, maxBarThickness: 18 },
        { label: this.app.t('الربح', 'Profit'), data: slice.map((x) => Math.round(x.profit)), backgroundColor: '#0F7A43', borderRadius: 5, maxBarThickness: 18 },
      ],
    };
  });

  readonly cashierChartData = computed<ChartData>(() => ({
    labels: this.cashierStats().map((c) => c.name),
    datasets: [
      { label: this.app.t('المبيعات', 'Sales'), data: this.cashierStats().map((c) => Math.round(c.sales)), backgroundColor: '#0057D9', borderRadius: 6, maxBarThickness: 36 },
      { label: this.app.t('الربح', 'Profit'), data: this.cashierStats().map((c) => Math.round(c.profit)), backgroundColor: '#0F7A43', borderRadius: 6, maxBarThickness: 36 },
    ],
  }));

  readonly treasuryChartData = computed<ChartData>(() => ({
    labels: [this.app.t('الإيداعات (داخل)', 'Inflow'), this.app.t('المصروفات (خارج)', 'Outflow'), this.app.t('صافي التدفق', 'Net')],
    datasets: [
      {
        label: this.app.t('القيمة', 'Amount'),
        data: [
          Math.round(this.treasurySummary().totalIn),
          Math.round(this.treasurySummary().totalOut),
          Math.round(Math.max(0, this.treasurySummary().totalIn - this.treasurySummary().totalOut)),
        ],
        backgroundColor: ['#0F7A43', '#BA1A1A', '#0057D9'],
        borderRadius: 8,
        maxBarThickness: 64,
      },
    ],
  }));

  readonly groupedBarOptions = computed<ChartOptions>(() => this.buildBarOptions(false, true));
  readonly verticalSingleBarOptions = computed<ChartOptions>(() => this.buildBarOptions(false, false));
  readonly horizontalGroupedBarOptions = computed<ChartOptions>(() => this.buildBarOptions(true, true));

  private buildBarOptions(horizontal: boolean, legend: boolean): ChartOptions {
    const isDark = this.app.theme() === 'dark';
    const axisColor = isDark ? '#8D90A0' : '#737686';
    const gridColor = isDark ? '#272C3B' : '#EDEDF8';
    return {
      indexAxis: horizontal ? 'y' : 'x',
      plugins: {
        legend: { display: legend, position: 'top', labels: { color: axisColor, boxWidth: 12, font: { size: 11 } } },
        tooltip: {
          backgroundColor: isDark ? '#1D2230' : '#FFFFFF',
          titleColor: isDark ? '#E1E2ED' : '#191B23',
          bodyColor: isDark ? '#C3C6D7' : '#424654',
          borderColor: isDark ? '#323747' : '#DFE2F3',
          borderWidth: 1,
          padding: 10,
        },
      },
      scales: {
        x: { grid: { display: horizontal, color: gridColor }, ticks: { color: axisColor, font: { size: 11 } } },
        y: { grid: { display: !horizontal, color: gridColor }, ticks: { color: axisColor, font: { size: 11 } } },
      },
    };
  }

  // ===== PRINT KPIs =====
  readonly financialPrintKpis = computed<ReportPrintKpi[]>(() => [
    { label: this.app.t('إجمالي المبيعات', 'Gross Sales'), value: this.fmtMoney(this.totals().salesTotal) },
    { label: this.app.t('تكلفة البضاعة', 'COGS'), value: this.fmtMoney(this.totals().cogs) },
    { label: this.app.t('المصروفات', 'Expenses'), value: this.fmtMoney(this.totals().expensesTotal) },
    { label: this.app.t('صافي الربح', 'Net Profit'), value: this.fmtMoney(this.totals().netProfit) },
  ]);

  readonly inventoryPrintKpis = computed<ReportPrintKpi[]>(() => [
    { label: this.app.t('بالتكلفة', 'At Cost'), value: this.fmtMoney(this.totals().inventoryCost) },
    { label: this.app.t('بسعر البيع', 'At Retail'), value: this.fmtMoney(this.totals().inventoryRetail) },
    { label: this.app.t('الربح المتوقع', 'Unrealized'), value: this.fmtMoney(this.totals().inventoryRetail - this.totals().inventoryCost) },
    { label: this.app.t('منخفض المخزون', 'Low Stock'), value: String(this.lowStockCount()) },
  ]);

  readonly topSellingPrintKpis = computed<ReportPrintKpi[]>(() => [
    { label: this.app.t('الأصناف', 'Products'), value: String(this.topSelling().length) },
    { label: this.app.t('الوحدات', 'Units'), value: String(this.topSellingSummary().qty) },
    { label: this.app.t('الإيراد', 'Revenue'), value: this.fmtMoney(this.topSellingSummary().revenue) },
    { label: this.app.t('الربح', 'Profit'), value: this.fmtMoney(this.topSellingSummary().profit) },
  ]);

  readonly cashierPrintKpis = computed<ReportPrintKpi[]>(() => [
    { label: this.app.t('الكاشيرات', 'Cashiers'), value: String(this.cashierStats().length) },
    { label: this.app.t('الفواتير', 'Invoices'), value: String(this.app.state().sales.length) },
    { label: this.app.t('متوسط الفاتورة', 'Avg Ticket'), value: this.fmtMoney(this.overallAvgTicket()) },
    { label: this.app.t('المبيعات', 'Sales'), value: this.fmtMoney(this.totals().salesTotal) },
  ]);

  readonly batchesPrintKpis = computed<ReportPrintKpi[]>(() => [
    { label: this.app.t('حرج (≤30ي)', 'Critical'), value: String(this.batchStats().critical) },
    { label: this.app.t('قريب الانتهاء', 'Expiring Soon'), value: String(this.batchStats().soon) },
    { label: this.app.t('آمن', 'Safe'), value: String(this.batchStats().safe) },
    { label: this.app.t('قيمة المخاطر', 'Value at Risk'), value: this.fmtMoney(this.batchStats().valueAtRisk) },
  ]);

  readonly purchasesPrintKpis = computed<ReportPrintKpi[]>(() => [
    { label: this.app.t('الفواتير', 'Invoices'), value: String(this.app.state().purchases.length) },
    { label: this.app.t('الإجمالي', 'Total'), value: this.fmtMoney(this.purchaseSummary().total) },
    { label: this.app.t('المدفوع', 'Paid'), value: this.fmtMoney(this.purchaseSummary().paid) },
    { label: this.app.t('المتبقي', 'Due'), value: this.fmtMoney(this.purchaseSummary().due) },
  ]);

  readonly treasuryPrintKpis = computed<ReportPrintKpi[]>(() => [
    { label: this.app.t('الرصيد الحالي', 'Balance'), value: this.fmtMoney(this.app.state().treasuryBalance) },
    { label: this.app.t('الإيداعات', 'Inflow'), value: this.fmtMoney(this.treasurySummary().totalIn) },
    { label: this.app.t('المصروفات', 'Outflow'), value: this.fmtMoney(this.treasurySummary().totalOut) },
  ]);

  // ===== EXPORT ROWS =====
  readonly categoryExportRows = computed<(string | number)[][]>(() =>
    this.categoryData().map((c) => [c.name, c.sales, c.profit, `${c.margin.toFixed(1)}%`])
  );

  readonly inventoryExportRows = computed<(string | number)[][]>(() =>
    this.filteredInventory().map((p) => [
      p.barcode,
      p.nameAr,
      p.stock,
      p.stock * p.buyPrice,
      p.stock * p.sellPrice,
      p.stock * (p.sellPrice - p.buyPrice),
    ])
  );

  readonly topSellingExportRows = computed<(string | number)[][]>(() =>
    this.filteredTopSelling().map((it) => [it.name, it.qty, it.revenue, it.profit])
  );

  readonly cashierExportRows = computed<(string | number)[][]>(() =>
    this.cashierStats().map((c) => [c.name, c.invoices, c.sales, c.profit])
  );

  readonly itemCardExportRows = computed<(string | number)[][]>(() =>
    this.itemCardMovements().map((m) => [m.date, m.type, m.ref, m.qtyIn, m.qtyOut, m.note])
  );

  readonly batchesExportRows = computed<(string | number)[][]>(() =>
    this.filteredBatches().map((p) => [p.nameAr, p.batchNumber, p.expiryDate, daysUntil(p.expiryDate), p.stock, p.stock * p.buyPrice])
  );

  readonly purchasesExportRows = computed<(string | number)[][]>(() =>
    this.filteredPurchases().map((p) => [p.number, p.supplierName, p.date, p.totalCost, p.paidAmount])
  );

  readonly returnsExportRows = computed<(string | number)[][]>(() =>
    this.filteredReturns().map((r) => [r.number, r.productName, r.partyName, r.qty, r.amount])
  );

  readonly vouchersExportRows = computed<(string | number)[][]>(() =>
    this.filteredVouchers().map((v) => [v.number, v.kind, v.productName, v.qty, v.value, v.reason])
  );

  readonly treasuryExportRows = computed<(string | number)[][]>(() =>
    this.filteredTreasury().map((tr) => [tr.number, tr.date, tr.source, tr.description, tr.type === 'in' ? tr.amount : -tr.amount, tr.balanceAfter])
  );

  readonly countsExportRows = computed<(string | number)[][]>(() =>
    this.app.state().stockCounts.map((c) => [c.number, c.date, c.scope, c.itemsCounted, c.varianceUnits, c.varianceValue, c.createdBy])
  );

  ngOnInit(): void {
    this.route.data.subscribe((data) => {
      const v = data['view'] as ViewId | undefined;
      if (v) {
        this.view.set(v);
        this.searchQuery.set('');
        this.statusFilter.set('all');
        this.page.set(1);
        this.catPage.set(1);
      }
    });
    const firstProd = this.app.state().products[0]?.id;
    if (firstProd) {
      this.itemCardProdId.set(firstProd);
    }
  }

  categoryName(catId: string): string {
    return this.categoryNameMap().get(catId) || '—';
  }

  printZReport(shift: ShiftSession): void {
    this.printService.printShiftZReport(shift);
  }

  rankBadgeCls(idx: number): string {
    const base = 'inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-data font-bold ';
    if (idx === 0) return base + 'bg-amber-400/25 text-amber-700 dark:text-amber-300';
    if (idx === 1) return base + 'bg-slate-400/25 text-slate-700 dark:text-slate-200';
    if (idx === 2) return base + 'bg-orange-400/25 text-orange-700 dark:text-orange-300';
    return base + 'bg-[#EDEDF8] dark:bg-[#272C3B] text-[#737686]';
  }

  clampPct(val: number): number {
    return Math.max(0, Math.min(100, val));
  }

  fmtMoney(val: number): string {
    return formatMoney(val, this.app.lang());
  }

  getDays(expiryDate: string): number {
    return daysUntil(expiryDate);
  }

  expiryTone(expiryDate: string): 'danger' | 'warning' | 'success' {
    const d = daysUntil(expiryDate);
    if (d <= 30) return 'danger';
    if (d <= 180) return 'warning';
    return 'success';
  }
}
