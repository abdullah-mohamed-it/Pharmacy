import { Component, inject } from '@angular/core';
import { AppStateService } from '../../core/services/app-state.service';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { btnSecondaryCls, cardCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-payment-methods',
  standalone: true,
  imports: [PageHeaderComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header [title]="app.t('طرق الدفع وبوابات التحصيل', 'Payment Methods')" />

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الوسيلة', 'Method') }}</th>
                <th [class]="tableThCls">{{ app.t('الحساب المرتبط', 'Linked Account') }}</th>
                <th [class]="tableThCls">{{ app.t('رسوم الخدمة', 'Fee %') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('تحكم', 'Action') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (pm of app.state().paymentMethods; track pm.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-semibold'">{{ pm.nameAr }}</td>
                  <td [class]="tableTdCls">{{ pm.accountName }}</td>
                  <td [class]="tableTdCls + ' font-data'">{{ pm.feePercent }}%</td>
                  <td [class]="tableTdCls">
                    <app-status-label
                      [tone]="pm.active ? 'success' : 'neutral'"
                      [label]="pm.active ? app.t('مفعل', 'Active') : app.t('معطل', 'Disabled')"
                    />
                  </td>
                  <td [class]="tableTdCls">
                    <button
                      type="button"
                      (click)="toggleActive(pm.id)"
                      [class]="btnSecondaryCls + ' px-3 py-1 text-xs'"
                    >
                      {{ pm.active ? app.t('تعطيل', 'Disable') : app.t('تفعيل', 'Enable') }}
                    </button>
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
export class PaymentMethodsComponent {
  readonly app = inject(AppStateService);

  readonly cardCls = cardCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;

  toggleActive(id: string): void {
    this.app.updateState((prev) => ({
      ...prev,
      paymentMethods: prev.paymentMethods.map((x) =>
        x.id === id ? { ...x, active: !x.active } : x
      ),
    }));
  }
}
