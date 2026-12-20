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
  selector: 'app-dosage-shortcuts',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, ModalComponent, PageHeaderComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('اختصارات الجرعة', 'Dosage Shortcuts')"
        [subtitle]="app.t('تستخدم تلقائياً عند طباعة ملصق الجرعة من شاشة البيع', 'Used directly on prescription labels in POS')"
      >
        <div actions>
          <button type="button" (click)="open.set(true)" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة اختصار', 'Add Shortcut') }}</span>
          </button>
        </div>
      </app-page-header>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الكود', 'Code') }}</th>
                <th [class]="tableThCls">{{ app.t('الاختصار', 'Shortcut') }}</th>
                <th [class]="tableThCls">{{ app.t('النص العربي الكامل', 'Arabic Text') }}</th>
                <th [class]="tableThCls">{{ app.t('النص الإنجليزي', 'English Text') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('حذف', 'Delete') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (d of app.state().dosageShortcuts; track d.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ d.code }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">{{ d.shortcut }}</td>
                  <td [class]="tableTdCls + ' font-semibold'">{{ d.textAr }}</td>
                  <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ d.textEn }}</td>
                  <td [class]="tableTdCls"><app-status-label [tone]="d.active ? 'success' : 'neutral'" [label]="d.active ? app.t('نشط', 'Active') : app.t('موقوف', 'Off')" /></td>
                  <td [class]="tableTdCls">
                    <button type="button" (click)="remove(d.id)" class="text-[#BA1A1A] p-1.5 hover:bg-[#BA1A1A]/10 rounded-lg cursor-pointer" aria-label="Delete">
                      <lucide-icon name="Trash2" [size]="16" />
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-modal [open]="open()" (closed)="open.set(false)" [title]="app.t('إضافة اختصار جرعة', 'New Dosage Shortcut')" size="sm">
        <form id="ds-form" (ngSubmit)="save()" class="space-y-3">
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('الاختصار (مثال: 1x3)', 'Shortcut') }}</label><input required name="sc" [(ngModel)]="shortcut" [class]="inputCls + ' font-data'" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('التعليمات بالعربية', 'Arabic Instructions') }}</label><input required name="ar" [(ngModel)]="textAr" [class]="inputCls" /></div>
          <div><label class="block text-xs font-semibold mb-1">{{ app.t('التعليمات بالإنجليزية', 'English Instructions') }}</label><input required name="en" [(ngModel)]="textEn" [class]="inputCls" /></div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="ds-form" [class]="btnPrimaryCls">{{ app.t('حفظ', 'Save') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class DosageShortcutsComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);
  shortcut = '';
  textAr = '';
  textEn = '';

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly inputCls = inputCls;

  remove(id: string): void {
    this.app.updateState((prev) => ({ ...prev, dosageShortcuts: prev.dosageShortcuts.filter((x) => x.id !== id) }));
  }

  save(): void {
    if (!this.shortcut.trim() || !this.textAr.trim()) return;
    this.app.updateState((prev) => ({
      ...prev,
      dosageShortcuts: [...prev.dosageShortcuts, { id: uid('ds'), code: `D-0${prev.dosageShortcuts.length + 1}`, shortcut: this.shortcut.trim(), textAr: this.textAr.trim(), textEn: this.textEn.trim(), active: true }],
    }));
    this.app.notify(this.app.t('تمت إضافة اختصار الجرعة', 'Dosage shortcut added'));
    this.shortcut = '';
    this.textAr = '';
    this.textEn = '';
    this.open.set(false);
  }
}
