import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AutoBackupConfig, BackupSnapshot } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { downloadJson, exportToExcel } from '../../shared/utils/format';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-backup',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, KpiCardComponent, ModalComponent, PageHeaderComponent, PaginationComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('النسخ الاحتياطي والاستعادة', 'Backup & Recovery Center')"
        [subtitle]="
          app.t(
            'حماية بيانات الصيدلية مع جدولة النسخ الاحتياطي التلقائي وتحديد الوقت وسجل كامل للنسخ المحفوظة',
            'Protect pharmacy data with scheduled automatic backups, custom run time, and full snapshot history'
          )
        "
      >
        <div actions class="flex flex-wrap items-center gap-2">
          <button type="button" (click)="createManualNow()" [class]="btnPrimaryCls">
            <lucide-icon name="Database" [size]="15" />
            <span>{{ app.t('إنشاء نسخة احتياطية الآن', 'Create Snapshot Now') }}</span>
          </button>
        </div>
      </app-page-header>

      <!-- KPI Overview -->
      <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <app-kpi-card
          [label]="app.t('حجم البيانات الحالية', 'Current Data Size')"
          [value]="currentSizeKb() + ' KB'"
          [sub]="app.t(app.state().products.length + ' صنف · ' + app.state().sales.length + ' فاتورة', app.state().products.length + ' items · ' + app.state().sales.length + ' sales')"
          icon="HardDrive"
          tone="blue"
        />
        <app-kpi-card
          [label]="app.t('حالة النسخ التلقائي', 'Auto-Backup Status')"
          [value]="app.state().autoBackup.enabled ? app.t('مفعّل', 'Active') : app.t('متوقف', 'Paused')"
          [sub]="app.t('الساعة ' + app.state().autoBackup.timeHHMM, 'At ' + app.state().autoBackup.timeHHMM)"
          icon="Clock"
          [tone]="app.state().autoBackup.enabled ? 'green' : 'amber'"
        />
        <app-kpi-card
          [label]="app.t('إجمالي النسخ المحفوظة', 'Saved Snapshots')"
          [value]="'' + backups().length"
          [sub]="app.t('الحد الأقصى ' + app.state().autoBackup.retentionCount + ' نسخة', 'Max ' + app.state().autoBackup.retentionCount + ' kept')"
          icon="Layers"
          tone="cyan"
        />
        <app-kpi-card
          [label]="app.t('آخر نسخة احتياطية', 'Last Backup')"
          [value]="lastBackupTimeShort()"
          [sub]="lastBackupTypeLabel()"
          icon="ShieldCheck"
          tone="green"
        />
      </section>

      <!-- Automatic Scheduled Backup Settings -->
      <div [class]="cardCls + ' p-5 sm:p-6 space-y-5'">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DFE2F3] dark:border-[#272C3B]">
          <div>
            <h2 class="text-base font-bold flex items-center gap-2 text-[#191B23] dark:text-[#E1E2ED]">
              <lucide-icon name="RefreshCw" [size]="18" class="text-[#0057D9]" />
              <span>{{ app.t('إعدادات النسخ الاحتياطي التلقائي المجدول', 'Automatic Scheduled Backup') }}</span>
            </h2>
            <p class="text-xs text-[#737686] mt-0.5">
              {{
                app.t(
                  'يعمل النظام في الخلفية لإنشاء نسخة احتياطية كاملة تلقائياً في الوقت المحدد دون أي تدخل يدوي.',
                  'Runs automatically in the background to snapshot your pharmacy database at the configured schedule.'
                )
              }}
            </p>
          </div>
          <label class="inline-flex items-center gap-2.5 cursor-pointer select-none shrink-0 px-3.5 py-2 rounded-xl border border-[#DFE2F3] dark:border-[#272C3B] bg-[#F4F6FC] dark:bg-[#0F131D]">
            <input type="checkbox" [(ngModel)]="scheduleForm.enabled" class="w-4 h-4 accent-[#0F7A43] cursor-pointer" />
            <span class="text-xs font-bold text-[#191B23] dark:text-[#E1E2ED]">
              {{ scheduleForm.enabled ? app.t('النسخ التلقائي مفعّل', 'Auto-Backup Enabled') : app.t('النسخ التلقائي متوقف', 'Auto-Backup Disabled') }}
            </span>
          </label>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('تكرار النسخ التلقائي', 'Backup Frequency') }}
            </label>
            <select [(ngModel)]="scheduleForm.frequency" [class]="inputCls">
              <option value="daily">{{ app.t('يومياً', 'Daily') }}</option>
              <option value="12h">{{ app.t('كل 12 ساعة', 'Every 12 Hours') }}</option>
              <option value="6h">{{ app.t('كل 6 ساعات', 'Every 6 Hours') }}</option>
              <option value="weekly">{{ app.t('أسبوعياً', 'Weekly') }}</option>
            </select>
          </div>

          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('وقت النسخ الاحتياطي التلقائي', 'Scheduled Time') }}
            </label>
            <input type="time" [(ngModel)]="scheduleForm.timeHHMM" dir="ltr" [class]="inputCls + ' font-data font-bold'" />
          </div>

          @if (scheduleForm.frequency === 'weekly') {
            <div>
              <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
                {{ app.t('يوم النسخ الأسبوعي', 'Day of Week') }}
              </label>
              <select [(ngModel)]="scheduleForm.dayOfWeek" [class]="inputCls">
                @for (d of weekDays; track d.val) {
                  <option [ngValue]="d.val">{{ app.t(d.ar, d.en) }}</option>
                }
              </select>
            </div>
          } @else {
            <div>
              <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
                {{ app.t('عدد النسخ المحتفظ بها', 'Retention Limit') }}
              </label>
              <select [(ngModel)]="scheduleForm.retentionCount" [class]="inputCls">
                <option [ngValue]="5">{{ app.t('آخر 5 نسخ', 'Last 5 snapshots') }}</option>
                <option [ngValue]="10">{{ app.t('آخر 10 نسخ', 'Last 10 snapshots') }}</option>
                <option [ngValue]="20">{{ app.t('آخر 20 نسخة', 'Last 20 snapshots') }}</option>
                <option [ngValue]="30">{{ app.t('آخر 30 نسخة', 'Last 30 snapshots') }}</option>
              </select>
            </div>
          }

          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('موعد التشغيل القادم', 'Next Scheduled Run') }}
            </label>
            <div class="px-3 py-2 text-xs font-semibold rounded-lg border border-[#DFE2F3] dark:border-[#272C3B] bg-[#F4F6FC] dark:bg-[#0F131D] text-[#0057D9] dark:text-[#60A5FA] min-h-[38px] flex items-center">
              {{ nextRunSummary() }}
            </div>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <label class="inline-flex items-center gap-2 text-xs text-[#424654] dark:text-[#C3C6D7] cursor-pointer">
            <input type="checkbox" [(ngModel)]="scheduleForm.includeIntegrations" class="w-4 h-4 accent-[#0057D9]" />
            <span>{{ app.t('تضمين إعدادات الدولة وبوابات الدفع وواجهات الربط في النسخة', 'Include country & API integration settings in backup') }}</span>
          </label>

          <div class="flex flex-wrap items-center gap-2">
            <button type="button" (click)="runAutoTestNow()" [class]="btnSecondaryCls">
              <lucide-icon name="PlayCircle" [size]="15" />
              <span>{{ app.t('تشغيل تجربة النسخ التلقائي الآن', 'Run Auto-Backup Test') }}</span>
            </button>
            <button type="button" (click)="saveSchedule()" [class]="btnPrimaryCls">
              <lucide-icon name="Save" [size]="15" />
              <span>{{ app.t('حفظ الجدولة', 'Save Schedule') }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Manual Export & Restore Tools -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div [class]="cardCls + ' p-5 space-y-3'">
          <h3 class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED] flex items-center gap-2">
            <lucide-icon name="Download" [size]="16" class="text-[#0057D9]" />
            <span>{{ app.t('تصدير خارجي للبيانات', 'Export Data Externally') }}</span>
          </h3>
          <p class="text-xs text-[#737686]">
            {{ app.t('قم بتحميل نسخة كاملة كملف احتياطي خارجي أو تصدير ملخص البيانات كملف إكسيل.', 'Download a full backup JSON file or export summary sheets to Excel.') }}
          </p>
          <div class="flex flex-wrap gap-2 pt-1">
            <button type="button" (click)="downloadFullJson()" [class]="btnPrimaryCls">
              <lucide-icon name="Download" [size]="15" />
              <span>{{ app.t('تحميل نسخة كاملة', 'Download Full JSON') }}</span>
            </button>
            <button type="button" (click)="exportExcelSummary()" [class]="btnSecondaryCls">
              <lucide-icon name="FileSpreadsheet" [size]="15" />
              <span>{{ app.t('تصدير ملخص إكسيل', 'Export Excel Summary') }}</span>
            </button>
          </div>
        </div>

        <div [class]="cardCls + ' p-5 space-y-3'">
          <h3 class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED] flex items-center gap-2">
            <lucide-icon name="Upload" [size]="16" class="text-[#0F7A43]" />
            <span>{{ app.t('استعادة من ملف أو إعادة الضبط', 'Restore From File or Reset') }}</span>
          </h3>
          <p class="text-xs text-[#737686]">
            {{ app.t('اختر ملف نسخة احتياطية محفوظ على جهازك لاسترجاع جميع البيانات فوراً.', 'Select a previously exported backup file from your device to restore data.') }}
          </p>
          <div class="flex flex-wrap gap-2 pt-1">
            <button type="button" (click)="fileInput.click()" [class]="btnSecondaryCls">
              <lucide-icon name="Upload" [size]="15" />
              <span>{{ app.t('استيراد ملف نسخة احتياطية', 'Import Backup File') }}</span>
            </button>
            <input #fileInput type="file" accept=".json" class="hidden" (change)="handleFileImport($event)" />
            <button type="button" (click)="resetModalOpen.set(true)" [class]="btnDangerCls">
              <lucide-icon name="RotateCcw" [size]="15" />
              <span>{{ app.t('استعادة البيانات الافتراضية', 'Reset Demo Data') }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Backup History Table -->
      <div [class]="cardCls + ' overflow-hidden'">
        <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">
              {{ app.t('سجل النسخ الاحتياطية المحفوظة', 'Backup Snapshot History') }}
            </h3>
            <p class="text-[11px] text-[#737686]">
              {{ app.t('يمكنك استعادة أي نسخة سابقة أو تنزيلها مباشرة أو حذفها.', 'Restore, download, or remove any saved snapshot below.') }}
            </p>
          </div>
          <span class="text-xs font-data font-bold text-[#0057D9] dark:text-[#60A5FA]">
            {{ backups().length }} {{ app.t('نسخة', 'snapshots') }}
          </span>
        </div>

        @if (backups().length === 0) {
          <div class="py-12 px-4 text-center space-y-2">
            <lucide-icon name="Database" [size]="28" class="mx-auto text-[#737686]/50" />
            <div class="text-sm font-semibold text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('لا توجد نسخ احتياطية محفوظة حتى الآن', 'No backup snapshots saved yet') }}
            </div>
            <p class="text-xs text-[#737686]">
              {{ app.t('اضغط على زر إنشاء نسخة احتياطية الآن أو انتظر موعد النسخ التلقائي.', 'Click Create Snapshot Now or wait for the scheduled auto-backup.') }}
            </p>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls">{{ app.t('النسخة والتاريخ', 'Snapshot & Date') }}</th>
                  <th [class]="tableThCls">{{ app.t('النوع', 'Type') }}</th>
                  <th [class]="tableThCls">{{ app.t('محتوى السجلات', 'Records') }}</th>
                  <th [class]="tableThCls">{{ app.t('الحجم', 'Size') }}</th>
                  <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (b of pagedBackups(); track b.id) {
                  <tr>
                    <td [class]="tableTdCls">
                      <div class="font-semibold text-[#191B23] dark:text-[#E1E2ED]">{{ b.label }}</div>
                      <div class="text-[11px] font-data text-[#737686]">{{ b.timestamp }}</div>
                    </td>
                    <td [class]="tableTdCls">
                      <app-status-label
                        [tone]="b.type === 'auto' ? 'info' : 'success'"
                        [label]="b.type === 'auto' ? app.t('تلقائي', 'Auto') : app.t('يدوي', 'Manual')"
                      />
                    </td>
                    <td [class]="tableTdCls + ' text-xs font-data text-[#424654] dark:text-[#C3C6D7]'">
                      {{ b.counts.products }} {{ app.t('صنف', 'items') }} ·
                      {{ b.counts.sales }} {{ app.t('فاتورة', 'sales') }} ·
                      {{ b.counts.customers }} {{ app.t('عميل', 'cust') }}
                    </td>
                    <td [class]="tableTdCls + ' font-data font-semibold'">
                      {{ (b.sizeBytes / 1024).toFixed(1) }} KB
                    </td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-1.5">
                        <button
                          type="button"
                          (click)="confirmRestoreTarget.set(b)"
                          [class]="btnSecondaryCls + ' px-2.5 py-1.5 text-[11px]'"
                        >
                          <lucide-icon name="RotateCcw" [size]="13" />
                          <span>{{ app.t('استعادة', 'Restore') }}</span>
                        </button>
                        <button
                          type="button"
                          (click)="downloadSnapshot(b)"
                          [class]="btnSecondaryCls + ' px-2 py-1.5'"
                          [title]="app.t('تحميل الملف', 'Download')"
                        >
                          <lucide-icon name="Download" [size]="14" />
                        </button>
                        <button
                          type="button"
                          (click)="app.deleteBackupSnapshot(b.id)"
                          [class]="btnDangerCls + ' px-2 py-1.5'"
                          [title]="app.t('حذف', 'Delete')"
                        >
                          <lucide-icon name="Trash2" [size]="14" />
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pagination
            [totalItems]="backups().length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        }
      </div>

      <!-- Restore Confirmation Modal -->
      <app-modal
        [open]="!!confirmRestoreTarget()"
        (closed)="confirmRestoreTarget.set(null)"
        [title]="app.t('تأكيد استعادة النسخة الاحتياطية', 'Confirm Backup Restore')"
        [subtitle]="confirmRestoreTarget()?.label || ''"
        size="sm"
      >
        <p class="text-xs text-[#424654] dark:text-[#C3C6D7] leading-relaxed">
          {{
            app.t(
              'سيتم استبدال بيانات الصيدلية الحالية بمحتوى هذه النسخة الاحتياطية مع الاحتفاظ بسجل النسخ الأخرى. هل تريد المتابعة؟',
              'Current pharmacy data will be replaced with this snapshot while keeping other backup history entries. Continue?'
            )
          }}
        </p>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmRestoreTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="executeRestore()" [class]="btnPrimaryCls">{{ app.t('تأكيد الاستعادة', 'Restore Now') }}</button>
        </div>
      </app-modal>

      <!-- Reset Demo Confirmation Modal -->
      <app-modal
        [open]="resetModalOpen()"
        (closed)="resetModalOpen.set(false)"
        [title]="app.t('تأكيد استعادة البيانات الافتراضية', 'Confirm Demo Data Reset')"
        size="sm"
      >
        <p class="text-xs text-[#424654] dark:text-[#C3C6D7] leading-relaxed">
          {{
            app.t(
              'سيتم مسح جميع التعديلات وإعادة النظام إلى البيانات التجريبية الافتراضية. يُنصح بأخذ نسخة احتياطية قبل المتابعة.',
              'All edits will be reset to the initial default dataset. Consider creating a backup snapshot first.'
            )
          }}
        </p>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="resetModalOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="executeReset()" [class]="btnDangerCls">{{ app.t('نعم، إعادة الضبط', 'Yes, Reset') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class BackupComponent {
  readonly app = inject(AppStateService);
  readonly confirmRestoreTarget = signal<BackupSnapshot | null>(null);
  readonly resetModalOpen = signal(false);
  readonly page = signal(1);
  readonly pageSize = signal(10);

  scheduleForm: AutoBackupConfig = { ...this.app.state().autoBackup };

  readonly weekDays = [
    { val: 6, ar: 'السبت', en: 'Saturday' },
    { val: 0, ar: 'الأحد', en: 'Sunday' },
    { val: 1, ar: 'الإثنين', en: 'Monday' },
    { val: 2, ar: 'الثلاثاء', en: 'Tuesday' },
    { val: 3, ar: 'الأربعاء', en: 'Wednesday' },
    { val: 4, ar: 'الخميس', en: 'Thursday' },
    { val: 5, ar: 'الجمعة', en: 'Friday' },
  ];

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly btnDangerCls = btnDangerCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;

  readonly backups = computed(() => this.app.state().backupHistory || []);
  readonly pagedBackups = computed(() => {
    const list = this.backups();
    const size = this.pageSize();
    const maxPage = Math.max(1, Math.ceil(list.length / size));
    const p = Math.min(this.page(), maxPage);
    const start = (p - 1) * size;
    return list.slice(start, start + size);
  });

  readonly currentSizeKb = computed(() => {
    const s = { ...this.app.state(), backupHistory: [] };
    return (new Blob([JSON.stringify(s)]).size / 1024).toFixed(1);
  });

  readonly lastBackupTimeShort = computed(() => {
    const first = this.backups()[0];
    return first ? first.timestamp.slice(5) : this.app.t('لا يوجد', 'None');
  });

  readonly lastBackupTypeLabel = computed(() => {
    const first = this.backups()[0];
    if (!first) return this.app.t('اضغط إنشاء نسخة الآن', 'Create your first backup');
    return first.type === 'auto' ? this.app.t('نسخة تلقائية مجدولة', 'Scheduled auto-backup') : this.app.t('نسخة يدوية', 'Manual snapshot');
  });

  nextRunSummary(): string {
    if (!this.scheduleForm.enabled) return this.app.t('الجدولة متوقفة', 'Schedule paused');
    const time = this.scheduleForm.timeHHMM || '23:00';
    if (this.scheduleForm.frequency === 'weekly') {
      const day = this.weekDays.find((d) => d.val === this.scheduleForm.dayOfWeek) || this.weekDays[6];
      return this.app.t(`كل ${day.ar} الساعة ${time}`, `Every ${day.en} at ${time}`);
    }
    if (this.scheduleForm.frequency === '6h') {
      return this.app.t(`كل 6 ساعات (المرجع ${time})`, `Every 6h (anchor ${time})`);
    }
    if (this.scheduleForm.frequency === '12h') {
      return this.app.t(`كل 12 ساعة (المرجع ${time})`, `Every 12h (anchor ${time})`);
    }
    return this.app.t(`يومياً الساعة ${time}`, `Daily at ${time}`);
  }

  saveSchedule(): void {
    this.app.saveAutoBackupConfig({ ...this.scheduleForm });
  }

  createManualNow(): void {
    this.app.createBackupSnapshot('manual');
  }

  runAutoTestNow(): void {
    this.app.saveAutoBackupConfig({ ...this.scheduleForm });
    this.app.createBackupSnapshot('auto', `نسخة تلقائية تجريبية (${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })})`);
  }

  downloadFullJson(): void {
    const payload = { ...this.app.state(), backupHistory: [] };
    downloadJson(`artech-pharmacy-backup-${new Date().toISOString().slice(0, 10)}.json`, payload);
    this.app.notify(this.app.t('تم تنزيل ملف النسخة الاحتياطية الكامل', 'Full backup downloaded'), 'success');
  }

  downloadSnapshot(b: BackupSnapshot): void {
    try {
      downloadJson(`artech-snapshot-${b.timestamp.replace(/[: ]/g, '-')}.json`, JSON.parse(b.payloadJson));
    } catch {
      this.app.notify(this.app.t('تعذر قراءة محتوى النسخة', 'Failed to read snapshot'), 'error');
    }
  }

  async exportExcelSummary(): Promise<void> {
    const s = this.app.state();
    await exportToExcel(
      'artech-pharmacy-summary',
      [this.app.t('القسم', 'Section'), this.app.t('عدد السجلات', 'Count')],
      [
        [this.app.t('الأصناف', 'Products'), s.products.length],
        [this.app.t('فواتير المبيعات', 'Sales Invoices'), s.sales.length],
        [this.app.t('فواتير المشتريات', 'Purchases'), s.purchases.length],
        [this.app.t('العملاء', 'Customers'), s.customers.length],
        [this.app.t('الموردين', 'Suppliers'), s.suppliers.length],
        [this.app.t('المستخدمين', 'Users'), s.users.length],
        [this.app.t('الأدوار الوظيفية', 'Roles'), s.roles.length],
        [this.app.t('المصروفات', 'Expenses'), s.expenses.length],
      ],
      'Backup Summary',
      this.app.lang() === 'ar'
    );
  }

  handleFileImport(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = this.app.importBackupJson(String(reader.result || ''));
      if (ok) {
        this.scheduleForm = { ...this.app.state().autoBackup };
      }
    };
    reader.readAsText(file);
    input.value = '';
  }

  executeRestore(): void {
    const target = this.confirmRestoreTarget();
    if (!target) return;
    this.app.restoreBackupSnapshot(target.id);
    this.scheduleForm = { ...this.app.state().autoBackup };
    this.confirmRestoreTarget.set(null);
  }

  executeReset(): void {
    this.app.resetDemoData();
    this.scheduleForm = { ...this.app.state().autoBackup };
    this.resetModalOpen.set(false);
  }
}
