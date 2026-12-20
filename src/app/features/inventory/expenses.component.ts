import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { formatMoney } from '../../shared/utils/format';
import { ExportButtonComponent } from '../../shared/components/export-button.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { btnPrimaryCls, btnSecondaryCls, cardCls, inputCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-expenses',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, ExportButtonComponent, ModalComponent, PageHeaderComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('إدارة المصروفات التشغيلية', 'Expenses Management')"
        [subtitle]="app.t('إجمالي المصروفات المسجلة: ' + fmtMoney(total()), 'Total recorded expenses: ' + fmtMoney(total()))"
      >
        <div actions class="flex items-center gap-2 flex-wrap">
          <app-export-button
            filename="expenses"
            [headers]="['رقم السند', 'التاريخ', 'التصنيف', 'البيان', 'المبلغ', 'بواسطة']"
            [rows]="exportRows()"
          />
          <button type="button" (click)="open.set(true)" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('تسجيل مصروف', 'Add Expense') }}</span>
          </button>
        </div>
      </app-page-header>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('رقم السند', 'Voucher #') }}</th>
                <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                <th [class]="tableThCls">{{ app.t('التصنيف', 'Category') }}</th>
                <th [class]="tableThCls">{{ app.t('البيان', 'Description') }}</th>
                <th [class]="tableThCls">{{ app.t('المبلغ', 'Amount') }}</th>
                <th [class]="tableThCls">{{ app.t('بواسطة', 'Created By') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (e of app.state().expenses; track e.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-data font-bold'">{{ e.number }}</td>
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ e.date }}</td>
                  <td [class]="tableTdCls">{{ e.category }}</td>
                  <td [class]="tableTdCls + ' font-semibold'">{{ e.description }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold text-[#BA1A1A] dark:text-[#FFB4AB]'">{{ fmtMoney(e.amount) }}</td>
                  <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ e.createdBy }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-modal [open]="open()" (closed)="open.set(false)" [title]="app.t('تسجيل مصروف جديد', 'Add Expense')" size="sm">
        <form id="exp-f" (ngSubmit)="save()" class="space-y-3">
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('التصنيف', 'Category') }}</label>
            <select name="cat" [(ngModel)]="category" [class]="inputCls">
              <option value="إيجار ومرافق">{{ app.t('إيجار ومرافق', 'Rent & Utilities') }}</option>
              <option value="رواتب وأجور">{{ app.t('رواتب وأجور', 'Salaries') }}</option>
              <option value="صيانة وتشغيل">{{ app.t('صيانة وتشغيل', 'Maintenance') }}</option>
              <option value="نقل وتوصيل">{{ app.t('نقل وتوصيل', 'Delivery') }}</option>
              <option value="نثريات">{{ app.t('نثريات', 'Miscellaneous') }}</option>
            </select>
          </div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('البيان', 'Description') }}</label><input required name="desc" [(ngModel)]="description" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('المبلغ', 'Amount') }}</label><input type="number" min="1" step="0.5" required name="amt" [(ngModel)]="amount" [class]="inputCls + ' font-data'" /></div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="exp-f" [class]="btnPrimaryCls">{{ app.t('حفظ المصروف', 'Save Expense') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class ExpensesComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  category = 'إيجار ومرافق';
  description = '';
  amount = '';

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly inputCls = inputCls;

  readonly total = computed(() => this.app.state().expenses.reduce((s, e) => s + e.amount, 0));
  readonly exportRows = computed(() => this.app.state().expenses.map((e) => [e.number, e.date, e.category, e.description, e.amount, e.createdBy]));

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  save(): void {
    const amt = parseFloat(this.amount);
    if (!amt || amt <= 0) return;
    this.app.createExpense(this.category, this.description, amt);
    this.description = '';
    this.amount = '';
    this.open.set(false);
  }
}
