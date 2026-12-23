import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { COUNTRY_LIST } from '../../core/data/country-profiles';
import { BrandLogosConfig, CountryCode, InvoiceMessagingConfig, StoreSettings } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { DEFAULT_LOGIN_BG } from '../../shared/utils/format';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
} from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-store-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, PageHeaderComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('إعدادات المتجر والنظام', 'Store & System Settings')"
        [subtitle]="
          app.t(
            'اختيار الدولة والعملة والضريبة وبيانات الصيدلية الرسمية وتذييل الفاتورة والنسخ الاحتياطي',
            'Country, currency, VAT, pharmacy profile, receipt settings & backup management'
          )
        "
      />

      <!-- Country & Regional Localization Card -->
      <div [class]="cardCls + ' p-5 sm:p-6 space-y-4'">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 class="text-base font-bold flex items-center gap-2 text-[#191B23] dark:text-[#E1E2ED]">
              <lucide-icon name="Globe" [size]="18" class="text-[#0057D9]" />
              <span>{{ app.t('دولة التشغيل والإعدادات الإقليمية', 'Operating Country & Regional Profile') }}</span>
            </h2>
            <p class="text-xs text-[#737686] mt-0.5">
              {{
                app.t(
                  'عند تغيير الدولة يتم تحديث العملة ونسبة الضريبة والجهة التنظيمية وطرق الدفع والفاتورة تلقائياً في النظام بالكامل.',
                  'Switching country immediately updates currency, VAT rate, authority labels, payment methods, and receipt compliance app-wide.'
                )
              }}
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          @for (c of countries; track c.code) {
            <button
              type="button"
              (click)="selectCountry(c.code)"
              class="text-start p-4 rounded-xl border-2 transition-colors cursor-pointer flex flex-col gap-3"
              [class]="
                app.state().storeSettings.country === c.code
                  ? 'border-[#0057D9] bg-[#0057D9]/[0.05] dark:bg-[#0057D9]/15'
                  : 'border-[#DFE2F3] dark:border-[#272C3B] hover:border-[#0057D9]/40 bg-white dark:bg-[#161B26]'
              "
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-3 min-w-0">
                  <span class="text-3xl leading-none select-none">{{ c.flag }}</span>
                  <div class="min-w-0">
                    <div class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">
                      {{ app.t(c.nameAr, c.nameEn) }}
                    </div>
                    <div class="text-xs text-[#737686] font-data mt-0.5">
                      {{ c.currencyAr }} / {{ c.currencyEn }} · {{ c.phoneCode }}
                    </div>
                  </div>
                </div>
                @if (app.state().storeSettings.country === c.code) {
                  <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0057D9] text-white text-[11px] font-bold shrink-0">
                    <lucide-icon name="CheckCircle2" [size]="13" />
                    {{ app.t('مفعّلة', 'Active') }}
                  </span>
                }
              </div>

              <div class="grid grid-cols-2 gap-2 pt-2 border-t border-[#EDEDF8] dark:border-[#272C3B] text-[11px]">
                <div>
                  <div class="text-[#737686]">{{ app.t('ضريبة القيمة المضافة', 'VAT Rate') }}</div>
                  <div class="font-bold font-data text-[#191B23] dark:text-[#E1E2ED]">{{ c.vatRate }}%</div>
                </div>
                <div>
                  <div class="text-[#737686]">{{ app.t('الجهة الرقابية', 'Authority') }}</div>
                  <div class="font-semibold text-[#191B23] dark:text-[#E1E2ED] truncate">
                    {{ app.t(c.trackingSystemAr, c.trackingSystemEn) }}
                  </div>
                </div>
                <div class="col-span-2">
                  <div class="text-[#737686]">{{ app.t('نظام الفوترة الإلكترونية', 'E-Invoicing') }}</div>
                  <div class="font-semibold text-[#0057D9] dark:text-[#60A5FA] truncate">
                    {{ app.t(c.eInvoiceLabelAr, c.eInvoiceLabelEn) }}
                  </div>
                </div>
              </div>
            </button>
          }
        </div>
      </div>

      <!-- Store Profile Form -->
      <form (ngSubmit)="handleSave()" [class]="cardCls + ' p-5 sm:p-6 space-y-4'">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('اسم المتجر (عربي)', 'Store Name (AR)') }}
            </label>
            <input required name="storeNameAr" [(ngModel)]="form.storeNameAr" [class]="inputCls" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('اسم المتجر (إنجليزي)', 'Store Name (EN)') }}
            </label>
            <input required name="storeNameEn" [(ngModel)]="form.storeNameEn" [class]="inputCls" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('اسم الفرع', 'Branch') }}
            </label>
            <input name="branchName" [(ngModel)]="form.branchName" [class]="inputCls" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('رقم الهاتف', 'Phone') }} ({{ app.countryProfile().phoneCode }})
            </label>
            <input
              name="phone"
              [(ngModel)]="form.phone"
              [placeholder]="app.countryProfile().phonePlaceholder"
              [class]="inputCls + ' font-data'"
            />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t(app.countryProfile().taxNumberLabelAr, app.countryProfile().taxNumberLabelEn) }}
            </label>
            <input
              name="taxNumber"
              [(ngModel)]="form.taxNumber"
              [placeholder]="app.countryProfile().taxNumberPlaceholder"
              [class]="inputCls + ' font-data'"
            />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t(app.countryProfile().licenseLabelAr, app.countryProfile().licenseLabelEn) }}
            </label>
            <input
              name="licenseNumber"
              [(ngModel)]="form.licenseNumber"
              [placeholder]="app.countryProfile().licensePlaceholder"
              [class]="inputCls + ' font-data'"
            />
          </div>
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('العنوان التفصيلي', 'Address') }}
            </label>
            <input name="address" [(ngModel)]="form.address" [class]="inputCls" />
          </div>
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('تذييل الإيصال (عربي)', 'Receipt Footer (AR)') }}
            </label>
            <textarea
              rows="2"
              name="receiptFooterAr"
              [(ngModel)]="form.receiptFooterAr"
              [class]="inputCls"
            ></textarea>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('تنبيه قرب الانتهاء (بالأيام)', 'Near Expiry Alert Threshold (Days)') }}
            </label>
            <input
              type="number"
              min="7"
              max="365"
              name="nearExpiryDaysThreshold"
              [(ngModel)]="form.nearExpiryDaysThreshold"
              [class]="inputCls + ' font-data'"
            />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('تنبيه قرب انتهاء الترخيص (بالأيام)', 'License Expiry Alert (Days)') }}
            </label>
            <input
              type="number"
              min="1"
              max="180"
              name="licenseWarningDays"
              [(ngModel)]="form.licenseWarningDays"
              [class]="inputCls + ' font-data'"
            />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('العملة النشطة', 'Active Currency') }}
            </label>
            <div class="px-3 py-2 text-sm rounded-lg border border-[#DFE2F3] dark:border-[#272C3B] bg-[#F4F6FC] dark:bg-[#0F131D] text-[#191B23] dark:text-[#E1E2ED] font-semibold">
              {{ app.countryProfile().flag }} {{ app.countryProfile().currencyAr }} ({{ app.countryProfile().currencyEn }})
              · {{ app.t('ضريبة', 'VAT') }} {{ app.countryProfile().vatRate }}%
            </div>
          </div>
        </div>
        <div class="pt-2 flex justify-end">
          <button type="submit" [class]="btnPrimaryCls">
            <lucide-icon name="Save" [size]="16" />
            <span>{{ app.t('حفظ الإعدادات', 'Save Settings') }}</span>
          </button>
        </div>
      </form>

      <!-- Return Authorization PIN Setting -->
      <div [class]="cardCls + ' p-5 sm:p-6 space-y-4'">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-base font-bold flex items-center gap-2 text-[#191B23] dark:text-[#E1E2ED]">
              <lucide-icon name="ShieldCheck" [size]="18" class="text-[#0057D9]" />
              <span>{{ app.t('حماية المرتجعات برقم سري', 'Return Authorization PIN') }}</span>
            </h2>
            <p class="text-xs text-[#737686] mt-0.5">
              {{
                app.t(
                  'عند تفعيل هذا الخيار سيُطلب إدخال الرقم السري للمشرف قبل اعتماد أي مرتجع من شاشة البيع.',
                  'When enabled, cashiers must enter the supervisor PIN before completing a return from POS.'
                )
              }}
            </p>
          </div>
          <label class="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-[#DFE2F3] dark:border-[#272C3B] bg-[#F4F6FC] dark:bg-[#0F131D] cursor-pointer shrink-0">
            <input type="checkbox" name="requireReturnPin" [(ngModel)]="form.requireReturnPin" class="w-4 h-4 accent-[#0057D9] cursor-pointer" />
            <span class="text-xs font-bold text-[#191B23] dark:text-[#E1E2ED]">
              {{ app.t('تفعيل طلب الرقم السري', 'Require Return PIN') }}
            </span>
          </label>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('الرقم السري للمرتجعات (PIN)', 'Return PIN Code') }}
            </label>
            <input
              type="text"
              name="returnPin"
              [(ngModel)]="form.returnPin"
              maxlength="8"
              placeholder="1234"
              dir="ltr"
              [class]="inputCls + ' font-data font-bold tracking-widest'"
            />
          </div>
          <div class="flex justify-end">
            <button type="button" (click)="handleSave()" [class]="btnPrimaryCls">
              <lucide-icon name="Save" [size]="16" />
              <span>{{ app.t('حفظ إعداد المرتجعات', 'Save Return PIN') }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- FEFO Expiry Enforcement Setting -->
      <div [class]="cardCls + ' p-5 sm:p-6 space-y-3'">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="space-y-1">
            <h2 class="text-base font-bold flex items-center gap-2 text-[#191B23] dark:text-[#E1E2ED]">
              <lucide-icon name="CalendarClock" [size]="18" class="text-[#0F7A43]" />
              <span>{{ app.t('منع بيع صلاحية أحدث عند وجود تاريخ أقدم (FEFO)', 'Enforce First-Expired First-Out (FEFO)') }}</span>
            </h2>
            <p class="text-xs text-[#737686] leading-relaxed">
              {{
                app.t(
                  'عند التفعيل، يمنع النظام الكاشير من بيع أي تشغيلة ذات تاريخ صلاحية أحدث طالما توجد تشغيلة أقدم متوفرة لنفس الصنف في المخزون. يعمل تلقائياً مع الباركود العادي (يختار الأقدم)، ومع باركود GS1 أو كود التشغيلة (يتحقق مباشرة ويمنع البيع).',
                  'When enabled, cashiers cannot sell a newer expiry batch while an older batch of the same product is in stock. Standard barcodes auto-pick the oldest batch; GS1/composite batch codes are verified strictly.'
                )
              }}
            </p>
          </div>
          <label class="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl border border-[#0F7A43]/35 bg-[#0F7A43]/8 dark:bg-[#0F7A43]/20 cursor-pointer shrink-0">
            <input
              type="checkbox"
              name="enforceFefo"
              [(ngModel)]="form.enforceFefo"
              (ngModelChange)="handleSave()"
              class="w-4 h-4 accent-[#0F7A43] cursor-pointer"
            />
            <span class="text-xs font-bold text-[#0F7A43] dark:text-[#6EE7B7] whitespace-nowrap">
              {{ form.enforceFefo ? app.t('مفعّل (إلزامي)', 'Enabled (Strict)') : app.t('معطّل (اختياري)', 'Disabled') }}
            </span>
          </label>
        </div>
      </div>

      <!-- System Logos Control Center (5 Slots) -->
      <div [class]="cardCls + ' p-5 sm:p-6 space-y-5'">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-base font-bold flex items-center gap-2 text-[#191B23] dark:text-[#E1E2ED]">
              <lucide-icon name="Palette" [size]="18" class="text-[#0057D9]" />
              <span>{{ app.t('التحكم في جميع شعارات النظام', 'System Logos Control Center') }}</span>
            </h2>
            <p class="text-xs text-[#737686] mt-0.5">
              {{
                app.t(
                  'يمكنك تخصيص كل شعار بشكل مستقل (شاشة التحميل، أيقونة المتصفح، القائمة الجانبية، تسجيل الدخول، الفواتير والتقارير) أو تطبيق شعار واحد على الجميع.',
                  'Customize each logo slot independently (loading screen, browser favicon, sidebar, login screen, reports & invoices) or apply one across all slots.'
                )
              }}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" (click)="masterLogoInput.click()" [class]="btnPrimaryCls + ' text-xs'">
              <lucide-icon name="UploadCloud" [size]="15" />
              <span>{{ app.t('تطبيق شعار واحد للكل', 'Apply One to All') }}</span>
            </button>
            <input
              #masterLogoInput
              type="file"
              accept="image/*"
              class="hidden"
              (change)="handleLogoUpload($event, 'all')"
            />
            <button type="button" (click)="resetAllLogos()" [class]="btnSecondaryCls + ' text-xs'">
              <lucide-icon name="RotateCcw" [size]="14" />
              <span>{{ app.t('استعادة جميع الافتراضيات', 'Reset All') }}</span>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3.5">
          @for (slot of logoSlots; track slot.key) {
            <div class="rounded-xl border border-[#DFE2F3] dark:border-[#272C3B] bg-[#F8FAFD] dark:bg-[#0F131D] p-3.5 flex flex-col gap-3">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-xs font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">
                    {{ app.t(slot.titleAr, slot.titleEn) }}
                  </div>
                  <div class="text-[10px] text-[#737686] mt-0.5 leading-snug">
                    {{ app.t(slot.hintAr, slot.hintEn) }}
                  </div>
                </div>
                @if (hasCustomLogo(slot.key)) {
                  <span class="px-1.5 py-0.5 rounded bg-[#0057D9]/15 text-[#0057D9] dark:text-[#60A5FA] text-[9px] font-bold shrink-0">
                    {{ app.t('مخصص', 'Custom') }}
                  </span>
                }
              </div>

              <div
                class="h-20 rounded-lg border border-dashed border-[#CBD5E1] dark:border-[#323747] flex items-center justify-center p-2 overflow-hidden"
                [class]="slot.darkPreview ? 'bg-[#061A4D]' : 'bg-white'"
              >
                <img
                  [src]="previewLogo(slot.key)"
                  [alt]="slot.titleEn"
                  class="max-h-full max-w-full object-contain"
                  [class]="slot.key === 'faviconLogo' ? 'w-10 h-10 rounded-md' : ''"
                />
              </div>

              <div class="flex items-center gap-1.5 mt-auto">
                <label class="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-[#0057D9] hover:bg-[#0041A7] text-white text-[11px] font-bold cursor-pointer transition-colors">
                  <lucide-icon name="Upload" [size]="12" />
                  <span>{{ app.t('رفع شعار', 'Upload') }}</span>
                  <input
                    type="file"
                    accept="image/*"
                    class="hidden"
                    (change)="handleLogoUpload($event, slot.key)"
                  />
                </label>
                @if (hasCustomLogo(slot.key)) {
                  <button
                    type="button"
                    (click)="applySlotToAll(slot.key)"
                    class="w-7 h-7 rounded-lg border border-[#0057D9]/30 bg-[#0057D9]/10 text-[#0057D9] dark:text-[#60A5FA] hover:bg-[#0057D9] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    [title]="app.t('تطبيق على جميع المواضع', 'Apply to all slots')"
                  >
                    <lucide-icon name="Copy" [size]="12" />
                  </button>
                  <button
                    type="button"
                    (click)="resetLogoSlot(slot.key)"
                    class="w-7 h-7 rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#737686] hover:text-[#BA1A1A] hover:border-[#BA1A1A]/40 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    [title]="app.t('استعادة الافتراضي', 'Reset default')"
                  >
                    <lucide-icon name="RotateCcw" [size]="12" />
                  </button>
                }
              </div>
            </div>
          }
        </div>
      </div>

      <!-- Login Background Image Setting -->
      <div [class]="cardCls + ' p-5 sm:p-6 space-y-4'">
        <div>
          <h2 class="text-base font-bold flex items-center gap-2 text-[#191B23] dark:text-[#E1E2ED]">
            <lucide-icon name="Image" [size]="16" class="text-[#0057D9]" />
            <span>{{ app.t('خلفية شاشة تسجيل الدخول', 'Login Screen Background') }}</span>
          </h2>
          <p class="text-xs text-[#737686] mt-0.5">
            {{
              app.t(
                'يمكنك رفع صورة صيدليتك من جهازك أو إدخال رابط صورة مباشر أو استعادة الخلفية الافتراضية.',
                'Upload a custom pharmacy photo, paste an image URL, or reset to the default background.'
              )
            }}
          </p>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div
            class="lg:col-span-5 relative aspect-video rounded-xl overflow-hidden border border-[#DFE2F3] dark:border-[#272C3B] bg-[#061A4D]"
          >
            <img
              [src]="previewBgUrl()"
              [alt]="app.t('معاينة خلفية تسجيل الدخول', 'Login background preview')"
              referrerpolicy="no-referrer"
              class="w-full h-full object-cover"
            />
            <div class="absolute inset-0 bg-[#061A4D]/35 flex items-center justify-center">
              <div class="w-16 h-12 rounded-lg bg-white/90 border border-white/40 shadow-md"></div>
            </div>
          </div>

          <div class="lg:col-span-7 space-y-3">
            <div>
              <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
                {{ app.t('رابط الصورة (URL)', 'Image URL') }}
              </label>
              <input
                type="text"
                name="loginBgImage"
                [(ngModel)]="form.loginBgImage"
                placeholder="https://... or assets/..."
                [class]="inputCls + ' font-data text-xs'"
                dir="ltr"
              />
            </div>

            <div class="flex flex-wrap gap-2.5">
              <button type="button" (click)="bgInput.click()" [class]="btnPrimaryCls">
                <lucide-icon name="Upload" [size]="16" />
                <span>{{ app.t('رفع صورة من الجهاز', 'Upload Image') }}</span>
              </button>
              <input
                #bgInput
                type="file"
                accept="image/*"
                class="hidden"
                (change)="handleBgUpload($event)"
              />
              <button type="button" (click)="applyBgUrl()" [class]="btnSecondaryCls">
                <lucide-icon name="Save" [size]="16" />
                <span>{{ app.t('تطبيق الرابط', 'Apply URL') }}</span>
              </button>
              <button type="button" (click)="resetBgDefault()" [class]="btnSecondaryCls">
                <lucide-icon name="RotateCcw" [size]="16" />
                <span>{{ app.t('استعادة الصورة الافتراضية', 'Reset Default') }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Per-Country Invoice Auto-Send (WhatsApp & Email) -->
      <div [class]="cardCls + ' p-5 sm:p-6 space-y-4'">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-base font-bold flex items-center gap-2 text-[#191B23] dark:text-[#E1E2ED]">
              <lucide-icon name="MessageCircle" [size]="18" class="text-[#0F7A43]" />
              <span>{{ app.t('إرسال الفواتير تلقائياً للعملاء (واتساب والبريد الإلكتروني)', 'Auto-Send Invoices (WhatsApp & Email)') }}</span>
            </h2>
            <p class="text-xs text-[#737686] mt-0.5">
              {{
                app.t(
                  'تفعيل أو إيقاف الإرسال التلقائي وتخصيص نص الرسالة بشكل مستقل لكل دولة.',
                  'Enable/disable auto-send and customize invoice templates independently per country.'
                )
              }}
            </p>
          </div>
          <div class="flex items-center gap-1.5 bg-[#F4F6FC] dark:bg-[#0F131D] p-1 rounded-xl border border-[#DFE2F3] dark:border-[#272C3B] shrink-0">
            @for (c of countries; track c.code) {
              <button
                type="button"
                (click)="switchMsgCountry(c.code)"
                class="px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                [class]="msgCountry() === c.code ? 'bg-white dark:bg-[#1D2230] text-[#0057D9] dark:text-[#60A5FA] shadow-sm' : 'text-[#424654] dark:text-[#C3C6D7]'"
              >
                <span>{{ c.flag }}</span>
                <span>{{ app.t(c.code === 'EG' ? 'مصر' : 'السعودية', c.nameEn) }}</span>
              </button>
            }
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label class="p-3.5 rounded-xl border border-[#DFE2F3] dark:border-[#272C3B] bg-[#F4F6FC]/70 dark:bg-[#0F131D]/70 flex items-center justify-between gap-2 cursor-pointer">
            <div>
              <div class="text-xs font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('إرسال عبر واتساب', 'Send via WhatsApp') }}</div>
              <div class="text-[11px] text-[#737686]">{{ app.t('تلقائياً عند إتمام البيع', 'On sale checkout') }}</div>
            </div>
            <input type="checkbox" [(ngModel)]="msgForm.autoSendWhatsapp" class="w-4 h-4 accent-[#0F7A43] cursor-pointer" />
          </label>

          <label class="p-3.5 rounded-xl border border-[#DFE2F3] dark:border-[#272C3B] bg-[#F4F6FC]/70 dark:bg-[#0F131D]/70 flex items-center justify-between gap-2 cursor-pointer">
            <div>
              <div class="text-xs font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('إرسال عبر البريد', 'Send via Email') }}</div>
              <div class="text-[11px] text-[#737686]">{{ app.t('للفواتير المربوطة ببريد', 'When email is provided') }}</div>
            </div>
            <input type="checkbox" [(ngModel)]="msgForm.autoSendEmail" class="w-4 h-4 accent-[#0057D9] cursor-pointer" />
          </label>

          <div class="p-3.5 rounded-xl border border-[#DFE2F3] dark:border-[#272C3B] bg-[#F4F6FC]/70 dark:bg-[#0F131D]/70">
            <label class="block text-[11px] font-semibold text-[#737686] mb-1">{{ app.t('طريقة إرسال واتساب', 'WhatsApp Dispatch Mode') }}</label>
            <select [(ngModel)]="msgForm.whatsappMode" [class]="inputCls + ' py-1 text-xs'">
              <option value="web">{{ app.t('رابط مباشر (واتساب ويب / التطبيق)', 'Direct Link (WhatsApp Web)') }}</option>
              <option value="api">{{ app.t('بوابة الربط السحابي (Cloud API)', 'Cloud API Gateway') }}</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('قالب رسالة واتساب', 'WhatsApp Message Template') }}
            </label>
            <textarea rows="3" [(ngModel)]="msgForm.whatsappTemplateAr" [class]="inputCls + ' text-xs'"></textarea>
          </div>
          <div class="space-y-2.5">
            <div>
              <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
                {{ app.t('عنوان البريد الإلكتروني', 'Email Subject') }}
              </label>
              <input [(ngModel)]="msgForm.emailSubjectAr" [class]="inputCls + ' text-xs'" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
                {{ app.t('نص رسالة البريد الإلكتروني', 'Email Body Template') }}
              </label>
              <textarea rows="2" [(ngModel)]="msgForm.emailTemplateAr" [class]="inputCls + ' text-xs'"></textarea>
            </div>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#EDEDF8] dark:border-[#272C3B]">
          <span class="text-[11px] text-[#737686] font-data" dir="ltr">
            {{ '{store}' }} · {{ '{invoice}' }} · {{ '{customer}' }} · {{ '{total}' }} · {{ '{currency}' }} · {{ '{date}' }}
          </span>
          <div class="flex flex-wrap gap-2">
            <button type="button" (click)="app.navigate('integrations')" [class]="btnSecondaryCls">
              <lucide-icon name="Plug" [size]="15" />
              <span>{{ app.t('إعداد مفاتيح الربط', 'API Gateways') }}</span>
            </button>
            <button type="button" (click)="saveMsgSettings()" [class]="btnPrimaryCls">
              <lucide-icon name="Save" [size]="15" />
              <span>{{ app.t('حفظ إعدادات الإرسال', 'Save Messaging') }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Quick Links to Data Import, Accounting, Integrations, Backup, Print Templates & Activation -->
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <button
          type="button"
          (click)="app.navigate('data-import')"
          [class]="cardCls + ' p-5 text-start flex items-center justify-between gap-4 hover:border-[#0F7A43]/50 transition-colors cursor-pointer'"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-11 h-11 rounded-xl bg-[#0F7A43]/10 text-[#0F7A43] dark:bg-[#0F7A43]/25 dark:text-[#6EE7B7] flex items-center justify-center shrink-0">
              <lucide-icon name="FileSpreadsheet" [size]="20" />
            </div>
            <div class="min-w-0">
              <div class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('استيراد البيانات ونقل الأصناف', 'Data Import & Migration') }}</div>
              <div class="text-xs text-[#737686] truncate">{{ app.t('قوالب Excel و CSV ومطابقة الأعمدة من أي برنامج قديم', 'Excel/CSV templates & column mapping') }}</div>
            </div>
          </div>
          <lucide-icon [name]="app.lang() === 'ar' ? 'ChevronLeft' : 'ChevronRight'" [size]="18" class="text-[#737686] shrink-0" />
        </button>

        <button
          type="button"
          (click)="app.navigate('accounting')"
          [class]="cardCls + ' p-5 text-start flex items-center justify-between gap-4 hover:border-[#0057D9]/50 transition-colors cursor-pointer'"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-11 h-11 rounded-xl bg-[#0057D9]/10 text-[#0057D9] dark:bg-[#0057D9]/25 dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <lucide-icon name="Scale" [size]="20" />
            </div>
            <div class="min-w-0">
              <div class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('الحسابات والأرباح', 'Accounting & P&L') }}</div>
              <div class="text-xs text-[#737686] truncate">{{ app.t('المصروفات، الإيرادات الأخرى، الرواتب، الإهلاكات', 'Expenses, revenues, payroll & depreciation') }}</div>
            </div>
          </div>
          <lucide-icon [name]="app.lang() === 'ar' ? 'ChevronLeft' : 'ChevronRight'" [size]="18" class="text-[#737686] shrink-0" />
        </button>

        <button
          type="button"
          (click)="app.navigate('print-templates')"
          [class]="cardCls + ' p-5 text-start flex items-center justify-between gap-4 hover:border-[#0057D9]/50 transition-colors cursor-pointer'"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-11 h-11 rounded-xl bg-[#0057D9]/10 text-[#0057D9] dark:bg-[#0057D9]/25 dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <lucide-icon name="Printer" [size]="20" />
            </div>
            <div class="min-w-0">
              <div class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('قوالب الطباعة والتقارير', 'Print & Reports') }}</div>
              <div class="text-xs text-[#737686] truncate">{{ app.t('تعديل الفاتورة الحرارية، A4، التقارير، الباركود', 'Customize receipt, A4, reports, labels') }}</div>
            </div>
          </div>
          <lucide-icon [name]="app.lang() === 'ar' ? 'ChevronLeft' : 'ChevronRight'" [size]="18" class="text-[#737686] shrink-0" />
        </button>

        <button
          type="button"
          (click)="app.navigate('activation')"
          [class]="cardCls + ' p-5 text-start flex items-center justify-between gap-4 hover:border-[#D97706]/50 transition-colors cursor-pointer'"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-11 h-11 rounded-xl bg-[#D97706]/10 text-[#B45309] dark:bg-[#D97706]/25 dark:text-[#FCD34D] flex items-center justify-center shrink-0">
              <lucide-icon name="Key" [size]="20" />
            </div>
            <div class="min-w-0">
              <div class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('التفعيل', 'Activation') }}</div>
              <div class="text-xs text-[#737686] truncate">
                {{ app.t('متبقي ' + app.licenseDaysLeft() + ' يوم على الاشتراك', app.licenseDaysLeft() + ' days remaining') }}
              </div>
            </div>
          </div>
          <lucide-icon [name]="app.lang() === 'ar' ? 'ChevronLeft' : 'ChevronRight'" [size]="18" class="text-[#737686] shrink-0" />
        </button>

        <button
          type="button"
          (click)="app.navigate('integrations')"
          [class]="cardCls + ' p-5 text-start flex items-center justify-between gap-4 hover:border-[#0057D9]/50 transition-colors cursor-pointer'"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-11 h-11 rounded-xl bg-[#0057D9]/10 text-[#0057D9] dark:bg-[#0057D9]/25 dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <lucide-icon name="Plug" [size]="20" />
            </div>
            <div class="min-w-0">
              <div class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('بوابة التكاملات وواجهات الربط', 'API & Payment Integrations') }}</div>
              <div class="text-xs text-[#737686] truncate">{{ app.t('باي موب، فوري، مُيسّر، هيئة الزكاة، هيئة الدواء، واتساب', 'Paymob, Fawry, Moyasar, ZATCA, EDA, WhatsApp') }}</div>
            </div>
          </div>
          <lucide-icon [name]="app.lang() === 'ar' ? 'ChevronLeft' : 'ChevronRight'" [size]="18" class="text-[#737686] shrink-0" />
        </button>

        <button
          type="button"
          (click)="app.navigate('backup')"
          [class]="cardCls + ' p-5 text-start flex items-center justify-between gap-4 hover:border-[#0F7A43]/50 transition-colors cursor-pointer'"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-11 h-11 rounded-xl bg-[#0F7A43]/10 text-[#0F7A43] dark:bg-[#0F7A43]/25 dark:text-[#6EE7B7] flex items-center justify-center shrink-0">
              <lucide-icon name="Database" [size]="20" />
            </div>
            <div class="min-w-0">
              <div class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ app.t('النسخ الاحتياطي التلقائي والاستعادة', 'Automatic Backup & Recovery') }}</div>
              <div class="text-xs text-[#737686] truncate">{{ app.t('جدولة وقت النسخ التلقائي وسجل النسخ المحفوظة', 'Schedule run time & manage backup history') }}</div>
            </div>
          </div>
          <lucide-icon [name]="app.lang() === 'ar' ? 'ChevronLeft' : 'ChevronRight'" [size]="18" class="text-[#737686] shrink-0" />
        </button>
      </div>
    </div>
  `,
})
export class StoreSettingsComponent implements OnInit {
  readonly app = inject(AppStateService);
  readonly countries = COUNTRY_LIST;

  form: StoreSettings = { ...this.app.state().storeSettings };
  readonly msgCountry = signal<CountryCode>(this.app.state().storeSettings.country || 'EG');
  msgForm: InvoiceMessagingConfig = { ...this.app.state().invoiceMessaging[this.app.state().storeSettings.country || 'EG'] };

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly btnDangerCls = btnDangerCls;

  readonly logoSlots: Array<{
    key: keyof BrandLogosConfig;
    titleAr: string;
    titleEn: string;
    hintAr: string;
    hintEn: string;
    darkPreview?: boolean;
  }> = [
    { key: 'loadingLogo', titleAr: 'شاشة التحميل', titleEn: 'Loading Screen', hintAr: 'يظهر عند التنقل بين الشاشات', hintEn: 'Shown on screen load', darkPreview: true },
    { key: 'faviconLogo', titleAr: 'أيقونة المتصفح', titleEn: 'Favicon', hintAr: 'أيقونة تبويب المتصفح', hintEn: 'Browser tab icon' },
    { key: 'sidebarLogo', titleAr: 'القائمة الجانبية', titleEn: 'Sidebar', hintAr: 'أعلى القائمة الجانبية', hintEn: 'Top of sidebar', darkPreview: true },
    { key: 'loginLogo', titleAr: 'شاشة تسجيل الدخول', titleEn: 'Login Screen', hintAr: 'أعلى نموذج الدخول', hintEn: 'Above login form' },
    { key: 'printLogo', titleAr: 'الفواتير والتقارير', titleEn: 'Reports & Invoices', hintAr: 'في الطباعة والإيصالات وPDF', hintEn: 'Thermal, A4 & reports' },
  ];

  ngOnInit(): void {
    const st = this.app.state().storeSettings;
    this.form = {
      ...st,
      returnPin: st.returnPin || '1234',
      requireReturnPin: !!st.requireReturnPin,
      licenseWarningDays: st.licenseWarningDays ?? 30,
      enforceFefo: st.enforceFefo !== false,
    };
    const code = st.country || 'EG';
    this.msgCountry.set(code);
    this.msgForm = { ...this.app.state().invoiceMessaging[code] };
  }

  selectCountry(code: CountryCode): void {
    this.app.switchCountry(code);
    this.form = { ...this.app.state().storeSettings };
    this.msgCountry.set(code);
    this.msgForm = { ...this.app.state().invoiceMessaging[code] };
  }

  switchMsgCountry(code: CountryCode): void {
    this.msgCountry.set(code);
    this.msgForm = { ...this.app.state().invoiceMessaging[code] };
  }

  saveMsgSettings(): void {
    this.app.saveInvoiceMessaging(this.msgCountry(), { ...this.msgForm });
  }

  previewBgUrl(): string {
    const bg = this.form.loginBgImage;
    if (bg && !bg.includes('pharmacy_login_bg_1797762198108.jpg')) {
      return bg;
    }
    return DEFAULT_LOGIN_BG;
  }

  handleSave(): void {
    this.form.nearExpiryDaysThreshold = Number(this.form.nearExpiryDaysThreshold) || 45;
    this.form.licenseWarningDays = Math.max(1, Number(this.form.licenseWarningDays) || 30);
    this.app.saveStoreSettings({ ...this.form });
  }

  hasCustomLogo(slot: keyof BrandLogosConfig): boolean {
    return Boolean(this.app.state().storeSettings?.logos?.[slot]);
  }

  previewLogo(slot: keyof BrandLogosConfig): string {
    return this.app.brandingLogos()[slot];
  }

  handleLogoUpload(event: Event, target: keyof BrandLogosConfig | 'all'): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.app.notify(this.app.t('يرجى اختيار ملف صورة صالح', 'Please select a valid image file'), 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = target === 'faviconLogo' ? 128 : 420;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/png', 0.9);
        if (target === 'all') {
          this.app.updateBrandLogos({
            loadingLogo: dataUrl,
            faviconLogo: dataUrl,
            sidebarLogo: dataUrl,
            loginLogo: dataUrl,
            printLogo: dataUrl,
          });
        } else {
          this.app.updateBrandLogos({ [target]: dataUrl });
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  applySlotToAll(slot: keyof BrandLogosConfig): void {
    const val = this.app.state().storeSettings?.logos?.[slot];
    if (!val) return;
    this.app.updateBrandLogos({
      loadingLogo: val,
      faviconLogo: val,
      sidebarLogo: val,
      loginLogo: val,
      printLogo: val,
    });
  }

  resetLogoSlot(slot: keyof BrandLogosConfig): void {
    this.app.updateBrandLogos({ [slot]: undefined });
  }

  resetAllLogos(): void {
    this.app.resetBrandLogos();
  }

  handleBgUpload(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.app.notify(
        this.app.t('يرجى اختيار ملف صورة صالح', 'Please select a valid image file'),
        'warning'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1600;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          this.form = { ...this.form, loginBgImage: dataUrl };
          this.app.saveStoreSettings({ loginBgImage: dataUrl });
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  applyBgUrl(): void {
    const url = this.form.loginBgImage?.trim() || DEFAULT_LOGIN_BG;
    this.form = { ...this.form, loginBgImage: url };
    this.app.saveStoreSettings({ loginBgImage: url });
  }

  resetBgDefault(): void {
    this.form = { ...this.form, loginBgImage: DEFAULT_LOGIN_BG };
    this.app.saveStoreSettings({ loginBgImage: DEFAULT_LOGIN_BG });
  }
}
