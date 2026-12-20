import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChartData, ChartOptions } from 'chart.js';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { HOURLY_TRAFFIC_BASELINE, WEEKLY_SALES_BASELINE } from '../../core/data/seed-data';
import { daysUntil, formatMoney, formatNumber, todayISO } from '../../shared/utils/format';
import { ChartCanvasComponent } from '../../shared/components/chart-canvas.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

const CHART_COLORS = ['#0057D9', '#007FB2', '#0F7A43', '#A14A05', '#6366F1', '#061A4D'];

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, ChartCanvasComponent, KpiCardComponent, ModalComponent, StatusLabelComponent],
  template: `
    <div class="space-y-6">
      <!-- Executive Welcome Banner -->
      <section class="rounded-2xl bg-gradient-to-l from-[#061A4D] via-[#003484] to-[#0057D9] text-white p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5 relative overflow-hidden">
        <div
          class="absolute inset-0 opacity-20 pointer-events-none"
          style="background-image: radial-gradient(circle at 12% 20%, #00B8FF 0%, transparent 45%)"
        ></div>
        <div class="relative space-y-1.5 min-w-0">
          <div class="text-xs font-semibold text-white/80">
            {{ app.state().storeSettings.storeNameAr }} · {{ app.state().storeSettings.branchName }}
          </div>
          <h1 class="text-2xl sm:text-3xl font-bold tracking-tight">
            {{ app.t('مساء الخير، ' + (app.currentUser()?.name || 'د. أحمد المنصور'), 'Welcome back, ' + (app.currentUser()?.name || 'Dr. Ahmed')) }}
          </h1>
          <p class="text-xs sm:text-sm text-white/80">
            {{ app.t('السبت، 19 ديسمبر 2026 · رصيد الخزينة الحالي ' + fmtMoney(app.state().treasuryBalance), 'Saturday, Dec 19, 2026 · Current treasury balance ' + fmtMoney(app.state().treasuryBalance)) }}
          </p>
        </div>
        <div class="relative flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            (click)="app.navigate('pos')"
            class="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold rounded-xl bg-white text-[#061A4D] hover:bg-[#E4F3FF] transition-colors cursor-pointer"
          >
            <lucide-icon name="ShoppingCart" [size]="16" />
            <span>{{ app.t('فتح شاشة البيع', 'Open POS') }}</span>
          </button>
          <button
            type="button"
            (click)="shiftModalOpen.set(true)"
            class="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 transition-colors cursor-pointer"
          >
            <lucide-icon name="Clock" [size]="16" />
            <span>{{ app.t('فتح وردية', 'New Shift') }}</span>
          </button>
        </div>
      </section>

      <!-- Quick Actions Bar -->
      <section [attr.aria-label]="app.t('إجراءات سريعة', 'Quick actions')" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <button type="button" (click)="app.navigate('pos')" class="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] text-xs sm:text-sm font-semibold text-[#191B23] dark:text-[#E1E2ED] hover:border-[#0057D9]/50 hover:text-[#0057D9] dark:hover:text-[#84CFFF] transition-colors cursor-pointer">
          <lucide-icon name="ShoppingCart" [size]="16" />
          <span class="truncate">{{ app.t('بيع جديد', 'New Sale') }}</span>
        </button>
        <button type="button" (click)="app.navigate('products')" class="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] text-xs sm:text-sm font-semibold text-[#191B23] dark:text-[#E1E2ED] hover:border-[#0057D9]/50 hover:text-[#0057D9] dark:hover:text-[#84CFFF] transition-colors cursor-pointer">
          <lucide-icon name="PackagePlus" [size]="16" />
          <span class="truncate">{{ app.t('إضافة صنف', 'Add Product') }}</span>
        </button>
        <button type="button" (click)="app.navigate('purchases')" class="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] text-xs sm:text-sm font-semibold text-[#191B23] dark:text-[#E1E2ED] hover:border-[#0057D9]/50 hover:text-[#0057D9] dark:hover:text-[#84CFFF] transition-colors cursor-pointer">
          <lucide-icon name="Plus" [size]="16" />
          <span class="truncate">{{ app.t('فاتورة شراء', 'Purchase') }}</span>
        </button>
        <button type="button" (click)="expenseModalOpen.set(true)" class="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] text-xs sm:text-sm font-semibold text-[#191B23] dark:text-[#E1E2ED] hover:border-[#0057D9]/50 hover:text-[#0057D9] dark:hover:text-[#84CFFF] transition-colors cursor-pointer">
          <lucide-icon name="Banknote" [size]="16" />
          <span class="truncate">{{ app.t('تسجيل مصروف', 'Add Expense') }}</span>
        </button>
        <button type="button" (click)="app.navigate('sales')" class="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] text-xs sm:text-sm font-semibold text-[#191B23] dark:text-[#E1E2ED] hover:border-[#0057D9]/50 hover:text-[#0057D9] dark:hover:text-[#84CFFF] transition-colors cursor-pointer">
          <lucide-icon name="ReceiptText" [size]="16" />
          <span class="truncate">{{ app.t('سجل الفواتير', 'Invoices') }}</span>
        </button>
        <button type="button" (click)="app.navigate('reports')" class="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] text-xs sm:text-sm font-semibold text-[#191B23] dark:text-[#E1E2ED] hover:border-[#0057D9]/50 hover:text-[#0057D9] dark:hover:text-[#84CFFF] transition-colors cursor-pointer">
          <lucide-icon name="BarChart3" [size]="16" />
          <span class="truncate">{{ app.t('التقارير والتحليلات', 'Analytics') }}</span>
        </button>
      </section>

      <!-- 8 Executive KPI Cards -->
      <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <app-kpi-card
          [label]="app.t('مبيعات اليوم', 'Today Sales')"
          [value]="fmtMoney(metrics().todaySales)"
          [sub]="app.t(metrics().todayInvoicesCount + ' فاتورة مسجلة اليوم', metrics().todayInvoicesCount + ' invoices today')"
          icon="Banknote"
          tone="blue"
          [clickable]="true"
          (cardClick)="app.navigate('sales')"
        />
        <app-kpi-card
          [label]="app.t('صافي ربح اليوم بعد المصروفات', 'Net Profit Today')"
          [value]="fmtMoney(metrics().netProfitToday)"
          [sub]="app.t('هامش صافي ' + metrics().marginPercent.toFixed(1) + '%', 'Net margin ' + metrics().marginPercent.toFixed(1) + '%')"
          icon="TrendingUp"
          tone="green"
          [clickable]="true"
          (cardClick)="app.navigate('reports-profits')"
        />
        <app-kpi-card
          [label]="app.t('متوسط قيمة الفاتورة', 'Average Ticket')"
          [value]="fmtMoney(metrics().avgTicket)"
          [sub]="app.t('مقارنة بآخر جلسات اليوم', 'Live across today invoices')"
          icon="ReceiptText"
          tone="cyan"
        />
        <app-kpi-card
          [label]="app.t('مصروفات اليوم', 'Today Expenses')"
          [value]="fmtMoney(metrics().todayExpenses)"
          [sub]="app.t(metrics().todayExpensesCount + ' بند مسجل', metrics().todayExpensesCount + ' expense items')"
          icon="Wallet"
          tone="amber"
          [clickable]="true"
          (cardClick)="app.navigate('expenses')"
        />
        <app-kpi-card
          [label]="app.t('مبيعات الشهر (التراكمي)', 'Monthly Sales')"
          [value]="fmtMoney(metrics().monthSales)"
          [sub]="app.t('ديسمبر 2026 — الفرع الرئيسي', 'December 2026 — Main branch')"
          icon="CalendarRange"
          tone="slate"
          [clickable]="true"
          (cardClick)="app.navigate('reports')"
        />
        <app-kpi-card
          [label]="app.t('أصناف منخفضة المخزون', 'Low Stock Items')"
          [value]="fmtNum(metrics().lowStock.length) + ' ' + app.t('صنف', 'items')"
          [sub]="app.t('تحتاج طلب توريد عاجل', 'Needs urgent reorder')"
          icon="PackageX"
          tone="red"
          [clickable]="true"
          (cardClick)="app.navigate('products', { productStatus: 'low' })"
        />
        <app-kpi-card
          [label]="app.t('قريبة الانتهاء الصلاحية', 'Near Expiry Batches')"
          [value]="fmtNum(metrics().nearExpiry.length) + ' ' + app.t('دُفعة', 'batches')"
          [sub]="app.t('خلال ' + app.state().storeSettings.nearExpiryDaysThreshold + ' يوماً', 'Within ' + app.state().storeSettings.nearExpiryDaysThreshold + ' days')"
          icon="CalendarClock"
          tone="amber"
          [clickable]="true"
          (cardClick)="app.navigate('near-expiry')"
        />
        <app-kpi-card
          [label]="app.t('تبليغات ' + app.countryProfile().trackingSystemAr, app.countryProfile().trackingSystemEn + ' Alerts')"
          [value]="fmtNum(metrics().pendingRasd.length) + ' ' + app.t('تبليغ', 'alerts')"
          [sub]="app.t(app.countryProfile().authorityNameAr, app.countryProfile().authorityNameEn)"
          icon="Radar"
          tone="red"
          [clickable]="true"
          (cardClick)="app.navigate('rasd-alerts')"
        />
      </section>

      <!-- Charts Row -->
      <section class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div [class]="cardCls + ' p-5 lg:col-span-2'">
          <div class="flex items-center justify-between mb-4">
            <div>
              <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
                {{ app.t('حركة المبيعات وصافي الأرباح (الأسبوع الحالي)', 'Weekly Sales & Profit Trend') }}
              </h2>
              <p class="text-xs text-[#737686] dark:text-[#8D90A0]">
                {{ app.t('محدث لحظياً مع فواتير شاشة البيع', 'Synced live with POS transactions') }}
              </p>
            </div>
            <button
              type="button"
              (click)="app.navigate('reports')"
              class="text-xs font-semibold text-[#0057D9] dark:text-[#84CFFF] hover:underline cursor-pointer"
            >
              {{ app.t('عرض التحليلات الكاملة', 'Full analytics') }}
            </button>
          </div>
          <app-chart-canvas type="line" [data]="weeklyChartData()" [options]="lineChartOptions()" [height]="260" />
        </div>

        <div [class]="cardCls + ' p-5 flex flex-col'">
          <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
            {{ app.t('توزيع المبيعات حسب التصنيف', 'Sales by Category') }}
          </h2>
          <p class="text-xs text-[#737686] dark:text-[#8D90A0] mb-3">
            {{ app.t('نسبة مساهمة كل قسم في الإيرادات', 'Revenue share per category') }}
          </p>
          <app-chart-canvas type="doughnut" [data]="categoryChartData()" [options]="doughnutOptions()" [height]="190" />
          <div class="mt-3 space-y-1.5 text-xs">
            @for (item of categoryDistribution().slice(0, 4); track item.name; let i = $index) {
              <div class="flex items-center justify-between gap-2">
                <span class="flex items-center gap-2 min-w-0">
                  <span class="w-2.5 h-2.5 rounded-sm shrink-0" [style.backgroundColor]="chartColors[i % chartColors.length]"></span>
                  <span class="truncate text-[#424654] dark:text-[#C3C6D7]">{{ item.name }}</span>
                </span>
                <span class="font-data font-semibold text-[#191B23] dark:text-[#E1E2ED]">{{ fmtMoney(item.value) }}</span>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- Hourly Traffic + Active Shifts -->
      <section class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div [class]="cardCls + ' p-5'">
          <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
            {{ app.t('ذروة المبيعات بالساعة', 'Hourly Sales Traffic') }}
          </h2>
          <p class="text-xs text-[#737686] dark:text-[#8D90A0] mb-4">
            {{ app.t('أكثر الفترات نشاطاً داخل الصيدلية', 'Peak pharmacy operating hours') }}
          </p>
          <app-chart-canvas type="bar" [data]="hourlyChartData()" [options]="barChartOptions()" [height]="210" />
        </div>

        <div [class]="cardCls + ' lg:col-span-2 overflow-hidden'">
          <div class="px-5 py-4 flex items-center justify-between border-b border-[#DFE2F3] dark:border-[#272C3B]">
            <div>
              <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
                {{ app.t('الجلسات المفتوحة حالياً', 'Active Shifts') }}
              </h2>
              <p class="text-xs text-[#737686] dark:text-[#8D90A0]">
                {{ metrics().openShifts.length }} {{ app.t('جلسة نشطة الآن', 'sessions currently open') }}
              </p>
            </div>
            <button
              type="button"
              (click)="app.navigate('shifts')"
              class="text-xs font-semibold text-[#0057D9] dark:text-[#84CFFF] hover:underline cursor-pointer"
            >
              {{ app.t('إدارة الورديات', 'Manage shifts') }}
            </button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-start border-collapse">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('المستخدم', 'User') }}</th>
                  <th [class]="tableThCls">{{ app.t('وقت الفتح', 'Opened At') }}</th>
                  <th [class]="tableThCls">{{ app.t('عدد الفواتير', 'Invoices') }}</th>
                  <th [class]="tableThCls">{{ app.t('إجمالي المبيعات', 'Total Sales') }}</th>
                  <th [class]="tableThCls">{{ app.t('الإجراء', 'Action') }}</th>
                </tr>
              </thead>
              <tbody>
                @if (metrics().openShifts.length === 0) {
                  <tr>
                    <td colspan="5" class="py-8 text-center text-sm text-[#737686]">
                      {{ app.t('لا توجد ورديات مفتوحة حالياً', 'No open shifts right now') }}
                    </td>
                  </tr>
                } @else {
                  @for (s of metrics().openShifts; track s.id) {
                    <tr class="hover:bg-[#F4F6FC]/60 dark:hover:bg-[#1D2230]/60 transition-colors">
                      <td [class]="tableTdCls">
                        <div class="font-semibold">{{ s.userName }}</div>
                        <div class="text-xs text-[#737686]">{{ s.roleLabel }}</div>
                      </td>
                      <td [class]="tableTdCls + ' font-data text-xs'">{{ s.openedAt }}</td>
                      <td [class]="tableTdCls + ' font-data font-semibold'">{{ s.invoicesCount }}</td>
                      <td [class]="tableTdCls + ' font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]'">{{ fmtMoney(s.totalSales) }}</td>
                      <td [class]="tableTdCls">
                        <button type="button" (click)="app.closeShift(s.id)" [class]="btnDangerCls + ' px-3 py-1.5 text-xs'">
                          {{ app.t('إغلاق الجلسة', 'Close Shift') }}
                        </button>
                      </td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- Low Stock & Near Expiry Tables -->
      <section class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div [class]="cardCls + ' overflow-hidden'">
          <div class="px-5 py-4 flex items-center justify-between border-b border-[#DFE2F3] dark:border-[#272C3B]">
            <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('أصناف منخفضة المخزون', 'Low Stock Alerts') }}</h2>
            <button type="button" (click)="app.navigate('purchases')" class="text-xs font-semibold text-[#0057D9] dark:text-[#84CFFF] hover:underline cursor-pointer">
              {{ app.t('إنشاء طلب توريد', 'Order Stock') }}
            </button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('اسم الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('المتاح / الأدنى', 'Stock / Min') }}</th>
                  <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (p of metrics().lowStock.slice(0, 5); track p.id) {
                  <tr>
                    <td [class]="tableTdCls">
                      <div class="font-semibold text-sm">{{ p.nameAr }}</div>
                      <div class="text-xs font-data text-[#737686]">{{ p.barcode }}</div>
                    </td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ p.stock }} / {{ p.minStock }}</td>
                    <td [class]="tableTdCls">
                      <app-status-label [tone]="p.stock === 0 ? 'danger' : 'warning'" [label]="p.stock === 0 ? app.t('نفد', 'Out of stock') : app.t('منخفض', 'Low stock')" />
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <div [class]="cardCls + ' overflow-hidden'">
          <div class="px-5 py-4 flex items-center justify-between border-b border-[#DFE2F3] dark:border-[#272C3B]">
            <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('دفعات قاربت على انتهاء الصلاحية', 'Near Expiry Batches') }}</h2>
            <button type="button" (click)="app.navigate('near-expiry')" class="text-xs font-semibold text-[#0057D9] dark:text-[#84CFFF] hover:underline cursor-pointer">
              {{ app.t('إدارة الدُفعات', 'Manage Batches') }}
            </button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('اسم الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('التشغيلة والانتهاء', 'Batch / Expiry') }}</th>
                  <th [class]="tableThCls">{{ app.t('المتبقي', 'Days Left') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (p of metrics().nearExpiry.slice(0, 5); track p.id) {
                  <tr>
                    <td [class]="tableTdCls + ' font-semibold text-sm'">{{ p.nameAr }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ p.batchNumber }} · {{ p.expiryDate }}</td>
                    <td [class]="tableTdCls">
                      <app-status-label [tone]="daysLeft(p.expiryDate) <= 14 ? 'danger' : 'warning'" [label]="daysLeft(p.expiryDate) + ' ' + app.t('يوم', 'days')" />
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- Open Shift Modal -->
      <app-modal
        [open]="shiftModalOpen()"
        (closed)="shiftModalOpen.set(false)"
        [title]="app.t('فتح وردية جديدة', 'Open New Shift')"
        [subtitle]="app.t('أدخل قيمة العهدة النقدية الافتتاحية بالدرج', 'Enter starting cash drawer balance')"
        size="sm"
      >
        <label class="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1.5">
          {{ app.t('العهدة الافتتاحية (' + app.countryProfile().currencyAr + ')', 'Opening Cash (' + app.countryProfile().currencyEn + ')') }}
        </label>
        <input type="number" min="0" step="50" [ngModel]="openingCash()" (ngModelChange)="openingCash.set($event)" [class]="inputCls + ' font-data'" />
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="shiftModalOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="confirmOpenShift()" [class]="btnPrimaryCls">{{ app.t('اعتماد وفتح الوردية', 'Open Shift') }}</button>
        </div>
      </app-modal>

      <!-- Quick Expense Modal -->
      <app-modal
        [open]="expenseModalOpen()"
        (closed)="expenseModalOpen.set(false)"
        [title]="app.t('تسجيل مصروف سريع', 'Quick Expense Entry')"
        [subtitle]="app.t('يتم خصمه تلقائياً من يومية الخزينة وصافي الربح', 'Automatically deducted from treasury & net profit')"
        size="sm"
      >
        <form id="quick-exp-form" (ngSubmit)="submitQuickExpense()" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1">{{ app.t('التصنيف', 'Category') }}</label>
            <select [ngModel]="expCategory()" (ngModelChange)="expCategory.set($event)" name="cat" [class]="inputCls">
              <option value="إيجار ومرافق">{{ app.t('إيجار ومرافق', 'Rent & Utilities') }}</option>
              <option value="رواتب وأجور">{{ app.t('رواتب وأجور', 'Salaries') }}</option>
              <option value="صيانة وتشغيل">{{ app.t('صيانة وتشغيل', 'Maintenance') }}</option>
              <option value="نقل وتوصيل">{{ app.t('نقل وتوصيل', 'Delivery') }}</option>
              <option value="مشتريات نثرية">{{ app.t('مشتريات نثرية', 'Misc') }}</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1">{{ app.t('البيان', 'Description') }}</label>
            <input type="text" required name="desc" [ngModel]="expDesc()" (ngModelChange)="expDesc.set($event)" [placeholder]="app.t('مثال: فاتورة الإنترنت الشهرية', 'e.g. Monthly internet bill')" [class]="inputCls" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1">{{ app.t('المبلغ (' + app.countryProfile().currencyAr + ')', 'Amount (' + app.countryProfile().currencyEn + ')') }}</label>
            <input type="number" required min="1" step="0.5" name="amt" [ngModel]="expAmount()" (ngModelChange)="expAmount.set($event)" placeholder="0.00" [class]="inputCls + ' font-data'" />
          </div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="expenseModalOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="quick-exp-form" [class]="btnPrimaryCls">{{ app.t('حفظ المصروف', 'Save Expense') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class DashboardComponent {
  readonly app = inject(AppStateService);
  readonly chartColors = CHART_COLORS;
  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly btnDangerCls = btnDangerCls;
  readonly inputCls = inputCls;

  readonly shiftModalOpen = signal(false);
  readonly openingCash = signal('1500');
  readonly expenseModalOpen = signal(false);
  readonly expCategory = signal('إيجار ومرافق');
  readonly expDesc = signal('');
  readonly expAmount = signal('');

  readonly today = todayISO();

  readonly metrics = computed(() => {
    const s = this.app.state();
    const todayInvoices = s.sales.filter((inv) => inv.date === this.today);
    const todaySales = todayInvoices.reduce((sum, inv) => sum + inv.total, 0);
    const todayProfitGross = todayInvoices.reduce((sum, inv) => sum + inv.profit, 0);
    const todayExpensesList = s.expenses.filter((e) => e.date === this.today);
    const todayExpenses = todayExpensesList.reduce((sum, e) => sum + e.amount, 0);
    const netProfitToday = todayProfitGross - todayExpenses;
    const avgTicket = todayInvoices.length ? todaySales / todayInvoices.length : 0;
    const monthSales = s.sales.reduce((sum, inv) => sum + inv.total, 0) + 478400;
    return {
      todayInvoicesCount: todayInvoices.length,
      todaySales,
      netProfitToday,
      todayExpenses,
      todayExpensesCount: todayExpensesList.length,
      avgTicket,
      marginPercent: todaySales > 0 ? (netProfitToday / todaySales) * 100 : 0,
      monthSales,
      lowStock: s.products.filter((p) => p.stock <= p.minStock),
      nearExpiry: s.products.filter((p) => daysUntil(p.expiryDate) <= s.storeSettings.nearExpiryDaysThreshold),
      openShifts: s.shifts.filter((sh) => sh.status === 'open'),
      pendingRasd: s.rasdAlerts.filter((a) => a.status === 'pending'),
    };
  });

  readonly categoryDistribution = computed(() => {
    const s = this.app.state();
    const isAr = this.app.lang() === 'ar';
    const map = new Map<string, number>();
    for (const inv of s.sales) {
      for (const item of inv.items) {
        const prod = s.products.find((p) => p.id === item.productId);
        const cat = s.categories.find((c) => c.id === prod?.categoryId);
        const label = cat ? (isAr ? cat.nameAr : cat.nameEn) : this.app.t('أخرى', 'Other');
        map.set(label, (map.get(label) || 0) + item.unitPrice * item.qty - item.discount);
      }
    }
    return [...map.entries()].map(([name, value]) => ({ name, value: Math.round(value) }));
  });

  readonly weeklyChartData = computed<ChartData>(() => {
    const isAr = this.app.lang() === 'ar';
    const m = this.metrics();
    const labels = [...WEEKLY_SALES_BASELINE.map((d) => (isAr ? d.dayAr : d.dayEn)), isAr ? 'اليوم' : 'Today'];
    return {
      labels,
      datasets: [
        {
          label: isAr ? 'المبيعات' : 'Sales',
          data: [...WEEKLY_SALES_BASELINE.map((d) => d.sales), Math.max(m.todaySales, 2244)],
          borderColor: '#0057D9',
          backgroundColor: 'rgba(0, 87, 217, 0.14)',
          borderWidth: 2.5,
          fill: true,
          tension: 0.35,
          pointRadius: 3,
        },
        {
          label: isAr ? 'الأرباح' : 'Profit',
          data: [...WEEKLY_SALES_BASELINE.map((d) => d.profit), Math.max(m.netProfitToday, 477)],
          borderColor: '#0F7A43',
          backgroundColor: 'rgba(15, 122, 67, 0.14)',
          borderWidth: 2,
          fill: true,
          tension: 0.35,
          pointRadius: 3,
        },
      ],
    };
  });

  readonly categoryChartData = computed<ChartData>(() => {
    const list = this.categoryDistribution();
    return {
      labels: list.map((x) => x.name),
      datasets: [
        {
          data: list.map((x) => x.value),
          backgroundColor: list.map((_, i) => CHART_COLORS[i % CHART_COLORS.length]),
          borderWidth: 0,
        },
      ],
    };
  });

  readonly hourlyChartData = computed<ChartData>(() => ({
    labels: HOURLY_TRAFFIC_BASELINE.map((h) => h.hour),
    datasets: [
      {
        label: this.app.t('المبيعات', 'Sales'),
        data: HOURLY_TRAFFIC_BASELINE.map((h) => h.sales),
        backgroundColor: '#007FB2',
        borderRadius: 6,
      },
    ],
  }));

  readonly lineChartOptions = computed<ChartOptions>(() => {
    const isDark = this.app.theme() === 'dark';
    const axis = isDark ? '#8D90A0' : '#737686';
    const grid = isDark ? '#272C3B' : '#EDEDF8';
    return {
      plugins: { legend: { labels: { color: axis, font: { size: 11 } } } },
      scales: {
        x: { ticks: { color: axis, font: { size: 11 } }, grid: { display: false } },
        y: { ticks: { color: axis, font: { size: 11 } }, grid: { color: grid } },
      },
    };
  });

  readonly doughnutOptions = computed<ChartOptions>(() => ({
    plugins: { legend: { display: false } },
    cutout: '62%' as never,
  } as ChartOptions));

  readonly barChartOptions = computed<ChartOptions>(() => {
    const isDark = this.app.theme() === 'dark';
    const axis = isDark ? '#8D90A0' : '#737686';
    const grid = isDark ? '#272C3B' : '#EDEDF8';
    return {
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: axis, font: { size: 11 } }, grid: { display: false } },
        y: { ticks: { color: axis, font: { size: 11 } }, grid: { color: grid } },
      },
    };
  });

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  fmtNum(v: number): string {
    return formatNumber(v);
  }

  daysLeft(dateStr: string): number {
    return daysUntil(dateStr);
  }

  confirmOpenShift(): void {
    this.app.openShift(parseFloat(this.openingCash()) || 0);
    this.shiftModalOpen.set(false);
  }

  submitQuickExpense(): void {
    const amt = parseFloat(this.expAmount());
    if (!this.expDesc().trim() || !amt || amt <= 0) return;
    this.app.createExpense(this.expCategory(), this.expDesc().trim(), amt);
    this.expDesc.set('');
    this.expAmount.set('');
    this.expenseModalOpen.set(false);
  }
}
