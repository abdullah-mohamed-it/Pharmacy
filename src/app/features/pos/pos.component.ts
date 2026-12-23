import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { PrintService } from '../../core/services/print.service';
import { InvoiceItem, PaymentMethod, Product, ProductBatch, SaleInvoice } from '../../core/models/pharmacy.models';
import { formatMoney, uid } from '../../shared/utils/format';
import {
  daysUntilExpiry,
  findOlderAvailableBatch,
  getAvailableBatches,
  getOldestAvailableBatch,
  getProductBatches,
  isExpiredDate,
  matchProductByScan,
  parseSmartBarcode,
} from '../../shared/utils/fefo';
import { BrandLogoComponent } from '../../shared/components/brand-logo.component';
import { EntityPickerComponent, PickerItem } from '../../shared/components/entity-picker.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import { btnPrimaryCls, btnSecondaryCls, cardCls, iconBtnDangerCls, iconBtnEditCls, inputCls, inputIconCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-pos',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, BrandLogoComponent, EntityPickerComponent, ModalComponent, SearchLookupButtonComponent],
  template: `
    @if (!app.hasOpenShift()) {
      <div class="min-h-[65vh] flex items-center justify-center p-4">
        <div [class]="cardCls + ' max-w-md w-full p-6 sm:p-8 space-y-5 shadow-lg'">
          <div class="flex flex-col items-center text-center gap-3">
            <div class="w-14 h-14 rounded-2xl bg-[#FEF3C7] dark:bg-[#A14A05]/25 text-[#A14A05] dark:text-[#FCD34D] flex items-center justify-center">
              <lucide-icon name="AlertCircle" [size]="28" />
            </div>
            <div class="space-y-1">
              <h2 class="text-lg font-extrabold text-[#191B23] dark:text-[#E1E2ED]">
                {{ app.t('يجب فتح وردية قبل بدء البيع', 'Open a Shift to Start Selling') }}
              </h2>
              <p class="text-xs text-[#737686] dark:text-[#8D90A0] leading-relaxed">
                {{ app.t('لا توجد وردية مفتوحة حالياً. أدخل العهدة النقدية الافتتاحية لفتح الصندوق فوراً.', 'No active shift is open. Enter opening drawer cash to unlock POS.') }}
              </p>
            </div>
          </div>

          <form (ngSubmit)="openShiftInline()" class="space-y-4">
            <div>
              <label class="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1.5">
                {{ app.t('العهدة النقدية الافتتاحية بالدرج (' + app.countryProfile().currencyAr + ')', 'Opening Drawer Cash') }}
              </label>
              <input type="number" min="0" step="50" required name="cash" [ngModel]="openingCash()" (ngModelChange)="openingCash.set($event)" [class]="inputCls + ' font-data text-lg font-bold py-2.5 text-center'" />
              <div class="grid grid-cols-5 gap-1.5 mt-2.5">
                @for (amt of presetCash; track amt) {
                  <button
                    type="button"
                    (click)="openingCash.set(amt.toString())"
                    class="py-1.5 text-[11px] font-data font-bold rounded-lg border transition-colors cursor-pointer"
                    [class]="openingCash() === amt.toString() ? 'bg-[#0057D9] text-white border-[#0057D9]' : 'border-[#DFE2F3] dark:border-[#323747] text-[#424654] dark:text-[#C3C6D7]'"
                  >
                    {{ amt.toLocaleString('en-US') }}
                  </button>
                }
              </div>
            </div>
            <div class="space-y-2">
              <button type="submit" [class]="btnPrimaryCls + ' w-full py-2.5 text-sm'">
                <lucide-icon name="LockOpen" [size]="16" />
                <span>{{ app.t('فتح الوردية والبدء في البيع', 'Open Shift & Start POS') }}</span>
              </button>
              <button type="button" (click)="app.navigate('shifts')" [class]="btnSecondaryCls + ' w-full py-2 text-xs'">
                {{ app.t('الانتقال إلى شاشة إدارة الورديات', 'Go to Shifts Management') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    } @else {
      <div class="space-y-4">
        <!-- Keyboard Shortcuts Ribbon -->
        <div class="rounded-xl bg-[#061A4D] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold shadow-sm">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span class="inline-flex items-center gap-1">
              <kbd class="px-1.5 py-0.5 rounded bg-white/15 border border-white/25 font-data text-[10px]">F1</kbd>
              <span class="text-white/85">{{ app.t('بحث', 'Search') }}</span>
            </span>
            <span class="inline-flex items-center gap-1">
              <kbd class="px-1.5 py-0.5 rounded bg-white/15 border border-white/25 font-data text-[10px]">F2</kbd>
              <span class="text-white/85">{{ app.t('الأصناف', 'Lookup') }}</span>
            </span>
            <span class="inline-flex items-center gap-1">
              <kbd class="px-1.5 py-0.5 rounded bg-white/15 border border-white/25 font-data text-[10px]">F4</kbd>
              <span class="text-white/85">{{ app.t('تعليق', 'Hold') }}</span>
            </span>
            <span class="inline-flex items-center gap-1">
              <kbd class="px-1.5 py-0.5 rounded bg-emerald-500/30 border border-emerald-300/60 font-data text-[10px] text-emerald-200">F6</kbd>
              <span class="text-emerald-200">{{ app.t('بيع + واتساب', 'WhatsApp') }}</span>
            </span>
            <span class="inline-flex items-center gap-1">
              <kbd class="px-1.5 py-0.5 rounded bg-sky-500/30 border border-sky-300/60 font-data text-[10px] text-sky-200">F7</kbd>
              <span class="text-sky-200">{{ app.t('بيع + بريد', 'Email') }}</span>
            </span>
            <span class="inline-flex items-center gap-1">
              <kbd class="px-1.5 py-0.5 rounded bg-white/15 border border-white/25 font-data text-[10px]">F8</kbd>
              <span class="text-white/85">{{ app.t('الخصم', 'Discount') }}</span>
            </span>
            <span class="inline-flex items-center gap-1">
              <kbd class="px-1.5 py-0.5 rounded bg-[#00B8FF]/30 border border-[#38E1FF]/60 font-data text-[10px] text-[#7CE8FF]">F9</kbd>
              <span class="text-[#7CE8FF]">{{ app.t('بيع + طباعة', 'Print') }}</span>
            </span>
            <span class="inline-flex items-center gap-1">
              <kbd class="px-1.5 py-0.5 rounded bg-white/20 border border-white/35 font-data text-[10px]">F10</kbd>
              <span class="text-white">{{ app.t('بدون طباعة', 'No Print') }}</span>
            </span>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="openPosReturnModal()"
              class="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#BA1A1A] hover:bg-[#93000A] text-white text-[11px] font-bold transition-colors cursor-pointer"
            >
              <lucide-icon name="Undo2" [size]="13" />
              <span>{{ app.t('مرتجع / استبدال', 'Return') }}</span>
            </button>
            <div class="hidden sm:flex items-center gap-1.5 text-white/80 font-data">
              <span class="w-2 h-2 rounded-full bg-[#34D399]"></span>
              <span>{{ app.t('نشطة', 'Active') }}</span>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <!-- Main Catalog Panel -->
          <div class="xl:col-span-7 2xl:col-span-8 space-y-4">
            <div [class]="cardCls + ' p-4 space-y-3 shadow-sm'">
              <form (ngSubmit)="handleBarcodeSubmit()" class="flex gap-2">
                <div class="relative flex-1">
                  <span class="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none text-[#0057D9]">
                    <lucide-icon name="QrCode" [size]="18" class="flex items-center" />
                  </span>
                  <input
                    #searchInput
                    type="text"
                    name="q"
                    [ngModel]="query()"
                    (ngModelChange)="query.set($event)"
                    [placeholder]="app.t('امسح الباركود أو ابحث باسم الدواء ثم اضغط إدخال (F1 / F2)...', 'Scan barcode or search medicine (F1 / F2)...')"
                    [class]="inputIconCls + ' py-3 pe-12 font-medium bg-[#F8FAFF] dark:bg-[#0F131D]'"
                  />
                  <div class="absolute inset-y-0 end-2 flex items-center">
                    <app-search-lookup-button
                      #posProductLookup
                      [items]="posProductItems()"
                      [title]="app.t('البحث الشامل عن الأصناف والباركود (F2)', 'Search Products & Barcodes (F2)')"
                      [subtitle]="app.t('ابحث باسم الصنف أو الباركود أو رقم التشغيلة أو امسح بالكود ثم اضغط Enter للإضافة الفورية للسلة', 'Search by name, barcode, or batch and press Enter to add to cart')"
                      [allowBarcodeScan]="true"
                      (picked)="onPosLookupPicked($event)"
                    />
                  </div>
                </div>
                @if (app.state().heldCarts.length > 0) {
                  <button type="button" (click)="heldModalOpen.set(true)" [class]="btnSecondaryCls + ' border-[#A14A05]/40 text-[#A14A05]'">
                    <lucide-icon name="PauseCircle" [size]="16" />
                    <span>{{ app.t('المعلقة', 'Held') }} ({{ app.state().heldCarts.length }})</span>
                  </button>
                }
              </form>

              @if (fefoAlert(); as alert) {
                <div class="rounded-xl border border-[#BA1A1A]/35 bg-[#BA1A1A]/8 dark:bg-[#BA1A1A]/15 p-3 flex items-start gap-2.5 text-xs">
                  <lucide-icon name="AlertTriangle" [size]="17" class="text-[#BA1A1A] dark:text-[#FFB4AB] shrink-0 mt-0.5" />
                  <div class="flex-1 min-w-0 space-y-1">
                    <div class="font-extrabold text-[#BA1A1A] dark:text-[#FFB4AB]">
                      {{ app.t('تم إيقاف البيع — توجد تشغيلة بصلاحية أقدم (FEFO)', 'Sale Blocked — Older Expiry Batch Exists (FEFO)') }}
                    </div>
                    <p class="text-[#7F1D1D] dark:text-[#FECACA] leading-relaxed">{{ alert.message }}</p>
                    <div class="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        (click)="addSpecificOlderBatch(alert.productId, alert.olderBatchId)"
                        class="px-2.5 py-1 rounded-lg bg-[#0F7A43] hover:bg-[#0B5F34] text-white font-bold text-[11px] cursor-pointer"
                      >
                        {{ app.t('بيع التشغيلة الأقدم الآن (' + alert.olderBatchNumber + ')', 'Sell Older Batch (' + alert.olderBatchNumber + ')') }}
                      </button>
                      <button
                        type="button"
                        (click)="app.navigate('store-settings')"
                        class="px-2.5 py-1 rounded-lg border border-[#BA1A1A]/30 text-[#BA1A1A] dark:text-[#FFB4AB] font-bold text-[11px] cursor-pointer"
                      >
                        {{ app.t('تعديل الخيار في الإعدادات', 'Toggle in Settings') }}
                      </button>
                    </div>
                  </div>
                  <button type="button" (click)="fefoAlert.set(null)" class="text-[#BA1A1A] hover:bg-[#BA1A1A]/15 rounded-lg p-1 cursor-pointer shrink-0">
                    <lucide-icon name="X" [size]="14" />
                  </button>
                </div>
              }

              <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  (click)="catFilter.set('all')"
                  class="px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  [class]="catFilter() === 'all' ? 'bg-[#0057D9] text-white shadow-sm' : 'bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:bg-[#DFE2F3] dark:hover:bg-[#272C3B]'"
                >
                  {{ app.t('جميع الأقسام', 'All') }}
                </button>
                @for (cat of activeCategories(); track cat.id) {
                  <button
                    type="button"
                    (click)="catFilter.set(cat.id)"
                    class="px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    [class]="catFilter() === cat.id ? 'bg-[#0057D9] text-white shadow-sm' : 'bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:bg-[#DFE2F3] dark:hover:bg-[#272C3B]'"
                  >
                    {{ app.lang() === 'ar' ? cat.nameAr : cat.nameEn }}
                  </button>
                }
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              @for (p of filteredProducts(); track p.id) {
                <button
                  type="button"
                  [disabled]="p.stock <= 0"
                  (click)="addProduct(p)"
                  class="group text-start bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] rounded-xl p-4 transition-all duration-150 flex flex-col justify-between gap-3"
                  [class]="p.stock <= 0 ? 'opacity-50 cursor-not-allowed' : 'hover:border-[#0057D9] hover:shadow-md hover:-translate-y-0.5 cursor-pointer'"
                >
                  <div class="space-y-1">
                    <div class="flex items-start justify-between gap-2">
                      <span class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED] leading-snug">
                        {{ app.lang() === 'ar' ? p.nameAr : p.nameEn }}
                      </span>
                      <span
                        class="px-2 py-0.5 rounded-md text-[11px] font-data font-bold shrink-0"
                        [class]="p.stock <= 0 ? 'bg-[#BA1A1A]/10 text-[#BA1A1A] dark:text-[#FFB4AB]' : p.stock <= p.minStock ? 'bg-[#A14A05]/10 text-[#A14A05] dark:text-[#FCD34D]' : 'bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7]'"
                      >
                        {{ p.stock }}
                      </span>
                    </div>
                    <div class="text-[11px] font-data text-[#737686] dark:text-[#8D90A0]">{{ p.barcode }} · {{ p.batchNumber }}</div>
                    <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
                      @if (availableBatchCount(p) > 1) {
                        <span class="px-1.5 py-0.5 rounded bg-[#0057D9]/10 text-[#0057D9] dark:text-[#84CFFF] text-[10px] font-bold">
                          {{ availableBatchCount(p) }} {{ app.t('تشغيلات', 'batches') }}
                        </span>
                      }
                      <span
                        class="px-1.5 py-0.5 rounded text-[10px] font-data font-semibold"
                        [class]="batchExpiryBadgeClass(p.expiryDate)"
                      >
                        {{ app.t('انتهاء:', 'Exp:') }} {{ p.expiryDate }}
                      </span>
                    </div>
                  </div>
                  <div class="flex items-center justify-between pt-2.5 border-t border-[#EDEDF8] dark:border-[#272C3B]">
                    <span class="text-base font-extrabold font-data text-[#0057D9] dark:text-[#84CFFF]">{{ fmtMoney(p.sellPrice) }}</span>
                    <span class="w-8 h-8 rounded-lg bg-[#0057D9]/10 text-[#0057D9] group-hover:bg-[#0057D9] group-hover:text-white dark:bg-[#0057D9]/25 dark:text-[#84CFFF] flex items-center justify-center transition-colors">
                      <lucide-icon name="Plus" [size]="16" />
                    </span>
                  </div>
                </button>
              }
            </div>
          </div>

          <!-- Full-Height Sticky Two-Step Checkout Panel -->
          <div class="xl:col-span-5 2xl:col-span-4 xl:sticky xl:top-20">
            <div [class]="cardCls + ' overflow-hidden flex flex-col xl:h-[calc(100vh-8.75rem)] xl:min-h-[620px] min-h-[560px] shadow-md border-[#0057D9]/20'">
              @if (checkoutStep() === 'cart') {
                <!-- STEP 1: CURRENT SALE CART -->
                <div class="px-4 py-3.5 bg-gradient-to-l from-[#061A4D] to-[#0057D9] text-white flex items-center justify-between shrink-0">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <div class="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                      <lucide-icon name="ShoppingCart" [size]="16" />
                    </div>
                    <div class="min-w-0">
                      <h2 class="text-sm font-extrabold leading-tight truncate">{{ app.t('فاتورة البيع الحالية', 'Current Sale Cart') }}</h2>
                      <div class="text-[11px] text-white/80 font-data leading-tight">
                        {{ cart().length }} {{ app.t('صنف', 'lines') }} · {{ cartQtyCount() }} {{ app.t('قطعة', 'pcs') }}
                      </div>
                    </div>
                  </div>
                  @if (cart().length > 0) {
                    <button
                      type="button"
                      (click)="clearCart()"
                      class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-[#BA1A1A] text-xs font-bold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <lucide-icon name="Trash2" [size]="13" />
                      <span>{{ app.t('إفراغ', 'Clear') }}</span>
                    </button>
                  }
                </div>

                <!-- Customer Picker -->
                <div class="px-4 py-3 border-b border-[#EDEDF8] dark:border-[#272C3B] bg-[#F8FAFF] dark:bg-[#0F131D]/70 shrink-0">
                  <label class="flex items-center justify-between text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8] mb-1.5">
                    <span>{{ app.t('العميل', 'Customer') }}</span>
                  </label>
                  <app-entity-picker
                    [items]="customerPickerItems()"
                    [value]="customerId()"
                    (valueChange)="customerId.set($event)"
                    [placeholder]="app.t('اختر أو ابحث عن العميل...', 'Select or search customer...')"
                    [popupTitle]="app.t('اختيار العميل', 'Select Customer')"
                  />
                </div>

                <!-- Generous Full-Height Cart Items Area -->
                <div class="flex-1 min-h-[200px] overflow-y-auto divide-y divide-[#EDEDF8] dark:divide-[#272C3B]">
                  @if (cart().length === 0) {
                    <div class="h-full min-h-[220px] px-6 py-10 flex flex-col items-center justify-center text-center gap-3 text-[#737686] dark:text-[#8D90A0]">
                      <div class="w-16 h-16 rounded-2xl bg-[#F2F3FE] dark:bg-[#1D2230] flex items-center justify-center text-[#0057D9]/60 dark:text-[#84CFFF]/60">
                        <lucide-icon name="ShoppingBag" [size]="28" />
                      </div>
                      <div class="space-y-1">
                        <div class="text-sm font-bold text-[#424654] dark:text-[#C3C6D7]">
                          {{ app.t('سلة الفاتورة فارغة', 'Cart is empty') }}
                        </div>
                        <div class="text-xs leading-relaxed max-w-[240px]">
                          {{ app.t('اضغط على أي صنف من القائمة أو امسح الباركود لإضافته فوراً', 'Tap any product card or scan a barcode to start') }}
                        </div>
                      </div>
                    </div>
                  } @else {
                    @for (item of cart(); track cartLineKey(item)) {
                      <div class="p-3.5 space-y-2 hover:bg-[#F8FAFF] dark:hover:bg-[#1D2230]/40 transition-colors">
                        <div class="flex items-start justify-between gap-2">
                          <div class="min-w-0">
                            <div class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">{{ item.nameAr }}</div>
                            <div class="flex flex-wrap items-center gap-1.5 mt-0.5">
                              <span class="text-[11px] font-data text-[#737686]">{{ fmtMoney(item.unitPrice) }} × {{ item.qty }}</span>
                              @if (item.batchNumber) {
                                <button
                                  type="button"
                                  (click)="openBatchPickerForCartLine(item)"
                                  class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-data font-bold cursor-pointer transition-colors"
                                  [class]="isExpired(item.expiryDate) ? 'border-[#BA1A1A]/40 bg-[#BA1A1A]/10 text-[#BA1A1A]' : 'border-[#0057D9]/30 bg-[#0057D9]/8 text-[#0057D9] dark:text-[#84CFFF] hover:bg-[#0057D9]/15'"
                                  [title]="app.t('اضغط لاختيار أو فحص تشغيلات الصنف', 'Click to inspect/switch batch')"
                                >
                                  <lucide-icon name="CalendarClock" [size]="11" />
                                  <span>{{ item.batchNumber }} · {{ item.expiryDate }}</span>
                                </button>
                              }
                            </div>
                          </div>
                          <button type="button" (click)="removeLine(cartLineKey(item))" [class]="iconBtnDangerCls + ' w-7 h-7'" [title]="app.t('حذف', 'Remove')">
                            <lucide-icon name="Trash2" [size]="13" />
                          </button>
                        </div>

                        <div class="flex items-center justify-between gap-2">
                          <div class="inline-flex items-center rounded-lg border border-[#CBD5E1] dark:border-[#323747] bg-white dark:bg-[#0F131D] overflow-hidden">
                            <button type="button" (click)="updateQty(cartLineKey(item), -1)" class="w-8 h-7 flex items-center justify-center hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] cursor-pointer">
                              <lucide-icon name="Minus" [size]="14" />
                            </button>
                            <input
                              type="number"
                              min="1"
                              [ngModel]="item.qty"
                              (ngModelChange)="setExactQty(cartLineKey(item), $event)"
                              class="w-11 h-7 text-center text-xs font-bold font-data bg-transparent border-x border-[#E2E8F0] dark:border-[#272C3B] focus:outline-none"
                            />
                            <button type="button" (click)="updateQty(cartLineKey(item), 1)" class="w-8 h-7 flex items-center justify-center hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] cursor-pointer">
                              <lucide-icon name="Plus" [size]="14" />
                            </button>
                          </div>
                          <span class="text-sm font-extrabold font-data text-[#191B23] dark:text-[#E1E2ED] whitespace-nowrap">{{ fmtMoney(item.unitPrice * item.qty - item.discount) }}</span>
                        </div>

                        <!-- Free-text note + clickable dosage suggestions -->
                        <div class="space-y-1.5">
                          <div class="relative flex items-center gap-1.5">
                            <input
                              type="text"
                              [ngModel]="item.dosageNote || ''"
                              (ngModelChange)="updateDosage(cartLineKey(item), $event)"
                              [placeholder]="app.t('اكتب ملاحظة أو جرعة للصنف...', 'Write a note or dosage...')"
                              class="flex-1 px-2.5 py-1.5 text-[11px] rounded-lg border border-[#DFE2F3] dark:border-[#272C3B] bg-white dark:bg-[#0F131D] text-[#191B23] dark:text-[#E1E2ED] focus:outline-none focus:ring-2 focus:ring-[#0057D9]/25 focus:border-[#0057D9]"
                            />
                            <button
                              type="button"
                              (click)="toggleDosagePicker(cartLineKey(item))"
                              class="px-2 py-1.5 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B] bg-[#F4F6FC] dark:bg-[#1D2230] hover:border-[#0057D9] text-[#0057D9] dark:text-[#84CFFF] text-[10px] font-bold whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
                              [title]="app.t('اختيار من الاقتراحات', 'Quick suggestions')"
                            >
                              <lucide-icon name="Sparkles" [size]="12" />
                              <span>{{ app.t('اقتراح', 'Quick') }}</span>
                            </button>
                          </div>
                          @if (openDosageFor() === cartLineKey(item)) {
                            <div class="flex flex-wrap gap-1 p-2 rounded-lg bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B]">
                              @for (d of activeDosages(); track d.id) {
                                <button
                                  type="button"
                                  (click)="applyDosageSuggestion(cartLineKey(item), app.lang() === 'ar' ? d.textAr : d.textEn)"
                                  class="px-2 py-1 rounded-md text-[10px] font-semibold bg-white dark:bg-[#1D2230] border border-[#DFE2F3] dark:border-[#323747] hover:border-[#0057D9] hover:text-[#0057D9] transition-colors cursor-pointer"
                                >
                                  [{{ d.shortcut }}] {{ app.lang() === 'ar' ? d.textAr : d.textEn }}
                                </button>
                              }
                              @if (item.dosageNote) {
                                <button
                                  type="button"
                                  (click)="applyDosageSuggestion(cartLineKey(item), '')"
                                  class="px-2 py-1 rounded-md text-[10px] font-semibold bg-[#BA1A1A]/10 text-[#BA1A1A] hover:bg-[#BA1A1A]/20 cursor-pointer"
                                >
                                  {{ app.t('مسح الملاحظة', 'Clear') }}
                                </button>
                              }
                            </div>
                          }
                        </div>
                      </div>
                    }
                  }
                </div>

                <!-- Minimal Clean Bottom Summary + Proceed to Payment CTA -->
                <div class="shrink-0 p-4 border-t border-[#DFE2F3] dark:border-[#272C3B] bg-[#F8FAFF] dark:bg-[#0F131D] space-y-3">
                  <div class="rounded-xl bg-[#061A4D] border border-[#0B2D6E] text-white p-3.5 space-y-1.5 shadow-sm">
                    <div class="flex items-center justify-between gap-3 text-xs">
                      <span class="text-white/75 font-medium">{{ app.t('المجموع الفرعي', 'Subtotal') }}</span>
                      <span class="font-data tabular-nums font-bold text-white whitespace-nowrap">{{ fmtMoney(totals().subtotal) }}</span>
                    </div>
                    @if (totals().discount > 0) {
                      <div class="flex items-center justify-between gap-3 text-xs">
                        <span class="text-[#FCA5A5] font-medium">{{ app.t('الخصم', 'Discount') }}</span>
                        <span class="font-data tabular-nums font-bold text-[#FCA5A5] whitespace-nowrap">- {{ fmtMoney(totals().discount) }}</span>
                      </div>
                    }
                    <div class="flex items-center justify-between gap-3 text-xs">
                      <span class="text-white/75 font-medium">{{ app.t('ضريبة القيمة المضافة', 'VAT / Tax') }}</span>
                      <span class="font-data tabular-nums font-bold text-white whitespace-nowrap">{{ fmtMoney(totals().taxAmount) }}</span>
                    </div>
                    <div class="pt-2.5 mt-1 border-t border-white/15 flex items-baseline justify-between gap-3">
                      <span class="text-xs font-extrabold text-[#BAE6FD] whitespace-nowrap">{{ app.t('الإجمالي المطلوب', 'Total Due') }}</span>
                      <span class="font-data tabular-nums text-2xl font-extrabold text-[#7CE8FF] whitespace-nowrap leading-none">{{ fmtMoney(totals().grandTotal) }}</span>
                    </div>
                  </div>

                  <div class="grid grid-cols-12 gap-2">
                    <button
                      type="button"
                      [disabled]="cart().length === 0"
                      (click)="goToPaymentStep()"
                      class="col-span-8 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#0057D9] hover:bg-[#0041A7] disabled:opacity-45 disabled:cursor-not-allowed text-white font-extrabold text-sm shadow-md shadow-[#0057D9]/25 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>{{ app.t('متابعة الدفع', 'Proceed to Pay') }}</span>
                      <lucide-icon [name]="app.lang() === 'ar' ? 'ArrowLeft' : 'ArrowRight'" [size]="17" />
                    </button>
                    <button
                      type="button"
                      [disabled]="cart().length === 0"
                      (click)="handleHoldCart()"
                      class="col-span-4 inline-flex items-center justify-center gap-1.5 px-3 py-3 rounded-xl border border-[#D97706]/35 bg-[#FEF3C7]/85 dark:bg-[#A14A05]/20 hover:bg-[#FEF3C7] disabled:opacity-45 disabled:cursor-not-allowed text-[#92400E] dark:text-[#FCD34D] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                      [title]="app.t('تعليق الفاتورة (F4)', 'Hold Cart (F4)')"
                    >
                      <lucide-icon name="PauseCircle" [size]="15" />
                      <span>{{ app.t('تعليق (F4)', 'Hold') }}</span>
                    </button>
                  </div>
                </div>
              } @else {
                <!-- STEP 2: COMPACT NO-SCROLL PAYMENT & SETTLEMENT VIEW -->
                <div class="px-3.5 py-2.5 bg-gradient-to-l from-[#041438] to-[#0057D9] text-white flex items-center justify-between shrink-0">
                  <div class="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      (click)="checkoutStep.set('cart')"
                      class="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                      [title]="app.t('العودة للفاتورة', 'Back to Cart')"
                    >
                      <lucide-icon [name]="app.lang() === 'ar' ? 'ArrowRight' : 'ArrowLeft'" [size]="15" />
                    </button>
                    <div class="min-w-0">
                      <h2 class="text-[13px] font-extrabold leading-tight truncate">{{ app.t('اختيار طريقة الدفع والسداد', 'Payment & Settlement') }}</h2>
                      <div class="text-[10px] text-white/80 font-data leading-tight truncate">
                        {{ selectedCustomerName() }} · {{ cartQtyCount() }} {{ app.t('قطعة', 'pcs') }}
                      </div>
                    </div>
                  </div>
                  <span class="px-2 py-0.5 rounded-md bg-white/15 text-[10px] font-data font-bold shrink-0">2 / 2</span>
                </div>

                <!-- Compact Payment Controls (fits without scroll) -->
                <div class="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2 bg-[#F8FAFF] dark:bg-[#0F131D]/60">
                  <!-- Compact Amount Due Banner -->
                  <div class="rounded-xl bg-[#061A4D] text-white px-3 py-2.5 space-y-1 shadow-sm">
                    <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[10px] text-white/75">
                      <span>{{ app.t('فرعي:', 'Sub:') }} <strong class="font-data tabular-nums text-white">{{ fmtMoney(totals().subtotal) }}</strong></span>
                      @if (totals().discount > 0) {
                        <span class="text-[#FCA5A5]">{{ app.t('خصم:', 'Disc:') }} <strong class="font-data tabular-nums">-{{ fmtMoney(totals().discount) }}</strong></span>
                      }
                      <span>{{ app.t('ضريبة:', 'Tax:') }} <strong class="font-data tabular-nums text-white">{{ fmtMoney(totals().taxAmount) }}</strong></span>
                    </div>
                    <div class="pt-1.5 border-t border-white/15 flex items-baseline justify-between gap-2">
                      <span class="text-[11px] font-extrabold text-[#BAE6FD]">{{ app.t('الصافي المطلوب سداده', 'Amount Due') }}</span>
                      <span class="font-data tabular-nums text-xl font-extrabold text-[#7CE8FF] whitespace-nowrap leading-none">{{ fmtMoney(totals().grandTotal) }}</span>
                    </div>
                  </div>

                  <!-- Payment Methods Header + Inline Manage Button -->
                  <div class="space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-[11px] font-bold text-[#424654] dark:text-[#C3C6D7]">
                        {{ app.t('اختر طريقة الدفع', 'Select Payment Method') }}
                      </span>
                      <button
                        type="button"
                        (click)="openPmManager()"
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#0057D9]/30 bg-[#0057D9]/8 hover:bg-[#0057D9]/15 text-[#0057D9] dark:text-[#84CFFF] text-[10px] font-bold cursor-pointer transition-colors"
                        [title]="app.t('تعديل أو إضافة أو حذف طرق الدفع', 'Manage payment methods')"
                      >
                        <lucide-icon name="Settings" [size]="11" />
                        <span>{{ app.t('إدارة الطرق', 'Manage') }}</span>
                      </button>
                    </div>
                    <div class="grid grid-cols-2 gap-1.5">
                      @for (pm of activePaymentMethods(); track pm.id) {
                        <button
                          type="button"
                          (click)="paymentMethodId.set(pm.id)"
                          [class]="
                            paymentMethodId() === pm.id
                              ? 'relative text-start px-2.5 py-2 rounded-lg border-2 border-[#0057D9] bg-[#0057D9]/8 dark:bg-[#0057D9]/20 transition-all cursor-pointer flex items-center gap-2'
                              : 'relative text-start px-2.5 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#323747] bg-white dark:bg-[#161B26] hover:border-[#0057D9]/55 transition-all cursor-pointer flex items-center gap-2'
                          "
                        >
                          <div
                            [class]="
                              paymentMethodId() === pm.id
                                ? 'w-7 h-7 rounded-lg bg-[#0057D9] text-white flex items-center justify-center shrink-0'
                                : 'w-7 h-7 rounded-lg bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] flex items-center justify-center shrink-0'
                            "
                          >
                            <lucide-icon [name]="pmIcon(pm.type)" [size]="13" />
                          </div>
                          <div class="min-w-0 flex-1">
                            <div [class]="paymentMethodId() === pm.id ? 'text-[11px] font-extrabold text-[#0057D9] dark:text-[#84CFFF] leading-tight line-clamp-2' : 'text-[11px] font-bold text-[#191B23] dark:text-[#E1E2ED] leading-tight line-clamp-2'">
                              {{ app.lang() === 'ar' ? pm.nameAr : pm.nameEn }}
                            </div>
                          </div>
                        </button>
                      }
                    </div>
                  </div>

                  <!-- Discount (F8) + Cash Calculator compactly side-by-side when cash selected -->
                  <div [class]="isCashSelected() ? 'grid grid-cols-12 gap-1.5 items-stretch' : 'block'">
                    <div [class]="(isCashSelected() ? 'col-span-5' : '') + ' rounded-xl border border-[#DFE2F3] dark:border-[#272C3B] bg-white dark:bg-[#161B26] p-2.5 flex flex-col justify-between gap-1.5'">
                      <div class="flex items-center justify-between gap-1">
                        <label class="text-[11px] font-bold text-[#424654] dark:text-[#C3C6D7] whitespace-nowrap">
                          {{ app.t('الخصم (F8)', 'Discount') }}
                        </label>
                        <div class="inline-flex rounded-md border border-[#CBD5E1] dark:border-[#323747] overflow-hidden bg-[#F8FAFF] dark:bg-[#0F131D] shrink-0">
                          <button
                            type="button"
                            (click)="discountMode.set('amount')"
                            [class]="discountMode() === 'amount' ? 'px-1.5 py-0.5 text-[9px] font-extrabold bg-[#0057D9] text-white cursor-pointer' : 'px-1.5 py-0.5 text-[9px] font-bold text-[#64748B] cursor-pointer'"
                          >{{ app.countryProfile().currencyAr }}</button>
                          <button
                            type="button"
                            (click)="discountMode.set('percent')"
                            [class]="discountMode() === 'percent' ? 'px-1.5 py-0.5 text-[9px] font-extrabold bg-[#0057D9] text-white cursor-pointer' : 'px-1.5 py-0.5 text-[9px] font-bold text-[#64748B] cursor-pointer'"
                          >%</button>
                        </div>
                      </div>
                      <input
                        #discountInput
                        type="number"
                        min="0"
                        step="1"
                        [ngModel]="invoiceDiscount()"
                        (ngModelChange)="invoiceDiscount.set($event)"
                        [class]="inputCls + ' font-data tabular-nums py-1.5 px-2 text-sm font-bold'"
                      />
                    </div>

                    @if (isCashSelected()) {
                      <div class="col-span-7 rounded-xl border border-[#DFE2F3] dark:border-[#272C3B] bg-white dark:bg-[#161B26] p-2.5 space-y-1.5">
                        <div class="flex items-center justify-between gap-1">
                          <label class="text-[11px] font-bold text-[#424654] dark:text-[#C3C6D7] truncate">{{ app.t('المدفوع نقداً', 'Cash Paid') }}</label>
                          @if (changeDue() > 0) {
                            <span class="text-[10px] font-extrabold font-data tabular-nums text-[#0F7A43] dark:text-[#6EE7B7] whitespace-nowrap">
                              {{ app.t('الباقي:', 'Chg:') }} {{ fmtMoney(changeDue()) }}
                            </span>
                          }
                        </div>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          [ngModel]="cashPaid()"
                          (ngModelChange)="cashPaid.set($event)"
                          [placeholder]="totals().grandTotal.toFixed(2)"
                          [class]="inputCls + ' font-data tabular-nums py-1.5 px-2 text-sm font-extrabold'"
                        />
                        <div class="grid grid-cols-4 gap-1">
                          <button
                            type="button"
                            (click)="cashPaid.set(totals().grandTotal.toFixed(2))"
                            class="py-1 rounded-md border border-[#CBD5E1] dark:border-[#323747] bg-[#F8FAFF] dark:bg-[#0F131D] hover:border-[#0057D9] text-[9px] font-bold cursor-pointer whitespace-nowrap"
                          >{{ app.t('بالضبط', 'Exact') }}</button>
                          <button
                            type="button"
                            (click)="addCashPreset(50)"
                            class="py-1 rounded-md border border-[#CBD5E1] dark:border-[#323747] bg-[#F8FAFF] dark:bg-[#0F131D] hover:border-[#0057D9] text-[9px] font-data font-bold cursor-pointer"
                          >+50</button>
                          <button
                            type="button"
                            (click)="addCashPreset(100)"
                            class="py-1 rounded-md border border-[#CBD5E1] dark:border-[#323747] bg-[#F8FAFF] dark:bg-[#0F131D] hover:border-[#0057D9] text-[9px] font-data font-bold cursor-pointer"
                          >+100</button>
                          <button
                            type="button"
                            (click)="addCashPreset(200)"
                            class="py-1 rounded-md border border-[#CBD5E1] dark:border-[#323747] bg-[#F8FAFF] dark:bg-[#0F131D] hover:border-[#0057D9] text-[9px] font-data font-bold cursor-pointer"
                          >+200</button>
                        </div>
                      </div>
                    }
                  </div>

                  <!-- Optional Digital Invoice Delivery (Always Visible — No Scroll) -->
                  <div class="rounded-xl border border-[#DFE2F3] dark:border-[#272C3B] bg-white dark:bg-[#161B26] p-2.5 space-y-1.5">
                    <div class="text-[11px] font-bold text-[#424654] dark:text-[#C3C6D7]">
                      {{ app.t('إرسال الفاتورة الرقمية (اختياري)', 'Digital Receipt Delivery (Optional)') }}
                    </div>
                    <div class="grid grid-cols-2 gap-1.5">
                      <div class="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-[#C3C6D7] dark:border-[#323747] bg-white dark:bg-[#0F131D] focus-within:border-[#0F7A43] focus-within:ring-2 focus-within:ring-[#0F7A43]/20">
                        <lucide-icon name="MessageCircle" [size]="13" class="text-[#0F7A43] shrink-0" />
                        <input
                          type="tel"
                          [ngModel]="sendPhone()"
                          (ngModelChange)="sendPhone.set($event)"
                          [placeholder]="app.t('رقم واتساب', 'WhatsApp')"
                          class="flex-1 min-w-0 bg-transparent text-[11px] font-data text-[#191B23] dark:text-[#E1E2ED] placeholder:text-[#737686] focus:outline-none"
                        />
                      </div>
                      <div class="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-[#C3C6D7] dark:border-[#323747] bg-white dark:bg-[#0F131D] focus-within:border-[#0057D9] focus-within:ring-2 focus-within:ring-[#0057D9]/20">
                        <lucide-icon name="Mail" [size]="13" class="text-[#0057D9] shrink-0" />
                        <input
                          type="email"
                          [ngModel]="sendEmail()"
                          (ngModelChange)="sendEmail.set($event)"
                          [placeholder]="app.t('البريد الإلكتروني', 'Email')"
                          class="flex-1 min-w-0 bg-transparent text-[11px] font-data text-[#191B23] dark:text-[#E1E2ED] placeholder:text-[#737686] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Pinned Settlement Action Bar -->
                <div class="shrink-0 p-2.5 border-t border-[#DFE2F3] dark:border-[#272C3B] bg-white dark:bg-[#161B26] space-y-1.5">
                  <button
                    type="button"
                    [disabled]="cart().length === 0"
                    (click)="handleCheckout('print')"
                    class="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#0057D9] hover:bg-[#0041A7] disabled:opacity-45 disabled:cursor-not-allowed text-white font-extrabold text-[13px] shadow-md shadow-[#0057D9]/25 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <lucide-icon name="Printer" [size]="16" />
                    <span>{{ app.t('تأكيد الدفع والطباعة (F9)', 'Confirm Pay & Print (F9)') }}</span>
                  </button>
                  <div class="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      [disabled]="cart().length === 0"
                      (click)="handleCheckout('none')"
                      class="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-xl border border-[#CBD5E1] dark:border-[#323747] bg-[#F8FAFF] dark:bg-[#0F131D] hover:border-[#0057D9] disabled:opacity-45 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                    >
                      <lucide-icon name="CheckCircle2" [size]="13" />
                      <span>{{ app.t('بدون طباعة', 'No Print') }}</span>
                    </button>
                    <button
                      type="button"
                      [disabled]="cart().length === 0"
                      (click)="handleCheckout('whatsapp')"
                      class="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-xl bg-[#0F7A43] hover:bg-[#0B5F34] disabled:opacity-45 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                    >
                      <lucide-icon name="MessageCircle" [size]="13" />
                      <span>{{ app.t('واتساب', 'WhatsApp') }}</span>
                    </button>
                    <button
                      type="button"
                      [disabled]="cart().length === 0"
                      (click)="handleCheckout('email')"
                      class="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-45 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                    >
                      <lucide-icon name="Mail" [size]="13" />
                      <span>{{ app.t('بريد', 'Email') }}</span>
                    </button>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Printable Thermal Receipt Modal -->
    <app-modal
      [open]="!!receiptInvoice()"
      (closed)="receiptInvoice.set(null)"
      [title]="app.t('إيصال الفاتورة الضريبية', 'Sales Invoice Receipt')"
      [subtitle]="receiptInvoice()?.number || ''"
      size="sm"
    >
      @if (receiptInvoice(); as inv) {
        <div class="text-xs space-y-3 font-medium">
          <div class="text-center pb-3 border-b border-dashed border-[#C3C6D7] dark:border-[#323747]">
            <div class="w-12 h-12 mx-auto mb-2 rounded-xl bg-white p-1.5 border border-[#DFE2F3] flex items-center justify-center overflow-hidden">
              <app-brand-logo size="sm" [forceLight]="true" class="w-full h-full flex items-center justify-center" imgClass="w-full h-full object-contain" />
            </div>
            <div class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
              {{ app.lang() === 'ar' ? app.state().storeSettings.storeNameAr : app.state().storeSettings.storeNameEn }}
            </div>
            <div class="text-[11px] font-semibold text-[#0057D9] dark:text-[#84CFFF] mt-0.5">
              {{ app.t(app.countryProfile().eInvoiceLabelAr, app.countryProfile().eInvoiceLabelEn) }}
            </div>
            <div class="text-[#737686]">{{ app.state().storeSettings.address }}</div>
            <div class="font-data text-[#737686]">
              {{ app.t('هاتف:', 'Tel:') }} {{ app.state().storeSettings.phone }} · {{ app.t('ضريبي:', 'Tax:') }} {{ app.state().storeSettings.taxNumber }}
            </div>
          </div>
          <div class="grid grid-cols-2 gap-1 text-[11px] pb-2 border-b border-dashed border-[#C3C6D7] dark:border-[#323747]">
            <span>{{ app.t('رقم الفاتورة:', 'Invoice:') }} <strong class="font-data">{{ inv.number }}</strong></span>
            <span class="text-end font-data">{{ inv.date }} {{ inv.time }}</span>
            <span>{{ app.t('العميل:', 'Customer:') }} {{ inv.customerName }}</span>
            <span class="text-end">{{ app.t('الكاشير:', 'Cashier:') }} {{ inv.cashierName }}</span>
          </div>
          <div class="divide-y divide-[#EDEDF8] dark:divide-[#272C3B]">
            @for (it of inv.items; track it.productId) {
              <div class="py-2 space-y-0.5">
                <div class="flex justify-between font-bold text-[#191B23] dark:text-[#E1E2ED]">
                  <span>{{ it.nameAr }}</span>
                  <span class="font-data">{{ fmtMoney(it.qty * it.unitPrice) }}</span>
                </div>
                <div class="font-data text-[11px] text-[#737686]">{{ it.qty }} × {{ fmtMoney(it.unitPrice) }}</div>
                @if (it.dosageNote) {
                  <div class="text-[11px] text-[#0057D9] dark:text-[#84CFFF]">{{ app.t('الجرعة:', 'Dosage:') }} {{ it.dosageNote }}</div>
                }
              </div>
            }
          </div>
          <div class="pt-2 border-t border-dashed border-[#C3C6D7] dark:border-[#323747] space-y-1">
            <div class="flex justify-between"><span>{{ app.t('المجموع الفرعي', 'Subtotal') }}</span><span class="font-data">{{ fmtMoney(inv.subtotal) }}</span></div>
            @if (inv.discount > 0) {
              <div class="flex justify-between text-[#BA1A1A]"><span>{{ app.t('الخصم', 'Discount') }}</span><span class="font-data">-{{ fmtMoney(inv.discount) }}</span></div>
            }
            @if (inv.taxAmount > 0) {
              <div class="flex justify-between"><span>{{ app.t('الضريبة', 'Tax') }}</span><span class="font-data">{{ fmtMoney(inv.taxAmount) }}</span></div>
            }
            <div class="flex justify-between text-sm font-bold pt-1 text-[#191B23] dark:text-[#E1E2ED]">
              <span>{{ app.t('الإجمالي المدفوع', 'Total') }} ({{ inv.paymentMethodName }})</span>
              <span class="font-data">{{ fmtMoney(inv.total) }}</span>
            </div>
          </div>
          <p class="text-center text-[11px] text-[#737686] pt-2">
            {{ app.lang() === 'ar' ? app.state().storeSettings.receiptFooterAr : app.state().storeSettings.receiptFooterEn }}
          </p>
        </div>
      }
      <div footer class="flex items-center gap-2 flex-wrap">
        <button type="button" (click)="receiptInvoice.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
        <button type="button" (click)="printA4()" [class]="btnSecondaryCls">
          <lucide-icon name="FileText" [size]="15" />
          <span>{{ app.t('طباعة A4', 'Print A4') }}</span>
        </button>
        <button type="button" (click)="print()" [class]="btnPrimaryCls">
          <lucide-icon name="Printer" [size]="16" />
          <span>{{ app.t('طباعة إيصال كاشير', 'Thermal Receipt') }}</span>
        </button>
      </div>
    </app-modal>

    <!-- Held Carts Modal -->
    <app-modal [open]="heldModalOpen()" (closed)="heldModalOpen.set(false)" [title]="app.t('الفواتير المعلقة', 'Held Carts')" size="sm">
      <div class="space-y-2.5">
        @for (h of app.state().heldCarts; track h.id) {
          <div class="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
            <div>
              <div class="text-sm font-bold">{{ h.label }}</div>
              <div class="text-xs text-[#737686] font-data">{{ h.createdAt }} · {{ h.items.length }} {{ app.t('أصناف', 'items') }}</div>
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" (click)="resumeCart(h.id)" [class]="btnPrimaryCls + ' px-3 py-1.5 text-xs'">
                <lucide-icon name="PlayCircle" [size]="14" />
                <span>{{ app.t('استعادة', 'Resume') }}</span>
              </button>
              <button type="button" (click)="app.removeHeldCart(h.id)" class="p-1.5 text-[#BA1A1A] hover:bg-[#BA1A1A]/10 rounded-lg cursor-pointer" aria-label="Delete">
                <lucide-icon name="X" [size]="16" />
              </button>
            </div>
          </div>
        }
      </div>
    </app-modal>

    <!-- POS Invoice-Verified Return / Exchange Modal (with optional PIN) -->
    <app-modal
      [open]="posReturnOpen()"
      (closed)="posReturnOpen.set(false)"
      [title]="app.t('مرتجع / استبدال مبيعات', 'POS Return / Exchange')"
      [subtitle]="app.t('اختر الفاتورة الأصلية لتظهر أصنافها فقط ويتم التحقق من الكميات المرتجعة', 'Pick original invoice to return only its verified items')"
      icon="Undo2"
      size="lg"
    >
      <div class="space-y-4">
        <div>
          <label class="block text-xs font-bold text-[#424654] dark:text-[#C3C6D7] mb-1">
            {{ app.t('اختر فاتورة البيع الأصلية', 'Select Original Sale Invoice') }}
          </label>
          <app-entity-picker
            [items]="saleInvoicePickerItems()"
            [value]="posReturnInvId()"
            (valueChange)="onSelectPosReturnInvoice($event)"
            [placeholder]="app.t('ابحث برقم الفاتورة أو اسم العميل...', 'Search invoice # or customer...')"
            [popupTitle]="app.t('اختيار فاتورة البيع للمرتجع', 'Select Sale Invoice')"
          />
        </div>

        @if (selectedPosReturnInvoice(); as rInv) {
          <div class="rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span><strong>{{ app.t('الفاتورة:', 'Invoice:') }}</strong> <span class="font-data font-bold text-[#0057D9]">{{ rInv.number }}</span></span>
            <span><strong>{{ app.t('العميل:', 'Customer:') }}</strong> {{ rInv.customerName }}</span>
            <span><strong>{{ app.t('التاريخ:', 'Date:') }}</strong> <span class="font-data">{{ rInv.date }}</span></span>
            <span><strong>{{ app.t('الإجمالي:', 'Total:') }}</strong> <span class="font-data font-bold">{{ fmtMoney(rInv.total) }}</span></span>
          </div>

          <div class="overflow-x-auto border border-[#DFE2F3] dark:border-[#272C3B] rounded-xl">
            <table class="w-full text-xs">
              <thead class="bg-[#F6F8FE] dark:bg-[#1B2233]">
                <tr>
                  <th class="px-3 py-2 text-start font-bold">{{ app.t('الصنف', 'Product') }}</th>
                  <th class="px-3 py-2 text-center font-bold">{{ app.t('المباع', 'Sold') }}</th>
                  <th class="px-3 py-2 text-center font-bold">{{ app.t('مرتجع سابق', 'Returned') }}</th>
                  <th class="px-3 py-2 text-center font-bold">{{ app.t('المتاح للمرتجع', 'Max Return') }}</th>
                  <th class="px-3 py-2 text-center font-bold">{{ app.t('كمية الإرجاع', 'Return Qty') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#EDEDF8] dark:divide-[#272C3B]">
                @for (row of posReturnRows(); track row.productId) {
                  <tr>
                    <td class="px-3 py-2.5 font-semibold">
                      {{ row.nameAr }}
                      <div class="text-[10px] font-data text-[#737686]">{{ fmtMoney(row.unitPrice) }}</div>
                    </td>
                    <td class="px-3 py-2.5 text-center font-data font-bold">{{ row.soldQty }}</td>
                    <td class="px-3 py-2.5 text-center font-data text-[#BA1A1A]">{{ row.alreadyReturned }}</td>
                    <td class="px-3 py-2.5 text-center font-data font-bold text-[#0F7A43]">{{ row.maxReturnable }}</td>
                    <td class="px-3 py-2.5 text-center">
                      <input
                        type="number"
                        min="0"
                        [max]="row.maxReturnable"
                        [disabled]="row.maxReturnable <= 0"
                        [ngModel]="posReturnQtys()[row.productId] || 0"
                        (ngModelChange)="setPosReturnQty(row.productId, row.maxReturnable, $event)"
                        [class]="inputCls + ' w-20 mx-auto text-center font-data py-1 text-xs font-bold'"
                      />
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div>
              <label class="block text-xs font-bold text-[#424654] dark:text-[#C3C6D7] mb-1">{{ app.t('سبب المرتجع', 'Return Reason') }}</label>
              <input
                type="text"
                [ngModel]="posReturnReason()"
                (ngModelChange)="posReturnReason.set($event)"
                [placeholder]="app.t('مثال: استبدال أو طلب العميل', 'e.g. Exchange / Customer request')"
                [class]="inputCls + ' text-xs'"
              />
            </div>
            @if (app.state().storeSettings.requireReturnPin) {
              <div>
                <label class="block text-xs font-bold text-[#BA1A1A] mb-1">
                  {{ app.t('الرقم السري للمشرف (مطلوب) *', 'Supervisor Return PIN *') }}
                </label>
                <input
                  type="password"
                  [ngModel]="posReturnPin()"
                  (ngModelChange)="posReturnPin.set($event); posReturnPinErr.set('')"
                  placeholder="****"
                  dir="ltr"
                  [class]="inputCls + ' font-data tracking-widest text-xs'"
                />
                @if (posReturnPinErr()) {
                  <p class="text-[11px] font-semibold text-[#BA1A1A] mt-1">{{ posReturnPinErr() }}</p>
                }
              </div>
            }
          </div>

          <div class="flex items-center justify-between p-3 rounded-xl bg-[#BA1A1A]/8 border border-[#BA1A1A]/20 text-xs font-bold">
            <span class="text-[#BA1A1A]">{{ app.t('إجمالي قيمة المرتجع المستردة', 'Total Refund Amount') }}</span>
            <span class="font-data text-base font-extrabold text-[#BA1A1A]">{{ fmtMoney(posReturnTotal()) }}</span>
          </div>
        }
      </div>
      <div footer class="flex items-center gap-2">
        <button type="button" (click)="posReturnOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
        <button
          type="button"
          [disabled]="posReturnTotal() <= 0"
          (click)="submitPosReturn()"
          class="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#BA1A1A] hover:bg-[#93000A] disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
        >
          <lucide-icon name="Undo2" [size]="15" />
          <span>{{ app.t('اعتماد المرتجع واسترداد القيمة', 'Confirm Return') }}</span>
        </button>
      </div>
    </app-modal>

    <!-- Batch / Expiry Picker Modal (FEFO Enforced) -->
    <app-modal
      [open]="!!batchModalProduct()"
      (closed)="closeBatchModal()"
      [title]="app.t('اختيار التشغيلة وتاريخ الصلاحية (FEFO)', 'Select Batch & Expiry (FEFO)')"
      [subtitle]="batchModalProduct() ? (app.lang() === 'ar' ? batchModalProduct()!.nameAr : batchModalProduct()!.nameEn) : ''"
      icon="CalendarClock"
      size="md"
    >
      @if (batchModalProduct(); as prod) {
        <div class="space-y-3.5">
          <div class="rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] p-3 flex items-center justify-between gap-3 text-xs">
            <div class="space-y-0.5">
              <div class="font-bold text-[#191B23] dark:text-[#E1E2ED]">
                {{ app.enforceFefo() ? app.t('قاعدة FEFO مفعّلة: يجب بيع الصلاحية الأقدم أولاً', 'FEFO Active: Oldest expiry must be sold first') : app.t('قاعدة FEFO معطّلة من الإعدادات', 'FEFO enforcement disabled in Settings') }}
              </div>
              <div class="text-[11px] text-[#737686]">
                {{ app.t('الباركود:', 'Barcode:') }} <span class="font-data font-semibold">{{ prod.barcode }}</span> · {{ app.t('الإجمالي المتاح:', 'Total stock:') }} <span class="font-data font-bold">{{ prod.stock }}</span>
              </div>
            </div>
            <span
              class="px-2 py-1 rounded-lg text-[10px] font-bold shrink-0"
              [class]="app.enforceFefo() ? 'bg-[#0F7A43]/15 text-[#0F7A43] dark:text-[#6EE7B7]' : 'bg-[#737686]/15 text-[#737686]'"
            >
              {{ app.enforceFefo() ? app.t('إلزامي', 'Enforced') : app.t('اختياري', 'Optional') }}
            </span>
          </div>

          @if (batchModalError()) {
            <div class="rounded-xl border border-[#BA1A1A]/35 bg-[#BA1A1A]/10 p-3 flex items-start gap-2 text-xs text-[#BA1A1A] dark:text-[#FFB4AB]">
              <lucide-icon name="AlertTriangle" [size]="16" class="shrink-0 mt-0.5" />
              <div class="leading-relaxed font-semibold">{{ batchModalError() }}</div>
            </div>
          }

          <div class="space-y-2">
            @for (b of batchModalList(); track b.id; let idx = $index) {
              <button
                type="button"
                (click)="selectBatchFromModal(prod, b)"
                class="w-full text-start p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3"
                [class]="
                  isOldestSelectableBatch(prod, b)
                    ? 'border-[#0F7A43] bg-[#0F7A43]/6 dark:bg-[#0F7A43]/15 hover:bg-[#0F7A43]/12'
                    : isBatchBlockedByFefo(prod, b)
                      ? 'border-[#BA1A1A]/35 bg-[#BA1A1A]/4 dark:bg-[#BA1A1A]/10 hover:border-[#BA1A1A]'
                      : 'border-[#DFE2F3] dark:border-[#272C3B] hover:border-[#0057D9]'
                "
              >
                <div class="space-y-1 min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="font-data text-sm font-extrabold text-[#191B23] dark:text-[#E1E2ED]">{{ b.batchNumber }}</span>
                    @if (isOldestSelectableBatch(prod, b)) {
                      <span class="px-2 py-0.5 rounded bg-[#0F7A43] text-white text-[10px] font-bold">
                        {{ app.t('الأقدم — يجب بيعها أولاً', 'Oldest — Sell First') }}
                      </span>
                    } @else if (isBatchBlockedByFefo(prod, b)) {
                      <span class="px-2 py-0.5 rounded bg-[#BA1A1A]/15 text-[#BA1A1A] dark:text-[#FFB4AB] text-[10px] font-bold">
                        {{ app.t('محظورة (توجد أقدم)', 'Blocked (Older Exists)') }}
                      </span>
                    }
                    @if (isExpired(b.expiryDate)) {
                      <span class="px-2 py-0.5 rounded bg-[#BA1A1A] text-white text-[10px] font-bold">
                        {{ app.t('منتهية الصلاحية', 'Expired') }}
                      </span>
                    }
                  </div>
                  <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-data text-[#737686]">
                    <span>{{ app.t('الانتهاء:', 'Exp:') }} <strong class="text-[#191B23] dark:text-[#E1E2ED]">{{ b.expiryDate }}</strong></span>
                    @if (b.productionDate) {
                      <span>{{ app.t('الإنتاج:', 'Mfg:') }} {{ b.productionDate }}</span>
                    }
                    <span>{{ app.t('متبقي فعلياً:', 'Available:') }} <strong class="text-[#0057D9] dark:text-[#84CFFF]">{{ remainingQtyForBatch(prod.id, b) }}</strong> / {{ b.qty }}</span>
                  </div>
                </div>
                <div class="shrink-0">
                  <span
                    class="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1"
                    [class]="isBatchBlockedByFefo(prod, b) ? 'bg-[#BA1A1A]/10 text-[#BA1A1A]' : 'bg-[#0057D9] text-white'"
                  >
                    <span>{{ app.t(isBatchBlockedByFefo(prod, b) ? 'ممنوع' : 'اختيار', isBatchBlockedByFefo(prod, b) ? 'Blocked' : 'Select') }}</span>
                  </span>
                </div>
              </button>
            }
          </div>
          <p class="text-[11px] text-[#737686] leading-relaxed">
            {{
              app.t(
                'ملاحظة: عند مسح الباركود العادي للصنف، يختار النظام تلقائياً التشغيلة الأقدم. أما عند مسح باركود GS1 أو كود التشغيلة (مثل: 622100450112|B-9012)، فيتحقق النظام مباشرة من وجود صلاحية أقدم.',
                'Tip: Scanning a standard barcode auto-selects the oldest batch. Scanning a GS1 DataMatrix or composite batch code (e.g. 622100450112|B-9012) verifies directly against older batches.'
              )
            }}
          </p>
        </div>
      }
      <div footer class="flex items-center justify-between w-full gap-2">
        <button type="button" (click)="app.navigate('store-settings'); closeBatchModal()" [class]="btnSecondaryCls + ' text-xs'">
          {{ app.t('إعداد قاعدة FEFO', 'FEFO Settings') }}
        </button>
        <button type="button" (click)="closeBatchModal()" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
      </div>
    </app-modal>
    <!-- Inline Payment Methods Manager Modal (Live in POS) -->
    <app-modal
      [open]="pmManagerOpen()"
      (closed)="pmManagerOpen.set(false)"
      [title]="app.t('إدارة طرق الدفع والتحصيل', 'Manage Payment Methods')"
      [subtitle]="app.t('إضافة أو تعديل أو تعطيل أو حذف أي طريقة دفع مباشرة دون فقدان السلة', 'Add, edit, toggle, or remove payment methods without losing your cart')"
      icon="CreditCard"
      size="md"
    >
      <div class="space-y-4">
        <div class="space-y-2 max-h-60 overflow-y-auto pe-1">
          @for (pm of app.state().paymentMethods; track pm.id) {
            <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[#DFE2F3] dark:border-[#272C3B] bg-[#F8FAFF] dark:bg-[#0F131D]/60">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-8 h-8 rounded-lg bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-center text-[#0057D9] dark:text-[#84CFFF] shrink-0">
                  <lucide-icon [name]="pmIcon(pm.type)" [size]="15" />
                </div>
                <div class="min-w-0">
                  <div class="text-xs font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">{{ pm.nameAr }}</div>
                  <div class="text-[10px] text-[#737686] truncate">{{ pm.nameEn }} · {{ pm.feePercent }}%</div>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  (click)="togglePmActive(pm.id)"
                  class="px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer transition-colors"
                  [class]="pm.active ? 'bg-[#0F7A43]/15 text-[#0F7A43] dark:text-[#6EE7B7]' : 'bg-[#737686]/15 text-[#737686]'"
                >
                  {{ pm.active ? app.t('مفعّل', 'Active') : app.t('معطّل', 'Off') }}
                </button>
                <button
                  type="button"
                  (click)="editPm(pm)"
                  [class]="iconBtnEditCls + ' w-7 h-7'"
                  [title]="app.t('تعديل', 'Edit')"
                >
                  <lucide-icon name="Edit3" [size]="13" />
                </button>
                <button
                  type="button"
                  (click)="deletePm(pm)"
                  [class]="iconBtnDangerCls + ' w-7 h-7'"
                  [title]="app.t('حذف', 'Delete')"
                >
                  <lucide-icon name="Trash2" [size]="13" />
                </button>
              </div>
            </div>
          }
        </div>

        <form (ngSubmit)="savePm()" class="pt-3 border-t border-[#DFE2F3] dark:border-[#272C3B] space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-extrabold text-[#191B23] dark:text-[#E1E2ED]">
              {{ pmEditId() ? app.t('تعديل طريقة الدفع المحددة', 'Edit Selected Method') : app.t('إضافة طريقة دفع جديدة', 'Add New Method') }}
            </span>
            @if (pmEditId()) {
              <button type="button" (click)="resetPmForm()" class="text-[11px] font-bold text-[#0057D9] cursor-pointer">
                {{ app.t('إضافة جديدة بدلاً منها', 'New instead') }}
              </button>
            }
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label class="block text-[10px] font-bold text-[#64748B] mb-1">{{ app.t('الاسم بالعربية *', 'Arabic Name *') }}</label>
              <input required name="pmNameAr" [ngModel]="pmNameAr()" (ngModelChange)="pmNameAr.set($event)" [placeholder]="app.t('مثال: إنستاباي / تحويل بنكي', 'e.g. InstaPay / Bank')" [class]="inputCls + ' py-1.5 text-xs'" />
            </div>
            <div>
              <label class="block text-[10px] font-bold text-[#64748B] mb-1">{{ app.t('الاسم بالإنجليزية', 'English Name') }}</label>
              <input name="pmNameEn" [ngModel]="pmNameEn()" (ngModelChange)="pmNameEn.set($event)" [placeholder]="'InstaPay / Bank'" [class]="inputCls + ' py-1.5 text-xs'" />
            </div>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="block text-[10px] font-bold text-[#64748B] mb-1">{{ app.t('النوع', 'Type') }}</label>
              <select name="pmType" [ngModel]="pmType()" (ngModelChange)="pmType.set($event)" [class]="inputCls + ' py-1.5 text-xs'">
                <option value="cash">{{ app.t('نقدي', 'Cash') }}</option>
                <option value="card">{{ app.t('بطاقة بنكية', 'Card') }}</option>
                <option value="wallet">{{ app.t('محفظة / تحويل', 'Wallet') }}</option>
                <option value="credit">{{ app.t('آجل', 'Credit') }}</option>
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-bold text-[#64748B] mb-1">{{ app.t('الرسوم %', 'Fee %') }}</label>
              <input type="number" min="0" max="100" step="0.1" name="pmFee" [ngModel]="pmFee()" (ngModelChange)="pmFee.set($event)" [class]="inputCls + ' font-data py-1.5 text-xs'" />
            </div>
            <div>
              <label class="block text-[10px] font-bold text-[#64748B] mb-1">{{ app.t('الحساب', 'Account') }}</label>
              <input name="pmAcc" [ngModel]="pmAccount()" (ngModelChange)="pmAccount.set($event)" [placeholder]="app.t('الخزينة', 'Treasury')" [class]="inputCls + ' py-1.5 text-xs'" />
            </div>
          </div>
          <div class="flex items-center justify-end gap-2 pt-1">
            <button type="button" (click)="pmManagerOpen.set(false)" [class]="btnSecondaryCls + ' text-xs py-1.5'">
              {{ app.t('إغلاق', 'Close') }}
            </button>
            <button type="submit" [class]="btnPrimaryCls + ' text-xs py-1.5'">
              <lucide-icon name="Save" [size]="14" />
              <span>{{ pmEditId() ? app.t('حفظ التعديل', 'Save Changes') : app.t('إضافة الطريقة', 'Add Method') }}</span>
            </button>
          </div>
        </form>
      </div>
    </app-modal>
  `,
})
export class PosComponent {
  readonly app = inject(AppStateService);
  private readonly printService = inject(PrintService);
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly discountInput = viewChild<ElementRef<HTMLInputElement>>('discountInput');
  private readonly posProductLookup = viewChild<SearchLookupButtonComponent>('posProductLookup');

  readonly presetCash = [500, 1000, 1500, 2000, 3000];
  readonly openingCash = signal('1500');
  readonly query = signal('');
  readonly catFilter = signal('all');
  readonly cart = signal<InvoiceItem[]>([]);
  readonly customerId = signal(this.app.state().customers[0]?.id || 'cust-walk');
  readonly paymentMethodId = signal(this.app.state().paymentMethods[0]?.id || 'pm-cash');
  readonly invoiceDiscount = signal('0');
  readonly discountMode = signal<'amount' | 'percent'>('amount');
  readonly cashPaid = signal('');
  readonly openDosageFor = signal<string | null>(null);
  readonly sendPhone = signal('');
  readonly sendEmail = signal('');
  readonly receiptInvoice = signal<SaleInvoice | null>(null);
  readonly heldModalOpen = signal(false);
  readonly checkoutStep = signal<'cart' | 'payment'>('cart');

  readonly posReturnOpen = signal(false);
  readonly posReturnInvId = signal('');
  readonly posReturnQtys = signal<Record<string, number>>({});
  readonly posReturnReason = signal('');
  readonly posReturnPin = signal('');
  readonly posReturnPinErr = signal('');

  // Inline payment methods manager state
  readonly pmManagerOpen = signal(false);
  readonly pmEditId = signal<string | null>(null);
  readonly pmNameAr = signal('');
  readonly pmNameEn = signal('');
  readonly pmType = signal<PaymentMethod['type']>('cash');
  readonly pmFee = signal('0');
  readonly pmAccount = signal('');

  // FEFO batch selector & alert banner state
  readonly batchModalProduct = signal<Product | null>(null);
  readonly batchModalError = signal('');
  readonly batchModalReplaceKey = signal<string | null>(null);
  readonly fefoAlert = signal<{
    productId: string;
    olderBatchId: string;
    olderBatchNumber: string;
    message: string;
  } | null>(null);

  readonly batchModalList = computed<ProductBatch[]>(() => {
    const p = this.batchModalProduct();
    if (!p) return [];
    return getAvailableBatches(p);
  });

  readonly customerPickerItems = computed<PickerItem[]>(() =>
    this.app.state().customers.map((c) => ({
      id: c.id,
      label: c.name,
      sublabel: c.phone,
      badge: c.balanceDue > 0 ? `${this.app.t('مستحق', 'Due')}: ${c.balanceDue}` : undefined,
      meta: c.insuranceProvider || undefined,
    }))
  );

  readonly posProductItems = computed<PickerItem[]>(() =>
    this.app.state().products.map((p) => ({
      id: p.id,
      label: this.app.lang() === 'ar' ? p.nameAr : p.nameEn,
      sublabel: `${p.batchNumber || ''}${p.activeIngredientId ? '' : ''}`.trim() || (this.app.lang() === 'ar' ? p.nameEn : p.nameAr),
      barcode: p.barcode,
      extraCodes: [p.gtin, p.itemCode, ...(p.extraBarcodes?.map((b) => b.code) || [])].filter((c): c is string => !!c),
      badge:
        p.stock <= 0
          ? this.app.t('نفد المخزون', 'Out of stock')
          : `${this.app.t('المتوفر', 'Stock')}: ${p.stock}`,
      meta: this.fmtMoney(p.sellPrice),
    }))
  );

  readonly cardCls = cardCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly iconBtnDangerCls = iconBtnDangerCls;
  readonly iconBtnEditCls = iconBtnEditCls;
  readonly inputCls = inputCls;
  readonly inputIconCls = inputIconCls;

  @HostListener('window:keydown', ['$event'])
  handleShortcuts(e: KeyboardEvent): void {
    if (!this.app.hasOpenShift()) return;
    if (e.key === 'F1') {
      e.preventDefault();
      this.searchInput()?.nativeElement.focus();
      this.searchInput()?.nativeElement.select();
    } else if (e.key === 'F2') {
      e.preventDefault();
      this.searchInput()?.nativeElement.focus();
      this.posProductLookup()?.open();
    } else if (e.key === 'F4') {
      e.preventDefault();
      if (this.cart().length > 0) this.handleHoldCart();
      else if (this.app.state().heldCarts.length > 0) this.heldModalOpen.set(true);
    } else if (e.key === 'F6') {
      e.preventDefault();
      if (this.cart().length > 0 && !this.receiptInvoice()) this.handleCheckout('whatsapp');
    } else if (e.key === 'F7') {
      e.preventDefault();
      if (this.cart().length > 0 && !this.receiptInvoice()) this.handleCheckout('email');
    } else if (e.key === 'F8') {
      e.preventDefault();
      if (this.cart().length > 0) {
        this.checkoutStep.set('payment');
        setTimeout(() => {
          this.discountInput()?.nativeElement.focus();
          this.discountInput()?.nativeElement.select();
        }, 40);
      }
    } else if (e.key === 'F9' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) {
      e.preventDefault();
      if (this.cart().length > 0 && !this.receiptInvoice()) this.handleCheckout('print');
    } else if (e.key === 'F10') {
      e.preventDefault();
      if (this.cart().length > 0 && !this.receiptInvoice()) this.handleCheckout('none');
    } else if (e.key === 'Escape') {
      if (this.posReturnOpen()) this.posReturnOpen.set(false);
      else if (this.receiptInvoice()) this.receiptInvoice.set(null);
      else if (this.heldModalOpen()) this.heldModalOpen.set(false);
      else if (this.checkoutStep() === 'payment') this.checkoutStep.set('cart');
      else if (this.query()) this.query.set('');
    }
  }

  readonly activeCategories = computed(() => this.app.state().categories.filter((c) => c.active));
  readonly activePaymentMethods = computed(() => this.app.state().paymentMethods.filter((pm) => pm.active));
  readonly activeDosages = computed(() => this.app.state().dosageShortcuts.filter((d) => d.active));
  readonly cartQtyCount = computed(() => this.cart().reduce((s, i) => s + i.qty, 0));

  readonly filteredProducts = computed(() => {
    const q = this.query().trim().toLowerCase();
    const cat = this.catFilter();
    return this.app.state().products.filter((p) => {
      if (cat !== 'all' && p.categoryId !== cat) return false;
      if (!q) return true;
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.batchNumber.toLowerCase().includes(q)
      );
    });
  });

  readonly totals = computed(() => {
    const s = this.app.state();
    const items = this.cart();
    const subtotal = items.reduce((sum, it) => sum + it.unitPrice * it.qty - it.discount, 0);
    const rawDisc = Math.max(0, parseFloat(this.invoiceDiscount()) || 0);
    const discount = this.discountMode() === 'percent' ? Math.min(subtotal, (subtotal * Math.min(100, rawDisc)) / 100) : Math.min(subtotal, rawDisc);
    const taxAmount = items.reduce((sum, it) => {
      const p = s.products.find((x) => x.id === it.productId);
      const tx = s.taxTypes.find((x) => x.id === p?.taxId);
      return sum + ((it.unitPrice * it.qty - it.discount) * (tx?.rate || 0)) / 100;
    }, 0);
    return { subtotal, discount, taxAmount, grandTotal: Math.max(0, subtotal - discount + taxAmount) };
  });

  readonly changeDue = computed(() => {
    const paid = parseFloat(this.cashPaid());
    if (!Number.isFinite(paid) || paid <= 0) return 0;
    return Math.max(0, paid - this.totals().grandTotal);
  });

  readonly saleInvoicePickerItems = computed<PickerItem[]>(() =>
    this.app.state().sales.map((inv) => ({
      id: inv.id,
      label: inv.number,
      sublabel: `${inv.customerName} · ${inv.date}`,
      badge: `${inv.items.length} ${this.app.t('أصناف', 'items')}`,
      meta: this.fmtMoney(inv.total),
    }))
  );

  readonly selectedPosReturnInvoice = computed(() =>
    this.app.state().sales.find((i) => i.id === this.posReturnInvId()) || null
  );

  readonly posReturnRows = computed(() => {
    const inv = this.selectedPosReturnInvoice();
    if (!inv) return [];
    const existingReturns = this.app.state().returns.filter((r) => r.kind === 'sale' && r.refInvoiceNumber === inv.number);
    return inv.items.map((it) => {
      const alreadyReturned = existingReturns.reduce((sum, r) => {
        if (r.items?.length) {
          return sum + r.items.filter((x) => x.productId === it.productId).reduce((a, b) => a + b.qty, 0);
        }
        return sum + (r.productId === it.productId ? r.qty : 0);
      }, 0);
      const maxReturnable = Math.max(0, it.qty - alreadyReturned);
      return {
        productId: it.productId,
        nameAr: it.nameAr,
        unitPrice: it.unitPrice,
        soldQty: it.qty,
        alreadyReturned,
        maxReturnable,
      };
    });
  });

  readonly posReturnTotal = computed(() => {
    const qtys = this.posReturnQtys();
    return this.posReturnRows().reduce((sum, r) => sum + Math.max(0, qtys[r.productId] || 0) * r.unitPrice, 0);
  });

  readonly selectedPaymentMethodName = computed(() => {
    const pm = this.activePaymentMethods().find((m) => m.id === this.paymentMethodId());
    if (!pm) return '';
    return this.app.lang() === 'ar' ? pm.nameAr : pm.nameEn;
  });

  readonly selectedCustomerName = computed(() => {
    const c = this.app.state().customers.find((x) => x.id === this.customerId());
    return c?.name || this.app.t('عميل نقدي عام', 'Walk-in');
  });

  readonly isCashSelected = computed(() => {
    const pm = this.activePaymentMethods().find((m) => m.id === this.paymentMethodId());
    return !pm || pm.type === 'cash';
  });

  goToPaymentStep(): void {
    if (this.cart().length === 0) return;
    this.ensureValidPaymentMethod();
    this.checkoutStep.set('payment');
  }

  private ensureValidPaymentMethod(): void {
    const active = this.activePaymentMethods();
    if (active.length === 0) return;
    if (!active.some((m) => m.id === this.paymentMethodId())) {
      this.paymentMethodId.set(active[0].id);
    }
  }

  openPmManager(): void {
    this.resetPmForm();
    this.pmManagerOpen.set(true);
  }

  resetPmForm(): void {
    this.pmEditId.set(null);
    this.pmNameAr.set('');
    this.pmNameEn.set('');
    this.pmType.set('wallet');
    this.pmFee.set('0');
    this.pmAccount.set('');
  }

  editPm(pm: PaymentMethod): void {
    this.pmEditId.set(pm.id);
    this.pmNameAr.set(pm.nameAr);
    this.pmNameEn.set(pm.nameEn);
    this.pmType.set(pm.type === 'insurance' ? 'credit' : pm.type);
    this.pmFee.set(String(pm.feePercent));
    this.pmAccount.set(pm.accountName);
  }

  togglePmActive(id: string): void {
    const list = this.app.state().paymentMethods;
    const target = list.find((m) => m.id === id);
    if (!target) return;
    const activeCount = list.filter((m) => m.active).length;
    if (target.active && activeCount <= 1) {
      this.app.notify(
        this.app.t('يجب إبقاء طريقة دفع واحدة مفعلة على الأقل', 'At least one payment method must stay active'),
        'warning'
      );
      return;
    }
    this.app.updateState(
      (prev) => ({
        ...prev,
        paymentMethods: prev.paymentMethods.map((m) => (m.id === id ? { ...m, active: !m.active } : m)),
      }),
      { action: target.active ? 'تعطيل طريقة دفع' : 'تفعيل طريقة دفع', module: 'طرق الدفع', details: target.nameAr, severity: 'info' }
    );
    this.ensureValidPaymentMethod();
  }

  savePm(): void {
    const nameAr = this.pmNameAr().trim();
    if (!nameAr) return;
    const id = this.pmEditId();
    const payload = {
      nameAr,
      nameEn: this.pmNameEn().trim() || nameAr,
      type: this.pmType(),
      feePercent: Math.max(0, Number(this.pmFee()) || 0),
      accountName: this.pmAccount().trim() || this.app.t('الخزينة الرئيسية', 'Main Treasury'),
    };
    const newId = id || uid('pm');
    this.app.updateState(
      (prev) => ({
        ...prev,
        paymentMethods: id
          ? prev.paymentMethods.map((m) => (m.id === id ? { ...m, ...payload } : m))
          : [...prev.paymentMethods, { id: newId, ...payload, active: true }],
      }),
      { action: id ? 'تعديل طريقة دفع' : 'إضافة طريقة دفع', module: 'طرق الدفع', details: nameAr, severity: 'info' }
    );
    if (!id) this.paymentMethodId.set(newId);
    this.app.notify(
      this.app.t(id ? 'تم تعديل طريقة الدفع' : 'تمت إضافة طريقة الدفع الجديدة', id ? 'Method updated' : 'Method added'),
      'success'
    );
    this.resetPmForm();
  }

  deletePm(pm: PaymentMethod): void {
    const list = this.app.state().paymentMethods;
    if (list.length <= 1 || (pm.active && list.filter((m) => m.active).length <= 1)) {
      this.app.notify(
        this.app.t('لا يمكن حذف آخر طريقة دفع مفعلة', 'Cannot delete the last active payment method'),
        'warning'
      );
      return;
    }
    this.app.updateState(
      (prev) => ({
        ...prev,
        paymentMethods: prev.paymentMethods.filter((m) => m.id !== pm.id),
      }),
      { action: 'حذف طريقة دفع', module: 'طرق الدفع', details: pm.nameAr, severity: 'warning' }
    );
    if (this.pmEditId() === pm.id) this.resetPmForm();
    this.ensureValidPaymentMethod();
    this.app.notify(this.app.t(`تم حذف "${pm.nameAr}"`, `Deleted "${pm.nameEn}"`), 'info');
  }

  clearCart(): void {
    this.cart.set([]);
    this.checkoutStep.set('cart');
  }

  addCashPreset(extra: number): void {
    const current = Math.max(0, parseFloat(this.cashPaid()) || this.totals().grandTotal);
    this.cashPaid.set((current + extra).toFixed(2));
  }

  pmIcon(type: string): string {
    switch (type) {
      case 'cash':
        return 'Banknote';
      case 'card':
        return 'CreditCard';
      case 'wallet':
        return 'Smartphone';
      case 'insurance':
        return 'ShieldCheck';
      case 'credit':
        return 'Clock';
      default:
        return 'CreditCard';
    }
  }

  pmShortLabel(nameAr: string, nameEn: string, type: string): string {
    if (this.app.lang() === 'ar') {
      switch (type) {
        case 'cash':
          return 'نقدي';
        case 'card':
          return 'بطاقة';
        case 'wallet':
          return 'تحويل';
        case 'insurance':
          return 'تأمين';
        case 'credit':
          return 'آجل';
        default:
          return nameAr.split('(')[0].split('/')[0].trim();
      }
    }
    switch (type) {
      case 'cash':
        return 'Cash';
      case 'card':
        return 'Card';
      case 'wallet':
        return 'Transfer';
      case 'insurance':
        return 'Insurance';
      case 'credit':
        return 'Credit';
      default:
        return nameEn.split('(')[0].split('/')[0].trim();
    }
  }

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  openShiftInline(): void {
    this.app.openShift(Math.max(0, parseFloat(this.openingCash()) || 0));
  }

  cartLineKey(item: InvoiceItem): string {
    return `${item.productId}__${item.batchId || item.batchNumber || 'default'}`;
  }

  availableBatchCount(p: Product): number {
    return getAvailableBatches(p).length;
  }

  isExpired(iso?: string): boolean {
    return isExpiredDate(iso);
  }

  batchExpiryBadgeClass(iso?: string): string {
    const days = daysUntilExpiry(iso);
    if (days < 0) return 'bg-[#BA1A1A]/15 text-[#BA1A1A] dark:text-[#FFB4AB]';
    if (days <= this.app.state().storeSettings.nearExpiryDaysThreshold) {
      return 'bg-[#D97706]/15 text-[#92400E] dark:text-[#FCD34D]';
    }
    return 'bg-[#F2F3FE] dark:bg-[#1D2230] text-[#737686] dark:text-[#94A3B8]';
  }

  private usedBatchQtysInCart(productId: string, excludeLineKey?: string | null): Record<string, number> {
    const map: Record<string, number> = {};
    for (const it of this.cart()) {
      if (it.productId !== productId) continue;
      if (excludeLineKey && this.cartLineKey(it) === excludeLineKey) continue;
      if (it.batchId) map[it.batchId] = (map[it.batchId] || 0) + it.qty;
    }
    return map;
  }

  remainingQtyForBatch(productId: string, batch: ProductBatch): number {
    const used = this.usedBatchQtysInCart(productId, this.batchModalReplaceKey())[batch.id] || 0;
    return Math.max(0, batch.qty - used);
  }

  isOldestSelectableBatch(product: Product, batch: ProductBatch): boolean {
    const used = this.usedBatchQtysInCart(product.id, this.batchModalReplaceKey());
    const rem = Math.max(0, batch.qty - (used[batch.id] || 0));
    if (rem <= 0) return false;
    return !findOlderAvailableBatch(product, { id: batch.id, batchNumber: batch.batchNumber, expiryDate: batch.expiryDate }, used);
  }

  isBatchBlockedByFefo(product: Product, batch: ProductBatch): boolean {
    if (!this.app.enforceFefo()) return false;
    const used = this.usedBatchQtysInCart(product.id, this.batchModalReplaceKey());
    return Boolean(findOlderAvailableBatch(product, { id: batch.id, batchNumber: batch.batchNumber, expiryDate: batch.expiryDate }, used));
  }

  closeBatchModal(): void {
    this.batchModalProduct.set(null);
    this.batchModalError.set('');
    this.batchModalReplaceKey.set(null);
  }

  openBatchPickerForCartLine(item: InvoiceItem): void {
    const prod = this.app.state().products.find((p) => p.id === item.productId);
    if (!prod) return;
    this.batchModalError.set('');
    this.batchModalReplaceKey.set(this.cartLineKey(item));
    this.batchModalProduct.set(prod);
  }

  addProduct(product: Product, autoPickOldest = false): void {
    if (product.stock <= 0) {
      this.app.notify(this.app.t(`الرصيد غير متوفر للصنف ${product.nameAr}`, `Out of stock: ${product.nameEn}`), 'warning');
      return;
    }
    const batches = getAvailableBatches(product);
    if (!autoPickOldest && batches.length > 1) {
      this.batchModalError.set('');
      this.batchModalReplaceKey.set(null);
      this.batchModalProduct.set(product);
      return;
    }
    // Auto-select oldest batch with remaining qty not yet exhausted by cart
    const used = this.usedBatchQtysInCart(product.id);
    const chosen = batches.find((b) => b.qty - (used[b.id] || 0) > 0) || getOldestAvailableBatch(product);
    if (!chosen) {
      this.app.notify(this.app.t(`تم استهلاك كامل الرصيد المتاح للصنف ${product.nameAr}`, `All available batches already in cart`), 'warning');
      return;
    }
    this.addProductWithBatch(product, chosen, false);
  }

  selectBatchFromModal(product: Product, batch: ProductBatch): void {
    const replaceKey = this.batchModalReplaceKey();
    const used = this.usedBatchQtysInCart(product.id, replaceKey);
    const rem = batch.qty - (used[batch.id] || 0);
    if (rem <= 0) {
      this.batchModalError.set(
        this.app.t(
          `تمت إضافة كامل كمية هذه التشغيلة (${batch.batchNumber}) بالفعل في السلة.`,
          `All remaining units of batch ${batch.batchNumber} are already in cart.`
        )
      );
      return;
    }

    if (this.app.enforceFefo()) {
      const older = findOlderAvailableBatch(
        product,
        { id: batch.id, batchNumber: batch.batchNumber, expiryDate: batch.expiryDate },
        used
      );
      if (older) {
        const olderRem = older.qty - (used[older.id] || 0);
        const msg = this.app.t(
          `لا يمكن بيع التشغيلة (${batch.batchNumber} — صلاحية ${batch.expiryDate}) لأنه يوجد لنفس الصنف تشغيلة أقدم (${older.batchNumber} — صلاحية ${older.expiryDate}، متاح ${olderRem} عبوة). يجب بيع الأقدم أولاً.`,
          `Cannot sell batch ${batch.batchNumber} (exp ${batch.expiryDate}) because an older batch exists: ${older.batchNumber} (exp ${older.expiryDate}, qty ${olderRem}). Sell oldest first.`
        );
        this.batchModalError.set(msg);
        this.app.notify(msg, 'error');
        return;
      }
    }

    if (replaceKey) {
      this.cart.update((prev) =>
        prev.map((it) =>
          this.cartLineKey(it) === replaceKey
            ? {
                ...it,
                batchId: batch.id,
                batchNumber: batch.batchNumber,
                expiryDate: batch.expiryDate,
                qty: Math.min(it.qty, rem),
              }
            : it
        )
      );
      this.fefoAlert.set(null);
      this.closeBatchModal();
      return;
    }

    const ok = this.addProductWithBatch(product, batch, true);
    if (ok) this.closeBatchModal();
  }

  addSpecificOlderBatch(productId: string, batchId: string): void {
    const prod = this.app.state().products.find((p) => p.id === productId);
    if (!prod) return;
    const batch = getProductBatches(prod).find((b) => b.id === batchId);
    if (!batch) return;
    this.addProductWithBatch(prod, batch, false);
    this.fefoAlert.set(null);
  }

  private addProductWithBatch(product: Product, batch: ProductBatch, strictCheck: boolean): boolean {
    const used = this.usedBatchQtysInCart(product.id);
    if (strictCheck && this.app.enforceFefo()) {
      const older = findOlderAvailableBatch(
        product,
        { id: batch.id, batchNumber: batch.batchNumber, expiryDate: batch.expiryDate },
        used
      );
      if (older) {
        const olderRem = older.qty - (used[older.id] || 0);
        const msg = this.app.t(
          `تم رفض إضافة "${product.nameAr}" (تشغيلة ${batch.batchNumber} — ${batch.expiryDate}) لوجود تشغيلة أقدم (${older.batchNumber} — ${older.expiryDate}، متاح ${olderRem}).`,
          `Blocked "${product.nameEn}" (${batch.batchNumber} — ${batch.expiryDate}): older batch ${older.batchNumber} (${older.expiryDate}, qty ${olderRem}) exists.`
        );
        this.fefoAlert.set({
          productId: product.id,
          olderBatchId: older.id,
          olderBatchNumber: older.batchNumber,
          message: msg,
        });
        this.app.notify(msg, 'error');
        return false;
      }
    }

    const maxForBatch = Math.max(0, batch.qty);
    const defaultDosage = this.app.state().dosageShortcuts.find((d) => d.id === product.dosageDefaultId);
    const lineKey = `${product.id}__${batch.id}`;
    this.cart.update((prev) => {
      const idx = prev.findIndex((i) => this.cartLineKey(i) === lineKey);
      if (idx >= 0) {
        if (prev[idx].qty >= maxForBatch) {
          this.app.notify(
            this.app.t(
              `تم الوصول للحد الأقصى لتشغيلة ${batch.batchNumber} (${maxForBatch}) — يمكنك الآن إضافة التشغيلة الأحدث إن وجدت.`,
              `Max qty reached for batch ${batch.batchNumber} (${maxForBatch}).`
            ),
            'warning'
          );
          return prev;
        }
        return prev.map((it, i) => (i === idx ? { ...it, qty: it.qty + 1 } : it));
      }
      return [
        ...prev,
        {
          productId: product.id,
          nameAr: product.nameAr,
          barcode: product.barcode,
          qty: 1,
          unitPrice: product.sellPrice,
          costPrice: product.buyPrice,
          discount: 0,
          batchId: batch.id,
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate,
          dosageNote: defaultDosage ? (this.app.lang() === 'ar' ? defaultDosage.textAr : defaultDosage.textEn) : '',
        },
      ];
    });
    this.fefoAlert.set(null);
    return true;
  }

  handleBarcodeSubmit(): void {
    const q = this.query().trim();
    if (!q) return;
    const parsed = parseSmartBarcode(q);
    const exact = matchProductByScan(this.app.state().products, parsed);
    if (exact) {
      const allBatches = getAvailableBatches(exact);
      // Check if scanner provided a specific batchNumber or expiryDate (GS1 / composite / lot barcode)
      let explicitBatch: ProductBatch | undefined;
      if (parsed.batchNumber || parsed.expiryDate) {
        explicitBatch = allBatches.find(
          (b) =>
            (parsed.batchNumber && b.batchNumber.toLowerCase() === parsed.batchNumber.toLowerCase()) ||
            (parsed.expiryDate && b.expiryDate === parsed.expiryDate)
        );
      } else if (allBatches.some((b) => b.batchNumber.toLowerCase() === q.toLowerCase())) {
        explicitBatch = allBatches.find((b) => b.batchNumber.toLowerCase() === q.toLowerCase());
      }

      if (explicitBatch) {
        // Explicit batch scanned -> strictly validate FEFO!
        const ok = this.addProductWithBatch(exact, explicitBatch, true);
        if (ok) this.query.set('');
      } else {
        // Standard barcode without expiry -> automatically sell oldest batch (FEFO)
        this.addProduct(exact, true);
        this.query.set('');
      }
    } else if (this.filteredProducts().length === 1) {
      this.addProduct(this.filteredProducts()[0], true);
      this.query.set('');
    }
  }

  onPosLookupPicked(item: PickerItem): void {
    const product = this.app.state().products.find((p) => p.id === item.id);
    if (product) {
      this.addProduct(product, false);
      this.query.set('');
    }
    setTimeout(() => this.searchInput()?.nativeElement.focus(), 50);
  }

  updateQty(lineKey: string, delta: number): void {
    this.cart.update((prev) =>
      prev
        .map((it) => {
          if (this.cartLineKey(it) !== lineKey) return it;
          const product = this.app.state().products.find((p) => p.id === it.productId);
          const batchMax = product && it.batchId ? (getProductBatches(product).find((b) => b.id === it.batchId)?.qty ?? product.stock) : product?.stock ?? 9999;
          const next = it.qty + delta;
          if (next > batchMax) {
            this.app.notify(
              this.app.t(
                `الكمية المطلوبة أكبر من المتاح في هذه التشغيلة (${batchMax})`,
                `Requested qty exceeds batch stock (${batchMax})`
              ),
              'warning'
            );
            return it;
          }
          return { ...it, qty: next };
        })
        .filter((it) => it.qty > 0)
    );
  }

  setExactQty(lineKey: string, rawVal: number | string): void {
    const val = Math.max(1, parseInt(String(rawVal), 10) || 1);
    this.cart.update((prev) =>
      prev.map((it) => {
        if (this.cartLineKey(it) !== lineKey) return it;
        const product = this.app.state().products.find((p) => p.id === it.productId);
        const batchMax = product && it.batchId ? (getProductBatches(product).find((b) => b.id === it.batchId)?.qty ?? product.stock) : product?.stock ?? val;
        return { ...it, qty: Math.min(val, batchMax) };
      })
    );
  }

  updateDosage(lineKey: string, note: string): void {
    this.cart.update((prev) => prev.map((it) => (this.cartLineKey(it) === lineKey ? { ...it, dosageNote: note } : it)));
  }

  toggleDosagePicker(lineKey: string): void {
    this.openDosageFor.update((cur) => (cur === lineKey ? null : lineKey));
  }

  applyDosageSuggestion(lineKey: string, text: string): void {
    this.updateDosage(lineKey, text);
    this.openDosageFor.set(null);
  }

  paymentIcon(type?: string): string {
    const c = (type || '').toLowerCase();
    if (c === 'card' || c.includes('mada') || c.includes('visa') || c.includes('meza')) return 'CreditCard';
    if (c === 'wallet' || c.includes('instapay') || c.includes('voda') || c.includes('tabby') || c.includes('tamara')) return 'Smartphone';
    if (c === 'insurance') return 'ShieldCheck';
    if (c === 'credit' || c.includes('ins')) return 'Clock';
    return 'Banknote';
  }

  removeLine(lineKey: string): void {
    this.cart.update((prev) => prev.filter((it) => this.cartLineKey(it) !== lineKey));
  }

  handleCheckout(action: 'print' | 'none' | 'whatsapp' | 'email' = 'print'): void {
    if (this.cart().length === 0) return;
    const t = this.totals();
    const inv = this.app.completeSale({
      customerId: this.customerId(),
      items: this.cart(),
      discount: t.discount,
      taxAmount: t.taxAmount,
      paymentMethodId: this.paymentMethodId(),
      sendPhoneOverride: this.sendPhone().trim() || undefined,
      sendEmailOverride: this.sendEmail().trim() || undefined,
    });
    if (inv) {
      this.cart.set([]);
      this.checkoutStep.set('cart');
      this.invoiceDiscount.set('0');
      this.cashPaid.set('');
      this.sendPhone.set('');
      this.sendEmail.set('');
      if (action === 'print') {
        this.receiptInvoice.set(inv);
        this.printService.printThermalReceipt(inv);
      } else if (action === 'whatsapp') {
        this.receiptInvoice.set(inv);
        this.markSent(inv, 'whatsapp');
        const link = document.createElement('a');
        link.href = this.buildWhatsappUrl(inv);
        link.target = '_blank';
        link.rel = 'noopener';
        link.click();
      } else if (action === 'email') {
        this.receiptInvoice.set(inv);
        this.markSent(inv, 'email');
        const link = document.createElement('a');
        link.href = this.buildMailtoUrl(inv);
        link.click();
      } else {
        this.app.notify(this.app.t(`تم إتمام الفاتورة ${inv.number} بدون طباعة`, `Invoice ${inv.number} saved without printing`), 'success');
      }
    }
  }

  openPosReturnModal(): void {
    this.posReturnInvId.set('');
    this.posReturnQtys.set({});
    this.posReturnReason.set('');
    this.posReturnPin.set('');
    this.posReturnPinErr.set('');
    this.posReturnOpen.set(true);
  }

  onSelectPosReturnInvoice(invId: string): void {
    this.posReturnInvId.set(invId);
    this.posReturnQtys.set({});
  }

  setPosReturnQty(productId: string, maxQty: number, raw: number | string): void {
    const val = Math.max(0, Math.min(maxQty, parseInt(String(raw), 10) || 0));
    this.posReturnQtys.update((cur) => ({ ...cur, [productId]: val }));
  }

  submitPosReturn(): void {
    const inv = this.selectedPosReturnInvoice();
    if (!inv) return;
    const settings = this.app.state().storeSettings;
    if (settings.requireReturnPin) {
      const expected = (settings.returnPin || '1234').trim();
      if (this.posReturnPin().trim() !== expected) {
        this.posReturnPinErr.set(this.app.t('الرقم السري غير صحيح', 'Incorrect PIN code'));
        return;
      }
    }
    const qtys = this.posReturnQtys();
    const items = this.posReturnRows()
      .filter((r) => (qtys[r.productId] || 0) > 0 && (qtys[r.productId] || 0) <= r.maxReturnable)
      .map((r) => ({
        productId: r.productId,
        nameAr: r.nameAr,
        qty: qtys[r.productId] || 0,
        unitPrice: r.unitPrice,
      }));
    if (items.length === 0) {
      this.app.notify(this.app.t('حدد كمية واحدة على الأقل للإرجاع', 'Enter return qty for at least one item'), 'warning');
      return;
    }
    this.app.recordMultiReturn({
      kind: 'sale',
      refInvoiceNumber: inv.number,
      partyName: inv.customerName,
      items,
      discount: 0,
      taxRate: 0,
      taxAmount: 0,
      reason: this.posReturnReason().trim() || this.app.t('مرتجع من نقطة البيع', 'Returned from POS'),
    });
    this.posReturnOpen.set(false);
  }

  private renderTemplate(tpl: string, inv: SaleInvoice): string {
    const s = this.app.state().storeSettings;
    return tpl
      .replace(/\{store\}/g, s.storeNameAr)
      .replace(/\{invoice\}/g, inv.number)
      .replace(/\{customer\}/g, inv.customerName)
      .replace(/\{total\}/g, inv.total.toFixed(2))
      .replace(/\{currency\}/g, s.currencyAr)
      .replace(/\{date\}/g, inv.date);
  }

  buildWhatsappUrl(inv: SaleInvoice): string {
    const country = this.app.state().storeSettings.country || 'EG';
    const tpl = this.app.state().invoiceMessaging?.[country]?.whatsappTemplateAr || 'فاتورة رقم {invoice} بقيمة {total} {currency}';
    const text = encodeURIComponent(this.renderTemplate(tpl, inv));
    const code = this.app.countryProfile().phoneCode.replace('+', '');
    const raw = (inv.sentToPhone || '').replace(/[^\d]/g, '');
    const intl = raw ? (raw.startsWith(code) ? raw : `${code}${raw.replace(/^0+/, '')}`) : '';
    return intl ? `https://wa.me/${intl}?text=${text}` : `https://wa.me/?text=${text}`;
  }

  buildMailtoUrl(inv: SaleInvoice): string {
    const country = this.app.state().storeSettings.country || 'EG';
    const cfg = this.app.state().invoiceMessaging?.[country];
    const subj = encodeURIComponent(this.renderTemplate(cfg?.emailSubjectAr || 'فاتورة {invoice}', inv));
    const body = encodeURIComponent(this.renderTemplate(cfg?.emailTemplateAr || 'شكراً لتعاملكم مع {store}', inv));
    const to = inv.sentToEmail || '';
    return `mailto:${to}?subject=${subj}&body=${body}`;
  }

  markSent(inv: SaleInvoice, channel: 'whatsapp' | 'email'): void {
    this.app.markInvoiceSent(inv.id, channel);
    this.receiptInvoice.update((cur) =>
      cur && cur.id === inv.id
        ? { ...cur, whatsappSent: channel === 'whatsapp' ? true : cur.whatsappSent, emailSent: channel === 'email' ? true : cur.emailSent }
        : cur
    );
  }

  handleHoldCart(): void {
    if (this.cart().length === 0) return;
    const cust = this.app.state().customers.find((c) => c.id === this.customerId());
    this.app.holdCart(cust?.name || this.app.t('عميل معلق', 'Held Customer'), this.customerId(), this.cart());
    this.cart.set([]);
    this.invoiceDiscount.set('0');
  }

  resumeCart(id: string): void {
    const restored = this.app.removeHeldCart(id);
    if (restored) {
      this.cart.set(restored.items);
      this.customerId.set(restored.customerId);
      this.heldModalOpen.set(false);
    }
  }

  print(): void {
    const inv = this.receiptInvoice();
    if (inv) this.printService.printThermalReceipt(inv);
  }

  printA4(): void {
    const inv = this.receiptInvoice();
    if (inv) this.printService.printA4Invoice(inv);
  }
}
