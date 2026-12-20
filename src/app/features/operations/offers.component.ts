import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { formatMoney, uid } from '../../shared/utils/format';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { btnPrimaryCls, btnSecondaryCls, cardCls, inputCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-offers',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, ModalComponent, PageHeaderComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header [title]="app.t('العروض والتخفيضات', 'Offers & Discounts')">
        <div actions>
          <button type="button" (click)="open.set(true)" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة عرض جديد', 'New Offer') }}</span>
          </button>
        </div>
      </app-page-header>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('اسم العرض', 'Offer') }}</th>
                <th [class]="tableThCls">{{ app.t('نطاق التطبيق', 'Scope') }}</th>
                <th [class]="tableThCls">{{ app.t('قيمة الخصم', 'Discount') }}</th>
                <th [class]="tableThCls">{{ app.t('تاريخ الانتهاء', 'End Date') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('تحكم', 'Action') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (o of app.state().offers; track o.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-semibold'">{{ o.nameAr }}</td>
                  <td [class]="tableTdCls">{{ o.scope }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">
                    {{ o.discountType === 'percent' ? o.discountValue + '%' : fmtMoney(o.discountValue) }}
                  </td>
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ o.endDate }}</td>
                  <td [class]="tableTdCls"><app-status-label [tone]="o.active ? 'success' : 'neutral'" [label]="o.active ? app.t('نشط', 'Active') : app.t('متوقف', 'Paused')" /></td>
                  <td [class]="tableTdCls">
                    <button type="button" (click)="toggle(o.id)" [class]="btnSecondaryCls + ' px-3 py-1 text-xs'">
                      {{ o.active ? app.t('إيقاف', 'Pause') : app.t('تفعيل', 'Activate') }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-modal [open]="open()" (closed)="open.set(false)" [title]="app.t('إنشاء عرض ترويجي', 'Create Offer')" size="sm">
        <form id="off-form" (ngSubmit)="save()" class="space-y-3">
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('اسم العرض', 'Name') }}</label><input required name="name" [(ngModel)]="nameAr" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('نطاق التطبيق', 'Scope') }}</label><input required name="scope" [(ngModel)]="scope" [class]="inputCls" /></div>
          <div class="grid grid-cols-2 gap-3">
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('نوع الخصم', 'Type') }}</label>
              <select name="dt" [(ngModel)]="discountType" [class]="inputCls">
                <option value="percent">{{ app.t('نسبة %', 'Percent %') }}</option>
                <option value="fixed">{{ app.t('مبلغ ثابت', 'Fixed') }}</option>
              </select>
            </div>
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('القيمة', 'Value') }}</label><input type="number" min="1" required name="dv" [(ngModel)]="discountValue" [class]="inputCls + ' font-data'" /></div>
          </div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('تاريخ الانتهاء', 'End Date') }}</label><input type="date" required name="ed" [(ngModel)]="endDate" [class]="inputCls + ' font-data'" /></div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="off-form" [class]="btnPrimaryCls">{{ app.t('حفظ العرض', 'Save Offer') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class OffersComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  nameAr = '';
  scope = '';
  discountType: 'percent' | 'fixed' = 'percent';
  discountValue = '10';
  endDate = '2027-01-31';

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly inputCls = inputCls;

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  toggle(id: string): void {
    this.app.updateState((prev) => ({
      ...prev,
      offers: prev.offers.map((x) => (x.id === id ? { ...x, active: !x.active } : x)),
    }));
  }

  save(): void {
    if (!this.nameAr.trim()) return;
    this.app.updateState((prev) => ({
      ...prev,
      offers: [{ id: uid('off'), nameAr: this.nameAr.trim(), scope: this.scope.trim(), discountType: this.discountType, discountValue: parseFloat(this.discountValue) || 10, endDate: this.endDate, active: true }, ...prev.offers],
    }));
    this.app.notify(this.app.t('تمت إضافة العرض', 'Offer added'));
    this.nameAr = '';
    this.scope = '';
    this.open.set(false);
  }
}
