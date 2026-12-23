import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { ActiveIngredient } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { PickerItem } from '../../shared/components/entity-picker.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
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
  selector: 'app-active-ingredients',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, KpiCardComponent, ModalComponent, PageHeaderComponent, StatusLabelComponent, SearchLookupButtonComponent, PaginationComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('دليل المواد الفعالة والبدائل', 'Active Ingredients Directory')"
        [subtitle]="app.t('مرجع الأسماء العلمية والتصنيفات العلاجية وفئات الحمل والبدائل', 'Scientific names, therapeutic classes, pregnancy categories, and alternatives')"
      >
        <div actions>
          <button type="button" (click)="openAdd()" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة مادة فعالة', 'Add Ingredient') }}</span>
          </button>
        </div>
      </app-page-header>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <app-kpi-card [label]="app.t('إجمالي المواد الفعالة', 'Total Ingredients')" [value]="app.state().activeIngredients.length" icon="FlaskConical" tone="blue" />
        <app-kpi-card [label]="app.t('إجمالي البدائل المسجلة', 'Total Alternatives')" [value]="totalAlts()" icon="Layers" tone="green" />
        <app-kpi-card [label]="app.t('مواد عالية التحذير (D/X)', 'High Caution (D/X)')" [value]="highCautionCount()" icon="AlertTriangle" [tone]="highCautionCount() > 0 ? 'red' : 'green'" />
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
              [placeholder]="app.t('ابحث بالمادة الفعالة أو التصنيف العلاجي...', 'Search ingredient or class...')"
              [class]="inputIconCls + ' pe-11'"
            />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="ingredientLookupItems()"
                [title]="app.t('دليل البحث في المواد الفعالة', 'Browse Active Ingredients')"
                (picked)="search.set($event.label); page.set(1)"
              />
            </div>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('المادة الفعالة', 'Active Ingredient') }}</th>
                <th [class]="tableThCls">{{ app.t('التصنيف العلاجي', 'Therapeutic Class') }}</th>
                <th [class]="tableThCls">{{ app.t('عدد البدائل', 'Alternatives') }}</th>
                <th [class]="tableThCls">{{ app.t('فئة الحمل', 'Pregnancy Cat.') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @if (filtered().length === 0) {
                <tr>
                  <td colspan="6" class="py-10 text-center text-sm text-[#737686]">
                    {{ app.t('لا توجد مواد فعالة مطابقة للبحث', 'No matching ingredients found') }}
                  </td>
                </tr>
              } @else {
                @for (ing of paged(); track ing.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls + ' font-semibold font-data text-xs sm:text-sm'">{{ ing.name }}</td>
                    <td [class]="tableTdCls">{{ ing.therapeuticClass }}</td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ ing.alternativesCount }}</td>
                    <td [class]="tableTdCls">
                      <app-status-label
                        [tone]="ing.pregnancyCategory === 'D' || ing.pregnancyCategory === 'X' ? 'danger' : ing.pregnancyCategory === 'C' ? 'warning' : 'info'"
                        [label]="app.t('فئة', 'Cat') + ' ' + ing.pregnancyCategory"
                      />
                    </td>
                    <td [class]="tableTdCls">
                      <button type="button" (click)="toggleActive(ing.id)" class="cursor-pointer">
                        <app-status-label
                          [tone]="ing.active ? 'success' : 'neutral'"
                          [label]="ing.active ? app.t('نشط', 'Active') : app.t('موقوف', 'Off')"
                        />
                      </button>
                    </td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-1.5">
                        <button type="button" (click)="previewTarget.set(ing)" [class]="iconBtnViewCls" [title]="app.t('معاينة', 'Preview')" [attr.aria-label]="app.t('معاينة', 'Preview')">
                          <lucide-icon name="Eye" [size]="15" />
                        </button>
                        <button type="button" (click)="openEdit(ing)" [class]="iconBtnEditCls" [title]="app.t('تعديل', 'Edit')" [attr.aria-label]="app.t('تعديل', 'Edit')">
                          <lucide-icon name="Edit3" [size]="15" />
                        </button>
                        <button type="button" (click)="confirmDelete.set(ing)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')" [attr.aria-label]="app.t('حذف', 'Delete')">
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

      <app-modal
        [open]="open()"
        (closed)="open.set(false)"
        [title]="editingId() ? app.t('تعديل المادة الفعالة', 'Edit Ingredient') : app.t('إضافة مادة فعالة', 'Add Active Ingredient')"
        size="sm"
      >
        <form id="ing-f" (ngSubmit)="save()" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('الاسم العلمي', 'Scientific Name') }}</label>
            <input required name="name" [ngModel]="name()" (ngModelChange)="name.set($event)" [class]="inputCls" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('التصنيف العلاجي', 'Therapeutic Class') }}</label>
            <input required name="tc" [ngModel]="therapeuticClass()" (ngModelChange)="therapeuticClass.set($event)" [class]="inputCls" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('فئة الحمل', 'Pregnancy Cat.') }}</label>
              <select name="preg" [ngModel]="pregnancyCategory()" (ngModelChange)="pregnancyCategory.set($event)" [class]="inputCls">
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
                <option value="D">D</option>
                <option value="X">X</option>
                <option value="N/A">N/A</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('عدد البدائل', 'Alternatives') }}</label>
              <input type="number" min="0" name="alt" [ngModel]="alternativesCount()" (ngModelChange)="alternativesCount.set($event)" [class]="inputCls + ' font-data'" />
            </div>
          </div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="ing-f" [class]="btnPrimaryCls">
            <lucide-icon name="Save" [size]="15" />
            <span>{{ app.t('حفظ البيانات', 'Save') }}</span>
          </button>
        </div>
      </app-modal>

      <app-modal [open]="!!confirmDelete()" (closed)="confirmDelete.set(null)" [title]="app.t('تأكيد الحذف', 'Confirm Delete')" size="sm">
        @if (confirmDelete(); as target) {
          <p class="text-sm text-[#424654] dark:text-[#C3C6D7]">
            {{ app.t('هل أنت متأكد من حذف المادة الفعالة', 'Are you sure you want to delete') }}
            <strong>{{ target.name }}</strong>؟
          </p>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmDelete.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="removeConfirmed()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete') }}</button>
        </div>
      </app-modal>

      <app-modal [open]="!!previewTarget()" (closed)="previewTarget.set(null)" [title]="app.t('معاينة المادة الفعالة', 'Ingredient Preview')" size="sm">
        @if (previewTarget(); as ing) {
          <div class="space-y-3 text-sm">
            <div class="p-3.5 rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] flex items-start justify-between gap-2">
              <div>
                <div class="font-extrabold font-data text-[#191B23] dark:text-[#E1E2ED]">{{ ing.name }}</div>
                <div class="text-xs text-[#737686] mt-0.5">{{ ing.therapeuticClass }}</div>
              </div>
              <app-status-label [tone]="ing.active ? 'success' : 'neutral'" [label]="ing.active ? app.t('نشط', 'Active') : app.t('موقوف', 'Off')" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[11px] text-[#737686]">{{ app.t('فئة الحمل', 'Pregnancy Cat.') }}</div>
                <div class="mt-1">
                  <app-status-label
                    [tone]="ing.pregnancyCategory === 'D' || ing.pregnancyCategory === 'X' ? 'danger' : ing.pregnancyCategory === 'C' ? 'warning' : 'info'"
                    [label]="app.t('فئة', 'Cat') + ' ' + ing.pregnancyCategory"
                  />
                </div>
              </div>
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[11px] text-[#737686]">{{ app.t('عدد البدائل المسجلة', 'Alternatives') }}</div>
                <div class="font-data font-bold text-base mt-0.5">{{ ing.alternativesCount }}</div>
              </div>
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="previewTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          @if (previewTarget(); as ing) {
            <button type="button" (click)="previewTarget.set(null); openEdit(ing)" [class]="btnPrimaryCls">
              <lucide-icon name="Edit3" [size]="14" />
              <span>{{ app.t('تعديل', 'Edit') }}</span>
            </button>
          }
        </div>
      </app-modal>
    </div>
  `,
})
export class ActiveIngredientsComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  readonly search = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly editingId = signal<string | null>(null);
  readonly confirmDelete = signal<ActiveIngredient | null>(null);
  readonly previewTarget = signal<ActiveIngredient | null>(null);

  readonly name = signal('');
  readonly therapeuticClass = signal('');
  readonly alternativesCount = signal('5');
  readonly pregnancyCategory = signal<ActiveIngredient['pregnancyCategory']>('B');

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

  readonly totalAlts = computed(() =>
    this.app.state().activeIngredients.reduce((a, i) => a + i.alternativesCount, 0)
  );
  readonly highCautionCount = computed(() =>
    this.app.state().activeIngredients.filter((i) => i.pregnancyCategory === 'D' || i.pregnancyCategory === 'X').length
  );

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.app.state().activeIngredients.filter(
      (i) => !q || i.name.toLowerCase().includes(q) || i.therapeuticClass.toLowerCase().includes(q)
    );
  });
  readonly paged = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });

  readonly ingredientLookupItems = computed<PickerItem[]>(() =>
    this.app.state().activeIngredients.map((i) => ({
      id: i.id,
      label: i.name,
      sublabel: i.therapeuticClass,
      badge: `${this.app.t('فئة الحمل', 'Cat')} ${i.pregnancyCategory}`,
      meta: `${i.alternativesCount} ${this.app.t('بديل', 'alts')}`,
    }))
  );

  openAdd(): void {
    this.editingId.set(null);
    this.name.set('');
    this.therapeuticClass.set('');
    this.alternativesCount.set('5');
    this.pregnancyCategory.set('B');
    this.open.set(true);
  }

  openEdit(ing: ActiveIngredient): void {
    this.editingId.set(ing.id);
    this.name.set(ing.name);
    this.therapeuticClass.set(ing.therapeuticClass);
    this.alternativesCount.set(String(ing.alternativesCount));
    this.pregnancyCategory.set(ing.pregnancyCategory);
    this.open.set(true);
  }

  toggleActive(id: string): void {
    this.app.updateState((prev) => ({
      ...prev,
      activeIngredients: prev.activeIngredients.map((i) => (i.id === id ? { ...i, active: !i.active } : i)),
    }));
  }

  save(): void {
    if (!this.name().trim()) return;
    const id = this.editingId();
    const payload = {
      name: this.name().trim(),
      therapeuticClass: this.therapeuticClass().trim(),
      pregnancyCategory: this.pregnancyCategory(),
      alternativesCount: Math.max(0, Number(this.alternativesCount()) || 0),
    };
    this.app.updateState(
      (prev) => ({
        ...prev,
        activeIngredients: id
          ? prev.activeIngredients.map((i) => (i.id === id ? { ...i, ...payload } : i))
          : [...prev.activeIngredients, { id: uid('ing'), ...payload, active: true }],
      }),
      { action: id ? 'تعديل مادة فعالة' : 'إضافة مادة فعالة', module: 'المواد الفعالة', details: payload.name, severity: 'info' }
    );
    this.app.notify(this.app.t(id ? 'تم تحديث المادة الفعالة' : 'تمت إضافة المادة الفعالة', id ? 'Ingredient updated' : 'Ingredient added'));
    this.open.set(false);
  }

  removeConfirmed(): void {
    const target = this.confirmDelete();
    if (!target) return;
    this.app.updateState(
      (prev) => ({ ...prev, activeIngredients: prev.activeIngredients.filter((i) => i.id !== target.id) }),
      { action: 'حذف مادة فعالة', module: 'المواد الفعالة', details: target.name, severity: 'warning' }
    );
    this.confirmDelete.set(null);
    this.app.notify(this.app.t('تم حذف المادة الفعالة', 'Ingredient deleted'), 'info');
  }
}
