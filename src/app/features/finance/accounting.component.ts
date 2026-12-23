import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import {
  EmployeePayrollRecord,
  FixedAssetRecord,
  OtherRevenueRecord,
} from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { PrintService } from '../../core/services/print.service';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { formatMoney, todayISO } from '../../shared/utils/format';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  iconBtnDangerCls,
  iconBtnEditCls,
  iconBtnSuccessCls,
  inputCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

type AccountingTab = 'pnl' | 'revenues' | 'payrolls' | 'assets' | 'expenses';
type PeriodKey = 'month' | 'today' | 'last_month' | 'year' | 'all';

@Component({
  selector: 'app-accounting',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, KpiCardComponent, ModalComponent, PageHeaderComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('الحسابات والأرباح والخسائر', 'Accounting & Profit / Loss')"
        [subtitle]="app.t('ملخص مالي مبسط لصاحب الصيدلية يجمع المبيعات، التكلفة، المصروفات، الإيرادات الأخرى، الرواتب، والإهلاكات لمعرفة صافي المكسب الحقيقي', 'Simple owner P&L combining sales, COGS, expenses, other revenues, payroll, and asset depreciation')"
      >
        <div actions class="flex items-center gap-2 flex-wrap">
          <select
            [ngModel]="period()"
            (ngModelChange)="period.set($event)"
            [class]="inputCls + ' py-2 text-xs font-bold sm:w-40'"
          >
            <option value="month">{{ app.t('هذا الشهر', 'This Month') }}</option>
            <option value="today">{{ app.t('اليوم', 'Today') }}</option>
            <option value="last_month">{{ app.t('الشهر الماضي', 'Last Month') }}</option>
            <option value="year">{{ app.t('هذا العام', 'This Year') }}</option>
            <option value="all">{{ app.t('كل الفترات', 'All Time') }}</option>
          </select>
          <button type="button" (click)="printPnl()" [class]="btnSecondaryCls + ' text-xs'">
            <lucide-icon name="Printer" [size]="15" />
            <span>{{ app.t('طباعة قائمة الدخل', 'Print P&L') }}</span>
          </button>
        </div>
      </app-page-header>

      <!-- Hero Financial KPIs -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <app-kpi-card
          [label]="app.t('صافي المبيعات + الإيرادات الأخرى', 'Net Sales + Other Revenue')"
          [value]="fmtMoney(pnl().netSales + pnl().otherRevenueTotal)"
          icon="TrendingUp"
          tone="blue"
        />
        <app-kpi-card
          [label]="app.t('مجمل الربح (قبل المصاريف)', 'Gross Profit')"
          [value]="fmtMoney(pnl().grossProfit)"
          icon="BadgeDollarSign"
          tone="green"
        />
        <app-kpi-card
          [label]="app.t('المصروفات + الرواتب + الإهلاك', 'Total Operating Costs')"
          [value]="fmtMoney(pnl().totalOperatingCosts)"
          icon="Wallet"
          tone="amber"
        />
        <app-kpi-card
          [label]="pnl().netProfit >= 0 ? app.t('صافي الربح الفعلي', 'Net Profit') : app.t('صافي الخسارة', 'Net Loss')"
          [value]="fmtMoney(pnl().netProfit)"
          icon="Scale"
          [tone]="pnl().netProfit >= 0 ? 'green' : 'red'"
        />
      </div>

      <!-- Tabs -->
      <div class="flex flex-wrap items-center gap-2">
        @for (t of tabs; track t.id) {
          <button
            type="button"
            (click)="tab.set(t.id)"
            class="px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer border"
            [class]="tab() === t.id ? 'bg-[#0057D9] text-white border-[#0057D9] shadow-sm' : 'bg-white dark:bg-[#161B26] border-[#DFE2F3] dark:border-[#272C3B] text-[#424654] dark:text-[#C3C6D7] hover:border-[#0057D9]'"
          >
            <lucide-icon [name]="t.icon" [size]="15" />
            <span>{{ app.t(t.labelAr, t.labelEn) }}</span>
          </button>
        }
      </div>

      <!-- TAB 1: Income Statement / P&L -->
      @if (tab() === 'pnl') {
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div [class]="cardCls + ' lg:col-span-8 overflow-hidden'">
            <div class="px-5 py-4 bg-[#061A4D] text-white flex items-center justify-between">
              <div>
                <h2 class="text-sm font-extrabold">{{ app.t('قائمة الدخل وصافي الربح (P&L Statement)', 'Income Statement (P&L)') }}</h2>
                <p class="text-[11px] text-white/75 mt-0.5">{{ periodLabel() }}</p>
              </div>
              <span class="px-2.5 py-1 rounded-lg bg-white/15 font-data text-xs font-bold">
                {{ app.t('هامش صافي الربح:', 'Net Margin:') }} {{ pnl().netMargin.toFixed(1) }}%
              </span>
            </div>

            <div class="divide-y divide-[#EDEDF8] dark:divide-[#272C3B] text-sm">
              <div class="px-5 py-3 flex items-center justify-between">
                <span class="font-semibold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('إجمالي المبيعات', 'Gross Sales') }}</span>
                <span class="font-data font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ fmtMoney(pnl().grossSales) }}</span>
              </div>
              <div class="px-5 py-3 flex items-center justify-between bg-[#F8FAFF] dark:bg-[#0F131D]/40">
                <span class="text-[#737686]">{{ app.t('ناقص: مرتجعات المبيعات', 'Less: Sales Returns') }}</span>
                <span class="font-data font-semibold text-[#BA1A1A]">- {{ fmtMoney(pnl().salesReturns) }}</span>
              </div>
              <div class="px-5 py-3 flex items-center justify-between font-bold">
                <span>{{ app.t('صافي المبيعات', 'Net Sales') }}</span>
                <span class="font-data text-[#0057D9] dark:text-[#84CFFF]">{{ fmtMoney(pnl().netSales) }}</span>
              </div>
              <div class="px-5 py-3 flex items-center justify-between bg-[#F8FAFF] dark:bg-[#0F131D]/40">
                <span class="text-[#737686]">{{ app.t('ناقص: تكلفة البضاعة المباعة (COGS)', 'Less: Cost of Goods Sold') }}</span>
                <span class="font-data font-semibold text-[#BA1A1A]">- {{ fmtMoney(pnl().cogs) }}</span>
              </div>
              <div class="px-5 py-3.5 flex items-center justify-between bg-[#0F7A43]/6 dark:bg-[#0F7A43]/15 font-extrabold">
                <span class="text-[#0F7A43] dark:text-[#6EE7B7]">
                  {{ app.t('مجمل الربح من المبيعات (Gross Profit)', 'Gross Profit') }}
                  <span class="text-[11px] font-data font-semibold opacity-80 ms-1">({{ pnl().grossMargin.toFixed(1) }}%)</span>
                </span>
                <span class="font-data text-[#0F7A43] dark:text-[#6EE7B7]">{{ fmtMoney(pnl().grossProfit) }}</span>
              </div>
              <div class="px-5 py-3 flex items-center justify-between">
                <span class="text-[#0F7A43] dark:text-[#6EE7B7] font-semibold">{{ app.t('زائد: إيرادات أخرى (توصيل / خدمات / إيجار)', 'Add: Other Revenues') }}</span>
                <span class="font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]">+ {{ fmtMoney(pnl().otherRevenueTotal) }}</span>
              </div>
              <div class="px-5 py-3 flex items-center justify-between bg-[#F8FAFF] dark:bg-[#0F131D]/40">
                <span class="text-[#737686]">{{ app.t('ناقص: المصروفات التشغيلية (كهرباء، إيجار، صيانة...)', 'Less: Operating Expenses') }}</span>
                <span class="font-data font-semibold text-[#BA1A1A]">- {{ fmtMoney(pnl().expensesTotal) }}</span>
              </div>
              <div class="px-5 py-3 flex items-center justify-between">
                <span class="text-[#737686]">{{ app.t('ناقص: رواتب ومكافآت الموظفين', 'Less: Staff Payroll') }}</span>
                <span class="font-data font-semibold text-[#BA1A1A]">- {{ fmtMoney(pnl().payrollTotal) }}</span>
              </div>
              <div class="px-5 py-3 flex items-center justify-between bg-[#F8FAFF] dark:bg-[#0F131D]/40">
                <span class="text-[#737686]">{{ app.t('ناقص: إهلاك الأصول الثابتة (المحسوب للفترة)', 'Less: Asset Depreciation') }}</span>
                <span class="font-data font-semibold text-[#BA1A1A]">- {{ fmtMoney(pnl().depreciationForPeriod) }}</span>
              </div>
              <div
                class="px-5 py-4 flex items-center justify-between text-base font-extrabold"
                [class]="pnl().netProfit >= 0 ? 'bg-[#0F7A43]/12 text-[#0F7A43] dark:text-[#6EE7B7]' : 'bg-[#BA1A1A]/12 text-[#BA1A1A] dark:text-[#FFB4AB]'"
              >
                <span>{{ pnl().netProfit >= 0 ? app.t('صافي الربح الفعلي القابل للتوزيع', 'Net Profit') : app.t('صافي الخسارة للفترة', 'Net Loss') }}</span>
                <span class="font-data text-xl">{{ fmtMoney(pnl().netProfit) }}</span>
              </div>
            </div>
          </div>

          <!-- Side Quick Actions & Balance Snapshot -->
          <div class="lg:col-span-4 space-y-4">
            <div [class]="cardCls + ' p-5 space-y-3'">
              <h3 class="text-sm font-extrabold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('إدخال سريع للحسابات', 'Quick Entry') }}</h3>
              <button type="button" (click)="openAddRevenue()" [class]="btnSecondaryCls + ' w-full justify-start text-xs'">
                <lucide-icon name="Plus" [size]="15" class="text-[#0F7A43]" />
                <span>{{ app.t('إضافة إيراد إضافي', 'Add Other Revenue') }}</span>
              </button>
              <button type="button" (click)="openAddExpense()" [class]="btnSecondaryCls + ' w-full justify-start text-xs'">
                <lucide-icon name="Plus" [size]="15" class="text-[#BA1A1A]" />
                <span>{{ app.t('تسجيل مصروف تشغيلي', 'Add Operating Expense') }}</span>
              </button>
              <button type="button" (click)="openAddPayroll()" [class]="btnSecondaryCls + ' w-full justify-start text-xs'">
                <lucide-icon name="Plus" [size]="15" class="text-[#0057D9]" />
                <span>{{ app.t('إضافة راتب موظف', 'Add Employee Payroll') }}</span>
              </button>
              <button type="button" (click)="openAddAsset()" [class]="btnSecondaryCls + ' w-full justify-start text-xs'">
                <lucide-icon name="Plus" [size]="15" class="text-[#D97706]" />
                <span>{{ app.t('إضافة أصل ثابت (للإهلاك)', 'Add Fixed Asset') }}</span>
              </button>
            </div>

            <div [class]="cardCls + ' p-5 space-y-3'">
              <h3 class="text-sm font-extrabold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('ملخص المركز المالي السريع', 'Quick Position Snapshot') }}</h3>
              <div class="space-y-2 text-xs">
                <div class="flex justify-between">
                  <span class="text-[#737686]">{{ app.t('رصيد الخزينة الحالي', 'Treasury Balance') }}</span>
                  <span class="font-data font-bold">{{ fmtMoney(app.state().treasuryBalance) }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-[#737686]">{{ app.t('قيمة المخزون بالتكلفة', 'Inventory Value (Cost)') }}</span>
                  <span class="font-data font-bold">{{ fmtMoney(inventoryCostValue()) }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-[#737686]">{{ app.t('مستحقات عند العملاء (آجل)', 'Customer Receivables') }}</span>
                  <span class="font-data font-bold text-[#0F7A43]">{{ fmtMoney(customerReceivables()) }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-[#737686]">{{ app.t('مستحقات للموردين', 'Supplier Payables') }}</span>
                  <span class="font-data font-bold text-[#BA1A1A]">{{ fmtMoney(supplierPayables()) }}</span>
                </div>
                <div class="flex justify-between pt-2 border-t border-[#EDEDF8] dark:border-[#272C3B]">
                  <span class="text-[#737686]">{{ app.t('صافي القيمة الدفترية للأصول', 'Assets Net Book Value') }}</span>
                  <span class="font-data font-bold text-[#0057D9]">{{ fmtMoney(assetsTotalBookValue()) }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- TAB 2: Other Revenues -->
      @if (tab() === 'revenues') {
        <div [class]="cardCls + ' overflow-hidden'">
          <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-extrabold">{{ app.t('الإيرادات الأخرى (بخلاف مبيعات الأصناف)', 'Other Revenues') }}</h2>
              <p class="text-xs text-[#737686]">{{ app.t('رسوم توصيل، خدمات صيدلانية، إيجار مساحة، عمولات شركات...', 'Delivery fees, clinical services, space rentals, commissions...') }}</p>
            </div>
            <button type="button" (click)="openAddRevenue()" [class]="btnPrimaryCls + ' text-xs'">
              <lucide-icon name="Plus" [size]="15" />
              <span>{{ app.t('إضافة إيراد', 'Add Revenue') }}</span>
            </button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('رقم السند', '#') }}</th>
                  <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                  <th [class]="tableThCls">{{ app.t('التصنيف', 'Category') }}</th>
                  <th [class]="tableThCls">{{ app.t('البيان', 'Description') }}</th>
                  <th [class]="tableThCls">{{ app.t('طريقة التحصيل', 'Method') }}</th>
                  <th [class]="tableThCls">{{ app.t('المبلغ', 'Amount') }}</th>
                  <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (r of filteredRevenues(); track r.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50">
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9]'">{{ r.number }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ r.date }}</td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ r.category }}</td>
                    <td [class]="tableTdCls">{{ r.description }}</td>
                    <td [class]="tableTdCls">{{ r.paymentMethod }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0F7A43]'">{{ fmtMoney(r.amount) }}</td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-1.5">
                        <button type="button" (click)="openEditRevenue(r)" [class]="iconBtnEditCls" [title]="app.t('تعديل', 'Edit')"><lucide-icon name="Edit3" [size]="14" /></button>
                        <button type="button" (click)="app.deleteOtherRevenue(r.id)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')"><lucide-icon name="Trash2" [size]="14" /></button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" class="py-8 text-center text-[#737686]">{{ app.t('لا توجد إيرادات إضافية مسجلة في هذه الفترة', 'No other revenues in this period') }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- TAB 3: Payrolls -->
      @if (tab() === 'payrolls') {
        <div [class]="cardCls + ' overflow-hidden'">
          <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-extrabold">{{ app.t('رواتب ومكافآت الموظفين', 'Staff Payroll & Bonuses') }}</h2>
              <p class="text-xs text-[#737686]">{{ app.t('صرف الراتب يخصم المبلغ مباشرة من الخزينة ويدخله تلقائياً في حسابات صافي الربح.', 'Marking a salary paid deducts from treasury and reflects in P&L.') }}</p>
            </div>
            <button type="button" (click)="openAddPayroll()" [class]="btnPrimaryCls + ' text-xs'">
              <lucide-icon name="Plus" [size]="15" />
              <span>{{ app.t('إضافة راتب', 'Add Payroll') }}</span>
            </button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('الموظف', 'Employee') }}</th>
                  <th [class]="tableThCls">{{ app.t('المسمى الوظيفي', 'Role') }}</th>
                  <th [class]="tableThCls">{{ app.t('الشهر', 'Month') }}</th>
                  <th [class]="tableThCls">{{ app.t('الأساسي', 'Base') }}</th>
                  <th [class]="tableThCls">{{ app.t('مكافآت', 'Bonus') }}</th>
                  <th [class]="tableThCls">{{ app.t('خصومات', 'Deduction') }}</th>
                  <th [class]="tableThCls">{{ app.t('الصافي', 'Net') }}</th>
                  <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                  <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (p of filteredPayrolls(); track p.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50">
                    <td [class]="tableTdCls + ' font-bold'">{{ p.employeeName }}</td>
                    <td [class]="tableTdCls + ' text-[#737686]'">{{ p.jobTitle }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ p.month }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(p.baseSalary) }}</td>
                    <td [class]="tableTdCls + ' font-data text-[#0F7A43]'">{{ fmtMoney(p.bonuses) }}</td>
                    <td [class]="tableTdCls + ' font-data text-[#BA1A1A]'">{{ fmtMoney(p.deductions) }}</td>
                    <td [class]="tableTdCls + ' font-data font-extrabold text-[#191B23] dark:text-[#E1E2ED]'">{{ fmtMoney(p.netSalary) }}</td>
                    <td [class]="tableTdCls">
                      <span
                        class="px-2 py-0.5 rounded-md text-[10px] font-bold"
                        [class]="p.status === 'paid' ? 'bg-[#0F7A43]/12 text-[#0F7A43] dark:text-[#6EE7B7]' : 'bg-[#D97706]/15 text-[#92400E] dark:text-[#FCD34D]'"
                      >
                        {{ p.status === 'paid' ? app.t('تم الصرف', 'Paid') : app.t('معلّق', 'Pending') }}
                      </span>
                    </td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-1.5">
                        @if (p.status !== 'paid') {
                          <button type="button" (click)="app.markPayrollPaid(p.id)" [class]="iconBtnSuccessCls" [title]="app.t('تأكيد الصرف والخصم من الخزينة', 'Mark Paid')">
                            <lucide-icon name="CheckCircle2" [size]="14" />
                          </button>
                        }
                        <button type="button" (click)="openEditPayroll(p)" [class]="iconBtnEditCls" [title]="app.t('تعديل', 'Edit')"><lucide-icon name="Edit3" [size]="14" /></button>
                        <button type="button" (click)="app.deletePayroll(p.id)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')"><lucide-icon name="Trash2" [size]="14" /></button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="9" class="py-8 text-center text-[#737686]">{{ app.t('لا توجد رواتب مسجلة لهذه الفترة', 'No payroll records for this period') }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- TAB 4: Fixed Assets & Automatic Depreciation -->
      @if (tab() === 'assets') {
        <div [class]="cardCls + ' overflow-hidden'">
          <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-extrabold">{{ app.t('الأصول الثابتة والإهلاكات الشهرية التلقائية', 'Fixed Assets & Monthly Depreciation') }}</h2>
              <p class="text-xs text-[#737686]">{{ app.t('يُحسب الإهلاك الشهري بطريقة القسط الثابت: (قيمة الشراء - قيمة الخردة) ÷ العمر الافتراضي بالشهور.', 'Straight-line monthly depreciation: (Cost - Salvage) / Useful Life Months.') }}</p>
            </div>
            <div class="flex items-center gap-2">
              <span class="px-3 py-1.5 rounded-lg bg-[#D97706]/12 text-[#92400E] dark:text-[#FCD34D] text-xs font-bold font-data">
                {{ app.t('الإهلاك الشهري الكلي:', 'Monthly Total:') }} {{ fmtMoney(totalMonthlyDepreciation()) }}
              </span>
              <button type="button" (click)="openAddAsset()" [class]="btnPrimaryCls + ' text-xs'">
                <lucide-icon name="Plus" [size]="15" />
                <span>{{ app.t('إضافة أصل', 'Add Asset') }}</span>
              </button>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('اسم الأصل', 'Asset') }}</th>
                  <th [class]="tableThCls">{{ app.t('التصنيف', 'Category') }}</th>
                  <th [class]="tableThCls">{{ app.t('تاريخ الشراء', 'Purchased') }}</th>
                  <th [class]="tableThCls">{{ app.t('تكلفة الشراء', 'Cost') }}</th>
                  <th [class]="tableThCls">{{ app.t('الخردة', 'Salvage') }}</th>
                  <th [class]="tableThCls">{{ app.t('العمر (شهر)', 'Life (mo)') }}</th>
                  <th [class]="tableThCls">{{ app.t('الإهلاك الشهري', 'Monthly Dep.') }}</th>
                  <th [class]="tableThCls">{{ app.t('القيمة الدفترية الحالية', 'Book Value') }}</th>
                  <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (a of app.fixedAssets(); track a.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50">
                    <td [class]="tableTdCls + ' font-bold'">{{ a.name }}</td>
                    <td [class]="tableTdCls">{{ a.category }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ a.purchaseDate }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(a.purchaseCost) }}</td>
                    <td [class]="tableTdCls + ' font-data text-[#737686]'">{{ fmtMoney(a.salvageValue) }}</td>
                    <td [class]="tableTdCls + ' font-data font-semibold'">{{ a.usefulLifeMonths }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#D97706]'">{{ fmtMoney(assetMonthlyDep(a)) }}</td>
                    <td [class]="tableTdCls + ' font-data font-extrabold text-[#0057D9]'">{{ fmtMoney(assetBookValue(a)) }}</td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-1.5">
                        <button type="button" (click)="openEditAsset(a)" [class]="iconBtnEditCls" [title]="app.t('تعديل', 'Edit')"><lucide-icon name="Edit3" [size]="14" /></button>
                        <button type="button" (click)="app.deleteFixedAsset(a.id)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')"><lucide-icon name="Trash2" [size]="14" /></button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="9" class="py-8 text-center text-[#737686]">{{ app.t('لا توجد أصول مسجلة بعد', 'No fixed assets added') }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- TAB 5: Integrated Operating Expenses -->
      @if (tab() === 'expenses') {
        <div [class]="cardCls + ' overflow-hidden'">
          <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-extrabold">{{ app.t('المصروفات التشغيلية المرتبطة بالخزينة', 'Operating Expenses') }}</h2>
              <p class="text-xs text-[#737686]">{{ app.t('متكاملة مباشرة مع شاشة إدارة المصروفات الأساسية.', 'Synced directly with the Expenses module.') }}</p>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" (click)="app.navigate('expenses')" [class]="btnSecondaryCls + ' text-xs'">
                {{ app.t('فتح إدارة المصروفات الكاملة', 'Full Expenses Screen') }}
              </button>
              <button type="button" (click)="openAddExpense()" [class]="btnPrimaryCls + ' text-xs'">
                <lucide-icon name="Plus" [size]="15" />
                <span>{{ app.t('تسجيل مصروف', 'Add Expense') }}</span>
              </button>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('السند', '#') }}</th>
                  <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                  <th [class]="tableThCls">{{ app.t('التصنيف', 'Category') }}</th>
                  <th [class]="tableThCls">{{ app.t('البيان', 'Description') }}</th>
                  <th [class]="tableThCls">{{ app.t('المبلغ', 'Amount') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (e of filteredExpenses(); track e.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50">
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9]'">{{ e.number }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ e.date }}</td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ e.category }}</td>
                    <td [class]="tableTdCls">{{ e.description }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#BA1A1A]'">{{ fmtMoney(e.amount) }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="5" class="py-8 text-center text-[#737686]">{{ app.t('لا توجد مصروفات في هذه الفترة', 'No expenses in this period') }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </div>

    <!-- Add/Edit Revenue Modal -->
    <app-modal [open]="revModalOpen()" (closed)="revModalOpen.set(false)" [title]="revForm.id ? app.t('تعديل إيراد إضافي', 'Edit Revenue') : app.t('إضافة إيراد إضافي', 'Add Other Revenue')" size="sm">
      <form id="rev-f" (ngSubmit)="saveRevenue()" class="space-y-3 text-xs">
        <div>
          <label class="block font-bold mb-1">{{ app.t('التاريخ', 'Date') }}</label>
          <input type="date" name="rDate" [(ngModel)]="revForm.date" [class]="inputCls + ' font-data'" required />
        </div>
        <div>
          <label class="block font-bold mb-1">{{ app.t('التصنيف', 'Category') }}</label>
          <select name="rCat" [(ngModel)]="revForm.category" [class]="inputCls">
            <option value="رسوم توصيل">{{ app.t('رسوم توصيل', 'Delivery Fees') }}</option>
            <option value="خدمات صيدلانية">{{ app.t('خدمات صيدلانية واستشارات', 'Clinical Services') }}</option>
            <option value="إيجار مساحة">{{ app.t('إيجار مساحة / ركن', 'Space Rental') }}</option>
            <option value="عمولات ومكافآت شركات">{{ app.t('عمولات ومكافآت شركات', 'Rebates & Commissions') }}</option>
            <option value="إيرادات أخرى">{{ app.t('إيرادات أخرى متنوعة', 'Misc Revenue') }}</option>
          </select>
        </div>
        <div>
          <label class="block font-bold mb-1">{{ app.t('البيان', 'Description') }}</label>
          <input name="rDesc" [(ngModel)]="revForm.description" [class]="inputCls" required />
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block font-bold mb-1">{{ app.t('المبلغ', 'Amount') }}</label>
            <input type="number" min="0.5" step="0.5" name="rAmt" [(ngModel)]="revForm.amount" [class]="inputCls + ' font-data'" required />
          </div>
          <div>
            <label class="block font-bold mb-1">{{ app.t('طريقة التحصيل', 'Payment') }}</label>
            <select name="rPm" [(ngModel)]="revForm.paymentMethod" [class]="inputCls">
              <option value="نقدي">{{ app.t('نقدي', 'Cash') }}</option>
              <option value="تحويل بنكي">{{ app.t('تحويل بنكي', 'Bank Transfer') }}</option>
              <option value="محفظة إلكترونية">{{ app.t('محفظة إلكترونية', 'Wallet') }}</option>
            </select>
          </div>
        </div>
      </form>
      <div footer class="flex items-center gap-2">
        <button type="button" (click)="revModalOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
        <button type="submit" form="rev-f" [class]="btnPrimaryCls">{{ app.t('حفظ الإيراد', 'Save Revenue') }}</button>
      </div>
    </app-modal>

    <!-- Quick Add Expense Modal -->
    <app-modal [open]="expModalOpen()" (closed)="expModalOpen.set(false)" [title]="app.t('تسجيل مصروف تشغيلي', 'Add Operating Expense')" size="sm">
      <form id="qexp-f" (ngSubmit)="saveQuickExpense()" class="space-y-3 text-xs">
        <div>
          <label class="block font-bold mb-1">{{ app.t('التصنيف', 'Category') }}</label>
          <select name="eCat" [(ngModel)]="expForm.category" [class]="inputCls">
            <option value="إيجار ومرافق">إيجار ومرافق</option>
            <option value="كهرباء ومياه وإنترنت">كهرباء ومياه وإنترنت</option>
            <option value="صيانة وتشغيل">صيانة وتشغيل</option>
            <option value="نقل وتوصيل">نقل وتوصيل</option>
            <option value="ضرائب وتراخيص">ضرائب وتراخيص</option>
            <option value="نثريات">نثريات</option>
          </select>
        </div>
        <div>
          <label class="block font-bold mb-1">{{ app.t('البيان', 'Description') }}</label>
          <input name="eDesc" [(ngModel)]="expForm.description" [class]="inputCls" required />
        </div>
        <div>
          <label class="block font-bold mb-1">{{ app.t('المبلغ', 'Amount') }}</label>
          <input type="number" min="1" step="0.5" name="eAmt" [(ngModel)]="expForm.amount" [class]="inputCls + ' font-data'" required />
        </div>
      </form>
      <div footer class="flex items-center gap-2">
        <button type="button" (click)="expModalOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
        <button type="submit" form="qexp-f" [class]="btnPrimaryCls">{{ app.t('حفظ المصروف', 'Save Expense') }}</button>
      </div>
    </app-modal>

    <!-- Add/Edit Payroll Modal -->
    <app-modal [open]="payModalOpen()" (closed)="payModalOpen.set(false)" [title]="payForm.id ? app.t('تعديل سجل راتب', 'Edit Payroll') : app.t('إضافة راتب موظف', 'Add Payroll')" size="sm">
      <form id="pay-f" (ngSubmit)="savePayroll()" class="space-y-3 text-xs">
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block font-bold mb-1">{{ app.t('اسم الموظف', 'Employee Name') }}</label>
            <input name="pName" [(ngModel)]="payForm.employeeName" [class]="inputCls" required />
          </div>
          <div>
            <label class="block font-bold mb-1">{{ app.t('المسمى الوظيفي', 'Job Title') }}</label>
            <input name="pJob" [(ngModel)]="payForm.jobTitle" [class]="inputCls" required />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block font-bold mb-1">{{ app.t('الشهر (YYYY-MM)', 'Month') }}</label>
            <input type="month" name="pMonth" [(ngModel)]="payForm.month" [class]="inputCls + ' font-data'" required />
          </div>
          <div>
            <label class="block font-bold mb-1">{{ app.t('حالة الصرف', 'Status') }}</label>
            <select name="pStatus" [(ngModel)]="payForm.status" [class]="inputCls">
              <option value="pending">{{ app.t('معلّق (غير مصروف)', 'Pending') }}</option>
              <option value="paid">{{ app.t('تم الصرف', 'Paid') }}</option>
            </select>
          </div>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <div>
            <label class="block font-bold mb-1">{{ app.t('الأساسي', 'Base') }}</label>
            <input type="number" min="0" name="pBase" [(ngModel)]="payForm.baseSalary" [class]="inputCls + ' font-data'" required />
          </div>
          <div>
            <label class="block font-bold mb-1">{{ app.t('مكافآت', 'Bonus') }}</label>
            <input type="number" min="0" name="pBon" [(ngModel)]="payForm.bonuses" [class]="inputCls + ' font-data'" />
          </div>
          <div>
            <label class="block font-bold mb-1">{{ app.t('خصومات', 'Deductions') }}</label>
            <input type="number" min="0" name="pDed" [(ngModel)]="payForm.deductions" [class]="inputCls + ' font-data'" />
          </div>
        </div>
        <div class="p-3 rounded-xl bg-[#0057D9]/8 border border-[#0057D9]/20 flex justify-between items-center font-bold">
          <span>{{ app.t('صافي الراتب المستحق:', 'Net Salary:') }}</span>
          <span class="font-data text-base text-[#0057D9]">{{ fmtMoney(Math.max(0, (+payForm.baseSalary || 0) + (+payForm.bonuses || 0) - (+payForm.deductions || 0))) }}</span>
        </div>
      </form>
      <div footer class="flex items-center gap-2">
        <button type="button" (click)="payModalOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
        <button type="submit" form="pay-f" [class]="btnPrimaryCls">{{ app.t('حفظ الراتب', 'Save Payroll') }}</button>
      </div>
    </app-modal>

    <!-- Add/Edit Fixed Asset Modal -->
    <app-modal [open]="astModalOpen()" (closed)="astModalOpen.set(false)" [title]="astForm.id ? app.t('تعديل أصل ثابت', 'Edit Asset') : app.t('إضافة أصل ثابت', 'Add Fixed Asset')" size="sm">
      <form id="ast-f" (ngSubmit)="saveAsset()" class="space-y-3 text-xs">
        <div>
          <label class="block font-bold mb-1">{{ app.t('اسم الأصل', 'Asset Name') }}</label>
          <input name="aName" [(ngModel)]="astForm.name" [placeholder]="app.t('مثال: ثلاجة أدوية، كمبيوتر، تكييف...', 'e.g. Fridge, PC, AC...')" [class]="inputCls" required />
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block font-bold mb-1">{{ app.t('التصنيف', 'Category') }}</label>
            <select name="aCat" [(ngModel)]="astForm.category" [class]="inputCls">
              <option value="أجهزة تبريد">أجهزة تبريد</option>
              <option value="أجهزة إلكترونية">أجهزة إلكترونية</option>
              <option value="تجهيزات وديكور">تجهيزات وديكور</option>
              <option value="وسائل توصيل">وسائل توصيل</option>
              <option value="أخرى">أخرى</option>
            </select>
          </div>
          <div>
            <label class="block font-bold mb-1">{{ app.t('تاريخ الشراء', 'Purchase Date') }}</label>
            <input type="date" name="aDate" [(ngModel)]="astForm.purchaseDate" [class]="inputCls + ' font-data'" required />
          </div>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <div>
            <label class="block font-bold mb-1">{{ app.t('التكلفة', 'Cost') }}</label>
            <input type="number" min="1" name="aCost" [(ngModel)]="astForm.purchaseCost" [class]="inputCls + ' font-data'" required />
          </div>
          <div>
            <label class="block font-bold mb-1">{{ app.t('قيمة الخردة', 'Salvage') }}</label>
            <input type="number" min="0" name="aSalv" [(ngModel)]="astForm.salvageValue" [class]="inputCls + ' font-data'" />
          </div>
          <div>
            <label class="block font-bold mb-1">{{ app.t('العمر (شهر)', 'Life (mo)') }}</label>
            <input type="number" min="1" name="aLife" [(ngModel)]="astForm.usefulLifeMonths" [class]="inputCls + ' font-data'" required />
          </div>
        </div>
        <div class="p-3 rounded-xl bg-[#D97706]/10 border border-[#D97706]/25 flex justify-between items-center font-bold">
          <span>{{ app.t('الإهلاك الشهري المحسوب تلقائياً:', 'Monthly Depreciation:') }}</span>
          <span class="font-data text-base text-[#92400E] dark:text-[#FCD34D]">{{ fmtMoney(calcMonthlyDep(astForm.purchaseCost, astForm.salvageValue, astForm.usefulLifeMonths)) }}</span>
        </div>
      </form>
      <div footer class="flex items-center gap-2">
        <button type="button" (click)="astModalOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
        <button type="submit" form="ast-f" [class]="btnPrimaryCls">{{ app.t('حفظ الأصل', 'Save Asset') }}</button>
      </div>
    </app-modal>
  `,
})
export class AccountingComponent {
  readonly app = inject(AppStateService);
  private readonly printService = inject(PrintService);
  readonly Math = Math;

  readonly tab = signal<AccountingTab>('pnl');
  readonly period = signal<PeriodKey>('month');

  readonly revModalOpen = signal(false);
  readonly expModalOpen = signal(false);
  readonly payModalOpen = signal(false);
  readonly astModalOpen = signal(false);

  revForm = { id: '', date: todayISO(), category: 'رسوم توصيل', description: '', amount: 0, paymentMethod: 'نقدي' };
  expForm = { category: 'إيجار ومرافق', description: '', amount: 0 };
  payForm = { id: '', employeeName: '', jobTitle: '', month: todayISO().slice(0, 7), baseSalary: 0, bonuses: 0, deductions: 0, status: 'pending' as 'paid' | 'pending' };
  astForm = { id: '', name: '', category: 'أجهزة إلكترونية', purchaseDate: todayISO(), purchaseCost: 0, salvageValue: 0, usefulLifeMonths: 36 };

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly iconBtnEditCls = iconBtnEditCls;
  readonly iconBtnDangerCls = iconBtnDangerCls;
  readonly iconBtnSuccessCls = iconBtnSuccessCls;

  readonly tabs: { id: AccountingTab; labelAr: string; labelEn: string; icon: string }[] = [
    { id: 'pnl', labelAr: 'ملخص الأرباح والخسائر', labelEn: 'P&L Summary', icon: 'Scale' },
    { id: 'revenues', labelAr: 'الإيرادات الأخرى', labelEn: 'Other Revenues', icon: 'TrendingUp' },
    { id: 'payrolls', labelAr: 'رواتب الموظفين', labelEn: 'Payroll', icon: 'Users' },
    { id: 'assets', labelAr: 'الأصول والإهلاكات', labelEn: 'Assets & Depreciation', icon: 'Building2' },
    { id: 'expenses', labelAr: 'المصروفات التشغيلية', labelEn: 'Expenses', icon: 'Wallet' },
  ];

  private inPeriod(dateStr: string): boolean {
    const p = this.period();
    if (p === 'all') return true;
    const today = todayISO();
    if (p === 'today') return dateStr.slice(0, 10) === today;
    if (p === 'month') return dateStr.slice(0, 7) === today.slice(0, 7);
    if (p === 'year') return dateStr.slice(0, 4) === today.slice(0, 4);
    if (p === 'last_month') {
      const d = new Date(`${today}T00:00:00`);
      d.setMonth(d.getMonth() - 1);
      const lm = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return dateStr.slice(0, 7) === lm;
    }
    return true;
  }

  readonly periodLabel = computed(() => {
    const map: Record<PeriodKey, string> = {
      month: this.app.t('الفترة: هذا الشهر', 'Period: This Month'),
      today: this.app.t('الفترة: اليوم', 'Period: Today'),
      last_month: this.app.t('الفترة: الشهر الماضي', 'Period: Last Month'),
      year: this.app.t('الفترة: هذا العام', 'Period: This Year'),
      all: this.app.t('الفترة: جميع السجلات', 'Period: All Time'),
    };
    return map[this.period()];
  });

  readonly filteredRevenues = computed(() => this.app.otherRevenues().filter((r) => this.inPeriod(r.date)));
  readonly filteredExpenses = computed(() => this.app.state().expenses.filter((e) => this.inPeriod(e.date)));
  readonly filteredPayrolls = computed(() => this.app.payrolls().filter((p) => this.inPeriod(`${p.month}-01`)));

  readonly totalMonthlyDepreciation = computed(() =>
    this.app.fixedAssets().reduce((sum, a) => sum + this.assetMonthlyDep(a), 0)
  );

  readonly assetsTotalBookValue = computed(() =>
    this.app.fixedAssets().reduce((sum, a) => sum + this.assetBookValue(a), 0)
  );

  readonly inventoryCostValue = computed(() =>
    this.app.state().products.reduce((sum, p) => sum + p.stock * p.buyPrice, 0)
  );

  readonly customerReceivables = computed(() =>
    this.app.state().customers.reduce((sum, c) => sum + Math.max(0, c.balanceDue), 0)
  );

  readonly supplierPayables = computed(() =>
    this.app.state().suppliers.reduce((sum, s) => sum + Math.max(0, s.balanceDue), 0)
  );

  readonly pnl = computed(() => {
    const s = this.app.state();
    const sales = s.sales.filter((inv) => this.inPeriod(inv.date));
    const returns = s.returns.filter((r) => r.kind === 'sale' && this.inPeriod(r.date));

    const grossSales = sales.reduce((sum, inv) => sum + inv.subtotal - inv.discount, 0);
    const salesReturns = returns.reduce((sum, r) => sum + r.amount, 0);
    const netSales = Math.max(0, grossSales - salesReturns);
    const cogs = sales.reduce(
      (sum, inv) => sum + inv.items.reduce((is, it) => is + (it.costPrice || 0) * it.qty, 0),
      0
    );
    const grossProfit = netSales - cogs;
    const grossMargin = netSales > 0 ? (grossProfit / netSales) * 100 : 0;

    const otherRevenueTotal = this.filteredRevenues().reduce((sum, r) => sum + r.amount, 0);
    const expensesTotal = this.filteredExpenses().reduce((sum, e) => sum + e.amount, 0);
    const payrollTotal = this.filteredPayrolls().reduce((sum, p) => sum + p.netSalary, 0);

    const monthlyDep = this.totalMonthlyDepreciation();
    const p = this.period();
    const depreciationForPeriod =
      p === 'today' ? monthlyDep / 30 : p === 'year' ? monthlyDep * 12 : p === 'all' ? monthlyDep * 12 : monthlyDep;

    const totalOperatingCosts = expensesTotal + payrollTotal + depreciationForPeriod;
    const netProfit = grossProfit + otherRevenueTotal - totalOperatingCosts;
    const netMargin = netSales + otherRevenueTotal > 0 ? (netProfit / (netSales + otherRevenueTotal)) * 100 : 0;

    return {
      grossSales,
      salesReturns,
      netSales,
      cogs,
      grossProfit,
      grossMargin,
      otherRevenueTotal,
      expensesTotal,
      payrollTotal,
      depreciationForPeriod,
      totalOperatingCosts,
      netProfit,
      netMargin,
    };
  });

  calcMonthlyDep(cost: number, salvage: number, months: number): number {
    const c = Number(cost) || 0;
    const s = Number(salvage) || 0;
    const m = Math.max(1, Number(months) || 1);
    return Math.max(0, (c - s) / m);
  }

  assetMonthlyDep(a: FixedAssetRecord): number {
    return this.calcMonthlyDep(a.purchaseCost, a.salvageValue, a.usefulLifeMonths);
  }

  assetBookValue(a: FixedAssetRecord): number {
    const start = new Date(`${a.purchaseDate}T00:00:00`);
    const now = new Date();
    const monthsElapsed = Math.max(0, (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth()));
    const accDep = Math.min(a.purchaseCost - a.salvageValue, monthsElapsed * this.assetMonthlyDep(a));
    return Math.max(a.salvageValue, a.purchaseCost - Math.max(0, accDep));
  }

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  openAddRevenue(): void {
    this.revForm = { id: '', date: todayISO(), category: 'رسوم توصيل', description: '', amount: 0, paymentMethod: 'نقدي' };
    this.revModalOpen.set(true);
  }

  openEditRevenue(r: OtherRevenueRecord): void {
    this.revForm = { id: r.id, date: r.date, category: r.category, description: r.description, amount: r.amount, paymentMethod: r.paymentMethod };
    this.revModalOpen.set(true);
  }

  saveRevenue(): void {
    if (!this.revForm.description.trim() || Number(this.revForm.amount) <= 0) return;
    this.app.upsertOtherRevenue({
      id: this.revForm.id || undefined,
      date: this.revForm.date || todayISO(),
      category: this.revForm.category,
      description: this.revForm.description.trim(),
      amount: Number(this.revForm.amount),
      paymentMethod: this.revForm.paymentMethod,
    });
    this.revModalOpen.set(false);
  }

  openAddExpense(): void {
    this.expForm = { category: 'إيجار ومرافق', description: '', amount: 0 };
    this.expModalOpen.set(true);
  }

  saveQuickExpense(): void {
    if (!this.expForm.description.trim() || Number(this.expForm.amount) <= 0) return;
    this.app.createExpense(this.expForm.category, this.expForm.description.trim(), Number(this.expForm.amount));
    this.expModalOpen.set(false);
  }

  openAddPayroll(): void {
    this.payForm = { id: '', employeeName: '', jobTitle: '', month: todayISO().slice(0, 7), baseSalary: 0, bonuses: 0, deductions: 0, status: 'pending' };
    this.payModalOpen.set(true);
  }

  openEditPayroll(p: EmployeePayrollRecord): void {
    this.payForm = { id: p.id, employeeName: p.employeeName, jobTitle: p.jobTitle, month: p.month, baseSalary: p.baseSalary, bonuses: p.bonuses, deductions: p.deductions, status: p.status };
    this.payModalOpen.set(true);
  }

  savePayroll(): void {
    if (!this.payForm.employeeName.trim()) return;
    this.app.upsertPayroll({
      id: this.payForm.id || undefined,
      employeeName: this.payForm.employeeName.trim(),
      jobTitle: this.payForm.jobTitle.trim() || 'موظف',
      month: this.payForm.month || todayISO().slice(0, 7),
      baseSalary: Number(this.payForm.baseSalary) || 0,
      bonuses: Number(this.payForm.bonuses) || 0,
      deductions: Number(this.payForm.deductions) || 0,
      status: this.payForm.status,
    });
    this.payModalOpen.set(false);
  }

  openAddAsset(): void {
    this.astForm = { id: '', name: '', category: 'أجهزة إلكترونية', purchaseDate: todayISO(), purchaseCost: 0, salvageValue: 0, usefulLifeMonths: 36 };
    this.astModalOpen.set(true);
  }

  openEditAsset(a: FixedAssetRecord): void {
    this.astForm = { id: a.id, name: a.name, category: a.category, purchaseDate: a.purchaseDate, purchaseCost: a.purchaseCost, salvageValue: a.salvageValue, usefulLifeMonths: a.usefulLifeMonths };
    this.astModalOpen.set(true);
  }

  saveAsset(): void {
    if (!this.astForm.name.trim() || Number(this.astForm.purchaseCost) <= 0) return;
    this.app.upsertFixedAsset({
      id: this.astForm.id || undefined,
      name: this.astForm.name.trim(),
      category: this.astForm.category,
      purchaseDate: this.astForm.purchaseDate || todayISO(),
      purchaseCost: Number(this.astForm.purchaseCost) || 0,
      salvageValue: Number(this.astForm.salvageValue) || 0,
      usefulLifeMonths: Math.max(1, Number(this.astForm.usefulLifeMonths) || 12),
    });
    this.astModalOpen.set(false);
  }

  printPnl(): void {
    const p = this.pnl();
    this.printService.printReport({
      title: this.app.t('قائمة الدخل وصافي الربح والخسارة', 'Income Statement (P&L)'),
      subtitle: this.periodLabel(),
      headers: [this.app.t('البند المالي', 'Line Item'), this.app.t('القيمة', 'Amount')],
      rows: [
        [this.app.t('إجمالي المبيعات', 'Gross Sales'), this.fmtMoney(p.grossSales)],
        [this.app.t('مرتجعات المبيعات', 'Sales Returns'), `- ${this.fmtMoney(p.salesReturns)}`],
        [this.app.t('صافي المبيعات', 'Net Sales'), this.fmtMoney(p.netSales)],
        [this.app.t('تكلفة البضاعة المباعة (COGS)', 'COGS'), `- ${this.fmtMoney(p.cogs)}`],
        [this.app.t('مجمل الربح', 'Gross Profit'), this.fmtMoney(p.grossProfit)],
        [this.app.t('إيرادات أخرى', 'Other Revenues'), `+ ${this.fmtMoney(p.otherRevenueTotal)}`],
        [this.app.t('المصروفات التشغيلية', 'Operating Expenses'), `- ${this.fmtMoney(p.expensesTotal)}`],
        [this.app.t('رواتب ومكافآت الموظفين', 'Payroll'), `- ${this.fmtMoney(p.payrollTotal)}`],
        [this.app.t('إهلاك الأصول الثابتة', 'Asset Depreciation'), `- ${this.fmtMoney(p.depreciationForPeriod)}`],
        [this.app.t('صافي الربح الفعلي', 'Net Profit'), this.fmtMoney(p.netProfit)],
      ],
      kpis: [
        { label: this.app.t('صافي المبيعات', 'Net Sales'), value: this.fmtMoney(p.netSales) },
        { label: this.app.t('مجمل الربح', 'Gross Profit'), value: this.fmtMoney(p.grossProfit) },
        { label: this.app.t('إجمالي المصاريف والرواتب والإهلاك', 'Total OpEx'), value: this.fmtMoney(p.totalOperatingCosts) },
        { label: this.app.t('صافي الربح', 'Net Profit'), value: this.fmtMoney(p.netProfit) },
      ],
    });
  }
}
