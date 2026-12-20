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
  selector: 'app-active-ingredients',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, ModalComponent, PageHeaderComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header [title]="app.t('دليل المواد الفعالة والبدائل', 'Active Ingredients Directory')">
        <div actions>
          <button type="button" (click)="open.set(true)" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة مادة فعالة', 'Add Ingredient') }}</span>
          </button>
        </div>
      </app-page-header>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('المادة الفعالة', 'Active Ingredient') }}</th>
                <th [class]="tableThCls">{{ app.t('التصنيف العلاجي', 'Therapeutic Class') }}</th>
                <th [class]="tableThCls">{{ app.t('عدد البدائل', 'Alternatives') }}</th>
                <th [class]="tableThCls">{{ app.t('تحذير الحمل', 'Pregnancy Cat.') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (ing of app.state().activeIngredients; track ing.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-semibold font-data text-xs sm:text-sm'">{{ ing.name }}</td>
                  <td [class]="tableTdCls">{{ ing.therapeuticClass }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold'">{{ ing.alternativesCount }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">{{ app.t('فئة', 'Cat') }} {{ ing.pregnancyCategory }}</td>
                  <td [class]="tableTdCls"><app-status-label tone="success" [label]="app.t('نشط', 'Active')" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-modal [open]="open()" (closed)="open.set(false)" [title]="app.t('إضافة مادة فعالة', 'Add Active Ingredient')" size="sm">
        <form id="ing-f" (ngSubmit)="save()" class="space-y-3">
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('الاسم العلمي', 'Scientific Name') }}</label><input required name="name" [(ngModel)]="name" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('التصنيف العلاجي', 'Therapeutic Class') }}</label><input required name="tc" [(ngModel)]="therapeuticClass" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('عدد البدائل المتوفرة', 'Alternatives') }}</label><input type="number" min="0" name="alt" [(ngModel)]="alternativesCount" [class]="inputCls + ' font-data'" /></div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="ing-f" [class]="btnPrimaryCls">{{ app.t('حفظ', 'Save') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class ActiveIngredientsComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  name = '';
  therapeuticClass = '';
  alternativesCount = '5';

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly inputCls = inputCls;

  save(): void {
    if (!this.name.trim()) return;
    this.app.updateState((prev) => ({
      ...prev,
      activeIngredients: [
        ...prev.activeIngredients,
        { id: uid('ing'), name: this.name.trim(), therapeuticClass: this.therapeuticClass.trim(), pregnancyCategory: 'B', alternativesCount: Number(this.alternativesCount) || 1, active: true },
      ],
    }));
    this.app.notify(this.app.t('تمت إضافة المادة الفعالة', 'Ingredient added'));
    this.name = '';
    this.therapeuticClass = '';
    this.alternativesCount = '5';
    this.open.set(false);
  }
}
