import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { uid } from '../../shared/utils/format';
import {
  btnPrimaryCls,
  cardCls,
  inputCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-units',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, PageHeaderComponent],
  template: `
    <div class="space-y-5">
      <app-page-header [title]="app.t('وحدات القياس', 'Measurement Units')" />

      <form (ngSubmit)="addUnit()" [class]="cardCls + ' p-4 flex flex-col sm:flex-row gap-3'">
        <input
          required
          name="nameAr"
          [(ngModel)]="nameAr"
          [placeholder]="app.t('اسم الوحدة (مثال: كرتونة)', 'Unit name')"
          [class]="inputCls"
        />
        <input
          name="symbol"
          [(ngModel)]="symbol"
          [placeholder]="app.t('الرمز (مثال: Ctn)', 'Symbol')"
          [class]="inputCls + ' sm:w-40 font-data'"
        />
        <button type="submit" [class]="btnPrimaryCls">
          <lucide-icon name="Plus" [size]="16" />
          <span>{{ app.t('إضافة وحدة', 'Add') }}</span>
        </button>
      </form>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الكود', 'Code') }}</th>
                <th [class]="tableThCls">{{ app.t('اسم الوحدة', 'Name') }}</th>
                <th [class]="tableThCls">{{ app.t('الرمز', 'Symbol') }}</th>
                <th [class]="tableThCls">{{ app.t('التجزئة', 'Sub-unit') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (u of app.state().units; track u.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ u.code }}</td>
                  <td [class]="tableTdCls + ' font-semibold'">{{ u.nameAr }}</td>
                  <td [class]="tableTdCls + ' font-data'">{{ u.symbol }}</td>
                  <td [class]="tableTdCls">
                    {{ u.allowsSubUnit ? app.t('نعم', 'Yes') : app.t('لا', 'No') }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class UnitsComponent {
  readonly app = inject(AppStateService);
  nameAr = '';
  symbol = '';

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;

  addUnit(): void {
    if (!this.nameAr.trim()) return;
    this.app.updateState((prev) => ({
      ...prev,
      units: [
        ...prev.units,
        {
          id: uid('u'),
          code: `U-0${prev.units.length + 1}`,
          nameAr: this.nameAr.trim(),
          symbol: this.symbol.trim() || 'Unit',
          allowsSubUnit: false,
          active: true,
        },
      ],
    }));
    this.app.notify(this.app.t('تمت إضافة الوحدة', 'Unit added'));
    this.nameAr = '';
    this.symbol = '';
  }
}
