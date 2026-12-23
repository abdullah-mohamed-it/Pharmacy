import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { formatMoney } from '../../shared/utils/format';
import { ExportButtonComponent } from '../../shared/components/export-button.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { btnPrimaryCls, btnSecondaryCls, cardCls, inputCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-treasury',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, ExportButtonComponent, KpiCardComponent, ModalComponent, PageHeaderComponent, StatusLabelComponent, PaginationComponent],
  template: `
    <div class="space-y-5">
      <app-page-header [title]="app.t('يومية الخزينة والحركة النقدية', 'Treasury Journal')">
        <div actions class="flex items-center gap-2 flex-wrap">
          <app-export-button
            filename="treasury-log"
            [headers]="['رقم الحركة', 'التاريخ', 'النوع', 'البيان', 'المبلغ', 'الرصيد بعد']"
            [rows]="exportRows()"
          />
          <button type="button" (click)="open.set(true)" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إيداع / صرف يدوي', 'New Entry') }}</span>
          </button>
        </div>
      </app-page-header>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <app-kpi-card [label]="app.t('الرصيد الحالي بالخزينة', 'Current Balance')" [value]="fmtMoney(app.state().treasuryBalance)" icon="Wallet" tone="blue" />
        <app-kpi-card [label]="app.t('إجمالي الوارد المسجل', 'Total Cash In')" [value]="fmtMoney(totalIn())" icon="ArrowDownLeft" tone="green" />
        <app-kpi-card [label]="app.t('إجمالي الصادر المسجل', 'Total Cash Out')" [value]="fmtMoney(totalOut())" icon="ArrowUpRight" tone="red" />
      </div>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="px-4 py-3 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center gap-2">
          <button type="button" (click)="filterType.set('all'); page.set(1)" class="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer" [class]="filterType() === 'all' ? 'bg-[#0057D9] text-white' : 'bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7]'">{{ app.t('الكل', 'All') }}</button>
          <button type="button" (click)="filterType.set('in'); page.set(1)" class="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer" [class]="filterType() === 'in' ? 'bg-[#0057D9] text-white' : 'bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7]'">{{ app.t('وارد فقط', 'In Only') }}</button>
          <button type="button" (click)="filterType.set('out'); page.set(1)" class="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer" [class]="filterType() === 'out' ? 'bg-[#0057D9] text-white' : 'bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7]'">{{ app.t('صادر فقط', 'Out Only') }}</button>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('رقم الحركة', 'Entry #') }}</th>
                <th [class]="tableThCls">{{ app.t('الوقت', 'Date / Time') }}</th>
                <th [class]="tableThCls">{{ app.t('النوع', 'Type') }}</th>
                <th [class]="tableThCls">{{ app.t('البيان', 'Description') }}</th>
                <th [class]="tableThCls">{{ app.t('المبلغ', 'Amount') }}</th>
                <th [class]="tableThCls">{{ app.t('الرصيد بعد', 'Balance After') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (tr of paged(); track tr.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-data font-bold'">{{ tr.number }}</td>
                  <td [class]="tableTdCls + ' font-data text-xs text-[#737686]'">{{ tr.date }} · {{ tr.time }}</td>
                  <td [class]="tableTdCls"><app-status-label [tone]="tr.type === 'in' ? 'success' : 'danger'" [label]="tr.type === 'in' ? app.t('وارد', 'In') : app.t('صادر', 'Out')" /></td>
                  <td [class]="tableTdCls">{{ tr.description }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold'" [class.text-[#0F7A43]]="tr.type === 'in'" [class.dark:text-[#6EE7B7]]="tr.type === 'in'" [class.text-[#BA1A1A]]="tr.type === 'out'" [class.dark:text-[#FFB4AB]]="tr.type === 'out'">
                    {{ tr.type === 'in' ? '+' : '-' }}{{ fmtMoney(tr.amount) }}
                  </td>
                  <td [class]="tableTdCls + ' font-data font-semibold'">{{ fmtMoney(tr.balanceAfter) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [totalItems]="rows().length" [page]="page()" [pageSize]="pageSize()" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event)" />
      </div>

      <app-modal [open]="open()" (closed)="open.set(false)" [title]="app.t('حركة خزينة يدوية', 'Manual Treasury Entry')" size="sm">
        <form id="tr-f" (ngSubmit)="save()" class="space-y-3">
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('نوع الحركة', 'Type') }}</label>
            <select name="type" [(ngModel)]="type" [class]="inputCls">
              <option value="in">{{ app.t('إيداع (وارد للخزينة)', 'Cash In (Deposit)') }}</option>
              <option value="out">{{ app.t('صرف (سحب من الخزينة)', 'Cash Out (Withdrawal)') }}</option>
            </select>
          </div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('المبلغ', 'Amount') }}</label><input type="number" min="1" step="0.5" required name="amt" [(ngModel)]="amount" [class]="inputCls + ' font-data'" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('البيان', 'Description') }}</label><input required name="desc" [(ngModel)]="description" [class]="inputCls" /></div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="tr-f" [class]="btnPrimaryCls">{{ app.t('حفظ الحركة', 'Save Entry') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class TreasuryComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  readonly filterType = signal<'all' | 'in' | 'out'>('all');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  type: 'in' | 'out' = 'in';
  amount = '';
  description = '';

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly inputCls = inputCls;

  readonly totalIn = computed(() => this.app.state().treasury.filter((e) => e.type === 'in').reduce((s, e) => s + e.amount, 0));
  readonly totalOut = computed(() => this.app.state().treasury.filter((e) => e.type === 'out').reduce((s, e) => s + e.amount, 0));
  readonly rows = computed(() => {
    const f = this.filterType();
    return this.app.state().treasury.filter((e) => f === 'all' || e.type === f);
  });
  readonly paged = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.rows().slice(start, start + this.pageSize());
  });
  readonly exportRows = computed(() => this.rows().map((r) => [r.number, r.date, r.type, r.description, r.amount, r.balanceAfter]));

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  save(): void {
    const amt = parseFloat(this.amount);
    if (!amt || amt <= 0) return;
    this.app.createTreasuryEntry(this.type, this.description, amt, this.type === 'in' ? this.app.t('إيداع يدوي', 'Manual Deposit') : this.app.t('سحب يدوي', 'Manual Withdrawal'));
    this.amount = '';
    this.description = '';
    this.open.set(false);
  }
}
