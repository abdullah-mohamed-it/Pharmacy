import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { DEFAULT_LOGIN_BG } from '../../shared/utils/format';
import { BrandLogoComponent } from '../../shared/components/brand-logo.component';
import { btnPrimaryCls, inputBothIconsCls, inputIconCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-login',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, BrandLogoComponent],
  template: `
    <div class="relative min-h-screen flex flex-col justify-between p-5 sm:p-8 overflow-hidden bg-[#061A4D]">
      <!-- Full-screen configurable pharmacy background image -->
      <img
        [src]="resolvedBg()"
        alt=""
        aria-hidden="true"
        referrerpolicy="no-referrer"
        (error)="bgFailed.set(true)"
        class="absolute inset-0 w-full h-full object-cover scale-[1.01]"
      />
      <div
        class="absolute inset-0 bg-gradient-to-br from-[#04102E]/65 via-[#061A4D]/40 to-[#04102E]/70"
        aria-hidden="true"
      ></div>

      <!-- Minimal utility bar -->
      <div class="relative z-10 flex items-center justify-end gap-2">
        <button
          type="button"
          (click)="app.toggleLanguage()"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-white/25 bg-[#061A4D]/65 hover:bg-[#061A4D]/80 text-white transition-colors cursor-pointer"
        >
          <lucide-icon name="Globe" [size]="14" />
          <span>{{ app.lang() === 'ar' ? 'EN' : 'العربية' }}</span>
        </button>
        <button
          type="button"
          (click)="app.toggleTheme()"
          [attr.aria-label]="app.t('تبديل الوضع الليلي', 'Toggle theme')"
          class="w-8 h-8 rounded-lg flex items-center justify-center border border-white/25 bg-[#061A4D]/65 hover:bg-[#061A4D]/80 text-white transition-colors cursor-pointer"
        >
          <lucide-icon [name]="app.theme() === 'light' ? 'Moon' : 'Sun'" [size]="16" />
        </button>
      </div>

      <!-- Centered Login Card -->
      <div class="relative z-10 w-full max-w-md mx-auto my-6">
        <div class="bg-white/[0.97] dark:bg-[#161B26]/[0.97] border border-white/30 dark:border-[#323747] rounded-2xl shadow-2xl p-6 sm:p-8 animate-fade-in">
          <div class="text-center mb-6">
            <div class="flex justify-center mb-4">
              <app-brand-logo slot="login" size="lg" [onLightSurface]="true" imgClass="h-20 w-auto" />
            </div>
            <h1 class="text-2xl font-bold text-[#191B23] dark:text-[#E1E2ED]">
              {{ app.lang() === 'ar' ? app.state().storeSettings.storeNameAr : app.state().storeSettings.storeNameEn }}
            </h1>
            <p class="text-sm text-[#424654] dark:text-[#C3C6D7] mt-1">
              {{ app.t('سجّل الدخول للوصول إلى نقطة البيع والمخزون والتقارير', 'Sign in to access point of sale, inventory, and reports') }}
            </p>
          </div>

          <form (ngSubmit)="submit()" autocomplete="off" class="space-y-4">
            <div>
              <label class="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1.5">
                {{ app.t('اسم المستخدم أو البريد الإلكتروني', 'Username or Email') }}
              </label>
              <div class="relative">
                <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
                  <lucide-icon name="Mail" [size]="16" />
                </span>
                <input
                  type="text"
                  name="username_field"
                  autocomplete="off"
                  required
                  [ngModel]="email()"
                  (ngModelChange)="email.set($event)"
                  [placeholder]="app.t('أدخل اسم المستخدم أو البريد الإلكتروني', 'Enter username or email')"
                  [class]="inputIconCls"
                />
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1.5">
                {{ app.t('كلمة المرور', 'Password') }}
              </label>
              <div class="relative">
                <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
                  <lucide-icon name="Lock" [size]="16" />
                </span>
                <input
                  [type]="showPwd() ? 'text' : 'password'"
                  name="password_field"
                  autocomplete="new-password"
                  required
                  [ngModel]="password()"
                  (ngModelChange)="password.set($event)"
                  [placeholder]="app.t('أدخل كلمة المرور', 'Enter password')"
                  [class]="inputBothIconsCls"
                />
                <button
                  type="button"
                  (click)="showPwd.set(!showPwd())"
                  [attr.aria-label]="app.t('إظهار أو إخفاء كلمة المرور', 'Toggle password visibility')"
                  class="absolute inset-y-0 end-0 flex items-center pe-3 text-[#737686] hover:text-[#191B23] dark:hover:text-white cursor-pointer"
                >
                  <lucide-icon [name]="showPwd() ? 'EyeOff' : 'Eye'" [size]="16" />
                </button>
              </div>
            </div>

            <div class="flex items-center justify-between text-xs">
              <label class="inline-flex items-center gap-2 cursor-pointer text-[#424654] dark:text-[#C3C6D7]">
                <input
                  type="checkbox"
                  name="remember"
                  [ngModel]="remember()"
                  (ngModelChange)="remember.set($event)"
                  class="rounded border-[#C3C6D7] text-[#0057D9]"
                />
                <span>{{ app.t('تذكرني على هذا الجهاز', 'Remember me on this device') }}</span>
              </label>
            </div>

            @if (errorMsg()) {
              <div class="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-[#BA1A1A]/30 bg-[#BA1A1A]/10 text-[#BA1A1A] dark:text-[#FFB4AB] text-xs font-semibold">
                <lucide-icon name="AlertCircle" [size]="15" />
                <span>{{ errorMsg() }}</span>
              </div>
            }

            <button
              type="submit"
              [disabled]="submitting()"
              [class]="btnPrimaryCls + ' w-full py-2.5 text-sm disabled:opacity-60'"
            >
              @if (submitting()) {
                <lucide-icon name="Loader2" [size]="16" class="animate-spin" />
              }
              <span>{{ app.t('تسجيل الدخول', 'Sign In') }}</span>
              @if (!submitting()) {
                <lucide-icon [name]="app.lang() === 'ar' ? 'ArrowLeft' : 'ArrowRight'" [size]="16" />
              }
            </button>
          </form>

          <div class="mt-4 space-y-3">
            <div class="flex items-center gap-3 text-[11px] font-semibold text-[#737686]">
              <div class="flex-1 h-px bg-[#DFE2F3] dark:bg-[#2B3245]"></div>
              <span>{{ app.t('أو الدخول بحساب Google', 'Or continue with Google') }}</span>
              <div class="flex-1 h-px bg-[#DFE2F3] dark:bg-[#2B3245]"></div>
            </div>

            <button
              type="button"
              (click)="signInGoogle()"
              [disabled]="googleBusy()"
              class="w-full py-2.5 px-4 rounded-xl border border-[#CBD5E1] dark:border-[#323A4E] bg-white dark:bg-[#1B2233] hover:bg-[#F8FAFC] dark:hover:bg-[#232C42] text-[#0F172A] dark:text-[#F1F5F9] text-sm font-bold flex items-center justify-center gap-2.5 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              <lucide-icon [name]="googleBusy() ? 'Loader2' : 'Globe'" [size]="17" [class]="googleBusy() ? 'animate-spin text-[#0057D9]' : 'text-[#0057D9]'" />
              <span>{{ app.t('تسجيل الدخول بحساب Google', 'Sign in with Google') }}</span>
            </button>
          </div>
        </div>
      </div>

      <div class="relative z-10 text-center text-xs text-white/80">
        {{ app.t('© 2026 نظام ARTech لإدارة الصيدليات', '© 2026 ARTech Pharmacy Management System') }}
      </div>
    </div>
  `,
})
export class LoginComponent {
  readonly app = inject(AppStateService);
  readonly email = signal('');
  readonly password = signal('');
  readonly errorMsg = signal('');
  readonly showPwd = signal(false);
  readonly remember = signal(false);
  readonly bgFailed = signal(false);
  readonly googleBusy = signal(false);
  readonly submitting = signal(false);
  readonly inputIconCls = inputIconCls;
  readonly inputBothIconsCls = inputBothIconsCls;
  readonly btnPrimaryCls = btnPrimaryCls;

  readonly resolvedBg = computed(() => {
    const stored = this.app.state().storeSettings.loginBgImage;
    if (!this.bgFailed() && stored && !stored.includes('pharmacy_login_bg_1797762198108.jpg')) {
      return stored;
    }
    return DEFAULT_LOGIN_BG;
  });

  async signInGoogle(): Promise<void> {
    this.errorMsg.set('');
    this.googleBusy.set(true);
    try {
      const res = await this.app.signInWithGoogleAccount();
      if (!res.ok) {
        this.errorMsg.set(res.error || this.app.t('تعذر تسجيل الدخول', 'Sign-in failed'));
      }
    } finally {
      this.googleBusy.set(false);
    }
  }

  async submit(): Promise<void> {
    this.errorMsg.set('');
    if (!this.email().trim() || !this.password()) {
      this.errorMsg.set(this.app.t('يرجى إدخال اسم المستخدم وكلمة المرور', 'Please enter username and password'));
      return;
    }
    this.submitting.set(true);
    try {
      const res = await this.app.authenticateAsync(this.email(), this.password());
      if (!res.ok) {
        this.errorMsg.set(res.error || this.app.t('بيانات الدخول غير صحيحة', 'Invalid credentials'));
      }
    } finally {
      this.submitting.set(false);
    }
  }
}
