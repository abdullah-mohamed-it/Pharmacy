import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { Shelf } from '../../core/models/pharmacy.models';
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
  selector: 'app-shelves',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, KpiCardComponent, ModalComponent, PageHeaderComponent, StatusLabelComponent, SearchLookupButtonComponent, PaginationComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('إدارة الرفوف ومواقع التخزين', 'Shelves & Locations')"
        [subtitle]="app.t('تنظيم مواقع الأدوية وسعات الرفوف لتسهيل الصرف والجرد', 'Organize medicine locations and shelf capacities')"
      >
        <div actions>
          <button type="button" (click)="openAdd()" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة رف', 'Add Shelf') }}</span>
          </button>
        </div>
      </app-page-header>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <app-kpi-card [label]="app.t('إجمالي الرفوف', 'Total Shelves')" [value]="app.state().shelves.length" icon="Layers" tone="blue" />
        <app-kpi-card [label]="app.t('إجمالي السعة الاستيعابية', 'Total Capacity')" [value]="totalCapacity()" icon="Boxes" tone="slate" />
        <app-kpi-card [label]="app.t('الأصناف المرتبطة', 'Linked Products')" [value]="totalLinked()" icon="Package" tone="green" />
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
              [placeholder]="app.t('ابحث بكود الرف أو الاسم أو الموقع...', 'Search code, name, or location...')"
              [class]="inputIconCls + ' pe-11'"
            />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="shelfLookupItems()"
                [title]="app.t('دليل البحث في الرفوف والمواقع', 'Browse Shelves')"
                (picked)="search.set($event.label); page.set(1)"
              />
            </div>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('كود الرف', 'Code') }}</th>
                <th [class]="tableThCls">{{ app.t('اسم الرف / القسم', 'Shelf Name') }}</th>
                <th [class]="tableThCls">{{ app.t('الموقع', 'Location') }}</th>
                <th [class]="tableThCls">{{ app.t('الإشغال', 'Utilization') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @if (filtered().length === 0) {
                <tr>
                  <td colspan="6" class="py-10 text-center text-sm text-[#737686]">
                    {{ app.t('لا توجد رفوف مطابقة للبحث', 'No matching shelves found') }}
                  </td>
                </tr>
              } @else {
                @for (s of paged(); track s.id) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                    <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">{{ s.code }}</td>
                    <td [class]="tableTdCls + ' font-semibold'">{{ s.nameAr }}</td>
                    <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ s.location }}</td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-2">
                        <span class="font-data text-xs font-bold">{{ countMap().get(s.id) || 0 }} / {{ s.capacity }}</span>
                        <div class="w-20 h-1.5 rounded-full bg-[#EDEDF8] dark:bg-[#272C3B] overflow-hidden">
                          <div class="h-full rounded-full bg-[#0057D9]" [style.width.%]="utilPct(s)"></div>
                        </div>
                      </div>
                    </td>
                    <td [class]="tableTdCls">
                      <button type="button" (click)="toggleActive(s.id)" class="cursor-pointer">
                        <app-status-label
                          [tone]="s.active ? 'success' : 'neutral'"
                          [label]="s.active ? app.t('نشط', 'Active') : app.t('معطل', 'Off')"
                        />
                      </button>
                    </td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-1.5">
                        <button type="button" (click)="previewTarget.set(s)" [class]="iconBtnViewCls" [title]="app.t('معاينة', 'Preview')" [attr.aria-label]="app.t('معاينة', 'Preview')">
                          <lucide-icon name="Eye" [size]="15" />
                        </button>
                        <button type="button" (click)="openEdit(s)" [class]="iconBtnEditCls" [title]="app.t('تعديل', 'Edit')" [attr.aria-label]="app.t('تعديل', 'Edit')">
                          <lucide-icon name="Edit3" [size]="15" />
                        </button>
                        <button type="button" (click)="confirmDelete.set(s)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')" [attr.aria-label]="app.t('حذف', 'Delete')">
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
        [title]="editingId() ? app.t('تعديل بيانات الرف', 'Edit Shelf') : app.t('إضافة رف جديد', 'Add Shelf')"
        size="sm"
      >
        <form id="sh-f" (ngSubmit)="save()" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('كود الرف', 'Shelf Code') }}</label>
            <input required name="code" [ngModel]="code()" (ngModelChange)="code.set($event)" placeholder="SH-E1" [class]="inputCls + ' font-data'" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('اسم الرف', 'Name') }}</label>
            <input required name="nameAr" [ngModel]="nameAr()" (ngModelChange)="nameAr.set($event)" [class]="inputCls" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('الموقع داخل الصيدلية', 'Location') }}</label>
            <input required name="location" [ngModel]="location()" (ngModelChange)="location.set($event)" [class]="inputCls" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('السعة الاستيعابية', 'Capacity') }}</label>
            <input type="number" min="1" name="capacity" [ngModel]="capacity()" (ngModelChange)="capacity.set($event)" [class]="inputCls + ' font-data'" />
          </div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="sh-f" [class]="btnPrimaryCls">
            <lucide-icon name="Save" [size]="15" />
            <span>{{ app.t('حفظ البيانات', 'Save') }}</span>
          </button>
        </div>
      </app-modal>

      <app-modal [open]="!!confirmDelete()" (closed)="confirmDelete.set(null)" [title]="app.t('تأكيد حذف الرف', 'Confirm Delete')" size="sm">
        @if (confirmDelete(); as target) {
          <p class="text-sm text-[#424654] dark:text-[#C3C6D7]">
            {{ app.t('هل أنت متأكد من حذف الرف', 'Are you sure you want to delete shelf') }}
            <strong>{{ target.nameAr }} ({{ target.code }})</strong>؟
          </p>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmDelete.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="removeConfirmed()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete') }}</button>
        </div>
      </app-modal>

      <app-modal [open]="!!previewTarget()" (closed)="previewTarget.set(null)" [title]="app.t('معاينة الرف', 'Shelf Preview')" [subtitle]="previewTarget()?.code || ''" size="sm">
        @if (previewTarget(); as s) {
          <div class="space-y-3 text-sm">
            <div class="p-3.5 rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] flex items-start justify-between gap-2">
              <div>
                <div class="font-extrabold text-[#191B23] dark:text-[#E1E2ED]">{{ s.nameAr }}</div>
                <div class="text-xs text-[#737686] mt-0.5">{{ s.location }}</div>
              </div>
              <app-status-label [tone]="s.active ? 'success' : 'neutral'" [label]="s.active ? app.t('نشط', 'Active') : app.t('معطل', 'Off')" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[11px] text-[#737686]">{{ app.t('الأصناف المرتبطة', 'Linked Items') }}</div>
                <div class="font-data font-bold text-base mt-0.5">{{ countMap().get(s.id) || 0 }}</div>
              </div>
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[11px] text-[#737686]">{{ app.t('السعة الاستيعابية', 'Capacity') }}</div>
                <div class="font-data font-bold text-base mt-0.5">{{ s.capacity }}</div>
              </div>
            </div>
            <div class="space-y-1">
              <div class="flex items-center justify-between text-xs">
                <span class="text-[#737686]">{{ app.t('نسبة الإشغال', 'Utilization') }}</span>
                <span class="font-data font-bold text-[#0057D9] dark:text-[#84CFFF]">{{ utilPct(s) }}%</span>
              </div>
              <div class="w-full h-2 rounded-full bg-[#EDEDF8] dark:bg-[#272C3B] overflow-hidden">
                <div class="h-full rounded-full bg-[#0057D9]" [style.width.%]="utilPct(s)"></div>
              </div>
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="previewTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          @if (previewTarget(); as s) {
            <button type="button" (click)="previewTarget.set(null); openEdit(s)" [class]="btnPrimaryCls">
              <lucide-icon name="Edit3" [size]="14" />
              <span>{{ app.t('تعديل', 'Edit') }}</span>
            </button>
          }
        </div>
      </app-modal>
    </div>
  `,
})
export class ShelvesComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  readonly search = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly editingId = signal<string | null>(null);
  readonly confirmDelete = signal<Shelf | null>(null);
  readonly previewTarget = signal<Shelf | null>(null);

  readonly code = signal('');
  readonly nameAr = signal('');
  readonly location = signal('');
  readonly capacity = signal('50');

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
    for (const p of this.app.state().products) map.set(p.shelfId, (map.get(p.shelfId) || 0) + 1);
    return map;
  });

  readonly totalCapacity = computed(() => this.app.state().shelves.reduce((a, s) => a + s.capacity, 0));
  readonly totalLinked = computed(() => this.app.state().products.length);

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.app.state().shelves.filter(
      (s) => !q || s.code.toLowerCase().includes(q) || s.nameAr.toLowerCase().includes(q) || s.location.toLowerCase().includes(q)
    );
  });
  readonly paged = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });

  readonly shelfLookupItems = computed<PickerItem[]>(() =>
    this.app.state().shelves.map((s) => ({
      id: s.id,
      label: s.nameAr,
      sublabel: `${s.code} · ${s.location}`,
      meta: `${this.countMap().get(s.id) || 0} / ${s.capacity}`,
    }))
  );

  utilPct(s: Shelf): number {
    const cnt = this.countMap().get(s.id) || 0;
    return s.capacity > 0 ? Math.min(100, Math.round((cnt / s.capacity) * 100)) : 0;
  }

  openAdd(): void {
    this.editingId.set(null);
    this.code.set('');
    this.nameAr.set('');
    this.location.set('');
    this.capacity.set('50');
    this.open.set(true);
  }

  openEdit(s: Shelf): void {
    this.editingId.set(s.id);
    this.code.set(s.code);
    this.nameAr.set(s.nameAr);
    this.location.set(s.location);
    this.capacity.set(String(s.capacity));
    this.open.set(true);
  }

  toggleActive(id: string): void {
    this.app.updateState((prev) => ({
      ...prev,
      shelves: prev.shelves.map((s) => (s.id === id ? { ...s, active: !s.active } : s)),
    }));
  }

  save(): void {
    if (!this.code().trim() || !this.nameAr().trim()) return;
    const id = this.editingId();
    const payload = {
      code: this.code().trim(),
      nameAr: this.nameAr().trim(),
      nameEn: this.nameAr().trim(),
      location: this.location().trim(),
      capacity: Math.max(1, Number(this.capacity()) || 50),
    };
    this.app.updateState(
      (prev) => ({
        ...prev,
        shelves: id
          ? prev.shelves.map((s) => (s.id === id ? { ...s, ...payload } : s))
          : [...prev.shelves, { id: uid('sh'), ...payload, active: true }],
      }),
      { action: id ? 'تعديل رف' : 'إضافة رف', module: 'الرفوف', details: `${payload.code} — ${payload.nameAr}`, severity: 'info' }
    );
    this.app.notify(this.app.t(id ? 'تم تحديث بيانات الرف' : 'تمت إضافة الرف بنجاح', id ? 'Shelf updated' : 'Shelf added'));
    this.open.set(false);
  }

  removeConfirmed(): void {
    const target = this.confirmDelete();
    if (!target) return;
    this.app.updateState(
      (prev) => ({ ...prev, shelves: prev.shelves.filter((s) => s.id !== target.id) }),
      { action: 'حذف رف', module: 'الرفوف', details: `${target.code} — ${target.nameAr}`, severity: 'warning' }
    );
    this.confirmDelete.set(null);
    this.app.notify(this.app.t('تم حذف الرف', 'Shelf deleted'), 'info');
  }
}
