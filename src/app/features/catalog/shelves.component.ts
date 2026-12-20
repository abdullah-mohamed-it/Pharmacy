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
  selector: 'app-shelves',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, ModalComponent, PageHeaderComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header [title]="app.t('إدارة الرفوف ومواقع التخزين', 'Shelves & Locations')">
        <div actions>
          <button type="button" (click)="open.set(true)" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة رف', 'Add Shelf') }}</span>
          </button>
        </div>
      </app-page-header>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('كود الرف', 'Code') }}</th>
                <th [class]="tableThCls">{{ app.t('اسم الرف / القسم', 'Shelf Name') }}</th>
                <th [class]="tableThCls">{{ app.t('الموقع', 'Location') }}</th>
                <th [class]="tableThCls">{{ app.t('عدد الأصناف', 'Items Linked') }}</th>
                <th [class]="tableThCls">{{ app.t('السعة', 'Capacity') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (s of app.state().shelves; track s.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">{{ s.code }}</td>
                  <td [class]="tableTdCls + ' font-semibold'">{{ s.nameAr }}</td>
                  <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ s.location }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold'">{{ countFor(s.id) }}</td>
                  <td [class]="tableTdCls + ' font-data'">{{ s.capacity }}</td>
                  <td [class]="tableTdCls"><app-status-label tone="success" [label]="app.t('نشط', 'Active')" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-modal [open]="open()" (closed)="open.set(false)" [title]="app.t('إضافة رف جديد', 'Add Shelf')" size="sm">
        <form id="sh-f" (ngSubmit)="save()" class="space-y-3">
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('كود الرف', 'Shelf Code') }}</label><input required name="code" [(ngModel)]="code" placeholder="SH-E1" [class]="inputCls + ' font-data'" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('اسم الرف', 'Name') }}</label><input required name="nameAr" [(ngModel)]="nameAr" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('الموقع داخل الصيدلية', 'Location') }}</label><input required name="location" [(ngModel)]="location" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('السعة الاستيعابية', 'Capacity') }}</label><input type="number" min="1" name="capacity" [(ngModel)]="capacity" [class]="inputCls + ' font-data'" /></div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="sh-f" [class]="btnPrimaryCls">{{ app.t('حفظ', 'Save') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class ShelvesComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  code = '';
  nameAr = '';
  location = '';
  capacity = '50';

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly inputCls = inputCls;

  countFor(id: string): number {
    return this.app.state().products.filter((p) => p.shelfId === id).length;
  }

  save(): void {
    if (!this.code.trim() || !this.nameAr.trim()) return;
    this.app.updateState((prev) => ({
      ...prev,
      shelves: [
        ...prev.shelves,
        { id: uid('sh'), code: this.code.trim(), nameAr: this.nameAr.trim(), nameEn: this.nameAr.trim(), location: this.location.trim(), capacity: Number(this.capacity) || 50, active: true },
      ],
    }));
    this.app.notify(this.app.t('تمت إضافة الرف', 'Shelf added'));
    this.code = '';
    this.nameAr = '';
    this.location = '';
    this.capacity = '50';
    this.open.set(false);
  }
}
