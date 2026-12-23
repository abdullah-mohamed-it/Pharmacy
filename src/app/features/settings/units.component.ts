import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { UnitItem } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { PickerItem } from '../../shared/components/entity-picker.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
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
  inputIconCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-units',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, KpiCardComponent, ModalComponent, PageHeaderComponent, PaginationComponent, StatusLabelComponent, SearchLookupButtonComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('إدارة وحدات القياس والتجزئة', 'Measurement Units')"
        [subtitle]="app.t('تعريف وحدات البيع والشراء كالعلبة والشريط والكرتونة', 'Manage selling and purchasing units such as box, strip, or carton')"
      >
        <div actions>
          <button type="button" (click)="openAdd()" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة وحدة', 'Add Unit') }}</span>
          </button>
        </div>
      </app-page-header>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <app-kpi-card [label]="app.t('إجمالي الوحدات', 'Total Units')" [value]="app.state().units.length" icon="Ruler" tone="blue" />
        <app-kpi-card [label]="app.t('تقبل التجزئة', 'Allows Sub-unit')" [value]="subUnitCount()" icon="Boxes" tone="green" />
        <app-kpi-card [label]="app.t('وحدات نشطة', 'Active Units')" [value]="activeCount()" icon="CheckCircle2" tone="slate" />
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
              (ngModelChange)="search.set($event); page.set(1)"
              [placeholder]="app.t('ابحث بالاسم أو الرمز...', 'Search unit or symbol...')"
              [class]="inputIconCls + ' pe-11'"
            />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="unitLookupItems()"
                [title]="app.t('دليل البحث في الوحدات', 'Browse Units')"
                (picked)="search.set($event.label)"
              />
            </div>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الكود', 'Code') }}</th>
                <th [class]="tableThCls">{{ app.t('اسم الوحدة', 'Name') }}</th>
                <th [class]="tableThCls">{{ app.t('الرمز', 'Symbol') }}</th>
                <th [class]="tableThCls">{{ app.t('تقبل التجزئة', 'Sub-unit') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (u of paged(); track u.id) {
                <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                  <td [class]="tableTdCls + ' font-data text-xs font-bold text-[#0057D9] dark:text-[#60A5FA]'">{{ u.code }}</td>
                  <td [class]="tableTdCls + ' font-semibold'">{{ u.nameAr }}</td>
                  <td [class]="tableTdCls + ' font-data'">{{ u.symbol }}</td>
                  <td [class]="tableTdCls">
                    <app-status-label [tone]="u.allowsSubUnit ? 'info' : 'neutral'" [label]="u.allowsSubUnit ? app.t('نعم', 'Yes') : app.t('لا', 'No')" />
                  </td>
                  <td [class]="tableTdCls">
                    <button type="button" (click)="toggleActive(u.id)" class="cursor-pointer">
                      <app-status-label [tone]="u.active ? 'success' : 'neutral'" [label]="u.active ? app.t('نشط', 'Active') : app.t('معطل', 'Off')" />
                    </button>
                  </td>
                  <td [class]="tableTdCls">
                    <div class="flex items-center gap-1.5">
                      <button type="button" (click)="previewTarget.set(u)" [class]="iconBtnViewCls" [title]="app.t('معاينة', 'Preview')" [attr.aria-label]="app.t('معاينة', 'Preview')">
                        <lucide-icon name="Eye" [size]="15" />
                      </button>
                      <button type="button" (click)="openEdit(u)" [class]="iconBtnEditCls" [title]="app.t('تعديل', 'Edit')" [attr.aria-label]="app.t('تعديل', 'Edit')">
                        <lucide-icon name="Edit3" [size]="15" />
                      </button>
                      <button type="button" (click)="confirmDelete.set(u)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')" [attr.aria-label]="app.t('حذف', 'Delete')">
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
          (pageSizeChange)="pageSize.set($event)"
        />
      </div>

      <app-modal [open]="open()" (closed)="open.set(false)" [title]="editingId() ? app.t('تعديل الوحدة', 'Edit Unit') : app.t('إضافة وحدة جديدة', 'Add Unit')" size="sm">
        <form id="unit-f" (ngSubmit)="save()" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('اسم الوحدة', 'Unit Name') }}</label>
            <input required name="nameAr" [ngModel]="nameAr()" (ngModelChange)="nameAr.set($event)" placeholder="كرتونة" [class]="inputCls" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('الرمز المختصر', 'Symbol') }}</label>
            <input name="symbol" [ngModel]="symbol()" (ngModelChange)="symbol.set($event)" placeholder="Ctn" [class]="inputCls + ' font-data'" />
          </div>
          <label class="flex items-center gap-2 text-sm font-medium pt-1 cursor-pointer">
            <input type="checkbox" name="sub" [ngModel]="allowsSubUnit()" (ngModelChange)="allowsSubUnit.set($event)" />
            <span>{{ app.t('تسمح بالتجزئة لوحدات أصغر (شريط / قرص)', 'Allows sub-unit breakdown') }}</span>
          </label>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="unit-f" [class]="btnPrimaryCls">
            <lucide-icon name="Save" [size]="15" />
            <span>{{ app.t('حفظ', 'Save') }}</span>
          </button>
        </div>
      </app-modal>

      <app-modal [open]="!!confirmDelete()" (closed)="confirmDelete.set(null)" [title]="app.t('تأكيد الحذف', 'Confirm Delete')" size="sm">
        @if (confirmDelete(); as target) {
          <p class="text-sm text-[#424654] dark:text-[#C3C6D7]">
            {{ app.t('هل أنت متأكد من حذف الوحدة', 'Delete unit') }} <strong>{{ target.nameAr }}</strong>؟
          </p>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmDelete.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="removeConfirmed()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete') }}</button>
        </div>
      </app-modal>

      <app-modal [open]="!!previewTarget()" (closed)="previewTarget.set(null)" [title]="app.t('معاينة وحدة القياس', 'Unit Preview')" [subtitle]="previewTarget()?.code || ''" size="sm">
        @if (previewTarget(); as u) {
          <div class="space-y-3 text-sm">
            <div class="p-3.5 rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between gap-2">
              <div>
                <div class="font-extrabold text-[#191B23] dark:text-[#E1E2ED]">{{ u.nameAr }}</div>
                <div class="text-xs font-data text-[#737686] mt-0.5">{{ u.symbol }}</div>
              </div>
              <app-status-label [tone]="u.active ? 'success' : 'neutral'" [label]="u.active ? app.t('نشط', 'Active') : app.t('معطل', 'Off')" />
            </div>
            <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between">
              <span class="text-xs text-[#737686]">{{ app.t('تقبل التجزئة لوحدات أصغر', 'Allows Sub-unit') }}</span>
              <app-status-label [tone]="u.allowsSubUnit ? 'info' : 'neutral'" [label]="u.allowsSubUnit ? app.t('نعم', 'Yes') : app.t('لا', 'No')" />
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="previewTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          @if (previewTarget(); as u) {
            <button type="button" (click)="previewTarget.set(null); openEdit(u)" [class]="btnPrimaryCls">
              <lucide-icon name="Edit3" [size]="14" />
              <span>{{ app.t('تعديل', 'Edit') }}</span>
            </button>
          }
        </div>
      </app-modal>
    </div>
  `,
})
export class UnitsComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  readonly search = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly editingId = signal<string | null>(null);
  readonly confirmDelete = signal<UnitItem | null>(null);
  readonly previewTarget = signal<UnitItem | null>(null);

  readonly nameAr = signal('');
  readonly symbol = signal('');
  readonly allowsSubUnit = signal(false);

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly inputIconCls = inputIconCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly btnDangerCls = btnDangerCls;
  readonly iconBtnViewCls = iconBtnViewCls;
  readonly iconBtnEditCls = iconBtnEditCls;
  readonly iconBtnDangerCls = iconBtnDangerCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;

  readonly subUnitCount = computed(() => this.app.state().units.filter((u) => u.allowsSubUnit).length);
  readonly activeCount = computed(() => this.app.state().units.filter((u) => u.active).length);
  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.app.state().units.filter((u) => !q || u.nameAr.toLowerCase().includes(q) || u.symbol.toLowerCase().includes(q) || u.code.toLowerCase().includes(q));
  });
  readonly paged = computed(() => {
    const list = this.filtered();
    const size = this.pageSize();
    const maxPage = Math.max(1, Math.ceil(list.length / size));
    const p = Math.min(this.page(), maxPage);
    const start = (p - 1) * size;
    return list.slice(start, start + size);
  });

  readonly unitLookupItems = computed<PickerItem[]>(() =>
    this.app.state().units.map((u) => ({
      id: u.id,
      label: u.nameAr,
      sublabel: u.code,
      meta: u.symbol,
    }))
  );

  openAdd(): void {
    this.editingId.set(null);
    this.nameAr.set('');
    this.symbol.set('');
    this.allowsSubUnit.set(false);
    this.open.set(true);
  }

  openEdit(u: UnitItem): void {
    this.editingId.set(u.id);
    this.nameAr.set(u.nameAr);
    this.symbol.set(u.symbol);
    this.allowsSubUnit.set(u.allowsSubUnit);
    this.open.set(true);
  }

  toggleActive(id: string): void {
    this.app.updateState((prev) => ({
      ...prev,
      units: prev.units.map((u) => (u.id === id ? { ...u, active: !u.active } : u)),
    }));
  }

  save(): void {
    if (!this.nameAr().trim()) return;
    const id = this.editingId();
    const payload = {
      nameAr: this.nameAr().trim(),
      symbol: this.symbol().trim() || 'Unit',
      allowsSubUnit: this.allowsSubUnit(),
    };
    this.app.updateState(
      (prev) => ({
        ...prev,
        units: id
          ? prev.units.map((u) => (u.id === id ? { ...u, ...payload } : u))
          : [...prev.units, { id: uid('u'), code: `U-0${prev.units.length + 1}`, ...payload, active: true }],
      }),
      { action: id ? 'تعديل وحدة قياس' : 'إضافة وحدة قياس', module: 'الوحدات', details: payload.nameAr, severity: 'info' }
    );
    this.app.notify(this.app.t(id ? 'تم تحديث الوحدة بنجاح' : 'تمت إضافة الوحدة بنجاح', id ? 'Unit updated' : 'Unit added'));
    this.open.set(false);
  }

  removeConfirmed(): void {
    const target = this.confirmDelete();
    if (!target) return;
    this.app.updateState(
      (prev) => ({ ...prev, units: prev.units.filter((u) => u.id !== target.id) }),
      { action: 'حذف وحدة قياس', module: 'الوحدات', details: target.nameAr, severity: 'warning' }
    );
    this.confirmDelete.set(null);
    this.app.notify(this.app.t('تم حذف الوحدة', 'Unit deleted'), 'info');
  }
}
