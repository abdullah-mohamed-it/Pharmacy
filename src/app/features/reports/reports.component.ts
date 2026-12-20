import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ChartData, ChartOptions } from 'chart.js';
import { LucideAngularModule } from 'lucide-angular';
import { Product, ViewId } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { ChartCanvasComponent } from '../../shared/components/chart-canvas.component';
import { ExportButtonComponent } from '../../shared/components/export-button.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PrintButtonComponent } from '../../shared/components/print-button.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { daysUntil, formatMoney } from '../../shared/utils/format';
import {
  btnDangerCls,
  btnPrimaryCls,
  cardCls,
  inputCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

interface ItemMovementRow {
  date: string;
  type: string;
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
    KpiCardComponent,
    ExportButtonComponent,
    PrintButtonComponent,
    StatusLabelComponent,
    ChartCanvasComponent,
  ],
  template: `
    @if (view() === 'reports' || view() === 'reports-profits') {
      <div class="space-y-5">
        <app-page-header
          [title]="
            view() === 'reports-profits'
              ? app.t('تقرير الأرباح والهوامش المالية', 'Profits & Margins Report')
              : app.t('التقارير والتحليلات الشاملة', 'Reports & Analytics')
          "
          [subtitle]="
            app.t(
              'ملخص الأداء المالي والمبيعات والتكاليف المباشر من قاعدة البيانات',
              'Live financial performance summary'
            )
          "
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="financial-report"
              [headers]="[app.t('التصنيف', 'Category'), app.t('قيمة المبيعات', 'Sales Value')]"
              [rows]="categoryExportRows()"
            />
            <app-print-button />
          </div>
        </app-page-header>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-kpi-card
            [label]="app.t('إجمالي المبيعات المسجلة', 'Gross Sales')"
            [value]="fmtMoney(totals().salesTotal)"
            icon="TrendingUp"
            tone="blue"
          />
          <app-kpi-card
            [label]="app.t('تكلفة البضاعة المباعة', 'COGS')"
            [value]="fmtMoney(totals().cogs)"
            icon="Boxes"
            tone="slate"
          />
          <app-kpi-card
            [label]="app.t('إجمالي المصروفات التشغيلية', 'Operating Expenses')"
            [value]="fmtMoney(totals().expensesTotal)"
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

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div [class]="cardCls + ' p-5'">
            <h2 class="text-base font-bold mb-4 text-[#191B23] dark:text-[#E1E2ED]">
              {{ app.t('المبيعات حسب التصنيف الدوائي', 'Revenue by Category') }}
            </h2>
            <div dir="ltr">
              <app-chart-canvas
                type="bar"
                [data]="categoryChartData()"
                [options]="verticalBarOptions()"
                [height]="260"
              />
            </div>
          </div>

          <div [class]="cardCls + ' overflow-hidden'">
            <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B]">
              <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
                {{ app.t('أعلى الأصناف تحقيقاً للربح', 'Top Profitable Items') }}
              </h2>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full">
                <thead>
                  <tr>
                    <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                    <th [class]="tableThCls">{{ app.t('المباع', 'Qty') }}</th>
                    <th [class]="tableThCls">{{ app.t('الإيراد', 'Revenue') }}</th>
                    <th [class]="tableThCls">{{ app.t('الربح', 'Profit') }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (it of topSelling().slice(0, 6); track it.name) {
                    <tr>
                      <td [class]="tableTdCls + ' font-semibold'">{{ it.name }}</td>
                      <td [class]="tableTdCls + ' font-data'">{{ it.qty }}</td>
                      <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(it.revenue) }}</td>
                      <td [class]="tableTdCls + ' font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]'">
                        {{ fmtMoney(it.profit) }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    } @else if (view() === 'reports-inventory') {
      <div class="space-y-5">
        <app-page-header [title]="app.t('تقرير تقييم المخزون', 'Inventory Valuation Report')">
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="inventory-report"
              [headers]="[
                app.t('الباركود', 'Barcode'),
                app.t('الصنف', 'Product'),
                app.t('الرصيد', 'Stock'),
                app.t('قيمة التكلفة', 'Cost Value'),
                app.t('قيمة البيع', 'Retail Value'),
              ]"
              [rows]="inventoryExportRows()"
            />
            <app-print-button />
          </div>
        </app-page-header>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <app-kpi-card
            [label]="app.t('قيمة المخزون بالتكلفة', 'Inventory at Cost')"
            [value]="fmtMoney(totals().inventoryCost)"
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
            icon="BadgeDollarSign"
            tone="green"
          />
        </div>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('الكمية', 'Qty') }}</th>
                  <th [class]="tableThCls">{{ app.t('سعر التكلفة', 'Cost') }}</th>
                  <th [class]="tableThCls">{{ app.t('إجمالي التكلفة', 'Total Cost') }}</th>
                  <th [class]="tableThCls">{{ app.t('إجمالي البيع', 'Total Retail') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (p of app.state().products; track p.id) {
                  <tr>
                    <td [class]="tableTdCls + ' font-semibold'">{{ p.nameAr }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ p.stock }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(p.buyPrice) }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(p.stock * p.buyPrice) }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">
                      {{ fmtMoney(p.stock * p.sellPrice) }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    } @else if (view() === 'reports-top-selling') {
      <div class="space-y-5">
        <app-page-header [title]="app.t('تقرير الأصناف الأكثر مبيعاً', 'Top Selling Products')">
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="top-selling-report"
              [headers]="[
                app.t('الصنف', 'Product'),
                app.t('الكمية المباعة', 'Qty Sold'),
                app.t('الإيراد', 'Revenue'),
                app.t('الربح', 'Profit'),
              ]"
              [rows]="topSellingExportRows()"
            />
            <app-print-button />
          </div>
        </app-page-header>

        <div [class]="cardCls + ' p-5'">
          <div dir="ltr">
            <app-chart-canvas
              type="bar"
              [data]="topSellingChartData()"
              [options]="horizontalBarOptions()"
              [height]="280"
            />
          </div>
        </div>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">#</th>
                  <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('الكمية المباعة', 'Qty Sold') }}</th>
                  <th [class]="tableThCls">{{ app.t('الإيراد', 'Revenue') }}</th>
                  <th [class]="tableThCls">{{ app.t('الربح', 'Profit') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (it of topSelling(); track it.name; let idx = $index) {
                  <tr>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ idx + 1 }}</td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ it.name }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ it.qty }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ fmtMoney(it.revenue) }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]'">
                      {{ fmtMoney(it.profit) }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    } @else if (view() === 'reports-cashier') {
      <div class="space-y-5">
        <app-page-header [title]="app.t('تقرير أداء الكاشير والموظفين', 'Cashier Performance Report')">
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="cashier-report"
              [headers]="[
                app.t('الكاشير', 'Cashier'),
                app.t('عدد الفواتير', 'Invoices'),
                app.t('إجمالي المبيعات', 'Total Sales'),
                app.t('الربح', 'Profit'),
              ]"
              [rows]="cashierExportRows()"
            />
            <app-print-button />
          </div>
        </app-page-header>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('الموظف / الكاشير', 'Cashier') }}</th>
                  <th [class]="tableThCls">{{ app.t('عدد الفواتير', 'Invoices') }}</th>
                  <th [class]="tableThCls">{{ app.t('إجمالي المبيعات', 'Total Sales') }}</th>
                  <th [class]="tableThCls">{{ app.t('متوسط الفاتورة', 'Avg Ticket') }}</th>
                  <th [class]="tableThCls">{{ app.t('الربح المحقق', 'Profit') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (c of cashierStats(); track c.name) {
                  <tr>
                    <td [class]="tableTdCls + ' font-semibold'">{{ c.name }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ c.invoices }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">
                      {{ fmtMoney(c.sales) }}
                    </td>
                    <td [class]="tableTdCls + ' font-data'">
                      {{ fmtMoney(c.invoices ? c.sales / c.invoices : 0) }}
                    </td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]'">
                      {{ fmtMoney(c.profit) }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    } @else if (view() === 'reports-item-card') {
      <div class="space-y-5">
        <app-page-header [title]="app.t('حركة الجرد (كارت الصنف)', 'Item Card Movement Ledger')">
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="item-card-report"
              [headers]="[
                app.t('التاريخ', 'Date'),
                app.t('الحركة', 'Type'),
                app.t('المرجع', 'Ref #'),
                app.t('وارد', 'In'),
                app.t('منصرف', 'Out'),
                app.t('ملاحظة', 'Note'),
              ]"
              [rows]="itemCardExportRows()"
            />
            <app-print-button />
          </div>
        </app-page-header>

        <div [class]="cardCls + ' p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3'">
          <div class="flex-1 max-w-md">
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('اختر الصنف لعرض سجل حركته الكامل', 'Select product') }}
            </label>
            <select
              [ngModel]="itemCardProdId()"
              (ngModelChange)="itemCardProdId.set($event)"
              [class]="inputCls"
            >
              @for (p of app.state().products; track p.id) {
                <option [value]="p.id">{{ p.nameAr }} — {{ p.barcode }}</option>
              }
            </select>
          </div>
          @if (selectedProduct(); as prod) {
            <div class="flex items-center gap-6 text-sm">
              <div>
                <div class="text-xs text-[#737686]">{{ app.t('الرصيد الحالي', 'Current Stock') }}</div>
                <div class="font-data font-bold text-lg text-[#0057D9] dark:text-[#60A5FA]">
                  {{ prod.stock }}
                </div>
              </div>
              <div>
                <div class="text-xs text-[#737686]">{{ app.t('التشغيلة', 'Batch') }}</div>
                <div class="font-data font-semibold">{{ prod.batchNumber }}</div>
              </div>
            </div>
          }
        </div>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                  <th [class]="tableThCls">{{ app.t('الحركة', 'Type') }}</th>
                  <th [class]="tableThCls">{{ app.t('المرجع', 'Ref #') }}</th>
                  <th [class]="tableThCls">{{ app.t('وارد', 'In') }}</th>
                  <th [class]="tableThCls">{{ app.t('منصرف', 'Out') }}</th>
                  <th [class]="tableThCls">{{ app.t('ملاحظة', 'Note') }}</th>
                </tr>
              </thead>
              <tbody>
                @if (itemCardMovements().length === 0) {
                  <tr>
                    <td colspan="6" class="py-10 text-center text-sm text-[#737686]">
                      {{ app.t('لا توجد حركات مسجلة لهذا الصنف', 'No movements recorded') }}
                    </td>
                  </tr>
                } @else {
                  @for (m of itemCardMovements(); track $index) {
                    <tr>
                      <td [class]="tableTdCls + ' font-data text-xs'">{{ m.date }}</td>
                      <td [class]="tableTdCls + ' font-semibold'">{{ m.type }}</td>
                      <td [class]="tableTdCls + ' font-data text-xs'">{{ m.ref }}</td>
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
        </div>
      </div>
    } @else if (view() === 'reports-shifts') {
      <div class="space-y-5">
        <app-page-header [title]="app.t('سجل الورديات وجلسات الكاشير', 'Shifts Log')">
          <div actions class="flex items-center gap-2 flex-wrap">
            <button type="button" (click)="app.openShift(1500)" [class]="btnPrimaryCls">
              <lucide-icon name="Clock" [size]="16" />
              <span>{{ app.t('فتح وردية جديدة', 'Open Shift') }}</span>
            </button>
          </div>
        </app-page-header>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('المستخدم', 'User') }}</th>
                  <th [class]="tableThCls">{{ app.t('الفتح', 'Opened') }}</th>
                  <th [class]="tableThCls">{{ app.t('الإغلاق', 'Closed') }}</th>
                  <th [class]="tableThCls">{{ app.t('الفواتير', 'Invoices') }}</th>
                  <th [class]="tableThCls">{{ app.t('المبيعات', 'Sales') }}</th>
                  <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                  <th [class]="tableThCls">{{ app.t('إجراء', 'Action') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (s of app.state().shifts; track s.id) {
                  <tr>
                    <td [class]="tableTdCls + ' font-semibold'">{{ s.userName }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ s.openedAt }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ s.closedAt || '—' }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ s.invoicesCount }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ fmtMoney(s.totalSales) }}</td>
                    <td [class]="tableTdCls">
                      <app-status-label
                        [tone]="s.status === 'open' ? 'success' : 'neutral'"
                        [label]="s.status === 'open' ? app.t('مفتوحة', 'Open') : app.t('مغلقة', 'Closed')"
                      />
                    </td>
                    <td [class]="tableTdCls">
                      @if (s.status === 'open') {
                        <button
                          type="button"
                          (click)="app.closeShift(s.id)"
                          [class]="btnDangerCls + ' px-3 py-1 text-xs'"
                        >
                          {{ app.t('إغلاق', 'Close') }}
                        </button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    } @else if (view() === 'reports-batches') {
      <div class="space-y-5">
        <app-page-header [title]="app.t('تقرير الدُفعات وتواريخ الصلاحية', 'Batches & Expiry Report')">
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="batches-expiry-report"
              [headers]="[
                app.t('الصنف', 'Product'),
                app.t('رقم التشغيلة', 'Batch'),
                app.t('تاريخ الانتهاء', 'Expiry'),
                app.t('الأيام المتبقية', 'Days Left'),
                app.t('الكمية', 'Qty'),
              ]"
              [rows]="batchesExportRows()"
            />
            <app-print-button />
          </div>
        </app-page-header>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('رقم التشغيلة', 'Batch') }}</th>
                  <th [class]="tableThCls">{{ app.t('تاريخ الانتهاء', 'Expiry') }}</th>
                  <th [class]="tableThCls">{{ app.t('المتبقي', 'Days Left') }}</th>
                  <th [class]="tableThCls">{{ app.t('الكمية', 'Qty') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (p of sortedBatches(); track p.id) {
                  <tr>
                    <td [class]="tableTdCls + ' font-semibold'">{{ p.nameAr }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ p.batchNumber }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ p.expiryDate }}</td>
                    <td [class]="tableTdCls">
                      <app-status-label
                        [tone]="expiryTone(p.expiryDate)"
                        [label]="getDays(p.expiryDate) + ' ' + app.t('يوم', 'd')"
                      />
                    </td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ p.stock }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    } @else if (view() === 'reports-purchases') {
      <div class="space-y-5">
        <app-page-header [title]="app.t('تقرير المشتريات والتوريدات', 'Purchases Report')">
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="purchases-report"
              [headers]="[
                app.t('الفاتورة', 'Invoice'),
                app.t('المورد', 'Supplier'),
                app.t('التاريخ', 'Date'),
                app.t('التكلفة', 'Total'),
                app.t('المدفوع', 'Paid'),
              ]"
              [rows]="purchasesExportRows()"
            />
            <app-print-button />
          </div>
        </app-page-header>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('الفاتورة', 'Invoice') }}</th>
                  <th [class]="tableThCls">{{ app.t('المورد', 'Supplier') }}</th>
                  <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                  <th [class]="tableThCls">{{ app.t('التكلفة', 'Total') }}</th>
                  <th [class]="tableThCls">{{ app.t('المدفوع', 'Paid') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (p of app.state().purchases; track p.id) {
                  <tr>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ p.number }}</td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ p.supplierName }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ p.date }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ fmtMoney(p.totalCost) }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(p.paidAmount) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    } @else if (view() === 'reports-sales-returns' || view() === 'reports-purchase-returns') {
      <div class="space-y-5">
        <app-page-header
          [title]="
            view() === 'reports-sales-returns'
              ? app.t('تقرير مرتجع المبيعات', 'Sales Returns Report')
              : app.t('تقرير مرتجع المشتريات', 'Purchase Returns Report')
          "
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              [filename]="view() === 'reports-sales-returns' ? 'sales-returns-report' : 'purchase-returns-report'"
              [headers]="[
                app.t('السند', 'Return #'),
                app.t('الصنف', 'Product'),
                app.t('الجهة', 'Party'),
                app.t('الكمية', 'Qty'),
                app.t('القيمة', 'Amount'),
              ]"
              [rows]="returnsExportRows()"
            />
            <app-print-button />
          </div>
        </app-page-header>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('السند', 'Return #') }}</th>
                  <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('الجهة', 'Party') }}</th>
                  <th [class]="tableThCls">{{ app.t('الكمية', 'Qty') }}</th>
                  <th [class]="tableThCls">{{ app.t('القيمة', 'Amount') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (r of filteredReturns(); track r.id) {
                  <tr>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ r.number }}</td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ r.productName }}</td>
                    <td [class]="tableTdCls">{{ r.partyName }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ r.qty }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ fmtMoney(r.amount) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    } @else if (view() === 'reports-stock-vouchers' || view() === 'reports-vouchers-log') {
      <div class="space-y-5">
        <app-page-header
          [title]="
            view() === 'reports-vouchers-log'
              ? app.t('سجل الأذون المخزنية الكامل', 'Full Vouchers Log')
              : app.t('تقرير أذون الإضافة والصرف', 'Stock Vouchers Report')
          "
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="stock-vouchers-report"
              [headers]="[
                app.t('رقم السند', 'Voucher #'),
                app.t('النوع', 'Type'),
                app.t('الصنف', 'Product'),
                app.t('الكمية', 'Qty'),
                app.t('القيمة', 'Value'),
                app.t('السبب', 'Reason'),
              ]"
              [rows]="vouchersExportRows()"
            />
            <app-print-button />
          </div>
        </app-page-header>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('رقم السند', 'Voucher #') }}</th>
                  <th [class]="tableThCls">{{ app.t('النوع', 'Type') }}</th>
                  <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('الكمية', 'Qty') }}</th>
                  <th [class]="tableThCls">{{ app.t('القيمة', 'Value') }}</th>
                  <th [class]="tableThCls">{{ app.t('السبب', 'Reason') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (v of app.state().stockVouchers; track v.id) {
                  <tr>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ v.number }}</td>
                    <td [class]="tableTdCls">
                      <app-status-label
                        [tone]="v.kind === 'in' ? 'success' : v.kind === 'out' ? 'info' : 'danger'"
                        [label]="
                          v.kind === 'in'
                            ? app.t('إضافة', 'In')
                            : v.kind === 'out'
                              ? app.t('صرف', 'Out')
                              : app.t('تالف', 'Damaged')
                        "
                      />
                    </td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ v.productName }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ v.qty }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(v.value) }}</td>
                    <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ v.reason }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    } @else if (view() === 'reports-treasury') {
      <div class="space-y-5">
        <app-page-header [title]="app.t('تقرير حركة الخزينة', 'Treasury Report')">
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="treasury-report"
              [headers]="[
                app.t('الحركة', 'Entry'),
                app.t('التاريخ', 'Date'),
                app.t('المصدر', 'Source'),
                app.t('البيان', 'Description'),
                app.t('المبلغ', 'Amount'),
                app.t('الرصيد', 'Balance'),
              ]"
              [rows]="treasuryExportRows()"
            />
            <app-print-button />
          </div>
        </app-page-header>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('الحركة', 'Entry') }}</th>
                  <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                  <th [class]="tableThCls">{{ app.t('المصدر', 'Source') }}</th>
                  <th [class]="tableThCls">{{ app.t('البيان', 'Description') }}</th>
                  <th [class]="tableThCls">{{ app.t('المبلغ', 'Amount') }}</th>
                  <th [class]="tableThCls">{{ app.t('الرصيد', 'Balance') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (tr of app.state().treasury; track tr.id) {
                  <tr>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ tr.number }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ tr.date }}</td>
                    <td [class]="tableTdCls">{{ tr.source }}</td>
                    <td [class]="tableTdCls">{{ tr.description }}</td>
                    <td
                      [class]="
                        tableTdCls +
                        ' font-data font-bold ' +
                        (tr.type === 'in'
                          ? 'text-[#0F7A43] dark:text-[#6EE7B7]'
                          : 'text-[#BA1A1A] dark:text-[#FFB4AB]')
                      "
                    >
                      {{ tr.type === 'in' ? '+' : '-' }}{{ fmtMoney(tr.amount) }}
                    </td>
                    <td [class]="tableTdCls + ' font-data font-semibold'">
                      {{ fmtMoney(tr.balanceAfter) }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    } @else {
      <!-- reports-counts-log -->
      <div class="space-y-5">
        <app-page-header [title]="app.t('سجل محاضر الجرد المخزني', 'Stock Counts Log')">
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-export-button
              filename="stock-counts-log"
              [headers]="[
                app.t('رقم الجرد', 'Count #'),
                app.t('التاريخ', 'Date'),
                app.t('النطاق', 'Scope'),
                app.t('عدد الأصناف', 'Items'),
                app.t('فارق الوحدات', 'Variance Units'),
                app.t('قيمة الفارق', 'Variance Value'),
                app.t('بواسطة', 'By'),
              ]"
              [rows]="countsExportRows()"
            />
            <app-print-button />
          </div>
        </app-page-header>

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
                @for (c of app.state().stockCounts; track c.id) {
                  <tr>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#60A5FA]'">
                      {{ c.number }}
                    </td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ c.date }}</td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ c.scope }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ c.itemsCounted }}</td>
                    <td
                      [class]="
                        tableTdCls +
                        ' font-data font-bold ' +
                        (c.varianceUnits < 0
                          ? 'text-[#BA1A1A] dark:text-[#FFB4AB]'
                          : 'text-[#0F7A43] dark:text-[#6EE7B7]')
                      "
                    >
                      {{ c.varianceUnits }}
                    </td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(c.varianceValue) }}</td>
                    <td [class]="tableTdCls + ' text-xs'">{{ c.createdBy }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    }
  `,
})
export class ReportsComponent implements OnInit {
  readonly app = inject(AppStateService);
  private readonly route = inject(ActivatedRoute);

  readonly view = signal<ViewId>('reports');
  readonly itemCardProdId = signal<string>('p-1');

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnDangerCls = btnDangerCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;

  readonly totals = computed(() => {
    const s = this.app.state();
    const salesTotal = s.sales.reduce((acc, i) => acc + i.total, 0);
    const grossProfit = s.sales.reduce((acc, i) => acc + i.profit, 0);
    const cogs = salesTotal - grossProfit;
    const expensesTotal = s.expenses.reduce((acc, e) => acc + e.amount, 0);
    const netProfit = grossProfit - expensesTotal;
    const inventoryCost = s.products.reduce((acc, p) => acc + p.stock * p.buyPrice, 0);
    const inventoryRetail = s.products.reduce((acc, p) => acc + p.stock * p.sellPrice, 0);
    return { salesTotal, grossProfit, cogs, expensesTotal, netProfit, inventoryCost, inventoryRetail };
  });

  readonly netMarginSub = computed(() => {
    const t = this.totals();
    if (t.salesTotal <= 0) return '';
    return `${this.app.t('هامش صافي', 'Margin')} ${((t.netProfit / t.salesTotal) * 100).toFixed(1)}%`;
  });

  readonly categoryData = computed(() => {
    const s = this.app.state();
    const lang = this.app.lang();
    return s.categories
      .map((cat) => {
        const rev = s.sales.reduce(
          (sum, inv) =>
            sum +
            inv.items
              .filter((it) => s.products.find((p) => p.id === it.productId)?.categoryId === cat.id)
              .reduce((acc, it) => acc + it.unitPrice * it.qty - it.discount, 0),
          0
        );
        return { name: lang === 'ar' ? cat.nameAr : cat.nameEn, value: Math.round(rev) };
      })
      .filter((x) => x.value > 0);
  });

  readonly topSelling = computed(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number; profit: number }>();
    for (const inv of this.app.state().sales) {
      for (const it of inv.items) {
        const cur = map.get(it.productId) || { name: it.nameAr, qty: 0, revenue: 0, profit: 0 };
        cur.qty += it.qty;
        cur.revenue += it.unitPrice * it.qty - it.discount;
        cur.profit += (it.unitPrice - it.costPrice) * it.qty - it.discount;
        map.set(it.productId, cur);
      }
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue);
  });

  readonly cashierStats = computed(() => {
    const map = new Map<string, { name: string; invoices: number; sales: number; profit: number }>();
    for (const inv of this.app.state().sales) {
      const cur = map.get(inv.cashierId) || { name: inv.cashierName, invoices: 0, sales: 0, profit: 0 };
      cur.invoices += 1;
      cur.sales += inv.total;
      cur.profit += inv.profit;
      map.set(inv.cashierId, cur);
    }
    return [...map.values()].sort((a, b) => b.sales - a.sales);
  });

  readonly selectedProduct = computed<Product | undefined>(() =>
    this.app.state().products.find((p) => p.id === this.itemCardProdId())
  );

  readonly itemCardMovements = computed<ItemMovementRow[]>(() => {
    const s = this.app.state();
    const pid = this.itemCardProdId();
    const entries: ItemMovementRow[] = [];
    for (const inv of s.sales) {
      const found = inv.items.find((it) => it.productId === pid);
      if (found) {
        entries.push({
          date: `${inv.date} ${inv.time}`,
          type: this.app.t('بيع', 'Sale'),
          ref: inv.number,
          qtyIn: 0,
          qtyOut: found.qty,
          note: inv.customerName,
        });
      }
    }
    for (const pur of s.purchases) {
      const found = pur.items.find((it) => it.productId === pid);
      if (found) {
        entries.push({
          date: pur.date,
          type: this.app.t('شراء', 'Purchase'),
          ref: pur.number,
          qtyIn: found.qty,
          qtyOut: 0,
          note: pur.supplierName,
        });
      }
    }
    for (const v of s.stockVouchers) {
      if (v.productId === pid) {
        entries.push({
          date: v.date,
          type:
            v.kind === 'in'
              ? this.app.t('إذن إضافة', 'Stock In')
              : v.kind === 'out'
                ? this.app.t('إذن صرف', 'Stock Out')
                : this.app.t('تالف', 'Damaged'),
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
          type:
            r.kind === 'sale'
              ? this.app.t('مرتجع مبيعات', 'Sale Return')
              : this.app.t('مرتجع مشتريات', 'Purchase Return'),
          ref: r.number,
          qtyIn: r.kind === 'sale' ? r.qty : 0,
          qtyOut: r.kind === 'purchase' ? r.qty : 0,
          note: r.reason,
        });
      }
    }
    return entries.sort((a, b) => b.date.localeCompare(a.date));
  });

  readonly sortedBatches = computed(() =>
    [...this.app.state().products].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
  );

  readonly filteredReturns = computed(() => {
    const kind = this.view() === 'reports-sales-returns' ? 'sale' : 'purchase';
    return this.app.state().returns.filter((r) => r.kind === kind);
  });

  readonly categoryChartData = computed<ChartData>(() => ({
    labels: this.categoryData().map((c) => c.name),
    datasets: [
      {
        label: this.app.t('المبيعات', 'Sales'),
        data: this.categoryData().map((c) => c.value),
        backgroundColor: '#0057D9',
        borderRadius: 6,
        maxBarThickness: 44,
      },
    ],
  }));

  readonly topSellingChartData = computed<ChartData>(() => {
    const slice = this.topSelling().slice(0, 8);
    return {
      labels: slice.map((x) => x.name),
      datasets: [
        {
          label: this.app.t('الإيراد', 'Revenue'),
          data: slice.map((x) => Math.round(x.revenue)),
          backgroundColor: '#0057D9',
          borderRadius: 6,
          maxBarThickness: 26,
        },
      ],
    };
  });

  readonly verticalBarOptions = computed<ChartOptions>(() => {
    const isDark = this.app.theme() === 'dark';
    const axisColor = isDark ? '#8D90A0' : '#737686';
    const gridColor = isDark ? '#272C3B' : '#EDEDF8';
    return {
      plugins: {
        legend: { display: false },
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
        x: {
          grid: { display: false },
          ticks: { color: axisColor, font: { size: 11 } },
        },
        y: {
          grid: { color: gridColor },
          ticks: { color: axisColor, font: { size: 11 } },
        },
      },
    };
  });

  readonly horizontalBarOptions = computed<ChartOptions>(() => {
    const isDark = this.app.theme() === 'dark';
    const axisColor = isDark ? '#8D90A0' : '#737686';
    const gridColor = isDark ? '#272C3B' : '#EDEDF8';
    return {
      indexAxis: 'y',
      plugins: {
        legend: { display: false },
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
        x: {
          grid: { color: gridColor },
          ticks: { color: axisColor, font: { size: 11 } },
        },
        y: {
          grid: { display: false },
          ticks: { color: axisColor, font: { size: 11 } },
        },
      },
    };
  });

  readonly categoryExportRows = computed<(string | number)[][]>(() =>
    this.categoryData().map((c) => [c.name, c.value])
  );

  readonly inventoryExportRows = computed<(string | number)[][]>(() =>
    this.app.state().products.map((p) => [
      p.barcode,
      p.nameAr,
      p.stock,
      p.stock * p.buyPrice,
      p.stock * p.sellPrice,
    ])
  );

  readonly topSellingExportRows = computed<(string | number)[][]>(() =>
    this.topSelling().map((it) => [it.name, it.qty, it.revenue, it.profit])
  );

  readonly cashierExportRows = computed<(string | number)[][]>(() =>
    this.cashierStats().map((c) => [c.name, c.invoices, c.sales, c.profit])
  );

  readonly itemCardExportRows = computed<(string | number)[][]>(() =>
    this.itemCardMovements().map((m) => [m.date, m.type, m.ref, m.qtyIn, m.qtyOut, m.note])
  );

  readonly batchesExportRows = computed<(string | number)[][]>(() =>
    this.sortedBatches().map((p) => [p.nameAr, p.batchNumber, p.expiryDate, daysUntil(p.expiryDate), p.stock])
  );

  readonly purchasesExportRows = computed<(string | number)[][]>(() =>
    this.app.state().purchases.map((p) => [p.number, p.supplierName, p.date, p.totalCost, p.paidAmount])
  );

  readonly returnsExportRows = computed<(string | number)[][]>(() =>
    this.filteredReturns().map((r) => [r.number, r.productName, r.partyName, r.qty, r.amount])
  );

  readonly vouchersExportRows = computed<(string | number)[][]>(() =>
    this.app.state().stockVouchers.map((v) => [v.number, v.kind, v.productName, v.qty, v.value, v.reason])
  );

  readonly treasuryExportRows = computed<(string | number)[][]>(() =>
    this.app.state().treasury.map((tr) => [
      tr.number,
      tr.date,
      tr.source,
      tr.description,
      tr.type === 'in' ? tr.amount : -tr.amount,
      tr.balanceAfter,
    ])
  );

  readonly countsExportRows = computed<(string | number)[][]>(() =>
    this.app.state().stockCounts.map((c) => [
      c.number,
      c.date,
      c.scope,
      c.itemsCounted,
      c.varianceUnits,
      c.varianceValue,
      c.createdBy,
    ])
  );

  ngOnInit(): void {
    this.route.data.subscribe((data) => {
      const v = data['view'] as ViewId | undefined;
      if (v) this.view.set(v);
    });
    const firstProd = this.app.state().products[0]?.id;
    if (firstProd) {
      this.itemCardProdId.set(firstProd);
    }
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
