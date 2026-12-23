import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { PrintTemplatesConfig } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { PrintService } from '../../core/services/print.service';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { formatMoney, todayISO } from '../../shared/utils/format';
import { mergePrintTemplates } from '../../shared/utils/print-templates';
import { btnPrimaryCls, btnSecondaryCls, cardCls, inputCls } from '../../shared/utils/ui-classes';

type TemplateTab = 'thermal' | 'a4Invoice' | 'reports' | 'barcodes' | 'certificate';

@Component({
  selector: 'app-print-templates',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, PageHeaderComponent],
  template: `
    <div class="space-y-6">
      <app-page-header
        [title]="app.t('قوالب الطباعة والتقارير', 'Print & Report Templates')"
        [subtitle]="
          app.t(
            'تحكّم كامل في شكل ومحتوى وألوان جميع التقارير والفواتير والملصقات والشهادات مع معاينة مباشرة',
            'Customize layout, branding, colors, visible fields and footers across all receipts, invoices, reports & labels'
          )
        "
      >
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" (click)="resetDefaults()" [class]="btnSecondaryCls">
            <lucide-icon name="RotateCcw" [size]="15" />
            <span>{{ app.t('استعادة الافتراضي', 'Reset') }}</span>
          </button>
          <button type="button" (click)="testPrint()" [class]="btnSecondaryCls">
            <lucide-icon name="Printer" [size]="15" />
            <span>{{ app.t('طباعة تجريبية', 'Test Print') }}</span>
          </button>
          <button type="button" (click)="saveAll()" [class]="btnPrimaryCls">
            <lucide-icon name="Save" [size]="15" />
            <span>{{ app.t('حفظ وتطبيق', 'Save & Apply') }}</span>
          </button>
        </div>
      </app-page-header>

      <!-- Document Type Segmented Tabs -->
      <div class="flex items-center gap-1.5 p-1.5 rounded-xl bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] overflow-x-auto">
        @for (t of tabs(); track t.id) {
          <button
            type="button"
            (click)="activeTab.set(t.id)"
            [class]="
              activeTab() === t.id
                ? 'inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0057D9] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer shadow-sm transition-colors'
                : 'inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[#424654] dark:text-[#C3C6D7] hover:bg-[#F2F3FE] dark:hover:bg-[#1D2230] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors'
            "
          >
            <lucide-icon [name]="t.icon" [size]="15" />
            <span>{{ t.label }}</span>
          </button>
        }
      </div>

      <!-- Studio Split View: Controls + Sticky Live Preview -->
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <!-- Controls Panel -->
        <div class="xl:col-span-7 space-y-5">
          @if (activeTab() === 'thermal') {
            <div [class]="cardCls + ' overflow-hidden'">
              <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center gap-2.5">
                <lucide-icon name="Receipt" [size]="18" class="text-[#0057D9]" />
                <h2 class="text-sm font-bold">{{ app.t('إعدادات فاتورة الكاشير الحرارية', 'Thermal Cashier Receipt') }}</h2>
              </div>
              <div class="p-5 space-y-5">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('عرض الورق', 'Paper Width') }}</label>
                    <div class="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        (click)="draft.thermal.paperWidth = '80mm'"
                        [class]="draft.thermal.paperWidth === '80mm' ? 'py-2 rounded-lg bg-[#0057D9] text-white text-xs font-bold cursor-pointer' : 'py-2 rounded-lg border border-[#CBD5E1] dark:border-[#323747] text-xs font-bold cursor-pointer'"
                      >80mm</button>
                      <button
                        type="button"
                        (click)="draft.thermal.paperWidth = '58mm'"
                        [class]="draft.thermal.paperWidth === '58mm' ? 'py-2 rounded-lg bg-[#0057D9] text-white text-xs font-bold cursor-pointer' : 'py-2 rounded-lg border border-[#CBD5E1] dark:border-[#323747] text-xs font-bold cursor-pointer'"
                      >58mm</button>
                    </div>
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('حجم الخط (px)', 'Font Size (px)') }}</label>
                    <input type="number" min="8" max="14" step="0.5" [(ngModel)]="draft.thermal.fontSizePx" [class]="inputCls + ' font-data tabular-nums'" />
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('ارتفاع الشعار (px)', 'Logo Height (px)') }}</label>
                    <input type="number" min="24" max="72" [(ngModel)]="draft.thermal.logoHeightPx" [class]="inputCls + ' font-data tabular-nums'" />
                  </div>
                </div>

                <div>
                  <label class="block text-xs font-bold mb-2">{{ app.t('لون التمييز الرئيسي', 'Accent Color') }}</label>
                  <div class="flex flex-wrap items-center gap-2">
                    @for (c of palette; track c) {
                      <button
                        type="button"
                        (click)="draft.thermal.accentColor = c"
                        [style.background]="c"
                        [class]="draft.thermal.accentColor === c ? 'w-7 h-7 rounded-lg ring-2 ring-offset-2 ring-[#0057D9] cursor-pointer' : 'w-7 h-7 rounded-lg border border-black/15 cursor-pointer'"
                      ></button>
                    }
                    <input type="color" [(ngModel)]="draft.thermal.accentColor" class="w-9 h-8 rounded border border-[#CBD5E1] cursor-pointer" />
                  </div>
                </div>

                <div class="pt-4 border-t border-[#EDEDF8] dark:border-[#272C3B]">
                  <div class="text-xs font-bold text-[#64748B] mb-3">{{ app.t('العناصر الظاهرة في الإيصال', 'Visible Receipt Elements') }}</div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold">
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.thermal.showLogo" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('إظهار الشعار', 'Show Logo') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.thermal.showBranch" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('اسم الفرع', 'Branch Name') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.thermal.showAddress" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('العنوان', 'Address') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.thermal.showPhone" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('رقم الهاتف', 'Phone Number') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.thermal.showTaxNumber" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('الرقم الضريبي', 'VAT / Tax Number') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.thermal.showLicenseNumber" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('رقم الترخيص', 'License Number') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.thermal.showEInvoiceBadge" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('شارة الفاتورة الإلكترونية', 'E-Invoice Badge') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.thermal.showCustomer" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('اسم العميل', 'Customer Name') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.thermal.showCashier" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('اسم الكاشير', 'Cashier Name') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.thermal.showDosageNotes" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('ملاحظات الجرعة للأصناف', 'Dosage Notes') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.thermal.showQrCode" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('إظهار رمز QR', 'Show QR Code') }}</label>
                  </div>
                </div>

                <div class="pt-4 border-t border-[#EDEDF8] dark:border-[#272C3B] grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('النص أسفل رمز QR (عربي)', 'QR Caption (AR)') }}</label>
                    <input [(ngModel)]="draft.thermal.qrCaptionAr" [class]="inputCls" />
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('النص أسفل رمز QR (إنجليزي)', 'QR Caption (EN)') }}</label>
                    <input [(ngModel)]="draft.thermal.qrCaptionEn" dir="ltr" [class]="inputCls" />
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('عبارة الترحيب الختامية (عربي)', 'Closing Greeting (AR)') }}</label>
                    <input [(ngModel)]="draft.thermal.thanksAr" [class]="inputCls" />
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('عبارة الترحيب الختامية (إنجليزي)', 'Closing Greeting (EN)') }}</label>
                    <input [(ngModel)]="draft.thermal.thanksEn" dir="ltr" [class]="inputCls" />
                  </div>
                  <div class="sm:col-span-2">
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('تذييل الإيصال / سياسة الاسترجاع (عربي)', 'Footer / Return Policy (AR)') }}</label>
                    <textarea rows="2" [(ngModel)]="draft.thermal.footerAr" [class]="inputCls"></textarea>
                  </div>
                  <div class="sm:col-span-2">
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('تذييل الإيصال (إنجليزي)', 'Footer / Return Policy (EN)') }}</label>
                    <textarea rows="2" [(ngModel)]="draft.thermal.footerEn" dir="ltr" [class]="inputCls"></textarea>
                  </div>
                </div>
              </div>
            </div>
          }

          @if (activeTab() === 'a4Invoice') {
            <div [class]="cardCls + ' overflow-hidden'">
              <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center gap-2.5">
                <lucide-icon name="FileText" [size]="18" class="text-[#0057D9]" />
                <h2 class="text-sm font-bold">{{ app.t('إعدادات الفاتورة الرسمية A4', 'Official A4 Tax Invoice') }}</h2>
              </div>
              <div class="p-5 space-y-5">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('عنوان الفاتورة (عربي)', 'Title (AR)') }}</label>
                    <input [(ngModel)]="draft.a4Invoice.titleAr" [class]="inputCls" />
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('عنوان الفاتورة (إنجليزي)', 'Title (EN)') }}</label>
                    <input [(ngModel)]="draft.a4Invoice.titleEn" dir="ltr" [class]="inputCls" />
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label class="block text-xs font-bold mb-2">{{ app.t('اللون الأساسي', 'Primary Color') }}</label>
                    <div class="flex flex-wrap items-center gap-2">
                      @for (c of palette; track c) {
                        <button type="button" (click)="draft.a4Invoice.accentColor = c" [style.background]="c" [class]="draft.a4Invoice.accentColor === c ? 'w-7 h-7 rounded-lg ring-2 ring-offset-2 ring-[#0057D9] cursor-pointer' : 'w-7 h-7 rounded-lg border border-black/15 cursor-pointer'"></button>
                      }
                      <input type="color" [(ngModel)]="draft.a4Invoice.accentColor" class="w-9 h-8 rounded border border-[#CBD5E1] cursor-pointer" />
                    </div>
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-2">{{ app.t('اللون الداكن / رأس الجدول', 'Secondary / Header Color') }}</label>
                    <div class="flex flex-wrap items-center gap-2">
                      @for (c of palette; track c) {
                        <button type="button" (click)="draft.a4Invoice.secondaryColor = c" [style.background]="c" [class]="draft.a4Invoice.secondaryColor === c ? 'w-7 h-7 rounded-lg ring-2 ring-offset-2 ring-[#0057D9] cursor-pointer' : 'w-7 h-7 rounded-lg border border-black/15 cursor-pointer'"></button>
                      }
                      <input type="color" [(ngModel)]="draft.a4Invoice.secondaryColor" class="w-9 h-8 rounded border border-[#CBD5E1] cursor-pointer" />
                    </div>
                  </div>
                </div>

                <div class="pt-4 border-t border-[#EDEDF8] dark:border-[#272C3B]">
                  <div class="text-xs font-bold text-[#64748B] mb-3">{{ app.t('العناصر الظاهرة في فاتورة A4', 'Visible A4 Elements') }}</div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold">
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.a4Invoice.showLogo" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('إظهار الشعار', 'Show Logo') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.a4Invoice.showBranch" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('اسم الفرع', 'Branch Name') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.a4Invoice.showAddress" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('العنوان', 'Address') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.a4Invoice.showPhone" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('رقم الهاتف', 'Phone') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.a4Invoice.showTaxNumber" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('الرقم الضريبي', 'VAT Number') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.a4Invoice.showLicenseNumber" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('رقم الترخيص', 'License Number') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.a4Invoice.showEInvoiceBadge" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('وصف الفاتورة الإلكترونية', 'E-Invoice Subtitle') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.a4Invoice.showQrCode" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('إظهار رمز QR', 'Show QR Code') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.a4Invoice.showSignatures" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('خانات التوقيع أسفل الفاتورة', 'Signature Lines') }}</label>
                  </div>
                </div>

                <div class="pt-4 border-t border-[#EDEDF8] dark:border-[#272C3B] grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('تسمية رمز QR (عربي)', 'QR Caption (AR)') }}</label>
                    <input [(ngModel)]="draft.a4Invoice.qrCaptionAr" [class]="inputCls" />
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('تسمية رمز QR (إنجليزي)', 'QR Caption (EN)') }}</label>
                    <input [(ngModel)]="draft.a4Invoice.qrCaptionEn" dir="ltr" [class]="inputCls" />
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('التوقيع الأول', 'First Signature') }}</label>
                    <input [(ngModel)]="draft.a4Invoice.sigRightAr" [class]="inputCls" />
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('التوقيع الثاني', 'Second Signature') }}</label>
                    <input [(ngModel)]="draft.a4Invoice.sigLeftAr" [class]="inputCls" />
                  </div>
                  <div class="sm:col-span-2">
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('تذييل الفاتورة (عربي)', 'Footer (AR)') }}</label>
                    <textarea rows="2" [(ngModel)]="draft.a4Invoice.footerAr" [class]="inputCls"></textarea>
                  </div>
                </div>
              </div>
            </div>
          }

          @if (activeTab() === 'reports') {
            <div [class]="cardCls + ' overflow-hidden'">
              <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center gap-2.5">
                <lucide-icon name="BarChart3" [size]="18" class="text-[#0057D9]" />
                <h2 class="text-sm font-bold">{{ app.t('إعدادات جميع التقارير وملفات PDF', 'All Reports & PDF Exports') }}</h2>
              </div>
              <div class="p-5 space-y-5">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('اتجاه الصفحة الافتراضي', 'Default Orientation') }}</label>
                    <select [(ngModel)]="draft.reports.defaultOrientation" [class]="inputCls">
                      <option value="auto">{{ app.t('تلقائي حسب عدد الأعمدة', 'Auto (by columns)') }}</option>
                      <option value="portrait">{{ app.t('عمودي (Portrait)', 'Portrait') }}</option>
                      <option value="landscape">{{ app.t('أفقي (Landscape)', 'Landscape') }}</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('حجم الخط (px)', 'Font Size (px)') }}</label>
                    <input type="number" min="8.5" max="13" step="0.5" [(ngModel)]="draft.reports.fontSizePx" [class]="inputCls + ' font-data tabular-nums'" />
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label class="block text-xs font-bold mb-2">{{ app.t('لون الخط والتمييز', 'Accent Color') }}</label>
                    <div class="flex flex-wrap items-center gap-2">
                      @for (c of palette; track c) {
                        <button type="button" (click)="draft.reports.accentColor = c" [style.background]="c" [class]="draft.reports.accentColor === c ? 'w-7 h-7 rounded-lg ring-2 ring-offset-2 ring-[#0057D9] cursor-pointer' : 'w-7 h-7 rounded-lg border border-black/15 cursor-pointer'"></button>
                      }
                      <input type="color" [(ngModel)]="draft.reports.accentColor" class="w-9 h-8 rounded border border-[#CBD5E1] cursor-pointer" />
                    </div>
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-2">{{ app.t('لون خلفية رأس الجدول', 'Table Header Color') }}</label>
                    <div class="flex flex-wrap items-center gap-2">
                      @for (c of palette; track c) {
                        <button type="button" (click)="draft.reports.tableHeaderColor = c" [style.background]="c" [class]="draft.reports.tableHeaderColor === c ? 'w-7 h-7 rounded-lg ring-2 ring-offset-2 ring-[#0057D9] cursor-pointer' : 'w-7 h-7 rounded-lg border border-black/15 cursor-pointer'"></button>
                      }
                      <input type="color" [(ngModel)]="draft.reports.tableHeaderColor" class="w-9 h-8 rounded border border-[#CBD5E1] cursor-pointer" />
                    </div>
                  </div>
                </div>

                <div class="pt-4 border-t border-[#EDEDF8] dark:border-[#272C3B]">
                  <div class="text-xs font-bold text-[#64748B] mb-3">{{ app.t('خيارات التقرير والعرض', 'Report Display Options') }}</div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold">
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.reports.showLogo" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('إظهار الشعار في الترويسة', 'Show Header Logo') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.reports.showBranch" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('إظهار اسم الفرع', 'Show Branch') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.reports.showPrintDate" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('إظهار تاريخ ووقت الطباعة', 'Show Print Date') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.reports.showUserName" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('إظهار اسم المستخدم', 'Show Printed By') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.reports.showRowCount" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('إظهار عدد السجلات', 'Show Row Count') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.reports.showKpis" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('إظهار بطاقات المؤشرات (KPIs)', 'Show KPI Cards') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.reports.stripedRows" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('تظليل الصفوف المتبادل', 'Striped Rows') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.reports.borderedCells" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('حدود كاملة حول الخلايا', 'Full Cell Borders') }}</label>
                    <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.reports.showSignatures" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('إضافة خانات التوقيع والاعتماد', 'Signature Block') }}</label>
                  </div>
                </div>

                <div class="pt-4 border-t border-[#EDEDF8] dark:border-[#272C3B] grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('التوقيع الأول', 'Prepared By Label') }}</label>
                    <input [(ngModel)]="draft.reports.sigRightAr" [class]="inputCls" />
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('التوقيع الثاني', 'Approved By Label') }}</label>
                    <input [(ngModel)]="draft.reports.sigLeftAr" [class]="inputCls" />
                  </div>
                  <div class="sm:col-span-2">
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('نص تذييل التقارير (عربي)', 'Report Footer (AR)') }}</label>
                    <input [(ngModel)]="draft.reports.footerAr" [class]="inputCls" />
                  </div>
                  <div class="sm:col-span-2">
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('نص تذييل التقارير (إنجليزي)', 'Report Footer (EN)') }}</label>
                    <input [(ngModel)]="draft.reports.footerEn" dir="ltr" [class]="inputCls" />
                  </div>
                </div>
              </div>
            </div>
          }

          @if (activeTab() === 'barcodes') {
            <div [class]="cardCls + ' overflow-hidden'">
              <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center gap-2.5">
                <lucide-icon name="QrCode" [size]="18" class="text-[#0057D9]" />
                <h2 class="text-sm font-bold">{{ app.t('إعدادات ملصقات الباركود', 'Barcode Stickers Sheet') }}</h2>
              </div>
              <div class="p-5 space-y-5">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('عدد الملصقات في الصف', 'Labels Per Row') }}</label>
                    <div class="grid grid-cols-3 gap-2">
                      @for (col of [2, 3, 4]; track col) {
                        <button
                          type="button"
                          (click)="setBarcodeCols(col)"
                          [class]="draft.barcodes.columnsPerRow === col ? 'py-2 rounded-lg bg-[#0057D9] text-white text-xs font-bold cursor-pointer' : 'py-2 rounded-lg border border-[#CBD5E1] dark:border-[#323747] text-xs font-bold cursor-pointer'"
                        >{{ col }} {{ app.t('ملصق', 'cols') }}</button>
                      }
                    </div>
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-2">{{ app.t('لون السعر', 'Price Color') }}</label>
                    <div class="flex flex-wrap items-center gap-2">
                      @for (c of palette; track c) {
                        <button type="button" (click)="draft.barcodes.priceColor = c" [style.background]="c" [class]="draft.barcodes.priceColor === c ? 'w-7 h-7 rounded-lg ring-2 ring-offset-2 ring-[#0057D9] cursor-pointer' : 'w-7 h-7 rounded-lg border border-black/15 cursor-pointer'"></button>
                      }
                      <input type="color" [(ngModel)]="draft.barcodes.priceColor" class="w-9 h-8 rounded border border-[#CBD5E1] cursor-pointer" />
                    </div>
                  </div>
                </div>
                <div class="pt-4 border-t border-[#EDEDF8] dark:border-[#272C3B] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-semibold">
                  <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.barcodes.showStoreName" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('اسم الصيدلية', 'Store Name') }}</label>
                  <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.barcodes.showPrice" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('السعر', 'Price') }}</label>
                  <label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" [(ngModel)]="draft.barcodes.showExpiryDate" class="w-4 h-4 accent-[#0057D9]" /> {{ app.t('تاريخ الانتهاء', 'Expiry Date') }}</label>
                </div>
              </div>
            </div>
          }

          @if (activeTab() === 'certificate') {
            <div [class]="cardCls + ' overflow-hidden'">
              <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center gap-2.5">
                <lucide-icon name="Award" [size]="18" class="text-[#0057D9]" />
                <h2 class="text-sm font-bold">{{ app.t('إعدادات شهادة الترخيص الرسمية', 'License Certificate Template') }}</h2>
              </div>
              <div class="p-5 space-y-5">
                <div>
                  <label class="block text-xs font-bold mb-2">{{ app.t('لون الإطار الرئيسي', 'Primary Frame Color') }}</label>
                  <div class="flex flex-wrap items-center gap-2">
                    @for (c of palette; track c) {
                      <button type="button" (click)="draft.certificate.accentColor = c" [style.background]="c" [class]="draft.certificate.accentColor === c ? 'w-7 h-7 rounded-lg ring-2 ring-offset-2 ring-[#0057D9] cursor-pointer' : 'w-7 h-7 rounded-lg border border-black/15 cursor-pointer'"></button>
                    }
                    <input type="color" [(ngModel)]="draft.certificate.accentColor" class="w-9 h-8 rounded border border-[#CBD5E1] cursor-pointer" />
                  </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('عنوان الشارة (عربي)', 'Badge Text (AR)') }}</label>
                    <input [(ngModel)]="draft.certificate.badgeAr" [class]="inputCls" />
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('عنوان الشارة (إنجليزي)', 'Badge Text (EN)') }}</label>
                    <input [(ngModel)]="draft.certificate.badgeEn" dir="ltr" [class]="inputCls" />
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('اسم الجهة المُصدرة', 'Issuer Name') }}</label>
                    <input [(ngModel)]="draft.certificate.issuerName" [class]="inputCls" />
                  </div>
                  <div>
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('الوحدة المُصدرة (عربي)', 'Issuer Unit (AR)') }}</label>
                    <input [(ngModel)]="draft.certificate.issuerUnitAr" [class]="inputCls" />
                  </div>
                  <div class="sm:col-span-2">
                    <label class="block text-xs font-bold mb-1.5">{{ app.t('ملاحظة التوثيق أسفل الشهادة (عربي)', 'Verification Note (AR)') }}</label>
                    <input [(ngModel)]="draft.certificate.noteAr" [class]="inputCls" />
                  </div>
                </div>
                <label class="flex items-center gap-2.5 text-xs font-semibold cursor-pointer">
                  <input type="checkbox" [(ngModel)]="draft.certificate.showQrCode" class="w-4 h-4 accent-[#0057D9]" />
                  {{ app.t('إظهار رمز QR للتحقق في الشهادة', 'Show QR Code on Certificate') }}
                </label>
              </div>
            </div>
          }
        </div>

        <!-- Sticky Live Preview -->
        <div class="xl:col-span-5 xl:sticky xl:top-20">
          <div [class]="cardCls + ' overflow-hidden'">
            <div class="px-5 py-3.5 border-b border-[#DFE2F3] dark:border-[#272C3B] bg-[#F8FAFF] dark:bg-[#0F131D]/70 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 text-xs font-bold text-[#191B23] dark:text-[#E1E2ED]">
                <lucide-icon name="Eye" [size]="15" class="text-[#0057D9]" />
                <span>{{ app.t('معاينة مباشرة للتصميم', 'Live Print Preview') }}</span>
              </div>
              <span class="text-[11px] font-semibold text-[#64748B]">
                {{ activeTab() === 'thermal' ? draft.thermal.paperWidth : 'A4' }}
              </span>
            </div>

            <div class="p-5 bg-[#EDEDF8] dark:bg-[#0D1119] flex justify-center overflow-x-auto">
              @if (activeTab() === 'thermal') {
                <div
                  class="bg-white text-[#0F172A] rounded-lg shadow-md p-4 space-y-2 transition-all"
                  [style.width]="draft.thermal.paperWidth === '58mm' ? '220px' : '290px'"
                  [style.fontSize.px]="draft.thermal.fontSizePx"
                >
                  <div class="text-center space-y-0.5">
                    @if (draft.thermal.showLogo) {
                      <img [src]="app.brandingLogos().printLogo" alt="logo" class="mx-auto object-contain mb-1" [style.height.px]="draft.thermal.logoHeightPx" />
                    }
                    <div class="font-extrabold text-sm" [style.color]="draft.thermal.accentColor">{{ storeName() }}</div>
                    @if (draft.thermal.showBranch) {
                      <div class="text-[10px] text-[#475569]">{{ app.state().storeSettings.branchName }}</div>
                    }
                    @if (draft.thermal.showAddress) {
                      <div class="text-[10px] text-[#475569]">{{ app.state().storeSettings.address }}</div>
                    }
                    @if (draft.thermal.showPhone) {
                      <div class="text-[10px] text-[#475569] font-data">{{ app.state().storeSettings.phone }}</div>
                    }
                    @if (draft.thermal.showTaxNumber) {
                      <div class="text-[9.5px] text-[#475569] font-data">{{ app.t('الضريبي:', 'VAT:') }} {{ app.state().storeSettings.taxNumber || '310488291000003' }}</div>
                    }
                    @if (draft.thermal.showLicenseNumber) {
                      <div class="text-[9.5px] text-[#475569] font-data">{{ app.t('الترخيص:', 'Lic:') }} {{ app.state().storeSettings.licenseNumber || 'PH-2026-4410' }}</div>
                    }
                    @if (draft.thermal.showEInvoiceBadge) {
                      <div class="inline-block mt-1 px-2 py-0.5 rounded border text-[9px] font-bold" [style.borderColor]="draft.thermal.accentColor" [style.color]="draft.thermal.accentColor">
                        {{ app.t(app.countryProfile().eInvoiceLabelAr, app.countryProfile().eInvoiceLabelEn) }}
                      </div>
                    }
                  </div>
                  <div class="border-t border-dashed border-[#94A3B8] pt-2 text-[10px] space-y-0.5">
                    <div class="flex justify-between"><span>{{ app.t('رقم الفاتورة:', 'Inv:') }}</span><span class="font-data font-bold">INV-2026-8432</span></div>
                    @if (draft.thermal.showCustomer) {
                      <div class="flex justify-between"><span>{{ app.t('العميل:', 'Customer:') }}</span><span class="font-bold">{{ app.t('عميل نقدي عام', 'Walk-in') }}</span></div>
                    }
                    @if (draft.thermal.showCashier) {
                      <div class="flex justify-between"><span>{{ app.t('الكاشير:', 'Cashier:') }}</span><span>{{ app.currentUser()?.name || 'د. أحمد المنصور' }}</span></div>
                    }
                  </div>
                  <div class="border-y py-1.5 text-[10px]" [style.borderColor]="draft.thermal.accentColor">
                    <div class="flex justify-between font-bold"><span>{{ app.t('سنتروم بلس 30 قرص', 'Centrum Plus 30 Tabs') }}</span><span class="font-data">{{ fmt(240) }}</span></div>
                    @if (draft.thermal.showDosageNotes) {
                      <div class="text-[9px] text-[#0057D9]">{{ app.t('الجرعة: قرص يومياً بعد الإفطار', 'Dose: 1 tab daily after meal') }}</div>
                    }
                  </div>
                  <div class="rounded-md px-2.5 py-2 text-white flex justify-between font-extrabold text-xs" [style.background]="draft.thermal.accentColor">
                    <span>{{ app.t('الصافي المطلوب', 'Grand Total') }}</span>
                    <span class="font-data">{{ fmt(252) }}</span>
                  </div>
                  @if (draft.thermal.showQrCode) {
                    <div class="text-center pt-1">
                      <div class="w-16 h-16 mx-auto rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-center text-[#0F172A]">
                        <lucide-icon name="QrCode" [size]="42" />
                      </div>
                      <div class="text-[9px] font-bold text-[#475569] mt-1">{{ app.lang() === 'ar' ? draft.thermal.qrCaptionAr : draft.thermal.qrCaptionEn }}</div>
                    </div>
                  }
                  <div class="border-t border-dashed border-[#94A3B8] pt-1.5 text-center text-[8.5px] text-[#64748B]">
                    {{ app.lang() === 'ar' ? draft.thermal.footerAr : draft.thermal.footerEn }}
                  </div>
                  <div class="text-center font-extrabold text-[10px]" [style.color]="draft.thermal.accentColor">
                    {{ app.lang() === 'ar' ? draft.thermal.thanksAr : draft.thermal.thanksEn }}
                  </div>
                </div>
              }

              @if (activeTab() === 'a4Invoice') {
                <div class="w-full bg-white text-[#0F172A] rounded-lg shadow-md p-4 space-y-3 text-[10px]">
                  <div class="rounded-lg p-3 text-white flex items-center justify-between gap-2" [style.background]="'linear-gradient(135deg,' + draft.a4Invoice.secondaryColor + ',' + draft.a4Invoice.accentColor + ')'">
                    <div class="flex items-center gap-2 min-w-0">
                      @if (draft.a4Invoice.showLogo) {
                        <img [src]="app.brandingLogos().printLogo" alt="logo" class="h-8 bg-white rounded p-0.5 object-contain" />
                      }
                      <div class="min-w-0">
                        <div class="font-extrabold text-xs truncate">{{ storeName() }}</div>
                        @if (draft.a4Invoice.showBranch || draft.a4Invoice.showAddress) {
                          <div class="text-[8.5px] opacity-85 truncate">{{ draft.a4Invoice.showBranch ? app.state().storeSettings.branchName : '' }} {{ draft.a4Invoice.showAddress ? '· ' + app.state().storeSettings.address : '' }}</div>
                        }
                      </div>
                    </div>
                    <div class="text-end shrink-0">
                      <div class="font-extrabold text-xs">{{ app.lang() === 'ar' ? draft.a4Invoice.titleAr : draft.a4Invoice.titleEn }}</div>
                      <div class="font-data text-[9px] opacity-90">INV-2026-8432</div>
                    </div>
                  </div>
                  <table class="w-full border-collapse text-[9.5px]">
                    <thead>
                      <tr class="text-white" [style.background]="draft.a4Invoice.secondaryColor">
                        <th class="p-1.5 text-start">{{ app.t('الصنف', 'Item') }}</th>
                        <th class="p-1.5 text-end">{{ app.t('الكمية', 'Qty') }}</th>
                        <th class="p-1.5 text-end">{{ app.t('الإجمالي', 'Total') }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr class="border-b border-[#E2E8F0]">
                        <td class="p-1.5 font-bold">{{ app.t('سنتروم بلس 30 قرص', 'Centrum Plus') }}</td>
                        <td class="p-1.5 text-end font-data">1</td>
                        <td class="p-1.5 text-end font-data font-bold">{{ fmt(240) }}</td>
                      </tr>
                    </tbody>
                  </table>
                  <div class="flex items-end justify-between gap-2 pt-1">
                    @if (draft.a4Invoice.showQrCode) {
                      <div class="flex items-center gap-2 border border-[#CBD5E1] rounded-lg p-1.5 bg-[#F8FAFC]">
                        <lucide-icon name="QrCode" [size]="28" />
                        <div class="text-[8.5px] font-bold">{{ app.lang() === 'ar' ? draft.a4Invoice.qrCaptionAr : draft.a4Invoice.qrCaptionEn }}</div>
                      </div>
                    }
                    <div class="ms-auto rounded-lg px-3 py-1.5 text-white font-extrabold text-[11px] font-data" [style.background]="draft.a4Invoice.accentColor">
                      {{ fmt(252) }}
                    </div>
                  </div>
                  @if (draft.a4Invoice.showSignatures) {
                    <div class="grid grid-cols-2 gap-6 pt-3 text-center text-[8.5px] text-[#64748B]">
                      <div class="border-t border-dashed border-[#94A3B8] pt-1">{{ draft.a4Invoice.sigRightAr }}</div>
                      <div class="border-t border-dashed border-[#94A3B8] pt-1">{{ draft.a4Invoice.sigLeftAr }}</div>
                    </div>
                  }
                  <div class="border-t border-[#E2E8F0] pt-1.5 text-center text-[8.5px] text-[#64748B]">{{ draft.a4Invoice.footerAr }}</div>
                </div>
              }

              @if (activeTab() === 'reports') {
                <div class="w-full bg-white text-[#0F172A] rounded-lg shadow-md p-4 space-y-3" [style.fontSize.px]="draft.reports.fontSizePx">
                  <div class="pb-2 flex items-center justify-between gap-2" [style.borderBottom]="'3px solid ' + draft.reports.accentColor">
                    <div class="flex items-center gap-2">
                      @if (draft.reports.showLogo) {
                        <img [src]="app.brandingLogos().printLogo" alt="logo" class="h-7 object-contain" />
                      }
                      <div>
                        <div class="font-extrabold text-xs" [style.color]="draft.reports.tableHeaderColor">{{ app.t('تقرير المبيعات اليومية', 'Daily Sales Report') }}</div>
                        <div class="text-[8.5px] text-[#64748B]">{{ draft.reports.defaultOrientation }}</div>
                      </div>
                    </div>
                    <div class="text-end text-[8.5px] text-[#64748B]">
                      <div class="font-bold text-[#0F172A]">{{ storeName() }}{{ draft.reports.showBranch ? ' · ' + app.state().storeSettings.branchName : '' }}</div>
                      @if (draft.reports.showPrintDate) {
                        <div class="font-data">{{ today }}</div>
                      }
                      @if (draft.reports.showUserName || draft.reports.showRowCount) {
                        <div>{{ draft.reports.showUserName ? (app.currentUser()?.name || 'Admin') : '' }} {{ draft.reports.showRowCount ? '· 24 rows' : '' }}</div>
                      }
                    </div>
                  </div>
                  @if (draft.reports.showKpis) {
                    <div class="grid grid-cols-3 gap-1.5 text-[8.5px]">
                      <div class="border border-[#CBD5E1] rounded p-1.5 bg-[#F8FAFC]"><div class="text-[#64748B]">{{ app.t('المبيعات', 'Sales') }}</div><div class="font-data font-extrabold" [style.color]="draft.reports.tableHeaderColor">18,450</div></div>
                      <div class="border border-[#CBD5E1] rounded p-1.5 bg-[#F8FAFC]"><div class="text-[#64748B]">{{ app.t('الفواتير', 'Invoices') }}</div><div class="font-data font-extrabold" [style.color]="draft.reports.tableHeaderColor">64</div></div>
                      <div class="border border-[#CBD5E1] rounded p-1.5 bg-[#F8FAFC]"><div class="text-[#64748B]">{{ app.t('الأرباح', 'Profit') }}</div><div class="font-data font-extrabold" [style.color]="draft.reports.tableHeaderColor">4,120</div></div>
                    </div>
                  }
                  <table class="w-full border-collapse text-[9px]">
                    <thead>
                      <tr class="text-white" [style.background]="draft.reports.tableHeaderColor">
                        <th class="p-1.5 text-start" [style.border]="draft.reports.borderedCells ? '1px solid ' + draft.reports.tableHeaderColor : '0'">#</th>
                        <th class="p-1.5 text-start" [style.border]="draft.reports.borderedCells ? '1px solid ' + draft.reports.tableHeaderColor : '0'">{{ app.t('البيان', 'Item') }}</th>
                        <th class="p-1.5 text-end" [style.border]="draft.reports.borderedCells ? '1px solid ' + draft.reports.tableHeaderColor : '0'">{{ app.t('الإجمالي', 'Total') }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (r of [1, 2, 3]; track r) {
                        <tr [style.background]="draft.reports.stripedRows && r % 2 === 0 ? '#F8FAFC' : '#FFFFFF'">
                          <td class="p-1.5 font-data border-b border-[#E2E8F0]" [style.border]="draft.reports.borderedCells ? '1px solid #E2E8F0' : ''">{{ r }}</td>
                          <td class="p-1.5 border-b border-[#E2E8F0]" [style.border]="draft.reports.borderedCells ? '1px solid #E2E8F0' : ''">INV-2026-00{{ r }}</td>
                          <td class="p-1.5 text-end font-data font-bold border-b border-[#E2E8F0]" [style.border]="draft.reports.borderedCells ? '1px solid #E2E8F0' : ''">{{ fmt(r * 125) }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                  @if (draft.reports.showSignatures) {
                    <div class="grid grid-cols-2 gap-6 pt-3 text-center text-[8.5px] text-[#64748B]">
                      <div class="border-t border-dashed border-[#94A3B8] pt-1">{{ draft.reports.sigRightAr }}</div>
                      <div class="border-t border-dashed border-[#94A3B8] pt-1">{{ draft.reports.sigLeftAr }}</div>
                    </div>
                  }
                  <div class="border-t border-[#CBD5E1] pt-1.5 text-[8.5px] text-[#64748B]">{{ app.lang() === 'ar' ? draft.reports.footerAr : draft.reports.footerEn }}</div>
                </div>
              }

              @if (activeTab() === 'barcodes') {
                <div class="w-full bg-white text-[#0F172A] rounded-lg shadow-md p-4">
                  <div class="grid gap-2" [style.gridTemplateColumns]="'repeat(' + draft.barcodes.columnsPerRow + ', 1fr)'">
                    @for (n of previewLabels(); track n) {
                      <div class="border border-dashed border-[#94A3B8] rounded p-2 text-center space-y-0.5">
                        @if (draft.barcodes.showStoreName) {
                          <div class="text-[8px] font-bold text-[#64748B] truncate">{{ storeName() }}</div>
                        }
                        <div class="text-[9.5px] font-extrabold truncate">{{ app.t('بنادول إكسترا', 'Panadol Extra') }}</div>
                        <div class="h-6 bg-[repeating-linear-gradient(90deg,#0F172A_0_2px,transparent_2px_4px,#0F172A_4px_5px,transparent_5px_8px)] rounded-sm"></div>
                        <div class="text-[8px] font-data">6223001234567</div>
                        @if (draft.barcodes.showPrice) {
                          <div class="text-[10px] font-data font-extrabold" [style.color]="draft.barcodes.priceColor">{{ fmt(45) }}</div>
                        }
                        @if (draft.barcodes.showExpiryDate) {
                          <div class="text-[7.5px] font-data text-[#64748B]">EXP: 2027-08</div>
                        }
                      </div>
                    }
                  </div>
                </div>
              }

              @if (activeTab() === 'certificate') {
                <div class="w-full bg-white text-[#0F172A] rounded-lg shadow-md p-4 space-y-3 text-center" [style.border]="'3px solid ' + draft.certificate.accentColor">
                  <div class="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#0057D9]">
                    <img [src]="app.brandingLogos().printLogo" alt="logo" class="h-7 object-contain" />
                    <span class="px-2.5 py-0.5 rounded-full text-[8.5px] font-extrabold text-[#38E1FF]" [style.background]="draft.certificate.accentColor">
                      {{ app.lang() === 'ar' ? draft.certificate.badgeAr : draft.certificate.badgeEn }}
                    </span>
                  </div>
                  <div class="font-extrabold text-sm" [style.color]="draft.certificate.accentColor">{{ storeName() }}</div>
                  <div class="rounded-lg p-2.5 text-white font-data text-[10px] font-bold" [style.background]="draft.certificate.accentColor" dir="ltr">
                    ART-P030F-271231-000000-XXXXX
                  </div>
                  <div class="flex items-center justify-between pt-2 border-t border-dashed border-[#94A3B8] text-start text-[9px]">
                    <div>
                      <div class="font-extrabold" [style.color]="draft.certificate.accentColor">{{ draft.certificate.issuerName }}</div>
                      <div class="text-[#64748B]">{{ draft.certificate.issuerUnitAr }}</div>
                      <div class="text-[8px] text-[#64748B] mt-0.5">{{ draft.certificate.noteAr }}</div>
                    </div>
                    @if (draft.certificate.showQrCode) {
                      <lucide-icon name="QrCode" [size]="28" class="shrink-0" />
                    }
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class PrintTemplatesComponent {
  readonly app = inject(AppStateService);
  private readonly printService = inject(PrintService);

  readonly activeTab = signal<TemplateTab>('thermal');
  readonly palette = ['#0F172A', '#061A4D', '#0057D9', '#0F7A43', '#007FB2', '#7C3AED', '#B45309', '#BA1A1A'];
  readonly today = todayISO();

  draft: PrintTemplatesConfig = structuredClone(this.app.printTemplates());

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;

  readonly tabs = computed<{ id: TemplateTab; label: string; icon: string }[]>(() => [
    { id: 'thermal', label: this.app.t('الفاتورة الحرارية', 'Thermal Receipt'), icon: 'Receipt' },
    { id: 'a4Invoice', label: this.app.t('فاتورة A4', 'A4 Invoice'), icon: 'FileText' },
    { id: 'reports', label: this.app.t('التقارير و PDF', 'Reports & PDF'), icon: 'BarChart3' },
    { id: 'barcodes', label: this.app.t('ملصقات الباركود', 'Barcode Labels'), icon: 'QrCode' },
    { id: 'certificate', label: this.app.t('شهادة الترخيص', 'Certificate'), icon: 'Award' },
  ]);

  readonly storeName = computed(() =>
    this.app.lang() === 'ar'
      ? this.app.state().storeSettings.storeNameAr
      : this.app.state().storeSettings.storeNameEn
  );

  previewLabels(): number[] {
    return Array.from({ length: this.draft.barcodes.columnsPerRow }, (_, i) => i + 1);
  }

  setBarcodeCols(col: number): void {
    if (col === 2 || col === 3 || col === 4) {
      this.draft.barcodes.columnsPerRow = col;
    }
  }

  fmt(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  saveAll(): void {
    this.app.updatePrintTemplates(this.draft);
    this.draft = structuredClone(this.app.printTemplates());
  }

  resetDefaults(): void {
    this.app.resetPrintTemplates();
    this.draft = structuredClone(mergePrintTemplates(this.app.printTemplates()));
  }

  testPrint(): void {
    // Save current edits first so the test print matches the live preview immediately
    this.app.updatePrintTemplates(this.draft);
    const sampleInv = this.app.state().sales[0] || {
      id: 'sample',
      number: 'INV-2026-8432',
      date: this.today,
      time: '12:30',
      customerId: 'cust-walk',
      customerName: this.app.t('عميل نقدي عام', 'Walk-in Customer'),
      items: [
        {
          productId: 'p1',
          nameAr: this.app.t('سنتروم بلس 30 قرص', 'Centrum Plus 30 Tabs'),
          barcode: '6223001234567',
          qty: 1,
          unitPrice: 240,
          costPrice: 180,
          discount: 0,
          dosageNote: this.app.t('قرص واحد يومياً بعد الإفطار', '1 tablet daily after breakfast'),
        },
      ],
      subtotal: 240,
      discount: 0,
      taxAmount: 12,
      total: 252,
      paidAmount: 252,
      paymentMethodId: 'pm-cash',
      paymentMethodName: this.app.t('نقدي (كاش)', 'Cash'),
      cashierName: this.app.currentUser()?.name || 'Admin',
      status: 'paid' as const,
      shiftId: 'shift-demo',
    };

    const tab = this.activeTab();
    if (tab === 'thermal') {
      this.printService.printThermalReceipt(sampleInv);
    } else if (tab === 'a4Invoice') {
      this.printService.printA4Invoice(sampleInv);
    } else if (tab === 'reports') {
      this.printService.printReport({
        title: this.app.t('تقرير تجريبي للمعاينة', 'Sample Preview Report'),
        subtitle: this.app.t('معاينة قالب التقارير المخصص', 'Customized report template preview'),
        kpis: [
          { label: this.app.t('إجمالي المبيعات', 'Total Sales'), value: this.fmt(18450) },
          { label: this.app.t('عدد الفواتير', 'Invoices'), value: '64' },
          { label: this.app.t('صافي الأرباح', 'Net Profit'), value: this.fmt(4120) },
        ],
        headers: [this.app.t('رقم الفاتورة', 'Invoice'), this.app.t('العميل', 'Customer'), this.app.t('التاريخ', 'Date'), this.app.t('الإجمالي', 'Total')],
        rows: [
          ['INV-2026-001', this.app.t('عميل نقدي عام', 'Walk-in'), this.today, 252],
          ['INV-2026-002', this.app.t('أ. محمد عبد الرحمن', 'Mohamed A.'), this.today, 480],
          ['INV-2026-003', this.app.t('د. هالة الشريف', 'Dr. Hala'), this.today, 315],
        ],
        totalsRow: [this.app.t('الإجمالي', 'Total'), '', '', 1047],
      });
    } else if (tab === 'barcodes') {
      this.printService.printBarcodesSheet([
        { nameAr: this.app.t('بنادول إكسترا 500 مجم', 'Panadol Extra'), barcode: '6223001234567', price: 45, expiryDate: '2027-08-31' },
        { nameAr: this.app.t('سنتروم بلس 30 قرص', 'Centrum Plus'), barcode: '6223009876543', price: 240, expiryDate: '2027-11-30' },
        { nameAr: this.app.t('أوميبرازول 20 مجم', 'Omeprazole 20mg'), barcode: '6223005554443', price: 65, expiryDate: '2028-02-28' },
      ]);
    } else if (tab === 'certificate') {
      this.printService.printLicenseCertificate(
        this.app.vendorClients()[0] || {
          id: 'demo',
          pharmacyName: this.storeName(),
          ownerName: 'د. أحمد المنصور',
          phone: '01002348912',
          city: 'القاهرة',
          branchName: this.app.state().storeSettings.branchName,
          plan: 'pro',
          status: 'active',
          licenseKey: 'ART-P030F-271231-000000-XXXXX-XXXXX',
          deviceId: this.app.licenseState().deviceId,
          maxBranches: 3,
          maxUsers: 15,
          issuedAt: this.today,
          expiryDate: '2027-12-31',
          pricePaid: 4500,
        },
        this.app.t('احترافية', 'Professional')
      );
    }
  }
}
