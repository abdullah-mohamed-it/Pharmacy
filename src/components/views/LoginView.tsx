import React, { useState } from 'react';
import { Eye, EyeOff, Globe, Lock, Mail, Moon, Sun, ArrowLeft, ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_LOGIN_BG } from '../../utils/format';
import { BrandLogo, inputCls, btnPrimaryCls } from '../ui/DataPrimitives';

export const LoginView: React.FC = () => {
  const { state, lang, theme, toggleLanguage, toggleTheme, loginAs, t } = useApp();
  const [email, setEmail] = useState('admin@artech-pharma.com');
  const [password, setPassword] = useState('••••••••••••');
  const [showPwd, setShowPwd] = useState(false);
  const [remember, setRemember] = useState(true);
  const [bgFailed, setBgFailed] = useState(false);

  const storedBg = state.storeSettings.loginBgImage;
  const resolvedBg =
    !bgFailed && storedBg && !storedBg.includes('pharmacy_login_bg_1797762198108.jpg')
      ? storedBg
      : DEFAULT_LOGIN_BG;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginAs(email, false);
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-between p-5 sm:p-8 overflow-hidden bg-[#061A4D]">
      {/* Full-screen configurable pharmacy background image */}
      <img
        src={resolvedBg}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        onError={() => setBgFailed(true)}
        className="absolute inset-0 w-full h-full object-cover scale-[1.01]"
      />
      {/* Balanced contrast scrim keeping glowing blue shelving visible while ensuring crisp card separation */}
      <div
        className="absolute inset-0 bg-gradient-to-br from-[#04102E]/65 via-[#061A4D]/40 to-[#04102E]/70"
        aria-hidden="true"
      />

      {/* Top minimal utility bar */}
      <div className="relative z-10 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={toggleLanguage}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-white/25 bg-white/15 hover:bg-white/25 text-white backdrop-blur-md transition-colors cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>{lang === 'ar' ? 'EN' : 'العربية'}</span>
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={t('تبديل الوضع الليلي', 'Toggle theme')}
          className="w-8 h-8 rounded-lg flex items-center justify-center border border-white/25 bg-white/15 hover:bg-white/25 text-white backdrop-blur-md transition-colors cursor-pointer"
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>
      </div>

      {/* Centered Login Card */}
      <div className="relative z-10 w-full max-w-md mx-auto my-6">
        <div className="bg-white/95 dark:bg-[#161B26]/95 backdrop-blur-xl border border-white/30 dark:border-[#323747] rounded-2xl shadow-2xl p-6 sm:p-8 animate-fade-in">
          <div className="text-center mb-6">
            <div className="flex justify-center mb-4">
              <BrandLogo size="lg" />
            </div>
            <h1 className="text-2xl font-bold text-[#191B23] dark:text-[#E1E2ED]">
              {lang === 'ar' ? state.storeSettings.storeNameAr : state.storeSettings.storeNameEn}
            </h1>
            <p className="text-sm text-[#424654] dark:text-[#C3C6D7] mt-1">
              {t(
                'سجّل الدخول للوصول إلى نقطة البيع والمخزون والتقارير',
                'Sign in to access point of sale, inventory, and reports'
              )}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1.5">
                {t('اسم المستخدم أو البريد الإلكتروني', 'Username or Email')}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#737686] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@artech-pharma.com"
                  className={`${inputCls} ps-9`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1.5">
                {t('كلمة المرور', 'Password')}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#737686] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type={showPwd ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`${inputCls} ps-9 pe-9`}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={t('إظهار أو إخفاء كلمة المرور', 'Toggle password visibility')}
                  className="absolute top-1/2 -translate-y-1/2 end-2.5 text-[#737686] hover:text-[#191B23] dark:hover:text-white cursor-pointer"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer text-[#424654] dark:text-[#C3C6D7]">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="rounded border-[#C3C6D7] text-[#0057D9]"
                />
                <span>{t('تذكرني على هذا الجهاز', 'Remember me on this device')}</span>
              </label>
            </div>

            <button type="submit" className={`${btnPrimaryCls} w-full py-2.5 text-sm`}>
              <span>{t('تسجيل الدخول', 'Sign In')}</span>
              {lang === 'ar' ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </div>
      </div>

      {/* Subtle footer */}
      <div className="relative z-10 text-center text-xs text-white/80">
        {t('© 2026 نظام ARTech لإدارة الصيدليات', '© 2026 ARTech Pharmacy Management System')}
      </div>
    </div>
  );
};
