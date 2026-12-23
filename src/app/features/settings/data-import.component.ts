import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import * as XLSX from 'xlsx';
import { AppStateService } from '../../core/services/app-state.service';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

type ImportEntity = 'products' | 'customers' | 'suppliers';

interface FieldDef {
  key: string;
  labelAr: string;
  labelEn: string;
  required?: boolean;
  aliases: string[];
  sample: string | number;
}

const PRODUCT_FIELDS: FieldDef[] = [
  { key: 'barcode', labelAr: 'الباركود', labelEn: 'Barcode', aliases: ['barcode', 'باركود', 'الباركود', 'كود', 'gtin', 'code', 'ean'], sample: '622100450999' },
  { key: 'nameAr', labelAr: 'اسم الصنف (عربي)', labelEn: 'Product Name (AR)', required: true, aliases: ['namear', 'name_ar', 'اسم الصنف', 'الصنف', 'الدواء', 'الاسم', 'اسم الدواء', 'product', 'name', 'item'], sample: 'بنادول أكتيف فاست 500 مجم' },
  { key: 'nameEn', labelAr: 'الاسم الإنجليزي', labelEn: 'Product Name (EN)', aliases: ['nameen', 'name_en', 'english', 'الاسم الانجليزي', 'الاسم بالإنجليزية', 'en'], sample: 'Panadol Actifast 500mg' },
  { key: 'categoryName', labelAr: 'التصنيف', labelEn: 'Category', aliases: ['category', 'التصنيف', 'القسم', 'الفئة', 'group'], sample: 'مسكنات وخافضات حرارة' },
  { key: 'shelfName', labelAr: 'الرف / الموقع', labelEn: 'Shelf', aliases: ['shelf', 'الرف', 'رف', 'الموقع', 'rack', 'location'], sample: 'SH-A1' },
  { key: 'activeIngredient', labelAr: 'المادة الفعالة', labelEn: 'Active Ingredient', aliases: ['active', 'ingredient', 'المادة الفعالة', 'مادة فعالة', 'generic'], sample: 'Paracetamol' },
  { key: 'buyPrice', labelAr: 'سعر الشراء / التكلفة', labelEn: 'Buy Price', required: true, aliases: ['buy', 'cost', 'buyprice', 'سعر الشراء', 'التكلفة', 'الشراء', 'تكلفة'], sample: 38.5 },
  { key: 'sellPrice', labelAr: 'سعر البيع', labelEn: 'Sell Price', required: true, aliases: ['sell', 'price', 'sellprice', 'سعر البيع', 'البيع', 'السعر', 'سعر الجمهور'], sample: 50 },
  { key: 'stock', labelAr: 'الرصيد / الكمية', labelEn: 'Stock Qty', required: true, aliases: ['stock', 'qty', 'quantity', 'الكمية', 'الرصيد', 'المخزون', 'عدد'], sample: 40 },
  { key: 'minStock', labelAr: 'حد الطلب الأدنى', labelEn: 'Min Stock', aliases: ['min', 'minstock', 'حد الطلب', 'الحد الأدنى', 'reorder'], sample: 10 },
  { key: 'batchNumber', labelAr: 'رقم التشغيلة (Lot)', labelEn: 'Batch Number', aliases: ['batch', 'lot', 'batchnumber', 'التشغيلة', 'رقم التشغيلة', 'لوط', 'الدفعة'], sample: 'B-2026-01' },
  { key: 'productionDate', labelAr: 'تاريخ الإنتاج', labelEn: 'Production Date', aliases: ['mfg', 'production', 'تاريخ الإنتاج', 'انتاج', 'الإنتاج'], sample: '2026-01-15' },
  { key: 'expiryDate', labelAr: 'تاريخ الانتهاء', labelEn: 'Expiry Date', aliases: ['exp', 'expiry', 'expiration', 'تاريخ الانتهاء', 'الصلاحية', 'انتهاء', 'تاريخ الصلاحية'], sample: '2028-01-15' },
  { key: 'manufacturer', labelAr: 'الشركة المصنعة', labelEn: 'Manufacturer', aliases: ['manufacturer', 'company', 'الشركة', 'المصنع', 'الشركة المصنعة'], sample: 'GSK' },
];

const CUSTOMER_FIELDS: FieldDef[] = [
  { key: 'name', labelAr: 'اسم العميل', labelEn: 'Customer Name', required: true, aliases: ['name', 'الاسم', 'اسم العميل', 'العميل', 'customer'], sample: 'د. حسام محمد علي' },
  { key: 'phone', labelAr: 'رقم الهاتف', labelEn: 'Phone', aliases: ['phone', 'mobile', 'tel', 'الهاتف', 'الموبايل', 'الجوال', 'تليفون', 'رقم'], sample: '01001122334' },
  { key: 'email', labelAr: 'البريد الإلكتروني', labelEn: 'Email', aliases: ['email', 'mail', 'البريد', 'ايميل'], sample: 'hossam@example.com' },
  { key: 'balanceDue', labelAr: 'الرصيد الآجل المستحق', labelEn: 'Balance Due', aliases: ['balance', 'due', 'الرصيد', 'المديونية', 'مستحق', 'آجل'], sample: 250 },
  { key: 'totalPurchases', labelAr: 'إجمالي المشتريات السابقة', labelEn: 'Total Purchases', aliases: ['total', 'purchases', 'المشتريات', 'إجمالي المشتريات'], sample: 5400 },
  { key: 'insuranceProvider', labelAr: 'شركة التأمين', labelEn: 'Insurance Provider', aliases: ['insurance', 'التأمين', 'شركة التأمين', 'تعاقد'], sample: 'أليانز للتأمين' },
  { key: 'notes', labelAr: 'ملاحظات', labelEn: 'Notes', aliases: ['notes', 'ملاحظات'], sample: 'عميل دائم' },
];

const SUPPLIER_FIELDS: FieldDef[] = [
  { key: 'name', labelAr: 'اسم المورد / المخزن', labelEn: 'Supplier Name', required: true, aliases: ['name', 'الاسم', 'اسم المورد', 'المورد', 'المخزن', 'الشركة', 'supplier'], sample: 'مخازن الشرقية للأدوية' },
  { key: 'contactPerson', labelAr: 'اسم المسؤول', labelEn: 'Contact Person', aliases: ['contact', 'المسؤول', 'اسم المسؤول', 'المندوب'], sample: 'أ. سامح عبد العزيز' },
  { key: 'phone', labelAr: 'رقم الهاتف', labelEn: 'Phone', aliases: ['phone', 'mobile', 'الهاتف', 'الموبايل', 'تليفون'], sample: '01223344559' },
  { key: 'email', labelAr: 'البريد الإلكتروني', labelEn: 'Email', aliases: ['email', 'البريد', 'ايميل'], sample: 'orders@sharkia-pharma.com' },
  { key: 'city', labelAr: 'المدينة / المحافظة', labelEn: 'City', aliases: ['city', 'المدينة', 'المحافظة', 'المنطقة'], sample: 'القاهرة' },
  { key: 'balanceDue', labelAr: 'الرصيد المستحق للمورد', labelEn: 'Balance Due', aliases: ['balance', 'due', 'الرصيد', 'المديونية', 'مستحق'], sample: 15000 },
  { key: 'totalSupplied', labelAr: 'إجمالي التوريدات', labelEn: 'Total Supplied', aliases: ['total', 'supplied', 'التوريدات', 'إجمالي'], sample: 120000 },
];

@Component({
  selector: 'app-data-import',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, PageHeaderComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('استيراد البيانات ونقل الأصناف', 'Data Import & Migration')"
        [subtitle]="app.t('انقل أصناف وعملاء وموردي أي صيدلية من برنامجها القديم عبر Excel أو CSV أو اللصق المباشر مع مطابقة الأعمدة تلقائياً', 'Migrate products, customers, and suppliers from any legacy pharmacy system using Excel, CSV, or direct paste')"
      >
        <div actions class="flex items-center gap-2 flex-wrap">
          <button type="button" (click)="downloadTemplate('xlsx')" [class]="btnSecondaryCls">
            <lucide-icon name="Download" [size]="15" />
            <span>{{ app.t('تحميل قالب Excel', 'Download Excel Template') }}</span>
          </button>
          <button type="button" (click)="downloadTemplate('csv')" [class]="btnSecondaryCls">
            <lucide-icon name="FileDown" [size]="15" />
            <span>{{ app.t('تحميل قالب CSV', 'Download CSV') }}</span>
          </button>
        </div>
      </app-page-header>

      <!-- Step-by-step migration guide -->
      <div [class]="cardCls + ' p-4 bg-[#F4F7FF] dark:bg-[#0F172A] border-[#0057D9]/20'">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div class="flex items-start gap-2.5">
            <span class="w-6 h-6 rounded-full bg-[#0057D9] text-white font-data font-extrabold flex items-center justify-center shrink-0">1</span>
            <div>
              <div class="font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('صدّر الملف من البرنامج القديم أو حمّل القالب', 'Export from old system or use template') }}</div>
              <div class="text-[#64748B] mt-0.5">{{ app.t('يقبل Excel (.xlsx / .xls) أو CSV أو لصق مباشر من جدول.', 'Supports Excel, CSV, or direct copy-paste.') }}</div>
            </div>
          </div>
          <div class="flex items-start gap-2.5">
            <span class="w-6 h-6 rounded-full bg-[#0057D9] text-white font-data font-extrabold flex items-center justify-center shrink-0">2</span>
            <div>
              <div class="font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('طابق الأعمدة تلقائياً أو يدوياً', 'Auto or manual column mapping') }}</div>
              <div class="text-[#64748B] mt-0.5">{{ app.t('لا داعي لإعادة تسمية أعمدة ملف الصيدلية القديمة.', 'No need to rename the pharmacy’s existing columns.') }}</div>
            </div>
          </div>
          <div class="flex items-start gap-2.5">
            <span class="w-6 h-6 rounded-full bg-[#0F7A43] text-white font-data font-extrabold flex items-center justify-center shrink-0">3</span>
            <div>
              <div class="font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('عاين البيانات ثم اعتمد الاستيراد', 'Preview & confirm import') }}</div>
              <div class="text-[#64748B] mt-0.5">{{ app.t('يدعم إضافة تشغيلات متعددة لنفس الباركود لحماية قاعدة FEFO.', 'Supports adding multiple expiry batches per barcode.') }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Entity Selector Tabs -->
      <div class="flex flex-wrap items-center gap-2">
        @for (tab of tabs; track tab.id) {
          <button
            type="button"
            (click)="switchEntity(tab.id)"
            class="px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer border"
            [class]="entity() === tab.id ? 'bg-[#0057D9] text-white border-[#0057D9] shadow-sm' : 'bg-white dark:bg-[#161B26] border-[#DFE2F3] dark:border-[#272C3B] text-[#424654] dark:text-[#C3C6D7] hover:border-[#0057D9]'"
          >
            <lucide-icon [name]="tab.icon" [size]="15" />
            <span>{{ app.t(tab.labelAr, tab.labelEn) }}</span>
          </button>
        }
      </div>

      <!-- Import Method: File Upload OR Direct Paste -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div [class]="cardCls + ' lg:col-span-7 p-5 space-y-4'">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-sm font-extrabold text-[#191B23] dark:text-[#E1E2ED] flex items-center gap-2">
              <lucide-icon name="UploadCloud" [size]="17" class="text-[#0057D9]" />
              <span>{{ app.t('رفع ملف البيانات (Excel / CSV)', 'Upload Data File (Excel / CSV)') }}</span>
            </h2>
            @if (fileName()) {
              <span class="px-2.5 py-1 rounded-lg bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7] text-[11px] font-data font-bold">
                {{ fileName() }} ({{ rawRows().length }} {{ app.t('صف', 'rows') }})
              </span>
            }
          </div>

          <label class="flex flex-col items-center justify-center gap-2 p-8 rounded-xl border-2 border-dashed border-[#CBD5E1] dark:border-[#323747] bg-[#F8FAFF] dark:bg-[#0F131D] hover:border-[#0057D9] cursor-pointer transition-colors text-center">
            <div class="w-12 h-12 rounded-2xl bg-[#0057D9]/10 text-[#0057D9] dark:bg-[#0057D9]/25 dark:text-[#84CFFF] flex items-center justify-center">
              <lucide-icon name="FileSpreadsheet" [size]="24" />
            </div>
            <div class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">
              {{ app.t('اضغط لاختيار ملف Excel أو CSV', 'Click to choose Excel or CSV file') }}
            </div>
            <div class="text-xs text-[#737686]">.xlsx · .xls · .csv</div>
            <input type="file" accept=".xlsx,.xls,.csv" class="hidden" (change)="onFileSelected($event)" />
          </label>

          <div class="space-y-2 pt-2 border-t border-[#EDEDF8] dark:border-[#272C3B]">
            <label class="block text-xs font-bold text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('أو انسخ الصفوف من Excel والصقها هنا مباشرة (مع صف العناوين في الأعلى):', 'Or paste rows directly from Excel (with header row on top):') }}
            </label>
            <textarea
              rows="4"
              [ngModel]="pasteText()"
              (ngModelChange)="pasteText.set($event)"
              [placeholder]="app.t('مثال:\nالباركود\tاسم الصنف\tسعر الشراء\tسعر البيع\tالكمية\tالتشغيلة\tتاريخ الانتهاء', 'Paste tab or comma separated rows here...')"
              [class]="inputCls + ' text-xs font-data'"
            ></textarea>
            <div class="flex items-center justify-between gap-2">
              <button type="button" (click)="parsePastedData()" [class]="btnSecondaryCls + ' text-xs'">
                <lucide-icon name="Sparkles" [size]="14" />
                <span>{{ app.t('تحليل النص الملصوق', 'Parse Pasted Data') }}</span>
              </button>
              <button type="button" (click)="loadDemoSample()" class="text-xs font-bold text-[#0057D9] hover:underline cursor-pointer">
                {{ app.t('تجربة ببيانات نموذجية', 'Load Sample Rows') }}
              </button>
            </div>
          </div>
        </div>

        <!-- Import Options & Expected Columns -->
        <div [class]="cardCls + ' lg:col-span-5 p-5 space-y-4'">
          <h2 class="text-sm font-extrabold text-[#191B23] dark:text-[#E1E2ED] flex items-center gap-2">
            <lucide-icon name="Settings" [size]="17" class="text-[#0057D9]" />
            <span>{{ app.t('خيارات التعامل مع التكرار', 'Duplicate Handling Options') }}</span>
          </h2>

          @if (entity() === 'products') {
            <div class="space-y-2">
              @for (opt of dupOptions; track opt.id) {
                <label
                  class="flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors"
                  [class]="duplicateMode() === opt.id ? 'border-[#0057D9] bg-[#0057D9]/6 dark:bg-[#0057D9]/15' : 'border-[#DFE2F3] dark:border-[#272C3B]'"
                >
                  <input type="radio" name="dupMode" [value]="opt.id" [ngModel]="duplicateMode()" (ngModelChange)="duplicateMode.set($event)" class="mt-0.5 accent-[#0057D9]" />
                  <div class="text-xs">
                    <div class="font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t(opt.titleAr, opt.titleEn) }}</div>
                    <div class="text-[11px] text-[#737686] mt-0.5">{{ app.t(opt.descAr, opt.descEn) }}</div>
                  </div>
                </label>
              }
            </div>
          } @else {
            <div class="p-3.5 rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] text-xs text-[#64748B] leading-relaxed">
              {{ app.t('سيتم تخطي السجلات المكررة تلقائياً عند تطابق الاسم أو رقم الهاتف.', 'Duplicate records matching name or phone will be skipped automatically.') }}
            </div>
          }

          <div class="space-y-2 pt-2 border-t border-[#EDEDF8] dark:border-[#272C3B]">
            <div class="text-xs font-bold text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('الأعمدة المدعومة في هذا القالب:', 'Supported Columns:') }}
            </div>
            <div class="flex flex-wrap gap-1.5">
              @for (f of currentFields(); track f.key) {
                <span
                  class="px-2 py-1 rounded-md text-[10px] font-semibold"
                  [class]="f.required ? 'bg-[#0057D9]/12 text-[#0057D9] dark:text-[#84CFFF] border border-[#0057D9]/25' : 'bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7]'"
                >
                  {{ app.t(f.labelAr, f.labelEn) }}@if (f.required) {<span class="text-[#BA1A1A] ms-0.5">*</span>}
                </span>
              }
            </div>
          </div>
        </div>
      </div>

      <!-- Import Result Banner -->
      @if (importResult(); as res) {
        <div class="rounded-xl border border-[#0F7A43]/35 bg-[#0F7A43]/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 text-sm font-bold text-[#0F7A43] dark:text-[#6EE7B7]">
            <lucide-icon name="CheckCircle2" [size]="20" />
            <span>
              {{ app.t('اكتمل الاستيراد بنجاح:', 'Import Completed:') }}
              {{ res.added }} {{ app.t('جديد', 'added') }}
              @if (res.updated) { · {{ res.updated }} {{ app.t('محدّث', 'updated') }} }
              @if (res.batchesAdded) { · {{ res.batchesAdded }} {{ app.t('تشغيلة جديدة', 'new batches') }} }
              @if (res.skipped) { · {{ res.skipped }} {{ app.t('تم تخطيها', 'skipped') }} }
            </span>
          </div>
          <button
            type="button"
            (click)="app.navigate(entity() === 'products' ? 'products' : entity() === 'customers' ? 'customers' : 'suppliers')"
            [class]="btnPrimaryCls + ' text-xs'"
          >
            {{ app.t('عرض البيانات المستوردة', 'View Imported Records') }}
          </button>
        </div>
      }

      <!-- Column Mapping + Preview Table -->
      @if (fileHeaders().length > 0 && rawRows().length > 0) {
        <div [class]="cardCls + ' p-5 space-y-4'">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 class="text-sm font-extrabold text-[#191B23] dark:text-[#E1E2ED]">
                {{ app.t('مطابقة أعمدة الملف مع حقول النظام', 'Map File Columns to System Fields') }}
              </h2>
              <p class="text-xs text-[#737686]">
                {{ app.t('تأكد من اختيار العمود الصحيح لكل حقل أساسي قبل الاعتماد.', 'Verify each required field maps to the right column before importing.') }}
              </p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <button type="button" (click)="clearLoaded()" [class]="btnSecondaryCls + ' text-xs'">
                <lucide-icon name="X" [size]="14" />
                <span>{{ app.t('مسح الملف', 'Clear') }}</span>
              </button>
              <button type="button" [disabled]="validRowCount() === 0" (click)="commitImport()" [class]="btnPrimaryCls + ' text-xs'">
                <lucide-icon name="CheckCircle2" [size]="15" />
                <span>{{ app.t('اعتماد استيراد (' + validRowCount() + ' صف)', 'Import (' + validRowCount() + ' rows)') }}</span>
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            @for (f of currentFields(); track f.key) {
              <div>
                <label class="block text-[11px] font-bold text-[#424654] dark:text-[#C3C6D7] mb-1">
                  {{ app.t(f.labelAr, f.labelEn) }}
                  @if (f.required) {<span class="text-[#BA1A1A]">*</span>}
                </label>
                <select
                  [ngModel]="columnMap()[f.key] || ''"
                  (ngModelChange)="setColumnMapping(f.key, $event)"
                  [class]="inputCls + ' py-1.5 text-xs'"
                >
                  <option value="">{{ app.t('-- غير مرتبط --', '-- Ignore --') }}</option>
                  @for (h of fileHeaders(); track h) {
                    <option [value]="h">{{ h }}</option>
                  }
                </select>
              </div>
            }
          </div>

          <div class="overflow-x-auto border border-[#DFE2F3] dark:border-[#272C3B] rounded-xl">
            <table class="w-full text-xs">
              <thead>
                <tr>
                  <th [class]="tableThCls">#</th>
                  @for (f of previewFields(); track f.key) {
                    <th [class]="tableThCls">{{ app.t(f.labelAr, f.labelEn) }}</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (row of previewMappedRows(); track $index) {
                  <tr class="odd:bg-transparent even:bg-[#F7F8FD] dark:even:bg-[#191E2B]/50">
                    <td [class]="tableTdCls + ' font-data text-[#737686]'">{{ $index + 1 }}</td>
                    @for (f of previewFields(); track f.key) {
                      <td [class]="tableTdCls + ' font-data'">{{ row[f.key] || '—' }}</td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (rawRows().length > 15) {
            <p class="text-[11px] text-[#737686]">
              {{ app.t('يتم عرض أول 15 صف فقط للمعاينة من إجمالي ' + rawRows().length + ' صف.', 'Showing first 15 rows for preview out of ' + rawRows().length + ' total rows.') }}
            </p>
          }
        </div>
      }
    </div>
  `,
})
export class DataImportComponent {
  readonly app = inject(AppStateService);

  readonly entity = signal<ImportEntity>('products');
  readonly fileName = signal('');
  readonly fileHeaders = signal<string[]>([]);
  readonly rawRows = signal<Record<string, unknown>[]>([]);
  readonly columnMap = signal<Record<string, string>>({});
  readonly pasteText = signal('');
  readonly duplicateMode = signal<'add_batch' | 'update' | 'skip'>('add_batch');
  readonly importResult = signal<{ added: number; updated: number; batchesAdded: number; skipped: number } | null>(null);

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;

  readonly tabs: { id: ImportEntity; labelAr: string; labelEn: string; icon: string }[] = [
    { id: 'products', labelAr: 'الأصناف والتشغيلات', labelEn: 'Products & Batches', icon: 'Package' },
    { id: 'customers', labelAr: 'العملاء', labelEn: 'Customers', icon: 'Users' },
    { id: 'suppliers', labelAr: 'الموردين', labelEn: 'Suppliers', icon: 'Truck' },
  ];

  readonly dupOptions: { id: 'add_batch' | 'update' | 'skip'; titleAr: string; titleEn: string; descAr: string; descEn: string }[] = [
    {
      id: 'add_batch',
      titleAr: 'إضافة كتشغيلة جديدة لنفس الصنف (مُوصى به)',
      titleEn: 'Add as New Batch (Recommended)',
      descAr: 'يحافظ على التواريخ المتعددة لنفس الباركود ويدعم قاعدة FEFO.',
      descEn: 'Preserves multiple expiry dates per barcode for FEFO.',
    },
    {
      id: 'update',
      titleAr: 'تحديث بيانات الصنف الموجود واستبدال الرصيد',
      titleEn: 'Update Existing Product',
      descAr: 'يُحدّث الأسعار والاسم والكمية والتاريخ بالبيانات الجديدة.',
      descEn: 'Replaces price, name, stock, and batch with imported row.',
    },
    {
      id: 'skip',
      titleAr: 'تخطي الأصناف المكررة',
      titleEn: 'Skip Duplicates',
      descAr: 'يُضيف الأصناف غير الموجودة فقط ويترك الباقي كما هو.',
      descEn: 'Only imports new products.',
    },
  ];

  readonly currentFields = computed<FieldDef[]>(() => {
    const e = this.entity();
    return e === 'products' ? PRODUCT_FIELDS : e === 'customers' ? CUSTOMER_FIELDS : SUPPLIER_FIELDS;
  });

  readonly previewFields = computed<FieldDef[]>(() => this.currentFields().slice(0, 8));

  readonly mappedRows = computed<Record<string, string>[]>(() => {
    const map = this.columnMap();
    const fields = this.currentFields();
    return this.rawRows().map((row) => {
      const out: Record<string, string> = {};
      for (const f of fields) {
        const col = map[f.key];
        out[f.key] = col ? String(row[col] ?? '').trim() : '';
      }
      return out;
    });
  });

  readonly previewMappedRows = computed(() => this.mappedRows().slice(0, 15));

  readonly validRowCount = computed(() => {
    const reqKey = this.entity() === 'products' ? 'nameAr' : 'name';
    return this.mappedRows().filter((r) => Boolean(r[reqKey]?.trim())).length;
  });

  switchEntity(next: ImportEntity): void {
    this.entity.set(next);
    this.clearLoaded();
  }

  clearLoaded(): void {
    this.fileName.set('');
    this.fileHeaders.set([]);
    this.rawRows.set([]);
    this.columnMap.set({});
    this.pasteText.set('');
    this.importResult.set(null);
  }

  setColumnMapping(fieldKey: string, header: string): void {
    this.columnMap.update((cur) => ({ ...cur, [fieldKey]: header }));
  }

  private autoMapHeaders(headers: string[]): void {
    const map: Record<string, string> = {};
    const norm = (s: string) => s.toLowerCase().replace(/[\s_\-()/]+/g, '');
    for (const f of this.currentFields()) {
      const hit = headers.find((h) => {
        const hn = norm(h);
        return (
          hn === norm(f.key) ||
          hn === norm(f.labelAr) ||
          hn === norm(f.labelEn) ||
          f.aliases.some((a) => hn.includes(norm(a)))
        );
      });
      if (hit) map[f.key] = hit;
    }
    this.columnMap.set(map);
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.importResult.set(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = new Uint8Array(reader.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array', cellDates: true });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '', raw: false });
        if (!json.length) {
          this.app.notify(this.app.t('الملف فارغ ولا يحتوي على صفوف بيانات', 'File has no rows'), 'warning');
          return;
        }
        const headers = Object.keys(json[0]);
        this.fileName.set(file.name);
        this.fileHeaders.set(headers);
        this.rawRows.set(json);
        this.autoMapHeaders(headers);
        this.app.notify(this.app.t(`تم قراءة ${json.length} صف بنجاح`, `Loaded ${json.length} rows`), 'success');
      } catch {
        this.app.notify(this.app.t('تعذر قراءة الملف — تأكد أنه بصيغة Excel أو CSV صالحة', 'Invalid Excel/CSV file'), 'error');
      }
    };
    reader.readAsArrayBuffer(file);
    input.value = '';
  }

  parsePastedData(): void {
    const text = this.pasteText().trim();
    if (!text) return;
    this.importResult.set(null);
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      this.app.notify(this.app.t('يجب إدخال صف العناوين ثم صف بيانات واحد على الأقل', 'Include header row + at least 1 data row'), 'warning');
      return;
    }
    const delim = lines[0].includes('\t') ? '\t' : ',';
    const headers = lines[0].split(delim).map((h) => h.trim());
    const rows = lines.slice(1).map((line) => {
      const cols = line.split(delim);
      const obj: Record<string, unknown> = {};
      headers.forEach((h, i) => {
        obj[h] = (cols[i] ?? '').trim();
      });
      return obj;
    });
    this.fileName.set(this.app.t('نص ملصوق من Excel', 'Pasted data'));
    this.fileHeaders.set(headers);
    this.rawRows.set(rows);
    this.autoMapHeaders(headers);
  }

  loadDemoSample(): void {
    const fields = this.currentFields();
    const headers = fields.map((f) => f.labelAr);
    const row1: Record<string, unknown> = {};
    fields.forEach((f) => (row1[f.labelAr] = f.sample));
    const rows: Record<string, unknown>[] = [row1];
    if (this.entity() === 'products') {
      rows.push({
        'الباركود': '622100450112',
        'اسم الصنف (عربي)': 'بانادول إكسترا 500 مجم',
        'الاسم الإنجليزي': 'Panadol Extra 500mg',
        'التصنيف': 'مسكنات وخافضات حرارة',
        'الرف / الموقع': 'SH-A1',
        'المادة الفعالة': 'Paracetamol + Caffeine',
        'سعر الشراء / التكلفة': 35,
        'سعر البيع': 45,
        'الرصيد / الكمية': 25,
        'حد الطلب الأدنى': 10,
        'رقم التشغيلة (Lot)': 'B-9999',
        'تاريخ الإنتاج': '2026-06-01',
        'تاريخ الانتهاء': '2029-06-01',
        'الشركة المصنعة': 'GSK',
      });
    }
    this.fileName.set(this.app.t('بيانات نموذجية للتجربة', 'Sample Demo Data'));
    this.fileHeaders.set(headers);
    this.rawRows.set(rows);
    this.autoMapHeaders(headers);
  }

  downloadTemplate(format: 'xlsx' | 'csv'): void {
    const fields = this.currentFields();
    const row: Record<string, string | number> = {};
    fields.forEach((f) => (row[f.labelAr] = f.sample));
    const ws = XLSX.utils.json_to_sheet([row]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, this.entity());
    const filename = `ARTech_${this.entity()}_template.${format}`;
    if (format === 'csv') {
      XLSX.writeFile(wb, filename, { bookType: 'csv' });
    } else {
      XLSX.writeFile(wb, filename);
    }
    this.app.notify(this.app.t(`تم تحميل القالب: ${filename}`, `Downloaded template: ${filename}`), 'success');
  }

  private normalizeDate(raw: string): string {
    const clean = (raw || '').trim();
    if (!clean) return '2028-12-31';
    if (/^\d{4}-\d{2}-\d{2}/.test(clean)) return clean.slice(0, 10);
    const parsed = new Date(clean);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
    return '2028-12-31';
  }

  commitImport(): void {
    const rows = this.mappedRows();
    const e = this.entity();
    if (e === 'products') {
      const payload = rows.map((r) => ({
        barcode: r['barcode'] || '',
        nameAr: r['nameAr'] || '',
        nameEn: r['nameEn'] || undefined,
        categoryName: r['categoryName'] || undefined,
        shelfName: r['shelfName'] || undefined,
        activeIngredient: r['activeIngredient'] || undefined,
        buyPrice: parseFloat(r['buyPrice']) || 0,
        sellPrice: parseFloat(r['sellPrice']) || 0,
        stock: parseFloat(r['stock']) || 0,
        minStock: r['minStock'] ? parseFloat(r['minStock']) || 10 : undefined,
        batchNumber: r['batchNumber'] || undefined,
        productionDate: r['productionDate'] ? this.normalizeDate(r['productionDate']) : undefined,
        expiryDate: r['expiryDate'] ? this.normalizeDate(r['expiryDate']) : '2028-12-31',
        manufacturer: r['manufacturer'] || undefined,
      }));
      const res = this.app.bulkImportProducts(payload, this.duplicateMode());
      this.importResult.set(res);
    } else if (e === 'customers') {
      const payload = rows.map((r) => ({
        name: r['name'] || '',
        phone: r['phone'] || '-',
        email: r['email'] || undefined,
        balanceDue: parseFloat(r['balanceDue']) || 0,
        totalPurchases: parseFloat(r['totalPurchases']) || 0,
        insuranceProvider: r['insuranceProvider'] || undefined,
        notes: r['notes'] || undefined,
      }));
      const res = this.app.bulkImportCustomers(payload);
      this.importResult.set({ ...res, updated: 0, batchesAdded: 0 });
    } else {
      const payload = rows.map((r) => ({
        name: r['name'] || '',
        contactPerson: r['contactPerson'] || undefined,
        phone: r['phone'] || '-',
        email: r['email'] || undefined,
        city: r['city'] || undefined,
        balanceDue: parseFloat(r['balanceDue']) || 0,
        totalSupplied: parseFloat(r['totalSupplied']) || 0,
      }));
      const res = this.app.bulkImportSuppliers(payload);
      this.importResult.set({ ...res, updated: 0, batchesAdded: 0 });
    }
  }
}
