import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { Customer } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import { PickerItem } from '../../shared/components/entity-picker.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { formatMoney, uid } from '../../shared/utils/format';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  fieldErrorCls,
  iconBtnDangerCls,
  iconBtnEditCls,
  iconBtnSuccessCls,
  iconBtnViewCls,
  inputCls,
  inputErrorCls,
  inputIconCls,
  reqStarCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-customers',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, KpiCardComponent, ModalComponent, PageHeaderComponent, PaginationComponent, SearchLookupButtonComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('إدارة العملاء وحسابات الآجل', 'Customers & Credit Accounts')"
        [subtitle]="app.t('متابعة بيانات العملاء والتأمين الطبي وتحصيل المديونيات المستحقة', 'Manage customer profiles, insurance info, and credit collections')"
      >
        <div actions>
          <button type="button" (click)="openAdd()" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة عميل جديد', 'Add Customer') }}</span>
          </button>
        </div>
      </app-page-header>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <app-kpi-card [label]="app.t('إجمالي العملاء', 'Total Customers')" [value]="app.state().customers.length" icon="Users" tone="blue" />
        <app-kpi-card [label]="app.t('عملاء بحساب آجل', 'Credit Accounts')" [value]="creditCount()" icon="CreditCard" tone="amber" />
        <app-kpi-card [label]="app.t('إجمالي مشتريات العملاء', 'Lifetime Purchases')" [value]="fmtMoney(totalSpent())" icon="ShoppingCart" tone="green" />
        <app-kpi-card [label]="app.t('إجمالي المديونيات المستحقة', 'Outstanding Credit')" [value]="fmtMoney(totalDue())" icon="Wallet" [tone]="totalDue() > 0 ? 'red' : 'green'" />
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
              [placeholder]="app.t('بحث باسم العميل أو الهاتف أو البريد...', 'Search name, phone, or email...')"
              [class]="inputIconCls + ' pe-11'"
            />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="customerLookupItems()"
                [title]="app.t('دليل البحث في العملاء', 'Browse Customers')"
                (picked)="search.set($event.label); page.set(1)"
              />
            </div>
          </div>
          <select [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); page.set(1)" [class]="inputCls + ' sm:w-44'">
            <option value="all">{{ app.t('كل العملاء', 'All Customers') }}</option>
            <option value="credit">{{ app.t('عليهم مديونية', 'With Balance Due') }}</option>
            <option value="settled">{{ app.t('خالص الحساب', 'Settled') }}</option>
          </select>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('اسم العميل', 'Name') }}</th>
                <th [class]="tableThCls">{{ app.t('الهاتف', 'Phone') }}</th>
                <th [class]="tableThCls">{{ app.t('البريد الإلكتروني', 'Email') }}</th>
                <th [class]="tableThCls">{{ app.t('التأمين الطبي', 'Insurance') }}</th>
                <th [class]="tableThCls">{{ app.t('المشتريات', 'Total Spent') }}</th>
                <th [class]="tableThCls">{{ app.t('المستحق', 'Balance Due') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @if (filtered().length === 0) {
                <tr>
                  <td colspan="8" class="py-10 text-center text-sm text-[#737686]">
                    {{ app.t('لا يوجد عملاء مطابقون للبحث', 'No matching customers found') }}
                  </td>
                </tr>
              } @else {
                @for (c of pagedCustomers(); track c.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls + ' font-semibold'">{{ c.name }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs'">{{ c.phone }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs text-[#737686]'">{{ c.email || '—' }}</td>
                    <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ c.insuranceProvider || '—' }}</td>
                    <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(c.totalPurchases) }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold ' + (c.balanceDue > 0 ? 'text-[#A14A05] dark:text-[#FCD34D]' : 'text-[#0F7A43] dark:text-[#6EE7B7]')">
                      {{ fmtMoney(c.balanceDue) }}
                    </td>
                    <td [class]="tableTdCls">
                      <app-status-label [tone]="c.balanceDue > 0 ? 'warning' : 'success'" [label]="c.balanceDue > 0 ? app.t('آجل نشط', 'Credit Active') : app.t('خالص', 'Settled')" />
                    </td>
                    <td [class]="tableTdCls">
                      <div class="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <button type="button" (click)="previewTarget.set(c)" [class]="iconBtnViewCls" [title]="app.t('معاينة', 'Preview')" [attr.aria-label]="app.t('معاينة', 'Preview')">
                          <lucide-icon name="Eye" [size]="15" />
                        </button>
                        <button
                          type="button"
                          [disabled]="c.balanceDue <= 0"
                          (click)="c.balanceDue > 0 && openPay(c.id, c.name, c.balanceDue)"
                          [class]="c.balanceDue > 0 ? iconBtnSuccessCls : 'w-8 h-8 rounded-lg inline-flex items-center justify-center border border-[#E2E8F0] dark:border-[#272C3B] text-[#CBD5E1] dark:text-[#475569] opacity-55 cursor-not-allowed'"
                          [title]="c.balanceDue > 0 ? app.t('تحصيل مديونية', 'Collect Payment') : app.t('خالص الحساب — لا توجد مديونية', 'Settled — No balance due')"
                          [attr.aria-label]="app.t('تحصيل مديونية', 'Collect Payment')"
                        >
                          <lucide-icon name="CreditCard" [size]="15" />
                        </button>
                        <button type="button" (click)="openEdit(c)" [class]="iconBtnEditCls" [title]="app.t('تعديل', 'Edit')" [attr.aria-label]="app.t('تعديل', 'Edit')">
                          <lucide-icon name="Edit3" [size]="15" />
                        </button>
                        <button type="button" (click)="confirmDelete.set(c)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')" [attr.aria-label]="app.t('حذف', 'Delete')">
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
        <app-pagination
          [totalItems]="filtered().length"
          [page]="page()"
          [pageSize]="pageSize()"
          (pageChange)="page.set($event)"
          (pageSizeChange)="pageSize.set($event); page.set(1)"
        />
      </div>

      <!-- Add / Edit Modal -->
      <app-modal [open]="formOpen()" (closed)="formOpen.set(false)" [title]="editingId() ? app.t('تعديل بيانات العميل', 'Edit Customer') : app.t('إضافة عميل جديد', 'Add Customer')" size="sm">
        <form id="cust-form" (ngSubmit)="saveCustomer()" novalidate class="space-y-3">
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('الاسم الكامل', 'Full Name') }}<span [class]="reqStarCls">*</span></label>
            <input required name="name" [ngModel]="name()" (ngModelChange)="name.set($event)" [class]="inputCls + (submitted() && !name().trim() ? ' ' + inputErrorCls : '')" />
            @if (submitted() && !name().trim()) { <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ app.t('اسم العميل مطلوب', 'Name is required') }}</p> }
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('رقم الهاتف', 'Phone') }}<span [class]="reqStarCls">*</span></label>
            <input required name="phone" [ngModel]="phone()" (ngModelChange)="phone.set($event)" [placeholder]="app.countryProfile().phonePlaceholder" [class]="inputCls + ' font-data' + (submitted() && !phone().trim() ? ' ' + inputErrorCls : '')" />
            @if (submitted() && !phone().trim()) { <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ app.t('رقم الهاتف مطلوب', 'Phone is required') }}</p> }
          </div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('البريد الإلكتروني (لإرسال الفواتير)', 'Email (optional)') }}</label><input type="email" name="email" [ngModel]="email()" (ngModelChange)="email.set($event)" placeholder="name@example.com" dir="ltr" [class]="inputCls + ' font-data'" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('شركة التأمين (اختياري)', 'Insurance (Optional)') }}</label><input name="ins" [ngModel]="insurance()" (ngModelChange)="insurance.set($event)" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('ملاحظات', 'Notes') }}</label><input name="notes" [ngModel]="notes()" (ngModelChange)="notes.set($event)" [class]="inputCls" /></div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="formOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="cust-form" [class]="btnPrimaryCls">
            <lucide-icon name="Save" [size]="15" />
            <span>{{ app.t('حفظ البيانات', 'Save') }}</span>
          </button>
        </div>
      </app-modal>

      <!-- Collect Payment Modal -->
      <app-modal [open]="!!payTarget()" (closed)="payTarget.set(null)" [title]="app.t('تحصيل مديونية عميل', 'Collect Payment')" [subtitle]="payTarget()?.name || ''" size="sm">
        <label class="block text-xs font-semibold mb-1">{{ app.t('المبلغ المحصل (' + app.countryProfile().currencyAr + ')', 'Amount (' + app.countryProfile().currencyEn + ')') }}</label>
        <input type="number" min="1" [max]="payTarget()?.due || 999999" step="1" [ngModel]="payAmt()" (ngModelChange)="payAmt.set($event)" [class]="inputCls + ' font-data'" />
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="payTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="confirmPay()" [class]="btnPrimaryCls">{{ app.t('تأكيد التحصيل', 'Confirm') }}</button>
        </div>
      </app-modal>

      <!-- Delete Confirmation Modal -->
      <app-modal [open]="!!confirmDelete()" (closed)="confirmDelete.set(null)" [title]="app.t('تأكيد حذف العميل', 'Confirm Delete')" size="sm">
        @if (confirmDelete(); as target) {
          <p class="text-sm text-[#424654] dark:text-[#C3C6D7]">
            {{ app.t('هل أنت متأكد من حذف العميل', 'Delete customer') }} <strong>{{ target.name }}</strong>؟
          </p>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmDelete.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="removeConfirmed()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete') }}</button>
        </div>
      </app-modal>

      <!-- Customer Preview Modal -->
      <app-modal [open]="!!previewTarget()" (closed)="previewTarget.set(null)" [title]="app.t('معاينة ملف العميل', 'Customer Preview')" [subtitle]="previewTarget()?.phone || ''" size="md">
        @if (previewTarget(); as c) {
          <div class="space-y-4 text-sm">
            <div class="p-4 rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] flex items-start justify-between gap-3">
              <div>
                <div class="text-base font-extrabold text-[#191B23] dark:text-[#E1E2ED]">{{ c.name }}</div>
                <div class="text-xs font-data text-[#737686] mt-0.5">{{ c.phone }}{{ c.email ? ' · ' + c.email : '' }}</div>
              </div>
              <app-status-label [tone]="c.balanceDue > 0 ? 'warning' : 'success'" [label]="c.balanceDue > 0 ? app.t('آجل نشط', 'Credit Active') : app.t('خالص', 'Settled')" />
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[11px] text-[#737686]">{{ app.t('إجمالي المشتريات', 'Total Spent') }}</div>
                <div class="font-data font-bold mt-0.5">{{ fmtMoney(c.totalPurchases) }}</div>
              </div>
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[11px] text-[#737686]">{{ app.t('الرصيد المستحق', 'Balance Due') }}</div>
                <div class="font-data font-bold mt-0.5" [class.text-[#A14A05]]="c.balanceDue > 0" [class.text-[#0F7A43]]="c.balanceDue <= 0">{{ fmtMoney(c.balanceDue) }}</div>
              </div>
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[11px] text-[#737686]">{{ app.t('التأمين الطبي', 'Insurance') }}</div>
                <div class="font-semibold mt-0.5 truncate">{{ c.insuranceProvider || '—' }}</div>
              </div>
            </div>
            @if (c.notes) {
              <div class="p-3 rounded-lg bg-[#F7F8FD] dark:bg-[#191E2B]/50 text-xs text-[#424654] dark:text-[#C3C6D7]">
                <span class="font-bold">{{ app.t('ملاحظات:', 'Notes:') }}</span> {{ c.notes }}
              </div>
            }
            <div>
              <h5 class="text-xs font-bold text-[#424654] dark:text-[#C3C6D7] mb-2">{{ app.t('أحدث فواتير العميل', 'Recent Invoices') }}</h5>
              @if (customerInvoices().length === 0) {
                <p class="text-xs text-[#737686] py-3 text-center rounded-lg border border-dashed border-[#DFE2F3] dark:border-[#272C3B]">
                  {{ app.t('لا توجد فواتير مسجلة باسم هذا العميل', 'No invoices linked to this customer') }}
                </p>
              } @else {
                <div class="border border-[#DFE2F3] dark:border-[#272C3B] rounded-lg overflow-hidden">
                  <table class="w-full text-xs">
                    <thead>
                      <tr class="bg-[#F2F3FE] dark:bg-[#1D2230]">
                        <th class="px-3 py-2 text-start font-semibold">{{ app.t('الفاتورة', 'Invoice') }}</th>
                        <th class="px-3 py-2 text-start font-semibold">{{ app.t('التاريخ', 'Date') }}</th>
                        <th class="px-3 py-2 text-start font-semibold">{{ app.t('الإجمالي', 'Total') }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (inv of customerInvoices(); track inv.id) {
                        <tr class="border-t border-[#EDEDF8] dark:border-[#272C3B]">
                          <td class="px-3 py-2 font-data font-bold text-[#0057D9] dark:text-[#84CFFF]">{{ inv.number }}</td>
                          <td class="px-3 py-2 font-data text-[#737686]">{{ inv.date }}</td>
                          <td class="px-3 py-2 font-data font-bold">{{ fmtMoney(inv.total) }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="previewTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          @if (previewTarget(); as c) {
            <button type="button" (click)="previewTarget.set(null); openEdit(c)" [class]="btnPrimaryCls">
              <lucide-icon name="Edit3" [size]="14" />
              <span>{{ app.t('تعديل', 'Edit') }}</span>
            </button>
          }
        </div>
      </app-modal>
    </div>
  `,
})
export class CustomersComponent {
  readonly app = inject(AppStateService);
  readonly search = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly statusFilter = signal('all');
  readonly formOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly payTarget = signal<{ id: string; name: string; due: number } | null>(null);
  readonly confirmDelete = signal<Customer | null>(null);
  readonly previewTarget = signal<Customer | null>(null);

  readonly name = signal('');
  readonly phone = signal('');
  readonly email = signal('');
  readonly insurance = signal('');
  readonly notes = signal('');
  readonly payAmt = signal('');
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
  readonly iconBtnSuccessCls = iconBtnSuccessCls;
  readonly inputCls = inputCls;
  readonly inputErrorCls = inputErrorCls;
  readonly inputIconCls = inputIconCls;
  readonly reqStarCls = reqStarCls;
  readonly fieldErrorCls = fieldErrorCls;

  readonly customerLookupItems = computed<PickerItem[]>(() =>
    this.app.state().customers.map((c) => ({
      id: c.id,
      label: c.name,
      sublabel: c.phone,
      meta: c.balanceDue > 0 ? this.fmtMoney(c.balanceDue) : undefined,
    }))
  );

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const f = this.statusFilter();
    return this.app.state().customers.filter((c) => {
      const okF = f === 'all' || (f === 'credit' && c.balanceDue > 0) || (f === 'settled' && c.balanceDue <= 0);
      const okQ = !q || c.name.toLowerCase().includes(q) || c.phone.includes(q) || (c.email || '').toLowerCase().includes(q);
      return okF && okQ;
    });
  });

  readonly pagedCustomers = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });

  readonly creditCount = computed(() => this.app.state().customers.filter((c) => c.balanceDue > 0).length);
  readonly totalDue = computed(() => this.app.state().customers.reduce((s, c) => s + c.balanceDue, 0));
  readonly totalSpent = computed(() => this.app.state().customers.reduce((s, c) => s + c.totalPurchases, 0));
  readonly customerInvoices = computed(() => {
    const c = this.previewTarget();
    if (!c) return [];
    return this.app.state().sales.filter((s) => s.customerId === c.id || s.customerName === c.name).slice(0, 6);
  });

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  openAdd(): void {
    this.editingId.set(null);
    this.name.set('');
    this.phone.set('');
    this.email.set('');
    this.insurance.set('');
    this.notes.set('');
    this.submitted.set(false);
    this.formOpen.set(true);
  }

  openEdit(c: Customer): void {
    this.editingId.set(c.id);
    this.name.set(c.name);
    this.phone.set(c.phone);
    this.email.set(c.email || '');
    this.insurance.set(c.insuranceProvider || '');
    this.notes.set(c.notes || '');
    this.submitted.set(false);
    this.formOpen.set(true);
  }

  openPay(id: string, name: string, due: number): void {
    this.payTarget.set({ id, name, due });
    this.payAmt.set(String(due));
  }

  saveCustomer(): void {
    this.submitted.set(true);
    if (!this.name().trim() || !this.phone().trim()) return;
    const id = this.editingId();
    const payload = {
      name: this.name().trim(),
      phone: this.phone().trim(),
      email: this.email().trim() || undefined,
      insuranceProvider: this.insurance().trim() || undefined,
      notes: this.notes().trim() || undefined,
    };
    this.app.updateState(
      (prev) => ({
        ...prev,
        customers: id
          ? prev.customers.map((c) => (c.id === id ? { ...c, ...payload } : c))
          : [...prev.customers, { id: uid('cust'), ...payload, totalPurchases: 0, balanceDue: 0, status: 'active' }],
      }),
      { action: id ? 'تعديل عميل' : 'إضافة عميل', module: 'العملاء', details: payload.name, severity: 'success' }
    );
    this.app.notify(this.app.t(id ? 'تم تحديث بيانات العميل' : 'تمت إضافة العميل بنجاح', id ? 'Customer updated' : 'Customer added'));
    this.formOpen.set(false);
  }

  removeConfirmed(): void {
    const target = this.confirmDelete();
    if (!target) return;
    this.app.updateState(
      (prev) => ({ ...prev, customers: prev.customers.filter((c) => c.id !== target.id) }),
      { action: 'حذف عميل', module: 'العملاء', details: target.name, severity: 'warning' }
    );
    this.confirmDelete.set(null);
    this.app.notify(this.app.t('تم حذف العميل', 'Customer deleted'), 'info');
  }

  confirmPay(): void {
    const target = this.payTarget();
    if (target) this.app.payCustomerDebt(target.id, parseFloat(this.payAmt()) || 0);
    this.payTarget.set(null);
  }
}
