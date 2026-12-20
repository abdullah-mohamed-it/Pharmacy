import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { formatMoney, uid } from '../../shared/utils/format';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { btnPrimaryCls, btnSecondaryCls, cardCls, inputCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-customers',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, KpiCardComponent, ModalComponent, PageHeaderComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header [title]="app.t('إدارة العملاء وحسابات الآجل', 'Customers & Credit Accounts')">
        <div actions>
          <button type="button" (click)="addOpen.set(true)" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة عميل جديد', 'Add Customer') }}</span>
          </button>
        </div>
      </app-page-header>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <app-kpi-card [label]="app.t('إجمالي العملاء', 'Total Customers')" [value]="app.state().customers.length.toString()" icon="Users" tone="blue" />
        <app-kpi-card [label]="app.t('إجمالي مشتريات العملاء', 'Lifetime Purchases')" [value]="fmtMoney(totalSpent())" icon="ShoppingCart" tone="green" />
        <app-kpi-card [label]="app.t('إجمالي المديونيات المستحقة', 'Outstanding Credit')" [value]="fmtMoney(totalDue())" icon="CreditCard" tone="amber" />
      </div>

      <div [class]="cardCls + ' p-4'">
        <input type="search" [ngModel]="search()" (ngModelChange)="search.set($event)" [placeholder]="app.t('بحث باسم العميل أو رقم الهاتف...', 'Search customer or phone...')" [class]="inputCls" />
      </div>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('اسم العميل', 'Name') }}</th>
                <th [class]="tableThCls">{{ app.t('الهاتف', 'Phone') }}</th>
                <th [class]="tableThCls">{{ app.t('البريد الإلكتروني', 'Email') }}</th>
                <th [class]="tableThCls">{{ app.t('التأمين الطبي', 'Insurance') }}</th>
                <th [class]="tableThCls">{{ app.t('إجمالي المشتريات', 'Total Spent') }}</th>
                <th [class]="tableThCls">{{ app.t('الرصيد المستحق', 'Balance Due') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراء', 'Action') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (c of filtered(); track c.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-semibold'">{{ c.name }}</td>
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ c.phone }}</td>
                  <td [class]="tableTdCls + ' font-data text-xs text-[#737686]'">{{ c.email || '—' }}</td>
                  <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ c.insuranceProvider || '—' }}</td>
                  <td [class]="tableTdCls + ' font-data'">{{ fmtMoney(c.totalPurchases) }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold'" [class.text-[#A14A05]]="c.balanceDue > 0" [class.dark:text-[#FCD34D]]="c.balanceDue > 0">
                    {{ fmtMoney(c.balanceDue) }}
                  </td>
                  <td [class]="tableTdCls">
                    <app-status-label [tone]="c.balanceDue > 0 ? 'warning' : 'success'" [label]="c.balanceDue > 0 ? app.t('آجل نشط', 'Credit Active') : app.t('خالص', 'Settled')" />
                  </td>
                  <td [class]="tableTdCls">
                    @if (c.balanceDue > 0) {
                      <button type="button" (click)="openPay(c.id, c.name, c.balanceDue)" [class]="btnPrimaryCls + ' px-3 py-1.5 text-xs'">{{ app.t('تحصيل دفعة', 'Collect') }}</button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-modal [open]="addOpen()" (closed)="addOpen.set(false)" [title]="app.t('إضافة عميل جديد', 'Add Customer')" size="sm">
        <form id="cust-form" (ngSubmit)="addCustomer()" class="space-y-3">
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('الاسم الكامل', 'Full Name') }}</label><input required name="name" [(ngModel)]="name" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('رقم الهاتف', 'Phone') }}</label><input required name="phone" [(ngModel)]="phone" [placeholder]="app.countryProfile().phonePlaceholder" [class]="inputCls + ' font-data'" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('البريد الإلكتروني (لإرسال الفواتير)', 'Email (optional)') }}</label><input type="email" name="email" [(ngModel)]="email" placeholder="name@example.com" dir="ltr" [class]="inputCls + ' font-data'" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('شركة التأمين (اختياري)', 'Insurance (Optional)') }}</label><input name="ins" [(ngModel)]="insurance" [class]="inputCls" /></div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="addOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="cust-form" [class]="btnPrimaryCls">{{ app.t('حفظ', 'Save') }}</button>
        </div>
      </app-modal>

      <app-modal [open]="!!payTarget()" (closed)="payTarget.set(null)" [title]="app.t('تحصيل مديونية عميل', 'Collect Payment')" [subtitle]="payTarget()?.name || ''" size="sm">
        <label class="block text-xs font-semibold mb-1">{{ app.t('المبلغ المحصل (' + app.countryProfile().currencyAr + ')', 'Amount (' + app.countryProfile().currencyEn + ')') }}</label>
        <input type="number" min="1" [max]="payTarget()?.due || 999999" step="1" [(ngModel)]="payAmt" [class]="inputCls + ' font-data'" />
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="payTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="confirmPay()" [class]="btnPrimaryCls">{{ app.t('تأكيد التحصيل', 'Confirm') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class CustomersComponent {
  readonly app = inject(AppStateService);
  readonly search = signal('');
  readonly addOpen = signal(false);
  readonly payTarget = signal<{ id: string; name: string; due: number } | null>(null);
  name = '';
  phone = '';
  email = '';
  insurance = '';
  payAmt = '';

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly inputCls = inputCls;

  readonly filtered = computed(() => {
    const q = this.search().trim();
    return this.app.state().customers.filter((c) => !q || c.name.includes(q) || c.phone.includes(q));
  });
  readonly totalDue = computed(() => this.app.state().customers.reduce((s, c) => s + c.balanceDue, 0));
  readonly totalSpent = computed(() => this.app.state().customers.reduce((s, c) => s + c.totalPurchases, 0));

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  openPay(id: string, name: string, due: number): void {
    this.payTarget.set({ id, name, due });
    this.payAmt = String(due);
  }

  addCustomer(): void {
    if (!this.name.trim()) return;
    this.app.updateState(
      (prev) => ({
        ...prev,
        customers: [...prev.customers, { id: uid('cust'), name: this.name.trim(), phone: this.phone.trim(), email: this.email.trim() || undefined, insuranceProvider: this.insurance.trim() || undefined, totalPurchases: 0, balanceDue: 0, status: 'active' }],
      }),
      { action: 'إضافة عميل', module: 'العملاء', details: this.name, severity: 'success' }
    );
    this.app.notify(this.app.t('تمت إضافة العميل', 'Customer added'));
    this.name = '';
    this.phone = '';
    this.email = '';
    this.insurance = '';
    this.addOpen.set(false);
  }

  confirmPay(): void {
    const target = this.payTarget();
    if (target) this.app.payCustomerDebt(target.id, parseFloat(this.payAmt) || 0);
    this.payTarget.set(null);
  }
}
