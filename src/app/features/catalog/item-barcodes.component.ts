import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { PrintService } from '../../core/services/print.service';
import { Product } from '../../core/models/pharmacy.models';
import { formatMoney, generateEan13 } from '../../shared/utils/format';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import { PickerItem } from '../../shared/components/entity-picker.component';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  fieldErrorCls,
  iconBtnCls,
  iconBtnDangerCls,
  iconBtnEditCls,
  iconBtnViewCls,
  iconBtnWarnCls,
  inputCls,
  inputErrorCls,
  inputIconCls,
  labelCls,
  reqStarCls,
} from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-item-barcodes',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, SearchLookupButtonComponent, KpiCardComponent, ModalComponent, PageHeaderComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('أكواد الأصناف واستوديو طباعة الباركود', 'Multi-Barcode Manager & Print Studio')"
        [subtitle]="app.t('إدارة الأكواد المتعددة لكل صنف (الباركود الداخلي، GTIN، الرموز الرقابية) وتصميم وطباعة الملصقات', 'Manage multiple barcodes per item (internal, GTIN, regulatory) and design printable labels')"
      >
        <div actions class="flex items-center gap-2 flex-wrap">
          <button type="button" (click)="selectAllVisible()" [class]="btnSecondaryCls">
            <lucide-icon name="CheckCircle2" [size]="15" />
            <span>{{ allSelected() ? app.t('إلغاء تحديد الكل', 'Deselect All') : app.t('تحديد الكل', 'Select All') }}</span>
          </button>
          <button type="button" (click)="print()" [class]="btnPrimaryCls">
            <lucide-icon name="Printer" [size]="16" />
            <span>{{ app.t('طباعة الملصقات (' + totalLabelsToPrint() + ')', 'Print Labels (' + totalLabelsToPrint() + ')') }}</span>
          </button>
        </div>
      </app-page-header>

      <!-- Studio KPIs -->
      <div class="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <app-kpi-card [label]="app.t('إجمالي الأصناف المعروضة', 'Visible Products')" [value]="filtered().length" icon="QrCode" tone="blue" />
        <app-kpi-card [label]="app.t('إجمالي الأكواد المسجلة', 'Total Barcodes')" [value]="totalCodesCount()" icon="ScanBarcode" tone="cyan" />
        <app-kpi-card [label]="app.t('الأصناف المحددة للطباعة', 'Selected Items')" [value]="selectedCount()" icon="CheckCheck" tone="green" />
        <app-kpi-card [label]="app.t('عدد الملصقات للطباعة', 'Total Copies')" [value]="totalLabelsToPrint()" icon="Layers" tone="amber" />
      </div>

      <!-- Controls Bar -->
      <div [class]="cardCls + ' p-4 sm:p-5 space-y-4 no-print'">
        <div class="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div class="md:col-span-5 relative">
            <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#0057D9]">
              <lucide-icon name="ScanBarcode" [size]="16" class="flex items-center" />
            </span>
            <input
              type="text"
              [ngModel]="search()"
              (ngModelChange)="search.set($event)"
              [placeholder]="app.t('ابحث باسم الصنف أو امسح الباركود / GTIN...', 'Search name or scan barcode / GTIN...')"
              [class]="inputIconCls + ' pe-11'"
            />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="lookupItems()"
                [title]="app.t('دليل البحث في أكواد الأصناف', 'Browse Item Barcodes')"
                [allowBarcodeScan]="true"
                (picked)="search.set($event.barcode || $event.label)"
              />
            </div>
          </div>
          <div class="md:col-span-4">
            <select [ngModel]="catFilter()" (ngModelChange)="catFilter.set($event)" [class]="inputCls">
              <option value="all">{{ app.t('جميع التصنيفات', 'All Categories') }}</option>
              @for (c of app.state().categories; track c.id) {
                <option [value]="c.id">{{ app.lang() === 'ar' ? c.nameAr : c.nameEn }}</option>
              }
            </select>
          </div>
          <div class="md:col-span-3">
            <select [ngModel]="labelSize()" (ngModelChange)="labelSize.set($event)" [class]="inputCls">
              <option value="sm">{{ app.t('مقاس صغير (38×25 مم)', 'Small (38×25 mm)') }}</option>
              <option value="md">{{ app.t('مقاس قياسي (50×30 مم)', 'Medium (50×30 mm)') }}</option>
              <option value="lg">{{ app.t('مقاس كبير (60×40 مم)', 'Large (60×40 mm)') }}</option>
            </select>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-4 pt-3 border-t border-[#EDEDF8] dark:border-[#272C3B] text-xs font-semibold text-[#424654] dark:text-[#C3C6D7]">
          <span class="text-[#737686] font-bold">{{ app.t('محتوى الملصق:', 'Label Elements:') }}</span>
          <label class="inline-flex items-center gap-1.5 cursor-pointer select-none"><input type="checkbox" [ngModel]="showStore()" (ngModelChange)="showStore.set($event)" class="accent-[#0057D9] w-4 h-4 rounded" /><span>{{ app.t('اسم الصيدلية', 'Store Name') }}</span></label>
          <label class="inline-flex items-center gap-1.5 cursor-pointer select-none"><input type="checkbox" [ngModel]="showPrice()" (ngModelChange)="showPrice.set($event)" class="accent-[#0057D9] w-4 h-4 rounded" /><span>{{ app.t('السعر', 'Price') }}</span></label>
          <label class="inline-flex items-center gap-1.5 cursor-pointer select-none"><input type="checkbox" [ngModel]="showExpiry()" (ngModelChange)="showExpiry.set($event)" class="accent-[#0057D9] w-4 h-4 rounded" /><span>{{ app.t('تاريخ الانتهاء', 'Expiry Date') }}</span></label>
          <label class="inline-flex items-center gap-1.5 cursor-pointer select-none"><input type="checkbox" [ngModel]="showBatch()" (ngModelChange)="showBatch.set($event)" class="accent-[#0057D9] w-4 h-4 rounded" /><span>{{ app.t('رقم التشغيلة', 'Batch #') }}</span></label>
          <label class="inline-flex items-center gap-1.5 cursor-pointer select-none"><input type="checkbox" [ngModel]="showDigits()" (ngModelChange)="showDigits.set($event)" class="accent-[#0057D9] w-4 h-4 rounded" /><span>{{ app.t('أرقام الباركود', 'Digits') }}</span></label>
        </div>
      </div>

      <!-- Label Preview Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        @for (p of filtered(); track p.id) {
          <div
            [class]="cardCls + ' overflow-hidden flex flex-col justify-between transition-all ' + (isSelected(p.id) ? 'ring-2 ring-[#0057D9] border-[#0057D9]' : 'hover:border-[#0057D9]/45')"
          >
            <!-- Top Header -->
            <div class="px-3.5 py-2.5 bg-[#F8FAFF] dark:bg-[#0F131D]/70 border-b border-[#EDEDF8] dark:border-[#272C3B] flex items-center justify-between gap-2">
              <label class="inline-flex items-center gap-2 cursor-pointer select-none min-w-0">
                <input type="checkbox" [checked]="isSelected(p.id)" (change)="toggleSelect(p.id)" class="accent-[#0057D9] w-4 h-4 rounded shrink-0" />
                <span class="text-[11px] font-bold text-[#0B1739] dark:text-[#E1E2ED] truncate">{{ p.barcode }}</span>
              </label>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" (click)="openManageCodes(p)" [class]="iconBtnEditCls + ' w-7 h-7'" [title]="app.t('إدارة الأكواد المتعددة', 'Manage Multiple Barcodes')">
                  <lucide-icon name="QrCode" [size]="13" />
                </button>
                <button type="button" (click)="previewProd.set(p)" [class]="iconBtnViewCls + ' w-7 h-7'" [title]="app.t('معاينة الملصق', 'Preview')">
                  <lucide-icon name="Eye" [size]="13" />
                </button>
                <button type="button" (click)="copy(p.barcode)" [class]="iconBtnCls + ' w-7 h-7'" [title]="app.t('نسخ الكود', 'Copy')">
                  <lucide-icon name="Copy" [size]="13" />
                </button>
              </div>
            </div>

            <!-- White Label Sticker -->
            <div class="p-4 flex flex-col items-center justify-center bg-[#F4F6FC]/50 dark:bg-[#111622] gap-2">
              <div
                class="w-full rounded-lg bg-white text-[#0F172A] border border-dashed border-[#94A3B8] shadow-sm text-center flex flex-col items-center justify-center"
                [class]="labelSize() === 'sm' ? 'p-2.5 gap-1' : labelSize() === 'lg' ? 'p-4 gap-2' : 'p-3 gap-1.5'"
              >
                @if (showStore()) {
                  <div class="text-[9px] font-bold text-[#475569] truncate max-w-full">
                    {{ app.lang() === 'ar' ? app.state().storeSettings.storeNameAr : app.state().storeSettings.storeNameEn }}
                  </div>
                }
                <div class="font-extrabold text-[#0F172A] truncate max-w-full" [class]="labelSize() === 'sm' ? 'text-[10px]' : labelSize() === 'lg' ? 'text-xs' : 'text-[11px]'">
                  {{ app.lang() === 'ar' ? p.nameAr : p.nameEn }}
                </div>
                <svg
                  class="w-full max-w-[190px]"
                  [attr.viewBox]="'0 0 ' + barcodeViewWidth(p.barcode) + ' 34'"
                  [style.height.px]="labelSize() === 'sm' ? 28 : labelSize() === 'lg' ? 42 : 34"
                  shape-rendering="crispEdges"
                >
                  @for (bar of barcodeBars(p.barcode); track $index) {
                    <rect [attr.x]="bar.x" y="0" [attr.width]="bar.w" [attr.height]="bar.h" fill="#0F172A" />
                  }
                </svg>
                @if (showDigits()) {
                  <div class="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#334155]">{{ p.barcode }}</div>
                }
                <div class="w-full flex items-center justify-between gap-2 pt-1 border-t border-dotted border-[#CBD5E1] text-[10px]">
                  @if (showExpiry() || showBatch()) {
                    <span class="font-mono text-[9px] text-[#475569] truncate">
                      @if (showExpiry()) { {{ p.expiryDate }} }
                      @if (showExpiry() && showBatch()) { · }
                      @if (showBatch()) { {{ p.batchNumber }} }
                    </span>
                  } @else {
                    <span></span>
                  }
                  @if (showPrice()) {
                    <span class="font-mono font-extrabold text-[#0057D9]">{{ fmtMoney(p.sellPrice) }}</span>
                  }
                </div>
              </div>

              <!-- Multi-code badge -->
              <button
                type="button"
                (click)="openManageCodes(p)"
                class="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#0057D9]/10 text-[#0057D9] dark:text-[#60A5FA] hover:bg-[#0057D9] hover:text-white transition-colors cursor-pointer"
              >
                <lucide-icon name="Star" [size]="10" />
                <span>{{ 1 + (p.extraBarcodes?.length || 0) }} {{ app.t('كود مسجل — إدارة', 'codes — Manage') }}</span>
              </button>
            </div>

            <!-- Copy Qty Stepper -->
            <div class="px-3.5 py-2.5 border-t border-[#EDEDF8] dark:border-[#272C3B] flex items-center justify-between text-xs no-print">
              <span class="text-[#737686] font-semibold">{{ app.t('عدد النسخ', 'Copies') }}</span>
              <div class="inline-flex items-center rounded-lg border border-[#CBD5E1] dark:border-[#323747] overflow-hidden">
                <button type="button" (click)="adjustQty(p.id, -1)" class="w-7 h-7 flex items-center justify-center hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] cursor-pointer">
                  <lucide-icon name="Minus" [size]="12" />
                </button>
                <span class="w-9 text-center font-mono font-bold">{{ getQty(p.id) }}</span>
                <button type="button" (click)="adjustQty(p.id, 1)" class="w-7 h-7 flex items-center justify-center hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] cursor-pointer">
                  <lucide-icon name="Plus" [size]="12" />
                </button>
              </div>
            </div>
          </div>
        }
      </div>

      <!-- Multi-Barcode Management Modal -->
      <app-modal
        [open]="!!activeProdForCodes()"
        (closed)="managingProdId.set(null)"
        [title]="app.t('إدارة الأكواد والباركود المتعددة', 'Manage Product Barcodes')"
        [subtitle]="activeProdForCodes()?.nameAr || ''"
        icon="ScanBarcode"
        size="lg"
      >
        @if (activeProdForCodes(); as p) {
          <div class="space-y-4">
            <!-- Primary Barcode Card -->
            <div class="p-4 rounded-xl bg-white dark:bg-[#161B26] border-2 border-[#0057D9]/40 flex items-center justify-between gap-3">
              <div class="space-y-0.5">
                <div class="flex items-center gap-1.5 text-[11px] font-bold text-[#0057D9]">
                  <lucide-icon name="Star" [size]="13" />
                  <span>{{ app.t('الباركود الأساسي (الافتراضي)', 'Primary Default Barcode') }}</span>
                </div>
                <div class="font-mono text-base font-extrabold text-[#0B1739] dark:text-white" dir="ltr">{{ p.barcode }}</div>
              </div>
              <div class="flex items-center gap-1.5">
                <button type="button" (click)="copy(p.barcode)" [class]="iconBtnCls" [title]="app.t('نسخ', 'Copy')">
                  <lucide-icon name="Copy" [size]="14" />
                </button>
                <button type="button" (click)="printSingle(p)" [class]="iconBtnViewCls" [title]="app.t('طباعة', 'Print')">
                  <lucide-icon name="Printer" [size]="14" />
                </button>
              </div>
            </div>

            <!-- Extra Barcodes List -->
            <div class="space-y-2">
              <h4 class="text-xs font-extrabold text-[#424654] dark:text-[#C3C6D7]">
                {{ app.t('الأكواد الإضافية المسجلة', 'Additional Registered Codes') }} ({{ p.extraBarcodes?.length || 0 }})
              </h4>
              @for (bc of (p.extraBarcodes || []); track bc.id) {
                <div class="p-3.5 rounded-xl bg-white dark:bg-[#161B26] border border-[#E2E8F0] dark:border-[#2A3144] flex items-center justify-between gap-3">
                  <div>
                    <div class="font-mono text-sm font-bold text-[#0B1739] dark:text-white" dir="ltr">{{ bc.code }}</div>
                    <div class="text-[11px] text-[#64748B] flex items-center gap-2 mt-0.5">
                      <span class="px-2 py-0.5 rounded bg-[#F2F3FE] dark:bg-[#1D2230] font-bold">
                        {{ bc.type === 'gtin' ? app.t('مصنّع / GTIN', 'Manufacturer GTIN') : bc.type === 'regulatory' ? app.t('رقابي', 'Regulatory') : app.t('داخلي', 'Internal') }}
                      </span>
                      @if (bc.label) { <span>{{ bc.label }}</span> }
                    </div>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <button
                      type="button"
                      (click)="app.setPrimaryBarcode(p.id, bc.code)"
                      [class]="iconBtnWarnCls"
                      [title]="app.t('تعيين كباركود أساسي', 'Set as Primary')"
                    >
                      <lucide-icon name="Star" [size]="14" />
                    </button>
                    <button type="button" (click)="copy(bc.code)" [class]="iconBtnCls" [title]="app.t('نسخ', 'Copy')">
                      <lucide-icon name="Copy" [size]="14" />
                    </button>
                    <button type="button" (click)="app.removeProductBarcode(p.id, bc.id)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')">
                      <lucide-icon name="Trash2" [size]="14" />
                    </button>
                  </div>
                </div>
              } @empty {
                <div class="py-6 text-center text-xs text-[#737686] border border-dashed border-[#DFE2F3] dark:border-[#2D3548] rounded-xl">
                  {{ app.t('لا توجد أكواد إضافية لهذا الصنف بعد', 'No extra codes registered yet') }}
                </div>
              }
            </div>

            <!-- Add New Code Form -->
            <div class="p-4 rounded-xl bg-white dark:bg-[#161B26] border border-[#E2E8F0] dark:border-[#2A3144] space-y-3">
              <h4 class="text-xs font-extrabold text-[#0B1739] dark:text-white flex items-center gap-1.5">
                <lucide-icon name="Plus" [size]="14" class="text-[#0057D9]" />
                {{ app.t('إضافة كود جديد للصنف', 'Add New Barcode') }}
              </h4>
              <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div class="sm:col-span-5">
                  <label [class]="labelCls">{{ app.t('قيمة الباركود', 'Barcode Value') }}<span [class]="reqStarCls">*</span></label>
                  <div class="flex gap-1.5">
                    <input
                      type="text"
                      [ngModel]="newCode()"
                      (ngModelChange)="newCode.set($event)"
                      [placeholder]="app.t('امسح أو اكتب الكود...', 'Scan or type code...')"
                      [class]="inputCls + ' font-mono' + (codeSubmitted() && !newCode().trim() ? ' ' + inputErrorCls : '')"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      (click)="newCode.set(genCode())"
                      class="px-2.5 rounded-lg border border-[#0057D9]/30 text-[#0057D9] text-[11px] font-bold hover:bg-[#0057D9] hover:text-white cursor-pointer shrink-0"
                    >
                      {{ app.t('توليد', 'Gen') }}
                    </button>
                  </div>
                  @if (codeSubmitted() && !newCode().trim()) {
                    <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" /> {{ app.t('يرجى إدخال الكود', 'Barcode is required') }}</p>
                  }
                </div>
                <div class="sm:col-span-3">
                  <label [class]="labelCls">{{ app.t('نوع الكود', 'Type') }}</label>
                  <select [ngModel]="newCodeType()" (ngModelChange)="newCodeType.set($event)" [class]="inputCls">
                    <option value="gtin">{{ app.t('مصنّع / GTIN', 'GTIN') }}</option>
                    <option value="internal">{{ app.t('داخلي', 'Internal') }}</option>
                    <option value="regulatory">{{ app.t('رقابي / تسلسلي', 'Regulatory') }}</option>
                  </select>
                </div>
                <div class="sm:col-span-4">
                  <label [class]="labelCls">{{ app.t('وصف اختياري', 'Label (optional)') }}</label>
                  <input type="text" [ngModel]="newCodeLabel()" (ngModelChange)="newCodeLabel.set($event)" [placeholder]="app.t('مثال: كرتونة / شريط', 'e.g. Box / Strip')" [class]="inputCls" />
                </div>
              </div>
              <div class="flex justify-end">
                <button type="button" (click)="submitNewCode(p.id)" [class]="btnPrimaryCls">
                  <lucide-icon name="Plus" [size]="14" />
                  <span>{{ app.t('إضافة الكود', 'Add Barcode') }}</span>
                </button>
              </div>
            </div>
          </div>
        }
      </app-modal>

      <!-- Single Label Preview Modal -->
      <app-modal [open]="!!previewProd()" (closed)="previewProd.set(null)" [title]="app.t('معاينة ملصق الباركود', 'Barcode Label Preview')" [subtitle]="previewProd()?.nameAr || ''" icon="QrCode" size="sm">
        @if (previewProd(); as p) {
          <div class="p-6 rounded-2xl bg-[#F4F6FC] dark:bg-[#0F131D] flex items-center justify-center">
            <div class="w-full max-w-[280px] rounded-xl bg-white text-[#0F172A] border-2 border-dashed border-[#64748B] p-5 text-center shadow-md space-y-2">
              <div class="text-xs font-bold text-[#475569]">{{ app.state().storeSettings.storeNameAr }}</div>
              <div class="text-sm font-extrabold">{{ p.nameAr }}</div>
              <svg class="w-full h-14" [attr.viewBox]="'0 0 ' + barcodeViewWidth(p.barcode) + ' 34'" shape-rendering="crispEdges">
                @for (bar of barcodeBars(p.barcode); track $index) {
                  <rect [attr.x]="bar.x" y="0" [attr.width]="bar.w" [attr.height]="bar.h" fill="#0F172A" />
                }
              </svg>
              <div class="font-mono text-xs font-bold tracking-[0.2em]">{{ p.barcode }}</div>
              <div class="flex items-center justify-between pt-2 border-t border-dotted border-[#CBD5E1] text-xs">
                <span class="font-mono text-[#475569]">{{ p.batchNumber }} · {{ p.expiryDate }}</span>
                <span class="font-mono font-extrabold text-[#0057D9]">{{ fmtMoney(p.sellPrice) }}</span>
              </div>
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="previewProd.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          <button type="button" (click)="printSingle(previewProd()!)" [class]="btnPrimaryCls">
            <lucide-icon name="Printer" [size]="15" />
            <span>{{ app.t('طباعة هذا الملصق', 'Print Label') }}</span>
          </button>
        </div>
      </app-modal>
    </div>
  `,
})
export class ItemBarcodesComponent {
  readonly app = inject(AppStateService);
  private readonly printService = inject(PrintService);

  readonly search = signal('');
  readonly catFilter = signal('all');
  readonly labelSize = signal<'sm' | 'md' | 'lg'>('md');
  readonly showStore = signal(true);
  readonly showPrice = signal(true);
  readonly showExpiry = signal(true);
  readonly showBatch = signal(false);
  readonly showDigits = signal(true);
  readonly selectedMap = signal<Record<string, boolean>>({});
  readonly qtyMap = signal<Record<string, number>>({});
  readonly previewProd = signal<Product | null>(null);

  readonly managingProdId = signal<string | null>(null);
  readonly newCode = signal('');
  readonly newCodeType = signal<'internal' | 'gtin' | 'regulatory'>('gtin');
  readonly newCodeLabel = signal('');
  readonly codeSubmitted = signal(false);

  readonly cardCls = cardCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly iconBtnCls = iconBtnCls;
  readonly iconBtnViewCls = iconBtnViewCls;
  readonly iconBtnEditCls = iconBtnEditCls;
  readonly iconBtnWarnCls = iconBtnWarnCls;
  readonly iconBtnDangerCls = iconBtnDangerCls;
  readonly inputCls = inputCls;
  readonly inputErrorCls = inputErrorCls;
  readonly inputIconCls = inputIconCls;
  readonly labelCls = labelCls;
  readonly reqStarCls = reqStarCls;
  readonly fieldErrorCls = fieldErrorCls;

  readonly activeProdForCodes = computed(() => {
    const id = this.managingProdId();
    if (!id) return null;
    return this.app.state().products.find((p) => p.id === id) || null;
  });

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const cat = this.catFilter();
    return this.app.state().products.filter((p) => {
      if (cat !== 'all' && p.categoryId !== cat) return false;
      if (!q) return true;
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        (p.gtin?.toLowerCase().includes(q) ?? false) ||
        (p.extraBarcodes?.some((b) => b.code.toLowerCase().includes(q)) ?? false)
      );
    });
  });

  readonly totalCodesCount = computed(() =>
    this.app.state().products.reduce((s, p) => s + 1 + (p.extraBarcodes?.length || 0), 0)
  );

  readonly lookupItems = computed<PickerItem[]>(() =>
    this.app.state().products.map((p) => ({
      id: p.id,
      label: p.nameAr,
      sublabel: p.nameEn,
      barcode: p.barcode,
      extraCodes: [p.gtin || '', ...(p.extraBarcodes || []).map((b) => b.code)].filter(Boolean),
      badge: `${1 + (p.extraBarcodes?.length || 0)} ${this.app.t('كود', 'codes')}`,
    }))
  );

  readonly selectedCount = computed(() => this.filtered().filter((p) => this.selectedMap()[p.id]).length);
  readonly allSelected = computed(() => this.filtered().length > 0 && this.selectedCount() === this.filtered().length);
  readonly totalLabelsToPrint = computed(() => {
    const targets = this.selectedCount() > 0 ? this.filtered().filter((p) => this.selectedMap()[p.id]) : this.filtered();
    return targets.reduce((sum, p) => sum + this.getQty(p.id), 0);
  });

  genCode(): string {
    return generateEan13(this.app.state().storeSettings.country === 'SA' ? '628' : '622');
  }

  openManageCodes(p: Product): void {
    this.managingProdId.set(p.id);
    this.newCode.set('');
    this.newCodeLabel.set('');
    this.codeSubmitted.set(false);
  }

  submitNewCode(productId: string): void {
    this.codeSubmitted.set(true);
    if (!this.newCode().trim()) return;
    if (this.app.addProductBarcode(productId, this.newCode(), this.newCodeType(), this.newCodeLabel())) {
      this.newCode.set('');
      this.newCodeLabel.set('');
      this.codeSubmitted.set(false);
    }
  }

  isSelected(id: string): boolean {
    return Boolean(this.selectedMap()[id]);
  }

  toggleSelect(id: string): void {
    this.selectedMap.update((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  selectAllVisible(): void {
    const nextVal = !this.allSelected();
    this.selectedMap.update((prev) => {
      const copy = { ...prev };
      for (const p of this.filtered()) copy[p.id] = nextVal;
      return copy;
    });
  }

  getQty(id: string): number {
    return this.qtyMap()[id] || 1;
  }

  adjustQty(id: string, delta: number): void {
    const cur = this.getQty(id);
    const next = Math.max(1, Math.min(50, cur + delta));
    this.qtyMap.update((prev) => ({ ...prev, [id]: next }));
  }

  barcodeBars(code: string): { x: number; w: number; h: number }[] {
    const bars: { x: number; w: number; h: number }[] = [];
    let x = 2;
    bars.push({ x, w: 1.4, h: 34 });
    x += 2.6;
    bars.push({ x, w: 1.4, h: 34 });
    x += 3;
    for (let i = 0; i < code.length; i++) {
      const d = parseInt(code[i], 10) || (code.charCodeAt(i) % 10);
      const w1 = (d % 3) + 1.1;
      const g1 = ((d + 1) % 2) + 1.1;
      const w2 = ((d + 2) % 2) + 1.1;
      const guard = i === Math.floor(code.length / 2);
      bars.push({ x, w: w1, h: guard ? 34 : 29 });
      x += w1 + g1;
      bars.push({ x, w: w2, h: guard ? 34 : 29 });
      x += w2 + 1.4;
    }
    bars.push({ x, w: 1.4, h: 34 });
    x += 2.6;
    bars.push({ x, w: 1.4, h: 34 });
    return bars;
  }

  barcodeViewWidth(code: string): number {
    const bars = this.barcodeBars(code);
    const last = bars[bars.length - 1];
    return last ? last.x + last.w + 2 : 80;
  }

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  copy(code: string): void {
    navigator.clipboard?.writeText(code);
    this.app.notify(this.app.t('تم نسخ الباركود', 'Barcode copied'), 'info');
  }

  printSingle(p: Product): void {
    const copies = this.getQty(p.id);
    const list = Array.from({ length: copies }, () => ({
      nameAr: p.nameAr,
      barcode: p.barcode,
      price: p.sellPrice,
      expiryDate: p.expiryDate,
    }));
    this.printService.printBarcodesSheet(list);
  }

  print(): void {
    const targets = this.selectedCount() > 0 ? this.filtered().filter((p) => this.selectedMap()[p.id]) : this.filtered();
    const expanded = targets.flatMap((p) =>
      Array.from({ length: this.getQty(p.id) }, () => ({
        nameAr: p.nameAr,
        barcode: p.barcode,
        price: p.sellPrice,
        expiryDate: p.expiryDate,
      }))
    );
    this.printService.printBarcodesSheet(expanded);
  }
}
