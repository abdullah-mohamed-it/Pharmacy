import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { OfferItem } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { DatePickerComponent } from '../../shared/components/date-picker.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { PickerItem } from '../../shared/components/entity-picker.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import { formatMoney, uid } from '../../shared/utils/format';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  iconBtnDangerCls,
  iconBtnEditCls,
  iconBtnViewCls,
  inputCls,
  inputIconCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-offers',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, KpiCardComponent, ModalComponent, PageHeaderComponent, PaginationComponent, DatePickerComponent, StatusLabelComponent, SearchLookupButtonComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('العروض والتخفيضات الترويجية', 'Offers & Discounts')"
        [subtitle]="app.t('إنشاء وإدارة حملات الخصم الموسمية ونطاقات تطبيقها', 'Create and manage seasonal discounts and promo scopes')"
      >
        <div actions>
          <button type="button" (click)="openAdd()" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة عرض جديد', 'New Offer') }}</span>
          </button>
        </div>
      </app-page-header>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <app-kpi-card [label]="app.t('إجمالي العروض', 'Total Offers')" [value]="app.state().offers.length" icon="Tags" tone="blue" />
        <app-kpi-card [label]="app.t('عروض نشطة حالياً', 'Active Offers')" [value]="activeCount()" icon="Zap" tone="green" />
        <app-kpi-card [label]="app.t('عروض متوقفة', 'Paused Offers')" [value]="pausedCount()" icon="PauseCircle" tone="amber" />
      </div>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B]">
          <div class="relative max-w-md">
            <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
              <lucide-icon name="Search" [size]="15" class="flex items-center" />
            </span>
            <input
              type="text"
              [ngModel]="search()"
              (ngModelChange)="search.set($event)"
              [placeholder]="app.t('ابحث باسم العرض أو النطاق...', 'Search offer or scope...')"
              [class]="inputIconCls + ' pe-11'"
            />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="offerLookupItems()"
                [title]="app.t('دليل البحث في العروض', 'Browse Offers')"
                (picked)="search.set($event.label)"
              />
            </div>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('اسم العرض', 'Offer') }}</th>
                <th [class]="tableThCls">{{ app.t('نطاق التطبيق', 'Scope') }}</th>
                <th [class]="tableThCls">{{ app.t('قيمة الخصم', 'Discount') }}</th>
                <th [class]="tableThCls">{{ app.t('تاريخ الانتهاء', 'End Date') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (o of pagedOffers(); track o.id) {
                <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                  <td [class]="tableTdCls + ' font-semibold'">{{ o.nameAr }}</td>
                  <td [class]="tableTdCls">{{ o.scope }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">
                    {{ o.discountType === 'percent' ? o.discountValue + '%' : fmtMoney(o.discountValue) }}
                  </td>
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ o.endDate }}</td>
                  <td [class]="tableTdCls">
                    <button type="button" (click)="toggle(o.id)" class="cursor-pointer">
                      <app-status-label [tone]="o.active ? 'success' : 'neutral'" [label]="o.active ? app.t('نشط', 'Active') : app.t('متوقف', 'Paused')" />
                    </button>
                  </td>
                  <td [class]="tableTdCls">
                    <div class="flex items-center gap-1.5">
                      <button type="button" (click)="previewTarget.set(o)" [class]="iconBtnViewCls" [title]="app.t('معاينة', 'Preview')" [attr.aria-label]="app.t('معاينة', 'Preview')">
                        <lucide-icon name="Eye" [size]="15" />
                      </button>
                      <button type="button" (click)="openEdit(o)" [class]="iconBtnEditCls" [title]="app.t('تعديل', 'Edit')" [attr.aria-label]="app.t('تعديل', 'Edit')">
                        <lucide-icon name="Edit3" [size]="15" />
                      </button>
                      <button type="button" (click)="confirmDelete.set(o)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')" [attr.aria-label]="app.t('حذف', 'Delete')">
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
          [totalItems]="filtered().length"
          [page]="page()"
          [pageSize]="pageSize()"
          (pageChange)="page.set($event)"
          (pageSizeChange)="pageSize.set($event); page.set(1)"
        />
      </div>

      <app-modal [open]="open()" (closed)="open.set(false)" [title]="editingId() ? app.t('تعديل العرض الترويجي', 'Edit Offer') : app.t('إنشاء عرض ترويجي', 'Create Offer')" size="sm">
        <form id="off-form" (ngSubmit)="save()" class="space-y-3">
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('اسم العرض', 'Name') }}</label><input required name="name" [ngModel]="nameAr()" (ngModelChange)="nameAr.set($event)" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('نطاق التطبيق', 'Scope') }}</label><input required name="scope" [ngModel]="scope()" (ngModelChange)="scope.set($event)" [class]="inputCls" /></div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('نوع الخصم', 'Type') }}</label>
              <select name="dt" [ngModel]="discountType()" (ngModelChange)="discountType.set($event)" [class]="inputCls">
                <option value="percent">{{ app.t('نسبة %', 'Percent %') }}</option>
                <option value="fixed">{{ app.t('مبلغ ثابت', 'Fixed') }}</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('القيمة', 'Value') }}</label>
              <input type="number" min="1" required name="dv" [ngModel]="discountValue()" (ngModelChange)="discountValue.set($event)" [class]="inputCls + ' font-data'" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('تاريخ الانتهاء', 'End Date') }}</label>
            <app-date-picker [value]="endDate()" (valueChange)="endDate.set($event)" />
          </div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="off-form" [class]="btnPrimaryCls">
            <lucide-icon name="Save" [size]="15" />
            <span>{{ app.t('حفظ العرض', 'Save Offer') }}</span>
          </button>
        </div>
      </app-modal>

      <app-modal [open]="!!confirmDelete()" (closed)="confirmDelete.set(null)" [title]="app.t('تأكيد حذف العرض', 'Confirm Delete')" size="sm">
        @if (confirmDelete(); as target) {
          <p class="text-sm text-[#424654] dark:text-[#C3C6D7]">
            {{ app.t('هل أنت متأكد من حذف العرض', 'Delete offer') }} <strong>{{ target.nameAr }}</strong>؟
          </p>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmDelete.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="removeConfirmed()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete') }}</button>
        </div>
      </app-modal>

      <app-modal [open]="!!previewTarget()" (closed)="previewTarget.set(null)" [title]="app.t('معاينة العرض الترويجي', 'Offer Preview')" size="sm">
        @if (previewTarget(); as o) {
          <div class="space-y-3 text-sm">
            <div class="p-3.5 rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] flex items-start justify-between gap-2">
              <div>
                <div class="font-extrabold text-[#191B23] dark:text-[#E1E2ED]">{{ o.nameAr }}</div>
                <div class="text-xs text-[#737686] mt-0.5">{{ o.scope }}</div>
              </div>
              <app-status-label [tone]="o.active ? 'success' : 'neutral'" [label]="o.active ? app.t('نشط', 'Active') : app.t('متوقف', 'Paused')" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[11px] text-[#737686]">{{ app.t('قيمة الخصم', 'Discount') }}</div>
                <div class="font-data font-bold text-base text-[#0057D9] dark:text-[#84CFFF] mt-0.5">
                  {{ o.discountType === 'percent' ? o.discountValue + '%' : fmtMoney(o.discountValue) }}
                </div>
              </div>
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[11px] text-[#737686]">{{ app.t('تاريخ الانتهاء', 'End Date') }}</div>
                <div class="font-data font-bold text-base mt-0.5">{{ o.endDate }}</div>
              </div>
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="previewTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          @if (previewTarget(); as o) {
            <button type="button" (click)="previewTarget.set(null); openEdit(o)" [class]="btnPrimaryCls">
              <lucide-icon name="Edit3" [size]="14" />
              <span>{{ app.t('تعديل', 'Edit') }}</span>
            </button>
          }
        </div>
      </app-modal>
    </div>
  `,
})
export class OffersComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  readonly search = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly editingId = signal<string | null>(null);
  readonly confirmDelete = signal<OfferItem | null>(null);
  readonly previewTarget = signal<OfferItem | null>(null);

  readonly nameAr = signal('');
  readonly scope = signal('');
  readonly discountType = signal<'percent' | 'fixed'>('percent');
  readonly discountValue = signal('10');
  readonly endDate = signal('2027-01-31');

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
  readonly inputIconCls = inputIconCls;

  readonly activeCount = computed(() => this.app.state().offers.filter((o) => o.active).length);
  readonly pausedCount = computed(() => this.app.state().offers.filter((o) => !o.active).length);
  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.app.state().offers.filter((o) => !q || o.nameAr.toLowerCase().includes(q) || o.scope.toLowerCase().includes(q));
  });

  readonly pagedOffers = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });

  readonly offerLookupItems = computed<PickerItem[]>(() =>
    this.app.state().offers.map((o) => ({
      id: o.id,
      label: o.nameAr,
      sublabel: o.scope,
      badge: o.active ? this.app.t('نشط', 'Active') : this.app.t('متوقف', 'Paused'),
      meta: o.discountType === 'percent' ? `${o.discountValue}%` : this.fmtMoney(o.discountValue),
    }))
  );

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  openAdd(): void {
    this.editingId.set(null);
    this.nameAr.set('');
    this.scope.set('');
    this.discountType.set('percent');
    this.discountValue.set('10');
    this.endDate.set('2027-01-31');
    this.open.set(true);
  }

  openEdit(o: OfferItem): void {
    this.editingId.set(o.id);
    this.nameAr.set(o.nameAr);
    this.scope.set(o.scope);
    this.discountType.set(o.discountType);
    this.discountValue.set(String(o.discountValue));
    this.endDate.set(o.endDate);
    this.open.set(true);
  }

  toggle(id: string): void {
    this.app.updateState((prev) => ({
      ...prev,
      offers: prev.offers.map((x) => (x.id === id ? { ...x, active: !x.active } : x)),
    }));
  }

  save(): void {
    if (!this.nameAr().trim()) return;
    const id = this.editingId();
    const payload = {
      nameAr: this.nameAr().trim(),
      scope: this.scope().trim(),
      discountType: this.discountType(),
      discountValue: Math.max(0.5, parseFloat(this.discountValue()) || 10),
      endDate: this.endDate(),
    };
    this.app.updateState(
      (prev) => ({
        ...prev,
        offers: id
          ? prev.offers.map((o) => (o.id === id ? { ...o, ...payload } : o))
          : [{ id: uid('off'), ...payload, active: true }, ...prev.offers],
      }),
      { action: id ? 'تعديل عرض ترويجي' : 'إضافة عرض ترويجي', module: 'العروض', details: payload.nameAr, severity: 'info' }
    );
    this.app.notify(this.app.t(id ? 'تم تحديث العرض بنجاح' : 'تمت إضافة العرض بنجاح', id ? 'Offer updated' : 'Offer added'));
    this.open.set(false);
  }

  removeConfirmed(): void {
    const target = this.confirmDelete();
    if (!target) return;
    this.app.updateState(
      (prev) => ({ ...prev, offers: prev.offers.filter((o) => o.id !== target.id) }),
      { action: 'حذف عرض ترويجي', module: 'العروض', details: target.nameAr, severity: 'warning' }
    );
    this.confirmDelete.set(null);
    this.app.notify(this.app.t('تم حذف العرض', 'Offer deleted'), 'info');
  }
}
