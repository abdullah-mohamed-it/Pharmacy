import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { PrintService } from '../../core/services/print.service';
import { Product, ProductBatch, ProductExtraUnit } from '../../core/models/pharmacy.models';
import { calcShelfLife, daysUntil, formatMoney, generateEan13, todayISO, uid } from '../../shared/utils/format';
import { EntityPickerComponent, PickerItem } from '../../shared/components/entity-picker.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import { ShelfLifeBadgeComponent } from '../../shared/components/shelf-life-badge.component';
import { PrintButtonComponent } from '../../shared/components/print-button.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { DatePickerComponent } from '../../shared/components/date-picker.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  fieldErrorCls,
  iconBtnCls,
  iconBtnDangerCls,
  iconBtnEditCls,
  iconBtnViewCls,
  inputCls,
  inputErrorCls,
  inputIconCls,
  labelCls,
  reqStarCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-products',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    LucideAngularModule,
    EntityPickerComponent,
    SearchLookupButtonComponent,
    ShelfLifeBadgeComponent,
    PrintButtonComponent,
    ModalComponent,
    PageHeaderComponent,
    PaginationComponent,
    DatePickerComponent,
    StatusLabelComponent,
  ],
  template: `
    @if (mode() === 'list') {
      <!-- ===================== LIST VIEW ===================== -->
      <div class="space-y-5">
        <app-page-header
          [title]="app.t('إدارة الأصناف والأدوية', 'Products Management')"
          [subtitle]="app.t(filtered().length + ' صنف معروض من أصل ' + app.state().products.length, filtered().length + ' of ' + app.state().products.length + ' items shown')"
        >
          <div actions class="flex items-center gap-2 flex-wrap">
            <app-print-button
              [title]="app.t('تقرير قائمة الأصناف والأدوية', 'Products Directory Report')"
              [subtitle]="app.t('إجمالي الأصناف المعروضة: ' + filtered().length, 'Total items shown: ' + filtered().length)"
              [headers]="reportHeaders()"
              [rows]="exportRows()"
              [showExcel]="true"
            />
            <button type="button" (click)="openNew()" [class]="btnPrimaryCls">
              <lucide-icon name="Plus" [size]="16" />
              <span>{{ app.t('إضافة صنف جديد', 'Add Product') }}</span>
            </button>
          </div>
        </app-page-header>

        <!-- Search & Filter Bar -->
        <div [class]="cardCls + ' p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center'">
          <div class="relative flex-1">
            <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
              <lucide-icon name="Search" [size]="16" class="flex items-center" />
            </span>
            <input
              type="text"
              [ngModel]="search()"
              (ngModelChange)="search.set($event); page.set(1)"
              [placeholder]="app.t('بحث بالاسم، الباركود، أو رقم التشغيلة...', 'Search by name, barcode, or batch...')"
              [class]="inputIconCls + ' pe-11'"
            />
            <div class="absolute inset-y-0 end-1.5 flex items-center">
              <app-search-lookup-button
                [items]="productPickerItems()"
                [title]="app.t('دليل البحث في جميع الأصناف', 'All Products Lookup')"
                [allowBarcodeScan]="true"
                (picked)="onLookupPicked($event); page.set(1)"
              />
            </div>
          </div>

          <div class="lg:w-64">
            <app-entity-picker
              [items]="categoryFilterItems()"
              [value]="catFilter() === 'all' ? '' : catFilter()"
              (valueChange)="catFilter.set($event || 'all'); page.set(1)"
              [placeholder]="app.t('كل التصنيفات', 'All Categories')"
              [popupTitle]="app.t('اختيار التصنيف', 'Select Category')"
              [allowClear]="true"
            />
          </div>

          <select [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); page.set(1)" [class]="inputCls + ' lg:w-44'">
            <option value="all">{{ app.t('كل الحالات', 'All Statuses') }}</option>
            <option value="low">{{ app.t('منخفض المخزون', 'Low Stock') }}</option>
            <option value="expiry">{{ app.t('قريب الانتهاء', 'Near Expiry') }}</option>
          </select>
        </div>

        <!-- Bulk Action Strip -->
        <div class="flex flex-wrap items-center justify-between gap-2 px-1">
          <div class="flex items-center gap-3">
            <span class="text-xs font-bold text-[#64748B] dark:text-[#94A3B8]">
              {{ app.t('عدد الأصناف:', 'Products Count:') }}
              <strong class="font-mono text-[#0B1739] dark:text-white">{{ filtered().length }}</strong>
            </span>
            @if (selectedIds().size > 0) {
              <span class="text-xs font-bold px-2.5 py-1 rounded-full bg-[#0057D9]/10 text-[#0057D9] dark:text-[#60A5FA]">
                {{ app.t('محدد:', 'Selected:') }} {{ selectedIds().size }}
              </span>
            }
          </div>
          <div class="flex items-center gap-2">
            @if (selectedIds().size > 0) {
              <button
                type="button"
                (click)="printSelectedBarcodes()"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-[#0057D9]/30 bg-[#0057D9]/8 text-[#0057D9] hover:bg-[#0057D9] hover:text-white transition-colors cursor-pointer"
              >
                <lucide-icon name="QrCode" [size]="14" />
                <span>{{ app.t('طباعة باركود للمحدد', 'Print Barcodes for Selected') }} ({{ selectedIds().size }})</span>
              </button>
              <button type="button" (click)="selectedIds.set(newSet())" class="text-xs text-[#64748B] hover:text-[#BA1A1A] cursor-pointer px-2">
                {{ app.t('إلغاء التحديد', 'Clear') }}
              </button>
            } @else {
              <button
                type="button"
                (click)="printAllVisibleBarcodes()"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:border-[#0057D9] hover:text-[#0057D9] transition-colors cursor-pointer"
              >
                <lucide-icon name="QrCode" [size]="14" />
                <span>{{ app.t('طباعة باركود المعروض', 'Print Visible Barcodes') }}</span>
              </button>
            }
          </div>
        </div>

        <!-- Products Table -->
        <div [class]="cardCls + ' overflow-hidden'">
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead>
                <tr>
                  <th [class]="tableThCls + ' w-10 text-center'">
                    <input
                      type="checkbox"
                      [checked]="allVisibleSelected()"
                      (change)="toggleSelectAll($event)"
                      class="w-4 h-4 rounded accent-[#0057D9] cursor-pointer"
                    />
                  </th>
                  <th [class]="tableThCls">{{ app.t('الصنف', 'Product') }}</th>
                  <th [class]="tableThCls">{{ app.t('الباركود', 'Barcode') }}</th>
                  <th [class]="tableThCls">{{ app.t('التصنيف', 'Category') }}</th>
                  <th [class]="tableThCls">{{ app.t('موقع الرف', 'Shelf') }}</th>
                  <th [class]="tableThCls">{{ app.t('سعر الشراء', 'Buy Price') }}</th>
                  <th [class]="tableThCls">{{ app.t('سعر البيع', 'Sell Price') }}</th>
                  <th [class]="tableThCls">{{ app.t('المخزون', 'Stock') }}</th>
                  <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                  <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (p of paged(); track p.id) {
                  <tr
                    class="hover:bg-[#F4F6FC]/70 dark:hover:bg-[#1D2230]/60 transition-colors"
                    [class.bg-[#0057D9]/8]="highlightId() === p.id || selectedIds().has(p.id)"
                  >
                    <td [class]="tableTdCls + ' text-center'">
                      <input
                        type="checkbox"
                        [checked]="selectedIds().has(p.id)"
                        (change)="toggleSelectOne(p.id)"
                        class="w-4 h-4 rounded accent-[#0057D9] cursor-pointer"
                      />
                    </td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-3 min-w-[200px]">
                        @if (p.imageUrl) {
                          <img [src]="p.imageUrl" [alt]="p.nameAr" class="w-10 h-10 rounded-lg object-cover border border-[#DFE2F3] dark:border-[#323747] shrink-0" />
                        } @else {
                          <div class="w-10 h-10 rounded-lg bg-[#F2F3FE] dark:bg-[#1D2230] border border-[#DFE2F3] dark:border-[#2D3548] flex items-center justify-center text-[#737686] shrink-0">
                            <lucide-icon name="Pill" [size]="17" />
                          </div>
                        }
                        <div class="min-w-0">
                          <div class="font-bold text-sm text-[#0B1739] dark:text-[#F1F5F9] truncate">{{ p.nameAr }}</div>
                          <div class="text-[11px] text-[#737686] truncate">{{ p.nameEn }}{{ p.strength ? ' · ' + p.strength : '' }}</div>
                        </div>
                      </div>
                    </td>
                    <td [class]="tableTdCls">
                      <div class="font-mono text-xs font-bold text-[#0057D9] dark:text-[#60A5FA]" dir="ltr">{{ p.barcode }}</div>
                      @if ((p.extraBarcodes?.length || 0) > 0) {
                        <span class="text-[10px] font-semibold text-[#64748B]">+{{ p.extraBarcodes?.length }} {{ app.t('إضافي', 'extra') }}</span>
                      }
                    </td>
                    <td [class]="tableTdCls + ' text-xs font-semibold'">{{ catLabel(p.categoryId) }}</td>
                    <td [class]="tableTdCls + ' text-xs text-[#64748B] dark:text-[#94A3B8]'">{{ shelfCode(p.shelfId) }}</td>
                    <td [class]="tableTdCls + ' font-mono text-xs'">{{ fmtMoney(p.buyPrice) }}</td>
                    <td [class]="tableTdCls + ' font-mono text-xs font-extrabold text-[#0057D9] dark:text-[#60A5FA]'">{{ fmtMoney(p.sellPrice) }}</td>
                    <td [class]="tableTdCls">
                      <div class="font-mono font-bold text-sm">{{ p.stock }}</div>
                      <div class="text-[10px] text-[#64748B]">
                        @if (isExpired(p)) {
                          <span class="text-[#BA1A1A] font-bold">{{ app.t('منتهي الصلاحية', 'Expired') }}</span>
                        } @else if (isNearExpiry(p)) {
                          <span class="text-[#B45309] font-bold">{{ app.t('قريب الانتهاء', 'Near Exp') }}</span>
                        } @else {
                          <span class="text-[#0F7A43]">{{ app.t('الأدنى:', 'Min:') }} {{ p.minStock }}</span>
                        }
                      </div>
                    </td>
                    <td [class]="tableTdCls">
                      @if (isExpired(p)) {
                        <app-status-label tone="danger" [label]="app.t('منتهي', 'Expired')" />
                      } @else if (isNearExpiry(p)) {
                        <app-status-label tone="warning" [label]="app.t('قريب الانتهاء', 'Near Exp')" />
                      } @else if (p.stock <= p.minStock) {
                        <app-status-label tone="warning" [label]="app.t('منخفض', 'Low')" />
                      } @else {
                        <app-status-label tone="success" [label]="app.t('نشط ومتوفر', 'Active')" />
                      }
                    </td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-1.5">
                        <button type="button" (click)="previewProd.set(p)" [class]="iconBtnViewCls" [title]="app.t('معاينة', 'Preview')">
                          <lucide-icon name="Eye" [size]="15" />
                        </button>
                        <button type="button" (click)="openEdit(p)" [class]="iconBtnEditCls" [title]="app.t('تعديل', 'Edit')">
                          <lucide-icon name="Edit3" [size]="15" />
                        </button>
                        <button type="button" (click)="printSingleBarcode(p)" [class]="iconBtnCls" [title]="app.t('طباعة الباركود', 'Print Barcode')">
                          <lucide-icon name="QrCode" [size]="15" />
                        </button>
                        <button type="button" (click)="app.deleteProduct(p.id)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Delete')">
                          <lucide-icon name="Trash2" [size]="15" />
                        </button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="10" class="text-center py-12 text-sm text-[#737686]">
                      {{ app.t('لا توجد أصناف مطابقة لمعايير البحث', 'No products match your search criteria') }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pagination
            [totalItems]="filtered().length"
            [page]="page()"
            [pageSize]="pageSize()"
            (pageChange)="page.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        </div>
      </div>
    } @else {
      <!-- ===================== FULL-PAGE ADD / EDIT STUDIO ===================== -->
      @if (editing(); as ed) {
        <div class="space-y-5 pb-10">
          <!-- Studio Top Bar -->
          <div class="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] rounded-2xl px-5 py-4 shadow-sm">
            <div class="flex items-center gap-3">
              <button
                type="button"
                (click)="cancelForm()"
                class="w-10 h-10 rounded-xl border border-[#DFE2F3] dark:border-[#323747] bg-[#F6F8FE] dark:bg-[#1D2230] hover:bg-[#0057D9] hover:text-white text-[#424654] dark:text-[#E1E2ED] flex items-center justify-center transition-colors cursor-pointer"
                [title]="app.t('العودة للقائمة', 'Back to list')"
              >
                <lucide-icon [name]="app.lang() === 'ar' ? 'ArrowRight' : 'ArrowLeft'" [size]="18" />
              </button>
              <div>
                <h1 class="text-lg sm:text-xl font-extrabold text-[#0B1739] dark:text-white flex items-center gap-2">
                  <lucide-icon [name]="ed.id ? 'Edit3' : 'Plus'" [size]="19" class="text-[#0057D9] dark:text-[#60A5FA]" />
                  <span>{{ ed.id ? app.t('تعديل بيانات الصنف', 'Edit Product Details') : app.t('إضافة صنف جديد', 'Add New Product') }}</span>
                </h1>
                <p class="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                  {{ app.t('الحقول المعلّمة بـ (*) إجبارية ويجب إكمالها قبل الحفظ', 'Fields marked with (*) are required before saving') }}
                </p>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" (click)="cancelForm()" [class]="btnSecondaryCls">
                <lucide-icon name="X" [size]="15" />
                <span>{{ app.t('إلغاء', 'Cancel') }}</span>
              </button>
              <button type="button" (click)="save()" [class]="btnPrimaryCls">
                <lucide-icon name="Save" [size]="15" />
                <span>{{ ed.id ? app.t('حفظ التعديلات', 'Save Changes') : app.t('حفظ الصنف', 'Save Product') }}</span>
              </button>
            </div>
          </div>

          <!-- Top Error Summary Banner -->
          @if (errorCount() > 0 && submitted()) {
            <div class="p-3.5 rounded-xl bg-[#BA1A1A]/10 border border-[#BA1A1A]/30 text-[#BA1A1A] dark:text-[#FFB4AB] text-xs font-bold flex items-center gap-2">
              <lucide-icon name="AlertCircle" [size]="17" />
              <span>{{ app.t('يرجى مراجعة ' + errorCount() + ' حقل إجباري أو غير صالح قبل الحفظ', 'Please fix ' + errorCount() + ' required/invalid field(s) before saving') }}</span>
            </div>
          }

          <div class="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <!-- CARD 1: Basic Product Info (Full Width) -->
            <section [class]="cardCls + ' xl:col-span-12 overflow-hidden'">
              <div class="px-5 py-3.5 bg-[#F6F8FE] dark:bg-[#1B2233] border-b border-[#E3E7F5] dark:border-[#272C3B] flex items-center gap-2">
                <lucide-icon name="Info" [size]="16" class="text-[#0057D9] dark:text-[#60A5FA]" />
                <h2 class="text-sm font-extrabold text-[#0B1739] dark:text-white">{{ app.t('البيانات الأساسية للمنتج', 'Basic Product Information') }}</h2>
              </div>
              <div class="p-5 flex flex-col md:flex-row gap-5">
                <!-- Image Uploader -->
                <div class="shrink-0 flex flex-col items-center gap-2">
                  <label class="w-28 h-28 rounded-2xl border-2 border-dashed border-[#C3C6D7] dark:border-[#3A4258] bg-[#FAFBFD] dark:bg-[#0F131D] hover:border-[#0057D9] flex flex-col items-center justify-center gap-1 cursor-pointer overflow-hidden transition-colors relative">
                    @if (ed.imageUrl) {
                      <img [src]="ed.imageUrl" alt="Product" class="w-full h-full object-cover" />
                    } @else {
                      <lucide-icon name="Image" [size]="24" class="text-[#737686]" />
                      <span class="text-[10px] font-bold text-[#64748B]">{{ app.t('اختر صورة', 'Upload') }}</span>
                    }
                    <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" (change)="onImagePicked($event)" />
                  </label>
                  @if (ed.imageUrl) {
                    <button type="button" (click)="ed.imageUrl = ''" class="text-[10px] font-bold text-[#BA1A1A] hover:underline cursor-pointer">
                      {{ app.t('إزالة الصورة', 'Remove') }}
                    </button>
                  } @else {
                    <span class="text-[10px] text-[#737686]">PNG/JPG/WEBP ≤ 2MB</span>
                  }
                </div>

                <!-- Fields -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
                  <div>
                    <label [class]="labelCls">{{ app.t('اسم الصنف (عربي)', 'Product Name (Arabic)') }}<span [class]="reqStarCls">*</span></label>
                    <input
                      type="text"
                      [(ngModel)]="ed.nameAr"
                      [placeholder]="app.t('مثال: باراسيتامول 500 مجم', 'e.g. Paracetamol 500mg')"
                      [class]="inputCls + (fieldErr('nameAr') ? ' ' + inputErrorCls : '')"
                    />
                    @if (fieldErr('nameAr'); as err) {
                      <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ err }}</p>
                    }
                  </div>
                  <div>
                    <label [class]="labelCls">{{ app.t('اسم الصنف (إنجليزي)', 'Product Name (English)') }}</label>
                    <input
                      type="text"
                      [(ngModel)]="ed.nameEn"
                      placeholder="e.g. Paracetamol 500mg"
                      [class]="inputCls"
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <label [class]="labelCls">{{ app.t('التصنيف', 'Category') }}<span [class]="reqStarCls">*</span></label>
                    <app-entity-picker
                      [items]="categoryItems()"
                      [value]="ed.categoryId || ''"
                      (valueChange)="ed.categoryId = $event"
                      [placeholder]="app.t('ابحث أو اختر تصنيفاً...', 'Search or select category...')"
                      [popupTitle]="app.t('اختيار تصنيف الصنف', 'Select Product Category')"
                      [invalid]="!!fieldErr('categoryId')"
                    />
                    @if (fieldErr('categoryId'); as err) {
                      <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ err }}</p>
                    }
                  </div>
                  <div>
                    <label [class]="labelCls">{{ app.t('الشركة المصنّعة / المورد', 'Manufacturer / Supplier') }}</label>
                    <div class="relative">
                      <input
                        type="text"
                        [(ngModel)]="ed.manufacturer"
                        [placeholder]="app.t('اكتب اسم الشركة أو اختر من الموردين', 'Type manufacturer or pick supplier')"
                        [class]="inputCls + ' pe-11'"
                      />
                      <div class="absolute inset-y-0 end-1.5 flex items-center">
                        <app-search-lookup-button
                          [items]="supplierItems()"
                          [title]="app.t('اختيار من قائمة الموردين', 'Pick from Suppliers')"
                          (picked)="ed.manufacturer = $event.label"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <!-- CARD 2: Pricing, Stock & Expiry (7 cols) -->
            <section [class]="cardCls + ' xl:col-span-7 overflow-hidden'">
              <div class="px-5 py-3.5 bg-[#F6F8FE] dark:bg-[#1B2233] border-b border-[#E3E7F5] dark:border-[#272C3B] flex items-center gap-2">
                <lucide-icon name="BadgeDollarSign" [size]="16" class="text-[#0F7A43] dark:text-[#6EE7B7]" />
                <h2 class="text-sm font-extrabold text-[#0B1739] dark:text-white">{{ app.t('التسعير والمخزون وتواريخ الصلاحية', 'Pricing, Stock & Shelf Life') }}</h2>
              </div>
              <div class="p-5 space-y-4">
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div>
                    <label [class]="labelCls">{{ app.t('سعر الشراء', 'Buy Price') }}<span [class]="reqStarCls">*</span></label>
                    <input type="number" step="0.01" min="0" [(ngModel)]="ed.buyPrice" [class]="inputCls + ' font-mono' + (fieldErr('buyPrice') ? ' ' + inputErrorCls : '')" />
                    @if (fieldErr('buyPrice'); as err) {
                      <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ err }}</p>
                    }
                  </div>
                  <div>
                    <label [class]="labelCls">{{ app.t('سعر البيع', 'Sell Price') }}<span [class]="reqStarCls">*</span></label>
                    <input type="number" step="0.01" min="0" [(ngModel)]="ed.sellPrice" [class]="inputCls + ' font-mono' + (fieldErr('sellPrice') ? ' ' + inputErrorCls : '')" />
                    @if (fieldErr('sellPrice'); as err) {
                      <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ err }}</p>
                    }
                  </div>
                  <div>
                    <label [class]="labelCls">{{ app.t('الكمية بالمخزون', 'Stock Qty') }}<span [class]="reqStarCls">*</span></label>
                    <input type="number" min="0" [(ngModel)]="ed.stock" [class]="inputCls + ' font-mono' + (fieldErr('stock') ? ' ' + inputErrorCls : '')" />
                    @if (fieldErr('stock'); as err) {
                      <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ err }}</p>
                    }
                  </div>
                  <div>
                    <label [class]="labelCls">{{ app.t('حد تنبيه النقص', 'Min Stock') }}<span [class]="reqStarCls">*</span></label>
                    <input type="number" min="0" [(ngModel)]="ed.minStock" [class]="inputCls + ' font-mono'" />
                  </div>
                </div>

                <!-- Margin preview chip -->
                @if ((ed.sellPrice || 0) > 0) {
                  <div class="flex flex-wrap items-center gap-3 text-xs bg-[#F6F8FE] dark:bg-[#1D2230] px-3.5 py-2 rounded-xl border border-[#E3E7F5] dark:border-[#2D3548]">
                    <span class="text-[#64748B]">{{ app.t('الربح المتوقع للوحدة:', 'Est. unit profit:') }}
                      <strong class="font-mono text-[#0F7A43] dark:text-[#6EE7B7]">{{ fmtMoney((ed.sellPrice || 0) - (ed.buyPrice || 0)) }}</strong>
                    </span>
                    <span class="text-[#64748B]">{{ app.t('هامش الربح:', 'Margin:') }}
                      <strong class="font-mono text-[#0057D9] dark:text-[#60A5FA]">{{ edMargin() }}%</strong>
                    </span>
                  </div>
                }

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label [class]="labelCls">{{ app.t('الوحدة الأساسية', 'Base Unit') }}<span [class]="reqStarCls">*</span></label>
                    <app-entity-picker
                      [items]="unitItems()"
                      [value]="ed.unitId || ''"
                      (valueChange)="ed.unitId = $event"
                      [placeholder]="app.t('اختر الوحدة', 'Select unit')"
                      [invalid]="!!fieldErr('unitId')"
                    />
                    @if (fieldErr('unitId'); as err) {
                      <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ err }}</p>
                    }
                  </div>
                  <div>
                    <label [class]="labelCls">{{ app.t('الضريبة', 'Tax Type') }}<span [class]="reqStarCls">*</span></label>
                    <app-entity-picker
                      [items]="taxItems()"
                      [value]="ed.taxId || ''"
                      (valueChange)="ed.taxId = $event"
                      [placeholder]="app.t('اختر الضريبة', 'Select tax')"
                    />
                  </div>
                  <div>
                    <label [class]="labelCls">{{ app.t('موقع الرف', 'Shelf Location') }}</label>
                    <app-entity-picker
                      [items]="shelfItems()"
                      [value]="ed.shelfId || ''"
                      (valueChange)="ed.shelfId = $event"
                      [placeholder]="app.t('اختر الرف', 'Select shelf')"
                      [allowClear]="true"
                    />
                  </div>
                </div>

                <!-- Production / Expiry / Auto Shelf Life -->
                <div class="p-4 rounded-xl bg-[#F8FAFF] dark:bg-[#0F1422] border border-[#D4E2FF] dark:border-[#243252] space-y-3">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-extrabold text-[#061A4D] dark:text-[#93C5FD] flex items-center gap-1.5">
                      <lucide-icon name="CalendarClock" [size]="15" />
                      {{ app.t('التشغيلة وتاريخ الإنتاج والانتهاء', 'Batch, Production & Expiry Dates') }}
                    </span>
                    <app-shelf-life-badge [productionDate]="ed.productionDate || ''" [expiryDate]="ed.expiryDate || ''" />
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label [class]="labelCls">{{ app.t('رقم التشغيلة', 'Batch #') }}<span [class]="reqStarCls">*</span></label>
                      <input type="text" [(ngModel)]="ed.batchNumber" [class]="inputCls + ' font-mono' + (fieldErr('batchNumber') ? ' ' + inputErrorCls : '')" />
                      @if (fieldErr('batchNumber'); as err) {
                        <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ err }}</p>
                      }
                    </div>
                    <div>
                      <label [class]="labelCls">{{ app.t('تاريخ الإنتاج', 'Production Date') }}<span [class]="reqStarCls">*</span></label>
                      <app-date-picker [value]="ed.productionDate || ''" (valueChange)="ed.productionDate = $event" [invalid]="!!fieldErr('productionDate')" />
                      @if (fieldErr('productionDate'); as err) {
                        <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ err }}</p>
                      }
                    </div>
                    <div>
                      <label [class]="labelCls">{{ app.t('تاريخ الانتهاء', 'Expiry Date') }}<span [class]="reqStarCls">*</span></label>
                      <app-date-picker [value]="ed.expiryDate || ''" (valueChange)="ed.expiryDate = $event" [invalid]="!!fieldErr('expiryDate')" />
                      @if (fieldErr('expiryDate'); as err) {
                        <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ err }}</p>
                      }
                    </div>
                  </div>
                </div>

                <!-- Optional Multi-Batch Section -->
                <div class="border border-dashed border-[#C3C6D7] dark:border-[#323747] rounded-xl p-3.5 space-y-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <div>
                      <div class="text-xs font-bold text-[#0B1739] dark:text-white">{{ app.t('دفعات الرصيد الابتدائي (صلاحيات متعددة)', 'Additional Initial Batches') }}</div>
                      <div class="text-[11px] text-[#737686]">{{ app.t('استخدم هذا الجزء فقط لو كان لديك أكثر من تاريخ صلاحية لنفس الصنف', 'Use only if you hold multiple expiry dates for this product') }}</div>
                    </div>
                    <button type="button" (click)="addBatchRow()" class="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-lg border border-[#0057D9]/30 text-[#0057D9] hover:bg-[#0057D9] hover:text-white transition-colors cursor-pointer">
                      <lucide-icon name="Plus" [size]="13" />
                      <span>{{ app.t('إضافة دفعة', 'Add Batch') }}</span>
                    </button>
                  </div>
                  @if (batches().length > 0) {
                    <div class="space-y-2 pt-1">
                      @for (b of batches(); track b.id) {
                        <div class="grid grid-cols-2 sm:grid-cols-12 gap-2 items-end bg-[#F6F8FE] dark:bg-[#1A2030] p-2.5 rounded-lg">
                          <div class="col-span-1 sm:col-span-3">
                            <label class="text-[10px] font-bold text-[#64748B]">{{ app.t('التشغيلة', 'Batch') }}</label>
                            <input [(ngModel)]="b.batchNumber" [class]="inputCls + ' py-1.5 text-xs font-mono'" />
                          </div>
                          <div class="col-span-1 sm:col-span-2">
                            <label class="text-[10px] font-bold text-[#64748B]">{{ app.t('الكمية', 'Qty') }}</label>
                            <input type="number" min="1" [(ngModel)]="b.qty" [class]="inputCls + ' py-1.5 text-xs font-mono'" />
                          </div>
                          <div class="col-span-1 sm:col-span-3">
                            <label class="text-[10px] font-bold text-[#64748B]">{{ app.t('الإنتاج', 'Prod') }}</label>
                            <app-date-picker [value]="b.productionDate" (valueChange)="b.productionDate = $event" [compact]="true" />
                          </div>
                          <div class="col-span-1 sm:col-span-3">
                            <label class="text-[10px] font-bold text-[#64748B]">{{ app.t('الانتهاء', 'Exp') }}</label>
                            <app-date-picker [value]="b.expiryDate" (valueChange)="b.expiryDate = $event" [compact]="true" />
                          </div>
                          <div class="col-span-2 sm:col-span-1 flex justify-end">
                            <button type="button" (click)="removeBatchRow(b.id)" [class]="iconBtnDangerCls" [title]="app.t('حذف', 'Remove')">
                              <lucide-icon name="Trash2" [size]="14" />
                            </button>
                          </div>
                          <div class="col-span-2 sm:col-span-12">
                            <app-shelf-life-badge [productionDate]="b.productionDate" [expiryDate]="b.expiryDate" [compact]="true" />
                          </div>
                        </div>
                      }
                    </div>
                  }
                </div>
              </div>
            </section>

            <!-- CARD 3: Drug Details (5 cols) -->
            <section [class]="cardCls + ' xl:col-span-5 overflow-hidden'">
              <div class="px-5 py-3.5 bg-[#F6F8FE] dark:bg-[#1B2233] border-b border-[#E3E7F5] dark:border-[#272C3B] flex items-center gap-2">
                <lucide-icon name="Pill" [size]="16" class="text-[#7C3AED] dark:text-[#C4B5FD]" />
                <h2 class="text-sm font-extrabold text-[#0B1739] dark:text-white">{{ app.t('تفاصيل الدواء', 'Drug Details') }}</h2>
              </div>
              <div class="p-5 space-y-4">
                <div>
                  <label [class]="labelCls">{{ app.t('المادة الفعالة', 'Active Ingredient') }}<span [class]="reqStarCls">*</span></label>
                  <app-entity-picker
                    [items]="ingredientItems()"
                    [value]="ed.activeIngredientId || ''"
                    (valueChange)="ed.activeIngredientId = $event"
                    [placeholder]="app.t('ابحث أو اختر المادة الفعالة...', 'Search active ingredient...')"
                    [popupTitle]="app.t('المواد الفعالة', 'Active Ingredients')"
                  />
                </div>
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label [class]="labelCls">{{ app.t('التركيز / الجرعة', 'Strength') }}</label>
                    <input type="text" [(ngModel)]="ed.strength" [placeholder]="app.t('مثال: 500 مجم', 'e.g. 500mg')" [class]="inputCls" />
                  </div>
                  <div>
                    <label [class]="labelCls">{{ app.t('الشكل الصيدلاني', 'Dosage Form') }}</label>
                    <input type="text" [(ngModel)]="ed.dosageForm" [placeholder]="app.t('أقراص / شراب / أمبول', 'Tablets / Syrup')" [class]="inputCls" />
                  </div>
                </div>
                <div>
                  <label [class]="labelCls">{{ app.t('دواعي الاستعمال والجرعة', 'Indications & Usage') }}</label>
                  <textarea rows="3" [(ngModel)]="ed.indications" [placeholder]="app.t('مثال: قرص كل 8 ساعات بعد الأكل', 'e.g. 1 tablet every 8 hours after meals')" [class]="inputCls"></textarea>
                </div>

                <!-- Clinical Flags -->
                <div class="space-y-2.5 pt-1">
                  <label class="flex items-center justify-between p-2.5 rounded-xl border border-[#E3E7F5] dark:border-[#2D3548] bg-[#FAFBFD] dark:bg-[#0F131D] cursor-pointer">
                    <span class="text-xs font-bold">{{ app.t('يحتاج وصفة طبية (Rx)', 'Requires Prescription (Rx)') }}</span>
                    <input type="checkbox" [(ngModel)]="ed.requiresPrescription" class="w-4 h-4 accent-[#0057D9]" />
                  </label>
                  <label class="flex items-center justify-between p-2.5 rounded-xl border border-[#E3E7F5] dark:border-[#2D3548] bg-[#FAFBFD] dark:bg-[#0F131D] cursor-pointer">
                    <span class="text-xs font-bold">{{ app.t('يحتاج تخزين مبرد (ثلاجة)', 'Requires Cold Storage') }}</span>
                    <input type="checkbox" [(ngModel)]="ed.coldStorage" class="w-4 h-4 accent-[#007FB2]" />
                  </label>
                  <label class="flex items-center justify-between p-2.5 rounded-xl border border-[#E3E7F5] dark:border-[#2D3548] bg-[#FAFBFD] dark:bg-[#0F131D] cursor-pointer">
                    <span class="text-xs font-bold">{{ app.t('خاضع للرقابة / جدول مخدرات', 'Controlled Substance') }}</span>
                    <input type="checkbox" [(ngModel)]="ed.controlled" class="w-4 h-4 accent-[#BA1A1A]" />
                  </label>
                </div>
              </div>
            </section>

            <!-- CARD 4: Barcode & International Codes (6 cols) -->
            <section [class]="cardCls + ' xl:col-span-6 overflow-hidden'">
              <div class="px-5 py-3.5 bg-[#F6F8FE] dark:bg-[#1B2233] border-b border-[#E3E7F5] dark:border-[#272C3B] flex items-center gap-2">
                <lucide-icon name="QrCode" [size]="16" class="text-[#0057D9] dark:text-[#60A5FA]" />
                <h2 class="text-sm font-extrabold text-[#0B1739] dark:text-white">{{ app.t('الباركود والرموز الدولية', 'Barcode & International Codes') }}</h2>
              </div>
              <div class="p-5 space-y-4">
                <div>
                  <label [class]="labelCls">{{ app.t('مسح سريع بقارئ الباركود', 'Quick Barcode Scanner') }}</label>
                  <div class="relative">
                    <lucide-icon name="ScanBarcode" [size]="16" class="text-[#0057D9] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      [ngModel]="scanInput()"
                      (ngModelChange)="scanInput.set($event)"
                      (keydown.enter)="applyScannedCode()"
                      [placeholder]="app.t('امسح الكود المربع أو الباركود الخطي ثم Enter...', 'Scan barcode / DataMatrix then press Enter...')"
                      [class]="inputCls + ' ps-10 font-mono'"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label [class]="labelCls">{{ app.t('الباركود الرئيسي', 'Primary Barcode') }}<span [class]="reqStarCls">*</span></label>
                    <div class="flex gap-1.5">
                      <input type="text" [(ngModel)]="ed.barcode" [class]="inputCls + ' font-mono' + (fieldErr('barcode') ? ' ' + inputErrorCls : '')" dir="ltr" />
                      <button
                        type="button"
                        (click)="ed.barcode = genBarcode()"
                        class="px-2.5 rounded-lg border border-[#0057D9]/30 bg-[#0057D9]/8 text-[#0057D9] hover:bg-[#0057D9] hover:text-white text-[11px] font-bold transition-colors shrink-0 cursor-pointer"
                        [title]="app.t('توليد باركود تلقائي', 'Generate EAN-13')"
                      >
                        {{ app.t('توليد', 'Gen') }}
                      </button>
                    </div>
                    @if (fieldErr('barcode'); as err) {
                      <p [class]="fieldErrorCls"><lucide-icon name="AlertCircle" [size]="12" />{{ err }}</p>
                    }
                  </div>
                  <div>
                    <label [class]="labelCls">{{ app.t('رقم GTIN', 'GTIN Number') }}</label>
                    <input type="text" [(ngModel)]="ed.gtin" [placeholder]="app.t('إن وُجد للمصنّع', 'Manufacturer GTIN')" [class]="inputCls + ' font-mono'" dir="ltr" />
                  </div>
                  <div>
                    <label [class]="labelCls">{{ app.t('كود الصنف الداخلي', 'Internal Code') }}</label>
                    <input type="text" [(ngModel)]="ed.itemCode" [placeholder]="app.t('اختياري', 'Optional')" [class]="inputCls + ' font-mono'" dir="ltr" />
                  </div>
                </div>

                <!-- Live Barcode Visual Preview -->
                @if (ed.barcode) {
                  <div class="p-4 rounded-xl border border-[#E3E7F5] dark:border-[#2D3548] bg-white text-center space-y-1.5">
                    <svg [attr.viewBox]="'0 0 ' + barcodePreviewWidth(ed.barcode) + ' 42'" class="mx-auto h-12 max-w-full">
                      @for (bar of barcodeBars(ed.barcode); track $index) {
                        <rect [attr.x]="bar.x" y="0" [attr.width]="bar.w" height="42" fill="#0B1739" />
                      }
                    </svg>
                    <div class="font-mono text-xs font-bold tracking-[0.2em] text-[#0B1739]" dir="ltr">{{ ed.barcode }}</div>
                  </div>
                }
              </div>
            </section>

            <!-- CARD 5: Extra Units (6 cols) -->
            <section [class]="cardCls + ' xl:col-span-6 overflow-hidden'">
              <div class="px-5 py-3.5 bg-[#F6F8FE] dark:bg-[#1B2233] border-b border-[#E3E7F5] dark:border-[#272C3B] flex items-center gap-2">
                <lucide-icon name="Ruler" [size]="16" class="text-[#B45309] dark:text-[#FCD34D]" />
                <h2 class="text-sm font-extrabold text-[#0B1739] dark:text-white">{{ app.t('وحدات إضافية (اختياري — مثال: كرتونة أو شريط)', 'Additional Units (Optional)') }}</h2>
              </div>
              <div class="p-5 space-y-3">
                <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 items-end">
                  <div class="col-span-2 sm:col-span-2">
                    <label class="text-[10px] font-bold text-[#64748B]">{{ app.t('الوحدة', 'Unit') }}</label>
                    <select [(ngModel)]="newUnitId" [class]="inputCls + ' py-1.5 text-xs'">
                      @for (u of app.state().units; track u.id) {
                        <option [value]="u.id">{{ u.nameAr }}</option>
                      }
                    </select>
                  </div>
                  <div>
                    <label class="text-[10px] font-bold text-[#64748B]">{{ app.t('النوع', 'Relation') }}</label>
                    <select [(ngModel)]="newUnitRel" [class]="inputCls + ' py-1.5 text-xs'">
                      <option value="larger">{{ app.t('أكبر', 'Larger') }}</option>
                      <option value="smaller">{{ app.t('أصغر', 'Smaller') }}</option>
                    </select>
                  </div>
                  <div>
                    <label class="text-[10px] font-bold text-[#64748B]">{{ app.t('العدد', 'Factor') }}</label>
                    <input type="number" min="1" [(ngModel)]="newUnitFactor" [class]="inputCls + ' py-1.5 text-xs font-mono'" />
                  </div>
                  <button type="button" (click)="addExtraUnit()" [class]="btnSecondaryCls + ' py-1.5 text-xs'">
                    <lucide-icon name="Plus" [size]="13" />
                    <span>{{ app.t('إضافة', 'Add') }}</span>
                  </button>
                </div>

                @if (extraUnits().length > 0) {
                  <div class="border border-[#E3E7F5] dark:border-[#2D3548] rounded-xl overflow-hidden">
                    <table class="w-full text-xs">
                      <thead class="bg-[#F2F3FE] dark:bg-[#1D2230]">
                        <tr>
                          <th class="px-3 py-2 text-start font-bold">{{ app.t('الوحدة', 'Unit') }}</th>
                          <th class="px-3 py-2 text-start font-bold">{{ app.t('العلاقة', 'Relation') }}</th>
                          <th class="px-3 py-2 text-start font-bold">{{ app.t('المعامل', 'Factor') }}</th>
                          <th class="px-3 py-2 w-10"></th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-[#EDEDF8] dark:divide-[#23293A]">
                        @for (u of extraUnits(); track u.id) {
                          <tr>
                            <td class="px-3 py-2 font-bold">{{ u.unitName }}</td>
                            <td class="px-3 py-2">{{ u.relationType === 'larger' ? app.t('أكبر من الأساسية', 'Larger') : app.t('أصغر من الأساسية', 'Smaller') }}</td>
                            <td class="px-3 py-2 font-mono font-bold">{{ u.factor }}</td>
                            <td class="px-3 py-2">
                              <button type="button" (click)="removeExtraUnit(u.id)" class="text-[#BA1A1A] hover:opacity-70 cursor-pointer">
                                <lucide-icon name="Trash2" [size]="14" />
                              </button>
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                } @else {
                  <div class="text-center text-xs text-[#737686] py-5 border border-dashed border-[#DFE2F3] dark:border-[#2D3548] rounded-xl">
                    {{ app.t('لا توجد وحدات إضافية مضافة لهذا الصنف', 'No extra units configured yet') }}
                  </div>
                }
              </div>
            </section>

            <!-- CARD 6: Alternatives (Full Width) -->
            <section [class]="cardCls + ' xl:col-span-12 overflow-hidden'">
              <div class="px-5 py-3.5 bg-[#F6F8FE] dark:bg-[#1B2233] border-b border-[#E3E7F5] dark:border-[#272C3B] flex items-center gap-2">
                <lucide-icon name="ArrowLeftRight" [size]="16" class="text-[#007FB2] dark:text-[#38E1FF]" />
                <h2 class="text-sm font-extrabold text-[#0B1739] dark:text-white">{{ app.t('بدائل الصنف (اختياري — أصناف أخرى يمكن أن تحل محله)', 'Product Alternatives (Optional)') }}</h2>
              </div>
              <div class="p-5 space-y-3">
                <div class="flex flex-col sm:flex-row gap-2">
                  <div class="flex-1">
                    <app-entity-picker
                      [items]="alternativeCandidateItems()"
                      [value]="pendingAltId()"
                      (valueChange)="pendingAltId.set($event)"
                      [placeholder]="app.t('ابحث عن صنف بديل بالاسم أو الباركود...', 'Search alternative product...')"
                      [allowBarcodeScan]="true"
                    />
                  </div>
                  <button type="button" (click)="addAlternative()" [disabled]="!pendingAltId()" [class]="btnSecondaryCls">
                    <lucide-icon name="Plus" [size]="14" />
                    <span>{{ app.t('إضافة بديل', 'Add Alternative') }}</span>
                  </button>
                </div>

                @if (altIds().length > 0) {
                  <div class="flex flex-wrap gap-2">
                    @for (aid of altIds(); track aid) {
                      <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#007FB2]/10 border border-[#007FB2]/25 text-xs font-bold text-[#007FB2] dark:text-[#38E1FF]">
                        <lucide-icon name="Pill" [size]="13" />
                        <span>{{ productNameById(aid) }}</span>
                        <button type="button" (click)="removeAlternative(aid)" class="hover:text-[#BA1A1A] cursor-pointer">
                          <lucide-icon name="X" [size]="13" />
                        </button>
                      </div>
                    }
                  </div>
                } @else {
                  <div class="text-xs text-[#737686] text-center py-4 border border-dashed border-[#DFE2F3] dark:border-[#2D3548] rounded-xl">
                    {{ app.t('لا توجد بدائل مضافة حالياً', 'No alternatives added yet') }}
                  </div>
                }
              </div>
            </section>
          </div>

          <!-- Bottom Sticky Save Bar -->
          <div class="flex items-center justify-end gap-2.5 pt-2">
            <button type="button" (click)="cancelForm()" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
            <button type="button" (click)="save()" [class]="btnPrimaryCls + ' px-6'">
              <lucide-icon name="Save" [size]="16" />
              <span>{{ ed.id ? app.t('حفظ التعديلات', 'Save Changes') : app.t('حفظ الصنف', 'Save Product') }}</span>
            </button>
          </div>
        </div>
      }
    }

    <!-- Read-Only Product Preview Modal -->
    <app-modal
      [open]="!!previewProd()"
      (closed)="previewProd.set(null)"
      [title]="app.t('معاينة بيانات الصنف', 'Product Preview')"
      [subtitle]="previewProd()?.barcode || ''"
      icon="Pill"
      size="lg"
    >
      @if (previewProd(); as p) {
        <div class="space-y-4">
          <div class="p-4 rounded-xl bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              @if (p.imageUrl) {
                <img [src]="p.imageUrl" [alt]="p.nameAr" class="w-14 h-14 rounded-xl object-cover border border-[#DFE2F3]" />
              } @else {
                <div class="w-14 h-14 rounded-xl bg-[#0057D9]/10 text-[#0057D9] flex items-center justify-center"><lucide-icon name="Pill" [size]="24" /></div>
              }
              <div>
                <h4 class="text-base font-extrabold text-[#0B1739] dark:text-white">{{ p.nameAr }}</h4>
                <p class="text-xs text-[#737686]">{{ p.nameEn }}{{ p.strength ? ' · ' + p.strength : '' }}</p>
              </div>
            </div>
            <app-shelf-life-badge [productionDate]="p.productionDate || ''" [expiryDate]="p.expiryDate" />
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div class="p-3 rounded-xl bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B]">
              <div class="text-[11px] text-[#737686]">{{ app.t('سعر الشراء', 'Buy Price') }}</div>
              <div class="font-mono font-bold mt-0.5">{{ fmtMoney(p.buyPrice) }}</div>
            </div>
            <div class="p-3 rounded-xl bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B]">
              <div class="text-[11px] text-[#737686]">{{ app.t('سعر البيع', 'Sell Price') }}</div>
              <div class="font-mono font-bold text-[#0057D9] mt-0.5">{{ fmtMoney(p.sellPrice) }}</div>
            </div>
            <div class="p-3 rounded-xl bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B]">
              <div class="text-[11px] text-[#737686]">{{ app.t('هامش الربح', 'Margin') }}</div>
              <div class="font-mono font-bold text-[#0F7A43] mt-0.5">{{ marginPct(p) }}%</div>
            </div>
            <div class="p-3 rounded-xl bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B]">
              <div class="text-[11px] text-[#737686]">{{ app.t('المخزون المتاح', 'Stock') }}</div>
              <div class="font-mono font-bold mt-0.5">{{ p.stock }} / {{ p.minStock }}</div>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs p-4 rounded-xl bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B]">
            <div><span class="text-[#737686]">{{ app.t('التصنيف:', 'Category:') }}</span> <strong>{{ catLabel(p.categoryId) }}</strong></div>
            <div><span class="text-[#737686]">{{ app.t('الرف:', 'Shelf:') }}</span> <strong>{{ shelfLabel(p.shelfId) }}</strong></div>
            <div><span class="text-[#737686]">{{ app.t('التشغيلة:', 'Batch:') }}</span> <strong class="font-mono">{{ p.batchNumber }}</strong></div>
            <div><span class="text-[#737686]">{{ app.t('تاريخ الإنتاج:', 'Production:') }}</span> <strong class="font-mono">{{ p.productionDate || '—' }}</strong></div>
            <div><span class="text-[#737686]">{{ app.t('تاريخ الانتهاء:', 'Expiry:') }}</span> <strong class="font-mono">{{ p.expiryDate }}</strong></div>
            <div><span class="text-[#737686]">{{ app.t('GTIN:', 'GTIN:') }}</span> <strong class="font-mono">{{ p.gtin || '—' }}</strong></div>
          </div>
        </div>
      }
      <div footer class="flex items-center gap-2">
        <button type="button" (click)="previewProd.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
        @if (previewProd(); as p) {
          <button type="button" (click)="previewProd.set(null); printSingleBarcode(p)" [class]="btnSecondaryCls">
            <lucide-icon name="QrCode" [size]="14" />
            <span>{{ app.t('طباعة باركود', 'Print Barcode') }}</span>
          </button>
          <button type="button" (click)="previewProd.set(null); openEdit(p)" [class]="btnPrimaryCls">
            <lucide-icon name="Edit3" [size]="14" />
            <span>{{ app.t('تعديل الصنف', 'Edit Product') }}</span>
          </button>
        }
      </div>
    </app-modal>
  `,
})
export class ProductsComponent {
  readonly app = inject(AppStateService);
  private readonly printService = inject(PrintService);

  readonly mode = signal<'list' | 'form'>('list');
  readonly search = signal('');
  readonly catFilter = signal('all');
  readonly statusFilter = signal('all');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly highlightId = signal<string | null>(null);
  readonly selectedIds = signal<Set<string>>(new Set());
  readonly editing = signal<Partial<Product> | null>(null);
  readonly previewProd = signal<Product | null>(null);
  readonly submitted = signal(false);
  readonly scanInput = signal('');

  readonly batches = signal<ProductBatch[]>([]);
  readonly extraUnits = signal<ProductExtraUnit[]>([]);
  readonly altIds = signal<string[]>([]);
  readonly pendingAltId = signal('');

  newUnitId = '';
  newUnitRel: 'larger' | 'smaller' = 'larger';
  newUnitFactor = 12;

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly iconBtnCls = iconBtnCls;
  readonly iconBtnViewCls = iconBtnViewCls;
  readonly iconBtnEditCls = iconBtnEditCls;
  readonly iconBtnDangerCls = iconBtnDangerCls;
  readonly inputCls = inputCls;
  readonly inputErrorCls = inputErrorCls;
  readonly inputIconCls = inputIconCls;
  readonly labelCls = labelCls;
  readonly reqStarCls = reqStarCls;
  readonly fieldErrorCls = fieldErrorCls;

  constructor() {
    effect(() => {
      const intent = this.app.navIntent();
      if (!intent) return;
      if (intent.search !== undefined) this.search.set(intent.search);
      if (intent.productStatus) this.statusFilter.set(intent.productStatus);
      if (intent.highlightProductId) this.highlightId.set(intent.highlightProductId);
      this.app.clearNavIntent();
    });
  }

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const cat = this.catFilter();
    const st = this.statusFilter();
    const threshold = this.app.state().storeSettings.nearExpiryDaysThreshold;
    return this.app.state().products.filter((p) => {
      if (cat !== 'all' && p.categoryId !== cat) return false;
      if (st === 'low' && p.stock > p.minStock) return false;
      if (st === 'expiry' && daysUntil(p.expiryDate) > threshold) return false;
      if (!q) return true;
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.batchNumber.toLowerCase().includes(q) ||
        (p.gtin?.toLowerCase().includes(q) ?? false) ||
        (p.extraBarcodes?.some((b) => b.code.toLowerCase().includes(q)) ?? false)
      );
    });
  });

  readonly paged = computed(() => {
    const list = this.filtered();
    const size = this.pageSize();
    const maxPage = Math.max(1, Math.ceil(list.length / size));
    const p = Math.min(this.page(), maxPage);
    const start = (p - 1) * size;
    return list.slice(start, start + size);
  });

  readonly productPickerItems = computed<PickerItem[]>(() =>
    this.app.state().products.map((p) => ({
      id: p.id,
      label: p.nameAr,
      sublabel: p.nameEn,
      barcode: p.barcode,
      extraCodes: [p.gtin || '', ...(p.extraBarcodes || []).map((b) => b.code)].filter(Boolean),
      badge: this.catLabel(p.categoryId),
      meta: `${this.fmtMoney(p.sellPrice)} · ${p.stock}`,
    }))
  );

  readonly categoryItems = computed<PickerItem[]>(() =>
    this.app.state().categories.map((c) => ({
      id: c.id,
      label: this.app.lang() === 'ar' ? c.nameAr : c.nameEn,
      sublabel: c.code,
    }))
  );

  readonly categoryFilterItems = computed<PickerItem[]>(() => this.categoryItems());

  readonly supplierItems = computed<PickerItem[]>(() =>
    this.app.state().suppliers.map((s) => ({
      id: s.id,
      label: s.name,
      sublabel: s.phone,
    }))
  );

  readonly ingredientItems = computed<PickerItem[]>(() =>
    this.app.state().activeIngredients.map((i) => ({
      id: i.id,
      label: i.name,
      sublabel: i.therapeuticClass,
    }))
  );

  readonly unitItems = computed<PickerItem[]>(() =>
    this.app.state().units.map((u) => ({
      id: u.id,
      label: u.nameAr,
      sublabel: u.symbol,
    }))
  );

  readonly taxItems = computed<PickerItem[]>(() =>
    this.app.state().taxTypes.map((tx) => ({
      id: tx.id,
      label: tx.nameAr,
      badge: `${tx.rate}%`,
    }))
  );

  readonly shelfItems = computed<PickerItem[]>(() =>
    this.app.state().shelves.map((s) => ({
      id: s.id,
      label: `${s.code} — ${s.nameAr}`,
      sublabel: s.location,
    }))
  );

  readonly alternativeCandidateItems = computed<PickerItem[]>(() => {
    const edId = this.editing()?.id;
    const chosen = new Set(this.altIds());
    return this.app.state().products
      .filter((p) => p.id !== edId && !chosen.has(p.id))
      .map((p) => ({
        id: p.id,
        label: p.nameAr,
        sublabel: p.nameEn,
        barcode: p.barcode,
        meta: this.fmtMoney(p.sellPrice),
      }));
  });

  readonly reportHeaders = computed(() => [
    this.app.t('الباركود', 'Barcode'),
    this.app.t('اسم الصنف', 'Product'),
    this.app.t('التصنيف', 'Category'),
    this.app.t('الرف', 'Shelf'),
    this.app.t('سعر الشراء', 'Buy Price'),
    this.app.t('سعر البيع', 'Sell Price'),
    this.app.t('المتاح', 'Stock'),
    this.app.t('الإنتاج', 'Production'),
    this.app.t('الانتهاء', 'Expiry'),
  ]);

  readonly exportRows = computed(() =>
    this.filtered().map((p) => [
      p.barcode,
      p.nameAr,
      this.catLabel(p.categoryId),
      this.shelfCode(p.shelfId),
      p.buyPrice,
      p.sellPrice,
      p.stock,
      p.productionDate || '—',
      p.expiryDate,
    ])
  );

  readonly allVisibleSelected = computed(() => {
    const list = this.filtered();
    if (list.length === 0) return false;
    const sel = this.selectedIds();
    return list.every((p) => sel.has(p.id));
  });

  newSet(): Set<string> {
    return new Set();
  }

  toggleSelectOne(id: string): void {
    const next = new Set(this.selectedIds());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selectedIds.set(next);
  }

  toggleSelectAll(ev: Event): void {
    const checked = (ev.target as HTMLInputElement).checked;
    if (!checked) {
      this.selectedIds.set(new Set());
      return;
    }
    this.selectedIds.set(new Set(this.filtered().map((p) => p.id)));
  }

  onLookupPicked(item: PickerItem): void {
    this.search.set(item.barcode || item.label);
    this.highlightId.set(item.id);
  }

  printSingleBarcode(p: Product): void {
    this.printService.printBarcodesSheet([
      { nameAr: p.nameAr, barcode: p.barcode, price: p.sellPrice, expiryDate: p.expiryDate },
    ]);
  }

  printSelectedBarcodes(): void {
    const sel = this.selectedIds();
    const list = this.app.state().products.filter((p) => sel.has(p.id));
    if (list.length === 0) return;
    this.printService.printBarcodesSheet(
      list.map((p) => ({ nameAr: p.nameAr, barcode: p.barcode, price: p.sellPrice, expiryDate: p.expiryDate }))
    );
  }

  printAllVisibleBarcodes(): void {
    const list = this.filtered();
    if (list.length === 0) return;
    this.printService.printBarcodesSheet(
      list.map((p) => ({ nameAr: p.nameAr, barcode: p.barcode, price: p.sellPrice, expiryDate: p.expiryDate }))
    );
  }

  catLabel(id: string): string {
    const c = this.app.state().categories.find((x) => x.id === id);
    return c ? (this.app.lang() === 'ar' ? c.nameAr : c.nameEn) : '—';
  }

  shelfCode(id: string): string {
    const s = this.app.state().shelves.find((x) => x.id === id);
    return s ? s.code : '—';
  }

  shelfLabel(id: string): string {
    const s = this.app.state().shelves.find((x) => x.id === id);
    return s ? `${s.code} — ${s.nameAr}` : '—';
  }

  productNameById(id: string): string {
    return this.app.state().products.find((p) => p.id === id)?.nameAr || id;
  }

  marginPct(p: Product): string {
    if (!p.sellPrice || p.sellPrice <= 0) return '0.0';
    return (((p.sellPrice - p.buyPrice) / p.sellPrice) * 100).toFixed(1);
  }

  edMargin(): string {
    const ed = this.editing();
    if (!ed?.sellPrice || ed.sellPrice <= 0) return '0.0';
    return (((ed.sellPrice - (ed.buyPrice || 0)) / ed.sellPrice) * 100).toFixed(1);
  }

  isExpired(p: Product): boolean {
    return daysUntil(p.expiryDate) < 0;
  }

  isNearExpiry(p: Product): boolean {
    const d = daysUntil(p.expiryDate);
    return d >= 0 && d <= this.app.state().storeSettings.nearExpiryDaysThreshold;
  }

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  genBarcode(): string {
    return generateEan13(this.app.state().storeSettings.country === 'SA' ? '628' : '622');
  }

  barcodeBars(code: string): { x: number; w: number }[] {
    const bars: { x: number; w: number }[] = [];
    let x = 4;
    for (let i = 0; i < code.length; i++) {
      const d = parseInt(code[i], 10) || (code.charCodeAt(i) % 10);
      const w1 = (d % 3) + 1;
      const g1 = ((d + 1) % 2) + 1;
      const w2 = ((d + 2) % 2) + 1;
      bars.push({ x, w: w1 });
      x += w1 + g1;
      bars.push({ x, w: w2 });
      x += w2 + 1.5;
    }
    return bars;
  }

  barcodePreviewWidth(code: string): number {
    const b = this.barcodeBars(code);
    const last = b[b.length - 1];
    return Math.max(last ? last.x + last.w + 4 : 60, 60);
  }

  onImagePicked(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      this.app.notify(this.app.t('حجم الصورة يجب ألا يتجاوز 2 ميجابايت', 'Image must be ≤ 2MB'), 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const ed = this.editing();
      if (ed) this.editing.set({ ...ed, imageUrl: String(reader.result || '') });
    };
    reader.readAsDataURL(file);
  }

  applyScannedCode(): void {
    const code = this.scanInput().trim();
    const ed = this.editing();
    if (!code || !ed) return;
    ed.barcode = code;
    if (/^\d{13,14}$/.test(code)) ed.gtin = code;
    this.scanInput.set('');
    this.app.notify(this.app.t('تم إدراج الباركود الممسوح', 'Scanned barcode applied'), 'success');
  }

  addBatchRow(): void {
    this.batches.update((list) => [
      ...list,
      {
        id: uid('bt'),
        batchNumber: `B-2026-0${list.length + 2}`,
        qty: 10,
        productionDate: todayISO(-180),
        expiryDate: todayISO(365),
      },
    ]);
  }

  removeBatchRow(id: string): void {
    this.batches.update((list) => list.filter((x) => x.id !== id));
  }

  addExtraUnit(): void {
    const u = this.app.state().units.find((x) => x.id === this.newUnitId) || this.app.state().units[0];
    if (!u || this.newUnitFactor < 1) return;
    this.extraUnits.update((list) => [
      ...list,
      {
        id: uid('eu'),
        unitId: u.id,
        unitName: u.nameAr,
        relationType: this.newUnitRel,
        factor: Number(this.newUnitFactor) || 1,
      },
    ]);
  }

  removeExtraUnit(id: string): void {
    this.extraUnits.update((list) => list.filter((x) => x.id !== id));
  }

  addAlternative(): void {
    const id = this.pendingAltId();
    if (!id || this.altIds().includes(id)) return;
    this.altIds.update((list) => [...list, id]);
    this.pendingAltId.set('');
  }

  removeAlternative(id: string): void {
    this.altIds.update((list) => list.filter((x) => x !== id));
  }

  openNew(): void {
    const s = this.app.state();
    this.newUnitId = s.units[0]?.id || '';
    this.submitted.set(false);
    this.scanInput.set('');
    this.batches.set([]);
    this.extraUnits.set([]);
    this.altIds.set([]);
    this.editing.set({
      barcode: this.genBarcode(),
      nameAr: '',
      nameEn: '',
      categoryId: s.categories[0]?.id || '',
      activeIngredientId: s.activeIngredients[0]?.id || '',
      shelfId: s.shelves[0]?.id || '',
      unitId: s.units[0]?.id || '',
      buyPrice: 0,
      sellPrice: 0,
      stock: 0,
      minStock: 10,
      batchNumber: 'B-2026-01',
      productionDate: todayISO(-90),
      expiryDate: todayISO(540),
      taxId: s.taxTypes[0]?.id || '',
      requiresPrescription: false,
      coldStorage: false,
      controlled: false,
      active: true,
    });
    this.mode.set('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  openEdit(p: Product): void {
    const s = this.app.state();
    this.newUnitId = s.units[0]?.id || '';
    this.submitted.set(false);
    this.scanInput.set('');
    this.batches.set([...(p.batches || [])]);
    this.extraUnits.set([...(p.extraUnits || [])]);
    this.altIds.set([...(p.alternativeIds || [])]);
    this.editing.set({
      ...p,
      productionDate: p.productionDate || todayISO(-180),
    });
    this.mode.set('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelForm(): void {
    this.editing.set(null);
    this.submitted.set(false);
    this.mode.set('list');
  }

  private computeErrors(): Record<string, string> {
    const ed = this.editing();
    const errs: Record<string, string> = {};
    if (!ed) return errs;
    if (!ed.nameAr?.trim()) errs['nameAr'] = this.app.t('اسم الصنف بالعربية مطلوب', 'Arabic name is required');
    if (!ed.barcode?.trim()) errs['barcode'] = this.app.t('الباركود الرئيسي مطلوب', 'Primary barcode is required');
    if (!ed.categoryId) errs['categoryId'] = this.app.t('يرجى اختيار التصنيف', 'Category is required');
    if (!ed.unitId) errs['unitId'] = this.app.t('يرجى اختيار الوحدة الأساسية', 'Unit is required');
    if (ed.buyPrice === undefined || ed.buyPrice === null || Number(ed.buyPrice) < 0) {
      errs['buyPrice'] = this.app.t('سعر الشراء غير صالح', 'Invalid buy price');
    }
    if (ed.sellPrice === undefined || ed.sellPrice === null || Number(ed.sellPrice) <= 0) {
      errs['sellPrice'] = this.app.t('سعر البيع يجب أن يكون أكبر من صفر', 'Sell price must be > 0');
    }
    if (ed.stock === undefined || ed.stock === null || Number(ed.stock) < 0) {
      errs['stock'] = this.app.t('الكمية غير صالحة', 'Invalid stock quantity');
    }
    if (!ed.batchNumber?.trim()) errs['batchNumber'] = this.app.t('رقم التشغيلة مطلوب', 'Batch number is required');
    if (!ed.productionDate) errs['productionDate'] = this.app.t('تاريخ الإنتاج مطلوب', 'Production date is required');
    if (!ed.expiryDate) {
      errs['expiryDate'] = this.app.t('تاريخ الانتهاء مطلوب', 'Expiry date is required');
    } else if (ed.productionDate && !calcShelfLife(ed.productionDate, ed.expiryDate, this.app.lang()).valid) {
      errs['expiryDate'] = this.app.t('تاريخ الانتهاء يجب أن يكون بعد تاريخ الإنتاج', 'Expiry must be after production date');
    }
    return errs;
  }

  fieldErr(key: string): string {
    if (!this.submitted()) return '';
    return this.computeErrors()[key] || '';
  }

  errorCount(): number {
    return Object.keys(this.computeErrors()).length;
  }

  save(): void {
    this.submitted.set(true);
    const ed = this.editing();
    if (!ed) return;
    if (Object.keys(this.computeErrors()).length > 0) {
      this.app.notify(this.app.t('يرجى إكمال الحقول الإجبارية المعلّمة بنجمة حمراء', 'Please fill all required (*) fields'), 'warning');
      return;
    }
    const s = this.app.state();
    this.app.upsertProduct({
      id: ed.id,
      barcode: ed.barcode!.trim(),
      nameAr: ed.nameAr!.trim(),
      nameEn: ed.nameEn?.trim() || ed.nameAr!.trim(),
      categoryId: ed.categoryId || s.categories[0]?.id || 'cat-pain',
      activeIngredientId: ed.activeIngredientId || s.activeIngredients[0]?.id || 'ing-1',
      shelfId: ed.shelfId || s.shelves[0]?.id || 'sh-a1',
      unitId: ed.unitId || s.units[0]?.id || 'u-box',
      buyPrice: Number(ed.buyPrice) || 0,
      sellPrice: Number(ed.sellPrice) || 0,
      stock: Number(ed.stock) || 0,
      minStock: Number(ed.minStock) || 10,
      batchNumber: ed.batchNumber!.trim(),
      productionDate: ed.productionDate,
      expiryDate: ed.expiryDate!,
      taxId: ed.taxId || s.taxTypes[0]?.id || 'tax-0',
      manufacturer: ed.manufacturer?.trim() || undefined,
      strength: ed.strength?.trim() || undefined,
      dosageForm: ed.dosageForm?.trim() || undefined,
      indications: ed.indications?.trim() || undefined,
      gtin: ed.gtin?.trim() || undefined,
      itemCode: ed.itemCode?.trim() || undefined,
      imageUrl: ed.imageUrl || undefined,
      requiresPrescription: !!ed.requiresPrescription,
      coldStorage: !!ed.coldStorage,
      controlled: !!ed.controlled,
      active: ed.active !== false,
      extraBarcodes: ed.extraBarcodes || [],
      extraUnits: this.extraUnits(),
      alternativeIds: this.altIds(),
      batches: this.batches(),
    });
    this.editing.set(null);
    this.submitted.set(false);
    this.mode.set('list');
  }
}
