import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { TaxType } from '../../core/models/pharmacy.models';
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
  selector: 'app-tax-types',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, KpiCardComponent, ModalComponent, PageHeaderComponent, PaginationComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('أنواع الضرائب والنسب المطبقة', 'Tax Types')"
        [subtitle]="app.t('إدارة ضرائب القيمة المضافة والإعفاءات الضريبية حسب الدولة', 'Manage VAT rates and tax exemptions for the active country')"
      >
        <div actions>
          <button type="button" (click)="openAdd()" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة ضريبة', 'Add Tax Type') }}</span>
          </button>
        </div>
      </app-page-header>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <app-kpi-card [label]="app.t('إجمالي الأنواع الضريبية', 'Total Tax Types')" [value]="app.state().taxTypes.length" icon="Percent" tone="blue" />
        <app-kpi-card [label]="app.t('النسبة القياسية للدولة', 'Country Standard VAT')" [value]="app.countryProfile().vatRate + '%'" icon="ShieldCheck" tone="green" />
        <app-kpi-card [label]="app.t('أنواع نشطة', 'Active Types')" [value]="activeCount()" icon="CheckCircle2" tone="slate" />
      </div>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الكود', 'Code') }}</th>
                <th [class]="tableThCls">{{ app.t('اسم الضريبة', 'Tax Name') }}</th>
                <th [class]="tableThCls">{{ app.t('النسبة', 'Rate') }}</th>
                <th [class]="tableThCls">{{ app.t('تطبق على', 'Applies To') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (tx of pagedTaxes(); track tx.id) {
                <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                  <td [class]="tableTdCls + ' font-data text-xs font-bold text-[#0057D9] dark:text-[#60A5FA]'">{{ tx.code }}</td>
                  <td [class]="tableTdCls + ' font-semibold'">
                    {{ tx.nameAr }}
                    @if (tx.isDefault) {
                      <span class="ms-2 inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#0057D9]/10 text-[#0057D9] dark:text-[#60A5FA]">
                        {{ app.t('افتراضي', 'Default') }}
                      </span>
                    }
                  </td>
                  <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#60A5FA]'">{{ tx.rate }}%</td>
                  <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ tx.appliesTo }}</td>
                  <td [class]="tableTdCls">
                    <button type="button" (click)="toggleActive(tx.id)" class="cursor-pointer">
                      <app-status-label
                        [tone]="tx.active ? 'success' : 'neutral'"
                        [label]="tx.active ? app.t('نشط', 'Active') : app.t('موقوف', 'Off')"
                      />
                    </button>
                  </td>
                  <td [class]="tableTdCls">
                    <div class="flex items-center gap-1.5">
                      <button type="button" (click)="previewTarget.set(tx)" [class]="iconBtnViewCls" [title]="app.t('معاينة', 'Preview')" [attr.aria-label]="app.t('معاينة', 'Preview')">
                        <lucide-icon name="Eye" [size]="15" />
                      </button>
                      <button type="button" (click)="openEdit(tx)" [class]="iconBtnEditCls" [title]="app.t('تعديل', 'Edit')" [attr.aria-label]="app.t('تعديل', 'Edit')">
                        <lucide-icon name="Edit3" [size]="15" />
                      </button>
                      @if (!tx.isDefault) {
                        <button type="button" (click)="confirmDelete.set(tx)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')" [attr.aria-label]="app.t('حذف', 'Delete')">
                          <lucide-icon name="Trash2" [size]="15" />
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination
          [totalItems]="app.state().taxTypes.length"
          [page]="page()"
          [pageSize]="pageSize()"
          (pageChange)="page.set($event)"
          (pageSizeChange)="pageSize.set($event)"
        />
      </div>

      <app-modal [open]="open()" (closed)="open.set(false)" [title]="editingId() ? app.t('تعديل الضريبة', 'Edit Tax Type') : app.t('إضافة نوع ضريبة', 'Add Tax Type')" size="sm">
        <form id="tax-f" (ngSubmit)="save()" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('اسم الضريبة', 'Tax Name') }}</label>
            <input required name="nameAr" [ngModel]="nameAr()" (ngModelChange)="nameAr.set($event)" [class]="inputCls" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('الكود', 'Code') }}</label>
              <input name="code" [ngModel]="code()" (ngModelChange)="code.set($event)" [class]="inputCls + ' font-data'" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('النسبة %', 'Rate %') }}</label>
              <input type="number" min="0" max="100" step="0.5" name="rate" [ngModel]="rate()" (ngModelChange)="rate.set($event)" [class]="inputCls + ' font-data'" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('تطبق على', 'Applies To') }}</label>
            <input name="appliesTo" [ngModel]="appliesTo()" (ngModelChange)="appliesTo.set($event)" [class]="inputCls" />
          </div>
          <label class="flex items-center gap-2 text-sm font-medium pt-1 cursor-pointer">
            <input type="checkbox" name="isDefault" [ngModel]="isDefault()" (ngModelChange)="isDefault.set($event)" />
            <span>{{ app.t('تعيين كضريبة افتراضية', 'Set as default tax') }}</span>
          </label>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="tax-f" [class]="btnPrimaryCls">
            <lucide-icon name="Save" [size]="15" />
            <span>{{ app.t('حفظ', 'Save') }}</span>
          </button>
        </div>
      </app-modal>

      <app-modal [open]="!!confirmDelete()" (closed)="confirmDelete.set(null)" [title]="app.t('تأكيد الحذف', 'Confirm Delete')" size="sm">
        @if (confirmDelete(); as target) {
          <p class="text-sm text-[#424654] dark:text-[#C3C6D7]">
            {{ app.t('هل أنت متأكد من حذف الضريبة', 'Delete tax type') }} <strong>{{ target.nameAr }}</strong>؟
          </p>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmDelete.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="removeConfirmed()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete') }}</button>
        </div>
      </app-modal>

      <app-modal [open]="!!previewTarget()" (closed)="previewTarget.set(null)" [title]="app.t('معاينة نوع الضريبة', 'Tax Type Preview')" [subtitle]="previewTarget()?.code || ''" size="sm">
        @if (previewTarget(); as tx) {
          <div class="space-y-3 text-sm">
            <div class="p-3.5 rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between gap-2">
              <div>
                <div class="font-extrabold text-[#191B23] dark:text-[#E1E2ED]">{{ tx.nameAr }}</div>
                <div class="text-xs text-[#737686] mt-0.5">{{ tx.appliesTo }}</div>
              </div>
              <span class="font-data text-xl font-extrabold text-[#0057D9] dark:text-[#84CFFF]">{{ tx.rate }}%</span>
            </div>
            <div class="flex items-center justify-between p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
              <span class="text-xs text-[#737686]">{{ app.t('الحالة', 'Status') }}</span>
              <app-status-label [tone]="tx.active ? 'success' : 'neutral'" [label]="tx.active ? app.t('نشط', 'Active') : app.t('موقوف', 'Off')" />
            </div>
            @if (tx.isDefault) {
              <div class="p-2.5 rounded-lg bg-[#0057D9]/10 text-[#0057D9] dark:text-[#84CFFF] text-xs font-bold text-center">
                {{ app.t('محددة كضريبة افتراضية للنظام', 'Default system tax rate') }}
              </div>
            }
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="previewTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          @if (previewTarget(); as tx) {
            <button type="button" (click)="previewTarget.set(null); openEdit(tx)" [class]="btnPrimaryCls">
              <lucide-icon name="Edit3" [size]="14" />
              <span>{{ app.t('تعديل', 'Edit') }}</span>
            </button>
          }
        </div>
      </app-modal>
    </div>
  `,
})
export class TaxTypesComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly editingId = signal<string | null>(null);
  readonly confirmDelete = signal<TaxType | null>(null);
  readonly previewTarget = signal<TaxType | null>(null);

  readonly code = signal('');
  readonly nameAr = signal('');
  readonly rate = signal('0');
  readonly appliesTo = signal('');
  readonly isDefault = signal(false);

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

  readonly activeCount = computed(() => this.app.state().taxTypes.filter((t) => t.active).length);
  readonly pagedTaxes = computed(() => {
    const list = this.app.state().taxTypes;
    const size = this.pageSize();
    const maxPage = Math.max(1, Math.ceil(list.length / size));
    const p = Math.min(this.page(), maxPage);
    const start = (p - 1) * size;
    return list.slice(start, start + size);
  });

  openAdd(): void {
    this.editingId.set(null);
    this.code.set(`TAX-0${this.app.state().taxTypes.length + 1}`);
    this.nameAr.set('');
    this.rate.set(String(this.app.countryProfile().vatRate));
    this.appliesTo.set('');
    this.isDefault.set(false);
    this.open.set(true);
  }

  openEdit(tx: TaxType): void {
    this.editingId.set(tx.id);
    this.code.set(tx.code);
    this.nameAr.set(tx.nameAr);
    this.rate.set(String(tx.rate));
    this.appliesTo.set(tx.appliesTo);
    this.isDefault.set(Boolean(tx.isDefault));
    this.open.set(true);
  }

  toggleActive(id: string): void {
    this.app.updateState((prev) => ({
      ...prev,
      taxTypes: prev.taxTypes.map((tx) => (tx.id === id ? { ...tx, active: !tx.active } : tx)),
    }));
  }

  save(): void {
    if (!this.nameAr().trim()) return;
    const id = this.editingId();
    const makeDef = this.isDefault();
    const payload = {
      code: this.code().trim() || `TAX-0${this.app.state().taxTypes.length + 1}`,
      nameAr: this.nameAr().trim(),
      rate: Math.max(0, Number(this.rate()) || 0),
      appliesTo: this.appliesTo().trim(),
      isDefault: makeDef,
    };
    this.app.updateState(
      (prev) => {
        const base = makeDef ? prev.taxTypes.map((t) => ({ ...t, isDefault: false })) : prev.taxTypes;
        return {
          ...prev,
          taxTypes: id
            ? base.map((t) => (t.id === id ? { ...t, ...payload } : t))
            : [...base, { id: uid('tax'), ...payload, active: true }],
        };
      },
      { action: id ? 'تعديل ضريبة' : 'إضافة ضريبة', module: 'الضرائب', details: `${payload.nameAr} (${payload.rate}%)`, severity: 'info' }
    );
    this.app.notify(this.app.t(id ? 'تم تحديث الضريبة بنجاح' : 'تمت إضافة الضريبة بنجاح', id ? 'Tax updated' : 'Tax added'));
    this.open.set(false);
  }

  removeConfirmed(): void {
    const target = this.confirmDelete();
    if (!target) return;
    this.app.updateState(
      (prev) => ({ ...prev, taxTypes: prev.taxTypes.filter((t) => t.id !== target.id) }),
      { action: 'حذف ضريبة', module: 'الضرائب', details: target.nameAr, severity: 'warning' }
    );
    this.confirmDelete.set(null);
    this.app.notify(this.app.t('تم حذف الضريبة', 'Tax deleted'), 'info');
  }
}
