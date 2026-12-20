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
  selector: 'app-suppliers',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, ModalComponent, PageHeaderComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header [title]="app.t('إدارة الموردين وشركات التوزيع', 'Suppliers & Distributors')">
        <div actions>
          <button type="button" (click)="addOpen.set(true)" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة مورد', 'Add Supplier') }}</span>
          </button>
        </div>
      </app-page-header>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الشركة / المورد', 'Supplier') }}</th>
                <th [class]="tableThCls">{{ app.t('مندوب التواصل', 'Contact') }}</th>
                <th [class]="tableThCls">{{ app.t('الهاتف', 'Phone') }}</th>
                <th [class]="tableThCls">{{ app.t('إجمالي التوريدات', 'Total Supplied') }}</th>
                <th [class]="tableThCls">{{ app.t('الرصيد المستحق', 'Balance Due') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراء', 'Action') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (s of app.state().suppliers; track s.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-semibold'">{{ s.name }}</td>
                  <td [class]="tableTdCls">{{ s.contactPerson }}</td>
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ s.phone }}</td>
                  <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(s.totalSupplied) }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold'" [class.text-[#BA1A1A]]="s.balanceDue > 0" [class.text-[#0F7A43]]="s.balanceDue <= 0">
                    {{ fmtMoney(s.balanceDue) }}
                  </td>
                  <td [class]="tableTdCls">
                    @if (s.balanceDue > 0) {
                      <button type="button" (click)="openPay(s.id, s.name, s.balanceDue)" [class]="btnPrimaryCls + ' px-3 py-1.5 text-xs'">{{ app.t('سداد دفعة', 'Pay') }}</button>
                    } @else {
                      <app-status-label tone="success" [label]="app.t('خالص', 'Settled')" />
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-modal [open]="addOpen()" (closed)="addOpen.set(false)" [title]="app.t('إضافة مورد جديد', 'Add Supplier')" size="sm">
        <form id="sup-form" (ngSubmit)="addSupplier()" class="space-y-3">
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('اسم الشركة', 'Company Name') }}</label><input required name="name" [(ngModel)]="name" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('مندوب التواصل', 'Contact Person') }}</label><input required name="cp" [(ngModel)]="contactPerson" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('رقم الهاتف', 'Phone') }}</label><input required name="ph" [(ngModel)]="phone" [class]="inputCls + ' font-data'" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('المدينة', 'City') }}</label><input name="city" [(ngModel)]="city" [class]="inputCls" /></div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="addOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="sup-form" [class]="btnPrimaryCls">{{ app.t('حفظ', 'Save') }}</button>
        </div>
      </app-modal>

      <app-modal [open]="!!payTarget()" (closed)="payTarget.set(null)" [title]="app.t('سداد دفعة لمورد', 'Pay Supplier')" [subtitle]="payTarget()?.name || ''" size="sm">
        <label class="block text-xs font-semibold mb-1">{{ app.t('قيمة الدفعة (' + app.countryProfile().currencyAr + ')', 'Payment Amount (' + app.countryProfile().currencyEn + ')') }}</label>
        <input type="number" min="1" [max]="payTarget()?.due || 999999" [(ngModel)]="payAmt" [class]="inputCls + ' font-data'" />
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="payTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="confirmPay()" [class]="btnPrimaryCls">{{ app.t('تأكيد السداد', 'Confirm') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class SuppliersComponent {
  readonly app = inject(AppStateService);
  readonly addOpen = signal(false);
  readonly payTarget = signal<{ id: string; name: string; due: number } | null>(null);
  name = '';
  contactPerson = '';
  phone = '';
  city = '';
  payAmt = '';

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly inputCls = inputCls;

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  openPay(id: string, name: string, due: number): void {
    this.payTarget.set({ id, name, due });
    this.payAmt = String(Math.min(10000, due));
  }

  addSupplier(): void {
    if (!this.name.trim()) return;
    this.app.updateState(
      (prev) => ({
        ...prev,
        suppliers: [...prev.suppliers, { id: uid('sup'), name: this.name.trim(), contactPerson: this.contactPerson.trim(), phone: this.phone.trim(), city: this.city.trim(), totalSupplied: 0, balanceDue: 0 }],
      }),
      { action: 'إضافة مورد', module: 'الموردين', details: this.name, severity: 'success' }
    );
    this.app.notify(this.app.t('تمت إضافة المورد', 'Supplier added'));
    this.name = '';
    this.contactPerson = '';
    this.phone = '';
    this.city = '';
    this.addOpen.set(false);
  }

  confirmPay(): void {
    const target = this.payTarget();
    if (target) this.app.paySupplierBalance(target.id, parseFloat(this.payAmt) || 0);
    this.payTarget.set(null);
  }
}
