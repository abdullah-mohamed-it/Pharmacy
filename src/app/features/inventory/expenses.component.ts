import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { ExpenseRecord } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { ExportButtonComponent } from '../../shared/components/export-button.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PrintButtonComponent } from '../../shared/components/print-button.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { PickerItem } from '../../shared/components/entity-picker.component';
import { formatMoney, nowTimeHHMM, todayISO, uid } from '../../shared/utils/format';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  fieldErrorCls,
  iconBtnDangerCls,
  iconBtnEditCls,
  iconBtnViewCls,
  inputCls,
  inputErrorCls,
  inputIconCls,
  reqStarCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-expenses',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, ExportButtonComponent, PrintButtonComponent, SearchLookupButtonComponent, PaginationComponent, KpiCardComponent, ModalComponent, PageHeaderComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('إدارة المصروفات التشغيلية', 'Expenses Management')"
        [subtitle]="app.t('تسجيل ومراجعة وتعديل المصروفات مع تحديث رصيد الخزينة تلقائياً', 'Record, edit, and track operating expenses synced with treasury')"
      >
        <div actions class="flex items-center gap-2 flex-wrap">
          <app-export-button
            filename="expenses"
            [headers]="[app.t('رقم السند', 'Voucher #'), app.t('التاريخ', 'Date'), app.t('التصنيف', 'Category'), app.t('البيان', 'Description'), app.t('المبلغ', 'Amount'), app.t('بواسطة', 'By')]"
            [rows]="exportRows()"
          />
          <app-print-button
            [title]="app.t('تقرير المصروفات التشغيلية', 'Operating Expenses Report')"
            [headers]="[app.t('رقم السند', 'Voucher #'), app.t('التاريخ', 'Date'), app.t('التصنيف', 'Category'), app.t('البيان', 'Description'), app.t('المبلغ', 'Amount'), app.t('بواسطة', 'By')]"
            [rows]="exportRows()"
          />
          <button type="button" (click)="openAdd()" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('تسجيل مصروف', 'Add Expense') }}</span>
          </button>
        </div>
      </app-page-header>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <app-kpi-card [label]="app.t('إجمالي المصروفات', 'Total Expenses')" [value]="fmtMoney(total())" icon="Wallet" tone="red" />
        <app-kpi-card [label]="app.t('عدد السندات', 'Expense Vouchers')" [value]="app.state().expenses.length" icon="Receipt" tone="blue" />
        <app-kpi-card [label]="app.t('متوسط قيمة المصروف', 'Avg Expense')" [value]="fmtMoney(avgExpense())" icon="TrendingUp" tone="amber" />
      </div>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-col sm:flex-row gap-3 justify-between">
          <div class="relative flex-1 max-w-lg">
            <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
              <lucide-icon name="Search" [size]="15" class="flex items-center" />
            </span>
            <input
              type="text"
              [ngModel]="search()"
              (ngModelChange)="search.set($event); page.set(1)"
              [placeholder]="app.t('ابحث بالبيان أو رقم السند...', 'Search description or voucher...')"
              [class]="inputIconCls + ' pe-11'"
            />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="expenseLookupItems()"
                [title]="app.t('دليل البحث في المصروفات', 'Browse Expenses')"
                (picked)="search.set($event.label); page.set(1)"
              />
            </div>
          </div>
          <select [ngModel]="catFilter()" (ngModelChange)="catFilter.set($event); page.set(1)" [class]="inputCls + ' sm:w-48'">
            <option value="all">{{ app.t('كل التصنيفات', 'All Categories') }}</option>
            @for (cat of categories; track cat) {
              <option [value]="cat">{{ cat }}</option>
            }
          </select>
          @if (filtered().length > 0) {
            <div class="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#BA1A1A]/10 text-[#BA1A1A] dark:text-[#FFB4AB] text-xs font-bold whitespace-nowrap">
              <span>{{ app.t('الإجمالي المعروض:', 'Shown:') }}</span>
              <span class="font-data">{{ fmtMoney(filteredTotal()) }}</span>
            </div>
          }
        </div>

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
                <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @if (filtered().length === 0) {
                <tr>
                  <td colspan="7" class="py-10 text-center text-sm text-[#737686]">
                    {{ app.t('لا توجد مصروفات مطابقة للبحث', 'No matching expenses found') }}
                  </td>
                </tr>
              } @else {
                @for (e of paged(); track e.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#60A5FA]'">{{ e.number }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ e.date }}</td>
                    <td [class]="tableTdCls + ' text-xs font-semibold'">{{ e.category }}</td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ e.description }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold text-[#BA1A1A] dark:text-[#FFB4AB]'">{{ fmtMoney(e.amount) }}</td>
                    <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ e.createdBy }}</td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-1.5">
                        <button type="button" (click)="previewTarget.set(e)" [class]="iconBtnViewCls" [title]="app.t('معاينة', 'Preview')" [attr.aria-label]="app.t('معاينة', 'Preview')">
                          <lucide-icon name="Eye" [size]="15" />
                        </button>
                        <button type="button" (click)="openEdit(e)" [class]="iconBtnEditCls" [title]="app.t('تعديل', 'Edit')" [attr.aria-label]="app.t('تعديل', 'Edit')">
                          <lucide-icon name="Edit3" [size]="15" />
                        </button>
                        <button type="button" (click)="confirmDelete.set(e)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')" [attr.aria-label]="app.t('حذف', 'Delete')">
                          <lucide-icon name="Trash2" [size]="15" />
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
        <app-pagination [totalItems]="filtered().length" [page]="page()" [pageSize]="pageSize()" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event)" />
      </div>

      <app-modal [open]="open()" (closed)="open.set(false)" [title]="editingId() ? app.t('تعديل المصروف', 'Edit Expense') : app.t('تسجيل مصروف جديد', 'Add Expense')" size="sm">
        <form id="exp-f" (ngSubmit)="save()" novalidate class="space-y-3">
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('التصنيف', 'Category') }}<span [class]="reqStarCls">*</span></label>
            <select name="cat" [ngModel]="category()" (ngModelChange)="category.set($event)" [class]="inputCls">
              @for (cat of categories; track cat) {
                <option [value]="cat">{{ cat }}</option>
              }
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('البيان', 'Description') }}<span [class]="reqStarCls">*</span></label>
            <input required name="desc" [ngModel]="description()" (ngModelChange)="description.set($event)" [class]="inputCls + (submitted() && !description().trim() ? ' ' + inputErrorCls : '')" />
            @if (submitted() && !description().trim()) { <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ app.t('بيان المصروف مطلوب', 'Description is required') }}</p> }
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('المبلغ', 'Amount') }}<span [class]="reqStarCls">*</span></label>
            <input type="number" min="1" step="0.5" required name="amt" [ngModel]="amount()" (ngModelChange)="amount.set($event)" [class]="inputCls + ' font-data' + (submitted() && (!amount() || +amount() <= 0) ? ' ' + inputErrorCls : '')" />
            @if (submitted() && (!amount() || +amount() <= 0)) { <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ app.t('أدخل مبلغاً أكبر من صفر', 'Enter an amount > 0') }}</p> }
          </div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="exp-f" [class]="btnPrimaryCls">
            <lucide-icon name="Save" [size]="15" />
            <span>{{ app.t('حفظ المصروف', 'Save Expense') }}</span>
          </button>
        </div>
      </app-modal>

      <app-modal [open]="!!confirmDelete()" (closed)="confirmDelete.set(null)" [title]="app.t('تأكيد حذف المصروف', 'Confirm Delete')" size="sm">
        @if (confirmDelete(); as target) {
          <p class="text-sm text-[#424654] dark:text-[#C3C6D7]">
            {{ app.t('هل أنت متأكد من حذف سند المصروف', 'Delete expense') }}
            <strong>{{ target.number }}</strong> ({{ fmtMoney(target.amount) }})؟
            {{ app.t('سيتم إعادة المبلغ تلقائياً إلى رصيد الخزينة.', 'The amount will be refunded to treasury.') }}
          </p>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmDelete.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="removeConfirmed()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete') }}</button>
        </div>
      </app-modal>

      <app-modal [open]="!!previewTarget()" (closed)="previewTarget.set(null)" [title]="app.t('معاينة سند المصروف', 'Expense Voucher Preview')" [subtitle]="previewTarget()?.number || ''" size="sm">
        @if (previewTarget(); as e) {
          <div class="space-y-3 text-sm">
            <div class="p-3.5 rounded-xl bg-[#BA1A1A]/5 border border-[#BA1A1A]/20 flex items-center justify-between gap-2">
              <div>
                <div class="text-xs text-[#737686]">{{ app.t('قيمة المصروف', 'Amount') }}</div>
                <div class="font-data text-xl font-extrabold text-[#BA1A1A] dark:text-[#FFB4AB] mt-0.5">{{ fmtMoney(e.amount) }}</div>
              </div>
              <span class="px-2.5 py-1 rounded-lg bg-white dark:bg-[#1D2230] border border-[#DFE2F3] dark:border-[#323747] text-xs font-bold">{{ e.category }}</span>
            </div>
            <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
              <div class="text-[11px] text-[#737686]">{{ app.t('البيان', 'Description') }}</div>
              <div class="font-semibold mt-0.5">{{ e.description }}</div>
            </div>
            <div class="grid grid-cols-2 gap-3 text-xs">
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[#737686]">{{ app.t('التاريخ', 'Date') }}</div>
                <div class="font-data font-bold mt-0.5">{{ e.date }}</div>
              </div>
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[#737686]">{{ app.t('بواسطة', 'By') }}</div>
                <div class="font-semibold mt-0.5">{{ e.createdBy }}</div>
              </div>
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="previewTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          @if (previewTarget(); as e) {
            <button type="button" (click)="previewTarget.set(null); openEdit(e)" [class]="btnPrimaryCls">
              <lucide-icon name="Edit3" [size]="14" />
              <span>{{ app.t('تعديل', 'Edit') }}</span>
            </button>
          }
        </div>
      </app-modal>
    </div>
  `,
})
export class ExpensesComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  readonly search = signal('');
  readonly catFilter = signal('all');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly editingId = signal<string | null>(null);
  readonly confirmDelete = signal<ExpenseRecord | null>(null);
  readonly previewTarget = signal<ExpenseRecord | null>(null);

  readonly categories = ['إيجار ومرافق', 'رواتب وأجور', 'صيانة وتشغيل', 'نقل وتوصيل', 'نثريات'];
  readonly category = signal('إيجار ومرافق');
  readonly description = signal('');
  readonly amount = signal('');
  readonly submitted = signal(false);

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly btnDangerCls = btnDangerCls;
  readonly iconBtnViewCls = iconBtnViewCls;
  readonly iconBtnEditCls = iconBtnEditCls;
  readonly iconBtnDangerCls = iconBtnDangerCls;
  readonly inputCls = inputCls;
  readonly inputErrorCls = inputErrorCls;
  readonly inputIconCls = inputIconCls;
  readonly reqStarCls = reqStarCls;
  readonly fieldErrorCls = fieldErrorCls;

  readonly expenseLookupItems = computed<PickerItem[]>(() =>
    this.app.state().expenses.map((e) => ({
      id: e.id,
      label: e.number,
      sublabel: e.description,
      badge: e.category,
      meta: this.fmtMoney(e.amount),
    }))
  );

  readonly total = computed(() => this.app.state().expenses.reduce((s, e) => s + e.amount, 0));
  readonly avgExpense = computed(() => {
    const len = this.app.state().expenses.length;
    return len > 0 ? this.total() / len : 0;
  });
  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const c = this.catFilter();
    return this.app.state().expenses.filter((e) => {
      const okC = c === 'all' || e.category === c;
      const okQ = !q || e.number.toLowerCase().includes(q) || e.description.toLowerCase().includes(q);
      return okC && okQ;
    });
  });
  readonly paged = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });
  readonly filteredTotal = computed(() => this.filtered().reduce((s, e) => s + e.amount, 0));
  readonly exportRows = computed(() => this.filtered().map((e) => [e.number, e.date, e.category, e.description, e.amount, e.createdBy]));

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  openAdd(): void {
    this.editingId.set(null);
    this.category.set('إيجار ومرافق');
    this.description.set('');
    this.amount.set('');
    this.submitted.set(false);
    this.open.set(true);
  }

  openEdit(e: ExpenseRecord): void {
    this.editingId.set(e.id);
    this.category.set(e.category);
    this.description.set(e.description);
    this.amount.set(String(e.amount));
    this.submitted.set(false);
    this.open.set(true);
  }

  save(): void {
    this.submitted.set(true);
    const amt = parseFloat(this.amount());
    if (!amt || amt <= 0 || !this.description().trim()) return;
    const id = this.editingId();
    if (!id) {
      this.app.createExpense(this.category(), this.description().trim(), amt);
      this.open.set(false);
      return;
    }

    const old = this.app.state().expenses.find((e) => e.id === id);
    if (!old) return;
    const diff = amt - old.amount;
    this.app.updateState(
      (prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) =>
          e.id === id ? { ...e, category: this.category(), description: this.description().trim(), amount: amt } : e
        ),
        treasuryBalance: prev.treasuryBalance - diff,
      }),
      { action: 'تعديل مصروف', module: 'المصروفات', details: `${old.number} — ${this.description().trim()}`, severity: 'info' }
    );
    this.app.notify(this.app.t('تم تحديث المصروف وتسوية الرصيد', 'Expense updated and balance adjusted'));
    this.open.set(false);
  }

  removeConfirmed(): void {
    const target = this.confirmDelete();
    if (!target) return;
    const user = this.app.currentUser();
    this.app.updateState(
      (prev) => {
        const newBalance = prev.treasuryBalance + target.amount;
        return {
          ...prev,
          expenses: prev.expenses.filter((e) => e.id !== target.id),
          treasuryBalance: newBalance,
          treasury: [
            {
              id: uid('tr'),
              number: `TR-${4413 + prev.treasury.length}`,
              date: todayISO(),
              time: nowTimeHHMM(),
              type: 'in',
              description: `إلغاء مصروف ${target.number}: ${target.description}`,
              amount: target.amount,
              balanceAfter: newBalance,
              source: 'استرداد مصروف',
              createdBy: user?.name || 'النظام',
            },
            ...prev.treasury,
          ],
        };
      },
      { action: 'حذف مصروف', module: 'المصروفات', details: `${target.number} — ${target.description}`, severity: 'warning' }
    );
    this.confirmDelete.set(null);
    this.app.notify(this.app.t('تم حذف المصروف وإعادة المبلغ للخزينة', 'Expense deleted and refunded'), 'info');
  }
}
