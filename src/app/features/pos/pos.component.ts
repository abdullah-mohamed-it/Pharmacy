import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { PrintService } from '../../core/services/print.service';
import { InvoiceItem, Product, SaleInvoice } from '../../core/models/pharmacy.models';
import { formatMoney } from '../../shared/utils/format';
import { BrandLogoComponent } from '../../shared/components/brand-logo.component';
import { EntityPickerComponent, PickerItem } from '../../shared/components/entity-picker.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import { btnPrimaryCls, btnSecondaryCls, cardCls, iconBtnDangerCls, inputCls, inputIconCls } from '../../shared/utils/ui-classes';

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

          <!-- Full-Height Sticky Checkout Panel -->
          <div class="xl:col-span-5 2xl:col-span-4 xl:sticky xl:top-20">
            <div [class]="cardCls + ' overflow-hidden flex flex-col xl:h-[calc(100vh-8.75rem)] xl:min-h-[620px] min-h-[560px] shadow-md border-[#0057D9]/20'">
              <!-- Panel Header -->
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
                    (click)="cart.set([])"
                    class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-[#BA1A1A] text-xs font-bold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <lucide-icon name="Trash2" [size]="13" />
                    <span>{{ app.t('إفراغ', 'Clear') }}</span>
                  </button>
                }
              </div>

              <!-- Customer Picker with Search Popup -->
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

              <!-- Cart Items (fills remaining vertical height) -->
              <div class="flex-1 min-h-[160px] overflow-y-auto divide-y divide-[#EDEDF8] dark:divide-[#272C3B]">
                @if (cart().length === 0) {
                  <div class="h-full min-h-[200px] px-6 py-10 flex flex-col items-center justify-center text-center gap-3 text-[#737686] dark:text-[#8D90A0]">
                    <div class="w-14 h-14 rounded-2xl bg-[#F2F3FE] dark:bg-[#1D2230] flex items-center justify-center text-[#0057D9]/60 dark:text-[#84CFFF]/60">
                      <lucide-icon name="ShoppingBag" [size]="26" />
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
                  @for (item of cart(); track item.productId) {
                    <div class="p-3.5 space-y-2 hover:bg-[#F8FAFF] dark:hover:bg-[#1D2230]/40 transition-colors">
                      <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                          <div class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">{{ item.nameAr }}</div>
                          <div class="text-[11px] font-data text-[#737686]">{{ fmtMoney(item.unitPrice) }} × {{ item.qty }}</div>
                        </div>
                        <button type="button" (click)="removeLine(item.productId)" [class]="iconBtnDangerCls + ' w-7 h-7'" [title]="app.t('حذف', 'Remove')">
                          <lucide-icon name="Trash2" [size]="13" />
                        </button>
                      </div>

                      <div class="flex items-center justify-between gap-2">
                        <div class="inline-flex items-center rounded-lg border border-[#CBD5E1] dark:border-[#323747] bg-white dark:bg-[#0F131D] overflow-hidden">
                          <button type="button" (click)="updateQty(item.productId, -1)" class="w-8 h-7 flex items-center justify-center hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] cursor-pointer">
                            <lucide-icon name="Minus" [size]="14" />
                          </button>
                          <input
                            type="number"
                            min="1"
                            [ngModel]="item.qty"
                            (ngModelChange)="setExactQty(item.productId, $event)"
                            class="w-11 h-7 text-center text-xs font-bold font-data bg-transparent border-x border-[#E2E8F0] dark:border-[#272C3B] focus:outline-none"
                          />
                          <button type="button" (click)="updateQty(item.productId, 1)" class="w-8 h-7 flex items-center justify-center hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] cursor-pointer">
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
                            (ngModelChange)="updateDosage(item.productId, $event)"
                            [placeholder]="app.t('اكتب ملاحظة أو جرعة للصنف...', 'Write a note or dosage...')"
                            class="flex-1 px-2.5 py-1.5 text-[11px] rounded-lg border border-[#DFE2F3] dark:border-[#272C3B] bg-white dark:bg-[#0F131D] text-[#191B23] dark:text-[#E1E2ED] focus:outline-none focus:ring-2 focus:ring-[#0057D9]/25 focus:border-[#0057D9]"
                          />
                          <button
                            type="button"
                            (click)="toggleDosagePicker(item.productId)"
                            class="px-2 py-1.5 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B] bg-[#F4F6FC] dark:bg-[#1D2230] hover:border-[#0057D9] text-[#0057D9] dark:text-[#84CFFF] text-[10px] font-bold whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
                            [title]="app.t('اختيار من الاقتراحات', 'Quick suggestions')"
                          >
                            <lucide-icon name="Sparkles" [size]="12" />
                            <span>{{ app.t('اقتراح', 'Quick') }}</span>
                          </button>
                        </div>
                        @if (openDosageFor() === item.productId) {
                          <div class="flex flex-wrap gap-1 p-2 rounded-lg bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B]">
                            @for (d of activeDosages(); track d.id) {
                              <button
                                type="button"
                                (click)="applyDosageSuggestion(item.productId, app.lang() === 'ar' ? d.textAr : d.textEn)"
                                class="px-2 py-1 rounded-md text-[10px] font-semibold bg-white dark:bg-[#1D2230] border border-[#DFE2F3] dark:border-[#323747] hover:border-[#0057D9] hover:text-[#0057D9] transition-colors cursor-pointer"
                              >
                                [{{ d.shortcut }}] {{ app.lang() === 'ar' ? d.textAr : d.textEn }}
                              </button>
                            }
                            @if (item.dosageNote) {
                              <button
                                type="button"
                                (click)="applyDosageSuggestion(item.productId, '')"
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

              <!-- Clean Pinned Payment & Checkout Dock -->
              <div class="shrink-0 p-4 border-t border-[#DFE2F3] dark:border-[#272C3B] bg-[#F8FAFF] dark:bg-[#0F131D] space-y-3">
                <!-- Payment Method Selector (clean non-truncating buttons) -->
                <div class="space-y-1.5">
                  <div class="flex items-center justify-between gap-2 text-[11px]">
                    <span class="font-bold text-[#424654] dark:text-[#C3C6D7]">{{ app.t('طريقة الدفع', 'Payment Method') }}</span>
                    <span class="font-semibold text-[#0057D9] dark:text-[#84CFFF] truncate max-w-[180px]">{{ selectedPaymentMethodName() }}</span>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    @for (pm of activePaymentMethods(); track pm.id) {
                      <button
                        type="button"
                        (click)="paymentMethodId.set(pm.id)"
                        [class]="
                          paymentMethodId() === pm.id
                            ? 'inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-bold bg-[#0057D9] text-white border border-[#0057D9] shadow-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors'
                            : 'inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-white dark:bg-[#161B26] text-[#424654] dark:text-[#C3C6D7] border border-[#CBD5E1] dark:border-[#323747] hover:border-[#0057D9] hover:text-[#0057D9] whitespace-nowrap shrink-0 cursor-pointer transition-colors'
                        "
                      >
                        <lucide-icon [name]="pmIcon(pm.type)" [size]="13" />
                        <span>{{ pmShortLabel(pm.nameAr, pm.nameEn, pm.type) }}</span>
                      </button>
                    }
                  </div>
                </div>

                <!-- Discount & Extras Row -->
                <div class="grid grid-cols-12 gap-2 items-end">
                  <div class="col-span-7">
                    <div class="flex items-center justify-between mb-1">
                      <label class="text-[11px] font-bold text-[#424654] dark:text-[#C3C6D7]">{{ app.t('الخصم (F8)', 'Discount (F8)') }}</label>
                      <div class="inline-flex rounded-md border border-[#CBD5E1] dark:border-[#323747] overflow-hidden bg-white dark:bg-[#161B26]">
                        <button
                          type="button"
                          (click)="discountMode.set('amount')"
                          [class]="
                            discountMode() === 'amount'
                              ? 'px-2 py-0.5 text-[10px] font-extrabold bg-[#0057D9] text-white cursor-pointer whitespace-nowrap'
                              : 'px-2 py-0.5 text-[10px] font-bold text-[#64748B] hover:text-[#191B23] dark:hover:text-white cursor-pointer whitespace-nowrap'
                          "
                        >{{ app.countryProfile().currencyAr }}</button>
                        <button
                          type="button"
                          (click)="discountMode.set('percent')"
                          [class]="
                            discountMode() === 'percent'
                              ? 'px-2 py-0.5 text-[10px] font-extrabold bg-[#0057D9] text-white cursor-pointer whitespace-nowrap'
                              : 'px-2 py-0.5 text-[10px] font-bold text-[#64748B] hover:text-[#191B23] dark:hover:text-white cursor-pointer whitespace-nowrap'
                          "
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
                      [class]="inputCls + ' font-data tabular-nums py-2 text-sm font-bold'"
                    />
                  </div>
                  <div class="col-span-5">
                    <button
                      type="button"
                      (click)="payExtrasOpen.set(!payExtrasOpen())"
                      [class]="
                        payExtrasOpen()
                          ? 'w-full h-[38px] px-2.5 rounded-lg bg-[#061A4D] border border-[#061A4D] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap'
                          : 'w-full h-[38px] px-2.5 rounded-lg bg-white dark:bg-[#161B26] border border-[#CBD5E1] dark:border-[#323747] text-[#424654] dark:text-[#C3C6D7] hover:border-[#0057D9] hover:text-[#0057D9] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap'
                      "
                    >
                      <lucide-icon name="Send" [size]="13" />
                      <span>{{ app.t('دفع وإرسال', 'Pay & Send') }}</span>
                      <lucide-icon name="ChevronDown" [size]="13" [class]="payExtrasOpen() ? 'rotate-180 transition-transform duration-150' : 'transition-transform duration-150'" />
                    </button>
                  </div>
                </div>

                <!-- Collapsible Extras Drawer (Cash Paid + Change + WhatsApp + Email + F6/F7) -->
                @if (payExtrasOpen()) {
                  <div class="rounded-xl border border-[#DFE2F3] dark:border-[#272C3B] bg-white dark:bg-[#161B26] p-3 space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                      <label class="text-[11px] font-bold text-[#64748B] shrink-0">{{ app.t('المدفوع نقداً', 'Cash Paid') }}</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        [ngModel]="cashPaid()"
                        (ngModelChange)="cashPaid.set($event)"
                        [placeholder]="totals().grandTotal.toFixed(2)"
                        [class]="inputCls + ' font-data tabular-nums py-1.5 text-xs font-bold max-w-[140px]'"
                      />
                      @if (changeDue() > 0) {
                        <span class="text-[11px] text-[#0F7A43] dark:text-[#6EE7B7] font-data tabular-nums font-bold whitespace-nowrap">
                          {{ app.t('الباقي:', 'Chg:') }} {{ fmtMoney(changeDue()) }}
                        </span>
                      }
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                      <div class="relative">
                        <span class="absolute inset-y-0 start-2.5 flex items-center text-[#0F7A43] pointer-events-none">
                          <lucide-icon name="MessageCircle" [size]="13" />
                        </span>
                        <input
                          type="tel"
                          [ngModel]="sendPhone()"
                          (ngModelChange)="sendPhone.set($event)"
                          [placeholder]="app.t('رقم واتساب', 'WhatsApp')"
                          dir="ltr"
                          [class]="inputCls + ' font-data py-1.5 ps-8 text-[11px]'"
                        />
                      </div>
                      <div class="relative">
                        <span class="absolute inset-y-0 start-2.5 flex items-center text-[#0057D9] pointer-events-none">
                          <lucide-icon name="Mail" [size]="13" />
                        </span>
                        <input
                          type="email"
                          [ngModel]="sendEmail()"
                          (ngModelChange)="sendEmail.set($event)"
                          [placeholder]="app.t('البريد الإلكتروني', 'Email')"
                          dir="ltr"
                          [class]="inputCls + ' font-data py-1.5 ps-8 text-[11px]'"
                        />
                      </div>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        [disabled]="cart().length === 0"
                        (click)="handleCheckout('whatsapp')"
                        class="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0F7A43] hover:bg-[#0B5F34] disabled:opacity-45 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                      >
                        <lucide-icon name="MessageCircle" [size]="13" />
                        <span>{{ app.t('واتساب (F6)', 'WhatsApp (F6)') }}</span>
                      </button>
                      <button
                        type="button"
                        [disabled]="cart().length === 0"
                        (click)="handleCheckout('email')"
                        class="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-45 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                      >
                        <lucide-icon name="Mail" [size]="13" />
                        <span>{{ app.t('بريد (F7)', 'Email (F7)') }}</span>
                      </button>
                    </div>
                  </div>
                }

                <!-- Spacious Stacked Dark-Navy Totals Card -->
                <div class="rounded-xl bg-[#061A4D] border border-[#0B2D6E] text-white p-3.5 space-y-2 shadow-sm">
                  <div class="flex items-center justify-between gap-3 text-xs">
                    <span class="text-white/75 font-medium">{{ app.t('المجموع الفرعي', 'Subtotal') }}</span>
                    <span class="font-data tabular-nums font-bold text-white whitespace-nowrap">{{ fmtMoney(totals().subtotal) }}</span>
                  </div>
                  @if (totals().discount > 0) {
                    <div class="flex items-center justify-between gap-3 text-xs">
                      <span class="text-[#FCA5A5] font-medium">{{ app.t('الخصم المطبق', 'Discount') }}</span>
                      <span class="font-data tabular-nums font-bold text-[#FCA5A5] whitespace-nowrap">- {{ fmtMoney(totals().discount) }}</span>
                    </div>
                  }
                  <div class="flex items-center justify-between gap-3 text-xs">
                    <span class="text-white/75 font-medium">{{ app.t('ضريبة القيمة المضافة', 'VAT / Tax') }}</span>
                    <span class="font-data tabular-nums font-bold text-white whitespace-nowrap">{{ fmtMoney(totals().taxAmount) }}</span>
                  </div>
                  <div class="pt-2.5 mt-1 border-t border-white/15 flex items-baseline justify-between gap-3">
                    <span class="text-xs font-extrabold text-[#BAE6FD] whitespace-nowrap">{{ app.t('الصافي المطلوب', 'Grand Total') }}</span>
                    <span class="font-data tabular-nums text-2xl font-extrabold text-[#7CE8FF] whitespace-nowrap leading-none">{{ fmtMoney(totals().grandTotal) }}</span>
                  </div>
                </div>

                <!-- Balanced Two-Tier Checkout Action Buttons -->
                <div class="space-y-2">
                  <button
                    type="button"
                    [disabled]="cart().length === 0"
                    (click)="handleCheckout('print')"
                    class="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#0057D9] hover:bg-[#0041A7] disabled:opacity-45 disabled:cursor-not-allowed text-white font-extrabold text-sm shadow-md shadow-[#0057D9]/25 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <lucide-icon name="Printer" [size]="17" />
                    <span>{{ app.t('إتمام البيع والطباعة (F9)', 'Pay & Print Receipt (F9)') }}</span>
                  </button>
                  <div class="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      [disabled]="cart().length === 0"
                      (click)="handleCheckout('none')"
                      class="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#CBD5E1] dark:border-[#323747] bg-white dark:bg-[#161B26] hover:border-[#0057D9] hover:text-[#0057D9] disabled:opacity-45 disabled:cursor-not-allowed text-[#191B23] dark:text-[#E1E2ED] font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
                      [title]="app.t('إتمام بدون طباعة (F10)', 'Complete without printing (F10)')"
                    >
                      <lucide-icon name="CheckCircle2" [size]="14" />
                      <span>{{ app.t('بدون طباعة (F10)', 'No Print (F10)') }}</span>
                    </button>
                    <button
                      type="button"
                      [disabled]="cart().length === 0"
                      (click)="handleHoldCart()"
                      class="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#D97706]/35 bg-[#FEF3C7]/80 dark:bg-[#A14A05]/20 hover:bg-[#FEF3C7] disabled:opacity-45 disabled:cursor-not-allowed text-[#92400E] dark:text-[#FCD34D] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                      [title]="app.t('تعليق الفاتورة (F4)', 'Hold Cart (F4)')"
                    >
                      <lucide-icon name="PauseCircle" [size]="14" />
                      <span>{{ app.t('تعليق (F4)', 'Hold (F4)') }}</span>
                    </button>
                  </div>
                </div>
              </div>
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
  readonly payExtrasOpen = signal(false);

  readonly posReturnOpen = signal(false);
  readonly posReturnInvId = signal('');
  readonly posReturnQtys = signal<Record<string, number>>({});
  readonly posReturnReason = signal('');
  readonly posReturnPin = signal('');
  readonly posReturnPinErr = signal('');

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
      this.discountInput()?.nativeElement.focus();
      this.discountInput()?.nativeElement.select();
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

  addProduct(product: Product): void {
    if (product.stock <= 0) {
      this.app.notify(this.app.t(`الرصيد غير متوفر للصنف ${product.nameAr}`, `Out of stock: ${product.nameEn}`), 'warning');
      return;
    }
    const defaultDosage = this.app.state().dosageShortcuts.find((d) => d.id === product.dosageDefaultId);
    this.cart.update((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id);
      if (idx >= 0) {
        if (prev[idx].qty >= product.stock) {
          this.app.notify(this.app.t('تم الوصول للحد الأقصى للمتاح بالمخزون', 'Max available stock reached'), 'warning');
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
          dosageNote: defaultDosage ? (this.app.lang() === 'ar' ? defaultDosage.textAr : defaultDosage.textEn) : '',
        },
      ];
    });
  }

  handleBarcodeSubmit(): void {
    const q = this.query().trim();
    if (!q) return;
    const exact = this.app.state().products.find((p) => p.barcode === q);
    if (exact) {
      this.addProduct(exact);
      this.query.set('');
    } else if (this.filteredProducts().length === 1) {
      this.addProduct(this.filteredProducts()[0]);
      this.query.set('');
    }
  }

  onPosLookupPicked(item: PickerItem): void {
    const product = this.app.state().products.find((p) => p.id === item.id);
    if (product) {
      this.addProduct(product);
      this.query.set('');
    }
    setTimeout(() => this.searchInput()?.nativeElement.focus(), 50);
  }

  updateQty(productId: string, delta: number): void {
    const product = this.app.state().products.find((p) => p.id === productId);
    this.cart.update((prev) =>
      prev
        .map((it) => {
          if (it.productId !== productId) return it;
          const next = it.qty + delta;
          if (product && next > product.stock) {
            this.app.notify(this.app.t('الكمية المطلوبة أكبر من المتاح', 'Requested qty exceeds stock'), 'warning');
            return it;
          }
          return { ...it, qty: next };
        })
        .filter((it) => it.qty > 0)
    );
  }

  setExactQty(productId: string, rawVal: number | string): void {
    const val = Math.max(1, parseInt(String(rawVal), 10) || 1);
    const product = this.app.state().products.find((p) => p.id === productId);
    const capped = product ? Math.min(val, product.stock) : val;
    this.cart.update((prev) => prev.map((it) => (it.productId === productId ? { ...it, qty: capped } : it)));
  }

  updateDosage(productId: string, note: string): void {
    this.cart.update((prev) => prev.map((it) => (it.productId === productId ? { ...it, dosageNote: note } : it)));
  }

  toggleDosagePicker(productId: string): void {
    this.openDosageFor.update((cur) => (cur === productId ? null : productId));
  }

  applyDosageSuggestion(productId: string, text: string): void {
    this.updateDosage(productId, text);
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

  removeLine(productId: string): void {
    this.cart.update((prev) => prev.filter((it) => it.productId !== productId));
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
