import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { PaymentMethod } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { uid } from '../../shared/utils/format';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  iconBtnDangerCls,
  iconBtnEditCls,
  iconBtnViewCls,
  inputCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-payment-methods',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, KpiCardComponent, ModalComponent, PageHeaderComponent, PaginationComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('طرق الدفع وبوابات التحصيل', 'Payment Methods')"
        [subtitle]="app.t('تهيئة وسائل التحصيل النقدي والإلكتروني والتأمين ورسوم كل وسيلة', 'Configure cash, card, wallet, credit, and insurance methods')"
      >
        <div actions>
          <button type="button" (click)="openAdd()" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة طريقة دفع', 'Add Method') }}</span>
          </button>
        </div>
      </app-page-header>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <app-kpi-card [label]="app.t('إجمالي الوسائل', 'Total Methods')" [value]="app.state().paymentMethods.length" icon="CreditCard" tone="blue" />
        <app-kpi-card [label]="app.t('الوسائل المفعلة', 'Active Methods')" [value]="activeCount()" icon="CheckCircle2" tone="green" />
        <app-kpi-card [label]="app.t('متوسط رسوم الخدمة', 'Avg Fee %')" [value]="avgFee() + '%'" icon="Percent" tone="amber" />
      </div>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الوسيلة', 'Method') }}</th>
                <th [class]="tableThCls">{{ app.t('النوع', 'Type') }}</th>
                <th [class]="tableThCls">{{ app.t('الحساب المرتبط', 'Linked Account') }}</th>
                <th [class]="tableThCls">{{ app.t('رسوم الخدمة', 'Fee %') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (pm of pagedMethods(); track pm.id) {
                <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                  <td [class]="tableTdCls">
                    <div class="font-semibold">{{ pm.nameAr }}</div>
                    <div class="text-xs text-[#737686]">{{ pm.nameEn }}</div>
                  </td>
                  <td [class]="tableTdCls">
                    <app-status-label tone="info" [label]="typeLabel(pm.type)" />
                  </td>
                  <td [class]="tableTdCls">{{ pm.accountName }}</td>
                  <td [class]="tableTdCls + ' font-data font-semibold'">{{ pm.feePercent }}%</td>
                  <td [class]="tableTdCls">
                    <button type="button" (click)="toggleActive(pm.id)" class="cursor-pointer">
                      <app-status-label
                        [tone]="pm.active ? 'success' : 'neutral'"
                        [label]="pm.active ? app.t('مفعل', 'Active') : app.t('معطل', 'Disabled')"
                      />
                    </button>
                  </td>
                  <td [class]="tableTdCls">
                    <div class="flex items-center gap-1.5">
                      <button type="button" (click)="previewTarget.set(pm)" [class]="iconBtnViewCls" [title]="app.t('معاينة', 'Preview')" [attr.aria-label]="app.t('معاينة', 'Preview')">
                        <lucide-icon name="Eye" [size]="15" />
                      </button>
                      <button type="button" (click)="openEdit(pm)" [class]="iconBtnEditCls" [title]="app.t('تعديل', 'Edit')" [attr.aria-label]="app.t('تعديل', 'Edit')">
                        <lucide-icon name="Edit3" [size]="15" />
                      </button>
                      <button type="button" (click)="confirmDelete.set(pm)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')" [attr.aria-label]="app.t('حذف', 'Delete')">
                        <lucide-icon name="Trash2" [size]="15" />
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination
          [totalItems]="app.state().paymentMethods.length"
          [page]="page()"
          [pageSize]="pageSize()"
          (pageChange)="page.set($event)"
          (pageSizeChange)="pageSize.set($event)"
        />
      </div>

      <app-modal [open]="open()" (closed)="open.set(false)" [title]="editingId() ? app.t('تعديل طريقة الدفع', 'Edit Method') : app.t('إضافة طريقة دفع', 'Add Method')" size="sm">
        <form id="pm-f" novalidate (ngSubmit)="save()" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold mb-1">
              {{ app.t('الاسم بالعربية', 'Arabic Name') }}
              <span class="text-[#BA1A1A] ms-0.5">*</span>
            </label>
            <input
              name="nameAr"
              [ngModel]="nameAr()"
              (ngModelChange)="nameAr.set($event); clearError('nameAr')"
              [placeholder]="app.t('مثال: إنستاباي / تحويل بنكي', 'e.g. InstaPay / Bank Transfer')"
              [class]="errors()['nameAr'] ? inputCls + ' border-[#BA1A1A] focus:border-[#BA1A1A] focus:ring-[#BA1A1A]/20' : inputCls"
            />
            @if (errors()['nameAr']) {
              <p class="mt-1 text-[11px] font-semibold text-[#BA1A1A] dark:text-[#FFB4AB]">{{ errors()['nameAr'] }}</p>
            }
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('الاسم بالإنجليزية', 'English Name') }}</label>
            <input
              name="nameEn"
              [ngModel]="nameEn()"
              (ngModelChange)="nameEn.set($event)"
              [placeholder]="'InstaPay / Bank Transfer'"
              [class]="inputCls"
            />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold mb-1">
                {{ app.t('النوع', 'Type') }}
                <span class="text-[#BA1A1A] ms-0.5">*</span>
              </label>
              <select
                name="type"
                [ngModel]="type()"
                (ngModelChange)="type.set($event); clearError('type')"
                [class]="errors()['type'] ? inputCls + ' border-[#BA1A1A]' : inputCls"
              >
                <option value="cash">{{ app.t('نقدي', 'Cash') }}</option>
                <option value="card">{{ app.t('بطاقة بنكية', 'Card') }}</option>
                <option value="wallet">{{ app.t('محفظة إلكترونية', 'Wallet') }}</option>
                <option value="credit">{{ app.t('آجل', 'Credit') }}</option>
              </select>
              @if (errors()['type']) {
                <p class="mt-1 text-[11px] font-semibold text-[#BA1A1A] dark:text-[#FFB4AB]">{{ errors()['type'] }}</p>
              }
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('رسوم الخدمة %', 'Fee %') }}</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                name="fee"
                [ngModel]="feePercent()"
                (ngModelChange)="feePercent.set($event); clearError('feePercent')"
                [class]="errors()['feePercent'] ? inputCls + ' font-data border-[#BA1A1A] focus:border-[#BA1A1A] focus:ring-[#BA1A1A]/20' : inputCls + ' font-data'"
              />
              @if (errors()['feePercent']) {
                <p class="mt-1 text-[11px] font-semibold text-[#BA1A1A] dark:text-[#FFB4AB]">{{ errors()['feePercent'] }}</p>
              }
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">
              {{ app.t('الحساب المرتبط', 'Linked Account') }}
              <span class="text-[#BA1A1A] ms-0.5">*</span>
            </label>
            <input
              name="acc"
              [ngModel]="accountName()"
              (ngModelChange)="accountName.set($event); clearError('accountName')"
              [placeholder]="app.t('مثال: الخزينة الرئيسية أو البنك الأهلي', 'e.g. Main Treasury or Bank')"
              [class]="errors()['accountName'] ? inputCls + ' border-[#BA1A1A] focus:border-[#BA1A1A] focus:ring-[#BA1A1A]/20' : inputCls"
            />
            @if (errors()['accountName']) {
              <p class="mt-1 text-[11px] font-semibold text-[#BA1A1A] dark:text-[#FFB4AB]">{{ errors()['accountName'] }}</p>
            }
          </div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="save()" [class]="btnPrimaryCls">
            <lucide-icon name="Save" [size]="15" />
            <span>{{ app.t('حفظ', 'Save') }}</span>
          </button>
        </div>
      </app-modal>

      <app-modal [open]="!!confirmDelete()" (closed)="confirmDelete.set(null)" [title]="app.t('تأكيد الحذف', 'Confirm Delete')" size="sm">
        @if (confirmDelete(); as target) {
          <p class="text-sm text-[#424654] dark:text-[#C3C6D7]">
            {{ app.t('هل أنت متأكد من حذف طريقة الدفع', 'Delete payment method') }} <strong>{{ target.nameAr }}</strong>؟
          </p>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmDelete.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="removeConfirmed()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete') }}</button>
        </div>
      </app-modal>

      <app-modal [open]="!!previewTarget()" (closed)="previewTarget.set(null)" [title]="app.t('معاينة طريقة الدفع', 'Payment Method Preview')" size="sm">
        @if (previewTarget(); as pm) {
          <div class="space-y-3 text-sm">
            <div class="p-3.5 rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] flex items-start justify-between gap-2">
              <div>
                <div class="font-extrabold text-[#191B23] dark:text-[#E1E2ED]">{{ pm.nameAr }}</div>
                <div class="text-xs text-[#737686] mt-0.5">{{ pm.nameEn }}</div>
              </div>
              <app-status-label [tone]="pm.active ? 'success' : 'neutral'" [label]="pm.active ? app.t('مفعل', 'Active') : app.t('معطل', 'Disabled')" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[11px] text-[#737686]">{{ app.t('النوع', 'Type') }}</div>
                <div class="mt-1"><app-status-label tone="info" [label]="typeLabel(pm.type)" /></div>
              </div>
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[11px] text-[#737686]">{{ app.t('رسوم الخدمة', 'Fee %') }}</div>
                <div class="font-data font-bold text-base mt-0.5">{{ pm.feePercent }}%</div>
              </div>
            </div>
            <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
              <div class="text-[11px] text-[#737686]">{{ app.t('الحساب المرتبط', 'Linked Account') }}</div>
              <div class="font-semibold mt-0.5">{{ pm.accountName }}</div>
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="previewTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          @if (previewTarget(); as pm) {
            <button type="button" (click)="previewTarget.set(null); openEdit(pm)" [class]="btnPrimaryCls">
              <lucide-icon name="Edit3" [size]="14" />
              <span>{{ app.t('تعديل', 'Edit') }}</span>
            </button>
          }
        </div>
      </app-modal>
    </div>
  `,
})
export class PaymentMethodsComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly editingId = signal<string | null>(null);
  readonly confirmDelete = signal<PaymentMethod | null>(null);
  readonly previewTarget = signal<PaymentMethod | null>(null);

  readonly nameAr = signal('');
  readonly nameEn = signal('');
  readonly type = signal<PaymentMethod['type']>('cash');
  readonly accountName = signal('');
  readonly feePercent = signal('0');
  readonly errors = signal<Record<string, string>>({});

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly btnDangerCls = btnDangerCls;
  readonly iconBtnViewCls = iconBtnViewCls;
  readonly iconBtnEditCls = iconBtnEditCls;
  readonly iconBtnDangerCls = iconBtnDangerCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;

  readonly activeCount = computed(() => this.app.state().paymentMethods.filter((p) => p.active).length);
  readonly avgFee = computed(() => {
    const list = this.app.state().paymentMethods;
    if (!list.length) return '0.0';
    return (list.reduce((a, p) => a + p.feePercent, 0) / list.length).toFixed(1);
  });
  readonly pagedMethods = computed(() => {
    const list = this.app.state().paymentMethods;
    const size = this.pageSize();
    const maxPage = Math.max(1, Math.ceil(list.length / size));
    const p = Math.min(this.page(), maxPage);
    const start = (p - 1) * size;
    return list.slice(start, start + size);
  });

  typeLabel(type: PaymentMethod['type']): string {
    const map: Record<PaymentMethod['type'], [string, string]> = {
      cash: ['نقدي', 'Cash'],
      card: ['بطاقة', 'Card'],
      wallet: ['محفظة', 'Wallet'],
      credit: ['آجل', 'Credit'],
      insurance: ['تأمين', 'Insurance'],
    };
    return this.app.t(map[type][0], map[type][1]);
  }

  clearError(field: string): void {
    if (!this.errors()[field]) return;
    this.errors.update((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  openAdd(): void {
    this.editingId.set(null);
    this.nameAr.set('');
    this.nameEn.set('');
    this.type.set('cash');
    this.accountName.set('');
    this.feePercent.set('0');
    this.errors.set({});
    this.open.set(true);
  }

  openEdit(pm: PaymentMethod): void {
    this.editingId.set(pm.id);
    this.nameAr.set(pm.nameAr);
    this.nameEn.set(pm.nameEn);
    this.type.set(pm.type);
    this.accountName.set(pm.accountName);
    this.feePercent.set(String(pm.feePercent));
    this.errors.set({});
    this.open.set(true);
  }

  toggleActive(id: string): void {
    this.app.updateState((prev) => ({
      ...prev,
      paymentMethods: prev.paymentMethods.map((x) => (x.id === id ? { ...x, active: !x.active } : x)),
    }));
  }

  save(): void {
    const nextErrors: Record<string, string> = {};
    const cleanNameAr = this.nameAr().trim();
    const cleanAccount = this.accountName().trim();
    const feeVal = Number(this.feePercent());

    if (!cleanNameAr) {
      nextErrors['nameAr'] = this.app.t('يرجى إدخال اسم طريقة الدفع بالعربية', 'Please enter the Arabic name');
    }
    if (!this.type()) {
      nextErrors['type'] = this.app.t('يرجى اختيار نوع طريقة الدفع', 'Please select a payment type');
    }
    if (!cleanAccount) {
      nextErrors['accountName'] = this.app.t('يرجى إدخال الحساب المرتبط (مثال: الخزينة الرئيسية)', 'Please enter the linked account');
    }
    if (!Number.isFinite(feeVal) || feeVal < 0 || feeVal > 100) {
      nextErrors['feePercent'] = this.app.t('رسوم الخدمة يجب أن تكون بين 0 و 100%', 'Fee must be between 0 and 100%');
    }

    this.errors.set(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const id = this.editingId();
    const payload = {
      nameAr: cleanNameAr,
      nameEn: this.nameEn().trim() || cleanNameAr,
      type: this.type(),
      accountName: cleanAccount,
      feePercent: Math.max(0, feeVal),
    };
    this.app.updateState(
      (prev) => ({
        ...prev,
        paymentMethods: id
          ? prev.paymentMethods.map((p) => (p.id === id ? { ...p, ...payload } : p))
          : [...prev.paymentMethods, { id: uid('pm'), ...payload, active: true }],
      }),
      { action: id ? 'تعديل طريقة دفع' : 'إضافة طريقة دفع', module: 'طرق الدفع', details: payload.nameAr, severity: 'info' }
    );
    this.app.notify(this.app.t(id ? 'تم تحديث طريقة الدفع' : 'تمت إضافة طريقة الدفع', id ? 'Method updated' : 'Method added'));
    this.open.set(false);
  }

  removeConfirmed(): void {
    const target = this.confirmDelete();
    if (!target) return;
    this.app.updateState(
      (prev) => ({ ...prev, paymentMethods: prev.paymentMethods.filter((p) => p.id !== target.id) }),
      { action: 'حذف طريقة دفع', module: 'طرق الدفع', details: target.nameAr, severity: 'warning' }
    );
    this.confirmDelete.set(null);
    this.app.notify(this.app.t('تم حذف طريقة الدفع', 'Method deleted'), 'info');
  }
}
