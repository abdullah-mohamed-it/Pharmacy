import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { uid } from '../../shared/utils/format';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { btnPrimaryCls, btnSecondaryCls, cardCls, inputCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, ModalComponent, PageHeaderComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header [title]="app.t('التصنيفات الدوائية والأقسام', 'Product Categories')">
        <div actions>
          <button type="button" (click)="open.set(true)" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة تصنيف', 'Add Category') }}</span>
          </button>
        </div>
      </app-page-header>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الكود', 'Code') }}</th>
                <th [class]="tableThCls">{{ app.t('اسم التصنيف', 'Category Name') }}</th>
                <th [class]="tableThCls">{{ app.t('عدد الأصناف', 'Items Count') }}</th>
                <th [class]="tableThCls">{{ app.t('نسبة الضريبة', 'Tax Rate') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (c of app.state().categories; track c.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ c.code }}</td>
                  <td [class]="tableTdCls + ' font-semibold'">{{ c.nameAr }} <span class="text-xs text-[#737686] font-normal">· {{ c.nameEn }}</span></td>
                  <td [class]="tableTdCls + ' font-data font-bold'">{{ countFor(c.id) }}</td>
                  <td [class]="tableTdCls + ' font-data'">{{ c.taxRate === 0 ? app.t('معفى (0%)', 'Exempt (0%)') : c.taxRate + '%' }}</td>
                  <td [class]="tableTdCls"><app-status-label [tone]="c.active ? 'success' : 'neutral'" [label]="c.active ? app.t('نشط', 'Active') : app.t('موقوف', 'Off')" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-modal [open]="open()" (closed)="open.set(false)" [title]="app.t('إضافة تصنيف جديد', 'New Category')" size="sm">
        <form id="cat-f" (ngSubmit)="save()" class="space-y-3">
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('الاسم بالعربية', 'Arabic Name') }}</label><input required name="nameAr" [ngModel]="nameAr()" (ngModelChange)="nameAr.set($event)" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('الاسم بالإنجليزية', 'English Name') }}</label><input name="nameEn" [ngModel]="nameEn()" (ngModelChange)="nameEn.set($event)" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('نسبة الضريبة %', 'Tax Rate %') }}</label><input type="number" min="0" max="100" name="tax" [ngModel]="taxRate()" (ngModelChange)="taxRate.set($event)" [class]="inputCls + ' font-data'" /></div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="cat-f" [class]="btnPrimaryCls">{{ app.t('حفظ', 'Save') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class CategoriesComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  readonly nameAr = signal('');
  readonly nameEn = signal('');
  readonly taxRate = signal('0');

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly inputCls = inputCls;

  countFor(id: string): number {
    return this.app.state().products.filter((p) => p.categoryId === id).length;
  }

  save(): void {
    const ar = this.nameAr().trim();
    if (!ar) return;
    this.app.updateState((prev) => ({
      ...prev,
      categories: [
        ...prev.categories,
        { id: uid('cat'), code: `CAT-0${prev.categories.length + 1}`, nameAr: ar, nameEn: this.nameEn().trim() || ar, taxRate: Number(this.taxRate()) || 0, active: true },
      ],
    }));
    this.app.notify(this.app.t('تمت إضافة التصنيف', 'Category added'));
    this.nameAr.set('');
    this.nameEn.set('');
    this.taxRate.set('0');
    this.open.set(false);
  }
}
