import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { Category } from '../../core/models/pharmacy.models';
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
  selector: 'app-categories',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, KpiCardComponent, ModalComponent, PageHeaderComponent, StatusLabelComponent, SearchLookupButtonComponent, PaginationComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('التصنيفات الدوائية والأقسام', 'Product Categories')"
        [subtitle]="app.t('إدارة أقسام الصيدلية ونسب الضرائب المرتبطة بكل تصنيف', 'Manage pharmacy departments and default tax rates')"
      >
        <div actions>
          <button type="button" (click)="openAdd()" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة تصنيف', 'Add Category') }}</span>
          </button>
        </div>
      </app-page-header>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <app-kpi-card [label]="app.t('إجمالي التصنيفات', 'Total Categories')" [value]="app.state().categories.length" icon="Tags" tone="blue" />
        <app-kpi-card [label]="app.t('تصنيفات نشطة', 'Active Categories')" [value]="activeCount()" icon="CheckCircle2" tone="green" />
        <app-kpi-card [label]="app.t('تصنيفات خاضعة للضريبة', 'Taxable Categories')" [value]="taxableCount()" icon="Percent" tone="amber" />
      </div>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="p-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-col sm:flex-row gap-3 justify-between">
          <div class="relative flex-1 max-w-md">
            <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
              <lucide-icon name="Search" [size]="15" class="flex items-center" />
            </span>
            <input
              type="text"
              [ngModel]="search()"
              (ngModelChange)="search.set($event); page.set(1)"
              [placeholder]="app.t('ابحث بالاسم أو الكود...', 'Search name or code...')"
              [class]="inputIconCls + ' pe-11'"
            />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="categoryLookupItems()"
                [title]="app.t('دليل البحث في التصنيفات', 'Browse Categories')"
                (picked)="search.set($event.label); page.set(1)"
              />
            </div>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الكود', 'Code') }}</th>
                <th [class]="tableThCls">{{ app.t('اسم التصنيف', 'Category Name') }}</th>
                <th [class]="tableThCls">{{ app.t('عدد الأصناف', 'Items Count') }}</th>
                <th [class]="tableThCls">{{ app.t('نسبة الضريبة', 'Tax Rate') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @if (filtered().length === 0) {
                <tr>
                  <td colspan="6" class="py-10 text-center text-sm text-[#737686]">
                    {{ app.t('لا توجد تصنيفات مطابقة للبحث', 'No matching categories found') }}
                  </td>
                </tr>
              } @else {
                @for (c of paged(); track c.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls + ' font-data text-xs font-bold text-[#0057D9] dark:text-[#60A5FA]'">{{ c.code }}</td>
                    <td [class]="tableTdCls">
                      <div class="font-semibold">{{ c.nameAr }}</div>
                      <div class="text-xs text-[#737686]">{{ c.nameEn }}</div>
                    </td>
                    <td [class]="tableTdCls + ' font-data font-bold'">{{ countMap().get(c.id) || 0 }}</td>
                    <td [class]="tableTdCls + ' font-data font-semibold'">
                      {{ c.taxRate === 0 ? app.t('معفى (0%)', 'Exempt (0%)') : c.taxRate + '%' }}
                    </td>
                    <td [class]="tableTdCls">
                      <button type="button" (click)="toggleActive(c.id)" class="cursor-pointer">
                        <app-status-label
                          [tone]="c.active ? 'success' : 'neutral'"
                          [label]="c.active ? app.t('نشط', 'Active') : app.t('موقوف', 'Off')"
                        />
                      </button>
                    </td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-1.5">
                        <button type="button" (click)="previewTarget.set(c)" [class]="iconBtnViewCls" [title]="app.t('معاينة', 'Preview')" [attr.aria-label]="app.t('معاينة', 'Preview')">
                          <lucide-icon name="Eye" [size]="15" />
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
        <app-pagination [totalItems]="filtered().length" [page]="page()" [pageSize]="pageSize()" (pageChange)="page.set($event)" (pageSizeChange)="pageSize.set($event)" />
      </div>

      <!-- Add / Edit Modal -->
      <app-modal
        [open]="open()"
        (closed)="open.set(false)"
        [title]="editingId() ? app.t('تعديل التصنيف', 'Edit Category') : app.t('إضافة تصنيف جديد', 'New Category')"
        size="sm"
      >
        <form id="cat-f" (ngSubmit)="save()" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('كود التصنيف', 'Category Code') }}</label>
            <input name="code" [ngModel]="code()" (ngModelChange)="code.set($event)" [class]="inputCls + ' font-data'" placeholder="CAT-01" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('الاسم بالعربية', 'Arabic Name') }}</label>
            <input required name="nameAr" [ngModel]="nameAr()" (ngModelChange)="nameAr.set($event)" [class]="inputCls" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('الاسم بالإنجليزية', 'English Name') }}</label>
            <input name="nameEn" [ngModel]="nameEn()" (ngModelChange)="nameEn.set($event)" [class]="inputCls" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('نسبة الضريبة %', 'Tax Rate %') }}</label>
            <input type="number" min="0" max="100" step="0.5" name="tax" [ngModel]="taxRate()" (ngModelChange)="taxRate.set($event)" [class]="inputCls + ' font-data'" />
          </div>
          <label class="flex items-center gap-2 text-sm font-medium pt-1 cursor-pointer">
            <input type="checkbox" name="active" [ngModel]="active()" (ngModelChange)="active.set($event)" class="rounded" />
            <span>{{ app.t('التصنيف نشط ومتاح في شاشة الأصناف', 'Active and available') }}</span>
          </label>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="cat-f" [class]="btnPrimaryCls">
            <lucide-icon name="Save" [size]="15" />
            <span>{{ app.t('حفظ البيانات', 'Save') }}</span>
          </button>
        </div>
      </app-modal>

      <!-- Delete Confirmation Modal -->
      <app-modal [open]="!!confirmDelete()" (closed)="confirmDelete.set(null)" [title]="app.t('تأكيد حذف التصنيف', 'Confirm Delete')" size="sm">
        @if (confirmDelete(); as target) {
          <p class="text-sm text-[#424654] dark:text-[#C3C6D7]">
            {{ app.t('هل أنت متأكد من حذف التصنيف', 'Are you sure you want to delete') }}
            <strong>{{ target.nameAr }}</strong>؟
          </p>
          @if ((countMap().get(target.id) || 0) > 0) {
            <p class="mt-2 text-xs font-semibold text-[#BA1A1A] dark:text-[#FFB4AB]">
              {{ app.t('تنبيه: يوجد أصناف مرتبطة بهذا التصنيف وسيظل سجلها محفوظاً.', 'Warning: Products are linked to this category.') }}
            </p>
          }
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmDelete.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="removeConfirmed()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete') }}</button>
        </div>
      </app-modal>

      <!-- Preview Modal -->
      <app-modal [open]="!!previewTarget()" (closed)="previewTarget.set(null)" [title]="app.t('معاينة التصنيف', 'Category Preview')" [subtitle]="previewTarget()?.code || ''" size="sm">
        @if (previewTarget(); as c) {
          <div class="space-y-3 text-sm">
            <div class="p-3.5 rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] flex items-start justify-between gap-2">
              <div>
                <div class="font-extrabold text-[#191B23] dark:text-[#E1E2ED]">{{ c.nameAr }}</div>
                <div class="text-xs text-[#737686] mt-0.5">{{ c.nameEn }}</div>
              </div>
              <app-status-label [tone]="c.active ? 'success' : 'neutral'" [label]="c.active ? app.t('نشط', 'Active') : app.t('موقوف', 'Off')" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[11px] text-[#737686]">{{ app.t('عدد الأصناف المرتبطة', 'Linked Items') }}</div>
                <div class="font-data font-bold text-base mt-0.5">{{ countMap().get(c.id) || 0 }}</div>
              </div>
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[11px] text-[#737686]">{{ app.t('نسبة الضريبة', 'Tax Rate') }}</div>
                <div class="font-data font-bold text-base text-[#0057D9] dark:text-[#84CFFF] mt-0.5">{{ c.taxRate === 0 ? app.t('معفى (0%)', 'Exempt (0%)') : c.taxRate + '%' }}</div>
              </div>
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
export class CategoriesComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  readonly search = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly editingId = signal<string | null>(null);
  readonly confirmDelete = signal<Category | null>(null);
  readonly previewTarget = signal<Category | null>(null);

  readonly code = signal('');
  readonly nameAr = signal('');
  readonly nameEn = signal('');
  readonly taxRate = signal('0');
  readonly active = signal(true);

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

  readonly countMap = computed(() => {
    const map = new Map<string, number>();
    for (const p of this.app.state().products) map.set(p.categoryId, (map.get(p.categoryId) || 0) + 1);
    return map;
  });

  readonly activeCount = computed(() => this.app.state().categories.filter((c) => c.active).length);
  readonly taxableCount = computed(() => this.app.state().categories.filter((c) => c.taxRate > 0).length);

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.app.state().categories.filter(
      (c) => !q || c.nameAr.toLowerCase().includes(q) || c.nameEn.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    );
  });
  readonly paged = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });

  readonly categoryLookupItems = computed<PickerItem[]>(() =>
    this.app.state().categories.map((c) => ({
      id: c.id,
      label: this.app.lang() === 'ar' ? c.nameAr : c.nameEn,
      sublabel: c.code,
      meta: `${c.taxRate}%`,
    }))
  );

  openAdd(): void {
    this.editingId.set(null);
    this.code.set(`CAT-0${this.app.state().categories.length + 1}`);
    this.nameAr.set('');
    this.nameEn.set('');
    this.taxRate.set('0');
    this.active.set(true);
    this.open.set(true);
  }

  openEdit(c: Category): void {
    this.editingId.set(c.id);
    this.code.set(c.code);
    this.nameAr.set(c.nameAr);
    this.nameEn.set(c.nameEn);
    this.taxRate.set(String(c.taxRate));
    this.active.set(c.active);
    this.open.set(true);
  }

  toggleActive(id: string): void {
    this.app.updateState((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === id ? { ...c, active: !c.active } : c)),
    }));
  }

  save(): void {
    const ar = this.nameAr().trim();
    if (!ar) return;
    const id = this.editingId();
    const payload = {
      code: this.code().trim() || `CAT-0${this.app.state().categories.length + 1}`,
      nameAr: ar,
      nameEn: this.nameEn().trim() || ar,
      taxRate: Math.max(0, Number(this.taxRate()) || 0),
      active: this.active(),
    };

    this.app.updateState(
      (prev) => ({
        ...prev,
        categories: id
          ? prev.categories.map((c) => (c.id === id ? { ...c, ...payload } : c))
          : [...prev.categories, { id: uid('cat'), ...payload }],
      }),
      {
        action: id ? 'تعديل تصنيف' : 'إضافة تصنيف',
        module: 'التصنيفات',
        details: `${payload.nameAr} (${payload.taxRate}%)`,
        severity: 'info',
      }
    );
    this.app.notify(this.app.t(id ? 'تم تحديث التصنيف بنجاح' : 'تمت إضافة التصنيف بنجاح', id ? 'Category updated' : 'Category added'));
    this.open.set(false);
  }

  removeConfirmed(): void {
    const target = this.confirmDelete();
    if (!target) return;
    this.app.updateState(
      (prev) => ({ ...prev, categories: prev.categories.filter((c) => c.id !== target.id) }),
      { action: 'حذف تصنيف', module: 'التصنيفات', details: target.nameAr, severity: 'warning' }
    );
    this.confirmDelete.set(null);
    this.app.notify(this.app.t('تم حذف التصنيف', 'Category deleted'), 'info');
  }
}
