import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { PrintService, ReportPrintKpi, ReportPrintOptions } from '../../core/services/print.service';
import { ModalComponent } from './modal.component';
import { ARTECH_LOGO_URL, exportToExcel } from '../utils/format';
import { btnPrimaryCls, btnSecondaryCls } from '../utils/ui-classes';

@Component({
  selector: 'app-print-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideAngularModule, ModalComponent],
  template: `
    <div class="inline-flex items-center gap-1.5 flex-wrap">
      <!-- Preview Button -->
      <button
        type="button"
        (click)="openPreview()"
        class="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border border-[#007FB2]/30 bg-[#007FB2]/10 text-[#007FB2] dark:text-[#38E1FF] hover:bg-[#007FB2] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        [title]="app.t('معاينة التقرير قبل الطباعة', 'Preview report before printing')"
      >
        <lucide-icon name="Eye" [size]="14" />
        <span>{{ app.t('معاينة', 'Preview') }}</span>
      </button>

      <!-- Print Button -->
      <button type="button" (click)="handlePrint()" [class]="btnCls">
        <lucide-icon name="Printer" [size]="14" />
        <span>{{ label() || app.t('طباعة', 'Print') }}</span>
      </button>

      <!-- Download PDF Button -->
      <button
        type="button"
        (click)="handlePdf()"
        class="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border border-[#BA1A1A]/25 bg-[#BA1A1A]/8 text-[#BA1A1A] dark:text-[#FFB4AB] hover:bg-[#BA1A1A] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        [title]="app.t('تنزيل التقرير كملف PDF', 'Download report as PDF')"
      >
        <lucide-icon name="FileDown" [size]="14" />
        <span>PDF</span>
      </button>

      @if (showExcel()) {
        <button
          type="button"
          (click)="handleExcel()"
          class="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border border-[#0F7A43]/25 bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7] hover:bg-[#0F7A43] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          [title]="app.t('تصدير ملف Excel (.xlsx)', 'Export Excel (.xlsx)')"
        >
          <lucide-icon name="FileSpreadsheet" [size]="14" />
          <span>.xlsx</span>
        </button>
      }
    </div>

    <!-- In-App Report Preview Modal -->
    <app-modal
      [open]="previewOpen()"
      [title]="previewData()?.title || app.t('معاينة التقرير', 'Report Preview')"
      [subtitle]="previewData()?.subtitle || app.t('معاينة نسخة الطباعة الرسمية', 'Official print layout preview')"
      icon="FileText"
      size="2xl"
      (closed)="previewOpen.set(false)"
    >
      @if (previewData(); as data) {
        <div class="bg-white text-[#0F172A] rounded-xl border border-[#CBD5E1] p-6 shadow-inner space-y-5">
          <!-- Report Header -->
          <div class="flex items-center justify-between gap-4 border-b-2 border-[#0057D9] pb-4">
            <div class="flex items-center gap-3">
              <img [src]="app.brandingLogos().printLogo" alt="ARTech" class="h-11 w-auto object-contain" />
              <div>
                <h3 class="text-lg font-extrabold text-[#061A4D]">{{ data.title }}</h3>
                @if (data.subtitle) {
                  <p class="text-xs text-[#475569]">{{ data.subtitle }}</p>
                }
              </div>
            </div>
            <div class="text-end text-[11px] text-[#475569] space-y-0.5">
              <div class="font-bold text-[#0F172A]">{{ app.lang() === 'ar' ? app.state().storeSettings.storeNameAr : app.state().storeSettings.storeNameEn }}</div>
              <div>{{ app.state().storeSettings.branchName }}</div>
              <div>{{ app.t('عدد السجلات:', 'Rows:') }} <strong class="font-mono">{{ data.rows.length }}</strong></div>
            </div>
          </div>

          <!-- KPIs -->
          @if (data.kpis && data.kpis.length > 0) {
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
              @for (k of data.kpis; track k.label) {
                <div class="border border-[#CBD5E1] rounded-lg p-3 bg-[#F8FAFC]">
                  <div class="text-[10px] font-semibold text-[#475569]">{{ k.label }}</div>
                  <div class="text-sm font-extrabold font-mono text-[#061A4D] mt-0.5">{{ k.value }}</div>
                </div>
              }
            </div>
          }

          <!-- Table -->
          <div class="overflow-x-auto border border-[#CBD5E1] rounded-lg">
            <table class="w-full border-collapse text-xs">
              <thead>
                <tr>
                  @for (h of data.headers; track $index) {
                    <th class="bg-[#061A4D] text-white font-bold px-3 py-2 text-start border border-[#061A4D] whitespace-nowrap">{{ h }}</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (row of data.rows; track $index) {
                  <tr class="even:bg-[#F8FAFC]">
                    @for (cell of row; track $index) {
                      <td class="px-3 py-2 border border-[#E2E8F0] whitespace-nowrap">{{ cell }}</td>
                    }
                  </tr>
                } @empty {
                  <tr>
                    <td [attr.colspan]="data.headers.length || 1" class="text-center py-8 text-[#64748B]">
                      {{ app.t('لا توجد بيانات متاحة للمعاينة', 'No data available to preview') }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <div footer class="flex items-center gap-2 flex-wrap">
        <button type="button" (click)="handleExcelFromPreview()" [class]="btnSecondary">
          <lucide-icon name="FileSpreadsheet" [size]="14" />
          <span>{{ app.t('تصدير Excel (.xlsx)', 'Export Excel (.xlsx)') }}</span>
        </button>
        <button type="button" (click)="handlePdf()" class="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#BA1A1A] hover:bg-[#93000A] text-white transition-colors cursor-pointer">
          <lucide-icon name="FileDown" [size]="15" />
          <span>{{ app.t('تنزيل PDF', 'Download PDF') }}</span>
        </button>
        <button type="button" (click)="handlePrint()" [class]="btnPrimary">
          <lucide-icon name="Printer" [size]="15" />
          <span>{{ app.t('طباعة الآن', 'Print Now') }}</span>
        </button>
      </div>
    </app-modal>
  `,
})
export class PrintButtonComponent {
  readonly app = inject(AppStateService);
  private readonly printService = inject(PrintService);
  readonly label = input<string>('');
  readonly title = input<string>('');
  readonly subtitle = input<string>('');
  readonly headers = input<string[] | null>(null);
  readonly rows = input<(string | number)[][] | null>(null);
  readonly kpis = input<ReportPrintKpi[] | undefined>(undefined);
  readonly showExcel = input<boolean>(false);

  readonly previewOpen = signal(false);
  readonly previewData = signal<ReportPrintOptions | null>(null);
  readonly logoUrl = ARTECH_LOGO_URL;
  readonly btnCls = btnSecondaryCls;
  readonly btnPrimary = btnPrimaryCls;
  readonly btnSecondary = btnSecondaryCls;

  private resolveReport(): ReportPrintOptions | null {
    const hdrs = this.headers();
    const rws = this.rows();
    if (hdrs && rws) {
      return {
        title: this.title() || this.app.t('تقرير النظام', 'System Report'),
        subtitle: this.subtitle() || undefined,
        headers: hdrs,
        rows: rws,
        kpis: this.kpis(),
      };
    }
    return this.printService.captureCurrentPageReport(this.title() || undefined, this.subtitle() || undefined);
  }

  openPreview(): void {
    const data = this.resolveReport();
    if (data) {
      this.previewData.set(data);
      this.previewOpen.set(true);
    }
  }

  handlePrint(): void {
    const data = this.resolveReport();
    if (data) this.printService.printReport(data);
  }

  handlePdf(): void {
    const data = this.resolveReport();
    if (data) this.printService.downloadReportAsPdf(data);
  }

  async handleExcel(): Promise<void> {
    const data = this.resolveReport();
    if (!data) return;
    await exportToExcel(data.title, data.headers, data.rows, data.title.slice(0, 31), this.app.lang() === 'ar');
    this.app.notify(this.app.t('تم تنزيل ملف Excel (.xlsx) بنجاح', 'Excel (.xlsx) downloaded successfully'), 'success');
  }

  async handleExcelFromPreview(): Promise<void> {
    const data = this.previewData();
    if (!data) return;
    await exportToExcel(data.title, data.headers, data.rows, data.title.slice(0, 31), this.app.lang() === 'ar');
    this.app.notify(this.app.t('تم تنزيل ملف Excel (.xlsx) بنجاح', 'Excel (.xlsx) downloaded successfully'), 'success');
  }
}
