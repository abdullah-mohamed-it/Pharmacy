import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { PrintService } from '../../core/services/print.service';
import { ShiftSession } from '../../core/models/pharmacy.models';
import { formatMoney } from '../../shared/utils/format';
import { BrandLogoComponent } from '../../shared/components/brand-logo.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { PickerItem } from '../../shared/components/entity-picker.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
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
  selector: 'app-shifts',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, BrandLogoComponent, KpiCardComponent, ModalComponent, PageHeaderComponent, StatusLabelComponent, SearchLookupButtonComponent, PaginationComponent],
  template: `
    <div class="space-y-6">
      <app-page-header
        [title]="app.t('إدارة الورديات وفتح الصندوق', 'Shifts & Register Management')"
        [subtitle]="app.t('تحكم احترافي في جلسات الكاشير، العهد النقدية الافتتاحية، وتقارير الإغلاق اليومية', 'Professional control of cashier sessions, opening drawer cash, and Z-reports')"
      >
        <div actions class="flex items-center gap-2">
          @if (openShifts().length > 0) {
            <button type="button" (click)="app.navigate('pos')" [class]="btnPrimaryCls">
              <lucide-icon name="ShoppingCart" [size]="16" />
              <span>{{ app.t('الانتقال إلى شاشة البيع', 'Open POS') }}</span>
            </button>
          }
        </div>
      </app-page-header>

      <!-- Executive Status Hero Banner -->
      <section
        class="rounded-2xl p-5 sm:p-6 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 relative overflow-hidden"
        [class]="openShifts().length > 0 ? 'bg-gradient-to-l from-[#064E3B] via-[#065F46] to-[#0F7A43]' : 'bg-gradient-to-l from-[#061A4D] via-[#0B2D6E] to-[#1E3A8A]'"
      >
        <div class="flex items-start gap-4 relative">
          <div class="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <lucide-icon [name]="openShifts().length > 0 ? 'LockOpen' : 'Lock'" [size]="24" />
          </div>
          <div class="space-y-1">
            <div class="text-xs font-semibold text-white/75">
              {{ app.state().storeSettings.branchName }} · {{ app.currentUser()?.name }}
            </div>
            <h2 class="text-lg sm:text-xl font-extrabold">
              {{
                openShifts().length > 0
                  ? app.t('الصندوق مفتوح وجاهز لإصدار الفواتير', 'Register Open & Ready for Sales')
                  : app.t('لا توجد وردية مفتوحة حالياً', 'No Active Shift Open')
              }}
            </h2>
            <p class="text-xs text-white/85">
              {{
                openShifts().length > 0
                  ? app.t('يوجد ' + openShifts().length + ' جلسة نشطة بإجمالي مبيعات ' + fmtMoney(activeSalesTotal()), openShifts().length + ' active session(s) totaling ' + fmtMoney(activeSalesTotal()))
                  : app.t('افتح وردية جديدة وحدد العهدة النقدية الافتتاحية للدرج لتفعيل نقطة البيع فوراً.', 'Open a new shift and enter the starting cash drawer amount to unlock POS.')
              }}
            </p>
          </div>
        </div>
        <div class="relative flex items-center gap-3 shrink-0">
          <div class="rounded-xl bg-white/10 border border-white/20 px-4 py-2.5 text-center min-w-[130px]">
            <div class="text-[11px] text-white/75">{{ app.t('إجمالي الدرج النشط', 'Expected Drawer') }}</div>
            <div class="text-base font-extrabold font-data mt-0.5">{{ fmtMoney(activeExpectedCash()) }}</div>
          </div>
        </div>
      </section>

      <!-- KPI Strip -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <app-kpi-card
          [label]="app.t('الورديات المفتوحة الآن', 'Open Shifts')"
          [value]="openShifts().length"
          icon="Clock"
          [tone]="openShifts().length > 0 ? 'green' : 'amber'"
        />
        <app-kpi-card
          [label]="app.t('مبيعات الجلسات المفتوحة', 'Active Sales')"
          [value]="fmtMoney(activeSalesTotal())"
          icon="Banknote"
          tone="blue"
        />
        <app-kpi-card
          [label]="app.t('فواتير الجلسات المفتوحة', 'Active Invoices')"
          [value]="activeInvoicesTotal()"
          icon="ReceiptText"
          tone="cyan"
        />
        <app-kpi-card
          [label]="app.t('إجمالي الورديات المغلقة', 'Closed Shifts')"
          [value]="closedShifts().length"
          icon="ClipboardCheck"
          tone="slate"
        />
      </div>

      <!-- Main Grid: Open New Shift + Active Sessions -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <!-- Open New Shift Card -->
        <div [class]="cardCls + ' p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between shadow-sm'">
          <form (ngSubmit)="handleOpenShift()" class="space-y-5">
            <div class="flex items-center gap-3 pb-4 border-b border-[#DFE2F3] dark:border-[#272C3B]">
              <div class="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0057D9] to-[#00B8FF] text-white flex items-center justify-center shrink-0 shadow-md shadow-[#0057D9]/25">
                <lucide-icon name="LockOpen" [size]="20" />
              </div>
              <div class="min-w-0">
                <h2 class="text-base font-extrabold text-[#191B23] dark:text-[#E1E2ED]">
                  {{ app.t('فتح وردية جديدة', 'Open New Shift') }}
                </h2>
                <p class="text-xs text-[#737686] truncate">
                  {{ app.currentUser()?.name }} · {{ app.t(app.currentUser()?.roleLabelAr || '', app.currentUser()?.roleLabelEn || '') }}
                </p>
              </div>
            </div>

            <div class="space-y-2.5">
              <div class="flex items-center justify-between">
                <label class="text-xs font-bold text-[#424654] dark:text-[#C3C6D7]">
                  {{ app.t('العهدة النقدية الافتتاحية بالدرج', 'Opening Drawer Cash') }}
                </label>
                <span class="text-[11px] font-semibold text-[#0057D9] dark:text-[#84CFFF]">
                  {{ app.countryProfile().currencyAr }}
                </span>
              </div>
              <div class="relative">
                <span class="absolute inset-y-0 start-0 flex items-center ps-3.5 text-[#737686] pointer-events-none">
                  <lucide-icon name="Wallet" [size]="18" />
                </span>
                <input
                  type="number"
                  min="0"
                  step="50"
                  required
                  name="openingCash"
                  [ngModel]="openingCash()"
                  (ngModelChange)="openingCash.set($event)"
                  [class]="inputIconCls + ' font-data text-xl font-extrabold py-3 bg-[#F8FAFF] dark:bg-[#0F131D]'"
                />
              </div>

              <div class="grid grid-cols-5 gap-1.5 pt-1">
                @for (amt of presetAmounts; track amt) {
                  <button
                    type="button"
                    (click)="openingCash.set(amt.toString())"
                    class="py-1.5 text-xs font-data font-bold rounded-lg border transition-all cursor-pointer"
                    [class]="openingCash() === amt.toString() ? 'bg-[#0057D9] text-white border-[#0057D9] shadow-sm' : 'border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:border-[#0057D9]'"
                  >
                    {{ amt.toLocaleString('en-US') }}
                  </button>
                }
              </div>
            </div>

            <div class="rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] p-3.5 space-y-1.5 text-xs">
              <div class="flex items-center justify-between">
                <span class="text-[#737686]">{{ app.t('الفرع', 'Branch') }}</span>
                <span class="font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.state().storeSettings.branchName }}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-[#737686]">{{ app.t('رصيد الخزينة المتاح', 'Treasury Balance') }}</span>
                <span class="font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]">{{ fmtMoney(app.state().treasuryBalance) }}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-[#737686]">{{ app.t('مبلغ العهدة المحدد', 'Selected Opening Cash') }}</span>
                <span class="font-data font-bold text-[#0057D9] dark:text-[#84CFFF]">{{ fmtMoney(+openingCash() || 0) }}</span>
              </div>
            </div>

            <button type="submit" [class]="btnPrimaryCls + ' w-full py-3 text-sm shadow-md shadow-[#0057D9]/20'">
              <lucide-icon name="PlayCircle" [size]="17" />
              <span>{{ app.t('فتح الوردية والانتقال إلى شاشة البيع', 'Open Shift & Launch POS') }}</span>
            </button>
          </form>
        </div>

        <!-- Active Sessions List -->
        <div [class]="cardCls + ' lg:col-span-7 overflow-hidden flex flex-col'">
          <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between">
            <div>
              <h2 class="text-base font-extrabold text-[#191B23] dark:text-[#E1E2ED]">
                {{ app.t('الجلسات المفتوحة حالياً', 'Currently Active Sessions') }}
              </h2>
              <p class="text-xs text-[#737686]">
                {{ app.t('معاينة فورية لكل وردية نشطة أو إغلاقها وإصدار تقرير الجرد', 'Preview, print Z-report, or close any active cashier session') }}
              </p>
            </div>
            <span class="w-8 h-8 rounded-full bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7] font-data text-xs font-extrabold flex items-center justify-center">
              {{ openShifts().length }}
            </span>
          </div>

          @if (openShifts().length === 0) {
            <div class="flex-1 flex flex-col items-center justify-center py-14 px-6 text-center gap-3">
              <div class="w-14 h-14 rounded-2xl bg-[#F4F6FC] dark:bg-[#1D2230] text-[#737686] flex items-center justify-center">
                <lucide-icon name="Clock" [size]="28" />
              </div>
              <div class="space-y-1">
                <div class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">
                  {{ app.t('لا توجد جلسات نشطة حالياً', 'No active sessions right now') }}
                </div>
                <p class="text-xs text-[#737686] max-w-sm">
                  {{ app.t('استخدم النموذج الجانبي لإدخال العهدة الافتتاحية وفتح وردية جديدة فوراً.', 'Use the side panel to enter opening cash and start a new shift.') }}
                </p>
              </div>
            </div>
          } @else {
            <div class="divide-y divide-[#EDEDF8] dark:divide-[#272C3B] flex-1">
              @for (s of openShifts(); track s.id) {
                <div class="p-5 hover:bg-[#F8FAFF] dark:hover:bg-[#1D2230]/50 transition-colors space-y-4">
                  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div class="flex items-center gap-3 min-w-0">
                      <div class="w-10 h-10 rounded-xl bg-[#0057D9]/10 text-[#0057D9] dark:bg-[#0057D9]/25 dark:text-[#84CFFF] font-extrabold text-xs flex items-center justify-center shrink-0">
                        {{ initials(s.userName) }}
                      </div>
                      <div class="min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                          <span class="font-extrabold text-sm text-[#191B23] dark:text-[#E1E2ED]">{{ s.userName }}</span>
                          <app-status-label tone="success" [label]="app.t('مفتوحة الآن', 'Open Now')" />
                        </div>
                        <div class="text-[11px] text-[#737686] mt-0.5">
                          {{ s.roleLabel }} · <span class="font-data">{{ s.openedAt }}</span>
                        </div>
                      </div>
                    </div>

                    <div class="flex items-center gap-1.5 shrink-0">
                      <button type="button" (click)="zReportShift.set(s)" [class]="iconBtnViewCls" [title]="app.t('معاينة الوردية', 'Preview Shift')">
                        <lucide-icon name="Eye" [size]="15" />
                      </button>
                      <button type="button" (click)="printShift(s)" [class]="iconBtnCls" [title]="app.t('طباعة تقرير Z', 'Print Z-Report')">
                        <lucide-icon name="Printer" [size]="15" />
                      </button>
                      <button type="button" (click)="openCloseModal(s)" [class]="btnDangerCls + ' px-3 py-1.5 text-xs'">
                        <lucide-icon name="Lock" [size]="14" />
                        <span>{{ app.t('إغلاق', 'Close') }}</span>
                      </button>
                    </div>
                  </div>

                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div class="rounded-lg bg-[#F4F6FC] dark:bg-[#0F131D] px-3 py-2">
                      <div class="text-[10px] text-[#737686]">{{ app.t('العهدة', 'Opening') }}</div>
                      <div class="font-data font-bold mt-0.5">{{ fmtMoney(s.openingCash) }}</div>
                    </div>
                    <div class="rounded-lg bg-[#F4F6FC] dark:bg-[#0F131D] px-3 py-2">
                      <div class="text-[10px] text-[#737686]">{{ app.t('المبيعات', 'Sales') }}</div>
                      <div class="font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7] mt-0.5">{{ fmtMoney(s.totalSales) }}</div>
                    </div>
                    <div class="rounded-lg bg-[#F4F6FC] dark:bg-[#0F131D] px-3 py-2">
                      <div class="text-[10px] text-[#737686]">{{ app.t('الفواتير', 'Invoices') }}</div>
                      <div class="font-data font-bold mt-0.5">{{ s.invoicesCount }}</div>
                    </div>
                    <div class="rounded-lg bg-[#0057D9]/8 dark:bg-[#0057D9]/15 px-3 py-2">
                      <div class="text-[10px] text-[#0057D9] dark:text-[#84CFFF]">{{ app.t('المتوقع بالدرج', 'Expected') }}</div>
                      <div class="font-data font-extrabold text-[#0057D9] dark:text-[#84CFFF] mt-0.5">{{ fmtMoney(s.openingCash + s.cashCollected) }}</div>
                    </div>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      </div>

      <!-- Closed Shifts History Table -->
      <div [class]="cardCls + ' overflow-hidden'">
        <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-base font-extrabold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('سجل الورديات السابقة', 'Closed Shifts History') }}</h2>
            <p class="text-xs text-[#737686]">{{ filteredClosed().length }} {{ app.t('وردية مغلقة', 'closed shifts') }}</p>
          </div>
          <div class="relative sm:w-80">
            <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
              <lucide-icon name="Search" [size]="15" class="flex items-center" />
            </span>
            <input
              type="text"
              [ngModel]="search()"
              (ngModelChange)="search.set($event); page.set(1)"
              [placeholder]="app.t('بحث باسم الموظف أو التاريخ...', 'Search user or date...')"
              [class]="inputIconCls + ' py-2 pe-11 text-xs'"
            />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="shiftLookupItems()"
                [title]="app.t('دليل البحث في سجل الورديات', 'Browse Closed Shifts')"
                (picked)="search.set($event.label)"
              />
            </div>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الموظف', 'User') }}</th>
                <th [class]="tableThCls">{{ app.t('وقت الفتح', 'Opened') }}</th>
                <th [class]="tableThCls">{{ app.t('وقت الإغلاق', 'Closed') }}</th>
                <th [class]="tableThCls">{{ app.t('العهدة الافتتاحية', 'Opening Cash') }}</th>
                <th [class]="tableThCls">{{ app.t('الفواتير', 'Invoices') }}</th>
                <th [class]="tableThCls">{{ app.t('إجمالي المبيعات', 'Total Sales') }}</th>
                <th [class]="tableThCls">{{ app.t('النقدي المتوقع', 'Expected Cash') }}</th>
                <th [class]="tableThCls">{{ app.t('الإجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @if (filteredClosed().length === 0) {
                <tr>
                  <td colspan="8" class="py-10 text-center text-xs text-[#737686]">{{ app.t('لا توجد ورديات مغلقة مطابقة للبحث', 'No closed shifts found') }}</td>
                </tr>
              } @else {
                @for (s of pagedClosed(); track s.id) {
                  <tr class="odd:bg-transparent even:bg-[#F8FAFD] dark:even:bg-[#191E2B]/40 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls">
                      <div class="font-bold text-sm">{{ s.userName }}</div>
                      <div class="text-[11px] text-[#737686]">{{ s.roleLabel }}</div>
                    </td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ s.openedAt }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ s.closedAt || '—' }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(s.openingCash) }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ s.invoicesCount }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">{{ fmtMoney(s.totalSales) }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]'">{{ fmtMoney(s.expectedCash ?? (s.openingCash + s.cashCollected)) }}</td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-1.5">
                        <button type="button" (click)="zReportShift.set(s)" [class]="iconBtnViewCls" [title]="app.t('معاينة التفاصيل', 'Preview')">
                          <lucide-icon name="Eye" [size]="15" />
                        </button>
                        <button type="button" (click)="printShift(s)" [class]="iconBtnCls" [title]="app.t('طباعة تقرير Z', 'Print Z-Report')">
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
          [totalItems]="filteredClosed().length"
          [page]="page()"
          [pageSize]="pageSize()"
          (pageChange)="page.set($event)"
          (pageSizeChange)="pageSize.set($event); page.set(1)"
        />
      </div>

      <!-- Executive Close Shift & Reconciliation Modal -->
      <app-modal
        [open]="!!confirmClose()"
        (closed)="confirmClose.set(null)"
        [title]="app.t('تسوية وإغلاق الوردية (تقرير Z)', 'Shift Reconciliation & Close')"
        [subtitle]="confirmClose() ? confirmClose()!.userName + ' · ' + confirmClose()!.openedAt : ''"
        icon="Lock"
        size="md"
      >
        @if (confirmClose(); as cc) {
          <div class="space-y-4">
            <div class="rounded-xl bg-gradient-to-l from-[#061A4D] to-[#0047B3] text-white p-4 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <div class="text-white/70">{{ app.t('الكاشير', 'Cashier') }}</div>
                <div class="font-bold text-sm mt-0.5">{{ cc.userName }}</div>
              </div>
              <div>
                <div class="text-white/70">{{ app.t('عدد الفواتير', 'Invoices') }}</div>
                <div class="font-data font-extrabold text-sm mt-0.5">{{ cc.invoicesCount }}</div>
              </div>
              <div>
                <div class="text-white/70">{{ app.t('إجمالي المبيعات', 'Total Sales') }}</div>
                <div class="font-data font-extrabold text-sm mt-0.5 text-[#7CE8FF]">{{ fmtMoney(cc.totalSales) }}</div>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div class="rounded-xl border border-[#DFE2F3] dark:border-[#272C3B] bg-[#F8FAFF] dark:bg-[#0F131D] p-3">
                <div class="text-[#737686]">{{ app.t('العهدة الافتتاحية', 'Opening Cash') }}</div>
                <div class="font-data font-extrabold text-sm mt-1">{{ fmtMoney(cc.openingCash) }}</div>
              </div>
              <div class="rounded-xl border border-[#DFE2F3] dark:border-[#272C3B] bg-[#F8FAFF] dark:bg-[#0F131D] p-3">
                <div class="text-[#737686]">{{ app.t('المبيعات النقدية', 'Cash Collected') }}</div>
                <div class="font-data font-extrabold text-sm mt-1 text-[#0F7A43] dark:text-[#6EE7B7]">{{ fmtMoney(cc.cashCollected) }}</div>
              </div>
              <div class="rounded-xl border border-[#0057D9]/25 bg-[#0057D9]/8 dark:bg-[#0057D9]/15 p-3">
                <div class="text-[#0057D9] dark:text-[#84CFFF] font-semibold">{{ app.t('غير النقدي (بطاقات / محفظة)', 'Non-Cash Sales') }}</div>
                <div class="font-data font-extrabold text-sm mt-1 text-[#0057D9] dark:text-[#84CFFF]">{{ fmtMoney(Math.max(0, cc.totalSales - cc.cashCollected)) }}</div>
              </div>
            </div>

            <div class="rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] p-4 space-y-3">
              <div class="flex items-center justify-between text-sm font-bold">
                <span class="text-[#424654] dark:text-[#C3C6D7]">{{ app.t('النقدي المتوقع بالدرج (العهدة + النقدي)', 'Expected Drawer Cash') }}</span>
                <span class="font-data text-base font-extrabold text-[#0057D9] dark:text-[#84CFFF]">{{ fmtMoney(cc.openingCash + cc.cashCollected) }}</span>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end pt-2 border-t border-[#DFE2F3] dark:border-[#272C3B]">
                <div>
                  <label class="block text-xs font-bold text-[#191B23] dark:text-[#E1E2ED] mb-1">
                    {{ app.t('النقدي الفعلي بعد الجرد', 'Actual Counted Cash') }}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    [ngModel]="actualCashInput()"
                    (ngModelChange)="actualCashInput.set($event)"
                    [class]="inputCls + ' font-data text-base font-extrabold py-2.5'"
                  />
                </div>
                <div
                  class="rounded-xl p-3 border text-xs flex items-center justify-between"
                  [class]="closeVariance() === 0
                    ? 'bg-[#0F7A43]/10 border-[#0F7A43]/30 text-[#0F7A43] dark:text-[#6EE7B7]'
                    : closeVariance() > 0
                      ? 'bg-[#0057D9]/10 border-[#0057D9]/30 text-[#0057D9] dark:text-[#84CFFF]'
                      : 'bg-[#BA1A1A]/10 border-[#BA1A1A]/30 text-[#BA1A1A] dark:text-[#FFB4AB]'"
                >
                  <span class="font-bold">
                    {{
                      closeVariance() === 0
                        ? app.t('الدرج مطابق تماماً', 'Balanced')
                        : closeVariance() > 0
                          ? app.t('زيادة في الدرج', 'Cash Surplus')
                          : app.t('عجز في الدرج', 'Cash Shortage')
                    }}
                  </span>
                  <span class="font-data font-extrabold text-sm">
                    {{ closeVariance() > 0 ? '+' : '' }}{{ fmtMoney(closeVariance()) }}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-[#424654] dark:text-[#C3C6D7] mb-1">
                {{ app.t('ملاحظات الإغلاق (اختياري)', 'Closing Notes (Optional)') }}
              </label>
              <textarea
                rows="2"
                [ngModel]="closeNotes()"
                (ngModelChange)="closeNotes.set($event)"
                [placeholder]="app.t('أي ملاحظات على العهدة أو العجز / الزيادة...', 'Notes on cash count or variance...')"
                [class]="inputCls + ' text-xs'"
              ></textarea>
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2 flex-wrap">
          <button type="button" (click)="confirmClose.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="executeCloseShift(false)" [class]="btnSecondaryCls + ' border-[#BA1A1A]/35 text-[#BA1A1A]'">
            <lucide-icon name="Lock" [size]="15" />
            <span>{{ app.t('إغلاق فقط', 'Close Only') }}</span>
          </button>
          <button type="button" (click)="executeCloseShift(true)" [class]="btnDangerCls">
            <lucide-icon name="Printer" [size]="15" />
            <span>{{ app.t('إغلاق وطباعة تقرير Z', 'Close & Print Z-Report') }}</span>
          </button>
        </div>
      </app-modal>

      <!-- Printable Z-Report Preview Modal -->
      <app-modal
        [open]="!!zReportShift()"
        (closed)="zReportShift.set(null)"
        [title]="app.t('معاينة ملخص إقفال الوردية', 'Shift Z-Report Preview')"
        [subtitle]="zReportShift()?.userName || ''"
        size="sm"
      >
        @if (zReportShift(); as zr) {
          <div class="space-y-3 text-xs">
            <div class="text-center pb-3 border-b border-dashed border-[#C3C6D7] dark:border-[#323747]">
              <div class="w-12 h-12 mx-auto mb-2 rounded-xl bg-white p-1.5 border border-[#DFE2F3] flex items-center justify-center overflow-hidden">
                <app-brand-logo size="sm" [forceLight]="true" class="w-full h-full flex items-center justify-center" imgClass="w-full h-full object-contain" />
              </div>
              <div class="text-sm font-extrabold">{{ app.state().storeSettings.storeNameAr }}</div>
              <div class="text-[#737686]">{{ app.t('تقرير جرد وإقفال وردية', 'Shift Closing Report') }}</div>
            </div>
            <div class="space-y-2">
              <div class="flex justify-between"><span>{{ app.t('الموظف', 'User') }}</span><strong>{{ zr.userName }}</strong></div>
              <div class="flex justify-between"><span>{{ app.t('الدور الوظيفي', 'Role') }}</span><span>{{ zr.roleLabel }}</span></div>
              <div class="flex justify-between"><span>{{ app.t('وقت الفتح', 'Opened') }}</span><span class="font-data">{{ zr.openedAt }}</span></div>
              <div class="flex justify-between"><span>{{ app.t('وقت الإغلاق', 'Closed') }}</span><span class="font-data">{{ zr.closedAt || app.t('مفتوحة الآن', 'Still Open') }}</span></div>
              <div class="flex justify-between pt-2 border-t border-[#EDEDF8] dark:border-[#272C3B]"><span>{{ app.t('عدد الفواتير', 'Invoices') }}</span><span class="font-data font-bold">{{ zr.invoicesCount }}</span></div>
              <div class="flex justify-between"><span>{{ app.t('إجمالي المبيعات', 'Total Sales') }}</span><span class="font-data font-bold">{{ fmtMoney(zr.totalSales) }}</span></div>
              <div class="flex justify-between"><span>{{ app.t('العهدة الافتتاحية', 'Opening Cash') }}</span><span class="font-data">{{ fmtMoney(zr.openingCash) }}</span></div>
              <div class="flex justify-between"><span>{{ app.t('النقدي المحصل', 'Cash Collected') }}</span><span class="font-data">{{ fmtMoney(zr.cashCollected) }}</span></div>
              <div class="flex justify-between pt-2.5 border-t border-dashed border-[#C3C6D7] dark:border-[#323747] text-sm font-extrabold">
                <span>{{ app.t('إجمالي الدرج المتوقع', 'Expected Drawer') }}</span>
                <span class="font-data text-[#0057D9] dark:text-[#84CFFF]">{{ fmtMoney(zr.expectedCash ?? (zr.openingCash + zr.cashCollected)) }}</span>
              </div>
              @if (zr.actualCash !== undefined) {
                <div class="flex justify-between"><span>{{ app.t('النقدي الفعلي المجرد', 'Actual Counted') }}</span><span class="font-data font-bold">{{ fmtMoney(zr.actualCash) }}</span></div>
                <div class="flex justify-between font-bold" [class]="(zr.cashVariance || 0) < 0 ? 'text-[#BA1A1A]' : (zr.cashVariance || 0) > 0 ? 'text-[#0057D9]' : 'text-[#0F7A43]'">
                  <span>{{ app.t('الفارق (عجز / زيادة)', 'Variance') }}</span>
                  <span class="font-data">{{ (zr.cashVariance || 0) > 0 ? '+' : '' }}{{ fmtMoney(zr.cashVariance || 0) }}</span>
                </div>
              }
              @if (zr.closeNotes) {
                <div class="text-[11px] text-[#737686] pt-1 border-t border-[#EDEDF8] dark:border-[#272C3B]">{{ app.t('ملاحظات:', 'Notes:') }} {{ zr.closeNotes }}</div>
              }
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="zReportShift.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          <button type="button" (click)="print()" [class]="btnPrimaryCls">
            <lucide-icon name="Printer" [size]="16" />
            <span>{{ app.t('طباعة التقرير', 'Print Z-Report') }}</span>
          </button>
        </div>
      </app-modal>
    </div>
  `,
})
export class ShiftsComponent {
  readonly Math = Math;
  readonly app = inject(AppStateService);
  private readonly printService = inject(PrintService);
  readonly presetAmounts = [500, 1000, 1500, 2000, 3000];
  readonly openingCash = signal('1500');
  readonly search = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly zReportShift = signal<ShiftSession | null>(null);
  readonly confirmClose = signal<ShiftSession | null>(null);
  readonly actualCashInput = signal('0');
  readonly closeNotes = signal('');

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

  readonly openShifts = computed(() => this.app.state().shifts.filter((s) => s.status === 'open'));
  readonly closedShifts = computed(() => this.app.state().shifts.filter((s) => s.status === 'closed'));
  readonly filteredClosed = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.closedShifts().filter(
      (s) => !q || s.userName.toLowerCase().includes(q) || s.openedAt.includes(q) || (s.closedAt || '').includes(q)
    );
  });
  readonly pagedClosed = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filteredClosed().slice(start, start + this.pageSize());
  });
  readonly closeVariance = computed(() => {
    const cc = this.confirmClose();
    if (!cc) return 0;
    const expected = cc.openingCash + cc.cashCollected;
    const actual = parseFloat(this.actualCashInput());
    return (Number.isFinite(actual) ? actual : expected) - expected;
  });
  readonly shiftLookupItems = computed<PickerItem[]>(() =>
    this.closedShifts().map((s) => ({
      id: s.id,
      label: s.userName,
      sublabel: `${s.openedAt} → ${s.closedAt || ''}`,
      badge: `${s.invoicesCount} ${this.app.t('فاتورة', 'inv')}`,
      meta: this.fmtMoney(s.totalSales),
    }))
  );
  readonly activeSalesTotal = computed(() => this.openShifts().reduce((s, x) => s + x.totalSales, 0));
  readonly activeInvoicesTotal = computed(() => this.openShifts().reduce((s, x) => s + x.invoicesCount, 0));
  readonly activeExpectedCash = computed(() => this.openShifts().reduce((s, x) => s + x.openingCash + x.cashCollected, 0));

  initials(name: string): string {
    return (
      name
        .split(' ')
        .filter((w) => !w.includes('.') && w.length > 0)
        .slice(0, 2)
        .map((w) => w[0])
        .join('') || 'AR'
    );
  }

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  handleOpenShift(): void {
    const cash = Math.max(0, parseFloat(this.openingCash()) || 0);
    this.app.openShift(cash);
    this.app.navigate('pos');
  }

  openCloseModal(shift: ShiftSession): void {
    this.confirmClose.set(shift);
    this.actualCashInput.set((shift.openingCash + shift.cashCollected).toFixed(2));
    this.closeNotes.set('');
  }

  executeCloseShift(printNow = false): void {
    const target = this.confirmClose();
    if (target) {
      const actualCash = parseFloat(this.actualCashInput());
      const closed = this.app.closeShift(target.id, {
        actualCash: Number.isFinite(actualCash) ? actualCash : target.openingCash + target.cashCollected,
        notes: this.closeNotes(),
      });
      if (closed) {
        this.zReportShift.set(closed);
        if (printNow) this.printService.printShiftZReport(closed);
      }
    }
    this.confirmClose.set(null);
  }

  printShift(shift: ShiftSession): void {
    this.printService.printShiftZReport(shift);
  }

  print(): void {
    const shift = this.zReportShift();
    if (shift) this.printService.printShiftZReport(shift);
  }
}
