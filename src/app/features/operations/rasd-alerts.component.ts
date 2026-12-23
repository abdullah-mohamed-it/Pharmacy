import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { todayISO, uid } from '../../shared/utils/format';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { btnPrimaryCls, btnSecondaryCls, cardCls, inputCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-rasd-alerts',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, ModalComponent, PageHeaderComponent, PaginationComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('تبليغات ' + app.countryProfile().trackingSystemAr, app.countryProfile().trackingSystemEn + ' Regulatory Alerts')"
        [subtitle]="app.t('متابعة قرارات سحب التشغيلات وتنبيهات ' + app.countryProfile().authorityNameAr + ' وتحديثات التسعير', 'Monitor batch recalls, ' + app.countryProfile().authorityNameEn + ' alerts & price notices')"
      >
        <div actions>
          <button type="button" (click)="open.set(true)" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('تسجيل تبليغ يدوي', 'Log Alert') }}</span>
          </button>
        </div>
      </app-page-header>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('رقم التبليغ', 'Alert #') }}</th>
                <th [class]="tableThCls">{{ app.t('الصنف والتشغيلة', 'Product / Batch') }}</th>
                <th [class]="tableThCls">{{ app.t('نوع التنبيه', 'Type') }}</th>
                <th [class]="tableThCls">{{ app.t('التفاصيل', 'Details') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراء', 'Action') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (a of pagedAlerts(); track a.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-data font-bold'">{{ a.number }}</td>
                  <td [class]="tableTdCls">
                    <div class="font-semibold">{{ a.productName }}</div>
                    <div class="text-xs font-data text-[#737686]">{{ a.batchNumber }} · {{ a.date }}</div>
                  </td>
                  <td [class]="tableTdCls">{{ typeLabel(a.alertType) }}</td>
                  <td [class]="tableTdCls + ' text-xs text-[#424654] dark:text-[#C3C6D7] max-w-xs'">{{ a.description }}</td>
                  <td [class]="tableTdCls">
                    <app-status-label
                      [tone]="a.status === 'resolved' ? 'success' : a.status === 'reviewed' ? 'info' : 'danger'"
                      [label]="a.status === 'resolved' ? app.t('تمت المعالجة', 'Resolved') : a.status === 'reviewed' ? app.t('قيد المتابعة', 'Reviewed') : app.t('قيد المراجعة', 'Pending')"
                    />
                  </td>
                  <td [class]="tableTdCls">
                    @if (a.status !== 'resolved') {
                      <button type="button" (click)="resolve(a.id, a.number, a.productName)" [class]="btnSecondaryCls + ' px-3 py-1.5 text-xs'">
                        <lucide-icon name="CheckCircle2" [size]="14" class="text-[#0F7A43]" />
                        <span>{{ app.t('تمت المعالجة', 'Resolve') }}</span>
                      </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination
          [totalItems]="app.state().rasdAlerts.length"
          [page]="page()"
          [pageSize]="pageSize()"
          (pageChange)="page.set($event)"
          (pageSizeChange)="pageSize.set($event)"
        />
      </div>

      <app-modal [open]="open()" (closed)="open.set(false)" [title]="app.t('تسجيل تبليغ جديد — ' + app.countryProfile().trackingSystemAr, 'Log Regulatory Alert')" size="sm">
        <form id="rsd-form" (ngSubmit)="save()" class="space-y-3">
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('اسم الصنف', 'Product') }}</label><input required name="pn" [(ngModel)]="productName" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('رقم التشغيلة', 'Batch #') }}</label><input required name="bn" [(ngModel)]="batchNumber" [class]="inputCls + ' font-data'" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('نوع التنبيه', 'Type') }}</label>
            <select name="at" [(ngModel)]="alertType" [class]="inputCls">
              <option value="recall">{{ typeLabel('recall') }}</option>
              <option value="suspicion">{{ typeLabel('suspicion') }}</option>
              <option value="expiry_notice">{{ typeLabel('expiry_notice') }}</option>
              <option value="price_update">{{ typeLabel('price_update') }}</option>
            </select>
          </div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('الوصف والإجراء المطلوب', 'Description') }}</label><textarea required rows="3" name="desc" [(ngModel)]="description" [class]="inputCls"></textarea></div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="rsd-form" [class]="btnPrimaryCls">{{ app.t('حفظ', 'Save') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class RasdAlertsComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  readonly page = signal(1);
  readonly pageSize = signal(10);
  productName = '';
  batchNumber = '';
  alertType: 'recall' | 'suspicion' | 'expiry_notice' | 'price_update' = 'recall';
  description = '';

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly inputCls = inputCls;

  readonly pagedAlerts = computed(() => {
    const list = this.app.state().rasdAlerts;
    const size = this.pageSize();
    const maxPage = Math.max(1, Math.ceil(list.length / size));
    const p = Math.min(this.page(), maxPage);
    const start = (p - 1) * size;
    return list.slice(start, start + size);
  });

  typeLabel(type: string): string {
    switch (type) {
      case 'recall': return this.app.t('سحب تشغيلة احترازي', 'Batch Recall');
      case 'suspicion': return this.app.t('مطابقة وتتبع', 'Verification');
      case 'expiry_notice': return this.app.t('تنبيه صلاحية', 'Expiry Notice');
      default: return this.app.t('تحديث تسعيرة', 'Price Update');
    }
  }

  resolve(id: string, num: string, name: string): void {
    this.app.updateState(
      (prev) => ({ ...prev, rasdAlerts: prev.rasdAlerts.map((x) => (x.id === id ? { ...x, status: 'resolved' } : x)) }),
      { action: 'معالجة تبليغ رصد', module: 'رصد', details: `${num} — ${name}`, severity: 'success' }
    );
    this.app.notify(this.app.t('تم اعتماد معالجة التبليغ', 'Alert marked resolved'));
  }

  save(): void {
    if (!this.productName.trim()) return;
    this.app.updateState((prev) => ({
      ...prev,
      rasdAlerts: [{ id: uid('rsd'), number: `RSD-${882 + prev.rasdAlerts.length}`, productName: this.productName.trim(), batchNumber: this.batchNumber.trim(), alertType: this.alertType, description: this.description.trim(), date: todayISO(), status: 'pending' }, ...prev.rasdAlerts],
    }));
    this.app.notify(this.app.t('تم تسجيل التبليغ', 'Alert logged'));
    this.productName = '';
    this.batchNumber = '';
    this.description = '';
    this.open.set(false);
  }
}
