import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { LicenseClient } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { PrintService } from '../../core/services/print.service';
import { DatePickerComponent } from '../../shared/components/date-picker.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { exportToExcel, todayISO, uid } from '../../shared/utils/format';
import {
  LICENSE_PLAN_META,
  LicensePlan,
  addDaysISO,
  daysUntilISO,
  generateSignedKey,
} from '../../shared/utils/license';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  iconBtnCls,
  iconBtnDangerCls,
  iconBtnEditCls,
  iconBtnSuccessCls,
  iconBtnWarnCls,
  inputCls,
  reqStarCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

const MASTER_PWD_KEY = 'artech_vendor_master_pwd_v1';
const SESSION_KEY = 'artech_vendor_session_ok';
const DEFAULT_MASTER_PWD = 'ARTech@2026';

type StatusTab = 'all' | 'active' | 'trial' | 'expired' | 'suspended';

@Component({
  selector: 'app-vendor-license-console',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, DatePickerComponent, ModalComponent, PaginationComponent],
  template: `
    @if (!unlocked()) {
      <!-- Executive Master Password Gate -->
      <div class="min-h-screen bg-[radial-gradient(circle_at_top_right,#0B2D6E_0%,#041438_45%,#020B1F_100%)] flex items-center justify-center p-4 sm:p-6">
        <div class="w-full max-w-[440px] bg-white dark:bg-[#161B26] rounded-2xl shadow-2xl border border-white/15 overflow-hidden">
          <div class="px-7 pt-8 pb-6 text-center space-y-3 border-b border-[#EDEDF8] dark:border-[#272C3B] bg-[#F8FAFF] dark:bg-[#0F131D]/60">
            <div class="w-16 h-16 mx-auto rounded-2xl bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] p-2 shadow-sm flex items-center justify-center overflow-hidden">
              <img [src]="app.brandingLogos().sidebarLogo" alt="ARTech" class="w-full h-full object-contain" />
            </div>
            <div class="space-y-1">
              <div class="text-[11px] font-bold tracking-widest uppercase text-[#0057D9] dark:text-[#60A5FA]">
                ARTech Licensing
              </div>
              <h1 class="text-xl font-extrabold text-[#061A4D] dark:text-white tracking-tight">
                {{ app.t('لوحة إصدار وإدارة التراخيص', 'License Administration Console') }}
              </h1>
              <p class="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed max-w-[320px] mx-auto">
                {{ app.t('منطقة إدارية خاصة لإصدار مفاتيح التفعيل الموقّعة رقمياً ومتابعة الصيدليات المتعاقدة', 'Private workspace to issue digitally signed keys and manage client pharmacies') }}
              </p>
            </div>
          </div>

          <form (ngSubmit)="unlock()" class="p-7 space-y-4">
            <div>
              <label class="block text-xs font-bold text-[#334155] dark:text-[#CBD5E1] mb-1.5">
                {{ app.t('كلمة مرور المالك', 'Master Password') }}<span [class]="reqStarCls">*</span>
              </label>
              <div class="relative">
                <span class="absolute inset-y-0 start-0 ps-3.5 flex items-center text-[#64748B] pointer-events-none">
                  <lucide-icon name="Lock" [size]="15" />
                </span>
                <input
                  [type]="showPwd() ? 'text' : 'password'"
                  name="masterPwd"
                  [ngModel]="pwdInput()"
                  (ngModelChange)="pwdInput.set($event)"
                  placeholder="••••••••••"
                  dir="ltr"
                  [class]="inputCls + ' ps-10 pe-10 font-data py-2.5'"
                />
                <button
                  type="button"
                  (click)="showPwd.set(!showPwd())"
                  class="absolute inset-y-0 end-0 pe-3 flex items-center text-[#64748B] hover:text-[#0057D9] cursor-pointer"
                >
                  <lucide-icon [name]="showPwd() ? 'EyeOff' : 'Eye'" [size]="16" />
                </button>
              </div>
            </div>

            @if (pwdError()) {
              <div class="px-3.5 py-2.5 rounded-lg border border-[#BA1A1A]/30 bg-[#BA1A1A]/8 text-[#BA1A1A] dark:text-[#FFB4AB] text-xs font-semibold flex items-center gap-2">
                <lucide-icon name="AlertCircle" [size]="15" class="shrink-0" />
                <span>{{ pwdError() }}</span>
              </div>
            }

            <button type="submit" [class]="btnPrimaryCls + ' w-full py-2.5 text-sm'">
              <lucide-icon name="ShieldCheck" [size]="16" />
              <span>{{ app.t('دخول لوحة التراخيص', 'Unlock Console') }}</span>
            </button>

            <button
              type="button"
              (click)="app.navigate('dashboard')"
              class="w-full pt-1 text-center text-xs text-[#64748B] hover:text-[#0057D9] font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <lucide-icon [name]="app.lang() === 'ar' ? 'ArrowRight' : 'ArrowLeft'" [size]="13" />
              <span>{{ app.t('العودة إلى النظام الرئيسي', 'Return to Main App') }}</span>
            </button>
          </form>
        </div>
      </div>
    } @else {
      <!-- Standalone Private Vendor Console -->
      <div class="min-h-screen bg-[#F4F6FC] dark:bg-[#0D1119] text-[#191B23] dark:text-[#E1E2ED]">
        <!-- Crisp Single-Row Top Header -->
        <header class="sticky top-0 z-30 bg-[#041438] text-white border-b border-white/10">
          <div class="max-w-[1480px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-9 h-9 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden">
                <img [src]="app.brandingLogos().sidebarLogo" alt="ARTech" class="w-full h-full object-contain" />
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-2 text-sm sm:text-base font-extrabold leading-tight truncate">
                  <span>ARTech</span>
                  <span class="text-white/35 font-normal">·</span>
                  <span class="truncate">{{ app.t('لوحة التراخيص', 'License Console') }}</span>
                </div>
                <p class="text-[11px] text-[#93C5FD] truncate hidden sm:block">
                  {{ app.t('إصدار مفاتيح التفعيل الموقّعة رقمياً ومتابعة عقود الصيدليات', 'Signed key studio & client subscription registry') }}
                </p>
              </div>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <button
                type="button"
                (click)="openPwdModal()"
                class="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/18 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <lucide-icon name="Lock" [size]="14" />
                <span class="hidden sm:inline">{{ app.t('كلمة المرور', 'Password') }}</span>
              </button>
              <button
                type="button"
                (click)="exportExcel()"
                class="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0F7A43] hover:bg-[#0D6537] text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <lucide-icon name="FileSpreadsheet" [size]="14" />
                <span class="hidden sm:inline">{{ app.t('تصدير Excel', 'Excel') }}</span>
              </button>
              <button
                type="button"
                (click)="lock()"
                class="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-[#BA1A1A] text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <lucide-icon name="LogOut" [size]="14" />
                <span class="hidden sm:inline">{{ app.t('قفل', 'Lock') }}</span>
              </button>
            </div>
          </div>
        </header>

        <main class="max-w-[1480px] mx-auto px-4 sm:px-6 py-6 space-y-6">
          <!-- Executive 4-Column KPI Strip -->
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div [class]="cardCls + ' p-4 sm:p-5 flex items-start justify-between gap-3'">
              <div class="min-w-0 space-y-1">
                <div class="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">{{ app.t('إجمالي العملاء', 'Total Clients') }}</div>
                <div class="font-data tabular-nums text-2xl sm:text-3xl font-extrabold text-[#191B23] dark:text-white leading-none">{{ stats().total }}</div>
                <div class="text-[11px] text-[#737686] dark:text-[#8D90A0] pt-0.5 font-data tabular-nums">
                  {{ stats().branches }} {{ app.t('فرع مُرخّص', 'licensed branches') }}
                </div>
              </div>
              <div class="w-10 h-10 rounded-xl bg-[#0057D9]/10 text-[#0057D9] dark:bg-[#0057D9]/25 dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                <lucide-icon name="Building2" [size]="19" />
              </div>
            </div>

            <div [class]="cardCls + ' p-4 sm:p-5 flex items-start justify-between gap-3'">
              <div class="min-w-0 space-y-1">
                <div class="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">{{ app.t('تراخيص نشطة', 'Active Licenses') }}</div>
                <div class="font-data tabular-nums text-2xl sm:text-3xl font-extrabold text-[#0F7A43] dark:text-[#6EE7B7] leading-none">{{ stats().active }}</div>
                <div class="text-[11px] text-[#737686] dark:text-[#8D90A0] pt-0.5 font-data tabular-nums">
                  {{ stats().activePct }}% {{ app.t('من الإجمالي', 'of portfolio') }}
                </div>
              </div>
              <div class="w-10 h-10 rounded-xl bg-[#0F7A43]/10 text-[#0F7A43] dark:bg-[#0F7A43]/25 dark:text-[#6EE7B7] flex items-center justify-center shrink-0">
                <lucide-icon name="BadgeCheck" [size]="19" />
              </div>
            </div>

            <div [class]="cardCls + ' p-4 sm:p-5 flex items-start justify-between gap-3'">
              <div class="min-w-0 space-y-1">
                <div class="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">{{ app.t('تنتهي خلال 30 يوم', 'Expiring ≤ 30d') }}</div>
                <div [class]="stats().expiringSoon > 0 ? 'font-data tabular-nums text-2xl sm:text-3xl font-extrabold text-[#B45309] dark:text-[#FCD34D] leading-none' : 'font-data tabular-nums text-2xl sm:text-3xl font-extrabold text-[#191B23] dark:text-white leading-none'">
                  {{ stats().expiringSoon }}
                </div>
                <div class="text-[11px] text-[#737686] dark:text-[#8D90A0] pt-0.5">
                  {{ stats().expiringSoon > 0 ? app.t('تحتاج متابعة تجديد', 'Needs renewal follow-up') : app.t('جميع العقود مستقرة', 'All renewals on track') }}
                </div>
              </div>
              <div class="w-10 h-10 rounded-xl bg-[#D97706]/12 text-[#B45309] dark:bg-[#D97706]/25 dark:text-[#FCD34D] flex items-center justify-center shrink-0">
                <lucide-icon name="CalendarClock" [size]="19" />
              </div>
            </div>

            <div [class]="cardCls + ' p-4 sm:p-5 flex items-start justify-between gap-3'">
              <div class="min-w-0 space-y-1">
                <div class="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">{{ app.t('إجمالي قيمة العقود', 'Contract Volume') }}</div>
                <div class="font-data tabular-nums text-2xl sm:text-3xl font-extrabold text-[#0057D9] dark:text-[#84CFFF] leading-none">
                  {{ stats().revenue.toLocaleString('en-US') }}
                </div>
                <div class="text-[11px] text-[#737686] dark:text-[#8D90A0] pt-0.5">
                  {{ app.countryProfile().currencyAr }} · {{ app.t('تراكمي العقود المسجلة', 'cumulative value') }}
                </div>
              </div>
              <div class="w-10 h-10 rounded-xl bg-[#007FB2]/12 text-[#007FB2] dark:bg-[#007FB2]/25 dark:text-[#38E1FF] flex items-center justify-center shrink-0">
                <lucide-icon name="Banknote" [size]="19" />
              </div>
            </div>
          </div>

          <!-- Two-Column Instant Key Studio -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <!-- Composer Panel -->
            <div [class]="cardCls + ' lg:col-span-7 flex flex-col'">
              <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-9 h-9 rounded-xl bg-[#0057D9]/10 text-[#0057D9] dark:bg-[#0057D9]/25 dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                    <lucide-icon name="KeyRound" [size]="18" />
                  </div>
                  <div class="min-w-0">
                    <h2 class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">
                      {{ app.t('استوديو توليد مفاتيح التفعيل الفوري', 'Signed Key Studio') }}
                    </h2>
                    <p class="text-[11px] text-[#737686] dark:text-[#8D90A0]">
                      {{ app.t('تعمل المفاتيح المولّدة مباشرةً داخل شاشة «التفعيل» لدى العميل', 'Generated keys activate directly inside the client Activation screen') }}
                    </p>
                  </div>
                </div>
              </div>

              <div class="flex-1 p-5 space-y-5">
                <!-- Interactive Plan Tiles -->
                <div class="space-y-2">
                  <div class="text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                    {{ app.t('اختر الباقة', 'Select Plan') }}
                  </div>
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    @for (plan of planOptions; track plan) {
                      <button
                        type="button"
                        (click)="onGenPlanChange(plan)"
                        [class]="
                          genPlan() === plan
                            ? 'text-start p-3 rounded-xl border-2 border-[#0057D9] bg-[#0057D9]/6 dark:bg-[#0057D9]/15 transition-colors cursor-pointer'
                            : 'text-start p-3 rounded-xl border border-[#DFE2F3] dark:border-[#272C3B] bg-white dark:bg-[#0F131D]/50 hover:border-[#0057D9]/50 transition-colors cursor-pointer'
                        "
                      >
                        <div [class]="genPlan() === plan ? 'text-xs font-extrabold text-[#0057D9] dark:text-[#84CFFF]' : 'text-xs font-bold text-[#191B23] dark:text-[#E1E2ED]'">
                          {{ planLabel(plan) }}
                        </div>
                        <div class="text-[10px] font-data tabular-nums text-[#737686] dark:text-[#8D90A0] mt-1">
                          {{ planMeta(plan).defaultDays }} {{ app.t('يوم', 'd') }} · {{ planMeta(plan).defaultBranches }} {{ app.t('فرع', 'br') }}
                        </div>
                        <div class="text-[10px] font-data tabular-nums text-[#737686] dark:text-[#8D90A0]">
                          {{ planMeta(plan).defaultUsers }} {{ app.t('مستخدم', 'users') }}
                        </div>
                      </button>
                    }
                  </div>
                </div>

                <!-- Parameters Grid -->
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label class="block text-[11px] font-bold text-[#424654] dark:text-[#C3C6D7] mb-1.5">{{ app.t('المدة (أيام)', 'Duration (d)') }}</label>
                    <input type="number" min="1" [ngModel]="genDays()" (ngModelChange)="genDays.set(+$event || 365)" [class]="inputCls + ' font-data tabular-nums font-bold'" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-[#424654] dark:text-[#C3C6D7] mb-1.5">{{ app.t('الفروع', 'Branches') }}</label>
                    <input type="number" min="1" max="255" [ngModel]="genBranches()" (ngModelChange)="genBranches.set(+$event || 1)" [class]="inputCls + ' font-data tabular-nums font-bold'" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-[#424654] dark:text-[#C3C6D7] mb-1.5">{{ app.t('المستخدمون', 'Users') }}</label>
                    <input type="number" min="1" max="255" [ngModel]="genUsers()" (ngModelChange)="genUsers.set(+$event || 5)" [class]="inputCls + ' font-data tabular-nums font-bold'" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-[#424654] dark:text-[#C3C6D7] mb-1.5">{{ app.t('قفل بجهاز (اختياري)', 'Device Lock') }}</label>
                    <input type="text" [ngModel]="genDeviceId()" (ngModelChange)="genDeviceId.set($event)" placeholder="ART-DEV-XXXX" dir="ltr" [class]="inputCls + ' font-data text-xs'" />
                  </div>
                </div>
              </div>

              <div class="px-5 py-4 border-t border-[#EDEDF8] dark:border-[#272C3B] bg-[#F8FAFF] dark:bg-[#0F131D]/60 flex flex-wrap items-center justify-between gap-2.5">
                <button type="button" (click)="openNewClient()" [class]="btnSecondaryCls">
                  <lucide-icon name="Plus" [size]="15" />
                  <span>{{ app.t('إضافة عميل وحفظ ترخيص', 'New Client Record') }}</span>
                </button>
                <button type="button" (click)="generateQuickKey()" [class]="btnPrimaryCls + ' px-6'">
                  <lucide-icon name="Sparkles" [size]="15" />
                  <span>{{ app.t('توليد مفتاح موقّع', 'Generate Signed Key') }}</span>
                </button>
              </div>
            </div>

            <!-- Dark-Navy License Ticket Preview -->
            <div class="lg:col-span-5 rounded-2xl bg-[linear-gradient(145deg,#041438_0%,#061A4D_55%,#0B2D6E_100%)] text-white p-6 flex flex-col justify-between gap-5 shadow-lg border border-white/10">
              <div class="flex items-center justify-between gap-3">
                <div class="flex items-center gap-2.5">
                  <div class="w-8 h-8 rounded-lg bg-white/12 flex items-center justify-center">
                    <lucide-icon name="ShieldCheck" [size]="16" class="text-[#7CE8FF]" />
                  </div>
                  <div>
                    <div class="text-xs font-extrabold text-white">{{ app.t('تذكرة التفعيل الرقمي', 'Signed License Ticket') }}</div>
                    <div class="text-[10px] text-white/65">{{ app.t('توقيع محلي مشفّر', 'Cryptographically signed') }}</div>
                  </div>
                </div>
                <span class="font-data text-[10px] font-bold text-[#7CE8FF] uppercase tracking-wider">
                  {{ planLabel(genPlan()) }}
                </span>
              </div>

              @if (generatedKey()) {
                <div class="space-y-4">
                  <div class="p-4 rounded-xl bg-black/25 border border-white/15 space-y-1.5">
                    <div class="text-[10px] font-semibold text-[#93C5FD]">
                      {{ app.t('مفتاح التفعيل الجاهز للنسخ والإرسال', 'Activation Key Ready to Share') }}
                    </div>
                    <div class="font-data tabular-nums text-sm sm:text-base font-extrabold tracking-wider text-white break-all select-all leading-relaxed" dir="ltr">
                      {{ generatedKey() }}
                    </div>
                  </div>

                  <div class="grid grid-cols-3 gap-3 text-xs pt-1 border-t border-white/15">
                    <div>
                      <div class="text-[10px] text-white/60">{{ app.t('ينتهي في', 'Expires') }}</div>
                      <div class="font-data tabular-nums font-bold text-[#7CE8FF] mt-0.5">{{ generatedExpiry() }}</div>
                    </div>
                    <div>
                      <div class="text-[10px] text-white/60">{{ app.t('الفروع / المستخدمون', 'Limits') }}</div>
                      <div class="font-data tabular-nums font-bold text-white mt-0.5">{{ genBranches() }} / {{ genUsers() }}</div>
                    </div>
                    <div>
                      <div class="text-[10px] text-white/60">{{ app.t('ربط الجهاز', 'Binding') }}</div>
                      <div class="font-data text-[11px] font-bold text-white mt-0.5 truncate" dir="ltr">
                        {{ genDeviceId().trim() ? genDeviceId().trim() : app.t('عام', 'Any') }}
                      </div>
                    </div>
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    (click)="copy(generatedKey(), app.t('تم نسخ مفتاح التفعيل', 'Key copied'))"
                    class="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#0057D9] hover:bg-[#0066FF] text-xs font-bold text-white cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <lucide-icon name="Copy" [size]="14" />
                    <span>{{ app.t('نسخ المفتاح', 'Copy Key') }}</span>
                  </button>
                  <button
                    type="button"
                    (click)="copyWhatsappText(generatedKey(), generatedExpiry())"
                    class="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#0F7A43] hover:bg-[#159353] text-xs font-bold text-white cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <lucide-icon name="MessageCircle" [size]="14" />
                    <span>{{ app.t('رسالة واتساب', 'WhatsApp') }}</span>
                  </button>
                </div>
              } @else {
                <div class="flex-1 flex flex-col items-center justify-center text-center py-6 px-3 gap-3 border border-dashed border-white/20 rounded-xl bg-white/4">
                  <lucide-icon name="Key" [size]="28" class="text-[#7CE8FF]/70" />
                  <div class="space-y-1">
                    <div class="text-xs font-bold text-white/90">{{ app.t('لم يتم توليد مفتاح بعد', 'No key generated yet') }}</div>
                    <div class="text-[11px] text-white/65 max-w-[260px] leading-relaxed">
                      {{ app.t('حدد الباقة والمدة ثم اضغط «توليد مفتاح موقّع» لتظهر التذكرة الجاهزة للإرسال هنا', 'Choose a plan and term, then generate a signed ticket ready to copy or share') }}
                    </div>
                  </div>
                </div>
                <div class="grid grid-cols-3 gap-3 text-xs pt-3 border-t border-white/15">
                  <div>
                    <div class="text-[10px] text-white/60">{{ app.t('المدة المختارة', 'Term') }}</div>
                    <div class="font-data tabular-nums font-bold text-white mt-0.5">{{ genDays() }} {{ app.t('يوم', 'd') }}</div>
                  </div>
                  <div>
                    <div class="text-[10px] text-white/60">{{ app.t('الفروع', 'Branches') }}</div>
                    <div class="font-data tabular-nums font-bold text-white mt-0.5">{{ genBranches() }}</div>
                  </div>
                  <div>
                    <div class="text-[10px] text-white/60">{{ app.t('المستخدمون', 'Users') }}</div>
                    <div class="font-data tabular-nums font-bold text-white mt-0.5">{{ genUsers() }}</div>
                  </div>
                </div>
              }
            </div>
          </div>

          <!-- Executive Client Registry Table -->
          <div [class]="cardCls + ' overflow-hidden'">
            <!-- Toolbar -->
            <div class="p-4 sm:px-5 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-col xl:flex-row gap-3 xl:items-center justify-between">
              <!-- Segmented Status Filter Tabs -->
              <div class="flex items-center gap-1 p-1 rounded-xl bg-[#F2F3FE] dark:bg-[#0F131D] overflow-x-auto">
                @for (tab of statusTabs(); track tab.id) {
                  <button
                    type="button"
                    (click)="statusFilter.set(tab.id); page.set(1)"
                    [class]="
                      statusFilter() === tab.id
                        ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#1D2230] text-[#0057D9] dark:text-[#84CFFF] shadow-sm text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer'
                        : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#191B23] dark:hover:text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer'
                    "
                  >
                    <span>{{ tab.label }}</span>
                    <span class="font-data tabular-nums text-[10px] opacity-75">{{ tab.count }}</span>
                  </button>
                }
              </div>

              <!-- Search & Plan Filter & New Client -->
              <div class="flex flex-wrap items-center gap-2">
                <div class="relative flex-1 sm:flex-none sm:w-72">
                  <span class="absolute inset-y-0 start-0 ps-3 flex items-center text-[#737686] pointer-events-none">
                    <lucide-icon name="Search" [size]="15" />
                  </span>
                  <input
                    type="text"
                    [ngModel]="search()"
                    (ngModelChange)="search.set($event); page.set(1)"
                    [placeholder]="app.t('بحث بالصيدلية، المالك، المدينة...', 'Search pharmacy, owner, city...')"
                    [class]="inputCls + ' ps-9 py-2 text-xs'"
                  />
                </div>
                <select [ngModel]="planFilter()" (ngModelChange)="planFilter.set($event); page.set(1)" [class]="inputCls + ' w-auto min-w-[130px] py-2 text-xs font-semibold'">
                  <option value="all">{{ app.t('كل الباقات', 'All Plans') }}</option>
                  <option value="trial">{{ app.t('تجريبي', 'Trial') }}</option>
                  <option value="basic">{{ app.t('أساسي', 'Basic') }}</option>
                  <option value="pro">{{ app.t('احترافي', 'Pro') }}</option>
                  <option value="enterprise">{{ app.t('مؤسسات', 'Enterprise') }}</option>
                </select>
                <button type="button" (click)="openNewClient()" [class]="btnPrimaryCls + ' py-2 text-xs'">
                  <lucide-icon name="Plus" [size]="14" />
                  <span>{{ app.t('عميل جديد', 'New Client') }}</span>
                </button>
              </div>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full">
                <thead>
                  <tr>
                    <th [class]="tableThCls">{{ app.t('الصيدلية والفرع', 'Pharmacy') }}</th>
                    <th [class]="tableThCls">{{ app.t('المالك والهاتف', 'Owner & Phone') }}</th>
                    <th [class]="tableThCls">{{ app.t('الباقة', 'Plan') }}</th>
                    <th [class]="tableThCls">{{ app.t('المدة المتبقية', 'Term & Expiry') }}</th>
                    <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                    <th [class]="tableThCls">{{ app.t('مفتاح التفعيل', 'Key') }}</th>
                    <th [class]="tableThCls">{{ app.t('الإجراءات', 'Actions') }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (c of pagedClients(); track c.id) {
                    <tr class="hover:bg-[#F8FAFF] dark:hover:bg-[#1D2230]/60 transition-colors">
                      <td [class]="tableTdCls">
                        <div class="flex items-center gap-3 min-w-[200px]">
                          <div class="w-9 h-9 rounded-lg bg-[#0057D9]/10 text-[#0057D9] dark:bg-[#0057D9]/20 dark:text-[#84CFFF] flex items-center justify-center text-xs font-extrabold shrink-0">
                            {{ initials(c.pharmacyName) }}
                          </div>
                          <div class="min-w-0">
                            <div class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">{{ c.pharmacyName }}</div>
                            <div class="text-[11px] text-[#737686] dark:text-[#8D90A0] truncate">{{ c.branchName }} · {{ c.city }}</div>
                          </div>
                        </div>
                      </td>
                      <td [class]="tableTdCls + ' whitespace-nowrap'">
                        <div class="text-xs font-semibold text-[#191B23] dark:text-[#E1E2ED]">{{ c.ownerName }}</div>
                        <div class="text-[11px] text-[#737686] dark:text-[#8D90A0] font-data tabular-nums" dir="ltr">{{ c.phone || '—' }}</div>
                      </td>
                      <td [class]="tableTdCls + ' whitespace-nowrap'">
                        <div class="text-xs font-bold text-[#0057D9] dark:text-[#84CFFF]">{{ planLabel(c.plan) }}</div>
                        <div class="text-[10px] font-data tabular-nums text-[#737686] dark:text-[#8D90A0]">{{ c.maxBranches }} {{ app.t('فرع', 'br') }} · {{ c.maxUsers }} {{ app.t('مستخدم', 'u') }}</div>
                      </td>
                      <td [class]="tableTdCls + ' whitespace-nowrap min-w-[140px]'">
                        <div class="flex items-center justify-between gap-2 text-[11px]">
                          <span class="font-data tabular-nums font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ c.expiryDate }}</span>
                          <span [class]="daysTextCls(c.expiryDate)">
                            {{ daysLeft(c.expiryDate) <= 0 ? app.t('منتهي', 'Expired') : app.t(daysLeft(c.expiryDate) + ' ي', daysLeft(c.expiryDate) + 'd') }}
                          </span>
                        </div>
                        <div class="w-full h-1.5 rounded-full bg-[#EDEDF8] dark:bg-[#272C3B] mt-1.5 overflow-hidden">
                          <div [class]="daysBarCls(c.expiryDate)" [style.width.%]="termBarPercent(c)"></div>
                        </div>
                      </td>
                      <td [class]="tableTdCls + ' whitespace-nowrap'">
                        <span [class]="statusTextCls(c.status)">
                          <span class="w-1.5 h-1.5 rounded-full bg-current"></span>
                          <span>{{ statusLabel(c.status) }}</span>
                        </span>
                      </td>
                      <td [class]="tableTdCls + ' whitespace-nowrap'">
                        <button
                          type="button"
                          (click)="copy(c.licenseKey, app.t('تم نسخ مفتاح العميل', 'Client key copied'))"
                          [title]="c.licenseKey"
                          class="inline-flex items-center gap-1.5 font-data text-[11px] text-[#424654] dark:text-[#C3C6D7] hover:text-[#0057D9] dark:hover:text-[#84CFFF] cursor-pointer"
                          dir="ltr"
                        >
                          <span>{{ shortKey(c.licenseKey) }}</span>
                          <lucide-icon name="Copy" [size]="12" class="opacity-65" />
                        </button>
                      </td>
                      <td [class]="tableTdCls + ' whitespace-nowrap'">
                        <div class="flex items-center gap-1">
                          <button
                            type="button"
                            (click)="copyWhatsappText(c.licenseKey, c.expiryDate, c.pharmacyName)"
                            [title]="app.t('نسخ رسالة واتساب', 'Copy WhatsApp message')"
                            [class]="iconBtnSuccessCls"
                          >
                            <lucide-icon name="MessageCircle" [size]="14" />
                          </button>
                          <button
                            type="button"
                            (click)="printCert(c)"
                            [title]="app.t('طباعة شهادة الترخيص', 'Print Certificate')"
                            [class]="iconBtnCls"
                          >
                            <lucide-icon name="Printer" [size]="14" />
                          </button>
                          <button
                            type="button"
                            (click)="openEditClient(c)"
                            [title]="app.t('تعديل وتجديد', 'Edit / Renew')"
                            [class]="iconBtnEditCls"
                          >
                            <lucide-icon name="Edit3" [size]="14" />
                          </button>
                          <button
                            type="button"
                            (click)="toggleSuspend(c)"
                            [title]="c.status === 'suspended' ? app.t('إعادة تفعيل', 'Resume') : app.t('إيقاف مؤقت', 'Suspend')"
                            [class]="c.status === 'suspended' ? iconBtnSuccessCls : iconBtnWarnCls"
                          >
                            <lucide-icon [name]="c.status === 'suspended' ? 'CheckCircle2' : 'Ban'" [size]="14" />
                          </button>
                          <button
                            type="button"
                            (click)="app.deleteVendorClient(c.id)"
                            [title]="app.t('حذف', 'Delete')"
                            [class]="iconBtnDangerCls"
                          >
                            <lucide-icon name="Trash2" [size]="14" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="7" class="text-center py-12 space-y-2">
                        <div class="text-xs font-semibold text-[#737686] dark:text-[#8D90A0]">
                          {{ app.t('لا توجد تراخيص مطابقة للبحث أو الفلتر المحدد', 'No client licenses match the active filters') }}
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <app-pagination
              [totalItems]="filteredClients().length"
              [page]="page()"
              [pageSize]="pageSize()"
              (pageChange)="page.set($event)"
              (pageSizeChange)="pageSize.set($event)"
            />
          </div>
        </main>

        <!-- Add / Edit Client Modal -->
        <app-modal
          [open]="editModalOpen()"
          [title]="editingId ? app.t('تعديل وتجديد ترخيص العميل', 'Edit / Renew Client License') : app.t('إصدار ترخيص عميل جديد', 'Issue New Client License')"
          icon="Award"
          size="lg"
          (closed)="editModalOpen.set(false)"
        >
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold mb-1.5">{{ app.t('اسم الصيدلية', 'Pharmacy Name') }}<span [class]="reqStarCls">*</span></label>
              <input [(ngModel)]="clientForm.pharmacyName" [class]="inputCls" />
            </div>
            <div>
              <label class="block text-xs font-bold mb-1.5">{{ app.t('اسم المالك / المسؤول', 'Owner Name') }}<span [class]="reqStarCls">*</span></label>
              <input [(ngModel)]="clientForm.ownerName" [class]="inputCls" />
            </div>
            <div>
              <label class="block text-xs font-bold mb-1.5">{{ app.t('رقم الهاتف', 'Phone') }}</label>
              <input [(ngModel)]="clientForm.phone" dir="ltr" [class]="inputCls + ' font-data'" />
            </div>
            <div>
              <label class="block text-xs font-bold mb-1.5">{{ app.t('المدينة', 'City') }}</label>
              <input [(ngModel)]="clientForm.city" [class]="inputCls" />
            </div>
            <div>
              <label class="block text-xs font-bold mb-1.5">{{ app.t('الفرع / الموقع', 'Branch') }}</label>
              <input [(ngModel)]="clientForm.branchName" [class]="inputCls" />
            </div>
            <div>
              <label class="block text-xs font-bold mb-1.5">{{ app.t('الباقة', 'Plan') }}</label>
              <select [(ngModel)]="clientForm.plan" (ngModelChange)="applyPlanDefaults($event)" [class]="inputCls">
                <option value="trial">{{ app.t('تجريبي', 'Trial') }}</option>
                <option value="basic">{{ app.t('أساسي', 'Basic') }}</option>
                <option value="pro">{{ app.t('احترافي', 'Professional') }}</option>
                <option value="enterprise">{{ app.t('مؤسسات', 'Enterprise') }}</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold mb-1.5">{{ app.t('تاريخ الانتهاء', 'Expiry Date') }}</label>
              <app-date-picker
                [value]="clientForm.expiryDate"
                (valueChange)="clientForm.expiryDate = $event"
              />
            </div>
            <div>
              <label class="block text-xs font-bold mb-1.5">{{ app.t('قيمة العقد', 'Contract Price') }}</label>
              <input type="number" min="0" [(ngModel)]="clientForm.pricePaid" [class]="inputCls + ' font-data tabular-nums'" />
            </div>
            <div>
              <label class="block text-xs font-bold mb-1.5">{{ app.t('الحد الأقصى للفروع', 'Max Branches') }}</label>
              <input type="number" min="1" [(ngModel)]="clientForm.maxBranches" [class]="inputCls + ' font-data tabular-nums'" />
            </div>
            <div>
              <label class="block text-xs font-bold mb-1.5">{{ app.t('الحد الأقصى للمستخدمين', 'Max Users') }}</label>
              <input type="number" min="1" [(ngModel)]="clientForm.maxUsers" [class]="inputCls + ' font-data tabular-nums'" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-xs font-bold mb-1.5">{{ app.t('مُعرّف الجهاز (اتركه فارغاً لمفتاح عام)', 'Device ID (optional lock)') }}</label>
              <input [(ngModel)]="clientForm.deviceId" dir="ltr" placeholder="ART-DEV-XXXX-XXXX" [class]="inputCls + ' font-data'" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-xs font-bold mb-1.5">{{ app.t('ملاحظات', 'Notes') }}</label>
              <textarea rows="2" [(ngModel)]="clientForm.notes" [class]="inputCls"></textarea>
            </div>
          </div>

          <div footer class="flex items-center gap-2">
            <button type="button" (click)="editModalOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
            <button type="button" (click)="saveClient()" [class]="btnPrimaryCls">
              <lucide-icon name="Save" [size]="15" />
              <span>{{ app.t('حفظ وتوليد المفتاح', 'Save & Sign Key') }}</span>
            </button>
          </div>
        </app-modal>

        <!-- Master Password Change Modal -->
        <app-modal
          [open]="pwdModalOpen()"
          [title]="app.t('تغيير كلمة مرور لوحة التراخيص', 'Change Master Password')"
          icon="Lock"
          size="md"
          (closed)="pwdModalOpen.set(false)"
        >
          <div class="space-y-3.5">
            <div>
              <label class="block text-xs font-bold mb-1.5">{{ app.t('كلمة المرور الحالية', 'Current Password') }}</label>
              <input type="password" [(ngModel)]="oldPwd" dir="ltr" [class]="inputCls + ' font-data'" />
            </div>
            <div>
              <label class="block text-xs font-bold mb-1.5">{{ app.t('كلمة المرور الجديدة', 'New Password') }}</label>
              <input type="password" [(ngModel)]="newPwd" dir="ltr" [class]="inputCls + ' font-data'" />
            </div>
            @if (pwdChangeError()) {
              <div class="text-xs text-[#BA1A1A] dark:text-[#FFB4AB] font-semibold">{{ pwdChangeError() }}</div>
            }
          </div>
          <div footer class="flex items-center gap-2">
            <button type="button" (click)="pwdModalOpen.set(false)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
            <button type="button" (click)="saveNewPwd()" [class]="btnPrimaryCls">{{ app.t('حفظ كلمة المرور', 'Update Password') }}</button>
          </div>
        </app-modal>
      </div>
    }
  `,
})
export class VendorLicenseConsoleComponent {
  readonly app = inject(AppStateService);
  private readonly printService = inject(PrintService);

  readonly planOptions: LicensePlan[] = ['trial', 'basic', 'pro', 'enterprise'];

  readonly unlocked = signal<boolean>(sessionStorage.getItem(SESSION_KEY) === '1');
  readonly pwdInput = signal('');
  readonly pwdError = signal('');
  readonly showPwd = signal(false);

  readonly search = signal('');
  readonly statusFilter = signal<StatusTab>('all');
  readonly planFilter = signal<'all' | LicensePlan>('all');
  readonly page = signal(1);
  readonly pageSize = signal(10);

  readonly genPlan = signal<LicensePlan>('pro');
  readonly genDays = signal(365);
  readonly genBranches = signal(3);
  readonly genUsers = signal(15);
  readonly genDeviceId = signal('');
  readonly generatedKey = signal('');
  readonly generatedExpiry = signal('');

  readonly editModalOpen = signal(false);
  editingId: string | null = null;
  clientForm: LicenseClient = this.emptyClient();

  readonly pwdModalOpen = signal(false);
  oldPwd = '';
  newPwd = '';
  readonly pwdChangeError = signal('');

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly iconBtnCls = iconBtnCls;
  readonly iconBtnEditCls = iconBtnEditCls;
  readonly iconBtnDangerCls = iconBtnDangerCls;
  readonly iconBtnSuccessCls = iconBtnSuccessCls;
  readonly iconBtnWarnCls = iconBtnWarnCls;
  readonly reqStarCls = reqStarCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;

  readonly statusTabs = computed<{ id: StatusTab; label: string; count: number }[]>(() => {
    const list = this.app.vendorClients();
    return [
      { id: 'all', label: this.app.t('الكل', 'All'), count: list.length },
      { id: 'active', label: this.app.t('نشط', 'Active'), count: list.filter((c) => c.status === 'active').length },
      { id: 'trial', label: this.app.t('تجريبي', 'Trial'), count: list.filter((c) => c.status === 'trial').length },
      { id: 'expired', label: this.app.t('منتهي', 'Expired'), count: list.filter((c) => c.status === 'expired').length },
      { id: 'suspended', label: this.app.t('موقوف', 'Suspended'), count: list.filter((c) => c.status === 'suspended').length },
    ];
  });

  readonly filteredClients = computed(() => {
    const q = this.search().trim().toLowerCase();
    const st = this.statusFilter();
    const pl = this.planFilter();
    return this.app.vendorClients().filter((c) => {
      if (st !== 'all' && c.status !== st) return false;
      if (pl !== 'all' && c.plan !== pl) return false;
      if (!q) return true;
      return (
        c.pharmacyName.toLowerCase().includes(q) ||
        c.ownerName.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.branchName.toLowerCase().includes(q) ||
        c.licenseKey.toLowerCase().includes(q)
      );
    });
  });

  readonly pagedClients = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.filteredClients().slice(start, start + this.pageSize());
  });

  readonly stats = computed(() => {
    const list = this.app.vendorClients();
    const active = list.filter((c) => c.status === 'active' && daysUntilISO(c.expiryDate) > 0).length;
    return {
      total: list.length,
      active,
      activePct: list.length ? Math.round((active / list.length) * 100) : 0,
      branches: list.reduce((acc, c) => acc + (Number(c.maxBranches) || 0), 0),
      expiringSoon: list.filter((c) => {
        const d = daysUntilISO(c.expiryDate);
        return c.status !== 'suspended' && d > 0 && d <= 30;
      }).length,
      revenue: list.reduce((acc, c) => acc + (Number(c.pricePaid) || 0), 0),
    };
  });

  private currentMasterPwd(): string {
    return localStorage.getItem(MASTER_PWD_KEY) || DEFAULT_MASTER_PWD;
  }

  unlock(): void {
    this.pwdError.set('');
    if (this.pwdInput() === this.currentMasterPwd()) {
      sessionStorage.setItem(SESSION_KEY, '1');
      this.unlocked.set(true);
      this.pwdInput.set('');
    } else {
      this.pwdError.set(this.app.t('كلمة المرور غير صحيحة', 'Incorrect master password'));
    }
  }

  lock(): void {
    sessionStorage.removeItem(SESSION_KEY);
    this.unlocked.set(false);
  }

  openPwdModal(): void {
    this.oldPwd = '';
    this.newPwd = '';
    this.pwdChangeError.set('');
    this.pwdModalOpen.set(true);
  }

  saveNewPwd(): void {
    if (this.oldPwd !== this.currentMasterPwd()) {
      this.pwdChangeError.set(this.app.t('كلمة المرور الحالية غير صحيحة', 'Current password is incorrect'));
      return;
    }
    if (this.newPwd.trim().length < 6) {
      this.pwdChangeError.set(this.app.t('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل', 'New password must be at least 6 characters'));
      return;
    }
    localStorage.setItem(MASTER_PWD_KEY, this.newPwd.trim());
    this.pwdModalOpen.set(false);
    this.app.notify(this.app.t('تم تحديث كلمة مرور لوحة التراخيص', 'Master password updated'), 'success');
  }

  planMeta(plan: LicensePlan) {
    return LICENSE_PLAN_META[plan] || LICENSE_PLAN_META.pro;
  }

  planLabel(plan: LicensePlan): string {
    const m = this.planMeta(plan);
    return this.app.t(m.labelAr, m.labelEn);
  }

  initials(name: string): string {
    const clean = name.replace(/صيدلية|مجموعة|pharmacy/gi, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return (clean.slice(0, 2) || 'AR').toUpperCase();
  }

  shortKey(key: string): string {
    if (!key || key.length <= 18) return key;
    return `${key.slice(0, 11)}…${key.slice(-5)}`;
  }

  daysLeft(iso: string): number {
    return daysUntilISO(iso);
  }

  termBarPercent(client: LicenseClient): number {
    const left = Math.max(0, daysUntilISO(client.expiryDate));
    const total = this.planMeta(client.plan).defaultDays;
    if (left <= 0) return 0;
    return Math.min(100, Math.max(6, Math.round((left / total) * 100)));
  }

  daysTextCls(iso: string): string {
    const d = daysUntilISO(iso);
    if (d <= 0) return 'font-bold text-[#BA1A1A] dark:text-[#FFB4AB]';
    if (d <= 30) return 'font-bold text-[#B45309] dark:text-[#FCD34D]';
    return 'font-bold text-[#0F7A43] dark:text-[#6EE7B7]';
  }

  daysBarCls(iso: string): string {
    const d = daysUntilISO(iso);
    if (d <= 0) return 'h-full rounded-full bg-[#BA1A1A]';
    if (d <= 30) return 'h-full rounded-full bg-[#D97706]';
    return 'h-full rounded-full bg-[#0F7A43]';
  }

  statusLabel(status: LicenseClient['status']): string {
    const map: Record<LicenseClient['status'], [string, string]> = {
      active: ['نشط', 'Active'],
      trial: ['تجريبي', 'Trial'],
      expired: ['منتهي', 'Expired'],
      suspended: ['موقوف', 'Suspended'],
    };
    return this.app.t(map[status][0], map[status][1]);
  }

  statusTextCls(status: LicenseClient['status']): string {
    const base = 'inline-flex items-center gap-1.5 text-xs font-bold ';
    if (status === 'active') return base + 'text-[#0F7A43] dark:text-[#6EE7B7]';
    if (status === 'trial') return base + 'text-[#B45309] dark:text-[#FCD34D]';
    if (status === 'suspended') return base + 'text-[#64748B] dark:text-[#94A3B8]';
    return base + 'text-[#BA1A1A] dark:text-[#FFB4AB]';
  }

  onGenPlanChange(plan: LicensePlan): void {
    this.genPlan.set(plan);
    const meta = this.planMeta(plan);
    this.genDays.set(meta.defaultDays);
    this.genBranches.set(meta.defaultBranches);
    this.genUsers.set(meta.defaultUsers);
  }

  generateQuickKey(): void {
    const expiry = addDaysISO(todayISO(), Math.max(1, this.genDays()));
    const key = generateSignedKey({
      plan: this.genPlan(),
      expiryDate: expiry,
      maxBranches: this.genBranches(),
      maxUsers: this.genUsers(),
      deviceId: this.genDeviceId().trim() || '000000',
    });
    this.generatedExpiry.set(expiry);
    this.generatedKey.set(key);
    this.app.notify(this.app.t('تم توليد مفتاح تفعيل موقّع بنجاح', 'Signed activation key generated'), 'success');
  }

  private emptyClient(): LicenseClient {
    const meta = LICENSE_PLAN_META.pro;
    const expiryDate = addDaysISO(todayISO(), meta.defaultDays);
    return {
      id: '',
      pharmacyName: '',
      ownerName: '',
      phone: '',
      email: '',
      city: 'القاهرة',
      branchName: 'الفرع الرئيسي',
      plan: 'pro',
      status: 'active',
      licenseKey: '',
      deviceId: '',
      maxBranches: meta.defaultBranches,
      maxUsers: meta.defaultUsers,
      issuedAt: todayISO(),
      expiryDate,
      pricePaid: meta.defaultPrice,
      notes: '',
    };
  }

  openNewClient(): void {
    this.editingId = null;
    this.clientForm = this.emptyClient();
    this.editModalOpen.set(true);
  }

  openEditClient(client: LicenseClient): void {
    this.editingId = client.id;
    this.clientForm = { ...client };
    this.editModalOpen.set(true);
  }

  applyPlanDefaults(plan: LicensePlan): void {
    const meta = this.planMeta(plan);
    this.clientForm.maxBranches = meta.defaultBranches;
    this.clientForm.maxUsers = meta.defaultUsers;
    this.clientForm.pricePaid = meta.defaultPrice;
    if (!this.editingId) {
      this.clientForm.expiryDate = addDaysISO(todayISO(), meta.defaultDays);
    }
  }

  saveClient(): void {
    if (!this.clientForm.pharmacyName.trim() || !this.clientForm.ownerName.trim()) {
      this.app.notify(this.app.t('يرجى إدخال اسم الصيدلية واسم المالك', 'Please enter pharmacy and owner names'), 'warning');
      return;
    }
    const key = generateSignedKey({
      plan: this.clientForm.plan,
      expiryDate: this.clientForm.expiryDate,
      maxBranches: this.clientForm.maxBranches,
      maxUsers: this.clientForm.maxUsers,
      deviceId: this.clientForm.deviceId?.trim() || '000000',
    });
    const days = daysUntilISO(this.clientForm.expiryDate);
    const saved: LicenseClient = {
      ...this.clientForm,
      id: this.editingId || uid('cli'),
      licenseKey: key,
      status:
        this.clientForm.status === 'suspended'
          ? 'suspended'
          : days <= 0
            ? 'expired'
            : this.clientForm.plan === 'trial'
              ? 'trial'
              : 'active',
    };
    this.app.upsertVendorClient(saved);
    this.editModalOpen.set(false);
  }

  toggleSuspend(client: LicenseClient): void {
    const next: LicenseClient['status'] =
      client.status === 'suspended'
        ? daysUntilISO(client.expiryDate) <= 0
          ? 'expired'
          : client.plan === 'trial'
            ? 'trial'
            : 'active'
        : 'suspended';
    this.app.setVendorClientStatus(client.id, next);
  }

  printCert(client: LicenseClient): void {
    this.printService.printLicenseCertificate(client, this.planLabel(client.plan));
  }

  async copy(text: string, msg: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.app.notify(msg, 'success');
    } catch {
      this.app.notify(this.app.t('تعذر النسخ تلقائياً', 'Could not copy'), 'warning');
    }
  }

  copyWhatsappText(key: string, expiry: string, pharmacy?: string): void {
    const msg =
      `مرحباً ${pharmacy ? pharmacy + '،' : ''}\n` +
      `تم إصدار/تجديد مفتاح التفعيل الخاص بنظام ARTech لإدارة الصيدليات:\n\n` +
      `${key}\n\n` +
      `تاريخ الانتهاء: ${expiry}\n` +
      `طريقة التفعيل: الإعدادات ← التفعيل ← أدخل المفتاح ← تفعيل الآن.`;
    this.copy(msg, this.app.t('تم نسخ رسالة واتساب جاهزة للإرسال', 'WhatsApp message copied'));
  }

  async exportExcel(): Promise<void> {
    const headers = ['الصيدلية', 'الفرع', 'المالك', 'الهاتف', 'المدينة', 'الباقة', 'الحالة', 'الانتهاء', 'القيمة', 'المفتاح'];
    const rows = this.filteredClients().map((c) => [
      c.pharmacyName,
      c.branchName,
      c.ownerName,
      c.phone,
      c.city,
      this.planLabel(c.plan),
      this.statusLabel(c.status),
      c.expiryDate,
      c.pricePaid,
      c.licenseKey,
    ]);
    await exportToExcel('ARTech Licenses', headers, rows, 'Licenses', this.app.lang() === 'ar');
    this.app.notify(this.app.t('تم تصدير سجل التراخيص إلى Excel', 'Licenses exported to Excel'), 'success');
  }
}
