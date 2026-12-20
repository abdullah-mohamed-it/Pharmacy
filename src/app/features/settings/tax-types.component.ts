import { Component, inject } from '@angular/core';
import { AppStateService } from '../../core/services/app-state.service';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { cardCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-tax-types',
  standalone: true,
  imports: [PageHeaderComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header [title]="app.t('أنواع الضرائب والنسب المطبقة', 'Tax Types')" />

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
              </tr>
            </thead>
            <tbody>
              @for (tx of app.state().taxTypes; track tx.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ tx.code }}</td>
                  <td [class]="tableTdCls + ' font-semibold'">{{ tx.nameAr }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#60A5FA]'">
                    {{ tx.rate }}%
                  </td>
                  <td [class]="tableTdCls">{{ tx.appliesTo }}</td>
                  <td [class]="tableTdCls">
                    <app-status-label
                      tone="success"
                      [label]="tx.isDefault ? app.t('افتراضي', 'Default') : app.t('نشط', 'Active')"
                    />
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
export class TaxTypesComponent {
  readonly app = inject(AppStateService);

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
}
