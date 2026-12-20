import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { COUNTRY_LIST } from '../../core/data/country-profiles';
import { ApiIntegrationConfig, CountryCode, IntegrationCategory } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
} from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-integrations',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, ModalComponent, PageHeaderComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('بوابة التكاملات وواجهات الربط', 'API & Payment Integrations')"
        [subtitle]="
          app.t(
            'إعداد مفاتيح الربط وبوابات الدفع الإلكتروني والفوترة الضريبية والتتبع الدوائي والمراسلات لكل دولة بشكل مستقل',
            'Configure payment gateways, e-invoicing, regulatory tracking, messaging, and cloud APIs per country'
          )
        "
      >
        <div actions class="flex flex-wrap items-center gap-2">
          <button type="button" (click)="openAddModal()" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة تكامل جديد', 'Add Integration') }}</span>
          </button>
          <button type="button" (click)="app.navigate('store-settings')" [class]="btnSecondaryCls">
            <lucide-icon name="Settings" [size]="15" />
            <span>{{ app.t('إعدادات الدولة والإرسال', 'Country & Messaging') }}</span>
          </button>
        </div>
      </app-page-header>

      <!-- Country Switcher Tabs -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        @for (c of countries; track c.code) {
          <button
            type="button"
            (click)="selectedCountry.set(c.code)"
            class="p-4 rounded-xl border-2 text-start transition-colors cursor-pointer flex items-center justify-between gap-3"
            [class]="
              selectedCountry() === c.code
                ? 'border-[#0057D9] bg-[#0057D9]/[0.05] dark:bg-[#0057D9]/15'
                : 'border-[#DFE2F3] dark:border-[#272C3B] bg-white dark:bg-[#161B26] hover:border-[#0057D9]/40'
            "
          >
            <div class="flex items-center gap-3 min-w-0">
              <span class="text-3xl leading-none select-none">{{ c.flag }}</span>
              <div class="min-w-0">
                <div class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">
                  {{ app.t('واجهات ربط ' + c.nameAr, c.nameEn + ' Integrations') }}
                </div>
                <div class="text-[11px] text-[#737686] mt-0.5 truncate">
                  {{ app.t(c.eInvoiceLabelAr + ' · ' + c.trackingSystemAr, c.eInvoiceLabelEn + ' · ' + c.trackingSystemEn) }}
                </div>
              </div>
            </div>
            <div class="text-end shrink-0">
              <div class="text-xs font-bold font-data text-[#0057D9] dark:text-[#60A5FA]">
                {{ countEnabled(c.code) }} / {{ countTotal(c.code) }}
              </div>
              <div class="text-[10px] text-[#737686]">{{ app.t('مفعّل', 'enabled') }}</div>
            </div>
          </button>
        }
      </div>

      <!-- Category Filter Tabs -->
      <div class="flex flex-wrap items-center gap-2">
        @for (cat of categories; track cat.id) {
          <button
            type="button"
            (click)="selectedCategory.set(cat.id)"
            class="px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap"
            [class]="
              selectedCategory() === cat.id
                ? 'bg-[#0057D9] text-white border-[#0057D9] shadow-sm'
                : 'bg-white dark:bg-[#161B26] text-[#424654] dark:text-[#C3C6D7] border-[#DFE2F3] dark:border-[#272C3B] hover:border-[#0057D9]/40'
            "
          >
            {{ app.t(cat.labelAr, cat.labelEn) }}
            <span class="ms-1 opacity-75 font-data">({{ countByCategory(cat.id) }})</span>
          </button>
        }
      </div>

      <!-- Security Notice -->
      <div class="p-3.5 rounded-xl bg-[#E4F3FF]/70 dark:bg-[#0057D9]/15 border border-[#0057D9]/20 flex items-start gap-2.5 text-xs text-[#003486] dark:text-[#BFDBFE]">
        <lucide-icon name="Info" [size]="16" class="shrink-0 mt-0.5 text-[#0057D9] dark:text-[#60A5FA]" />
        <p class="leading-relaxed">
          {{
            app.t(
              'جميع مفاتيح الربط هنا منفصلة لكل دولة ومخزّنة محلياً لتهيئة الربط. عند النشر الفعلي على الخادم، يُنصح بتمرير المفاتيح السرية عبر متغيرات البيئة على الخادم الخلفي فقط.',
              'API credentials are isolated per country and stored locally for configuration. In production deployments, keep secret keys strictly inside backend environment variables.'
            )
          }}
        </p>
      </div>

      <!-- Integrations Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        @for (item of filteredList(); track item.id) {
          <div
            [class]="cardCls + ' p-5 flex flex-col justify-between gap-4 transition-colors'"
            [class.ring-1]="item.enabled"
            [class.ring-[#0F7A43]/40]="item.enabled"
          >
            <div class="space-y-3">
              <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  <div
                    class="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                    [class]="categoryBadgeCls(item.category)"
                  >
                    <lucide-icon [name]="item.icon" [size]="20" />
                  </div>
                  <div class="min-w-0">
                    <h3 class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">
                      {{ app.t(item.providerNameAr, item.providerNameEn) }}
                    </h3>
                    <div class="flex items-center gap-1.5 mt-0.5">
                      <span class="text-[10px] font-semibold text-[#737686]">
                        {{ categoryLabel(item.category) }}
                      </span>
                      <span class="text-[#C3C6D7]">·</span>
                      <span
                        class="text-[10px] font-bold"
                        [class]="item.environment === 'live' ? 'text-[#0F7A43] dark:text-[#6EE7B7]' : 'text-[#A14A05] dark:text-[#FCD34D]'"
                      >
                        {{ item.environment === 'live' ? app.t('إنتاج', 'Live') : app.t('تجريبي', 'Sandbox') }}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  (click)="toggleEnabled(item)"
                  [attr.aria-label]="app.t('تفعيل أو تعطيل', 'Toggle enabled')"
                  class="relative w-10 h-6 rounded-full transition-colors cursor-pointer shrink-0"
                  [class]="item.enabled ? 'bg-[#0F7A43]' : 'bg-[#C3C6D7] dark:bg-[#323747]'"
                >
                  <span
                    class="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all"
                    [class]="item.enabled ? 'end-0.5' : 'start-0.5'"
                  ></span>
                </button>
              </div>

              <p class="text-xs text-[#424654] dark:text-[#C3C6D7] leading-relaxed">
                {{ app.t(item.descriptionAr, item.descriptionEn) }}
              </p>

              <!-- Compact Status Row -->
              <div class="p-2.5 rounded-lg bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#EDEDF8] dark:border-[#272C3B] text-[11px] space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[#737686]">{{ app.t('حالة المفتاح', 'Key Status') }}</span>
                  <span
                    class="font-semibold"
                    [class]="item.apiKey ? 'text-[#0F7A43] dark:text-[#6EE7B7]' : 'text-[#A14A05] dark:text-[#FCD34D]'"
                  >
                    {{ item.apiKey ? app.t('تم التهيئة', 'Configured') : app.t('غير مدخل', 'Not Set') }}
                  </span>
                </div>
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[#737686]">{{ app.t('آخر اختبار', 'Last Test') }}</span>
                  @if (item.lastTestedAt) {
                    <span
                      class="font-semibold truncate"
                      [class]="item.lastTestStatus === 'ok' ? 'text-[#0F7A43] dark:text-[#6EE7B7]' : 'text-[#BA1A1A] dark:text-[#FFB4AB]'"
                    >
                      {{ item.lastTestStatus === 'ok' ? app.t('ناجح', 'OK') : app.t('تنبيه', 'Check') }} · {{ item.lastTestedAt }}
                    </span>
                  } @else {
                    <span class="text-[#737686]">{{ app.t('لم يتم بعد', 'Not tested') }}</span>
                  }
                </div>
              </div>
            </div>

            <div class="flex items-center gap-2 pt-2 border-t border-[#EDEDF8] dark:border-[#272C3B]">
              <button
                type="button"
                (click)="openEditor(item)"
                [class]="btnPrimaryCls + ' flex-1 py-2 text-xs'"
              >
                <lucide-icon name="KeyRound" [size]="14" />
                <span>{{ app.t('إعداد المفاتيح', 'Configure') }}</span>
              </button>
              <button
                type="button"
                (click)="runTest(item.id)"
                [class]="btnSecondaryCls + ' py-2 px-3 text-xs'"
                [title]="app.t('اختبار الاتصال', 'Test connection')"
              >
                <lucide-icon name="Zap" [size]="14" />
                <span>{{ app.t('اختبار', 'Test') }}</span>
              </button>
              <button
                type="button"
                (click)="confirmDelete.set(item)"
                [class]="btnDangerCls + ' py-2 px-2.5 text-xs'"
                [title]="app.t('حذف التكامل', 'Delete integration')"
              >
                <lucide-icon name="Trash2" [size]="14" />
              </button>
            </div>
          </div>
        }
      </div>

      <!-- Integration Config Modal -->
      <app-modal
        [open]="!!editing()"
        (closed)="editing.set(null)"
        [title]="editing() ? app.t(editing()!.providerNameAr, editing()!.providerNameEn) : ''"
        [subtitle]="
          editing()
            ? (editing()!.country === 'SA' ? '🇸🇦 ' + app.t('المملكة العربية السعودية', 'Saudi Arabia') : '🇪🇬 ' + app.t('جمهورية مصر العربية', 'Egypt'))
            : ''
        "
        size="md"
      >
        @if (editing(); as draft) {
          <form id="int-form" (ngSubmit)="saveDraft()" class="space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="p-3 rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between">
                <span class="text-xs font-semibold text-[#191B23] dark:text-[#E1E2ED]">
                  {{ app.t('تفعيل التكامل', 'Enable Integration') }}
                </span>
                <input type="checkbox" name="enabled" [(ngModel)]="draft.enabled" class="w-4 h-4 accent-[#0057D9] cursor-pointer" />
              </div>
              <div>
                <select name="environment" [(ngModel)]="draft.environment" [class]="inputCls + ' h-full'">
                  <option value="sandbox">{{ app.t('بيئة تجريبية (Sandbox)', 'Sandbox Environment') }}</option>
                  <option value="live">{{ app.t('بيئة الإنتاج الفعلي (Live)', 'Live Production') }}</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
                {{ app.t('رابط الخدمة الأساسي (Base URL)', 'Base URL') }}
              </label>
              <input name="baseUrl" [(ngModel)]="draft.baseUrl" dir="ltr" [class]="inputCls + ' font-data text-xs'" />
            </div>

            <div>
              <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
                {{ app.t('مفتاح الربط (API Key / Token)', 'API Key / Token') }}
              </label>
              <div class="relative">
                <input
                  [type]="showSecrets() ? 'text' : 'password'"
                  name="apiKey"
                  [(ngModel)]="draft.apiKey"
                  dir="ltr"
                  [placeholder]="app.t('أدخل مفتاح الربط الخاص بالخدمة...', 'Enter provider API key...')"
                  [class]="inputCls + ' pe-10 font-data text-xs'"
                />
                <button
                  type="button"
                  (click)="showSecrets.set(!showSecrets())"
                  class="absolute inset-y-0 end-0 flex items-center pe-3 text-[#737686] hover:text-[#191B23] dark:hover:text-white cursor-pointer"
                >
                  <lucide-icon [name]="showSecrets() ? 'EyeOff' : 'Eye'" [size]="15" />
                </button>
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
                {{ app.t('المفتاح السري (Secret Key)', 'API Secret') }}
              </label>
              <input
                [type]="showSecrets() ? 'text' : 'password'"
                name="apiSecret"
                [(ngModel)]="draft.apiSecret"
                dir="ltr"
                [placeholder]="app.t('أدخل المفتاح السري أو التوقيع...', 'Enter secret key...')"
                [class]="inputCls + ' font-data text-xs'"
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              @if (draft.merchantId !== undefined) {
                <div>
                  <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
                    {{ app.t('معرّف التاجر / المجلد (Merchant / Bucket ID)', 'Merchant / ID') }}
                  </label>
                  <input name="merchantId" [(ngModel)]="draft.merchantId" dir="ltr" [class]="inputCls + ' font-data text-xs'" />
                </div>
              }
              @if (draft.senderId !== undefined) {
                <div>
                  <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
                    {{ app.t('معرّف المرسل / الرقم / البريد', 'Sender ID / Phone / Email') }}
                  </label>
                  <input name="senderId" [(ngModel)]="draft.senderId" dir="ltr" [class]="inputCls + ' font-data text-xs'" />
                </div>
              }
            </div>

            @if (draft.webhookUrl) {
              <div>
                <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
                  {{ app.t('رابط استقبال الإشعارات (Webhook Endpoint)', 'Webhook Callback URL') }}
                </label>
                <div class="flex gap-2">
                  <input [value]="draft.webhookUrl" readonly dir="ltr" [class]="inputCls + ' font-data text-xs bg-[#F4F6FC] dark:bg-[#0F131D]'" />
                  <button type="button" (click)="copyText(draft.webhookUrl!)" [class]="btnSecondaryCls + ' px-3 shrink-0'">
                    <lucide-icon name="Copy" [size]="15" />
                  </button>
                </div>
              </div>
            }

            @if (draft.lastTestMessage) {
              <div
                class="p-3 rounded-lg text-xs font-medium flex items-center gap-2"
                [class]="
                  draft.lastTestStatus === 'ok'
                    ? 'bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7]'
                    : 'bg-[#BA1A1A]/10 text-[#BA1A1A] dark:text-[#FFB4AB]'
                "
              >
                <lucide-icon [name]="draft.lastTestStatus === 'ok' ? 'CheckCircle2' : 'AlertTriangle'" [size]="15" />
                <span>{{ draft.lastTestMessage }}</span>
              </div>
            }
          </form>
        }
        <div footer class="flex items-center justify-between gap-2 w-full">
          <button
            type="button"
            (click)="testDraft()"
            [class]="btnSecondaryCls"
          >
            <lucide-icon name="Zap" [size]="15" />
            <span>{{ app.t('حفظ واختبار الاتصال', 'Save & Test') }}</span>
          </button>
          <div class="flex items-center gap-2">
            <button type="button" (click)="editing.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
            <button type="submit" form="int-form" [class]="btnPrimaryCls">
              <lucide-icon name="Save" [size]="15" />
              <span>{{ app.t('حفظ التغييرات', 'Save') }}</span>
            </button>
          </div>
        </div>
      </app-modal>
      <!-- Add New Integration Modal (Egypt / Saudi / Both) -->
      <app-modal
        [open]="addOpen()"
        (closed)="addOpen.set(false)"
        [title]="app.t('إضافة واجهة ربط جديدة', 'Add New API Integration')"
        [subtitle]="app.t('أضف بوابة دفع أو خدمة مراسلة أو ربط حكومي لمصر أو السعودية أو كلتا الدولتين', 'Add a payment gateway, messaging service, or custom API for Egypt, Saudi Arabia, or both')"
        size="md"
      >
        <form id="add-int-form" (ngSubmit)="submitNew()" class="space-y-4">
          <!-- Country Scope Selector -->
          <div>
            <label class="block text-xs font-semibold mb-1.5 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('نطاق الدولة', 'Target Country') }}
            </label>
            <div class="grid grid-cols-3 gap-2">
              <button
                type="button"
                (click)="newScope.set('EG')"
                class="py-2 px-2 rounded-xl border-2 text-xs font-bold cursor-pointer transition-colors"
                [class]="newScope() === 'EG' ? 'border-[#0057D9] bg-[#0057D9]/10 text-[#0057D9] dark:text-[#60A5FA]' : 'border-[#DFE2F3] dark:border-[#272C3B] text-[#424654] dark:text-[#C3C6D7]'"
              >
                🇪🇬 {{ app.t('مصر فقط', 'Egypt Only') }}
              </button>
              <button
                type="button"
                (click)="newScope.set('SA')"
                class="py-2 px-2 rounded-xl border-2 text-xs font-bold cursor-pointer transition-colors"
                [class]="newScope() === 'SA' ? 'border-[#0057D9] bg-[#0057D9]/10 text-[#0057D9] dark:text-[#60A5FA]' : 'border-[#DFE2F3] dark:border-[#272C3B] text-[#424654] dark:text-[#C3C6D7]'"
              >
                🇸🇦 {{ app.t('السعودية فقط', 'Saudi Only') }}
              </button>
              <button
                type="button"
                (click)="newScope.set('BOTH')"
                class="py-2 px-2 rounded-xl border-2 text-xs font-bold cursor-pointer transition-colors"
                [class]="newScope() === 'BOTH' ? 'border-[#0F7A43] bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7]' : 'border-[#DFE2F3] dark:border-[#272C3B] text-[#424654] dark:text-[#C3C6D7]'"
              >
                🌍 {{ app.t('كلتا الدولتين', 'Both') }}
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('اسم الخدمة (عربي)', 'Provider Name (AR)') }}</label>
              <input required name="pNameAr" [(ngModel)]="newForm.providerNameAr" [placeholder]="app.t('مثال: تابي للتقسيط', 'e.g. Tabby')" [class]="inputCls" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('اسم الخدمة (إنجليزي)', 'Provider Name (EN)') }}</label>
              <input required name="pNameEn" [(ngModel)]="newForm.providerNameEn" placeholder="Tabby Payments" dir="ltr" [class]="inputCls" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('رمز المزوّد', 'Provider Code') }}</label>
              <input required name="pCode" [(ngModel)]="newForm.providerCode" placeholder="TABBY" dir="ltr" [class]="inputCls + ' font-data uppercase'" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('التصنيف', 'Category') }}</label>
              <select name="pCat" [(ngModel)]="newForm.category" [class]="inputCls">
                <option value="payment">{{ app.t('الدفع الإلكتروني', 'Payments') }}</option>
                <option value="einvoice">{{ app.t('الفوترة الإلكترونية', 'E-Invoicing') }}</option>
                <option value="regulatory">{{ app.t('التتبع الدوائي', 'Regulatory') }}</option>
                <option value="messaging">{{ app.t('الرسائل والواتساب', 'Messaging') }}</option>
                <option value="cloud">{{ app.t('التخزين السحابي', 'Cloud Storage') }}</option>
              </select>
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('الوصف المختصر', 'Short Description') }}</label>
            <input name="pDesc" [(ngModel)]="newForm.descriptionAr" [placeholder]="app.t('وظيفة هذا التكامل داخل الصيدلية...', 'What this integration does...')" [class]="inputCls" />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('رابط الخدمة (Base URL)', 'Base URL') }}</label>
              <input required name="pUrl" [(ngModel)]="newForm.baseUrl" placeholder="https://api.provider.com/v1" dir="ltr" [class]="inputCls + ' font-data text-xs'" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('البيئة', 'Environment') }}</label>
              <select name="pEnv" [(ngModel)]="newForm.environment" [class]="inputCls">
                <option value="sandbox">{{ app.t('تجريبي (Sandbox)', 'Sandbox') }}</option>
                <option value="live">{{ app.t('إنتاج فعلي (Live)', 'Live') }}</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('مفتاح الربط (API Key)', 'API Key') }}</label>
              <input type="password" name="pKey" [(ngModel)]="newForm.apiKey" dir="ltr" [placeholder]="app.t('اختياري الآن', 'Optional now')" [class]="inputCls + ' font-data text-xs'" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('المفتاح السري (Secret)', 'API Secret') }}</label>
              <input type="password" name="pSec" [(ngModel)]="newForm.apiSecret" dir="ltr" [placeholder]="app.t('اختياري الآن', 'Optional now')" [class]="inputCls + ' font-data text-xs'" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('معرّف التاجر (Merchant ID)', 'Merchant ID') }}</label>
              <input name="pMerch" [(ngModel)]="newForm.merchantId" dir="ltr" [class]="inputCls + ' font-data text-xs'" />
            </div>
            <label class="p-3 rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between cursor-pointer self-end">
              <span class="text-xs font-semibold">{{ app.t('تفعيل فور الإضافة', 'Enable immediately') }}</span>
              <input type="checkbox" name="pEn" [(ngModel)]="newForm.enabled" class="w-4 h-4 accent-[#0F7A43]" />
            </label>
          </div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="addOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="add-int-form" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="15" />
            <span>{{ app.t('إضافة التكامل', 'Add Integration') }}</span>
          </button>
        </div>
      </app-modal>

      <!-- Delete Confirmation Modal -->
      <app-modal
        [open]="!!confirmDelete()"
        (closed)="confirmDelete.set(null)"
        [title]="app.t('تأكيد حذف التكامل', 'Delete Integration')"
        [subtitle]="confirmDelete() ? app.t(confirmDelete()!.providerNameAr, confirmDelete()!.providerNameEn) : ''"
        size="sm"
      >
        <p class="text-xs text-[#424654] dark:text-[#C3C6D7] leading-relaxed">
          {{ app.t('هل أنت متأكد من حذف واجهة الربط هذه؟ يمكنك إضافتها مجدداً في أي وقت.', 'Are you sure you want to remove this integration? You can re-add it anytime.') }}
        </p>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="confirmDelete.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="executeDelete()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class IntegrationsComponent {
  readonly app = inject(AppStateService);
  readonly countries = COUNTRY_LIST;
  readonly selectedCountry = signal<CountryCode>(this.app.state().storeSettings.country || 'EG');
  readonly selectedCategory = signal<'all' | IntegrationCategory>('all');
  readonly editing = signal<ApiIntegrationConfig | null>(null);
  readonly addOpen = signal(false);
  readonly newScope = signal<'EG' | 'SA' | 'BOTH'>('EG');
  readonly confirmDelete = signal<ApiIntegrationConfig | null>(null);
  readonly showSecrets = signal(false);

  newForm = this.emptyDraft();

  readonly categories: Array<{ id: 'all' | IntegrationCategory; labelAr: string; labelEn: string }> = [
    { id: 'all', labelAr: 'الكل', labelEn: 'All' },
    { id: 'payment', labelAr: 'الدفع الإلكتروني', labelEn: 'Payments' },
    { id: 'einvoice', labelAr: 'الفوترة الإلكترونية', labelEn: 'E-Invoicing' },
    { id: 'regulatory', labelAr: 'التتبع الدوائي', labelEn: 'Regulatory' },
    { id: 'messaging', labelAr: 'الرسائل والواتساب', labelEn: 'Messaging' },
    { id: 'cloud', labelAr: 'التخزين السحابي', labelEn: 'Cloud Storage' },
  ];

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly btnDangerCls = btnDangerCls;

  private emptyDraft() {
    return {
      providerNameAr: '',
      providerNameEn: '',
      providerCode: '',
      category: 'payment' as IntegrationCategory,
      descriptionAr: '',
      baseUrl: '',
      environment: 'sandbox' as 'sandbox' | 'live',
      apiKey: '',
      apiSecret: '',
      merchantId: '',
      enabled: true,
    };
  }

  openAddModal(): void {
    this.newForm = this.emptyDraft();
    this.newScope.set(this.selectedCountry());
    this.addOpen.set(true);
  }

  private iconForCategory(cat: IntegrationCategory): string {
    switch (cat) {
      case 'payment': return 'CreditCard';
      case 'einvoice': return 'ReceiptText';
      case 'regulatory': return 'Radar';
      case 'messaging': return 'MessageCircle';
      default: return 'HardDrive';
    }
  }

  submitNew(): void {
    if (!this.newForm.providerNameAr.trim() || !this.newForm.baseUrl.trim()) return;
    const scope = this.newScope();
    const country: CountryCode = scope === 'SA' ? 'SA' : 'EG';
    this.app.addIntegration(
      {
        country,
        category: this.newForm.category,
        providerCode: (this.newForm.providerCode || this.newForm.providerNameEn || 'CUSTOM').trim(),
        providerNameAr: this.newForm.providerNameAr.trim(),
        providerNameEn: (this.newForm.providerNameEn || this.newForm.providerNameAr).trim(),
        descriptionAr: this.newForm.descriptionAr.trim() || 'واجهة ربط مخصصة للصيدلية.',
        descriptionEn: this.newForm.descriptionAr.trim() || 'Custom pharmacy API integration.',
        icon: this.iconForCategory(this.newForm.category),
        enabled: this.newForm.enabled,
        environment: this.newForm.environment,
        baseUrl: this.newForm.baseUrl.trim(),
        apiKey: this.newForm.apiKey.trim(),
        apiSecret: this.newForm.apiSecret.trim(),
        merchantId: this.newForm.merchantId.trim(),
        senderId: this.newForm.category === 'messaging' ? '' : undefined,
      },
      scope === 'BOTH'
    );
    this.selectedCategory.set('all');
    if (scope !== 'BOTH') {
      this.selectedCountry.set(country);
    }
    this.addOpen.set(false);
  }

  executeDelete(): void {
    const target = this.confirmDelete();
    if (target) this.app.deleteIntegration(target.id);
    this.confirmDelete.set(null);
  }

  readonly filteredList = computed(() => {
    const c = this.selectedCountry();
    const cat = this.selectedCategory();
    return (this.app.state().integrations || []).filter(
      (it) => it.country === c && (cat === 'all' || it.category === cat)
    );
  });

  countTotal(code: CountryCode): number {
    return (this.app.state().integrations || []).filter((it) => it.country === code).length;
  }

  countEnabled(code: CountryCode): number {
    return (this.app.state().integrations || []).filter((it) => it.country === code && it.enabled).length;
  }

  countByCategory(cat: 'all' | IntegrationCategory): number {
    const c = this.selectedCountry();
    return (this.app.state().integrations || []).filter(
      (it) => it.country === c && (cat === 'all' || it.category === cat)
    ).length;
  }

  categoryLabel(cat: IntegrationCategory): string {
    const found = this.categories.find((x) => x.id === cat);
    return found ? this.app.t(found.labelAr, found.labelEn) : cat;
  }

  categoryBadgeCls(cat: IntegrationCategory): string {
    switch (cat) {
      case 'payment':
        return 'bg-[#0057D9]/10 text-[#0057D9] dark:bg-[#0057D9]/25 dark:text-[#60A5FA]';
      case 'einvoice':
        return 'bg-[#0F7A43]/10 text-[#0F7A43] dark:bg-[#0F7A43]/25 dark:text-[#6EE7B7]';
      case 'regulatory':
        return 'bg-[#BA1A1A]/10 text-[#BA1A1A] dark:bg-[#BA1A1A]/25 dark:text-[#FFB4AB]';
      case 'messaging':
        return 'bg-[#007FB2]/10 text-[#007FB2] dark:bg-[#007FB2]/25 dark:text-[#7DD3FC]';
      default:
        return 'bg-[#424654]/10 text-[#424654] dark:bg-white/10 dark:text-[#E1E2ED]';
    }
  }

  toggleEnabled(item: ApiIntegrationConfig): void {
    this.app.saveIntegration({ ...item, enabled: !item.enabled });
  }

  openEditor(item: ApiIntegrationConfig): void {
    this.showSecrets.set(false);
    this.editing.set({ ...item });
  }

  saveDraft(): void {
    const d = this.editing();
    if (!d) return;
    this.app.saveIntegration(d);
    this.editing.set(null);
  }

  testDraft(): void {
    const d = this.editing();
    if (!d) return;
    this.app.saveIntegration(d);
    this.app.testIntegration(d.id);
    const refreshed = this.app.state().integrations.find((x) => x.id === d.id);
    if (refreshed) this.editing.set({ ...refreshed });
  }

  runTest(id: string): void {
    this.app.testIntegration(id);
  }

  copyText(val: string): void {
    navigator.clipboard?.writeText(val).catch(() => undefined);
    this.app.notify(this.app.t('تم نسخ الرابط', 'URL copied'), 'info');
  }
}
