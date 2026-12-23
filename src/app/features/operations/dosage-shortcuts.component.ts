import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { DosageShortcut } from '../../core/models/pharmacy.models';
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
  selector: 'app-dosage-shortcuts',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, KpiCardComponent, ModalComponent, PageHeaderComponent, PaginationComponent, StatusLabelComponent, SearchLookupButtonComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('اختصارات الجرعة', 'Dosage Shortcuts')"
        [subtitle]="app.t('تُستخدم تلقائياً عند طباعة ملصقات الاستخدام من شاشة البيع', 'Used directly on prescription labels in POS')"
      >
        <div actions>
          <button type="button" (click)="openAdd()" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة اختصار', 'Add Shortcut') }}</span>
          </button>
        </div>
      </app-page-header>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <app-kpi-card [label]="app.t('إجمالي الاختصارات', 'Total Shortcuts')" [value]="app.state().dosageShortcuts.length" icon="Pill" tone="blue" />
        <app-kpi-card [label]="app.t('الاختصارات النشطة', 'Active Shortcuts')" [value]="activeCount()" icon="CheckCircle2" tone="green" />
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
              [placeholder]="app.t('ابحث بالاختصار أو التعليمات...', 'Search shortcut or text...')"
              [class]="inputIconCls + ' pe-11'"
            />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="dosageLookupItems()"
                [title]="app.t('دليل البحث في اختصارات الجرعة', 'Browse Dosage Shortcuts')"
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
                <th [class]="tableThCls">{{ app.t('الاختصار', 'Shortcut') }}</th>
                <th [class]="tableThCls">{{ app.t('النص العربي الكامل', 'Arabic Text') }}</th>
                <th [class]="tableThCls">{{ app.t('النص الإنجليزي', 'English Text') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (d of paged(); track d.id) {
                <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50 hover:bg-[#EDF2FF] dark:hover:bg-[#1F273B] transition-colors">
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ d.code }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">{{ d.shortcut }}</td>
                  <td [class]="tableTdCls + ' font-semibold'">{{ d.textAr }}</td>
                  <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ d.textEn }}</td>
                  <td [class]="tableTdCls">
                    <button type="button" (click)="toggleActive(d.id)" class="cursor-pointer">
                      <app-status-label [tone]="d.active ? 'success' : 'neutral'" [label]="d.active ? app.t('نشط', 'Active') : app.t('موقوف', 'Off')" />
                    </button>
                  </td>
                  <td [class]="tableTdCls">
                    <div class="flex items-center gap-1.5">
                      <button type="button" (click)="previewTarget.set(d)" [class]="iconBtnViewCls" [title]="app.t('معاينة', 'Preview')" [attr.aria-label]="app.t('معاينة', 'Preview')">
                        <lucide-icon name="Eye" [size]="15" />
                      </button>
                      <button type="button" (click)="openEdit(d)" [class]="iconBtnEditCls" [title]="app.t('تعديل', 'Edit')" [attr.aria-label]="app.t('تعديل', 'Edit')">
                        <lucide-icon name="Edit3" [size]="15" />
                      </button>
                      <button type="button" (click)="confirmDelete.set(d)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')" [attr.aria-label]="app.t('حذف', 'Delete')">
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

      <app-modal [open]="open()" (closed)="open.set(false)" [title]="editingId() ? app.t('تعديل اختصار الجرعة', 'Edit Shortcut') : app.t('إضافة اختصار جرعة', 'New Dosage Shortcut')" size="sm">
        <form id="ds-form" (ngSubmit)="save()" class="space-y-3">
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('الاختصار (مثال: 1x3)', 'Shortcut') }}</label><input required name="sc" [ngModel]="shortcut()" (ngModelChange)="shortcut.set($event)" [class]="inputCls + ' font-data'" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('التعليمات بالعربية', 'Arabic Instructions') }}</label><input required name="ar" [ngModel]="textAr()" (ngModelChange)="textAr.set($event)" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('التعليمات بالإنجليزية', 'English Instructions') }}</label><input required name="en" [ngModel]="textEn()" (ngModelChange)="textEn.set($event)" [class]="inputCls" /></div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="ds-form" [class]="btnPrimaryCls">
            <lucide-icon name="Save" [size]="15" />
            <span>{{ app.t('حفظ', 'Save') }}</span>
          </button>
        </div>
      </app-modal>

      <app-modal [open]="!!confirmDelete()" (closed)="confirmDelete.set(null)" [title]="app.t('تأكيد الحذف', 'Confirm Delete')" size="sm">
        @if (confirmDelete(); as target) {
          <p class="text-sm text-[#424654] dark:text-[#C3C6D7]">
            {{ app.t('هل أنت متأكد من حذف الاختصار', 'Delete shortcut') }} <strong>{{ target.shortcut }}</strong>؟
          </p>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmDelete.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="removeConfirmed()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete') }}</button>
        </div>
      </app-modal>

      <app-modal [open]="!!previewTarget()" (closed)="previewTarget.set(null)" [title]="app.t('معاينة اختصار الجرعة', 'Dosage Shortcut Preview')" [subtitle]="previewTarget()?.code || ''" size="sm">
        @if (previewTarget(); as d) {
          <div class="space-y-3 text-sm">
            <div class="p-3.5 rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between gap-2">
              <span class="font-data text-lg font-extrabold text-[#0057D9] dark:text-[#84CFFF]">{{ d.shortcut }}</span>
              <app-status-label [tone]="d.active ? 'success' : 'neutral'" [label]="d.active ? app.t('نشط', 'Active') : app.t('موقوف', 'Off')" />
            </div>
            <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
              <div class="text-[11px] text-[#737686]">{{ app.t('النص العربي', 'Arabic Text') }}</div>
              <div class="font-semibold mt-0.5">{{ d.textAr }}</div>
            </div>
            <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
              <div class="text-[11px] text-[#737686]">{{ app.t('النص الإنجليزي', 'English Text') }}</div>
              <div class="font-medium mt-0.5 text-[#424654] dark:text-[#C3C6D7]">{{ d.textEn }}</div>
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="previewTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          @if (previewTarget(); as d) {
            <button type="button" (click)="previewTarget.set(null); openEdit(d)" [class]="btnPrimaryCls">
              <lucide-icon name="Edit3" [size]="14" />
              <span>{{ app.t('تعديل', 'Edit') }}</span>
            </button>
          }
        </div>
      </app-modal>
    </div>
  `,
})
export class DosageShortcutsComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  readonly search = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly editingId = signal<string | null>(null);
  readonly confirmDelete = signal<DosageShortcut | null>(null);
  readonly previewTarget = signal<DosageShortcut | null>(null);

  readonly shortcut = signal('');
  readonly textAr = signal('');
  readonly textEn = signal('');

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

  readonly activeCount = computed(() => this.app.state().dosageShortcuts.filter((d) => d.active).length);
  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.app.state().dosageShortcuts.filter(
      (d) => !q || d.shortcut.toLowerCase().includes(q) || d.textAr.toLowerCase().includes(q) || d.textEn.toLowerCase().includes(q)
    );
  });
  readonly paged = computed(() => {
    const list = this.filtered();
    const size = this.pageSize();
    const maxPage = Math.max(1, Math.ceil(list.length / size));
    const p = Math.min(this.page(), maxPage);
    const start = (p - 1) * size;
    return list.slice(start, start + size);
  });

  readonly dosageLookupItems = computed<PickerItem[]>(() =>
    this.app.state().dosageShortcuts.map((d) => ({
      id: d.id,
      label: d.shortcut,
      sublabel: d.textAr,
      meta: d.textEn,
    }))
  );

  openAdd(): void {
    this.editingId.set(null);
    this.shortcut.set('');
    this.textAr.set('');
    this.textEn.set('');
    this.open.set(true);
  }

  openEdit(d: DosageShortcut): void {
    this.editingId.set(d.id);
    this.shortcut.set(d.shortcut);
    this.textAr.set(d.textAr);
    this.textEn.set(d.textEn);
    this.open.set(true);
  }

  toggleActive(id: string): void {
    this.app.updateState((prev) => ({
      ...prev,
      dosageShortcuts: prev.dosageShortcuts.map((x) => (x.id === id ? { ...x, active: !x.active } : x)),
    }));
  }

  save(): void {
    if (!this.shortcut().trim() || !this.textAr().trim()) return;
    const id = this.editingId();
    const payload = {
      shortcut: this.shortcut().trim(),
      textAr: this.textAr().trim(),
      textEn: this.textEn().trim(),
    };
    this.app.updateState(
      (prev) => ({
        ...prev,
        dosageShortcuts: id
          ? prev.dosageShortcuts.map((d) => (d.id === id ? { ...d, ...payload } : d))
          : [...prev.dosageShortcuts, { id: uid('ds'), code: `D-0${prev.dosageShortcuts.length + 1}`, ...payload, active: true }],
      }),
      { action: id ? 'تعديل اختصار جرعة' : 'إضافة اختصار جرعة', module: 'اختصارات الجرعة', details: payload.shortcut, severity: 'info' }
    );
    this.app.notify(this.app.t(id ? 'تم تحديث الاختصار بنجاح' : 'تمت إضافة اختصار الجرعة', id ? 'Shortcut updated' : 'Dosage shortcut added'));
    this.open.set(false);
  }

  removeConfirmed(): void {
    const target = this.confirmDelete();
    if (!target) return;
    this.app.updateState((prev) => ({ ...prev, dosageShortcuts: prev.dosageShortcuts.filter((x) => x.id !== target.id) }));
    this.confirmDelete.set(null);
    this.app.notify(this.app.t('تم حذف الاختصار', 'Shortcut deleted'), 'info');
  }
}
