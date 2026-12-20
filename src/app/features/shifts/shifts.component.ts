import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { ShiftSession } from '../../core/models/pharmacy.models';
import { formatMoney } from '../../shared/utils/format';
import { BrandLogoComponent } from '../../shared/components/brand-logo.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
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

@Component({
  selector: 'app-shifts',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, BrandLogoComponent, KpiCardComponent, ModalComponent, PageHeaderComponent, StatusLabelComponent],
  template: `
    <div class="space-y-6">
      <app-page-header
        [title]="app.t('إدارة الورديات وفتح الصندوق', 'Shifts & Register Management')"
        [subtitle]="app.t('يجب وجود وردية مفتوحة لبدء إصدار الفواتير من شاشة البيع (POS)', 'An active shift must be open to start processing sales in POS')"
      >
        <div actions>
          @if (openShifts().length > 0) {
            <button type="button" (click)="app.navigate('pos')" [class]="btnPrimaryCls">
              <lucide-icon name="ShoppingCart" [size]="16" />
              <span>{{ app.t('الدخول لشاشة البيع', 'Open POS') }}</span>
            </button>
          }
        </div>
      </app-page-header>

      @if (openShifts().length === 0) {
        <div class="rounded-2xl border border-[#A14A05]/35 bg-[#FEF3C7] dark:bg-[#A14A05]/20 p-5 flex items-start gap-3.5">
          <lucide-icon name="AlertCircle" [size]="20" class="text-[#A14A05] dark:text-[#FCD34D] shrink-0 mt-0.5" />
          <div class="space-y-0.5">
            <h2 class="text-sm font-bold text-[#78350F] dark:text-[#FDE68A]">
              {{ app.t('لا توجد وردية مفتوحة حالياً', 'No Active Shift Open') }}
            </h2>
            <p class="text-xs text-[#78350F]/90 dark:text-[#FCD34D]/90">
              {{ app.t('تم إيقاف الدخول المؤقت إلى شاشة البيع. افتح وردية جديدة وأدخل العهدة الافتتاحية للدرج للبدء فوراً.', 'Access to POS is paused until a shift is opened. Enter your opening cash balance below to begin.') }}
            </p>
          </div>
        </div>
      }

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <!-- Open New Shift Form -->
        <div [class]="cardCls + ' p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between'">
          <form (ngSubmit)="handleOpenShift()" class="space-y-4">
            <div class="flex items-center gap-3 pb-3 border-b border-[#DFE2F3] dark:border-[#272C3B]">
              <div class="w-10 h-10 rounded-xl bg-[#0057D9]/10 text-[#0057D9] dark:bg-[#0057D9]/25 dark:text-[#84CFFF] flex items-center justify-center shrink-0">
                <lucide-icon name="LockOpen" [size]="20" />
              </div>
              <div>
                <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('فتح وردية جديدة', 'Open New Shift') }}</h2>
                <p class="text-xs text-[#737686]">
                  {{ app.t('المستخدم الحالي:', 'Current user:') }} <strong>{{ app.currentUser()?.name }}</strong>
                </p>
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1.5">
                {{ app.t('العهدة النقدية الافتتاحية بالدرج (' + app.countryProfile().currencyAr + ')', 'Opening Drawer Cash (' + app.countryProfile().currencyEn + ')') }}
              </label>
              <input
                type="number"
                min="0"
                step="50"
                required
                name="openingCash"
                [ngModel]="openingCash()"
                (ngModelChange)="openingCash.set($event)"
                [class]="inputCls + ' font-data text-lg font-bold py-2.5'"
              />
              <div class="flex flex-wrap gap-1.5 mt-2">
                @for (amt of presetAmounts; track amt) {
                  <button
                    type="button"
                    (click)="openingCash.set(amt.toString())"
                    class="px-2.5 py-1 text-[11px] font-data font-semibold rounded-lg border transition-colors cursor-pointer"
                    [class]="openingCash() === amt.toString() ? 'bg-[#0057D9] text-white border-[#0057D9]' : 'border-[#DFE2F3] dark:border-[#323747] text-[#424654] dark:text-[#C3C6D7] hover:border-[#0057D9]'"
                  >
                    {{ amt.toLocaleString('en-US') }}
                  </button>
                }
              </div>
            </div>

            <button type="submit" [class]="btnPrimaryCls + ' w-full py-2.5 text-sm'">
              <lucide-icon name="LockOpen" [size]="16" />
              <span>{{ app.t('فتح الوردية والانتقال لشاشة البيع', 'Open Shift & Launch POS') }}</span>
            </button>
          </form>
        </div>

        <!-- Active Shifts KPIs + List -->
        <div class="lg:col-span-7 flex flex-col gap-4">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <app-kpi-card
              [label]="app.t('الورديات المفتوحة الآن', 'Open Shifts')"
              [value]="openShifts().length.toString()"
              icon="Clock"
              [tone]="openShifts().length > 0 ? 'green' : 'amber'"
            />
            <app-kpi-card
              [label]="app.t('إجمالي مبيعات الجلسات المفتوحة', 'Active Shifts Sales')"
              [value]="fmtMoney(activeSalesTotal())"
              icon="Banknote"
              tone="blue"
            />
            <app-kpi-card
              [label]="app.t('إجمالي فواتير الجلسات', 'Active Invoices')"
              [value]="activeInvoicesTotal().toString()"
              icon="ReceiptText"
              tone="cyan"
            />
          </div>

          <div [class]="cardCls + ' overflow-hidden flex-1'">
            <div class="px-5 py-3.5 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between">
              <h2 class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('الجلسات المفتوحة حالياً', 'Currently Active Sessions') }}</h2>
              <span class="text-xs font-data text-[#737686]">{{ openShifts().length }}</span>
            </div>
            @if (openShifts().length === 0) {
              <div class="py-10 px-6 text-center text-xs text-[#737686]">
                {{ app.t('لا توجد جلسات نشطة حالياً — افتح وردية جديدة من النموذج المجاور', 'No active shifts — open a new shift to start selling') }}
              </div>
            } @else {
              <div class="divide-y divide-[#EDEDF8] dark:divide-[#272C3B]">
                @for (s of openShifts(); track s.id) {
                  <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div class="min-w-0 space-y-0.5">
                      <div class="flex items-center gap-2">
                        <span class="font-bold text-sm text-[#191B23] dark:text-[#E1E2ED]">{{ s.userName }}</span>
                        <app-status-label tone="success" [label]="app.t('مفتوحة', 'Open')" />
                      </div>
                      <div class="text-xs font-data text-[#737686]">
                        {{ app.t('فتح:', 'Opened:') }} {{ s.openedAt }} · {{ app.t('عهدة:', 'Opening:') }} {{ fmtMoney(s.openingCash) }} ·
                        {{ app.t('مبيعات:', 'Sales:') }} <strong class="text-[#0F7A43] dark:text-[#6EE7B7]">{{ fmtMoney(s.totalSales) }}</strong> ({{ s.invoicesCount }})
                      </div>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      <button type="button" (click)="zReportShift.set(s)" [class]="btnSecondaryCls + ' px-3 py-1.5 text-xs'">
                        <lucide-icon name="Wallet" [size]="14" />
                        <span>{{ app.t('تقرير Z', 'Z-Report') }}</span>
                      </button>
                      <button type="button" (click)="confirmClose.set(s)" [class]="btnDangerCls + ' px-3 py-1.5 text-xs'">
                        <lucide-icon name="Lock" [size]="14" />
                        <span>{{ app.t('إغلاق الوردية', 'Close Shift') }}</span>
                      </button>
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        </div>
      </div>

      <!-- Closed Shifts History -->
      <div [class]="cardCls + ' overflow-hidden'">
        <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B]">
          <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('سجل الورديات السابقة', 'Closed Shifts History') }}</h2>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('المستخدم', 'User') }}</th>
                <th [class]="tableThCls">{{ app.t('وقت الفتح', 'Opened') }}</th>
                <th [class]="tableThCls">{{ app.t('وقت الإغلاق', 'Closed') }}</th>
                <th [class]="tableThCls">{{ app.t('العهدة الافتتاحية', 'Opening Cash') }}</th>
                <th [class]="tableThCls">{{ app.t('عدد الفواتير', 'Invoices') }}</th>
                <th [class]="tableThCls">{{ app.t('إجمالي المبيعات', 'Total Sales') }}</th>
                <th [class]="tableThCls">{{ app.t('التفاصيل', 'Report') }}</th>
              </tr>
            </thead>
            <tbody>
              @if (closedShifts().length === 0) {
                <tr>
                  <td colspan="7" class="py-8 text-center text-xs text-[#737686]">{{ app.t('لا توجد ورديات مغلقة مسجلة بعد', 'No closed shifts yet') }}</td>
                </tr>
              } @else {
                @for (s of closedShifts(); track s.id) {
                  <tr>
                    <td [class]="tableTdCls + ' font-semibold'">{{ s.userName }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ s.openedAt }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ s.closedAt || '—' }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(s.openingCash) }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ s.invoicesCount }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">{{ fmtMoney(s.totalSales) }}</td>
                    <td [class]="tableTdCls">
                      <button type="button" (click)="zReportShift.set(s)" [class]="btnSecondaryCls + ' px-3 py-1 text-xs'">{{ app.t('تقرير Z', 'Z-Report') }}</button>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Confirm Close Shift Modal -->
      <app-modal
        [open]="!!confirmClose()"
        (closed)="confirmClose.set(null)"
        [title]="app.t('تأكيد إغلاق الوردية', 'Confirm Close Shift')"
        [subtitle]="confirmClose()?.userName || ''"
        size="sm"
      >
        @if (confirmClose(); as cc) {
          <div class="space-y-2.5 text-sm">
            <div class="flex justify-between py-1.5 border-b border-[#EDEDF8] dark:border-[#272C3B]">
              <span class="text-[#737686]">{{ app.t('العهدة الافتتاحية', 'Opening Cash') }}</span>
              <span class="font-data font-bold">{{ fmtMoney(cc.openingCash) }}</span>
            </div>
            <div class="flex justify-between py-1.5 border-b border-[#EDEDF8] dark:border-[#272C3B]">
              <span class="text-[#737686]">{{ app.t('المبيعات النقدية المحصلة', 'Cash Collected') }}</span>
              <span class="font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]">{{ fmtMoney(cc.cashCollected) }}</span>
            </div>
            <div class="flex justify-between py-1.5 text-base font-bold">
              <span>{{ app.t('النقدي المتوقع بالدرج', 'Expected Cash in Drawer') }}</span>
              <span class="font-data text-[#0057D9] dark:text-[#84CFFF]">{{ fmtMoney(cc.openingCash + cc.cashCollected) }}</span>
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmClose.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="executeCloseShift()" [class]="btnDangerCls">{{ app.t('تأكيد الإغلاق وعرض تقرير Z', 'Close & Show Z-Report') }}</button>
        </div>
      </app-modal>

      <!-- Printable Z-Report Modal -->
      <app-modal
        [open]="!!zReportShift()"
        (closed)="zReportShift.set(null)"
        [title]="app.t('ملخص إقفال الوردية (Z-Report)', 'Shift Z-Report Summary')"
        [subtitle]="zReportShift()?.userName || ''"
        size="sm"
      >
        @if (zReportShift(); as zr) {
          <div class="space-y-3 text-xs">
            <div class="text-center pb-3 border-b border-dashed border-[#C3C6D7] dark:border-[#323747]">
              <div class="flex justify-center mb-2"><app-brand-logo size="sm" /></div>
              <div class="text-sm font-bold">{{ app.state().storeSettings.storeNameAr }}</div>
              <div class="text-[#737686]">{{ app.t('تقرير جرد وإقفال وردية', 'Shift Closing Report') }}</div>
            </div>
            <div class="space-y-2">
              <div class="flex justify-between"><span>{{ app.t('الموظف', 'User') }}</span><strong>{{ zr.userName }}</strong></div>
              <div class="flex justify-between"><span>{{ app.t('وقت الفتح', 'Opened') }}</span><span class="font-data">{{ zr.openedAt }}</span></div>
              <div class="flex justify-between"><span>{{ app.t('وقت الإغلاق', 'Closed') }}</span><span class="font-data">{{ zr.closedAt || app.t('مفتوحة الآن', 'Still Open') }}</span></div>
              <div class="flex justify-between pt-2 border-t border-[#EDEDF8] dark:border-[#272C3B]"><span>{{ app.t('عدد الفواتير', 'Invoices') }}</span><span class="font-data font-bold">{{ zr.invoicesCount }}</span></div>
              <div class="flex justify-between"><span>{{ app.t('إجمالي المبيعات', 'Total Sales') }}</span><span class="font-data font-bold">{{ fmtMoney(zr.totalSales) }}</span></div>
              <div class="flex justify-between"><span>{{ app.t('العهدة الافتتاحية', 'Opening Cash') }}</span><span class="font-data">{{ fmtMoney(zr.openingCash) }}</span></div>
              <div class="flex justify-between"><span>{{ app.t('النقدي المحصل', 'Cash Collected') }}</span><span class="font-data">{{ fmtMoney(zr.cashCollected) }}</span></div>
              <div class="flex justify-between pt-2 border-t border-dashed border-[#C3C6D7] dark:border-[#323747] text-sm font-bold">
                <span>{{ app.t('إجمالي الدرج المتوقع', 'Expected Drawer') }}</span>
                <span class="font-data text-[#0057D9] dark:text-[#84CFFF]">{{ fmtMoney(zr.openingCash + zr.cashCollected) }}</span>
              </div>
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
  readonly app = inject(AppStateService);
  readonly presetAmounts = [500, 1000, 1500, 2000, 3000];
  readonly openingCash = signal('1500');
  readonly zReportShift = signal<ShiftSession | null>(null);
  readonly confirmClose = signal<ShiftSession | null>(null);

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly btnDangerCls = btnDangerCls;
  readonly inputCls = inputCls;

  readonly openShifts = computed(() => this.app.state().shifts.filter((s) => s.status === 'open'));
  readonly closedShifts = computed(() => this.app.state().shifts.filter((s) => s.status === 'closed'));
  readonly activeSalesTotal = computed(() => this.openShifts().reduce((s, x) => s + x.totalSales, 0));
  readonly activeInvoicesTotal = computed(() => this.openShifts().reduce((s, x) => s + x.invoicesCount, 0));

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  handleOpenShift(): void {
    const cash = Math.max(0, parseFloat(this.openingCash()) || 0);
    this.app.openShift(cash);
    this.app.navigate('pos');
  }

  executeCloseShift(): void {
    const target = this.confirmClose();
    if (target) {
      const closedAt = this.app.closeShift(target.id);
      this.zReportShift.set({ ...target, status: 'closed', closedAt: closedAt || undefined });
    }
    this.confirmClose.set(null);
  }

  print(): void {
    window.print();
  }
}
