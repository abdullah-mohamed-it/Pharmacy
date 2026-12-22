import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { Supplier } from '../../core/models/pharmacy.models';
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
  selector: 'app-suppliers',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, KpiCardComponent, ModalComponent, PageHeaderComponent, PaginationComponent, SearchLookupButtonComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('إدارة الموردين وشركات التوزيع', 'Suppliers & Distributors')"
        [subtitle]="app.t('متابعة حسابات الموردين وإجمالي التوريدات وسداد الدفعات المستحقة بكل وضوح', 'Manage distributor accounts, supplied totals, and payments cleanly')"
      >
        <div actions>
          <button type="button" (click)="openAdd()" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة مورد', 'Add Supplier') }}</span>
          </button>
        </div>
      </app-page-header>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <app-kpi-card [label]="app.t('إجمالي الموردين', 'Total Suppliers')" [value]="app.state().suppliers.length" icon="Truck" tone="blue" />
        <app-kpi-card [label]="app.t('إجمالي التوريدات', 'Total Supplied')" [value]="fmtMoney(totalSupplied())" icon="ShoppingBag" tone="green" />
        <app-kpi-card [label]="app.t('إجمالي المستحقات للموردين', 'Total Balance Due')" [value]="fmtMoney(totalDue())" icon="Wallet" [tone]="totalDue() > 0 ? 'red' : 'green'" />
      </div>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="relative flex-1 max-w-lg">
            <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
              <lucide-icon name="Search" [size]="15" class="flex items-center" />
            </span>
            <input
              type="text"
              [ngModel]="search()"
              (ngModelChange)="search.set($event); page.set(1)"
              [placeholder]="app.t('بحث باسم الشركة أو المندوب أو الهاتف...', 'Search company, contact, or phone...')"
              [class]="inputIconCls + ' pe-11'"
            />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="supplierLookupItems()"
                [title]="app.t('دليل البحث في الموردين', 'Browse Suppliers')"
                (picked)="search.set($event.label); page.set(1)"
              />
            </div>
          </div>
          <span class="text-xs font-semibold text-[#737686]">
            {{ filtered().length }} {{ app.t('مورد مسجل', 'suppliers') }}
          </span>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full min-w-[820px]">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الشركة / المورد', 'Supplier') }}</th>
                <th [class]="tableThCls">{{ app.t('مندوب التواصل', 'Contact') }}</th>
                <th [class]="tableThCls">{{ app.t('الهاتف', 'Phone') }}</th>
                <th [class]="tableThCls">{{ app.t('المدينة', 'City') }}</th>
                <th [class]="tableThCls">{{ app.t('إجمالي التوريدات', 'Total Supplied') }}</th>
                <th [class]="tableThCls">{{ app.t('المستحق', 'Balance Due') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('الإجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @if (filtered().length === 0) {
                <tr>
                  <td colspan="8" class="py-10 text-center text-sm text-[#737686]">
                    {{ app.t('لا يوجد موردون مطابقون للبحث', 'No matching suppliers found') }}
                  </td>
                </tr>
              } @else {
                @for (s of pagedSuppliers(); track s.id) {
                  <tr class="odd:bg-transparent even:bg-[#F8FAFD] dark:even:bg-[#191E2B]/40 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls">
                      <div class="font-bold text-[#191B23] dark:text-[#E1E2ED] whitespace-nowrap">{{ s.name }}</div>
                      @if (s.email) { <div class="text-[11px] font-data text-[#737686] whitespace-nowrap">{{ s.email }}</div> }
                    </td>
                    <td [class]="tableTdCls + ' whitespace-nowrap'">{{ s.contactPerson }}</td>
                    <td [class]="tableTdCls + ' font-data text-xs whitespace-nowrap'" dir="ltr">{{ s.phone }}</td>
                    <td [class]="tableTdCls + ' text-xs text-[#737686] whitespace-nowrap'">{{ s.city || '—' }}</td>
                    <td [class]="tableTdCls + ' font-data font-semibold whitespace-nowrap'">{{ fmtMoney(s.totalSupplied) }}</td>
                    <td [class]="tableTdCls + ' font-data font-extrabold whitespace-nowrap ' + (s.balanceDue > 0 ? 'text-[#BA1A1A] dark:text-[#FFB4AB]' : 'text-[#0F7A43] dark:text-[#6EE7B7]')">
                      {{ fmtMoney(s.balanceDue) }}
                    </td>
                    <td [class]="tableTdCls + ' whitespace-nowrap'">
                      <app-status-label [tone]="s.balanceDue > 0 ? 'warning' : 'success'" [label]="s.balanceDue > 0 ? app.t('مستحق', 'Due') : app.t('خالص', 'Settled')" />
                    </td>
                    <td [class]="tableTdCls">
                      <div class="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <button type="button" (click)="previewTarget.set(s)" [class]="iconBtnViewCls" [title]="app.t('معاينة حساب المورد', 'Preview')">
                          <lucide-icon name="Eye" [size]="15" />
                        </button>
                        <button
                          type="button"
                          [disabled]="s.balanceDue <= 0"
                          (click)="s.balanceDue > 0 && openPay(s.id, s.name, s.balanceDue)"
                          [class]="s.balanceDue > 0 ? iconBtnSuccessCls : 'w-8 h-8 rounded-lg inline-flex items-center justify-center border border-[#E2E8F0] dark:border-[#272C3B] text-[#CBD5E1] dark:text-[#475569] opacity-55 cursor-not-allowed'"
                          [title]="s.balanceDue > 0 ? app.t('سداد دفعة', 'Pay Balance') : app.t('خالص الحساب — لا توجد مستحقات', 'Settled')"
                        >
                          <lucide-icon name="CreditCard" [size]="15" />
                        </button>
                        <button type="button" (click)="openEdit(s)" [class]="iconBtnEditCls" [title]="app.t('تعديل', 'Edit')">
                          <lucide-icon name="Edit3" [size]="15" />
                        </button>
                        <button type="button" (click)="confirmDelete.set(s)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')">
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

      <!-- Preview Supplier Modal -->
      <app-modal [open]="!!previewTarget()" (closed)="previewTarget.set(null)" [title]="previewTarget()?.name || ''" [subtitle]="app.t('بطاقة حساب المورد وسجل فواتير التوريد', 'Supplier account card & supply invoices')" size="md">
        @if (previewTarget(); as s) {
          <div class="space-y-4">
            <div class="grid grid-cols-2 gap-3 text-xs">
              <div class="rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] p-3"><div class="text-[#737686]">{{ app.t('مندوب التواصل', 'Contact') }}</div><div class="font-bold mt-0.5">{{ s.contactPerson }}</div></div>
              <div class="rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] p-3"><div class="text-[#737686]">{{ app.t('رقم الهاتف', 'Phone') }}</div><div class="font-data font-bold mt-0.5" dir="ltr">{{ s.phone }}</div></div>
              <div class="rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] p-3"><div class="text-[#737686]">{{ app.t('إجمالي التوريدات', 'Total Supplied') }}</div><div class="font-data font-extrabold text-[#0057D9] mt-0.5">{{ fmtMoney(s.totalSupplied) }}</div></div>
              <div class="rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] p-3"><div class="text-[#737686]">{{ app.t('الرصيد المستحق', 'Balance Due') }}</div><div class="font-data font-extrabold mt-0.5" [class]="s.balanceDue > 0 ? 'text-[#BA1A1A]' : 'text-[#0F7A43]'">{{ fmtMoney(s.balanceDue) }}</div></div>
            </div>
            <div>
              <h3 class="text-xs font-extrabold text-[#424654] dark:text-[#C3C6D7] mb-2">{{ app.t('فواتير التوريد المرتبطة', 'Linked Purchase Invoices') }}</h3>
              @if (supplierPurchases(s.id).length === 0) {
                <div class="py-6 text-center text-xs text-[#737686] border border-dashed border-[#DFE2F3] dark:border-[#323747] rounded-xl">{{ app.t('لا توجد فواتير شراء مسجلة لهذا المورد', 'No invoices yet') }}</div>
              } @else {
                <div class="divide-y divide-[#EDEDF8] dark:divide-[#272C3B] border border-[#DFE2F3] dark:border-[#272C3B] rounded-xl overflow-hidden">
                  @for (p of supplierPurchases(s.id); track p.id) {
                    <div class="px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <div class="font-data font-bold text-[#0057D9]">{{ p.number }}</div>
                        <div class="font-data text-[11px] text-[#737686]">{{ p.date }} · {{ p.items.length }} {{ app.t('صنف', 'items') }}</div>
                      </div>
                      <span class="font-data font-extrabold">{{ fmtMoney(p.totalCost) }}</span>
                    </div>
                  }
                </div>
              }
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="previewTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          @if (previewTarget() && previewTarget()!.balanceDue > 0) {
            <button type="button" (click)="openPayFromPreview()" [class]="btnPrimaryCls">{{ app.t('سداد دفعة الآن', 'Pay Balance') }}</button>
          }
        </div>
      </app-modal>

      <!-- Add / Edit Supplier Modal -->
      <app-modal [open]="formOpen()" (closed)="formOpen.set(false)" [title]="editingId() ? app.t('تعديل بيانات المورد', 'Edit Supplier') : app.t('إضافة مورد جديد', 'Add Supplier')" size="sm">
        <form id="sup-form" (ngSubmit)="saveSupplier()" novalidate class="space-y-3">
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('اسم الشركة', 'Company Name') }}<span [class]="reqStarCls">*</span></label>
            <input required name="name" [ngModel]="name()" (ngModelChange)="name.set($event)" [class]="inputCls + (submitted() && !name().trim() ? ' ' + inputErrorCls : '')" />
            @if (submitted() && !name().trim()) { <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ app.t('اسم الشركة مطلوب', 'Company name is required') }}</p> }
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('مندوب التواصل', 'Contact Person') }}<span [class]="reqStarCls">*</span></label>
            <input required name="cp" [ngModel]="contactPerson()" (ngModelChange)="contactPerson.set($event)" [class]="inputCls + (submitted() && !contactPerson().trim() ? ' ' + inputErrorCls : '')" />
            @if (submitted() && !contactPerson().trim()) { <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ app.t('اسم المندوب مطلوب', 'Contact person is required') }}</p> }
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('رقم الهاتف', 'Phone') }}<span [class]="reqStarCls">*</span></label>
            <input required name="ph" [ngModel]="phone()" (ngModelChange)="phone.set($event)" [class]="inputCls + ' font-data' + (submitted() && !phone().trim() ? ' ' + inputErrorCls : '')" />
            @if (submitted() && !phone().trim()) { <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ app.t('رقم الهاتف مطلوب', 'Phone is required') }}</p> }
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('البريد الإلكتروني', 'Email') }}</label><input type="email" name="em" [ngModel]="email()" (ngModelChange)="email.set($event)" dir="ltr" [class]="inputCls + ' font-data'" /></div>
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('المدينة', 'City') }}</label><input name="city" [ngModel]="city()" (ngModelChange)="city.set($event)" [class]="inputCls" /></div>
          </div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="formOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="sup-form" [class]="btnPrimaryCls">
            <lucide-icon name="Save" [size]="15" />
            <span>{{ app.t('حفظ البيانات', 'Save') }}</span>
          </button>
        </div>
      </app-modal>

      <!-- Pay Modal -->
      <app-modal [open]="!!payTarget()" (closed)="payTarget.set(null)" [title]="app.t('سداد دفعة لمورد', 'Pay Supplier')" [subtitle]="payTarget()?.name || ''" size="sm">
        <label class="block text-xs font-semibold mb-1">{{ app.t('قيمة الدفعة (' + app.countryProfile().currencyAr + ')', 'Payment Amount') }}</label>
        <input type="number" min="1" [max]="payTarget()?.due || 999999" [ngModel]="payAmt()" (ngModelChange)="payAmt.set($event)" [class]="inputCls + ' font-data'" />
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="payTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="confirmPay()" [class]="btnPrimaryCls">{{ app.t('تأكيد السداد', 'Confirm') }}</button>
        </div>
      </app-modal>

      <!-- Delete Modal -->
      <app-modal [open]="!!confirmDelete()" (closed)="confirmDelete.set(null)" [title]="app.t('تأكيد حذف المورد', 'Confirm Delete')" size="sm">
        @if (confirmDelete(); as target) {
          <p class="text-sm text-[#424654] dark:text-[#C3C6D7]">
            {{ app.t('هل أنت متأكد من حذف المورد', 'Delete supplier') }} <strong>{{ target.name }}</strong>؟
          </p>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmDelete.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="removeConfirmed()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class SuppliersComponent {
  readonly app = inject(AppStateService);
  readonly search = signal('');
  readonly formOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly previewTarget = signal<Supplier | null>(null);
  readonly payTarget = signal<{ id: string; name: string; due: number } | null>(null);
  readonly confirmDelete = signal<Supplier | null>(null);

  readonly name = signal('');
  readonly contactPerson = signal('');
  readonly phone = signal('');
  readonly email = signal('');
  readonly city = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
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

  readonly supplierLookupItems = computed<PickerItem[]>(() =>
    this.app.state().suppliers.map((s) => ({
      id: s.id,
      label: s.name,
      sublabel: s.contactPerson,
      meta: s.phone,
    }))
  );

  readonly totalSupplied = computed(() => this.app.state().suppliers.reduce((a, s) => a + s.totalSupplied, 0));
  readonly totalDue = computed(() => this.app.state().suppliers.reduce((a, s) => a + s.balanceDue, 0));

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.app.state().suppliers.filter(
      (s) => !q || s.name.toLowerCase().includes(q) || s.contactPerson.toLowerCase().includes(q) || s.phone.includes(q)
    );
  });

  readonly pagedSuppliers = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });

  supplierPurchases(supplierId: string) {
    return this.app.state().purchases.filter((p) => p.supplierId === supplierId);
  }

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  openAdd(): void {
    this.editingId.set(null);
    this.name.set('');
    this.contactPerson.set('');
    this.phone.set('');
    this.email.set('');
    this.city.set('');
    this.submitted.set(false);
    this.formOpen.set(true);
  }

  openEdit(s: Supplier): void {
    this.editingId.set(s.id);
    this.name.set(s.name);
    this.contactPerson.set(s.contactPerson);
    this.phone.set(s.phone);
    this.email.set(s.email || '');
    this.city.set(s.city || '');
    this.submitted.set(false);
    this.formOpen.set(true);
  }

  openPay(id: string, name: string, due: number): void {
    this.payTarget.set({ id, name, due });
    this.payAmt.set(String(Math.min(10000, due)));
  }

  openPayFromPreview(): void {
    const s = this.previewTarget();
    if (!s) return;
    this.previewTarget.set(null);
    this.openPay(s.id, s.name, s.balanceDue);
  }

  saveSupplier(): void {
    this.submitted.set(true);
    if (!this.name().trim() || !this.contactPerson().trim() || !this.phone().trim()) return;
    const id = this.editingId();
    const payload = {
      name: this.name().trim(),
      contactPerson: this.contactPerson().trim(),
      phone: this.phone().trim(),
      email: this.email().trim() || undefined,
      city: this.city().trim() || undefined,
    };
    this.app.updateState(
      (prev) => ({
        ...prev,
        suppliers: id
          ? prev.suppliers.map((s) => (s.id === id ? { ...s, ...payload } : s))
          : [...prev.suppliers, { id: uid('sup'), ...payload, totalSupplied: 0, balanceDue: 0 }],
      }),
      { action: id ? 'تعديل مورد' : 'إضافة مورد', module: 'الموردين', details: payload.name, severity: 'success' }
    );
    this.app.notify(this.app.t(id ? 'تم تحديث بيانات المورد' : 'تمت إضافة المورد بنجاح', id ? 'Supplier updated' : 'Supplier added'));
    this.formOpen.set(false);
  }

  removeConfirmed(): void {
    const target = this.confirmDelete();
    if (!target) return;
    this.app.updateState(
      (prev) => ({ ...prev, suppliers: prev.suppliers.filter((s) => s.id !== target.id) }),
      { action: 'حذف مورد', module: 'الموردين', details: target.name, severity: 'warning' }
    );
    this.confirmDelete.set(null);
    this.app.notify(this.app.t('تم حذف المورد', 'Supplier deleted'), 'info');
  }

  confirmPay(): void {
    const target = this.payTarget();
    if (target) this.app.paySupplierBalance(target.id, parseFloat(this.payAmt()) || 0);
    this.payTarget.set(null);
  }
}
