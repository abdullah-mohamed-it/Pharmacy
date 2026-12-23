import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { LICENSE_PLAN_META, LicensePlan, verifySignedKey } from '../../shared/utils/license';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
  reqStarCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

const RING_RADIUS = 40;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

@Component({
  selector: 'app-activation',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, PageHeaderComponent, PaginationComponent],
  template: `
    <div class="space-y-6">
      <app-page-header
        [title]="app.t('التفعيل', 'Activation')"
        [subtitle]="
          app.t(
            'حالة اشتراك الصيدلية، مُعرّف الجهاز، تفعيل مفاتيح التشغيل الجديدة، وسجل التجديدات',
            'Subscription status, device identity, activation key verification & renewal history'
          )
        "
      >
        <button type="button" (click)="app.navigate('store-settings')" [class]="btnSecondaryCls">
          <lucide-icon name="Settings" [size]="15" />
          <span>{{ app.t('مدة التنبيه', 'Alert Window') }} ({{ app.licenseWarningDays() }} {{ app.t('يوم', 'd') }})</span>
        </button>
      </app-page-header>

      <!-- Executive Hero Activation Card -->
      <div [class]="heroShellCls()">
        <div class="p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div class="flex items-start gap-4 min-w-0">
            <div class="w-13 h-13 rounded-2xl bg-white/12 border border-white/20 flex items-center justify-center shrink-0">
              <lucide-icon
                [name]="app.isLicenseExpired() || app.isLicenseExpiringSoon() ? 'AlertTriangle' : 'BadgeCheck'"
                [size]="26"
                class="text-white"
              />
            </div>
            <div class="min-w-0 space-y-1.5">
              <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-bold text-white/85">
                <span class="inline-flex items-center gap-1.5">
                  <span [class]="statusDotCls()"></span>
                  @if (app.isLicenseExpired()) {
                    {{ app.t('منتهي الصلاحية', 'Expired') }}
                  } @else if (app.isLicenseExpiringSoon()) {
                    {{ app.t('قارب على الانتهاء', 'Expiring Soon') }}
                  } @else {
                    {{ app.t('مفعّل ونشط', 'Active') }}
                  }
                </span>
                <span class="text-white/40">·</span>
                <span>{{ app.t('باقة', 'Plan') }} {{ planLabel(lic().plan) }}</span>
              </div>
              <h2 class="text-xl sm:text-2xl font-extrabold tracking-tight text-white truncate">
                {{ lic().pharmacyName }}
              </h2>
              <p class="text-xs sm:text-sm text-white/80">
                {{ lic().branchName }} · {{ app.t('المسؤول:', 'Owner:') }} {{ lic().ownerName }}
              </p>
            </div>
          </div>

          <!-- Radial Progress Ring -->
          <div class="flex items-center gap-5 bg-white/10 border border-white/15 rounded-2xl px-5 py-4 shrink-0">
            <div class="relative w-24 h-24 shrink-0">
              <svg viewBox="0 0 96 96" class="w-24 h-24 -rotate-90" aria-hidden="true">
                <circle
                  cx="48"
                  cy="48"
                  [attr.r]="ringRadius"
                  fill="none"
                  stroke="rgba(255,255,255,0.18)"
                  stroke-width="7"
                />
                <circle
                  cx="48"
                  cy="48"
                  [attr.r]="ringRadius"
                  fill="none"
                  [attr.stroke]="ringStrokeColor()"
                  stroke-width="7"
                  stroke-linecap="round"
                  [attr.stroke-dasharray]="ringCircumference"
                  [attr.stroke-dashoffset]="ringDashOffset()"
                  class="transition-all duration-500"
                />
              </svg>
              <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span class="font-data tabular-nums text-2xl font-extrabold text-white leading-none">
                  {{ app.licenseDaysLeft() > 0 ? app.licenseDaysLeft() : 0 }}
                </span>
                <span class="text-[10px] font-semibold text-white/75 mt-1">
                  {{ app.t('يوم', 'days') }}
                </span>
              </div>
            </div>
            <div class="space-y-1 text-xs">
              <div class="font-bold text-white">{{ app.t('المدة المتبقية', 'Remaining Term') }}</div>
              <div class="font-data tabular-nums text-white/80">{{ progressPercent() }}% {{ app.t('من الباقة', 'of term') }}</div>
              <div class="text-[11px] text-white/70 pt-0.5">
                {{ app.t('تنبيه قبل ' + app.licenseWarningDays() + ' يوم', 'Alert at ' + app.licenseWarningDays() + 'd left') }}
              </div>
            </div>
          </div>
        </div>

        <!-- Clean 4-Column Hairline Spec Strip -->
        <div class="grid grid-cols-2 md:grid-cols-4 border-t border-white/15 bg-black/15 divide-y md:divide-y-0 md:divide-x rtl:md:divide-x-reverse divide-white/15">
          <div class="px-5 py-3.5">
            <div class="text-[11px] text-white/65 font-medium">{{ app.t('تاريخ التفعيل', 'Activated On') }}</div>
            <div class="font-data tabular-nums text-sm font-bold text-white mt-0.5">{{ lic().activatedAt }}</div>
          </div>
          <div class="px-5 py-3.5">
            <div class="text-[11px] text-white/65 font-medium">{{ app.t('تاريخ الانتهاء', 'Expires On') }}</div>
            <div class="font-data tabular-nums text-sm font-bold text-white mt-0.5">{{ lic().expiryDate }}</div>
          </div>
          <div class="px-5 py-3.5">
            <div class="text-[11px] text-white/65 font-medium">{{ app.t('الحد الأقصى للفروع', 'Max Branches') }}</div>
            <div class="font-data tabular-nums text-sm font-bold text-white mt-0.5">
              {{ lic().maxBranches }} {{ app.t('فرع', 'branch(es)') }}
            </div>
          </div>
          <div class="px-5 py-3.5">
            <div class="text-[11px] text-white/65 font-medium">{{ app.t('الحد الأقصى للمستخدمين', 'Max Users') }}</div>
            <div class="font-data tabular-nums text-sm font-bold text-white mt-0.5">
              {{ lic().maxUsers }} {{ app.t('مستخدم', 'users') }}
            </div>
          </div>
        </div>
      </div>

      <!-- Balanced 2-Column Workspace Grid -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <!-- Installation Identity Panel -->
        <div [class]="cardCls + ' lg:col-span-5 flex flex-col'">
          <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center gap-3">
            <div class="w-9 h-9 rounded-xl bg-[#0057D9]/10 text-[#0057D9] dark:bg-[#0057D9]/25 dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <lucide-icon name="Cpu" [size]="18" />
            </div>
            <div class="min-w-0">
              <h3 class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">
                {{ app.t('هوية الجهاز والتفعيل الحالي', 'Device Identity & Active Key') }}
              </h3>
              <p class="text-[11px] text-[#737686] dark:text-[#8D90A0]">
                {{ app.t('شارك مُعرّف الجهاز مع الدعم لإصدار مفتاح مخصص', 'Share Device ID with support for a bound key') }}
              </p>
            </div>
          </div>

          <div class="flex-1 divide-y divide-[#EDEDF8] dark:divide-[#272C3B]">
            <div class="px-5 py-4 space-y-1.5">
              <div class="text-[11px] font-semibold text-[#737686] dark:text-[#8D90A0]">
                {{ app.t('مُعرّف الجهاز (Device ID)', 'Device ID') }}
              </div>
              <div class="flex items-center justify-between gap-3">
                <span class="font-data tabular-nums text-sm font-extrabold text-[#061A4D] dark:text-[#38E1FF] select-all" dir="ltr">
                  {{ lic().deviceId }}
                </span>
                <button
                  type="button"
                  (click)="copyText(lic().deviceId, 'id')"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0057D9]/25 bg-[#0057D9]/8 text-[#0057D9] dark:text-[#84CFFF] hover:bg-[#0057D9] hover:text-white text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <lucide-icon [name]="copiedField() === 'id' ? 'Check' : 'Copy'" [size]="13" />
                  <span>{{ copiedField() === 'id' ? app.t('تم النسخ', 'Copied') : app.t('نسخ', 'Copy') }}</span>
                </button>
              </div>
            </div>

            <div class="px-5 py-4 space-y-1.5">
              <div class="text-[11px] font-semibold text-[#737686] dark:text-[#8D90A0]">
                {{ app.t('مفتاح التفعيل النشط حالياً', 'Current Active Key') }}
              </div>
              <div class="flex items-start justify-between gap-3">
                <span class="font-data text-xs font-bold text-[#191B23] dark:text-[#E1E2ED] break-all select-all leading-relaxed" dir="ltr">
                  {{ lic().licenseKey }}
                </span>
                <button
                  type="button"
                  (click)="copyText(lic().licenseKey, 'key')"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0F7A43]/25 bg-[#0F7A43]/8 text-[#0F7A43] dark:text-[#6EE7B7] hover:bg-[#0F7A43] hover:text-white text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <lucide-icon [name]="copiedField() === 'key' ? 'Check' : 'Copy'" [size]="13" />
                  <span>{{ copiedField() === 'key' ? app.t('تم النسخ', 'Copied') : app.t('نسخ', 'Copy') }}</span>
                </button>
              </div>
            </div>

            <div class="px-5 py-4 flex items-center justify-between gap-2 text-xs">
              <span class="text-[#737686] dark:text-[#8D90A0]">{{ app.t('آخر تحقق من الصلاحية', 'Last Verification') }}</span>
              <span class="font-data tabular-nums font-bold text-[#191B23] dark:text-[#E1E2ED]" dir="ltr">{{ lic().lastCheckedAt }}</span>
            </div>
          </div>

          <div class="px-5 py-3.5 border-t border-[#EDEDF8] dark:border-[#272C3B] bg-[#F8FAFF] dark:bg-[#0F131D]/60 text-[11px] text-[#64748B] dark:text-[#94A3B8] flex items-center gap-2">
            <lucide-icon name="Info" [size]="14" class="text-[#0057D9] dark:text-[#60A5FA] shrink-0" />
            <span>{{ app.t('التحقق يتم محلياً عبر التوقيع الرقمي دون الحاجة لإرسال بيانات المرضى.', 'Verification runs locally via digital signature with no patient data sent.') }}</span>
          </div>
        </div>

        <!-- Key Activation Panel -->
        <div [class]="cardCls + ' lg:col-span-7 flex flex-col'">
          <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center gap-3">
            <div class="w-9 h-9 rounded-xl bg-[#0F7A43]/10 text-[#0F7A43] dark:bg-[#0F7A43]/25 dark:text-[#6EE7B7] flex items-center justify-center shrink-0">
              <lucide-icon name="KeyRound" [size]="18" />
            </div>
            <div class="min-w-0">
              <h3 class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">
                {{ app.t('تفعيل مفتاح جديد أو تجديد الاشتراك', 'Activate New Key or Renew') }}
              </h3>
              <p class="text-[11px] text-[#737686] dark:text-[#8D90A0]">
                {{ app.t('الصق مفتاح التفعيل ليتم فحص التوقيع الرقمي وصلاحيته فوراً', 'Paste an activation key to validate signature and term immediately') }}
              </p>
            </div>
          </div>

          <div class="flex-1 p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div class="space-y-4">
              <div>
                <label class="block text-xs font-bold mb-1.5 text-[#424654] dark:text-[#C3C6D7]">
                  {{ app.t('مفتاح التفعيل', 'Activation Key') }}<span [class]="reqStarCls">*</span>
                </label>
                <input
                  type="text"
                  [ngModel]="keyInput()"
                  (ngModelChange)="onKeyChange($event)"
                  placeholder="ART-P030F-271231-000000-XXXXX-XXXXX"
                  dir="ltr"
                  [class]="inputCls + ' font-data tabular-nums font-bold tracking-wider uppercase py-3.5 text-sm sm:text-base'"
                />
                <div class="mt-1.5 text-[11px] text-[#737686] dark:text-[#8D90A0]">
                  {{ app.t('تبدأ المفاتيح المعتمدة بـ ART- وتُقبل بأحرف كبيرة أو صغيرة.', 'Valid keys begin with ART- and are case-insensitive.') }}
                </div>
              </div>

              @if (previewInfo(); as info) {
                @if (info.valid) {
                  <div class="p-4 rounded-xl border border-[#0F7A43]/30 bg-[#0F7A43]/8 dark:bg-[#0F7A43]/15 space-y-2.5">
                    <div class="text-xs font-bold text-[#0F7A43] dark:text-[#6EE7B7] flex items-center gap-2">
                      <lucide-icon name="CheckCircle2" [size]="16" />
                      <span>{{ app.t('تم التحقق من التوقيع الرقمي — المفتاح جاهز للتفعيل', 'Digital signature verified — ready to activate') }}</span>
                    </div>
                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#0F7A43]/20 text-xs">
                      <div>
                        <div class="text-[10px] text-[#0F7A43]/80 dark:text-[#6EE7B7]/80">{{ app.t('الباقة', 'Plan') }}</div>
                        <div class="font-bold text-[#064E3B] dark:text-white">{{ planLabel(info.plan!) }}</div>
                      </div>
                      <div>
                        <div class="text-[10px] text-[#0F7A43]/80 dark:text-[#6EE7B7]/80">{{ app.t('تاريخ الانتهاء', 'Expires') }}</div>
                        <div class="font-data tabular-nums font-bold text-[#064E3B] dark:text-white">{{ info.expiryDate }}</div>
                      </div>
                      <div>
                        <div class="text-[10px] text-[#0F7A43]/80 dark:text-[#6EE7B7]/80">{{ app.t('الفروع', 'Branches') }}</div>
                        <div class="font-data tabular-nums font-bold text-[#064E3B] dark:text-white">{{ info.maxBranches }}</div>
                      </div>
                      <div>
                        <div class="text-[10px] text-[#0F7A43]/80 dark:text-[#6EE7B7]/80">{{ app.t('المستخدمون', 'Users') }}</div>
                        <div class="font-data tabular-nums font-bold text-[#064E3B] dark:text-white">{{ info.maxUsers }}</div>
                      </div>
                    </div>
                  </div>
                } @else {
                  <div class="p-3.5 rounded-xl border border-[#BA1A1A]/30 bg-[#BA1A1A]/8 dark:bg-[#BA1A1A]/15 text-[#BA1A1A] dark:text-[#FFB4AB] text-xs font-semibold flex items-center gap-2">
                    <lucide-icon name="AlertCircle" [size]="16" class="shrink-0" />
                    <span>{{ info.reason }}</span>
                  </div>
                }
              }

              @if (feedbackMsg()) {
                <div
                  [class]="
                    feedbackOk()
                      ? 'p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 border border-[#0F7A43]/30 bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7]'
                      : 'p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 border border-[#BA1A1A]/30 bg-[#BA1A1A]/10 text-[#BA1A1A] dark:text-[#FFB4AB]'
                  "
                >
                  <lucide-icon [name]="feedbackOk() ? 'CheckCircle2' : 'AlertTriangle'" [size]="16" class="shrink-0" />
                  <span>{{ feedbackMsg() }}</span>
                </div>
              }
            </div>

            <div class="pt-4 border-t border-[#EDEDF8] dark:border-[#272C3B] flex flex-wrap items-center justify-between gap-3">
              <div class="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                {{ app.t('يمكنك تعديل مدة التنبيه قبل الانتهاء من شاشة إعدادات المتجر.', 'Configure expiry warning days inside Store Settings.') }}
              </div>
              <button type="button" (click)="activate()" [class]="btnPrimaryCls + ' px-6 py-2.5'">
                <lucide-icon name="ShieldCheck" [size]="16" />
                <span>{{ app.t('تفعيل الآن', 'Activate Now') }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Activation & Renewal History Table -->
      <div [class]="cardCls + ' overflow-hidden'">
        <div class="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 rounded-xl bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] flex items-center justify-center shrink-0">
              <lucide-icon name="History" [size]="17" />
            </div>
            <div class="min-w-0">
              <h3 class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">
                {{ app.t('سجل التفعيل والتجديدات', 'Activation & Renewal History') }}
              </h3>
              <p class="text-[11px] text-[#737686] dark:text-[#8D90A0]">
                {{ history().length }} {{ app.t('عملية مسجلة على هذا الجهاز', 'events recorded on this installation') }}
              </p>
            </div>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('التاريخ', 'Date') }}</th>
                <th [class]="tableThCls">{{ app.t('العملية', 'Event') }}</th>
                <th [class]="tableThCls">{{ app.t('الباقة', 'Plan') }}</th>
                <th [class]="tableThCls">{{ app.t('مفتاح التفعيل', 'Activation Key') }}</th>
                <th [class]="tableThCls">{{ app.t('تاريخ الانتهاء', 'Expiry') }}</th>
                <th [class]="tableThCls">{{ app.t('ملاحظات', 'Notes') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (h of pagedHistory(); track h.id) {
                <tr class="hover:bg-[#F8FAFF] dark:hover:bg-[#1D2230]/60 transition-colors">
                  <td [class]="tableTdCls + ' font-data tabular-nums text-xs whitespace-nowrap'">{{ h.date }}</td>
                  <td [class]="tableTdCls + ' whitespace-nowrap'">
                    <span class="inline-flex items-center gap-1.5 text-xs font-bold" [class]="eventTextCls(h.action)">
                      <span class="w-1.5 h-1.5 rounded-full bg-current"></span>
                      <span>{{ actionLabel(h.action) }}</span>
                    </span>
                  </td>
                  <td [class]="tableTdCls + ' text-xs font-bold whitespace-nowrap'">{{ planLabel(h.plan) }}</td>
                  <td [class]="tableTdCls + ' font-data text-[11px] text-[#424654] dark:text-[#C3C6D7] whitespace-nowrap'" dir="ltr">{{ h.licenseKey }}</td>
                  <td [class]="tableTdCls + ' font-data tabular-nums text-xs font-semibold whitespace-nowrap'">{{ h.expiryDate }}</td>
                  <td [class]="tableTdCls + ' text-xs text-[#64748B] dark:text-[#94A3B8]'">{{ h.note }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="text-center py-10 text-xs text-[#737686] dark:text-[#8D90A0]">
                    {{ app.t('لا يوجد سجل تفعيلات حتى الآن', 'No activation events recorded yet') }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination
          [totalItems]="history().length"
          [page]="page()"
          [pageSize]="pageSize()"
          (pageChange)="page.set($event)"
          (pageSizeChange)="pageSize.set($event)"
        />
      </div>
    </div>
  `,
})
export class ActivationComponent {
  readonly app = inject(AppStateService);
  readonly lic = this.app.licenseState;
  readonly keyInput = signal('');
  readonly feedbackMsg = signal('');
  readonly feedbackOk = signal(false);
  readonly copiedField = signal<'id' | 'key' | null>(null);
  readonly page = signal(1);
  readonly pageSize = signal(10);

  readonly ringRadius = RING_RADIUS;
  readonly ringCircumference = RING_CIRCUMFERENCE;

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly reqStarCls = reqStarCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;

  readonly history = computed(() => this.lic().history || []);
  readonly pagedHistory = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.history().slice(start, start + this.pageSize());
  });

  readonly progressPercent = computed(() => {
    const left = Math.max(0, this.app.licenseDaysLeft());
    const meta = LICENSE_PLAN_META[this.lic().plan] || LICENSE_PLAN_META.pro;
    if (left <= 0) return 0;
    return Math.min(100, Math.max(4, Math.round((left / meta.defaultDays) * 100)));
  });

  readonly ringDashOffset = computed(() => {
    const pct = this.progressPercent() / 100;
    return RING_CIRCUMFERENCE * (1 - pct);
  });

  readonly previewInfo = computed(() => {
    const val = this.keyInput().trim();
    if (val.length < 12) return null;
    return verifySignedKey(val, this.lic().deviceId);
  });

  heroShellCls(): string {
    if (this.app.isLicenseExpired()) {
      return 'rounded-2xl overflow-hidden text-white shadow-lg bg-gradient-to-l from-[#691313] via-[#8F1818] to-[#BA1A1A]';
    }
    if (this.app.isLicenseExpiringSoon()) {
      return 'rounded-2xl overflow-hidden text-white shadow-lg bg-gradient-to-l from-[#71320C] via-[#A14A05] to-[#D97706]';
    }
    return 'rounded-2xl overflow-hidden text-white shadow-lg bg-gradient-to-l from-[#041438] via-[#061A4D] to-[#0057D9]';
  }

  statusDotCls(): string {
    if (this.app.isLicenseExpired()) return 'w-2 h-2 rounded-full bg-[#FCA5A5]';
    if (this.app.isLicenseExpiringSoon()) return 'w-2 h-2 rounded-full bg-[#FDE68A]';
    return 'w-2 h-2 rounded-full bg-[#34D399]';
  }

  ringStrokeColor(): string {
    if (this.app.isLicenseExpired()) return '#FCA5A5';
    if (this.app.isLicenseExpiringSoon()) return '#FDE68A';
    return '#38E1FF';
  }

  eventTextCls(action: string): string {
    if (action === 'expired') return 'text-[#BA1A1A] dark:text-[#FFB4AB]';
    if (action === 'trial_started') return 'text-[#B45309] dark:text-[#FCD34D]';
    if (action === 'renewed' || action === 'activated') return 'text-[#0F7A43] dark:text-[#6EE7B7]';
    return 'text-[#0057D9] dark:text-[#84CFFF]';
  }

  planLabel(plan: LicensePlan): string {
    const m = LICENSE_PLAN_META[plan] || LICENSE_PLAN_META.pro;
    return this.app.t(m.labelAr, m.labelEn);
  }

  actionLabel(action: string): string {
    const map: Record<string, [string, string]> = {
      activated: ['تفعيل', 'Activated'],
      renewed: ['تجديد', 'Renewed'],
      trial_started: ['تجريبي', 'Trial'],
      plan_changed: ['تغيير باقة', 'Plan Changed'],
      expired: ['منتهي', 'Expired'],
    };
    const pair = map[action] || [action, action];
    return this.app.t(pair[0], pair[1]);
  }

  onKeyChange(value: string): void {
    this.keyInput.set(value);
    this.feedbackMsg.set('');
  }

  activate(): void {
    const raw = this.keyInput().trim();
    if (!raw) {
      this.feedbackOk.set(false);
      this.feedbackMsg.set(this.app.t('يرجى إدخال مفتاح التفعيل أولاً', 'Please enter an activation key first'));
      return;
    }
    const res = this.app.activateLicenseKey(raw);
    this.feedbackOk.set(res.ok);
    this.feedbackMsg.set(res.message);
    if (res.ok) {
      this.keyInput.set('');
      this.page.set(1);
    }
  }

  async copyText(val: string, kind: 'id' | 'key'): Promise<void> {
    try {
      await navigator.clipboard.writeText(val);
      this.copiedField.set(kind);
      setTimeout(() => {
        if (this.copiedField() === kind) this.copiedField.set(null);
      }, 1800);
      this.app.notify(
        this.app.t(
          kind === 'id' ? 'تم نسخ مُعرّف الجهاز بنجاح' : 'تم نسخ مفتاح التفعيل بنجاح',
          kind === 'id' ? 'Device ID copied' : 'Activation key copied'
        ),
        'success'
      );
    } catch {
      this.app.notify(this.app.t('تعذر النسخ تلقائياً', 'Could not copy'), 'warning');
    }
  }
}
